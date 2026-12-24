// The lists that tell a player which files a film has: playlists for HLS and a manifest for DASH, both for the same files.
// HLS: RFC 8216. DASH: ISO/IEC 23009-1.

export interface Track {
  /** The folder with its files: head.mp4, 1.m4s, 2.m4s and so on. */
  name: string;
  width: number;
  height: number;
  codec: string;
  /** Units a second. */
  timescale: number;
  pieces: { bytes: number; duration: number }[];
}

/** Pictures a second, as a fraction. */
type Rate = [number, number];

const total = (numbers: number[]) => numbers.reduce((sum, number) => sum + number, 0);
const lines = (...parts: (string | string[])[]) => `${parts.flat().join('\n')}\n`;

export const secondsOf = ({ pieces, timescale }: Track) => total(pieces.map(({ duration }) => duration)) / timescale;

const bitsOf = (track: Track) => (total(track.pieces.map(({ bytes }) => bytes)) * 8) / secondsOf(track);

/** No piece is longer, once its length is rounded. */
const targetOf = ({ pieces, timescale }: Track) =>
  Math.max(1, ...pieces.map(({ duration }) => Math.round(duration / timescale)));

/** The most bits a second in any run of pieces that lasts between half and one and a half target durations. */
export function peakOf(track: Track) {
  const target = targetOf(track);
  const rates = track.pieces.flatMap((_, first) =>
    track.pieces.slice(first).flatMap((_, last) => {
      const run = { ...track, pieces: track.pieces.slice(first, first + last + 1) };
      const seconds = secondsOf(run);
      return seconds >= target / 2 && seconds <= target * 1.5 ? bitsOf(run) : [];
    }),
  );
  return Math.ceil(Math.max(bitsOf(track), ...rates));
}

/** One size of a film. */
export const playlist = (track: Track) =>
  lines(
    '#EXTM3U',
    '#EXT-X-VERSION:7',
    `#EXT-X-TARGETDURATION:${targetOf(track)}`,
    '#EXT-X-PLAYLIST-TYPE:VOD',
    '#EXT-X-MAP:URI="head.mp4"',
    track.pieces.flatMap(({ duration }, i) => [`#EXTINF:${(duration / track.timescale).toFixed(5)},`, `${i + 1}.m4s`]),
    '#EXT-X-ENDLIST',
  );

/** All sizes. Safari starts with the first one of the list, Chrome with the one that needs least: here they are the same. */
export const master = (tracks: Track[], [pictures, seconds]: Rate) =>
  lines(
    '#EXTM3U',
    '#EXT-X-VERSION:7',
    '#EXT-X-INDEPENDENT-SEGMENTS',
    tracks.flatMap((track) => [
      `#EXT-X-STREAM-INF:${[
        `BANDWIDTH=${peakOf(track)}`,
        `AVERAGE-BANDWIDTH=${Math.ceil(bitsOf(track))}`,
        `CODECS="${track.codec}"`,
        `RESOLUTION=${track.width}x${track.height}`,
        `FRAME-RATE=${(pictures / seconds).toFixed(3)}`,
        'CLOSED-CAPTIONS=NONE',
      ].join()}`,
      `${track.name}/list.m3u8`,
    ]),
  );

/** Durations as DASH wants them: equal ones in a row are written once, with the number of repetitions. */
function timeline(pieces: Track['pieces']) {
  const runs: { duration: number; repeated: number }[] = [];
  for (const { duration } of pieces) {
    const last = runs.at(-1);
    if (last?.duration === duration) last.repeated++;
    else runs.push({ duration, repeated: 0 });
  }
  return runs.map(({ duration, repeated }) => `<S d="${duration}"${repeated ? ` r="${repeated}"` : ''}/>`).join('');
}

export function manifest(tracks: Track[], rate: Rate) {
  const largest = tracks.at(-1)!;
  const duration = `PT${secondsOf(largest).toFixed(3)}S`;
  return lines(
    '<?xml version="1.0" encoding="utf-8"?>',
    '<MPD xmlns="urn:mpeg:dash:schema:mpd:2011" type="static" minBufferTime="PT2S"' +
      ' profiles="urn:mpeg:dash:profile:isoff-live:2011,urn:mpeg:dash:profile:cmaf:2019"' +
      ` mediaPresentationDuration="${duration}">`,
    `<Period id="1" start="PT0S" duration="${duration}">`,
    '<AdaptationSet contentType="video" mimeType="video/mp4" segmentAlignment="true" startWithSAP="1"' +
      ` maxWidth="${largest.width}" maxHeight="${largest.height}" frameRate="${rate.join('/')}">`,
    tracks.flatMap((track) => [
      `<Representation id="${track.name}" bandwidth="${peakOf(track)}" codecs="${track.codec}"` +
        ` width="${track.width}" height="${track.height}" sar="1:1">`,
      `<SegmentTemplate timescale="${track.timescale}" startNumber="1"` +
        ' initialization="$RepresentationID$/head.mp4" media="$RepresentationID$/$Number$.m4s">',
      `<SegmentTimeline>${timeline(track.pieces)}</SegmentTimeline>`,
      '</SegmentTemplate>',
      '</Representation>',
    ]),
    '</AdaptationSet>',
    '</Period>',
    '</MPD>',
  );
}

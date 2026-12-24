import assert from 'node:assert/strict';
import { test } from 'node:test';
import { manifest, master, peakOf, playlist, type Track } from '../../tools/films/manifests.ts';

const RATE: [number, number] = [30000, 1001];
/** Two pieces of two seconds and one of 0.7 seconds, at 29.97 pictures a second. */
const track = (name: string, height: number, bytes: number[]): Track => ({
  ...{ name, width: (height * 16) / 9, height, codec: 'avc1.64001f', timescale: 30000 },
  pieces: bytes.map((size, i) => ({ bytes: size, duration: i === 2 ? 21021 : 60060 })),
});
const small = track('360', 360, [50_000, 60_000, 20_000]);
const large = track('720', 720, [200_000, 250_000, 90_000]);

test('an HLS playlist names the head, every piece and its length', () => {
  assert.equal(
    playlist(small),
    `#EXTM3U
#EXT-X-VERSION:7
#EXT-X-TARGETDURATION:2
#EXT-X-PLAYLIST-TYPE:VOD
#EXT-X-MAP:URI="head.mp4"
#EXTINF:2.00200,
1.m4s
#EXTINF:2.00200,
2.m4s
#EXTINF:0.70070,
3.m4s
#EXT-X-ENDLIST
`,
  );
});

test('the peak is the heaviest run of pieces of about the target duration', () => {
  // The second piece alone: 60 000 bytes in 2.002 seconds. The last one is too short to count on its own.
  assert.equal(peakOf(small), Math.ceil((60_000 * 8) / 2.002));
  // Together with the second it lasts 2.7 seconds, which counts.
  assert.equal(peakOf(track('360', 360, [50_000, 60_000, 40_000])), Math.ceil((100_000 * 8) / 2.7027));
  // One single short piece still has a rate.
  assert.equal(peakOf({ ...small, pieces: [{ bytes: 1000, duration: 6000 }] }), 40_000);
});

test('the HLS master lists the smallest size first, with everything a player asks for', () => {
  const [, , , first, name, second] = master([small, large], RATE).split('\n');
  const average = Math.ceil((130_000 * 8) / 4.7047);
  assert.equal(
    first,
    `#EXT-X-STREAM-INF:BANDWIDTH=${peakOf(small)},AVERAGE-BANDWIDTH=${average},CODECS="avc1.64001f",` +
      'RESOLUTION=640x360,FRAME-RATE=29.970,CLOSED-CAPTIONS=NONE',
  );
  assert.equal(name, '360/list.m3u8');
  assert.match(second, /RESOLUTION=1280x720/);
});

test('the DASH manifest describes the same files', () => {
  const text = manifest([small, large], RATE);
  assert.match(text, /mediaPresentationDuration="PT4\.705S"/);
  assert.match(text, /<Representation id="360" bandwidth="239761" codecs="avc1\.64001f" width="640" height="360"/);
  assert.match(text, /initialization="\$RepresentationID\$\/head\.mp4" media="\$RepresentationID\$\/\$Number\$\.m4s"/);
  // Two equal pieces are one entry that repeats once.
  assert.match(text, /<SegmentTimeline><S d="60060" r="1"\/><S d="21021"\/><\/SegmentTimeline>/);
  const names = [...text.matchAll(/<(\/?)(\w+)[^>]*?(\/?)>/g)].filter(([, , , alone]) => !alone);
  const open: string[] = [];
  for (const [, closing, name] of names) {
    if (closing) assert.equal(open.pop(), name);
    else open.push(name);
  }
  assert.deepEqual(open, []);
});

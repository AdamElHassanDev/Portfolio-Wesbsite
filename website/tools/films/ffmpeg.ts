// Everything the films need from ffmpeg.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { Size } from './ladder.ts';

export interface Source {
  file: string;
  width: number;
  height: number;
  /** Pictures a second, as a fraction: 29.97 is really 30000/1001. */
  rate: [number, number];
}

/** Seconds in one piece. A player waits for a whole piece before it shows anything, so a short one starts sooner. */
const PIECE = 2;

async function run(program: string, options: string[]) {
  const { stdout } = await promisify(execFile)(program, options, { maxBuffer: Infinity, encoding: 'buffer' });
  return stdout;
}

interface Stream {
  width: number;
  height: number;
  avg_frame_rate: string;
  color_space?: string;
}

export async function open(file: string): Promise<Source> {
  const fields = ['-show_entries', 'stream=width,height,avg_frame_rate,color_space', '-of', 'json'];
  const found = String(await run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', ...fields, file]));
  const { width, height, avg_frame_rate, color_space = 'unknown' } = JSON.parse(found).streams[0] as Stream;
  if (!['bt709', 'unknown'].includes(color_space))
    throw new Error(`${file} has the colours of ${color_space}. Export it for the web, in Rec. 709.`);
  const [pictures, seconds] = avg_frame_rate.split('/').map(Number);
  // 50 or 60 pictures a second would cost twice the data for the same film.
  return { file, width, height, rate: [pictures, pictures / seconds > 31 ? seconds * 2 : seconds] };
}

/**
 * One MP4 in which every piece begins with a whole picture, at the same moments in every size.
 * Uses one thread: with more, x264 makes another file every time, and the same film would never keep its name.
 */
export function encode({ file, rate }: Source, { width, height, crf, limit }: Size) {
  const pictures = Math.round((PIECE * rate[0]) / rate[1]);
  // Without a name for the colours, browsers would show the small sizes in other colours than the large ones.
  const colours = 'setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709';
  const scale = `scale=${width}:${height}:flags=lanczos+accurate_rnd:out_range=tv`;
  return run('ffmpeg', [
    ...['-v', 'error', '-i', file, '-map', '0:v:0', '-map_metadata', '-1', '-map_chapters', '-1'],
    ...['-vf', `${colours},fps=${rate.join('/')},${scale},setsar=1,format=yuv420p`],
    ...['-c:v', 'libx264', '-threads', '1', '-preset', 'veryslow', '-profile:v', 'high', '-refs', '4'],
    ...['-crf', `${crf}`, '-maxrate', `${limit}k`, '-bufsize', `${limit}k`],
    ...['-x264-params', `keyint=${pictures}:min-keyint=${pictures}:scenecut=0:open-gop=0`],
    // x264 signs the film with its version and all its settings. The first piece is smaller without.
    ...['-bsf:v', 'filter_units=remove_types=6', '-fflags', '+bitexact', '-flags:v', '+bitexact'],
    ...['-f', 'mp4', '-movflags', '+cmaf+frag_keyframe', 'pipe:1'],
  ]);
}

/**
 * One picture of the finished film, counted from 0. On the page it changes places with the film, so both must have the
 * same colours.
 */
export function picture({ file, rate }: Source, number: number, to: string) {
  const colours = 'scale=in_color_matrix=bt709:in_range=tv:out_range=pc,format=bgra';
  return run('ffmpeg', [
    ...['-v', 'error', '-y', '-i', file, '-map', '0:v:0', '-map_metadata', '-1', '-frames:v', '1'],
    ...['-vf', `fps=${rate.join('/')},trim=start_frame=${number},${colours}`],
    ...['-c:v', 'libwebp', '-quality', '90', to],
  ]);
}

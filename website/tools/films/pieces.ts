// Cuts one MP4 file into the files a browser loads one after the other: a head that describes the film, then its pieces.
// An MP4 file is a row of boxes: four bytes for the length, four letters for the name, then the content, often more boxes.

export interface Piece {
  data: Buffer;
  /** In units of the timescale. */
  duration: number;
}

export interface Film {
  /** As browsers want to hear it, for example avc1.64001f. */
  codec: string;
  /** Units a second. */
  timescale: number;
  head: Buffer;
  pieces: Piece[];
}

interface Box {
  name: string;
  /** With its length and its name. */
  data: Buffer;
}

/** The content of a box begins after its length and its name. */
const HEADER = 8;
/** A version and flags stand before the fields of these boxes. */
const FLAGS = 4;

function split(data: Buffer): Box[] {
  const boxes: Box[] = [];
  for (let at = 0; at < data.length;) {
    const length = data.readUInt32BE(at);
    if (length < HEADER || at + length > data.length)
      throw new Error(`This is not an MP4 file: a box at ${at} is broken.`);
    boxes.push({ name: data.toString('latin1', at + 4, at + HEADER), data: data.subarray(at, at + length) });
    at += length;
  }
  return boxes;
}

const inside = ({ data }: Box) => split(data.subarray(HEADER));

function find(boxes: Box[], ...names: string[]): Box {
  const [name, ...deeper] = names;
  const box = boxes.find((one) => one.name === name);
  if (!box) throw new Error(`This film has no ${name} box.`);
  return deeper.length ? find(inside(box), ...deeper) : box;
}

function join(name: string, boxes: Box[]) {
  const content = Buffer.concat(boxes.map(({ data }) => data));
  const header = Buffer.alloc(HEADER);
  header.writeUInt32BE(HEADER + content.length);
  header.write(name, 4, 'latin1');
  return Buffer.concat([header, content]);
}

function codecOf(track: Box) {
  const sample = find(inside(track), 'mdia', 'minf', 'stbl', 'stsd').data;
  const at = sample.indexOf('avcC');
  if (at < 0) throw new Error('This film is not H.264.');
  // The letters, the version, then profile, limits and level.
  return `avc1.${sample.toString('hex', at + 5, at + 8)}`;
}

const picturesIn = (moof: Box) =>
  inside(find(inside(moof), 'traf'))
    .filter(({ name }) => name === 'trun')
    .reduce((sum, { data }) => sum + data.readUInt32BE(HEADER + FLAGS), 0);

/** `rate` is pictures a second, as a fraction. */
export function cut(file: Buffer, [pictures, seconds]: [number, number]): Film {
  const boxes = split(file);
  const movie = find(boxes, 'moov');
  const track = find(inside(movie), 'trak');
  const timescale = find(inside(track), 'mdia', 'mdhd').data.readUInt32BE(HEADER + FLAGS + 8);
  // Cameras write the place and the time of a film into "udta". It must never be on the website.
  const rest = inside(movie).filter(({ name }) => name !== 'udta');
  return {
    codec: codecOf(track),
    timescale,
    head: Buffer.concat([find(boxes, 'ftyp').data, join('moov', rest)]),
    pieces: boxes.flatMap((box, i) =>
      box.name === 'moof'
        ? {
            data: Buffer.concat([box.data, boxes[i + 1].data]),
            duration: (picturesIn(box) * timescale * seconds) / pictures,
          }
        : [],
    ),
  };
}

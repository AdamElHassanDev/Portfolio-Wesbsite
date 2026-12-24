import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cut } from '../../tools/films/pieces.ts';

const number = (value: number) => {
  const bytes = Buffer.alloc(4);
  bytes.writeUInt32BE(value);
  return bytes;
};
const box = (name: string, ...content: Buffer[]) => {
  const data = Buffer.concat(content);
  return Buffer.concat([number(8 + data.length), Buffer.from(name, 'latin1'), data]);
};
const none = number(0);

/** Version, creation, change, units a second, length. */
const time = box('mdhd', none, none, none, number(30000), none);
const h264 = box('avc1', Buffer.alloc(78), box('avcC', Buffer.from([1, 0x64, 0x00, 0x1f, 0xff])));
const table = box('stbl', box('stsd', none, number(1), h264));
const track = box('trak', box('tkhd', none), box('mdia', time, box('minf', table)));
const place = box('udta', box('©xyz', Buffer.from('+00.0000+000.0000/')));
const movie = box('moov', box('mvhd', none), track, box('mvex', none), place);
const piece = (pictures: number, content: string) => [
  box('moof', box('mfhd', none), box('traf', box('tfhd', none), box('trun', none, number(pictures)))),
  box('mdat', Buffer.from(content)),
];
const start = box('ftyp', Buffer.from('iso6'));
const [first, second] = [piece(60, 'the first two seconds'), piece(21, 'the rest')];
const file = Buffer.concat([start, movie, ...first, ...second, box('mfra', none)]);

test('a film becomes a head and its pieces', () => {
  const film = cut(file, [30000, 1001]);
  assert.equal(film.codec, 'avc1.64001f');
  assert.equal(film.timescale, 30000);
  assert.deepEqual(
    film.pieces.map(({ data }) => data),
    [Buffer.concat(first), Buffer.concat(second)],
  );
  // 60 and 21 pictures of 1001 units each.
  assert.deepEqual(
    film.pieces.map(({ duration }) => duration),
    [60060, 21021],
  );
});

test('the place where a film was made is left out', () => {
  const { head } = cut(file, [30, 1]);
  assert.ok(file.includes('+00.0000'));
  assert.ok(!head.includes('+00.0000') && !head.includes('udta'));
  // The box around it has to become shorter with it.
  assert.deepEqual(head, Buffer.concat([start, box('moov', box('mvhd', none), track, box('mvex', none))]));
});

test('anything else is refused with a reason', () => {
  assert.throws(() => cut(Buffer.from('this is not a film'), [30, 1]), /not an MP4 file/);
  assert.throws(() => cut(file.subarray(0, 100), [30, 1]), /not an MP4 file/);
  assert.throws(() => cut(start, [30, 1]), /no moov box/);
});

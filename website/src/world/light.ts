// The light that was calculated beforehand by tools/bake.ts, kept in two pictures: a soft one for the large
// surfaces and an exact one for the rows with very small ones. Both hold nine grey layers, three by three.
import type { Parts } from './parts.ts';

/** Reads the red channel of a picture. */
async function pixels(blob: Blob) {
  const image = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const g = new OffscreenCanvas(image.width, image.height).getContext('2d', { willReadFrequently: true });
  if (!g) throw new Error('no 2D canvas');
  g.drawImage(image, 0, 0);
  const { data, width } = g.getImageData(0, 0, image.width, image.height);
  image.close();
  return (x: number, y: number) => data[(y * width + x) * 4];
}

/** Sorts the nine layers into three colour pictures for the graphics card. */
export async function unfold(soft: Blob, exact: Blob, { lightSize: [width, height], exactRows }: Parts) {
  const [large, small] = await Promise.all([pixels(soft), pixels(exact)]);
  return [0, 1, 2].map((row) => {
    const out = new Uint8Array(width * height * 3);
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++)
        for (let k = 0; k < 3; k++)
          out[(y * width + x) * 3 + k] =
            y < exactRows ? small(k * width + x, row * exactRows + y) : large(k * width + x, row * height + y);
    return out;
  });
}

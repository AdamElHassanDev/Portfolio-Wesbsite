// Words must stand out from what is behind them.
import type { Eyes, Line } from './eyes.ts';

/** Runs inside the page, so it uses nothing from outside. */
export function startColours(eyes: Eyes) {
  const point = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })!;

  const bright = (channel: number) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  const luminance = (r: number, g: number, b: number) =>
    0.2126 * bright(r / 255) + 0.7152 * bright(g / 255) + 0.0722 * bright(b / 255);

  /** Paints colours over each other, the last one on top. Returns red, green, blue and how solid the result is. */
  function paint(colours: string[], opacity = 1) {
    point.clearRect(0, 0, 1, 1);
    colours.forEach((colour, i) => {
      point.globalAlpha = i === colours.length - 1 ? opacity : 1;
      point.fillStyle = colour;
      point.fillRect(0, 0, 1, 1);
    });
    const [r, g, b, a] = point.getImageData(0, 0, 1, 1).data;
    return { r, g, b, solid: a / 255 };
  }

  function mixed(colours: string[], opacity = 1) {
    const { r, g, b } = paint(colours, opacity);
    return luminance(r, g, b);
  }

  const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

  /** The colours behind a line, from back to front, or nothing if it stands on a picture. */
  function behind(line: Line) {
    const colours: string[] = [];
    const all = document.elementsFromPoint(line.left + 2, (line.top + line.bottom) / 2);
    // A thin line of the page may lie in front of the letters.
    const own = all.findIndex((layer) => line.element.contains(layer));
    for (const layer of all.slice(Math.max(own, 0))) {
      if (!eyes.paints(layer)) continue;
      if (eyes.isPicture(layer)) return undefined;
      const { backgroundColor } = getComputedStyle(layer);
      colours.unshift(backgroundColor);
      if (eyes.alpha(backgroundColor) === 1) return colours;
    }
    return ['white', ...colours];
  }

  const opacity = (element: Element | null): number =>
    element ? Number(getComputedStyle(element).opacity) * opacity(element.parentElement) : 1;

  /** The colour of the letters. In a drawing it has another name. */
  function inkOf(element: Element) {
    const { color, fill } = getComputedStyle(element);
    return element instanceof SVGElement ? fill : color;
  }

  /** Large letters are easier to read, so they need less. */
  function needed(element: Element) {
    const { fontSize, fontWeight } = getComputedStyle(element);
    const size = parseFloat(fontSize);
    return size >= 24 || (size >= 18.66 && Number(fontWeight) >= 700) ? 3 : 4.5;
  }

  const readable = () => eyes.lines().filter((line) => !eyes.obstacle(line));

  /** Looks at the screen once. Returns the lines that are too pale. Those on pictures have a check of their own. */
  const look = () =>
    eyes.openly(() =>
      readable().flatMap((line) => {
        const colours = behind(line);
        if (!colours) return [];
        const contrast = ratio(mixed(colours), mixed([...colours, inkOf(line.element)], opacity(line.element)));
        return contrast < needed(line.element) - 0.01 ? [`"${line.text}" is pale: ${contrast.toFixed(1)} to 1`] : [];
      }),
    );

  /** The lines that stand on a picture now. */
  const onPictures = () =>
    eyes.openly(() =>
      readable()
        .filter((line) => !behind(line))
        .map(({ element, text, left, top, right, bottom }) => ({
          text,
          box: { x: left, y: top, width: right - left, height: bottom - top },
          letters: paint([inkOf(element)], opacity(element)),
          least: needed(element),
        })),
    );

  /** Compares them with a photo without words, taken of the part of the screen from x, y on. Returns those that are too pale. */
  async function compare(lines: ReturnType<typeof onPictures>, photo: { data: string; x: number; y: number }) {
    const bytes = Uint8Array.from(atob(photo.data), (letter) => letter.charCodeAt(0));
    const image = await createImageBitmap(new Blob([bytes]));
    const canvas = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
    canvas.drawImage(image, 0, 0);
    return lines.flatMap(({ text, box, letters, least }) => {
      const { data } = canvas.getImageData(box.x - photo.x, box.y - photo.y, box.width, box.height);
      const over = (letter: number, behind: number) => behind + (letter - behind) * letters.solid;
      const contrasts: number[] = [];
      for (let i = 0; i < data.length; i += 4) {
        const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
        contrasts.push(
          ratio(luminance(r, g, b), luminance(over(letters.r, r), over(letters.g, g), over(letters.b, b))),
        );
      }
      // A few single points, a star or the edge of a leaf, make no letter hard to read.
      const contrast = contrasts.sort((a, b) => a - b)[Math.floor(contrasts.length * 0.05)];
      return contrast < least ? [{ text, contrast }] : [];
    });
  }

  return { look, onPictures, compare };
}

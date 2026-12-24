// The steel that holds the letters: posts with a stay behind each, rails, braces, and a walkway for the person who changes the lamps.
import type { Plate } from './sign.ts';
import type { Letters } from './solid.ts';

type Ground = (x: number, z: number) => number;

export function scaffold(m: Letters, { width, height, low }: Plate, ground: Ground) {
  const bays = Math.round(width / 5.6);
  const step = (width - 2.2) / bays;
  const posts = Array.from({ length: bays + 1 }, (_, i) => 1.1 + i * step);
  const [front, deck] = [-0.45, low - 1.15];

  for (const y of [0.95, 4.1, 9.4, height - 2.4]) m.bar([0.2, y, -0.12], [width - 0.2, y, -0.12], 0.13, bays * 2);
  for (const x of posts) {
    const foot = ground(x, front) - 1;
    m.bar([x, foot, front], [x, height - 2.1, front], 0.17, 12);
    // The stay stands further back on the slope and leans against the post, as behind every large board on the road.
    const [behind, top] = [-6, 9.9];
    m.bar([x, ground(x, behind) - 1, behind], [x, top, front - 0.12], 0.13, 8);
    for (const y of [1.2, 5.2])
      m.bar([x, y, front], [x, y, front - 0.12 + ((behind - front) * (top - y)) / (top + 14)], 0.09);
  }
  posts.slice(1).forEach((x, i) => {
    const left = posts[i];
    const [a, b] = i % 2 ? [x, left] : [left, x];
    m.bar([a, 4.1, front - 0.1], [b, 9.4, front - 0.1], 0.09, 4);
    m.bar(
      [a, deck - 0.1, front - 0.1],
      [b, Math.min(ground(a, front), ground(b, front), deck - 2) + 0.4, front - 0.1],
      0.09,
      4,
    );
  });

  m.bar([-0.5, deck, 0.7], [width + 0.5, deck, 0.7], 0.09, bays * 3);
  m.bar([-0.5, deck, 1.7], [width + 0.5, deck, 1.7], 0.12, bays * 3);
  for (const y of [0.5, 0.95]) m.bar([-0.5, deck + y, 1.7], [width + 0.5, deck + y, 1.7], 0.055, bays * 3);
  const stands = Math.round((width + 1) / 2);
  for (let i = 0; i <= stands; i++) {
    const x = -0.5 + (i * (width + 1)) / stands;
    m.bar([x, deck, 1.7], [x, deck + 0.95, 1.7], 0.06);
    m.bar([x, deck, front], [x, deck, 1.7], 0.07);
  }
}

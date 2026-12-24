// The distribution board on the west wall, drawn after one we built. All places are measured on a photo of its front,
// so every breaker stands where it really stands. Only names of makers are left out.
import { LIGHT, type Style, type Surface } from '../builder.ts';
import { TAU, add, mix, mul, norm, type Vec } from '../math.ts';
import { MATERIAL } from './materials.ts';
import { BOARD, WEST } from './plan.ts';
import type { Scene } from './scene.ts';

/** Edges of a part on the photo: left, top, right, bottom. */
type Area = [number, number, number, number];

/** The board on the photo, and metres for each of its units. */
const PHOTO = { left: 300, bottom: 1372, z: BOARD.width / 800, y: BOARD.height / 997 };
const across = (x: number) => BOARD.z - BOARD.width / 2 + (x - PHOTO.left) * PHOTO.z;
const up = (y: number) => BOARD.y + (PHOTO.bottom - y) * PHOTO.y;

/** How far things stand out from the wall: the plate, the breakers on it, the door, and the lids above and below. */
const PLATE = 0.1;
const FRONT = 0.135;
const DOOR = 0.178;

/** The middle of the display that shows voltage and current. */
export const METER: Vec = [WEST - DOOR - 0.02, up(1022), across(864)];

const roomOf = ([left, top, right, bottom]: Area): [Vec, Vec] => [
  [WEST - FRONT - 0.03, up(bottom), across(left)],
  [WEST - FRONT, up(top), across(right)],
];
/** The breakers that can be switched, from the left, and then the small one below them: the room that each takes up, and the height of the axis around which its lever turns. */
export const BREAKERS = [
  ...[492, 700, 908].map((x) => ({ room: roomOf([x, 620, x + 100, 748]), axis: up(694) })),
  { room: roomOf([702, 968, 803, 1104]), axis: up(1056) },
];

const LID: Style = { colour: '#e6e2d8' };
const HOUSING: Style = { colour: '#8c9091' };
const SHELL: Style = { colour: '#9a9e9f' };
const BREAKER: Style = { colour: '#dcddd9' };
const PRINT: Style = { colour: '#8d908f' };
const DARK: Style = { colour: '#1b1d20' };
const RUST: Style = { colour: '#a85a36' };
const RED: Style = { colour: '#6f2822' };
/** Only the current makes these visible. */
const DIGIT: Style = { colour: '#ff3a22', material: MATERIAL.signal };
const READY: Style = { colour: '#35d49a', material: MATERIAL.signal };

export function switchboard(scene: Scene) {
  lid(scene, 373, 540);
  lid(scene, 1200, 1372);
  const inside: Area = [303, 538, 1097, 1202];
  part(scene, inside, 0, PLATE - 0.02, HOUSING);
  part(scene, [303, 538, 348, 1202], 0, DOOR - 0.006, HOUSING);
  part(scene, [1052, 538, 1097, 1202], 0, DOOR - 0.006, HOUSING);
  // The plate lies deep between the frame and the lids, so it gets a map of its own for the shade in its corners.
  scene.solid.face(
    [WEST - PLATE, up(1200), across(348)],
    [0, 0, across(1052) - across(348)],
    [0, up(540) - up(1200), 0],
    { ...SHELL, density: 2.2 },
  );

  // Two openings in the plate, with the marks that count the places above and below the upper one.
  for (const [top, bottom] of [
    [612, 840],
    [890, 1134],
  ])
    for (const edge of [
      [384, top, 1021, top + 3],
      [384, bottom - 3, 1021, bottom],
      [384, top, 387, bottom],
      [1018, top, 1021, bottom],
    ] as Area[])
      part(scene, edge, PLATE, PLATE + 0.004, { colour: '#6b6f70' });
  part(scene, [405, 560, 1012, 570], PLATE, PLATE + 0.003, RUST);
  part(scene, [405, 787, 1012, 800], PLATE, PLATE + 0.003, RUST);
  for (let i = 0; i < 12; i++)
    part(scene, [410 + i * 50.6, 790, 414 + i * 50.6, 797], PLATE, PLATE + 0.0045, { colour: '#d9cfc0' });

  breaker(scene, 492, 0);
  meter(scene, 596, 620);
  breaker(scene, 700, 1);
  meter(scene, 804, 620);
  breaker(scene, 908, 2);

  part(scene, [490, 968, 644, 1104], PLATE, FRONT + 0.01, BREAKER);
  for (const area of [
    [500, 985, 541, 993],
    [500, 1002, 528, 1006],
    [500, 1040, 538, 1056],
    [500, 1072, 512, 1096],
    [526, 1072, 538, 1096],
    [592, 1084, 632, 1096],
  ] as Area[])
    part(scene, area, FRONT + 0.01, FRONT + 0.0115, { colour: '#a3a6a5' });
  part(scene, [630, 1030, 640, 1038], FRONT + 0.01, FRONT + 0.012, DARK);
  part(scene, [645, 968, 700, 1104], PLATE, FRONT + 0.008, RED);
  part(scene, [662, 1000, 666, 1086], FRONT + 0.008, FRONT + 0.0095, { colour: '#8f4a40' });
  part(scene, [674, 1010, 678, 1074], FRONT + 0.008, FRONT + 0.0095, { colour: '#8f4a40' });
  smallBreaker(scene, 702, 3);
  meter(scene, 804, 968, ['231', '2.4']);

  for (const x of [361, 1039]) for (const y of [558, 1168]) screw(scene, x, y);
  for (const z of [-0.26, 0, 0.26]) gland(scene, BOARD.z + z);
  scene.glass.push({
    origin: [WEST - DOOR, up(1200), across(303)],
    u: [0, 0, across(1097) - across(303)],
    v: [0, up(540) - up(1200), 0],
  });
}

/** A block between two distances from the wall. */
function part(scene: Scene, [left, top, right, bottom]: Area, from: number, to: number, style: Style) {
  const [z0, z1, y0, y1] = [across(left), across(right), up(bottom), up(top)];
  const probeAt: Style = { light: LIGHT.one, probe: [-0.3, 0, 0], ...style };
  scene.solid.box(WEST - to, y0, z0, WEST - from, y1, z1, probeAt, 'x+');
}

/** A lid as wide as the board, slightly rounded like the pressed plastic it is. */
function lid(scene: Scene, top: number, bottom: number) {
  const [y0, y1, z0, z1] = [up(bottom), up(top), across(300), across(1100)];
  const half = (y1 - y0) / 2;
  /** The outline from the wall below to the wall above, as distance and height. */
  const outline = (t: number): [number, number] => {
    const a = (t - 0.5) * Math.PI;
    const power = (x: number, p: number) => Math.sign(x) * Math.abs(x) ** p;
    return [BOARD.depth * power(Math.cos(a), 0.16), y0 + half + half * power(Math.sin(a), 0.32)];
  };
  const face: Surface = (u, v) => {
    const [[d, y], [d0, h0], [d1, h1]] = [outline(v), outline(Math.max(0, v - 0.01)), outline(Math.min(1, v + 0.01))];
    return [[WEST - d, y, mix(z0, z1, u)], norm([-(h1 - h0), -(d1 - d0), 0])];
  };
  scene.solid.surface(1, 28, face, LID, [2, 8]);
  for (const [z, way] of [
    [z0, -1],
    [z1, 1],
  ]) {
    const side: Surface = (u, v) => {
      const [d, y] = outline(way > 0 ? 1 - v : v);
      return [
        [WEST - d * u, y, z],
        [0, 0, way],
      ];
    };
    scene.solid.surface(1, 28, side, {
      ...LID,
      probeAt: [
        [WEST - 0.15, y0 + half, z + way * 0.2],
        [0, 0, way],
      ],
    });
  }
}

/** A breaker for two lines, switched on. Its number says which lever of the shader it is. */
function breaker(scene: Scene, x: number, extra: number) {
  const lever: Style = { ...DARK, material: MATERIAL.lever, extra };
  part(scene, [x, 620, x + 100, 748], PLATE, FRONT, BREAKER);
  part(scene, [x + 3, 624, x + 97, 634], FRONT, FRONT + 0.002, { colour: '#8b4a3c' });
  part(scene, [x + 3, 660, x + 97, 700], FRONT, FRONT + 0.008, BREAKER);
  part(scene, [x + 2, 662, x + 98, 684], FRONT, FRONT + 0.026, lever);
  for (const left of [x + 10, x + 58]) {
    part(scene, [left, 684, left + 32, 700], FRONT, FRONT + 0.014, lever);
    part(scene, [left + 4, 716, left + 26, 720], FRONT, FRONT + 0.0015, PRINT);
    part(scene, [left + 4, 726, left + 18, 729], FRONT, FRONT + 0.0015, PRINT);
  }
}

/** The narrow kind with grey levers. */
function smallBreaker(scene: Scene, x: number, extra: number) {
  part(scene, [x, 968, x + 101, 1104], PLATE, FRONT, { colour: '#b2b9c0' });
  part(scene, [x + 4, 985, x + 97, 988], FRONT, FRONT + 0.002, { colour: '#3a4250' });
  for (const left of [x + 1, x + 52]) {
    part(scene, [left, 1018, left + 48, 1072], FRONT, FRONT + 0.009, { colour: '#c4c9cd' });
    const lever: Style = { colour: '#6a7076', material: MATERIAL.lever, extra };
    part(scene, [left + 12, 1042, left + 34, 1054], FRONT + 0.009, FRONT + 0.02, lever);
    part(scene, [left + 6, 998, left + 28, 1001], FRONT, FRONT + 0.0015, PRINT);
  }
}

/** Shows voltage and current. The numbers and the green lamps are there only on the one that is written on. */
function meter(scene: Scene, x: number, y: number, numbers?: [string, string]) {
  part(scene, [x, y, x + 101, y + 136 * (numbers ? 1 : 0.94)], PLATE, FRONT + 0.004, BREAKER);
  const face = FRONT + 0.004;
  const windows: Area[] = [
    [x + 28, y + 15, x + 94, y + 51],
    [x + 28, y + 60, x + 94, y + 96],
  ];
  windows.forEach((area, i) => {
    part(scene, area, face, face + 0.002, DARK);
    if (numbers) write(scene, numbers[i], area, face + 0.002);
  });
  for (let i = 0; i < 4; i++)
    disc(scene, x + 14, y + 23 + i * 19, 4.6, face + 0.002, numbers && i ? READY : { colour: '#33383a' });
  part(scene, [x + 8, y + 104, x + 94, y + 123], face, face + 0.0015, { colour: '#aeb2b3' });
  for (let i = 0; i < 4; i++) disc(scene, x + 19 + i * 21, y + 113.5, 7.5, face + 0.004, { colour: '#d6d8d7' });
}

/** Which of the seven strokes of a display each digit lights: a is the top one, then clockwise, g is the middle. */
const STROKES: Record<string, string> = { 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc' };

/** Writes a number into a window, from its right edge. */
function write(scene: Scene, number: string, [, top, right, bottom]: Area, from: number) {
  const [tall, wide, thick, gap] = [26, 14.5, 4.4, 5.5];
  const [y, middle] = [(top + bottom - tall) / 2, (top + bottom) / 2];
  let x = right - 5;
  for (const sign of [...number].reverse()) {
    if (sign === '.') {
      part(scene, [x + 0.6, y + tall - thick, x + gap - 0.6, y + tall], from, from + 0.0015, DIGIT);
      continue;
    }
    x -= wide;
    const [r, low, half] = [x + wide, y + tall, thick / 2];
    const strokes: Record<string, Area> = {
      a: [x + thick, y, r - thick, y + thick],
      b: [r - thick, y + 1, r, middle - 0.6],
      c: [r - thick, middle + 0.6, r, low - 1],
      d: [x + thick, low - thick, r - thick, low],
      e: [x, middle + 0.6, x + thick, low - 1],
      f: [x, y + 1, x + thick, middle - 0.6],
      g: [x + thick, middle - half, r - thick, middle + half],
    };
    for (const k of STROKES[sign]) part(scene, strokes[k], from, from + 0.0015, DIGIT);
    x -= gap;
  }
}

/** A small round thing on the front. */
function disc(scene: Scene, x: number, y: number, radius: number, from: number, style: Style) {
  const [middle, r]: [Vec, number] = [[WEST - from, up(y), across(x)], radius * PHOTO.z];
  const face: Surface = (u, v) => {
    const a = u * TAU;
    return [
      [middle[0], middle[1] + Math.cos(a) * r * v, middle[2] + Math.sin(a) * r * v],
      [-1, 0, 0],
    ];
  };
  scene.solid.surface(12, 1, face, {
    ...style,
    probeAt: [
      [middle[0] - 0.3, middle[1], middle[2]],
      [-1, 0, 0],
    ],
  });
}

function screw(scene: Scene, x: number, y: number) {
  disc(scene, x, y, 12, DOOR - 0.012, { colour: '#8f9291' });
  disc(scene, x, y, 8.5, DOOR - 0.01, { colour: '#4c4f51', material: MATERIAL.metal });
  part(scene, [x - 6, y - 1.2, x + 6, y + 1.2], DOOR - 0.01, DOOR - 0.0092, DARK);
}

/** Where a cable comes in: a nut on the lid, and a little higher the clip that holds the cable on the wall. */
function gland(scene: Scene, z: number) {
  const nut: [number, number][] = [
    [0.05, 0],
    [0.088, 0],
    [0.088, 0.03],
    [0.076, 0.036],
    [0.076, 0.062],
    [0.066, 0.076],
    [0.05, 0.078],
  ];
  const top = BOARD.y + BOARD.height - 0.004;
  // Its light is measured around the outside, a little away from the nut, because its foot is hidden in the lid.
  const chart = scene.solid.addChart(8, 2, (u, v) => {
    const way: Vec = [Math.cos(u * TAU), 0, -Math.sin(u * TAU)];
    return [add([WEST - 0.1, top + mix(0.012, 0.07, v), z], mul(way, 0.092)), way];
  });
  scene.solid.turned([WEST - 0.1, top, z], nut, 18, { colour: '#8b8e8f', chart });
  const bow = Array.from({ length: 11 }, (_, i): Vec => {
    const a = (i / 10) * Math.PI;
    return [WEST - 0.095 - Math.sin(a) * 0.062, top + 0.2, z - Math.cos(a) * 0.062];
  });
  const feet: Vec[] = [
    [WEST - 0.005, top + 0.2, z - 0.062],
    [WEST - 0.005, top + 0.2, z + 0.062],
  ];
  scene.solid.tube([feet[0], ...bow, feet[1]], 0.009, { colour: '#b9bbb8', probe: [-0.3, 0, 0] }, 6);
}

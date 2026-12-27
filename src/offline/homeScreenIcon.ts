import { crc32, deflateSync } from 'node:zlib';

type Colour = readonly [red: number, green: number, blue: number];
type Shape = { colour: Colour; covers: (x: number, y: number) => boolean };

// The picture is 100 by 100, x to the right and y down. Android may cut it to a circle of radius 40 round
// the middle, so the castle keeps inside that.
const lit: Colour = [250, 246, 236];
const stone: Colour = [231, 224, 212];
const shade: Colour = [190, 184, 184];
const roof: Colour = [88, 104, 132];
const roofShade: Colour = [66, 79, 106];
const glow: Colour = [255, 196, 92];
const nearHill: Colour = [70, 92, 84];
const farHill: Colour = [126, 146, 158];

const box = (left: number, top: number, right: number, bottom: number, colour: Colour): Shape =>
  ({ colour, covers: (x, y) => x >= left && x < right && y >= top && y < bottom });
const arch = (middle: number, half: number, top: number, bottom: number, colour: Colour): Shape =>
  ({ colour, covers: (x, y) => y < bottom && Math.abs(x - middle) < half && (y > top + half || Math.hypot(x - middle, y - top - half) < half) });
/** A pointed roof, its slopes hollowed like the towers' in the castle. */
const spire = (middle: number, half: number, top: number, bottom: number, colour: Colour, from = -1): Shape =>
  ({ colour, covers: (x, y) => y >= top && y < bottom && x - middle > from * half && Math.abs(x - middle) < half * ((y - top) / (bottom - top)) ** 1.25 });
const hill = (height: (x: number) => number, colour: Colour): Shape => ({ colour, covers: (x, y) => y > height(x) });
/** A battlement: merlons as wide as the gaps between them. */
const merlons = (left: number, right: number, top: number, bottom: number, count: number, colour: Colour): Shape => {
  const width = (right - left) / (count * 2 - 1);
  return { colour, covers: (x, y) => y >= top && y < bottom && x >= left && x < right && Math.floor((x - left) / width) % 2 === 0 };
};

/** A round tower: lit on its left, in shade on its right, with a battlement and a spire. */
function tower(middle: number, half: number, top: number, bottom: number, spireTop: number): Shape[] {
  return [
    spire(middle, half * 0.95, spireTop, top - 1, roof),
    spire(middle, half * 0.95, spireTop, top - 1, roofShade, 0.12),
    box(middle - half, top, middle + half, bottom, stone),
    box(middle - half, top, middle - half * 0.35, bottom, lit),
    box(middle + half * 0.4, top, middle + half, bottom, shade),
    box(middle - half - 1, top - 1, middle + half + 1, top + 2, stone),
    box(middle + half * 0.4, top - 1, middle + half + 1, top + 2, shade),
    merlons(middle - half - 1, middle + half + 1, top - 4, top - 1, 4, stone),
  ];
}

/** From the back to the front. */
const picture: Shape[] = [
  hill((x) => 66 - 9 * Math.sin(x / 15 + 0.6) - 3 * Math.sin(x / 6), farHill),
  ...tower(50, 9, 38, 76, 13),
  arch(50, 2.4, 42.5, 50, glow),
  box(28, 55, 72, 78, stone),
  merlons(28, 72, 51.5, 55, 9, stone),
  ...tower(28, 6.5, 49, 80, 30),
  ...tower(72, 6.5, 49, 80, 30),
  arch(28, 1.6, 56, 62, glow),
  arch(72, 1.6, 56, 62, glow),
  arch(50, 6.5, 60, 80, shade),
  arch(50, 5, 61.5, 80, glow),
  hill((x) => 77 + ((x - 50) / 14) ** 2 * 0.7, nearHill),
];

/** An evening sky: blue overhead, and peach at the horizon. */
function sky(y: number): Colour {
  const down = Math.min(1, y / 68);
  return [96 + 158 * down, 122 + 84 * down, 168 + 8 * down];
}

const gold: Colour = [240, 190, 74];
const goldLit: Colour = [255, 226, 138];
const goldShade: Colour = [184, 126, 44];
const ruby: Colour = [186, 44, 62];
const sapphire: Colour = [62, 104, 178];
const moon: Colour = [246, 238, 208];
const nightStone: Colour = [58, 62, 92];
const nightEdge: Colour = [92, 98, 134];
const disc = (cx: number, cy: number, radius: number, colour: Colour): Shape => ({ colour, covers: (x, y) => Math.hypot(x - cx, y - cy) < radius });
/** One point of a crown: a triangle from its foot, as wide as `half` each way, up to its tip. */
const point = (foot: number, half: number, tip: number, top: number, bottom: number, colour: Colour): Shape =>
  ({ colour, covers: (x, y) => y >= top && y < bottom && Math.abs(x - (tip + (foot - tip) * ((y - top) / (bottom - top)))) < (half * (y - top)) / (bottom - top) });

/** The heist's: the crown on a battlement, before the moon. */
const crown: Shape[] = [
  disc(50, 43, 31, moon),
  point(35, 9, 28, 34, 60, goldShade),
  point(65, 9, 72, 34, 60, goldShade),
  point(50, 12, 50, 25, 60, gold),
  point(39, 8.5, 38, 32, 60, gold),
  point(61, 8.5, 62, 32, 60, gold),
  ...([[28, 33, 2.8], [72, 33, 2.8], [38, 31, 2.8], [62, 31, 2.8], [50, 24, 3.4]] as const).map(([x, y, radius]) => disc(x, y, radius, goldLit)),
  box(28, 55, 72, 67, gold),
  box(28, 55, 72, 57, goldLit),
  box(28, 65, 72, 67, goldShade),
  disc(50, 61, 3.4, ruby),
  disc(38, 61, 2.5, sapphire),
  disc(62, 61, 2.5, sapphire),
  merlons(-4, 104, 67, 77, 5, nightStone),
  box(0, 77, 100, 100, nightStone),
  box(0, 77, 100, 78.5, nightEdge),
];
/** A night sky, lighter low down. */
const night = (y: number): Colour => {
  const down = Math.min(1, y / 75);
  return [22 + 34 * down, 26 + 36 * down, 56 + 52 * down];
};

const PICTURES = { castle: { shapes: picture, behind: sky }, crown: { shapes: crown, behind: night } } as const;
export type IconPicture = keyof typeof PICTURES;

function colourAt({ shapes, behind }: (typeof PICTURES)[IconPicture], x: number, y: number) {
  for (let i = shapes.length - 1; i >= 0; i--) if (shapes[i].covers(x, y)) return shapes[i].colour;
  return behind(y);
}

function chunk(name: string, data: Buffer) {
  const body = Buffer.concat([Buffer.from(name, 'latin1'), data]);
  const size = Buffer.alloc(4);
  size.writeUInt32BE(data.length);
  const check = Buffer.alloc(4);
  check.writeUInt32BE(crc32(body));
  return Buffer.concat([size, body, check]);
}

/** A site's icon for a phone's home screen, as a square PNG with no transparency: the castle, or the heist's crown. */
export function drawHomeScreenIcon(size: number, of: IconPicture = 'castle') {
  // Across and down each pixel, to smooth the edges. The large ones need fewer.
  const samples = size < 256 ? 3 : 2;
  const row = size * 3 + 1;
  const pixels = Buffer.alloc(size * row);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const sum = [0, 0, 0];
      for (let s = 0; s < samples * samples; s++) {
        const x = (i + ((s % samples) + 0.5) / samples) * 100 / size;
        const y = (j + (Math.floor(s / samples) + 0.5) / samples) * 100 / size;
        colourAt(PICTURES[of], x, y).forEach((value, channel) => { sum[channel] += value; });
      }
      sum.forEach((value, channel) => { pixels[j * row + 1 + i * 3 + channel] = Math.round(value / samples ** 2); });
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  // 8 bits a channel, in red, green and blue.
  header.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(pixels, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

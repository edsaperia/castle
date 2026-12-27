// The camera over the tavern's table between two scenes, as plain numbers: it looks at a place on the plan from the viewer's
// side, aslant or from straight above, always as far off, and closer only by its lens. So a picture of the table made from
// there can be laid under what is drawn, for both keep to the same table. Lengths are metres of the table, from the middle of the
// sheet: x to the right, y up the sheet, and h over it.
import places from '../../tavern/places.json';

const { above, slant } = places;
const right = Math.PI / 2;
/** How far it looks down: aslant, and from straight above. */
export const PITCH = { slant: (slant.pitch * Math.PI) / 180, above: right } as const;

export interface TableCamera {
  /** What it looks at on the sheet, and how far down it looks. */
  readonly at: readonly [number, number];
  readonly pitch: number;
  /** Metres of the table from the picture's foot to its top, at the place it looks at. */
  readonly tall: number;
}
export type OnPicture = readonly [x: number, y: number];

/** Where a place is on a picture so wide and high, and how many of its pixels a metre is there. */
export function project({ at, pitch, tall }: TableCamera, wide: number, high: number): (x: number, y: number, h?: number) => { readonly at: OnPicture; readonly metre: number } {
  const [s, c] = [Math.sin(pitch), Math.cos(pitch)];
  return (x, y, h = 0) => {
    const [dx, dy] = [x - at[0], y - at[1]];
    const metre = ((high / tall) * above.over) / (above.over + dy * c - h * s);
    return { at: [wide / 2 + dx * metre, high / 2 - (dy * s + h * c) * metre], metre };
  };
}

/** The place on the table that a point of a picture shows, for a picture `aspect` wide and 1 high, from its middle, y up. */
function shown({ pitch, tall }: TableCamera, x: number, y: number): readonly [number, number] {
  const [s, c] = [Math.sin(pitch), Math.cos(pitch)];
  // y tall / over = dy s / (over + dy c)
  const k = (y * tall) / above.over;
  const dy = (k * above.over) / (s - k * c);
  return [(x * tall * (above.over + dy * c)) / above.over, dy];
}

/** The two pictures of the table, each by the camera it was made from. */
export const PICTURES = {
  slant: { camera: { at: [0, 0], pitch: PITCH.slant, tall: slant.tall } as TableCamera, aspect: slant.aspect },
  above: { camera: { at: [0, 0], pitch: PITCH.above, tall: above.tall } as TableCamera, aspect: above.aspect },
} as const;

/** How a picture, laid out `size` wide from the corner, is to be turned for its table to be where the camera sees it: a CSS `matrix3d`. */
export function laid({ camera: own, aspect }: (typeof PICTURES)[keyof typeof PICTURES], camera: TableCamera, wide: number, high: number, size: number): string {
  const to = project(camera, wide, high);
  const corners = ([[0, 0], [1, 0], [1, 1], [0, 1]] as const).map(([i, j]) => {
    const [x, y] = shown(own, (i - 0.5) * aspect, 0.5 - j);
    return { from: [i * size, (j * size) / aspect] as const, to: to(x, y).at };
  });
  // Eight numbers that take the four corners where they go.
  const rows = corners.flatMap(({ from: [x, y], to: [u, v] }) => [[x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]]);
  for (let i = 0; i < 8; i++) {
    const best = rows.slice(i).reduce((most, row, k) => (Math.abs(row[i]) > Math.abs(rows[most][i]) ? i + k : most), i);
    [rows[i], rows[best]] = [rows[best], rows[i]];
    for (let j = 0; j < 8; j++) {
      if (j === i) continue;
      const by = rows[j][i] / rows[i][i];
      for (let k = i; k < 9; k++) rows[j][k] -= by * rows[i][k];
    }
  }
  const [a, b, c, d, e, f, g, h] = rows.map((row, i) => row[8] / row[i]);
  return `matrix3d(${[a, d, 0, g, b, e, 0, h, 0, 0, 1, 0, c, f, 0, 1].map((one) => one.toPrecision(12)).join(',')})`;
}

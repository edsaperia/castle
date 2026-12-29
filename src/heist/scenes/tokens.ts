// The tokens on the plan (../telling/board.ts), drawn small: a coin for what there is to take, and for everything else a round
// piece of slate with a few strokes on it. Each in a box from -1 to 1, its foot at the middle below.
import type { ThingKind } from '../../play/carry';
import { COIN, LOOT_COINS } from '../lootCoins';
import type { Token } from '../telling/telling';

/** Whoever is in the way is on red. */
const PALE = '#fbf1d6';
const [GOLD, DARK, SLATE, CHALK, ALARM] = ['#ffd257', '#7a4a10', '#16283b', '#eaf3fa', '#a3271c'] as const;
type Pen = CanvasRenderingContext2D;
type Stroke = readonly (readonly [number, number])[];

const lines = (pen: Pen, ...all: readonly Stroke[]) => {
  pen.beginPath();
  for (const line of all) line.forEach(([x, y], i) => pen[i ? 'lineTo' : 'moveTo'](x, y));
  pen.stroke();
};
const round = (pen: Pen, x: number, y: number, r: number, from = 0, to = 2 * Math.PI) => { pen.beginPath(); pen.arc(x, y, r, from, to); pen.stroke(); };

/** A guard, by his helmet and his nose. */
function helmet(pen: Pen, y: number, k = 1) {
  pen.save();
  pen.translate(-0.12 * (1 - k) * 7, y);
  pen.scale(k, k);
  pen.beginPath(); pen.arc(0, 0, 0.5, Math.PI, 0); pen.lineTo(0.5, 0.16); pen.lineTo(-0.5, 0.16); pen.closePath();
  pen.fillStyle = CHALK; pen.fill(); pen.stroke();
  lines(pen, [[-0.62, 0.18], [0.62, 0.18]], [[0, 0.18], [0, 0.48]], [[0, -0.5], [0, -0.66]]);
  pen.restore();
}
/** What each has on it. */
const DRAWN: Readonly<Record<Exclude<Token, 'treasure' | 'friend'>, (pen: Pen) => void>> = {
  guard(pen) { helmet(pen, 0.08); },
  asleep(pen) { helmet(pen, 0.2, 0.86); lines(pen, [[0.2, -0.62], [0.56, -0.62], [0.2, -0.2], [0.56, -0.2]]); },
  key(pen) { round(pen, -0.3, 0, 0.24); lines(pen, [[-0.06, 0], [0.58, 0], [0.58, 0.26]], [[0.34, 0], [0.34, 0.2]]); },
  rope(pen) { round(pen, 0, 0.05, 0.46); round(pen, 0.04, 0.02, 0.24); lines(pen, [[0.4, 0.3], [0.62, 0.52]]); },
  window(pen) { pen.beginPath(); pen.moveTo(-0.34, 0.5); pen.lineTo(-0.34, -0.12); pen.arc(0, -0.12, 0.34, Math.PI, 0); pen.lineTo(0.34, 0.5); pen.closePath(); pen.fillStyle = '#ffe9a6'; pen.fill(); pen.stroke(); lines(pen, [[-0.34, -0.12], [-0.62, -0.26], [-0.62, 0.36], [-0.34, 0.5]], [[0.34, -0.12], [0.62, -0.26], [0.62, 0.36], [0.34, 0.5]]); },
  door(pen) { lines(pen, [[-0.4, 0.52], [-0.4, -0.52], [0.3, -0.52], [0.3, 0.52]], [[-0.4, 0.52], [0.06, 0.66], [0.06, -0.36], [-0.4, -0.52]]); },
  wall(pen) { lines(pen, [[-0.55, -0.4], [-0.1, -0.4], [-0.22, -0.12], [-0.06, 0.12], [-0.2, 0.44], [-0.55, 0.44]], [[0.55, -0.4], [0.2, -0.4], [0.1, -0.1], [0.26, 0.14], [0.14, 0.44], [0.55, 0.44]], [[-0.55, 0.02], [-0.16, 0.02]], [[0.55, 0.02], [0.2, 0.02]]); },
  dark(pen) { round(pen, 0, -0.08, 0.3); lines(pen, [[-0.16, 0.22], [-0.16, 0.46], [0.16, 0.46], [0.16, 0.22]], [[-0.6, 0.56], [0.6, -0.6]]); },
  lamp(pen) { round(pen, 0, -0.08, 0.3); lines(pen, [[-0.16, 0.22], [-0.16, 0.46], [0.16, 0.46], [0.16, 0.22]], [[0, -0.6], [0, -0.5]], [[-0.52, -0.38], [-0.42, -0.3]], [[0.52, -0.38], [0.42, -0.3]]); },
  lift(pen) { lines(pen, [[-0.4, 0.5], [-0.4, -0.2], [0.4, -0.2], [0.4, 0.5], [-0.4, 0.5]], [[0, -0.2], [0, -0.66]], [[-0.18, 0.28], [0, 0.04], [0.18, 0.28]]); },
  dinner(pen) { lines(pen, [[-0.6, 0.34], [0.6, 0.34]], [[-0.44, 0.34], [-0.44, 0.2]]); pen.beginPath(); pen.arc(0, 0.26, 0.46, Math.PI, 0); pen.stroke(); round(pen, 0, -0.28, 0.08); },
  water(pen) { lines(pen, [[-0.55, 0.12], [-0.4, 0.48], [0.4, 0.48], [0.55, 0.12], [-0.55, 0.12]], [[0, 0.12], [0, -0.46]], [[-0.34, -0.1], [-0.18, -0.42], [0, -0.46], [0.18, -0.42], [0.34, -0.1]]); },
  draught(pen) { lines(pen, [[-0.36, -0.3], [-0.3, 0.5], [0.3, 0.5], [0.36, -0.3], [-0.36, -0.3]], [[0.34, -0.1], [0.6, -0.06], [0.54, 0.3], [0.32, 0.3]], [[-0.14, -0.5], [-0.06, -0.62]], [[0.1, -0.46], [0.18, -0.6]]); },
  grille(pen) { lines(pen, ...[-0.44, -0.15, 0.15, 0.44].map((x): Stroke => [[x, -0.55], [x, 0.55]]), [[-0.58, -0.28], [0.58, -0.28]], [[-0.58, 0.2], [0.58, 0.2]]); },
  lever(pen) { round(pen, 0, 0, 0.4); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; lines(pen, [[Math.cos(a) * 0.4, Math.sin(a) * 0.4], [Math.cos(a) * 0.6, Math.sin(a) * 0.6]]); } round(pen, 0, 0, 0.1); },
  vault(pen) { round(pen, 0, 0, 0.56); round(pen, 0, 0, 0.18); for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2 + 0.4; lines(pen, [[Math.cos(a) * 0.18, Math.sin(a) * 0.18], [Math.cos(a) * 0.4, Math.sin(a) * 0.4]]); } },
  box(pen) { lines(pen, [[-0.52, -0.14], [0.52, -0.14], [0.52, 0.44], [-0.52, 0.44], [-0.52, -0.14], [-0.4, -0.42], [0.4, -0.42], [0.52, -0.14]], [[0, -0.02], [0, 0.18]]); },
  mill(pen) { round(pen, 0, 0, 0.5); for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; lines(pen, [[0, 0], [Math.cos(a) * 0.64, Math.sin(a) * 0.64]]); } },
  bridge(pen) { lines(pen, [[-0.62, 0.36], [0.62, 0.36]], [[-0.62, 0.36], [-0.62, -0.4]], [[0.62, 0.36], [0.62, -0.4]], [[-0.62, -0.4], [0.3, 0.36]], [[0.62, -0.4], [-0.3, 0.36]]); },
};

/** Each thing's own drawing, for the pen (../lootCoins.ts). */
const drawings = new Map<ThingKind, readonly { readonly path: Path2D; readonly fill: string }[]>();
/** What there is to take is a coin with the thing itself on it, or a cut stone; the great prize a larger one, or with a crown. */
function coin(pen: Pen, isPrize: boolean, kind?: ThingKind) {
  const own = kind && LOOT_COINS[kind];
  pen.beginPath(); pen.arc(0, 0, 0.92, 0, 7);
  [pen.fillStyle, pen.strokeStyle, pen.lineWidth] = own ? [PALE, isPrize ? GOLD : '#d9a93c', isPrize ? 0.2 : 0.14] : [GOLD, DARK, 0.12];
  pen.fill(); pen.stroke();
  if (own) {
    if (!drawings.has(kind)) drawings.set(kind, own.map(({ d, fill }) => ({ path: new Path2D(d), fill })));
    pen.scale(0.94 / COIN.radius, 0.94 / COIN.radius);
    pen.translate(-COIN.middle, -COIN.middle);
    for (const { path, fill } of drawings.get(kind)!) { pen.fillStyle = fill; pen.fill(path); }
    return;
  }
  [pen.fillStyle, pen.lineWidth] = [DARK, 0.1];
  pen.beginPath();
  if (isPrize) { pen.moveTo(-0.5, 0.34); pen.lineTo(-0.56, -0.32); pen.lineTo(-0.26, 0.02); pen.lineTo(0, -0.46); pen.lineTo(0.26, 0.02); pen.lineTo(0.56, -0.32); pen.lineTo(0.5, 0.34); }
  else { pen.moveTo(-0.26, -0.36); pen.lineTo(0.26, -0.36); pen.lineTo(0.5, -0.06); pen.lineTo(0, 0.46); pen.lineTo(-0.5, -0.06); }
  pen.closePath(); pen.fill();
}

/** One of them, its middle at a place, so large to each side: `lit` where it is used now, `alpha` how strong. */
export function drawToken(pen: Pen, token: Exclude<Token, 'friend'>, [x, y]: readonly [number, number], size: number, { alpha = 1, isPrize = false, kind, lit = 0 }: { readonly alpha?: number; readonly isPrize?: boolean; readonly kind?: ThingKind; readonly lit?: number } = {}) {
  if (size <= 0 || alpha <= 0) return;
  pen.save();
  pen.translate(x, y);
  pen.scale(size, size);
  pen.globalAlpha = alpha;
  pen.lineCap = pen.lineJoin = 'round';
  // It lies on the paper.
  pen.beginPath(); pen.ellipse(0.12, 0.2, 0.98, 0.94, 0, 0, 7);
  pen.fillStyle = 'rgb(6 14 24 / 45%)'; pen.fill();
  if (lit > 0) {
    const glow = pen.createRadialGradient(0, 0, 0.7, 0, 0, 2);
    glow.addColorStop(0, `rgb(255 226 130 / ${0.85 * lit})`); glow.addColorStop(1, 'rgb(255 226 130 / 0%)');
    pen.beginPath(); pen.arc(0, 0, 2, 0, 7); pen.fillStyle = glow; pen.fill();
  }
  if (token === 'treasure') coin(pen, isPrize, kind);
  else {
    pen.beginPath(); pen.arc(0, 0, 0.95, 0, 7);
    [pen.fillStyle, pen.strokeStyle, pen.lineWidth] = [token === 'guard' || token === 'asleep' ? ALARM : SLATE, lit > 0.4 ? GOLD : CHALK, 0.1];
    pen.fill(); pen.stroke();
    [pen.strokeStyle, pen.lineWidth] = [lit > 0.4 ? GOLD : CHALK, 0.12];
    DRAWN[token](pen);
  }
  pen.restore();
}

/** A tick by hand, over whatever has been done: `share` of it. */
export function drawTick(pen: Pen, [x, y]: readonly [number, number], size: number, share: number) {
  if (share <= 0) return;
  const at = [[-0.55, 0.05], [-0.12, 0.5], [0.75, -0.7]] as const;
  const [first, second] = [Math.min(1, share * 3), Math.max(0, share * 1.5 - 0.5)];
  pen.save();
  pen.translate(x, y);
  pen.scale(size, size);
  pen.lineCap = pen.lineJoin = 'round';
  for (const [colour, wide] of [[SLATE, 0.5], ['#fdf3d8', 0.26]] as const) {
    [pen.strokeStyle, pen.lineWidth] = [colour, wide];
    pen.beginPath();
    pen.moveTo(...at[0]);
    pen.lineTo(at[0][0] + (at[1][0] - at[0][0]) * first, at[0][1] + (at[1][1] - at[0][1]) * first);
    if (second > 0) pen.lineTo(at[1][0] + (at[2][0] - at[1][0]) * second, at[1][1] + (at[2][1] - at[1][1]) * second);
    pen.stroke();
  }
  pen.restore();
}

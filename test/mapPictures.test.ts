// The drawings on the campaign's map: one for each castle and each tavern, and each within the place that the map has for it.
import { describe, expect, it } from 'vitest';
import { CASTLE_PICTURES } from '../src/campaign/castlePictures';
import { CASTLES } from '../src/campaign/castles';
import { spotOf, SHEET, tall, tavernSpot, wideOf } from '../src/campaign/drawMap';
import { TAVERN_PICTURES } from '../src/campaign/tavernPictures';

/** How far a drawing reaches: every number of its paths, moved as the groups it is in are. The points that bend a curve count too. */
function reachOf(svg: string) {
  const inside: { x: number; y: number; size: number }[] = [{ x: 0, y: 0, size: 1 }];
  const [xs, ys]: number[][] = [[], []];
  const put = (x: number, y: number) => { const { x: dx, y: dy, size } = inside.at(-1)!; xs.push(dx + x * size); ys.push(dy + y * size); };
  for (const [tag, d] of svg.matchAll(/<(?:g transform="[^"]*"|\/g|path class="(?:ink|ink is-fine|ink is-water|paper|roof|dark|shade)" d="([^"]*)"\/|[^>]*)>/g)) {
    const moved = /translate\((-?[\d.]+) (-?[\d.]+)\)(?: scale\(([\d.]+)\))?/.exec(tag);
    if (moved) { const { x, y, size } = inside.at(-1)!; inside.push({ x: x + Number(moved[1]) * size, y: y + Number(moved[2]) * size, size: size * Number(moved[3] ?? 1) }); }
    else if (tag === '</g>') inside.pop();
    // A ring's arcs are not places.
    else if (d && !d.includes('a')) for (const [, x, y] of d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)) put(Number(x), Number(y));
  }
  expect(inside).toHaveLength(1);
  expect(xs.length).toBeGreaterThan(10);
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), foot: Math.max(...ys) };
}

describe.each(CASTLES.map((castle) => [castle.name, castle] as const))('on the map, %s', (_, castle) => {
  const { castle: drawn, find, findAt } = CASTLE_PICTURES[castle.id];

  it('has a castle of its own, under its name and its stars, and wide enough for the bars in its wall', () => {
    const { left, right, top } = reachOf(drawn().replace(/<path class="ink is-(?:fine|water)"[^>]*>/g, ''));
    expect(drawn()).not.toMatch(/NaN|undefined/);
    // Not of the land about it, which is in the finer lines. The stars reach down to where the tallest tower may go.
    expect(-top).toBeLessThanOrEqual(tall(castle));
    expect(-top).toBeGreaterThan(90);
    expect(Math.min(-left, right)).toBeGreaterThan(wideOf(castle) * 0.27 + 12);
    expect(drawn()).toContain('class="flag"');
  });

  it('has a tavern of its own, that fits under it', () => {
    const { left, right, top, foot } = reachOf(TAVERN_PICTURES[castle.id]());
    expect(-top).toBeLessThan(90);
    expect(foot).toBeLessThan(16);
    expect(Math.max(-left, right)).toBeLessThan(66);
    expect(TAVERN_PICTURES[castle.id]()).toContain('class="window"');
  });

  it('has something to find by it, on the sheet and clear of the castle’s gate and tavern', () => {
    const [x, y] = [0, 1].map((k) => spotOf(castle)[k] + findAt[k]);
    const { left, right, top, foot } = reachOf(find());
    expect(x + left > 36 && x + right < SHEET.wide - 36 && y + top > 32 && y + foot < SHEET.high - 32).toBe(true);
    expect(Math.hypot(x - tavernSpot(castle)[0], y - tavernSpot(castle)[1])).toBeGreaterThan(50);
    expect(Math.hypot(...findAt)).toBeGreaterThan(80);
  });
});

it('each castle is plainly larger than the one before it, wider or higher and never less', () => {
  const sizes = CASTLES.map((castle) => { const { left, right, top } = reachOf(CASTLE_PICTURES[castle.id].castle().replace(/<path class="(?:ink is-(?:fine|water)|sea)"[^>]*>/g, '')); return { wide: right - left, high: -top }; });
  for (const [i, { wide, high }] of sizes.slice(1).entries()) {
    expect(wide, CASTLES[i + 1].name).toBeGreaterThan(sizes[i].wide * 0.97);
    expect(high, CASTLES[i + 1].name).toBeGreaterThan(sizes[i].high);
    expect(wide * high, CASTLES[i + 1].name).toBeGreaterThan(sizes[i].wide * sizes[i].high * 1.1);
  }
  expect(sizes[6].wide).toBeGreaterThan(sizes[0].wide * 2);
  expect(sizes[6].high).toBeGreaterThan(sizes[0].high * 2);
});

it('no two castles or taverns on the map are drawn alike', () => {
  for (const all of [CASTLES.map(({ id }) => CASTLE_PICTURES[id].castle()), CASTLES.map(({ id }) => TAVERN_PICTURES[id]())]) expect(new Set(all).size).toBe(7);
});

// The coin of each thing there is to take (src/heist/lootCoins.ts): one for every thing, and each fits its disc.
import { describe, expect, it } from 'vitest';
import { LOOT } from '../src/heist/loot';
import { COIN, LOOT_COINS } from '../src/heist/lootCoins';

/** How many numbers each command of a path takes. */
const TAKES: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, A: 7, Z: 0 };
/** Every place that a path comes to. Curves and arcs are taken by their ends. */
function placesOf(d: string): [number, number][] {
  const places: [number, number][] = [];
  let [x, y, x0, y0] = [0, 0, 0, 0];
  for (const [, command, rest] of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
    const [sort, isNear] = [command.toUpperCase(), command !== command.toUpperCase()];
    expect(TAKES, d).toHaveProperty(sort);
    const numbers = (rest.match(/-?(?:\d+\.?\d*|\.\d+)/g) ?? []).map(Number);
    if (sort === 'Z') { [x, y] = [x0, y0]; continue; }
    expect(numbers.length % TAKES[sort], `${command}${rest} of ${d}`).toBe(0);
    for (let i = 0; i < numbers.length; i += TAKES[sort]) {
      const own = numbers.slice(i, i + TAKES[sort]);
      const [dx, dy] = isNear ? [x, y] : [0, 0];
      if (sort === 'H') x = own[0] + dx;
      else if (sort === 'V') y = own[0] + dy;
      else [x, y] = [own.at(-2)! + dx, own.at(-1)! + dy];
      if (sort === 'M' && i === 0) [x0, y0] = [x, y];
      places.push([x, y]);
    }
  }
  return places;
}

describe('the coins', () => {
  it('are one for each thing that a castle can have, and for nothing else', () => expect(Object.keys(LOOT_COINS).sort()).toEqual(Object.keys(LOOT).sort()));
  it.each(Object.entries(LOOT_COINS))('%s fits its disc, and fills some of it', (_, parts) => {
    const far = parts!.flatMap(({ d }) => placesOf(d)).map(([x, y]) => Math.hypot(x - COIN.middle, y - COIN.middle));
    expect(Math.max(...far)).toBeLessThan(COIN.radius);
    expect(Math.max(...far)).toBeGreaterThan(COIN.radius * 0.6);
    for (const { fill } of parts!) expect(fill).toMatch(/^#[0-9a-f]{6}$/);
  });
});

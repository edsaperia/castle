import { createRng } from '../../src/rng';
import type { Climb, CriticalRoute, CriticalStop, CriticalWay, Height, StopPurpose } from '../../src/recipe/criticalRoute';

const LEVELS: readonly Height[] = ['ground', 'low', 'high', 'top'];
const PURPOSES: readonly StopPurpose[] = ['kitchen', 'chapel', 'library', 'great hall', 'stables', 'guard room', 'games room', 'study', 'bath room', 'portrait gallery', 'best bedchamber'];

/**
 * An ask as a heist's plan would make it, from a seed: up to three of the crew, one of whom comes in by the gate and one
 * of whom ends at the crown, with two to `most` stops each and no purpose twice. The gate, the crown and two more are musts.
 * With all four, each has a way in of their own, and none comes by the gate.
 */
export function randomAsk(seed: number, crew = 1 + (seed % 3), most = 4): CriticalRoute {
  const rng = createRng(seed * 31 + 7);
  const below = (count: number) => Math.floor(rng() * count);
  const left = PURPOSES.map((purpose) => [rng(), purpose] as const).sort((x, y) => x[0] - y[0]).map(([, purpose]) => purpose);
  const stops: CriticalStop[] = [];
  const ways: CriticalWay[] = [];
  let musts = 2;
  for (let one = 0; one < crew; one++) {
    const who = ['fox', 'mouse', 'bat', 'cat'][one];
    let level = one === 0 ? 0 : below(3);
    const own: CriticalStop[] = [];
    const add = (purpose: StopPurpose, height: Height, rank: CriticalStop['rank']) => own.push({ id: `s${stops.length + own.length + 1}`, who, purpose, where: { height }, isOnly: purpose !== 'way' && purpose !== 'court', rank });
    const wayIn = crew === 4 ? (['over the wall', 'from above', 'in a chest', 'underneath'] as const)[one] : undefined;
    if (wayIn) {
      add('way', wayIn === 'from above' ? 'high' : 'ground', wayIn === 'underneath' ? 'would like' : 'must');
      own[0] = { ...own[0], wayIn };
      if (wayIn === 'from above') level = 2;
    } else if (one === 0) add('gate hall', 'ground', 'must');
    for (let i = 1 + below(most - 1); i >= 0; i--) {
      const purpose = rng() < 0.12 ? 'way' : rng() < 0.08 ? 'court' : left.pop() ?? 'way';
      // Work is done on the ground, and nobody sleeps or baths there.
      const height = ['kitchen', 'stables', 'court'].includes(purpose) ? 0 : ['bath room', 'best bedchamber'].includes(purpose) ? Math.max(1, Math.min(2, level)) : level;
      add(purpose, LEVELS[height], musts > 0 && rng() < 0.3 ? 'must' : 'would like');
      if (own.at(-1)!.rank === 'must') musts--;
      level = Math.max(0, Math.min(2, height + (rng() < 0.55 ? 1 : rng() < 0.6 ? 0 : -1)));
    }
    if (one === crew - 1) add('crown room', 'top', 'must');
    // A round for each stop, after the way in.
    own.slice(1).forEach((to, i) => { to.round = i + 1; });
    own.slice(1).forEach((to, i) => {
      const [a, b] = [LEVELS.indexOf(own[i].where.height), LEVELS.indexOf(to.where.height)];
      const climb: Climb = own[i].wayIn === 'over the wall' ? 'down' : a === b ? 'level' : b > a ? 'up' : 'down';
      const mostRooms = climb === 'level' ? 8 : 13 * Math.max(1, Math.abs(b - a));
      ways.push({ from: own[i].id, to: to.id, climb, mostRooms, rank: 'would like', ...(rng() < 0.4 ? { second: { climb, mostRooms: mostRooms + 12, rank: 'would like' as const } } : {}) });
    });
    stops.push(...own);
  }
  return { stops, ways };
}

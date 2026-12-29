// Those who come up the rope that Bat has left, one after another: Fox, Mouse and then Dog. Each climbs it as Bat does, by
// the same rule, and waits at the top.
import type { Level } from '../../player/level';
import { STEP_HEIGHT } from '../../player/measures';
import { fits } from '../../play/body';
import { sub, unit, vec, type Vec } from '../../play/vec';
import { goOnRope, onRope, type OnRope } from '../../ropes/climbing';
import { lieOf, type Ropes } from '../../ropes/ropes';
import { metres } from '../../scale';
import type { Friend } from '../minigame';

const COMERS = [{ who: 'fox', called: 'Old fox' }, { who: 'mouse', called: 'The mouse' }, { who: 'dachshund', called: 'The dog' }] as const;
/** They stand so far apart at the top, and take so long to step aside. */
const APART = metres(0.9);
const STEPS_ASIDE = 0.5;

interface Comer { readonly who: string; at: Vec; yaw: number; on: OnRope | undefined; aside?: { from: Vec; to: Vec; done: number } }
export interface Comers {
  /** Who would come up the last rope that was left, if anybody. */
  readonly next: string | undefined;
  /** The top of that rope, where they come to. */
  readonly top: Vec | undefined;
  call(): void;
  tick(seconds: number): void;
  readonly friends: readonly Friend[];
}

export function createComers(level: Level, ropes: Pick<Ropes, 'all'>): Comers {
  const come: Comer[] = [];
  const last = () => ropes.all.filter((rope) => rope.stands && lieOf(rope) === 'hangs').at(-1);
  const isUsed = () => come.some(({ on }) => on);
  const facing = (way: Vec) => Math.atan2(-way.x, -way.z);
  /** Out of the way of whoever comes next, where there is a floor to stand on. */
  function placeBy(top: Vec): Vec {
    for (const far of [APART, APART * 1.6, APART * 2.2]) for (let k = 0; k < 8; k++) {
      const [x, z] = [top.x + Math.cos((k * Math.PI) / 4) * far, top.z + Math.sin((k * Math.PI) / 4) * far];
      const y = level.surfaceBelow(x, z, top.y + STEP_HEIGHT, top.y - STEP_HEIGHT);
      if (y === undefined || !fits(level, vec(x, y, z)) || come.some(({ at }) => Math.hypot(at.x - x, at.z - z) < APART * 0.8)) continue;
      return vec(x, y, z);
    }
    return top;
  }
  return {
    get next() { return last() && !isUsed() ? COMERS[come.length]?.called : undefined; },
    get top() { return last()?.stands!.top; },
    call() {
      const rope = last();
      if (!rope || isUsed() || !COMERS[come.length]) return;
      const on = onRope(rope, 0);
      come.push({ who: COMERS[come.length].who, at: on.at, yaw: facing(vec(-on.out.x, 0, -on.out.z)), on });
    },
    tick(seconds) {
      for (const one of come) {
        if (one.on) {
          const { at, on, stands } = goOnRope(one.on, one.who, 1, seconds);
          [one.at, one.on] = [at, on];
          if (stands) one.aside = { from: at, to: placeBy(at), done: 0 };
        } else if (one.aside && one.aside.done < 1) {
          const { aside } = one;
          aside.done = Math.min(1, aside.done + seconds / STEPS_ASIDE);
          const way = sub(aside.to, aside.from);
          one.at = vec(aside.from.x + way.x * aside.done, aside.from.y + way.y * aside.done, aside.from.z + way.z * aside.done);
          if (Math.hypot(way.x, way.z) > 1e-3 && aside.done < 1) one.yaw = facing(unit(way));
        }
      }
    },
    get friends() {
      return come.map(({ who, at, yaw, on }): Friend => ({ who, at: { ...at, yaw }, doing: on?.isHanging ? { hold: { on: 'rope', up: [0, 1, 0], isPulled: false }, feels: 'sly' } : { feels: 'delighted' } }));
    },
  };
}

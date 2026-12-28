// When a floor that carries people goes, and which way (docs/MACHINES.md, *A floor that carries*): plain data, asked tick by
// tick. Whoever steps on is taken to its other end, and it comes to whoever waits at a door of it. There is nothing to press.

/** Who is about it: whether somebody stands on it, at which end somebody waits for it, and whether somebody is under it. */
export interface About { readonly isOn: boolean; readonly waitsAt?: 0 | 1; readonly isUnder: boolean }

/** Seconds that one stands on it before it goes, and waits at its door before it comes. */
export const PATIENCE = { on: 1.1, waits: 0.8 } as const;
/** Seconds to come up to its speed, and as many to come to rest. */
const EASES = 0.8;

export interface Ride {
  /** From 0 at its foot to 1 at its head. */
  readonly moved: number;
  /** Shares of its whole way in a second: up, or below 0 down. */
  readonly speed: number;
  /** Has it stand at one of its ends. */
  stand(end: 0 | 1): void;
  /** Moves it on, if nothing is wrong with what drives it. */
  tick(seconds: number, about: About, isSound?: boolean): void;
}

/** One that goes its whole way in so many seconds, once it is at speed. */
export function createRide(takes: number, starts: 0 | 1 = 0): Ride {
  let [moved, speed, target, waited]: [number, number, 0 | 1, number] = [starts, 0, starts, 0];
  /** Whoever it has brought steps off before it goes again. */
  let hasBrought = false;
  const [fastest, gains] = [1 / takes, 1 / takes / EASES];
  return {
    get moved() { return moved; },
    get speed() { return speed; },
    stand(end) { [moved, speed, target, waited, hasBrought] = [end, 0, end, 0, false]; },
    tick(seconds, { isOn, waitsAt, isUnder }, isSound = true) {
      const isAtRest = moved === target;
      if (!isOn) hasBrought = false;
      const wants: 0 | 1 | undefined = !isAtRest ? undefined : isOn ? (hasBrought ? undefined : target === 0 ? 1 : 0) : waitsAt !== undefined && waitsAt !== target ? waitsAt : undefined;
      waited = wants === undefined ? 0 : waited + seconds;
      if (wants !== undefined && waited >= (isOn ? PATIENCE.on : PATIENCE.waits)) [target, waited] = [wants, 0];
      if (moved === target) { speed = 0; return; }
      const way = target > moved ? 1 : -1;
      // It stops at once over somebody's head, and where its rope or its drum is out of order.
      if (!isSound || (way < 0 && isUnder)) { speed = 0; return; }
      const left = Math.abs(target - moved);
      const most = Math.min(fastest, Math.sqrt(2 * gains * left) + gains * 0.02);
      speed = way * Math.min(most, Math.abs(speed) + gains * seconds);
      if (Math.abs(speed) * seconds >= left) [moved, speed, hasBrought] = [target, 0, isOn];
      else moved += speed * seconds;
    },
  };
}

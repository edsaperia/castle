// A machine going: which of its parts go, how fast, and how far each has moved. What is mended or broken runs along it part
// by part. Plain data, tick by tick, with no drawing and no browser.
import { drivenOrder, type Fault, type Machine, type Part, type PartState } from './machine';

/** Seconds to come up to speed, and to come to rest. */
const EASES = { goes: 0.9, rests: 0.5 } as const;
/** No step is longer than this, so that a slow phone sees the same. */
const STEP = 0.05;

/** `there`: a part with ends has come to its far one. `back`: to its near one. `rings`: a bell was struck. */
export type MachineTold = 'goes' | 'rests' | 'mended' | 'fails' | 'there' | 'back' | 'rings';
export interface MachineHappening { readonly kind: MachineTold; readonly part: string; /** Counted from 1 since the castle was made: a listener keeps the last it has heard. */ readonly number: number }

export interface MachineRun {
  readonly machine: Machine;
  part(id: string): Part;
  stateOf(id: string): PartState;
  faultOf(id: string): Fault | undefined;
  /** How far it has moved: in radians, or from 0 to 1 for one with ends. */
  movedOf(id: string): number;
  /** Its speed as a share of its whole, from 0 to 1. */
  speedOf(id: string): number;
  /** Puts a part right, and all that waits on it begins, one after another. */
  mend(id: string): void;
  fail(id: string, fault: Fault): void;
  /** Everything at rest, as one would find it with this part out of order all along: whatever has ends is at its near one. */
  standWith(id: string, fault: Fault): void;
  /** Puts what a part has moved to so much: a clock's hands to an hour. */
  put(id: string, moved: number): void;
  /** Takes what is on a part off it, for a scene that has it in hand: the cover of a waiter, the cheese of a spit. */
  bare(id: string, isBare: boolean): void;
  isBare(id: string): boolean;
  /** Strikes a bell, whoever does it: its clock, or somebody who swings from it. */
  ring(id: string): void;
  /** Seconds since it was last struck: Infinity if it never was. */
  rungAgo(id: string): number;
  /** How fast all of it goes, by whoever drives it: 1 is its own pace. */
  pace: number;
  tick(seconds: number): void;
  /** The last 32 things that happened. */
  readonly happenings: readonly MachineHappening[];
}

interface Going { readonly part: Part; fault?: Fault; isGoing: boolean; /** Seconds it has been about to change. */ waits: number; speed: number; moved: number; /** For one that goes to and fro: whether it is on its way back, and for how long it still waits. */ isBack: boolean; rests: number; rung: number }

/** A machine as one finds it: whatever nothing stops has been going all along. */
export function startMachine(machine: Machine): MachineRun {
  const all = new Map<string, Going>();
  for (const part of drivenOrder(machine.parts)) {
    const isGoing = !part.fault && (part.by ?? []).every((one) => all.get(one)!.isGoing);
    const isToAndFro = part.rests !== undefined;
    const moved = part.starts ?? (part.ends && isGoing && !isToAndFro ? 1 : 0);
    all.set(part.id, { part, fault: part.fault, isGoing, waits: 0, isBack: false, rests: 0, speed: isGoing && !(part.ends && moved >= 1) ? 1 : 0, moved, rung: Infinity });
  }
  const of = (id: string): Going => {
    const own = all.get(id);
    if (!own) throw new Error(`The ${machine.name} has no ${id}.`);
    return own;
  };
  const bared = new Set<string>();
  const happenings: MachineHappening[] = [];
  let count = 0;
  let pace = 1;
  const tell = (kind: MachineTold, part: string) => { happenings.push({ kind, part, number: ++count }); if (happenings.length > 32) happenings.shift(); };

  function step(seconds: number) {
    for (const own of all.values()) {
      const { part } = own;
      own.rung += seconds;
      const wants = !own.fault && (part.by ?? []).every((one) => all.get(one)!.isGoing);
      // What is itself at fault stops at once; what it drove, one after another.
      if (wants === own.isGoing) own.waits = 0;
      else if (own.fault || (own.waits += seconds) >= (part.after ?? 0)) {
        [own.isGoing, own.waits] = [wants, 0];
        tell(wants ? 'goes' : 'rests', part.id);
      }
      own.rests = own.isGoing ? Math.max(0, own.rests - seconds) : own.rests;
      const isDone = part.rests === undefined ? part.ends && own.moved >= 1 : own.rests > 0;
      own.speed = own.isGoing && !isDone ? Math.min(1, own.speed + seconds / EASES.goes) : Math.max(0, own.speed - seconds / EASES.rests);
      const before = own.moved;
      own.moved += (own.isBack ? -1 : 1) * part.rate * own.speed * pace * seconds;
      if (!part.ends) continue;
      if (!own.isGoing && part.back) own.moved -= part.back * seconds;
      own.moved = Math.min(1, Math.max(0, own.moved));
      if (own.moved === 1 && before < 1) { own.speed = 0; tell('there', part.id); }
      if (own.moved === 0 && before > 0) tell('back', part.id);
      if (part.rests !== undefined && own.moved !== before && (own.moved === 1 || own.moved === 0)) [own.isBack, own.rests, own.speed] = [own.moved === 1, part.rests, 0];
    }
  }

  return {
    machine, happenings,
    get pace() { return pace; },
    set pace(next) { pace = next; },
    part: (id) => of(id).part,
    stateOf(id) {
      const { fault, isGoing } = of(id);
      return fault === 'shut' ? 'shut' : fault ? 'broken' : isGoing ? 'going' : 'still';
    },
    faultOf: (id) => of(id).fault,
    movedOf: (id) => of(id).moved,
    speedOf: (id) => of(id).speed,
    mend(id) {
      const own = of(id);
      if (!own.fault) return;
      own.fault = undefined;
      tell('mended', id);
    },
    fail(id, fault) {
      const own = of(id);
      if (!own.fault) tell('fails', id);
      own.fault = fault;
    },
    // What goes to and fro sets out from there again.
    put(id, moved) { Object.assign(of(id), { moved, isBack: false, rests: 0 }); },
    standWith(id, fault) {
      of(id).fault = fault;
      for (const own of all.values()) {
        const { part } = own;
        own.isGoing = !own.fault && (part.by ?? []).every((one) => all.get(one)!.isGoing);
        if (own.isGoing) continue;
        [own.waits, own.speed] = [0, 0];
        if (part.ends) own.moved = part.starts ?? 0;
      }
    },
    bare(id, isBare) { if (isBare) bared.add(of(id).part.id); else bared.delete(id); },
    isBare: (id) => bared.has(id),
    ring(id) { of(id).rung = 0; tell('rings', id); },
    rungAgo: (id) => of(id).rung,
    tick(seconds) {
      for (let left = seconds; left > 1e-9; left -= STEP) step(Math.min(STEP, left));
    },
  };
}

/** What of a castle's machines is out of order, and where: for whichever puzzle fits. */
export interface OutOfOrder { readonly machine: MachineRun; readonly part: Part; readonly fault: Fault }
export const outOfOrder = (runs: readonly MachineRun[]): OutOfOrder[] =>
  runs.flatMap((machine) => machine.machine.parts.flatMap((part) => { const fault = machine.faultOf(part.id); return fault ? [{ machine, part, fault }] : []; }));

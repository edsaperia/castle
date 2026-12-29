// The snatch as the page plays it: the run turned into Bat's body in the air, the dungeon's own keys taken off their hook
// and its own door opened, a camera that keeps still, and words.
import type { Dungeon } from '../../castle/dungeon';
import type { OpenCastle } from '../../castle/createCastle';
import type { Doing } from '../../crew/acts';
import type { Player } from '../../player/movement';
import type { Friend, Minigame, Playing } from '../minigame';
import { snatchIn, type Snatch } from './lay';
import { COMES_OUT, MIDDLE } from './measures';
import { createSnatchEars } from './sounds';
import { startSnatch, type SnatchRun } from './snatch';
import { createSnatchView, type SnatchView } from './view';
import { INTRO, TOLD, resultWords, saysNow, taskOf } from './words';

/** `friend` is whoever is locked up, as the words call them. Played by itself, nobody else draws them or has them come out: then `captive` is their name in `src/crew/`. */
export function snatching(snatch: Snatch, { keys, cells }: Pick<Dungeon, 'keys' | 'cells'>, friend: string, captive?: string): Playing & { readonly run: SnatchRun } {
  let run = startSnatch(snatch);
  let ears = createSnatchEars(run);
  let view: SnatchView | undefined;
  const { door } = cells[snatch.cell];
  /** How long the captive has been coming out. */
  let out = 0;
  const isOver = () => run.result !== undefined && (captive === undefined || out >= COMES_OUT.for);
  function friends(): Friend[] {
    if (captive === undefined) return [];
    const by = -COMES_OUT.from + (COMES_OUT.from + COMES_OUT.to) * Math.min(1, out / COMES_OUT.for);
    const at = { x: door.x - Math.sin(door.yaw) * by, y: door.y, z: door.z - Math.cos(door.yaw) * by, yaw: door.yaw };
    return [{ who: captive, at, doing: run.door > 0 ? { feels: 'delighted' } : { play: 'behind bars' } }];
  }

  function doing(): Doing {
    const { part, left, up, time, hasKeys, happenings } = run;
    if (part === 'waits') return { feels: 'delighted' };
    const flies = { left, up };
    const banks = Math.max(-1, Math.min(1, left / 0.6));
    const isPleased = happenings.some(({ kind, at }) => kind === 'takes the keys' && time - at < 1.5);
    const feels = isPleased || part === 'lands' ? 'delighted' as const : 'sly' as const;
    if (part === 'there') return { flies, banks: 0, feels, play: hasKeys ? 'fly laden' : 'fly' };
    const beats = part === 'up' || part === 'round' && time % 1.5 < 0.7;
    return { flies, banks: part === 'round' ? banks : 0, feels, play: hasKeys && part !== 'lands' ? (beats ? 'fly laden' : 'glide laden') : beats || part === 'lands' ? 'fly' : 'glide' };
  }

  return {
    round: snatch.round,
    who: 'bat',
    joins({ x, y, z }: Player) {
      run = startSnatch(snatch, { x, y: y + MIDDLE, z });
      ears = createSnatchEars(run);
    },
    tick(seconds, asked) {
      if (run.result) out += seconds;
      run.tick(seconds, asked);
      if (run.hasKeys && !keys.isTaken) keys.take();
      if (run.door > 0) door.open(run.door);
    },
    get body() {
      if (isOver()) return { ...snatch.ends, standing: true, vy: 0, doing: { feels: 'delighted' as const } };
      const { at, yaw, part } = run;
      return { x: at.x, y: at.y - MIDDLE, z: at.z, yaw, standing: part === 'waits', vy: 0, doing: doing() };
    },
    camera: () => snatch.seat,
    get says() {
      const now = saysNow(run);
      return { task: taskOf(run, friend), ...(now && { now }) };
    },
    intro: INTRO,
    told: TOLD,
    button: '',
    isByDeeds: true,
    get deeds() { return run.deeds; },
    isAllButton: true,
    meter: undefined,
    meterName: '',
    get seconds() { return run.time; },
    par: run.par,
    another: 'Another dungeon',
    counts: { clean: ['one dead on the light', 'dead on the light'], mistakes: ['one more time round', 'more times round'] },
    get result() { return isOver() ? run.result : undefined; },
    get verdict() { return run.result && resultWords(run.result); },
    ends: snatch.ends,
    others: [],
    get friends() { return friends(); },
    // Before him, on the side he is seen from.
    get shines() {
      const { at } = run;
      const { x, y, z } = snatch.seat;
      const far = Math.hypot(x - at.x, y - at.y, z - at.z) || 1;
      const by = Math.min(0.42, far * 0.5) / far;
      return { x: at.x + (x - at.x) * by, y: at.y + (y - at.y) * by + 0.1, z: at.z + (z - at.z) * by, strength: 0.26 };
    },
    heard: (animal) => ears(animal),
    draw(stage) { (view ??= createSnatchView(stage, run)).draw(run); },
    dispose() {
      view?.dispose();
      view = undefined;
      // Broken off, the door is as shut as it was.
      if (!run.result) door.open(0);
    },
    get run() { return run; },
  };
}

export const snatch: Minigame = {
  name: 'snatch',
  label: 'The snatch',
  begin(castle: OpenCastle, round, seed) {
    const { dungeon } = castle;
    // By itself, in whichever cell there is air for it.
    const own = dungeon?.cells.map((_, i) => snatchIn(castle, (i + seed) % dungeon.cells.length, round, seed)).find((one) => one);
    return own && snatching(own, dungeon!, 'our dog', 'dachshund');
  },
};

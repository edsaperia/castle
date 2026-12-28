// The bank shot as the page plays it: the run where it was found, turned into a body with a raised bow, a camera that
// rides with the bolt, and words.
import type { DressedCastle } from '../../castle/dressCastle';
import type { OpenCastle } from '../../castle/createCastle';
import { isRoom } from '../../castle/storeys';
import { metres } from '../../scale';
import type { Minigame, Playing } from '../minigame';
import { standFor, standingFor, type Standing } from '../standing';
import { startBank, type BankRun } from './bank';
import { takenIn } from './hung';
import { bankIn, type Bank } from './place';
import { createBankEars } from './sounds';
import { createBankView, type BankView } from './view';
import { resultWords, saysNow, taskOf } from './words';

function play({ level }: Pick<OpenCastle, 'level'>, bank: Bank): Playing & { run: BankRun } {
  const run = startBank(bank, level);
  const standing = standingFor(bank) as Stands | undefined;
  let view: BankView | undefined;
  const { feet } = bank;
  return {
    round: bank.round,
    tick: (seconds, asked) => run.tick(seconds, asked),
    get body() {
      const { yaw, pitch, flight } = run;
      return { ...feet, yaw, standing: true, vy: 0, doing: { aim: { yaw, pitch }, ...(flight && flight.gone < 0.6 && { shot: true }) } };
    },
    camera: () => run.camera,
    isCutTo: true,
    get says() {
      const now = saysNow(run);
      return { task: taskOf(run), ...(now && { now }) };
    },
    intro: bank.ropes.length > 1 ? 'Ropes, round the corner. I have a bolt for that.' : 'A rope, round the corner. I have a bolt for that.',
    isPointed: true,
    get button() { return run.showing !== undefined ? 'On' : run.isHeld ? 'Let go' : 'Hold'; },
    meter: undefined,
    meterName: '',
    get seconds() { return run.took; },
    par: run.par,
    another: 'Another place',
    counts: { clean: ['one by a whisker', 'by a whisker'], mistakes: ['one bolt wide', 'bolts wide'], noises: ['one bell rung', 'bells rung'] },
    get result() { return run.result; },
    get verdict() { return run.result && resultWords(run.result, run.cutAt.filter((at) => at === undefined).length); },
    ends: { ...feet, yaw: bank.yaw },
    others: [],
    heard: createBankEars(run),
    draw(stage, seconds) {
      if (standing) standing.isPlayed = true;
      (standing?.view ?? (view ??= createBankView(stage, bank))).draw(run, seconds);
    },
    dispose() {
      standing?.leftAs(run.cutAt.map((at) => at !== undefined));
      if (standing) standing.isPlayed = false;
      view?.dispose();
      view = undefined;
    },
    run,
  };
}

interface Stands extends Standing { readonly view: BankView | undefined; /** Which of the sacks are down. */ readonly isDown: readonly boolean[]; /** As it was played. */ leftAs(isDown: readonly boolean[]): void }
/** The shields on their brackets and the sacks on their ropes, from when a heist's plan is made; and as they were left once it has been played, or all down once the others are past. */
export function stand(laid: Bank, { storeys }: Pick<DressedCastle, 'storeys'>): Stands {
  const all = [...laid.shields.map(({ at }) => at), ...laid.bells, ...laid.ropes.map(({ x, z, top, foot }) => ({ x, y: (top + foot) / 2, z }))];
  const middle = (of: (at: (typeof all)[number]) => number) => (Math.min(...all.map(of)) + Math.max(...all.map(of))) / 2;
  const around = { x: middle(({ x }) => x), y: middle(({ y }) => y), z: middle(({ z }) => z) };
  let view: BankView | undefined;
  let isDown: readonly boolean[] = laid.ropes.map(() => false);
  let [isPlayed, version] = [false, 0];
  return standFor(laid, {
    rooms: [...new Set([laid.room, ...all.flatMap(({ x, y, z }) => { const here = storeys.under(x, y, z); return isRoom(here) ? [here.id] : []; })])],
    around: { ...around, radius: Math.max(...all.map(({ x, y, z }) => Math.hypot(x - around.x, y - around.y, z - around.z))) + metres(1.6) },
    // All of it hangs over their heads.
    shut: () => [],
    open() {
      if (isDown.every(Boolean)) return;
      isDown = isDown.map(() => true);
      version++;
    },
    leftAs(now) { isDown = now; },
    get isDown() { return isDown; },
    show(stage) {
      const own = view = createBankView(stage, laid);
      return { idle: () => own.idle(isDown), dispose: () => own.dispose() };
    },
    get view() { return view; },
    get isPlayed() { return isPlayed; },
    set isPlayed(now) { if (isPlayed && !now) version++; isPlayed = now; },
    get version() { return version; },
  });
}

export const bank: Minigame = {
  name: 'bank',
  label: 'The bank shot',
  begin(castle, round, seed, room) {
    const { dressed: { storeys }, level } = castle;
    // Where every wall for it has something on it already, over that: it is only for whoever plays it by itself.
    const found = bankIn(storeys, level, round, seed, room, takenIn(castle.dressed)) ?? bankIn(storeys, level, round, seed, room);
    return found && play(castle, found);
  },
  beginLaid: (castle, laid) => play(castle, laid as Bank),
  stand: (laid, { dressed }) => stand(laid as Bank, dressed),
};

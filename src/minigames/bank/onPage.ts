// The bank shot as the page plays it: the run where it was found, turned into a body with a raised bow, a camera that
// rides with the bolt, and words.
import type { OpenCastle } from '../../castle/createCastle';
import type { Minigame, Playing } from '../minigame';
import { startBank, type BankRun } from './bank';
import { bankIn, type Bank } from './place';
import { createBankView, type BankView } from './view';
import { resultWords, saysNow, taskOf } from './words';

function play({ level }: OpenCastle, bank: Bank): Playing & { run: BankRun } {
  const run = startBank(bank, level);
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
    intro: bank.ropes.length > 1 ? 'Ropes, round the corner. Out with the crossbow.' : 'A rope, round the corner. Out with the crossbow.',
    get button() { return run.showing !== undefined ? 'On' : run.isHeld ? 'Let go' : 'Hold'; },
    meter: undefined,
    meterName: '',
    get aim() { return run.line && { steady: run.isHeld ? 1 : 0.4, isOn: run.isOn, ready: 1 }; },
    get seconds() { return run.took; },
    par: run.par,
    another: 'Another place',
    counts: { clean: ['one by a whisker', 'by a whisker'], mistakes: ['one bolt wide', 'bolts wide'], noises: ['one bell rung', 'bells rung'] },
    get result() { return run.result; },
    get verdict() { return run.result && resultWords(run.result, run.cutAt.filter((at) => at === undefined).length); },
    ends: { ...feet, yaw: bank.yaw },
    others: [],
    draw(stage, seconds) { (view ??= createBankView(stage, run)).draw(run, seconds); },
    dispose() {
      view?.dispose();
      view = undefined;
    },
    run,
  };
}

export const bank: Minigame = {
  name: 'bank',
  label: 'The bank shot',
  begin(castle, round, seed, room) {
    const found = bankIn(castle.dressed.storeys, castle.level, round, seed, room);
    return found && play(castle, found);
  },
  beginLaid: (castle, laid) => play(castle, laid as Bank),
};

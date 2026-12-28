// The steady paw as the page plays it: the sleeper at his table, the fox behind him, and the hook close to.
import type { OpenCastle } from '../../castle/createCastle';
import { GUARD_MODELS } from '../../guards/storybook/houses';
import type { GuardBody } from '../../guards/guards';
import { houseOf } from '../../houses';
import type { Minigame, Playing } from '../minigame';
import { CAMERA_UP, HOOK_UP, OUT, STANDS, STIRS } from './measures';
import { startPaw, type PawRun } from './paw';
import { facing, findTable, placeAt, type Table } from './place';
import { createPawEars } from './sounds';
import { createPawView, type PawView } from './view';
import { resultWords, saysNow, TASK } from './words';

function play({ dressed }: OpenCastle, table: Table): Playing & { run: PawRun } {
  const run = startPaw(table.round, table.seed);
  const yaw = facing(table);
  const house = houseOf(dressed.plan.seed);
  const canSit = house !== undefined && GUARD_MODELS[house] !== undefined;
  const feet = placeAt(table, OUT.feet);
  const eye = placeAt(table, OUT.camera, 0, CAMERA_UP);
  let view: PawView | undefined;
  const sleeper = (): GuardBody => ({
    ...placeAt(table, canSit ? OUT.guard : STANDS), yaw, state: 'patrolling', awareness: 0, stride: 0, speed: 0, down: 0,
    hasLantern: false, isByCandle: true, isBareheaded: true, hasKeys: false,
    ...(canSit && { act: run.stirring === undefined ? { clip: 'seated asleep' } : { clip: 'stirs', at: run.stirring / STIRS } }),
  });
  return {
    round: table.round,
    tick: (seconds, asked) => run.tick(seconds, asked),
    body: { ...feet, yaw, standing: true, vy: 0, doing: {} },
    camera: () => ({ ...eye, yaw, pitch: -0.1, distance: 0 }),
    get says() {
      const now = saysNow(run);
      return { task: TASK, ...(now && { now }) };
    },
    intro: 'Fast asleep, with our keys on his hook.',
    isPointed: true,
    get button() { return run.isFree ? 'Got them' : run.isHeld ? 'Let go' : 'Hold'; },
    get meter() { return 1 - run.roused; },
    meterName: 'Asleep',
    get seconds() { return run.took; },
    par: run.par,
    another: 'Another sleeper',
    counts: { clean: ['one by a whisker', 'by a whisker'], mistakes: ['one clink', 'clinks'], noises: ['he stirred once', 'times he stirred'] },
    get result() { return run.result; },
    get verdict() { return run.result && resultWords(run.result, run.isFree, run.stirs); },
    ends: { ...feet, yaw },
    // For whoever has a locked door to come to (#94): off the hook, however many clinks it took.
    get leaves() { return run.result && run.isFree ? { room: table.room, crates: [], plates: [], fact: 'has keys' as const } : undefined; },
    get others() { return [sleeper()]; },
    // He sleeps on at his table, which is still there too.
    get stays() { return [sleeper()]; },
    heard: createPawEars(run, placeAt(table, OUT.hook, 0, HOOK_UP)),
    draw(stage, seconds) { (view ??= createPawView(stage, run, table, canSit)).draw(run, seconds); },
    dispose() {
      view?.dispose();
      view = undefined;
    },
    run,
  };
}

export const paw: Minigame = {
  name: 'paw',
  label: 'The steady paw',
  begin(castle, round, seed, room) {
    const search = findTable(castle.dressed.storeys, castle.level, round, seed, room);
    for (;;) {
      const { done, value } = search.next();
      if (done) return value && play(castle, value);
    }
  },
  beginLaid: (castle, laid) => play(castle, laid as Table),
};

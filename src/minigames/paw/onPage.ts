// The steady paw as the page plays it: the sleeper at his table, the fox behind him, and the hook close to.
import type { OpenCastle } from '../../castle/createCastle';
import { GUARD_MODELS } from '../../guards/storybook/houses';
import { asleepIn, gaolerOf } from '../../guards/live';
import { gaolersHook } from '../../castle/gaolersHook';
import { putLantern } from '../../castle/doorLantern';
import { setCrownPlayed } from '../../castle/crownHook';
import { fits } from '../../play/body';
import { playStage } from '../../play/stage';
import type { GuardBody } from '../../guards/guards';
import { houseOf } from '../../houses';
import type { Minigame, Playing } from '../minigame';
import { CAMERA_UP, CROWN_LINGERS, HOOK_UP, LEAVE_AFTER, OUT, STANDS, STIRS } from './measures';
import { sinceFree, startPaw, type PawRun } from './paw';
import { crownTable, facing, feetAt, findTable, isPrizes, placeAt, type Table } from './place';
import { createPawEars } from './sounds';
import { showing } from './showing';
import { createPawView, type PawView } from './view';
import { introOf, resultWords, saysNow, taskOf } from './words';

export function pawing({ dressed, level, strongroom, dungeon }: OpenCastle, table: Table): Playing & { run: PawRun } {
  const run = startPaw(table.round, table.seed, isPrizes(table) ? CROWN_LINGERS : undefined);
  const yaw = facing(table);
  const house = houseOf(dressed.plan.seed);
  const canSit = house !== undefined && GUARD_MODELS[house] !== undefined;
  // Foxhall's crown or Belfry Crag's bell: the castle's own, over or behind one of its own asleep.
  const isCrown = isPrizes(table);
  // Whoever is at the crown has come in by the great door, and it stands open behind them.
  if (table.takes === 'crown') { strongroom?.put(true); putLantern(dressed, true); }
  const feet = isCrown ? feetAt(table, level) : placeAt(table, OUT.feet);
  const eye = placeAt(table, OUT.camera, 0, CAMERA_UP);
  let view: PawView | undefined;
  /** How long he has been stirring: roused by clinks; or, the crown just off its hook, as anybody would who had lost one. */
  const stirs = (): number | undefined => {
    const since = isCrown ? sinceFree(run) : undefined;
    return since !== undefined && since < STIRS ? since : run.stirring;
  };
  // The cousin, or the gaoler, is the castle's own, and only told when to stir.
  const isJail = table.takes === 'the jail’s keys';
  const theirs = isCrown ? asleepIn(dressed).find(({ room }) => room === table.room)?.own : isJail ? gaolerOf(dressed) : undefined;
  if (isJail && dungeon) dungeon.keys.isInPlay = true;
  let stirred = 0;
  if (isCrown) setCrownPlayed(dressed, true);
  const sleeper = (): GuardBody => ({
    ...placeAt(table, canSit ? OUT.guard : STANDS), yaw, state: 'patrolling', awareness: 0, stride: 0, speed: 0, down: 0,
    hasLantern: false, isByCandle: true, isBareheaded: true, hasKeys: false,
    ...(canSit && { act: stirs() === undefined ? { clip: 'seated asleep' } : { clip: 'stirs', at: stirs()! / STIRS } }),
  });
  return {
    round: table.round,
    tick(seconds, asked) {
      run.tick(seconds, asked);
      const times = run.stirs + Number(run.isFree);
      if (times > stirred) theirs?.stirs();
      stirred = times;
    },
    body: { ...feet, yaw, standing: true, vy: 0, doing: {} },
    camera: () => ({ ...eye, yaw, pitch: table.takes === 'bell' ? -0.05 : -0.1, distance: 0 }),
    get says() {
      const now = saysNow(run, table.takes);
      return { task: taskOf(table.takes), ...(now && { now }) };
    },
    intro: introOf(table.takes),
    isPointed: true,
    // The top of the wire is where the words would be.
    saysLow: true,
    // Off its hook, it is only looked at: nothing is left to press, nor to give up.
    get isDone() { return isCrown && run.isFree; },
    get button() { return run.isFree ? isCrown ? 'Softly' : 'Got them' : run.isHeld ? 'Let go' : 'Hold'; },
    get meter() { return 1 - run.roused; },
    meterName: 'Asleep',
    get seconds() { return run.took; },
    par: run.par,
    leaveAfter: LEAVE_AFTER,
    get shows() { return showing(run); },
    another: isCrown ? 'Another hook' : 'Another sleeper',
    counts: { clean: ['one by a whisker', 'by a whisker'], mistakes: ['one clink', 'clinks'], noises: ['he stirred once', 'times he stirred'] },
    get result() { return run.result; },
    // In the heist it is told as the bell is held up, and once is enough.
    get verdict() { return table.takes === 'bell' && table.who ? undefined : run.result && resultWords(run.result, run.isFree, run.stirs, table.takes); },
    ends: { ...feet, yaw },
    // For whoever has a locked door to come to (#94): off the hook, however many clinks it took.
    get leaves() { return run.result && run.isFree && !table.takes ? { room: table.room, crates: [], plates: [], fact: 'has keys' as const } : undefined; },
    get others() { return theirs ? [] : [sleeper()]; },
    // He sleeps on at his table, which is still there too.
    get stays() { return theirs ? [] : [sleeper()]; },
    heard: createPawEars(run, placeAt(table, OUT.hook, 0, HOOK_UP), table.takes),
    draw(stage, seconds) {
      // Once it is over the castle has its hook again, and the crown is gone from it.
      if (isCrown && run.result) {
        setCrownPlayed(dressed, false);
        if (playStage.prizeOnStand) playStage.prizeOnStand.visible = false;
      }
      if (isJail && run.result && dungeon) dungeon.keys.isInPlay = false;
      (view ??= createPawView(stage, run, table, canSit && !table.takes)).draw(run, seconds); },
    dispose() {
      if (isCrown) setCrownPlayed(dressed, false);
      if (isJail && dungeon) dungeon.keys.isInPlay = false;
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
    // Where the castle's vault is the family's, it is the crown, unless another room is asked for.
    const crown = crownTable(castle.dressed.storeys, castle.level, round, seed);
    if (crown && (room === undefined || room === crown.room)) return pawing(castle, crown);
    // And where Fox springs somebody alone, the gaoler's.
    const places = castle.dressed.dungeon?.places;
    const hook = places && gaolersHook(castle.dressed.plan, places);
    if (hook && (room === undefined || room === hook.room) && fits(castle.level, placeAt(hook, OUT.feet))) return pawing(castle, hook);
    const search = findTable(castle.dressed.storeys, castle.level, round, seed, room);
    for (;;) {
      const { done, value } = search.next();
      if (done) return value && pawing(castle, value);
    }
  },
  beginLaid: (castle, laid) => pawing(castle, laid as Table),
};

// The long shot put together as the page plays it (#276, docs/LONG_SHOT.md): the lock's run on the crossbow's puzzle,
// laid out on clear floor (on the roof, once a heist asks for it there), an eye that comes from behind Mouse's shoulder to
// straight over the lute. When Mouse's four pieces are in, one looks through the bottle for a second; Dog winds it at
// the pegs, held as long as it takes (*wind up*); Fox puts the umbrella in; and the eye goes back. `?minigame=fit&crossbow`
// plays it.
import type { OpenCastle } from '../../../castle/createCastle';
import type { Doing } from '../../../crew/acts';
import type { View } from '../../../player/walk';
import { metres } from '../../../scale';
import { benchPlaceIn, type Bench, type BenchPlace } from '../../bench';
import { ease, evenly, underFinger } from '../../crane';
import type { Asked, MinigameResult, Round } from '../../frame';
import type { Playing, Seen, Spot } from '../../minigame';
import { crossbowPuzzle } from './puzzle';
import { clearBeside, findLongShotRoof, type Clear } from './roof';
import { BOWL, createCrossbowView, GLASS_EYE, luteInPicture, metresPerHand, type CrossbowView } from './view';
import { startFit, type FitRun } from '../fit';
import { LOOKS, PICTURE, TELLS_WRONG } from '../measures';
import { createFitEars } from '../sounds';
import type { MinigameStage } from '../../stage';

/**
 * All of it lies on the roof, and Mouse stands back from the picture's middle, out of it. The picture is some 4 m by 2 m
 * of floor, so as much of it as can be is clear: 1.8 m round its middle, or where no room has that, 1.2 m, or in a castle
 * of small rooms 0.8 m, with the room's things at the picture's edges.
 */
export const BENCH: Bench = { clear: metres(1.8), top: 0, stands: metres(1.5), eye: { far: metres(2.2), tip: 0, beyond: 0 } };
const LESS_CLEAR = metres(1.2);
export const LEAST_CLEAR = metres(0.8);

/**
 * After the last piece: so long for it to settle; then the eye goes to the bottle, looks through it, and comes back; Dog
 * winds it at so much a second while it is held, and by herself if nobody has after so long; Fox slides the umbrella in;
 * and the eye goes back behind Mouse. In seconds.
 */
export const AFTER = { settles: 0.5, toGlass: 0.5, looks: 1, fromGlass: 0.5, winds: 0.7, windsAlone: 6, bolt: 1.2, back: 1.6 } as const;
/** Where Dog and Fox stand, in metres from the lute's belly: to the right, and behind it. At work they come into the picture beside Mouse; aside, they wait behind the eye. */
const FRIENDS = { dogAt: { x: -0.75, behind: 0.55 }, dogAside: { x: -0.3, behind: 3.6 }, foxAt: { x: 0.75, behind: 0.35 }, foxAside: { x: 0.3, behind: 3.6 } } as const;
/** What has just happened is said for so long, in seconds. */
const SAID_FOR = 1.8;
/**
 * The eye over Mouse's right shoulder as she crouches at the foot of the cloth: straight over her, to her right, looking
 * at a place so far beyond the picture's middle. The crew are as tall as people in the castle, so it looks down past her
 * hood at some 54 degrees, and only the top of her hood and an ear are at the foot of the picture (#382: from 0.3 m
 * behind her, her head covered the foot of the cloth).
 */
export const TIPPED = { behind: 0, aside: metres(0.3), high: metres(2.6), beyond: metres(0.15) } as const;
export const MOUSE = { back: metres(1.9), left: 0, pace: metres(1.4), most: metres(0.9) } as const;

export const INTRO = 'And our mouse puts it together.';
export const TASK = 'The skis, the line and the bottle, each to its place on the lute.';
/** Once it is whole, what is left: no longer the pieces (#382: the second fresh player found that still said as it was wound). */
export const TASK_WHOLE = 'Wound at the pegs, and the bolt put in.';

export type After = 'pieces' | 'settles' | 'glass' | 'winds' | 'bolt' | 'back' | 'done';

export function crossbowSaysNow(run: FitRun, after: After): string | undefined {
  const { happenings, time, homes, puzzle: { pieces } } = run;
  if (after === 'settles' || after === 'glass') return 'Bow, string, and a spyglass.';
  if (after === 'winds') return 'And the dog winds it. Hold a finger down anywhere.';
  if (after === 'bolt' || after === 'back' || after === 'done') return 'And old fox puts in the bolt.';
  const has = (kind: string) => happenings.some((one) => one.kind === kind);
  const outcome = happenings.filter(({ kind }) => kind !== 'over its place' && kind !== 'taken').at(-1);
  // What became of the last piece let go is said until another is taken, and no longer: not while it is carried over its
  // place either (#382: "Nearly" was still said as the piece went in).
  const isTaking = happenings.filter(({ kind }) => kind !== 'over its place').at(-1)?.kind === 'taken';
  const latest = (kind: string) => !isTaking && outcome?.kind === kind && time - outcome.at < SAID_FOR;
  if (latest('helped')) return 'The mouse sees where that one goes.';
  if (latest('nearly')) return `Nearly. A little ${run.nearly}.`;
  if (latest('turned wrong')) return 'Turn it first.';
  if (latest('slips')) return 'It doesn’t go there.';
  if (!has('turned')) return run.paws.isByKeys ? 'R turns a piece. Space takes it, and lets it go.' : 'Hold a piece: its place shows faintly. Tap to turn it, and drag it there.';
  if (time - (happenings.at(-1)?.at ?? 0) > TELLS_WRONG && run.isSpoilt) return 'Something’s in the wrong place. Take it out again.';
  if (homes === pieces.length - 1) return 'One more.';
  return undefined;
}

export function crossbowResultWords({ mistakes, clean }: MinigameResult, pieces: number): string {
  if (mistakes > 0) return mistakes > pieces / 2 ? 'Together, in the end.' : 'Together, with a little help.';
  if (clean === pieces) return 'Together, and every piece right first time.';
  return 'Together, and nobody the wiser.';
}

/** `clear`: how far the floor beside the place is clear, in metres, so that no piece lies where it cannot be seen (`clearBeside`). */
export function puttingTogether(place: BenchPlace, round: Round, seed: number, clear?: Clear): Playing & { run: FitRun; place: BenchPlace; readonly after: After; readonly wound: number } {
  const run = startFit(crossbowPuzzle(seed, clear));
  const { at, stand, behind, away, right } = place;
  const ears = createFitEars(run, at);
  let view: CrossbowView | undefined;
  let waited = 0;
  const comesIn = LOOKS.waits + LOOKS.comesIn;
  /** Seconds since the last piece went in; how far it is wound; when the winding was done; and the fingers that are down. */
  let since = 0;
  let wound = 0;
  let windsSince = 0;
  /** How far Mouse has gone to her right along the foot of the cloth. */
  let aside = 0;
  let woundAt: number | undefined;
  const fingers = new Set<number>();

  const perHand = () => metresPerHand(run);
  /** A place in metres from the lute's belly, to the right and behind it, on the roof; and as a spot that faces away. */
  const fromLute = (x: number, behindIt: number, high = 0) => {
    const lute = luteInPicture(run);
    const [r, a] = [lute.x * perHand() + x, lute.y * perHand() - behindIt];
    return { x: at.x + metres(right.x * r + away.x * a), y: at.y + metres(high), z: at.z + metres(right.z * r + away.z * a) };
  };
  const spot = ({ x, behind: b }: { x: number; behind: number }): Spot => ({ ...fromLute(x, b), yaw: stand.yaw });

  function phase(): After {
    if (run.homes < run.puzzle.pieces.length) return 'pieces';
    const glassEnds = AFTER.settles + AFTER.toGlass + AFTER.looks + AFTER.fromGlass;
    if (since < AFTER.settles) return 'settles';
    if (since < glassEnds) return 'glass';
    if (woundAt === undefined) return 'winds';
    if (since < woundAt + AFTER.bolt) return 'bolt';
    if (since < woundAt + AFTER.bolt + AFTER.back) return 'back';
    return 'done';
  }

  /** From over Mouse's shoulder, tipped down at the cloth, so that her hood and ears are at the foot of the picture. */
  const tipped = (): View => {
    const [back, side] = [MOUSE.back + TIPPED.behind, TIPPED.aside - MOUSE.left];
    const eye = { x: at.x - away.x * back + right.x * side, y: at.y + TIPPED.high, z: at.z - away.z * back + right.z * side };
    const target = { x: at.x + away.x * TIPPED.beyond, z: at.z + away.z * TIPPED.beyond };
    return { ...eye, yaw: Math.atan2(eye.x - target.x, eye.z - target.z), pitch: -Math.atan2(TIPPED.high, Math.hypot(eye.x - target.x, eye.z - target.z)) };
  };
  const glass = (): View => ({ ...fromLute(GLASS_EYE.x, GLASS_EYE.behind, BOWL + GLASS_EYE.high), yaw: stand.yaw, pitch: 0 });
  function camera(): Seen {
    const now = phase();
    if (now === 'glass') {
      const into = since - AFTER.settles;
      const k = Math.min(ease(into / AFTER.toGlass), 1 - ease((into - AFTER.toGlass - AFTER.looks) / AFTER.fromGlass));
      return { ...evenly(tipped(), glass(), k), ...(k > 0.5 && { distance: 0 }) };
    }
    const back = woundAt === undefined ? 0 : ease((since - woundAt - AFTER.bolt) / AFTER.back);
    const k = Math.min(ease((waited - LOOKS.waits) / LOOKS.comesIn), 1 - back);
    return evenly(behind, tipped(), k, at);
  }

  /**
   * The lock's rules are played in hands on a picture of their own; here a finger on the tipped picture is taken down to
   * the cloth, and given to them as where on that picture it would be.
   */
  function onCloth(asked: Asked): Asked {
    if (!asked.touches?.length) return asked;
    const back = asked.wide ? Math.max(1, PICTURE.wide / asked.wide) : run.back;
    const eye = tipped();
    const touches = asked.touches.flatMap((touch) => {
      const under = underFinger(eye, touch, at.y);
      if (!under) return touch.kind === 'up' || touch.kind === 'lost' ? [touch] : [];
      const [dx, dz] = [under.x - at.x, under.z - at.z];
      const hand = metres(perHand());
      return [{ ...touch, x: (dx * right.x + dz * right.z) / hand / back, y: (dx * away.x + dz * away.z) / hand / back }];
    });
    return { ...asked, touches };
  }

  const isWinding = (asked: Asked) => {
    for (const { kind, id } of asked.touches ?? []) {
      if (kind === 'down') fingers.add(id);
      if (kind === 'up' || kind === 'lost') fingers.delete(id);
    }
    return asked.isHeld || asked.press || fingers.size > 0;
  };

  const self = {
    round,
    who: 'mouse',
    isByTouch: true,
    // The lute is where the words would be: they are at the foot, over the top of her hood (#382: in a heist, beside its
    // clock, they ran to three lines over the lute's straps).
    saysLow: true as const,
    tick(seconds: number, asked: Asked) {
      if (waited < comesIn) {
        waited += seconds;
        return;
      }
      run.tick(seconds, onCloth(asked));
      // Mouse goes along the foot of the cloth to whatever she holds.
      const held = run.pieces.find(({ isHeld }) => isHeld);
      const wants = held ? Math.max(-MOUSE.most, Math.min(MOUSE.most, metres(held.at.x * perHand()))) : 0;
      aside += Math.max(-MOUSE.pace * seconds, Math.min(MOUSE.pace * seconds, wants - aside));
      if (run.homes < run.puzzle.pieces.length) return;
      since += seconds;
      if (phase() !== 'winds') return;
      // Wind up: while it is held, or by Dog herself once nobody has for long enough.
      windsSince += seconds;
      if (isWinding(asked) || windsSince > AFTER.windsAlone) wound = Math.min(1, wound + AFTER.winds * seconds);
      if (wound >= 1) woundAt = since;
    },
    get body() {
      const isFull = run.homes === run.puzzle.pieces.length;
      const foot = { x: at.x - away.x * MOUSE.back + right.x * (aside - MOUSE.left), y: at.y, z: at.z - away.z * MOUSE.back + right.z * (aside - MOUSE.left), yaw: stand.yaw };
      return { ...foot, standing: true, vy: 0, doing: { play: 'crouch', feels: isFull ? 'delighted' as const : 'sly' as const } };
    },
    camera,
    get says() {
      const now = waited < comesIn ? undefined : crossbowSaysNow(run, phase());
      const left = run.puzzle.pieces.length - run.homes;
      return { task: phase() === 'pieces' ? TASK : TASK_WHOLE, left: left === 0 ? 'whole' : left === 1 ? 'one piece left' : `${left} pieces left`, ...(now && { now }) };
    },
    intro: INTRO,
    get button() { return phase() === 'winds' ? 'Wind' : 'Take'; },
    get isReady() { return phase() === 'winds'; },
    // How far it is wound, while it is wound and as the bolt goes in: a thing done, never red (#382: nothing showed how
    // long to hold).
    get meter() { const now = phase(); return now === 'winds' || now === 'bolt' ? wound : undefined; },
    meterIs: 'done' as const,
    meterName: 'Wound',
    get seconds() { return run.took; },
    par: run.par,
    another: 'Another place',
    counts: { clean: ['one piece right first time', 'pieces right first time'], mistakes: ['one the mouse saw at last', 'the mouse saw at last'] } as Playing['counts'],
    get result() { return phase() === 'done' ? run.result : undefined; },
    get verdict() { return phase() === 'done' && run.result ? crossbowResultWords(run.result, run.puzzle.pieces.length) : undefined; },
    ends: stand,
    others: [],
    get friends() {
      const now = phase();
      const bolt = woundAt === undefined ? 0 : Math.min(1, (since - woundAt) / AFTER.bolt);
      const dog = now === 'winds' ? FRIENDS.dogAt : FRIENDS.dogAside;
      const fox = bolt > 0 ? FRIENDS.foxAt : FRIENDS.foxAside;
      const winding: Doing = { play: 'pull', feels: 'alert' };
      const putting: Doing = { play: 'take', tableAt: 0.6, feels: 'sly' };
      return [
        { who: 'dachshund', at: spot(dog), doing: now === 'winds' ? winding : { feels: 'alert' as const } },
        { who: 'fox', at: spot(fox), doing: bolt > 0 && bolt < 1 ? putting : { feels: 'alert' as const } },
      ];
    },
    heard: ears,
    draw(stage: MinigameStage) {
      const bolt = woundAt === undefined ? 0 : Math.min(1, (since - woundAt) / AFTER.bolt);
      (view ??= createCrossbowView(stage, { at, yaw: stand.yaw }, run)).draw(run, { wound, bolt, isThroughGlass: phase() === 'glass' && since - AFTER.settles > AFTER.toGlass * 0.8 && since - AFTER.settles < AFTER.toGlass + AFTER.looks + AFTER.fromGlass * 0.2 });
    },
    dispose() {
      view?.dispose();
      view = undefined;
    },
    run,
    place,
    get after() { return phase(); },
    get wound() { return wound; },
  };
  return self;
}

/**
 * Begins it for `?minigame=fit&crossbow`, the same for every round: on the roof over the river where the castle has one
 * (Bearbridge), and else on clear floor somewhere in it.
 */
export function crossbowIn(castle: Pick<OpenCastle, 'dressed' | 'level'>, round: Round, seed: number, room?: string): ReturnType<typeof puttingTogether> | undefined {
  const search = findLongShotRoof(castle, seed);
  let roof = search.next();
  while (!roof.done) roof = search.next();
  const place = roof.value?.place ?? [BENCH.clear, LESS_CLEAR, LEAST_CLEAR].reduce<BenchPlace | undefined>((found, clear) => found ?? benchPlaceIn(castle, { ...BENCH, clear }, seed, room), undefined);
  return place && puttingTogether(place, round, seed, roof.value?.clear ?? clearBeside(castle.level, place));
}

// What is heard of the climb (docs/SOUNDS.md), from what happens in it: the leap and the paws landing, a clean spring,
// loose stones and ivy, the hook, and the guard below. Plain data; `onPage.ts` says where on the castle each is.
import { TREADS, type Heard } from '../../sounds/ears';
import { createRng } from '../../rng';
import type { ClimbKind, ClimbRun } from './climb';
import { GRAVITY } from './measures';

/** A sound at a place on the flat wall, or, with none, the climber's own. */
export interface HeardOnWall extends Heard {
  readonly on?: { readonly u: number; readonly v: number; readonly who: 'guard' | 'stone' };
}

/** What a stone that falls takes to the ground, at most: a longer wait would belong to nothing. */
const LONGEST_FALL = 1.6;
/** Each clean spring in a row is a little higher, up to so many. */
const HIGHER = { each: 0.06, most: 6 } as const;
/** So long between creaks as a rope pulls one up. */
const PULLS = 0.7;
/** The guard's boots against the crew's paws. */
const BOOTS = { loud: 1.7, pitch: 0.7 } as const;

/** Listens to one run. Called each picture with who climbs, it gives what is new. */
export function createClimbEars(run: ClimbRun, strideOfGuard: () => number): (animal: string) => HeardOnWall[] {
  const { climb: { holds, wall, seed } } = run;
  const rng = createRng(seed * 13 + 5);
  const vary = (by: number) => 1 + by * (2 * rng() - 1);
  let told = 0;
  let turning = 0;
  let pulled = 0;
  let steps = Math.floor(strideOfGuard() + 0.5);

  return (animal) => {
    const { loud, pitch } = TREADS[animal] ?? TREADS.fox;
    const heard: HeardOnWall[] = [];
    const own = (name: Heard['name'], size = 1, high = 1, after?: number) => heard.push({ name, loud: size * loud * vary(0.1), pitch: high * pitch * vary(0.04), ...(after === undefined ? {} : { after }) });
    /** Of a thing, which sounds the same whoever climbs. */
    const thing = (name: Heard['name'], size = 1, high = 1, more: Partial<HeardOnWall> = {}) => heard.push({ name, loud: size * vary(0.1), pitch: high * vary(0.04), ...more });
    const ofGuard = () => ({ on: { u: run.guard?.u ?? run.spot.u, v: wall.foot, who: 'guard' as const } });

    /** The sound of a catch is the hold's: a ledge is stood on, ivy rustles, and a loose stone gives a little. */
    function caught() {
      const { doing } = run;
      // It may have gone on from there in the same moment.
      const hold = doing.kind === 'holds' ? doing.hold : doing.kind === 'leaps' || doing.kind === 'throws' || doing.kind === 'reaches' ? doing.from : undefined;
      const kind = hold === undefined ? 'stone' : holds[hold].kind;
      own('paws catch', kind === 'ivy' ? 0.35 : 0.9);
      if (kind === 'ledge') own('step on stone', 0.8);
      if (kind === 'ivy') thing('leaves');
      if (kind === 'loose') thing('climbing', 0.9, 0.7);
    }
    const SOUNDS: Readonly<Record<ClimbKind, () => void>> = {
      nothing: () => own('climbing', 0.5),
      'too far': () => own('climbing', 0.5),
      catch: caught,
      spring: () => own('clean spring', 1, 1 + HIGHER.each * Math.min(HIGHER.most, Math.max(0, run.streak - 1))),
      leap: () => own('leap'),
      fumble: () => own('paws scrabble', 0.7),
      crumbles() {
        thing('stone breaks');
        const fall = Math.sqrt((2 * Math.max(0, run.spot.v - wall.foot)) / GRAVITY);
        thing('stone lands', 1, 1, { after: Math.min(LONGEST_FALL, fall), on: { u: run.spot.u, v: wall.foot, who: 'stone' } });
      },
      tears: () => thing('ivy tears'),
      slips: () => own('paws scrabble'),
      lands() {
        own('landing');
        own('step on stone');
      },
      hook: () => thing('hook thrown'),
      swing: () => thing('hook bites'),
      'lets go': () => own('leap', 1.2, 0.85),
      guard: () => {},
      heard: () => thing('who is there', 1, 1, { after: 0.25, ...ofGuard() }),
      help: () => thing('rope falls'),
      over() {
        own('climbing', 1.2);
        own('step on stone', 0.9, 1, 0.75);
      },
    };

    for (const { kind, number } of run.happenings) if (number > told) SOUNDS[kind]();
    told = run.happenings.at(-1)?.number ?? told;

    // The rope creaks at each end of a swing, and as it pulls.
    const { doing } = run;
    if (doing.kind === 'swings') {
      if (turning * doing.turning < 0) thing('rope creaks');
      turning = doing.turning;
    } else turning = 0;
    if (doing.kind !== 'is pulled up') pulled = run.time;
    else if (run.time - pulled > PULLS) {
      pulled = run.time;
      thing('rope creaks', 1.2, 0.9);
    }
    // His boots tell where the guard is before his light does.
    const now = Math.floor(strideOfGuard() + 0.5);
    if (run.guard && now > steps) thing('step on gravel', BOOTS.loud, BOOTS.pitch, ofGuard());
    steps = now;
    return heard;
  };
}

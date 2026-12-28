// Balancing as the page plays it: Fox on the beam or the ledge, leaning, and the picture behind and over, so that the drop
// is in it.
import type { OpenCastle } from '../../castle/createCastle';
import { buildNavGraph } from '../../guards/navigation';
import { castIn } from '../../play/bolts';
import { lieOf, type CastleRope } from '../../ropes/ropes';
import { metres } from '../../scale';
import type { Minigame, Playing, Seen, Spot } from '../minigame';
import { startBalance, type BalanceRun } from './balance';
import { BEAM, CAMERA, LEDGE, SLIP } from './measures';
import { alongStrung, findCourse, ropesIn, type Course } from './place';
import { createBalanceEars } from './sounds';
import { createBalanceView, type BalanceView } from './view';
import { resultWords, saysNow, taskOf } from './words';

function play({ level, ropes }: OpenCastle, course: Course): Playing & { run: BalanceRun } {
  const run = startBalance(course);
  const cast = castIn(level);
  let view: BalanceView | undefined;
  const yawOn = (n: number) => {
    const { from, to } = course.stretches[n];
    return Math.atan2(-(to.x - from.x), -(to.z - from.z));
  };
  /** How far to one side it is seen from, along what has no wall beside it: to the right, or wherever nothing of the castle's stands before the eye as one sets out. */
  const asides = new Map<number, number>();
  function overBeam(on: number): number {
    const known = asides.get(on);
    if (known !== undefined) return known;
    const [{ from }, yaw] = [course.stretches[on], yawOn(on)];
    const [x, z] = [Math.sin(yaw), Math.cos(yaw)];
    const isFree = (aside: number) => [0.35, 0.7, 1].every((k) => level.nearest(from.x + x * CAMERA.behind * k + z * aside * k, from.z + z * CAMERA.behind * k - x * aside * k, from.y + metres(0.9), from.y + CAMERA.up + metres(0.2), metres(0.3)) === undefined);
    const own = [CAMERA.overBeam, -CAMERA.overBeam, 0].find(isFree) ?? CAMERA.overBeam;
    asides.set(on, own);
    return own;
  }
  let ended: Spot | undefined;
  /** Where it comes down, turned the way it went; or, with a wall close behind it there, the least from that for the picture to have room. */
  function ends(): Spot {
    if (ended) return ended;
    const [{ lands }, own] = [course.stretches[run.on], yawOn(run.on)];
    const roomBehind = (yaw: number) => cast({ ...lands, y: lands.y + metres(1) }, { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) }, metres(3))?.distance ?? metres(3);
    const yaws = [0, 1, -1, 2, -2, 3, -3, 4].map((k) => own + (k * Math.PI) / 4);
    const yaw = yaws.find((one) => roomBehind(one) >= metres(2.6)) ?? yaws.reduce((best, one) => (roomBehind(one) > roomBehind(best) ? one : best));
    const spot = { ...lands, yaw };
    if (run.result || run.isAcross) ended = spot;
    return spot;
  }
  /** Behind it, and to the open side of a ledge, as far as there is no stone. */
  function seenFrom(): Seen {
    const { x, y, z } = run.at;
    const yaw = yawOn(run.on);
    const { out } = course.stretches[run.on];
    const aside = out ? { x: out.x * CAMERA.aside, z: out.z * CAMERA.aside } : { x: Math.cos(yaw) * overBeam(run.on), z: -Math.sin(yaw) * overBeam(run.on) };
    const to = { x: Math.sin(yaw) * CAMERA.behind + aside.x, y: CAMERA.up - metres(1), z: Math.cos(yaw) * CAMERA.behind + aside.z };
    const from = { x, y: y + metres(1), z };
    const far = Math.hypot(to.x, to.y, to.z);
    const free = Math.min(far, (cast(from, { x: to.x / far, y: to.y / far, z: to.z / far }, far + metres(0.3))?.distance ?? 99) - metres(0.25));
    const k = Math.max(0.25, free / far);
    // From one side it looks back a little to where Fox goes, past Fox's head.
    const turn = Math.atan2(aside.x * Math.cos(yaw) - aside.z * Math.sin(yaw), CAMERA.behind + metres(3));
    return { x: from.x + to.x * k, y: from.y + to.y * k, z: from.z + to.z * k, yaw: yaw + turn, pitch: CAMERA.pitch, body: Math.min(1, Math.max(0.15, (k - 0.25) / 0.35)) };
  }
  return {
    round: course.round,
    tick: (seconds, asked) => run.tick(seconds, asked),
    get body() {
      const { at, isUp, pace, lean, hangs, fellTo } = run;
      const yaw = yawOn(run.on);
      // Over, the player goes on from inside: the page takes them from here.
      if (run.result) return { ...ends(), standing: true, vy: 0, doing: {} };
      if (hangs !== undefined) {
        // By the front paws from its side, and up again at the end.
        const k = Math.min(1, hangs * 6, 1 - run.climbs);
        const out = { x: Math.cos(yaw) * fellTo, z: -Math.sin(yaw) * fellTo };
        const off = ((run.course.stretches[run.on].out ? LEDGE.deep - LEDGE.off : run.course.stretches[run.on].rope !== undefined ? 0 : BEAM.wide / 2) + SLIP.off) * k;
        const facing = Math.atan2(out.x, out.z);
        return {
          x: at.x + out.x * off, y: at.y - SLIP.down * k, z: at.z + out.z * off, yaw: facing, standing: false, vy: 0,
          doing: { hold: { on: 'wall' as const, out: [out.x, out.z] as const }, feels: 'straining' as const }, faces: facing,
          walks: { vx: 0, vz: 0, pitch: 0, crouching: false },
        };
      }
      return {
        x: at.x, y: at.y, z: at.z, yaw, standing: true, vy: 0,
        doing: { ...(isUp && { isCarrying: true }), flies: { left: -lean * 0.6, up: 0 } },
        faces: yaw,
        walks: { vx: -Math.sin(yaw) * pace, vz: -Math.cos(yaw) * pace, pitch: 0, crouching: !isUp },
      };
    },
    camera: seenFrom,
    isCutTo: true,
    get says() {
      const now = saysNow(run);
      return { task: taskOf(run), ...(now && { now }) };
    },
    intro: course.stretches[0].kind === 'rope' ? 'And there’s our rope. So Fox takes a walk.' : course.stretches[0].isBuilt ? 'A barred door. An open window.' : 'Not by the stairs. Not tonight.',
    get button() { return run.isUp && run.gust.nears > 0 ? 'Let go' : run.hangs !== undefined ? 'Climb up' : 'Walk'; },
    meter: undefined,
    meterName: '',
    get seconds() { return run.took; },
    par: run.par,
    another: 'Another way',
    counts: { clean: ['one gust well met', 'gusts well met'], mistakes: ['one slip', 'slips'] },
    get result() { return run.result; },
    get verdict() { return run.result && resultWords(run.result, run.isAcross); },
    get ends() { return ends(); },
    others: [],
    heard: createBalanceEars(run),
    draw(stage, seconds, paws) {
      const { rope } = course.stretches[run.on];
      if (rope !== undefined) ropes.bend(rope, run.isAcross ? undefined : run.at);
      (view ??= createBalanceView(stage, course)).draw(run, seconds, paws);
    },
    dispose() {
      ropes.bend(0, undefined);
      view?.dispose();
      view = undefined;
    },
    run,
  };
}

/** `&rope` in the address: along a rope, in place of the beam and the ledge, until a heist has Bat leave one. */
const isByRope = () => new URLSearchParams(globalThis.location?.search ?? '').has('rope');
/** One that is there already, or the longest that there is a place for, left as Bat would leave it. */
function ropeFor(castle: OpenCastle): CastleRope | undefined {
  const own = castle.ropes.all.find((rope) => rope.stands && lieOf(rope) === 'level');
  if (own) return own;
  const search = ropesIn(buildNavGraph(castle.dressed.storeys), castle.level);
  for (;;) {
    const { done, value } = search.next();
    if (done) return value[0] && castle.ropes.leave(value[0]);
  }
}

export const balance: Minigame = {
  name: 'balance',
  label: 'The beam and the ledge',
  begin(castle, round, seed, room) {
    if (isByRope()) {
      const rope = ropeFor(castle);
      const stretch = rope && alongStrung(rope, castle.level, rope.stands!.top);
      return stretch && play(castle, { round, seed, room: '', stretches: [stretch] });
    }
    const search = findCourse(castle.dressed, castle.level, round, seed, room);
    for (;;) {
      const { done, value } = search.next();
      if (done) return value && play(castle, value);
    }
  },
  beginLaid(castle, laid) {
    const course = laid as Course;
    // The rope that was left for it; and if it was not, it is there all the same, for one that is tried by itself.
    const stretches = course.stretches.map((stretch) => {
      const { strung } = stretch;
      if (!strung) return stretch;
      const isIt = ({ ends }: Pick<CastleRope, 'ends'>) => ends.every(({ at }) => strung.ends.some((end) => Math.hypot(end.at.x - at.x, end.at.y - at.y, end.at.z - at.z) < 0.05));
      return { ...stretch, rope: (castle.ropes.all.find(isIt) ?? castle.ropes.leave(strung)).id };
    });
    return play(castle, { ...course, stretches });
  },
};

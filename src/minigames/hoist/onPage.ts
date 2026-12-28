// The guard and the hoist as the page plays it: over Dog's side at the hand wheel, with him and the rope beyond. Everything in
// it is the castle's own but the two of them.
import type { OpenCastle } from '../../castle/createCastle';
import type { Vec } from '../../clatter/clatter';
import type { GuardBody } from '../../guards/guards';
import type { MachineRun } from '../../machines/run';
import { metres } from '../../scale';
import type { HeardAt } from '../../sounds/ears';
import { turnTo } from '../../sums';
import { inFrom } from '../doorway';
import type { Round } from '../frame';
import type { Minigame, Playing, Spot } from '../minigame';
import { HAND_WHEEL, HAULS, millIn } from '../sluice/place';
import { HOIST, PAR, startHoist, type HoistPhase } from './hoist';
import { byRope, findHoistPlace, HIS, type HoistPlace } from './place';
import { createChainView } from './view';
import { INTRO, RUNS_OFF_VAULT, saysNow, taskOf, WENT_UP } from './words';

/** A place found beforehand, on Dog's way. */
export interface LaidHoist { readonly place: HoistPlace; readonly round: Round; readonly seed: number; /** In a heist that goes to the vault behind the mill's water, which is what it is for. */ readonly isBeforeVault?: boolean }

/** So fast he goes at the most, and turns, a second. */
const [FASTEST, TURNS] = [metres(2.4), 8] as const;
/** With the river in the cellar before the vault, that is seen to run off for so long after. */
const RUNS_FOR = 6;

export function hoisting(mill: MachineRun, { place, round, seed, isBeforeVault = false }: LaidHoist): Playing & { readonly doing: HoistPhase } {
  const own = startHoist(mill, round, seed);
  const by = byRope(place);
  const at = ([inside, beside]: readonly [number, number]): Vec => by(inside, beside);
  const yawTo = (from: Vec, to: Vec) => Math.atan2(from.x - to.x, from.z - to.z);
  const { sluice, rope } = place;
  const [on, out, near, lays, works] = [HIS.on, HIS.out, HIS.near, HIS.lays, HIS.works].map((one) => at(one));
  const stones = by(-2, 0.3);
  const toRope = yawTo(out, by(-1, 0.15));
  const laid = { ...lays, yaw: toRope };
  let stride = 0;
  let [told, after] = [0, 0];
  let view: ReturnType<typeof createChainView> | undefined;

  /** What he is about, and where that has him. */
  function wants(): GuardBody {
    const { phase, through: k, hasLaid, high } = own;
    const base = { state: 'patrolling' as const, awareness: 0, stride, speed: 0, down: 0, hasLantern: true, ...(hasLaid && !(phase === 'lays down' && k < 0.5) && { laidFrom: laid }) };
    const does = (spot: Vec, yaw: number, clip?: string, more: Partial<GuardBody> = {}): GuardBody => ({ ...base, ...spot, yaw, ...(clip && { act: { clip } }), ...more });
    switch (phase) {
      case 'works': case 'wonders': return does(works, yawTo(works, by(0, 0)), phase === 'wonders' ? 'wonder' : undefined);
      case 'comes': return does(out, toRope, undefined, { speed: metres(1.1) });
      case 'looks up': case 'gives up': return does(out, toRope, 'wonder');
      case 'looks round': return does(out, yawTo(out, stones), 'wonder');
      case 'comes near': return does(near, toRope, 'wonder');
      case 'lays down': return does(lays, toRope, 'lays down', { act: { clip: 'lays down', at: k } });
      case 'takes hold': return does(on, toRope, 'hauls');
      case 'hauls': return does(on, toRope, 'hauls');
      case 'rides': case 'stuck': case 'over': return does({ ...on, y: rope.y + high * place.rises }, toRope, phase === 'rides' && !own.isKicking ? 'holds tight' : 'dangles');
      case 'let down': return does(near, toRope, 'wonder');
      case 'drops off': return does(near, toRope, undefined, k < 0.75 ? { state: 'stunned', down: 1 } : {});
      default: return k < 0.5 ? does(out, toRope) : does(works, yawTo(works, by(0, 0)), undefined, { speed: metres(1.1) });
    }
  }
  let him = wants();
  function follows(seconds: number): void {
    const next = wants();
    const [dx, dz] = [next.x - him.x, next.z - him.z];
    const far = Math.hypot(dx, dz);
    const share = far > 1e-9 ? Math.min(1, (FASTEST * seconds) / far) : 1;
    const turns = turnTo(him.yaw, next.yaw);
    stride += (far * share) / metres(1.4);
    // On the rope he is as high as it is; off it, he comes down as one falls.
    const falls = next.y < him.y && own.phase !== 'rides' ? Math.max(next.y, him.y - metres(4) * seconds) : next.y;
    him = { ...next, x: him.x + dx * share, y: falls, z: him.z + dz * share, yaw: him.yaw + Math.sign(turns) * Math.min(Math.abs(turns), TURNS * seconds), stride };
  }

  const yaw = Math.atan2(-sluice.out.x, -sluice.out.z);
  /** On whichever side of her is seen, a metre off and as high as her head; him the mill's lantern has, and his own. As he hangs there, from where he is seen. */
  const lightFrom = (at: Vec, eye: Vec, up: number): Vec => { const far = Math.hypot(eye.x - at.x, eye.z - at.z); return { x: at.x + ((eye.x - at.x) / far) * metres(1), y: at.y + metres(up), z: at.z + ((eye.z - at.z) / far) * metres(1) }; };
  const hers = lightFrom({ ...inFrom(sluice, HAULS.from) }, place.camera, 1.3);
  const his = lightFrom({ ...on, y: rope.y + place.rises }, place.after ?? place.camera, 0.9);
  /** Hauled in she is well back on the chain, and with it dropped, by the wheel. */
  let back = 1;
  const spot = (): Spot => ({ ...inFrom(sluice, HAULS.from + (back * 2 - 1) * HAULS.shifts * 0.8), yaw });
  const isStuck = () => own.phase === 'stuck' || own.phase === 'over';
  const looksDown = () => isBeforeVault && sluice.down !== undefined && own.phase === 'over';
  const isOver = () => own.result !== undefined && (!looksDown() || after >= RUNS_FOR);

  return {
    round,
    who: 'dachshund',
    isCutTo: true,
    get doing() { return own.phase; },
    tick(seconds, asked) {
      own.tick(seconds, asked);
      if (own.phase === 'over') after += seconds;
      follows(seconds);
      const to = own.isHeld ? 1 : 0;
      back += Math.sign(to - back) * Math.min(Math.abs(to - back), seconds * 2.2);
    },
    get body() {
      const doing = isStuck() ? { feels: 'delighted' as const, play: 'proud' } : own.isHeld ? { feels: 'straining' as const, play: 'pull' } : { feels: 'sly' as const };
      return { ...spot(), standing: true, vy: 0, doing };
    },
    camera: () => ({ ...(looksDown() ? sluice.down! : isStuck() ? place.after ?? place.camera : place.camera) }),
    get says() {
      const now = looksDown() ? RUNS_OFF_VAULT : saysNow(own, round);
      // Not in his way as he goes up.
      return { task: isStuck() || own.phase === 'rides' ? '' : taskOf(isBeforeVault), ...(now && { now }) };
    },
    intro: INTRO,
    told: INTRO,
    get button() { return isStuck() ? '' : own.isHeld ? 'Let go' : 'Haul'; },
    meter: undefined,
    meterName: '',
    get seconds() { return own.seconds; },
    par: PAR,
    another: 'Another go',
    counts: { clean: ['he never knew', ''], mistakes: ['one try more', 'tries more'] },
    get result() { return isOver() ? own.result : undefined; },
    get verdict() { return isOver() ? WENT_UP : undefined; },
    get ends() { return spot(); },
    get leaves() { return isOver() ? { room: sluice.room, crates: [], plates: [], fact: 'mill stopped' as const } : undefined; },
    get others() { return [him]; },
    /** There he hangs, for as long as the mill stands. */
    get stays() { return [him]; },
    get shines() { const { x, y, z } = isStuck() ? his : hers; return { x, y, z, strength: 1 }; },
    heard(): HeardAt[] {
      const heard: HeardAt[] = [];
      for (const { number, kind } of own.happenings) {
        if (number <= told) continue;
        told = number;
        if (kind === 'holds') heard.push({ name: 'strains', loud: 0.6, pitch: 0.9 }, { name: 'rope creaks', loud: 0.8, pitch: 0.6 });
        if (kind === 'lets go') heard.push({ name: 'bow is ready', loud: 0.9, pitch: 0.5 });
        if (kind === 'wonders' || kind === 'looks up' || kind === 'looks round') heard.push({ name: 'guard mutters', loud: 0.7, pitch: 1 });
        if (kind === 'lays down') heard.push({ name: 'put down', loud: 0.9, pitch: 0.8, after: 0.42 });
        if (kind === 'hauls') heard.push({ name: 'guard grumbles', loud: 0.9, pitch: 0.9 }, { name: 'rope creaks', loud: 0.9, pitch: 0.8, after: 0.5 });
        if (kind === 'rides') heard.push({ name: 'guard shouts', loud: 0.9, pitch: 1.15, after: 0.3 });
        if (kind === 'drops off') heard.push({ name: 'guard groans', loud: 0.8, pitch: 1, after: 0.3 }, { name: 'armour lands', loud: 0.7, pitch: 0.9, after: 0.2 });
        if (kind === 'stuck') heard.push({ name: 'rope creaks', loud: 1, pitch: 0.6 }, { name: 'guard groans', loud: 0.7, pitch: 1.1, after: 0.9 });
      }
      return heard;
    },
    draw(stage, _seconds, paws) { (view ??= createChainView(stage, sluice)).draw(own.isHeld ? paws : undefined); },
    dispose() {
      view?.dispose();
      view = undefined;
      mill.pace = 1;
      if (own.result) return;
      // Left before he is up there, the mill goes on as it did.
      mill.mend(HAND_WHEEL);
      mill.bare(HOIST, false);
    },
  };
}

const begun = ({ dressed }: OpenCastle, laid: LaidHoist) => { const mill = millIn(dressed); return mill && hoisting(mill, laid); };

export const hoist: Minigame = {
  name: 'hoist',
  label: 'The guard and the hoist',
  begin(castle, round, seed, room) {
    const search = findHoistPlace(castle, room);
    for (;;) {
      const { done, value } = search.next();
      if (done) return value && begun(castle, { place: value, round, seed });
    }
  },
  beginLaid: (castle, laid) => begun(castle, laid as LaidHoist),
};

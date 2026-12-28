// Over the roofs, as a heist has it: Bat's kit, from high on the castle to an open window that is told, any way he likes;
// and there the rope that he strings across to another, which stays for Fox (docs/ROPES.md, *In a heist*).
import type { OpenCastle } from '../../castle/createCastle';
import { ropeOver } from '../../castle/drawnBridges';
import type { Level } from '../../player/level';
import { createRopes, type Ropes } from '../../ropes/ropes';
import type { Asked, MinigameResult } from '../frame';
import type { Minigame, Playing } from '../minigame';
import type { Kit } from './kit';
import { metres } from '../../scale';
import { lookBack, LOOK_BACK } from './lookBack';
import { roaming } from './onPage';
import { bridgeEnds, isAtWindow, layOver, parOfOver, windowEnd, type Over } from './over';
import { rover } from './pilot';
import { createMarksView, type MarksView } from './view';
import { OVER_INTRO, OVER_TOLD, overSays, overVerdict, wayButton } from './words';

/** It is over so long after the rope is tight; he is offered to be put in at the window after so long; and back up, once he is so far under it. */
const [LINGERS, HELPS, LOW] = [1.6, 30, metres(3)];
/** He looks a little to one side of the rope's line, for it to be found. */
const ASKEW = 0.32;

export type OverStage = 'over' | 'strings' | 'done';
export function overRoofs(level: Level, over: Over, ropes: Ropes = createRopes()): Playing & { readonly kit: Kit; faces(yaw: number): void; readonly over: Over; readonly stage: OverStage; /** For the checks: what somebody practised asks for now. */ practised(): Asked } {
  // His one rope is for the far end.
  const base = roaming(level, over.begins, ropes, true);
  const { kit } = base;
  const { window } = over;
  const par = parOfOver(over);
  let stage: OverStage = 'over';
  let slips = 0;
  let tightAt = 0;
  let told = 0;
  let isPut = false;
  /** How long it has looked back from the place he is sent to: to its end at once, when anything is pressed. */
  let looked = 0;
  let isInSight = !over.by;
  let marks: MarksView | undefined;
  let result: MinigameResult | undefined;
  let practised: (() => Asked) | undefined;

  function goesIn() {
    stage = 'strings';
    kit.strings(over.sill, over.along + ASKEW, over.rope);
    base.faces(over.along + ASKEW);
  }
  /** Right over it, or nearly: it is time to drop. */
  const isOverIt = () => kit.doing === 'glides' && kit.at.y - window.y > metres(3) && Math.hypot(kit.at.x - window.x, kit.at.z - window.z) < (kit.at.y - window.y) * 0.8;
  function sees(): boolean {
    const [dx, dy, dz] = [window.x - kit.at.x, window.y + metres(0.6) - (kit.at.y + metres(1)), window.z - kit.at.z];
    const far = Math.hypot(dx, dy, dz);
    return far < metres(1) || !level.cast?.(kit.at.x, kit.at.y + metres(1), kit.at.z, dx / far, dy / far, dz / far, far - metres(0.3));
  }

  return {
    ...base,
    round: 1,
    isUnhurried: false,
    isCutTo: true,
    tick(seconds, asked) {
      looked = asked.press || asked.isHeld || Math.hypot(asked.right, asked.up) > 0.1 || asked.turnLeft || asked.turnUp ? LOOK_BACK.takes : looked + seconds;
      // Once it is tight he stands and looks at it.
      base.tick(seconds, stage === 'done' ? { ...asked, right: 0, up: 0, press: false, isHeld: false } : asked);
      if (stage === 'over') {
        if (Math.floor(kit.time * 5) !== Math.floor((kit.time - seconds) * 5)) isInSight = !over.by || sees();
        if (isAtWindow(kit.at, over)) goesIn();
      }
      for (const { kind, number, at } of kit.happenings.filter((one) => one.number > told)) {
        told = number;
        if (kind === 'slips') slips++;
        if (kind.startsWith('is tight')) [stage, tightAt] = ['done', at];
      }
      if (stage !== 'done' || kit.time - tightAt < LINGERS || result) return;
      const late = Math.max(0, kit.time - LINGERS - par);
      const quality = Math.max(0, 1 - late / par - slips * 0.15);
      result = { quality, grade: late > par * 0.6 ? 'slowly' : 'well', seconds: kit.time, par, noises: 0, mistakes: slips, clean: 0 };
    },
    get body() { return stage === 'done' ? { ...over.sill, yaw: over.along, standing: true, vy: 0, doing: { feels: 'delighted' as const } } : base.body; },
    // From where he throws it is seen from one place, and the picture cuts to that.
    camera(seconds) {
      if (stage !== 'over') return over.seat;
      const own = base.camera(seconds);
      return lookBack(over, looked, own) ?? own;
    },
    get says() { return overSays(kit, stage, base.says, over.isBridge === true, isOverIt()); },
    intro: OVER_INTRO,
    told: OVER_TOLD,
    // With no word on it the page's own buttons would be there for a moment.
    get button() { return stage === 'done' ? 'Pull' : stage === 'over' ? wayButton(kit) : base.button; },
    get actions() {
      return [
        ...(stage === 'over' && kit.doing === 'runs' && kit.at.y < window.y - LOW ? [{ name: 'back', label: 'Back up', key: 'KeyR' }] : []),
        ...(stage === 'over' && kit.time > HELPS ? [{ name: 'in', label: 'Go in', key: 'KeyF' }] : []),
      ];
    },
    act(name) {
      if (stage !== 'over') return;
      // And the place is shown again.
      if (name === 'back') { base.act!('back'); looked = 0; }
      if (name === 'in') goesIn();
    },
    get meter() { return base.meter; },
    get seconds() { return kit.time; },
    par,
    another: 'Another castle',
    counts: { clean: ['', ''], mistakes: ['the hook slipped once', 'times the hook slipped'] },
    get result() { return result; },
    get verdict() { return result && overVerdict(result); },
    // On into the room, with the window behind him.
    ends: { ...over.inside, yaw: Math.atan2(window.out.x, window.out.z) },
    draw(on, seconds, paws) {
      // Tight, it is the castle's own.
      if (stage !== 'done') base.draw(on, seconds, paws);
      else if (!isPut) { isPut = true; base.dispose(); }
      (marks ??= createMarksView(on)).draw(stage === 'over' ? (isInSight ? window : over.by) : undefined, kit.time);
    },
    dispose() {
      base.dispose();
      marks?.dispose();
      marks = undefined;
    },
    get friends() { return []; },
    kit, over,
    practised: () => (practised ??= rover({ kit, over, stageOf: () => stage, faces: base.faces }))(),
    get stage() { return stage; },
  };
}

export const over: Minigame = {
  name: 'over',
  label: 'Over and across',
  begin({ dressed, level, ropes, plan }: OpenCastle, _round, seed) {
    const bridges = dressed.drawnBridges.flatMap((bridge) => bridgeEnds(ropeOver(bridge)));
    const windows = dressed.ropeway ? ([0, 1] as const).flatMap((k) => windowEnd(dressed.ropeway!, level, k) ?? []) : [];
    for (const end of [...windows, ...bridges]) {
      const search = layOver(dressed, level, end, seed || plan.seed);
      for (;;) {
        const { done, value } = search.next();
        if (!done) continue;
        if (value) return overRoofs(level, value, ropes);
        break;
      }
    }
    return undefined;
  },
  beginLaid: ({ level, ropes }, laid) => overRoofs(level, laid as Over, ropes),
};

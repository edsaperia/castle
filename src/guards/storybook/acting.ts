// What a storybook guard does, as his body goes: which of his clips play and how much of each, his face, and what he has
// put down. Plain numbers, no drawing; `view.ts` draws it.
import type { Clip, Model } from '../../crew/storybook/readModel';
import type { Layer, Performance } from '../../crew/storybook/performer';
import { METRES_PER_UNIT } from '../../scale';
import type { GuardBody } from '../guards';
import { turnBetween } from '../senses';
import { NEARLY } from '../tuning';

/** What each hand has, and his helmet: bones of their own, which a clip can put down. */
export const THINGS = ['halberd', 'lantern', 'helmet'] as const;
export type Thing = (typeof THINGS)[number];

export interface GuardActing {
  readonly performance: Performance;
  /** Where a thing is put down, as its place from his feet in metres and its turn, or undefined while he has it. */
  put(thing: Thing): readonly number[] | undefined;
  /** Whether his treat is to be seen. */
  readonly showsTreat: boolean;
  /** The clip he is at, for the checks. */
  readonly clip: string;
  tick(seconds: number, body: GuardBody): void;
}

/** How long one movement takes to become another. */
const FADE = 0.18;
/** And how long his lantern is held up, once he has all but noticed somebody. */
const HUMS = 0.9;
/** Metres a second: walking from here, and running from here. */
const WALKS = 0.08;
const RUNS = 1.95;
/** Radians a second from which he shuffles round. */
const TURNS = 0.7;
/** Movements that go on in another when they are done. */
const THEN: Readonly<Record<string, string>> = { fall: 'asleep', 'hold up': 'holding', begs: 'begging', 'habit begins': 'habit', 'habit ends': 'stand', 'get up': 'stand', alarm: 'stand',
  stirs: 'seated asleep', snorts: 'seated', 'nods off': 'seated asleep', slumps: 'seated asleep', rises: 'stand' };
const STILL = { left: 0, up: 0 };
const BLINK = 0.13;

interface Played { readonly clip: Clip; at: number; weight: number }

export function createGuardActing(model: Model, nth = 0): GuardActing {
  const { clips } = model;
  // Each guard is at another place in his movements, so that no two move as one.
  const start = (name: string, at = 0): Played => ({ clip: clips[name], at, weight: 0 });
  let layers: Played[] = [{ ...start('stand', (nth * 0.37) % 1), weight: 1 }];
  let [time, yaw, down, turning, head, peers] = [nth * 1.7, NaN, 0, 0, 0, 0];
  let face: Record<string, number> = {};
  /** A movement that is seen through before he does as his body goes. */
  let through: string | undefined;
  /** What a scene last told him to do. */
  let acted: string | undefined;
  let wondered = 0;
  /** For how long yet he holds up his lantern, having all but noticed somebody. */
  let hums = 0;

  function wanted(body: GuardBody, speed: number): string {
    if (body.act && clips[body.act.clip]) {
      // Told once; what follows of itself is let be.
      const isNew = acted !== body.act.clip;
      acted = body.act.clip;
      return isNew ? acted : layers[layers.length - 1].clip.name;
    }
    acted = undefined;
    // Two pictures can show one moment, so what doesn't change goes on as it was.
    const isDropped = body.down > down || (body.down === down && through !== 'get up');
    if (body.down > 0 || body.state === 'stunned') {
      if (isDropped) return through = through === 'fall' || through === 'asleep' ? through : 'fall';
      return through = 'get up';
    }
    // He is up before he goes anywhere.
    if (through === 'get up') return through;
    through = undefined;
    if (speed > RUNS) return 'run';
    if (speed > WALKS) return 'walk';
    if (body.state === 'suspicious' || body.state === 'searching') return 'wonder';
    if (body.state === 'chasing') return 'alarm';
    return turning > TURNS ? 'turn' : 'stand';
  }

  function play(name: string) {
    const top = layers[layers.length - 1];
    if (top.clip.name === name) return;
    // From one place to another, as down from a beam, there is nothing between.
    const isCut = top.clip.isAway[1] || clips[name].isAway[0];
    layers.push({ ...start(name, name === 'walk' && top.clip.name === 'run' ? top.at : 0), weight: isCut ? 1 : 0 });
  }

  return {
    get performance(): Performance {
      const shown: Layer[] = layers.map(({ clip, at, weight }) => ({ clips: [{ clip: clip.name, at, weight: 1 }], weight, on: 'all' }));
      // Searching, he walks with his lantern held up before his face.
      if (peers > 0) shown.push({ clips: [{ clip: 'wonder', at: (time / clips.wonder.seconds) % 1, weight: 1 }], weight: peers, on: 'upper' });
      return {
        layers: shown, face, offset: [0, 0, 0], tilt: { ahead: 0, left: 0 }, look: { left: head, up: 0 }, aimUp: 0, bow: 0,
        tail: [STILL, STILL, STILL], ears: STILL, cape: STILL, scarf: STILL, inMouth: 0,
      };
    },
    put(thing) {
      const { clip, at } = layers[layers.length - 1];
      const put = clip.puts[thing];
      const now = at * clip.seconds;
      // Down already, as he drops with his cup empty, it is not picked up to be put down again.
      const isDown = layers[layers.length - 2]?.clip.puts[thing] !== undefined;
      return put && (isDown || now >= put[0] - 1e-6) && now <= put[1] + 1e-6 ? put.slice(2) : undefined;
    },
    get showsTreat() {
      const { clip, at } = layers[layers.length - 1];
      return clip.shows !== undefined && at * clip.seconds >= clip.shows;
    },
    get clip() { return layers[layers.length - 1].clip.name; },
    tick(seconds, body) {
      time += seconds;
      const speed = body.speed * METRES_PER_UNIT;
      if (Number.isNaN(yaw)) yaw = body.yaw;
      if (seconds > 0) turning += (Math.abs(turnBetween(yaw, body.yaw)) / seconds - turning) * Math.min(1, seconds * 12);
      const next = wanted(body, speed);
      // Alarmed once, and then ready where he stands.
      wondered = next === 'alarm' ? wondered + seconds : 0;
      play(next === 'alarm' && wondered > clips.alarm.seconds ? 'wonder' : next);
      [yaw, down] = [body.yaw, body.down];

      const top = layers[layers.length - 1];
      for (const layer of layers) {
        const { clip } = layer;
        // Feet stay where they are put, so what covers ground goes by the ground.
        const go = clip.goes ? (speed * seconds) / clip.goes : seconds / clip.seconds;
        if (layer === top && body.act?.at !== undefined && clip.name === body.act.clip) layer.at = body.act.at;
        else if (clip.loops) layer.at = (layer.at + go) % 1;
        else layer.at = Math.min(1, layer.at + go);
      }
      if (layers.length > 1 || top.weight < 1) top.weight = Math.min(1, top.weight + seconds / FADE);
      if (top.weight >= 1) layers = [top];
      // Too many on their way at once would be too much to work out: the oldest go.
      if (layers.length > 4) layers = [{ ...layers[layers.length - 4], weight: 1 }, ...layers.slice(-3)];
      if (!top.clip.loops && top.at >= 1 && body.act?.at === undefined && THEN[top.clip.name]) {
        const then = THEN[top.clip.name];
        if (through === top.clip.name) through = then === 'stand' ? undefined : then;
        play(then);
      }

      // One who has all but noticed lifts it for a moment too, wherever he stands.
      hums = body.state === 'patrolling' && !body.act && body.awareness >= NEARLY ? HUMS : Math.max(0, hums - seconds);
      const isWalking = top.clip.name === 'walk';
      const search = (body.state === 'searching' || body.state === 'suspicious') && isWalking || (hums > 0 && body.state === 'patrolling' && (isWalking || top.clip.name === 'stand')) ? 1 : 0;
      peers += Math.max(-seconds / 0.3, Math.min(seconds / 0.3, search - peers));
      const looks = ['stand', 'walk', 'turn', 'wonder'].includes(top.clip.name) || body.hasCheese ? Math.max(-1.1, Math.min(1.1, body.head ?? 0)) : 0;
      head += (looks - head) * Math.min(1, seconds * 14);

      const feels = top.clip.face ?? (search ? 'awake' : undefined);
      const blinks = feels === undefined || feels === 'awake' ? Math.max(0, 1 - Math.abs(((time * 0.97) % 3.9) / BLINK - 1)) : 0;
      const shown: Record<string, number> = {};
      for (const name of new Set([...Object.keys(face), ...(feels ? [feels] : [])])) {
        if (name === 'blink') continue;
        const much = (face[name] ?? 0) + Math.max(-seconds / 0.16, Math.min(seconds / 0.16, (name === feels ? 1 : 0) - (face[name] ?? 0)));
        if (much > 0) shown[name] = much;
      }
      if (blinks > 0) shown.blink = blinks * (1 - 0.6 * (shown.awake ?? 0));
      face = shown;
    },
  };
}

// Makes the sounds of the world on another thread, each to its own loudness, so that the picture never waits.
import { roomEcho } from '../music/sound/room';
import { effect, loop, VERSIONS } from './effects';
import { levelled } from './levelled';
import { EFFECT_LEVELS, LOOP_LEVELS, type WorldAsked, type WorldMade } from './worldSizes';

self.onmessage = ({ data: { effects, loops, echoAt } }: MessageEvent<WorldAsked>) => {
  const made = {
    effects: Object.fromEntries(effects.map((name) => [name, Array.from({ length: VERSIONS[name] }, (_, version) => levelled(effect(name, version), EFFECT_LEVELS[name], 'peak'))])),
    loops: Object.fromEntries(loops.map((name) => [name, levelled(loop(name), LOOP_LEVELS[name], 'average')])),
    ...(echoAt && { echo: roomEcho(echoAt) }),
  } as unknown as WorldMade;
  self.postMessage(made, { transfer: [...Object.values(made.effects).flat(), ...Object.values(made.loops), ...(made.echo ?? [])].map(({ buffer }) => buffer) });
};

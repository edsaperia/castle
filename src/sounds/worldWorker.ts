// Makes the sounds of the world on another thread, each to its own loudness, so that the picture never waits.
import { roomEcho } from '../music/sound/room';
import { effect, loop, LOOPS, VERSIONS, type EffectName, type LoopName } from './effects';
import { levelled } from './levelled';
import { EFFECT_LEVELS, LOOP_LEVELS, type WorldMade } from './worldSizes';

/** It is asked with the mixer's sampling rate, which the echo has to have. */
self.onmessage = ({ data: rate }: MessageEvent<number>) => {
  const made = {
    effects: Object.fromEntries((Object.keys(VERSIONS) as EffectName[]).map((name) => [name, Array.from({ length: VERSIONS[name] }, (_, version) => levelled(effect(name, version), EFFECT_LEVELS[name], 'peak'))])),
    loops: Object.fromEntries((Object.keys(LOOPS) as LoopName[]).map((name) => [name, levelled(loop(name), LOOP_LEVELS[name], 'average')])),
    echo: roomEcho(rate),
  } as unknown as WorldMade;
  self.postMessage(made, { transfer: [...Object.values(made.effects).flat(), ...Object.values(made.loops), ...made.echo].map(({ buffer }) => buffer) });
};

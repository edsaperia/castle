// Makes the tavern's air on another thread, so that the picture never waits.
import { cough, fire, puff, voices } from './air';
import { AIR_RATES, AIR_SECONDS, type AirMade } from './airSizes';

self.onmessage = ({ data: seed }: MessageEvent<number>) => {
  const made = {
    fire: fire(AIR_SECONDS.fire, AIR_RATES.fire, seed), voices: voices(AIR_SECONDS.voices, AIR_RATES.voices, seed + 1), puff: puff(AIR_RATES.puff, seed + 2), cough: cough(AIR_RATES.cough, seed + 3),
  } as AirMade;
  self.postMessage(made, { transfer: [made.fire.buffer, made.voices.buffer, made.puff.buffer, made.cough.buffer] });
};

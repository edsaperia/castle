// Makes one sound of a performance as plain samples: the only way in to the instruments. The same sound asked for twice
// is the same to the last sample.
import { createRng } from '../../rng';
import { BAND } from '../band';
import type { Sound } from '../perform';
import type { InstrumentName } from '../theme';
import { fingerCymbals, fingerSnap, frameDrum, tabor } from './drums';
import { GITTERN, LUTE, PLUCKED_BASS, PSALTERY, pluck } from './plucked';
import { bombard, buzz, recorder, shawm, vielle, wheelDrone, type HeldNote } from './sustained';

/**
 * What brings each instrument to the same loudness, in decibels: a middling note, or a full stroke, measures -20 LUFS
 * over its loudest 0.4 s. So the levels in `band.ts` say how loud each is *in the band*, and nothing else.
 */
const EVEN: Record<InstrumentName, number> = {
  lute: -11.8, gittern: -8.5, psaltery: -14.6, 'plucked bass': -11, vielle: -1.7, recorder: -9.3, shawm: -4.7, bombard: -4,
  'hurdy-gurdy': 1, 'buzzing bridge': -3, tabor: 5.4, 'frame drum': 1, 'finger cymbals': -1.7, 'finger snaps': 11.6,
};

const PLUCKED = { lute: LUTE, gittern: GITTERN, psaltery: PSALTERY, 'plucked bass': PLUCKED_BASS } as const;
const HELD = { vielle, recorder, shawm, bombard } as const;

export function makeSound(sound: Sound, rate: number): Float32Array {
  const samples = raw(sound, rate);
  const even = 10 ** (EVEN[sound.instrument] / 20);
  for (let k = 0; k < samples.length; k++) samples[k] *= even;
  return samples;
}

function raw({ instrument, variant, force, stroke, notes }: Sound, rate: number): Float32Array {
  const [first] = notes;
  const index = BAND.findIndex(({ name }) => name === instrument);
  const rng = createRng(1 + index * 1009 + variant * 97 + Math.round((first?.hertz[0] ?? 0) * 10) + (stroke?.charCodeAt(0) ?? 0) * 13);
  const held = (): HeldNote[] => notes.map(({ at, length, hertz }) => ({ at, length, hertz: hertz[0] }));
  switch (instrument) {
    case 'lute': case 'gittern': case 'psaltery': case 'plucked bass':
      return pluck(PLUCKED[instrument], first.hertz[0], first.length, force, rate, rng);
    case 'vielle': case 'recorder': case 'shawm': case 'bombard':
      return HELD[instrument](held(), force, rate, rng);
    case 'hurdy-gurdy': return wheelDrone(first.hertz, first.length, rate, rng);
    case 'buzzing bridge': return buzz(first.hertz[0], first.length, force, rate, rng);
    case 'tabor': return tabor(stroke!, force, rate, rng);
    case 'frame drum': return frameDrum(stroke!, force, rate, rng);
    case 'finger cymbals': return fingerCymbals(force, rate, rng);
    case 'finger snaps': return fingerSnap(force, rate, rng);
  }
}

// The air of a place, made as loops that go round without a seam: a fire, and a room of people talking whom nobody can
// quite make out. And the breath that puts a candle out. Plain samples, from a seed.
import { createRng, type Rng } from '../rng';
import { bandPass, chain, endSoftly, highPass, lowPass, noise, wander } from '../music/sound/filters';

/** Makes `seconds` and a little more, and folds the end over the beginning, so that it goes round without a seam. */
export function goesRound(seconds: number, rate: number, make: (length: number) => Float32Array): Float32Array {
  const [length, fold] = [Math.round(seconds * rate), Math.round(0.6 * rate)];
  const long = make(length + fold);
  const loop = long.slice(0, length);
  for (let k = 0; k < fold; k++) {
    const share = k / fold;
    // Unlike sounds add up by their power, not their height.
    loop[k] = loop[k] * Math.sqrt(share) + long[length + k] * Math.sqrt(1 - share);
  }
  return loop;
}

/** A log fire: a low breath, a hiss of sap, and crackles that come in clusters, most of them small. */
export function fire(seconds: number, rate: number, seed: number): Float32Array {
  const rng = createRng(seed);
  return goesRound(seconds, rate, (length) => {
    const out = new Float32Array(length);
    const [breath, hiss] = [chain(lowPass(rate, 260), highPass(rate, 45)), bandPass(rate, Math.min(4200, rate * 0.4), 0.7)];
    const [heave, sing] = [wander(rate, 1.3, rng), wander(rate, 0.7, rng)];
    for (let k = 0; k < length; k++) out[k] = breath(noise(rng)) * 0.5 * (0.75 + 0.25 * heave()) + hiss(noise(rng)) * 0.012 * (1 + 0.6 * sing());
    let at = 0;
    while (at < seconds + 0.5) {
      at += -Math.log(1 - rng()) * 0.42;
      let crackle = at;
      for (let n = 1 + Math.floor(rng() ** 2 * 7); n > 0; n--) {
        crackle += 0.012 + 0.07 * rng();
        snap(out, Math.round(crackle * rate), 0.05 + 0.85 * rng() ** 5, 900 + 3800 * rng(), rate, rng);
      }
    }
    return out;
  });
}

/** One spark: a click that rings for a few thousandths of a second. */
function snap(out: Float32Array, start: number, size: number, hertz: number, rate: number, rng: Rng): void {
  const [ring, dies] = [bandPass(rate, Math.min(hertz, rate * 0.4), 1.4), 0.0015 + 0.004 * rng()];
  for (let k = 0; k < dies * 9 * rate && start + k < out.length; k++) out[start + k] += size * ring(noise(rng) * Math.exp(-k / (dies * rate))) * Math.min(1, k / 4);
}

/** The first two tones of a few vowels, in Hz. */
const VOWELS = [[310, 2000], [430, 1750], [600, 1650], [720, 1150], [500, 900], [340, 800], [520, 1350]] as const;

/** One person who talks and stops, says nothing that is a word, and now and then laughs. */
function talker(out: Float32Array, pitch: number, size: number, rate: number, rng: Rng): void {
  let at = rng() * 2.5;
  let phase = 0;
  const total = out.length / rate;
  while (at < total) {
    const isLaugh = rng() < 0.12;
    const syllables = isLaugh ? 4 + Math.floor(rng() * 4) : 5 + Math.floor(rng() * 14);
    for (let n = 0; n < syllables && at < total; n++) {
      const [length, gap] = isLaugh ? [0.085, 0.075] : [0.1 + 0.13 * rng(), rng() < 0.2 ? 0.09 : 0.02];
      const [first, second] = isLaugh ? [650, 1200] : VOWELS[Math.floor(rng() * VOWELS.length)];
      const mouth = [bandPass(rate, first, 5), bandPass(rate, second, 8)];
      // A sentence falls towards its end, and a laugh does so faster.
      const own = pitch * (isLaugh ? 1.7 - 0.09 * n : 1.12 - 0.22 * (n / syllables) + 0.12 * noise(rng));
      const loud = size * (0.6 + 0.4 * rng()) * (isLaugh ? 1.3 : 1);
      const [start, count] = [Math.round(at * rate), Math.round(length * rate)];
      for (let k = 0; k < count && start + k < out.length; k++) {
        phase += own / rate;
        const voice = Math.exp(18 * (Math.cos(2 * Math.PI * phase) - 1)) - 0.09 + 0.05 * noise(rng);
        out[start + k] += loud * Math.sin((Math.PI * k) / count) ** 0.7 * (mouth[0](voice) + 0.5 * mouth[1](voice));
      }
      at += length + gap;
    }
    at += 0.7 + 2.8 * rng();
  }
}

/** A few people talking in the next room: several voices at once, dulled by the wall between, for the crew's own room is empty. */
export function voices(seconds: number, rate: number, seed: number): Float32Array {
  const rng = createRng(seed);
  return goesRound(seconds, rate, (length) => {
    const out = new Float32Array(length);
    for (const pitch of [98, 112, 121, 134, 188, 205]) talker(out, pitch * (1 + 0.05 * noise(rng)), 0.7 + 0.6 * rng(), rate, rng);
    const far = chain(lowPass(rate, 800), lowPass(rate, 1200), highPass(rate, 130));
    return out.map(far);
  });
}

/** Somebody blows a candle out. */
export function puff(rate: number, seed: number): Float32Array {
  const rng = createRng(seed);
  const [air, lips] = [bandPass(rate, 900, 0.7), bandPass(rate, 2600, 0.8)];
  const out = new Float32Array(Math.round(0.5 * rate));
  for (let k = 0; k < out.length; k++) {
    const t = k / rate;
    out[k] = (air(noise(rng)) + 0.4 * lips(noise(rng))) * Math.min(1, t / 0.04) * Math.exp(-Math.max(0, t - 0.09) / 0.07);
  }
  return endSoftly(out, rate);
}

/** Somebody clears a small throat, twice: the breath bursts out, with a little voice in it, through an open mouth. */
export function cough(rate: number, seed: number): Float32Array {
  const rng = createRng(seed);
  const [chest, mouth, air] = [bandPass(rate, 620, 1.6), bandPass(rate, 1350, 2.2), bandPass(rate, 3000, 0.8)];
  const out = new Float32Array(Math.round(0.95 * rate));
  let phase = 0;
  for (let k = 0; k < out.length; k++) {
    const t = k / rate;
    let much = 0;
    for (const [at, loud] of [[0.02, 1], [0.36, 0.7]]) if (t > at) much += loud * Math.min(1, (t - at) / 0.012) * Math.exp(-(t - at) / 0.075);
    phase += (210 - 60 * ((t * 2.9) % 1)) / rate;
    const breath = noise(rng) * (0.75 + 0.25 * Math.sin(2 * Math.PI * phase)) + 0.5 * Math.sin(2 * Math.PI * phase);
    out[k] = much * (chest(breath) + 0.8 * mouth(breath) + 0.3 * air(breath));
  }
  return endSoftly(out, rate);
}

// Prints what each instrument sounds like in numbers: how loud a middling note is, its overtones, how fast it speaks and
// dies, and how long it takes to make. An instrument, not a guard: it asserts nothing, and CI does not run it.
//   node test/music/instruments.ts
import { createServer } from 'vite';

const RATE = 44100;
const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
const load = <T>(path: string) => server.ssrLoadModule(path) as Promise<T>;
const { makeSound } = await load<typeof import('../../src/music/sound/makeSound')>('/src/music/sound/makeSound.ts');
const { overtones, loudnessOverTime, peakOf, spectrum } = await load<typeof import('../../src/music/measure')>('/src/music/measure.ts');
const { pitch } = await load<typeof import('../../src/music/pitch')>('/src/music/pitch.ts');
const { BAND } = await load<typeof import('../../src/music/band')>('/src/music/band.ts');

const NOTES: Record<string, string[]> = {
  lute: ['a3', 'd4', 'd5'], gittern: ['d4', 'a4'], psaltery: ['b4', 'e5'], 'plucked bass': ['e2', 'a2', 'd3'], vielle: ['d4', 'g4', 'd5'],
  recorder: ['d5', 'a5', 'd6'], shawm: ['g4', 'd5'], bombard: ['e3', 'b3'], 'hurdy-gurdy': ['g3'], 'buzzing bridge': ['g3'],
};
const mean = (samples: Float32Array, from: number, to: number) => {
  let sum = 0;
  for (let k = Math.floor(from * RATE); k < to * RATE; k++) sum += (samples[k] ?? 0) ** 2;
  return 10 * Math.log10(sum / ((to - from) * RATE) + 1e-12);
};
for (const { name, strokes } of BAND) {
  const cases = strokes ? Object.keys(strokes).map((stroke) => ({ stroke, notes: [], label: stroke, hertz: 0 }))
    : NOTES[name].map((label) => ({ stroke: undefined, label, hertz: pitch(label).hertz, notes: [{ at: 0, length: 1, hertz: [pitch(label).hertz] }] }));
  for (const { stroke, notes, label, hertz } of cases) {
    const began = performance.now();
    const samples = makeSound({ instrument: name, variant: 0, force: 1, stroke, notes }, RATE);
    const took = performance.now() - began;
    const padded = new Float32Array(Math.max(samples.length, RATE));
    padded.set(samples);
    const loud = Math.max(...loudnessOverTime([padded], RATE, 0.4, 0.05));
    const powers = spectrum(samples, 32768);
    let [sum, weighted, mid] = [0, 0, 0];
    powers.forEach((p, k) => { const f = (k * RATE) / 32768; sum += p; weighted += p * f; if (f > 250 && f < 5000) mid += p; });
    const line = `${name.padEnd(15)} ${label.padEnd(3)} ${loud.toFixed(1)} LUFS, peak ${peakOf([samples]).toFixed(1)}, middle of its sound ${Math.round(weighted / sum)} Hz, ${Math.round((100 * mid) / sum)}% a phone can play, ${took.toFixed(0)} ms`;
    console.log(line + (hertz ? `, falls ${(mean(samples, 0.05, 0.1) - mean(samples, 0.55, 0.6)).toFixed(0)} dB in 0.5 s\n                    overtones ${overtones(samples, RATE, hertz, 10, 0.08 * RATE).map((d) => d.toFixed(0)).join(' ')}` : ''));
  }
}
await server.close();

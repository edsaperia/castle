// Renders the themes, or each instrument alone, to WAV files, and prints what can be measured of them. An instrument,
// not a guard: it asserts nothing, and CI does not run it.
//   node test/music/render.ts <folder> [seed] [theme's id, or all] [parts, or files for a file of each]
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { wav } from './wav.ts';

const [folder = 'music-out', seedText = '1', only = 'all', parts] = process.argv.slice(2);
const seed = Number(seedText);
const RATE = 44100;
mkdirSync(folder, { recursive: true });
const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
const load = <T>(path: string) => server.ssrLoadModule(path) as Promise<T>;
const { THEMES } = await load<typeof import('../../src/music/themes')>('/src/music/themes.ts');
const { perform, soundKey } = await load<typeof import('../../src/music/perform')>('/src/music/perform.ts');
const { makeSound } = await load<typeof import('../../src/music/sound/makeSound')>('/src/music/sound/makeSound.ts');
const { mix } = await load<typeof import('../../src/music/mix')>('/src/music/mix.ts');
const { loudness, loudnessOverTime, peakOf } = await load<typeof import('../../src/music/measure')>('/src/music/measure.ts');
const { BAND } = await load<typeof import('../../src/music/band')>('/src/music/band.ts');

const performanceNow = () => globalThis.performance.now();
for (const theme of THEMES) {
  if (only !== 'all' && theme.id !== only) continue;
  const made = new Map<string, Float32Array>();
  const performance = perform(theme, seed);
  const makingFrom = performanceNow();
  const times: Record<string, number> = {};
  for (const { sound } of performance.played) {
    const [key, from] = [soundKey(sound), performanceNow()];
    if (!made.has(key)) made.set(key, makeSound(sound, RATE));
    times[sound.instrument] = (times[sound.instrument] ?? 0) + performanceNow() - from;
  }
  console.log(`${made.size} different sounds, ${([...made.values()].reduce((sum, { length }) => sum + length * 4, 0) / 1e6).toFixed(0)} MB, made in ${((performanceNow() - makingFrom) / 1000).toFixed(1)} s: ${Object.entries(times).map(([name, ms]) => `${name} ${Math.round(ms)} ms`).join(', ')}`);
  const began = Date.now();
  const whole = mix(performance, { rate: RATE, made });
  const took = (Date.now() - began) / 1000;
  writeFileSync(`${folder}/${theme.id}.wav`, wav(whole, RATE));
  console.log(`${theme.name}: ${performance.seconds.toFixed(1)} s, ${performance.played.length} sounds, made in ${took.toFixed(1)} s; ${loudness(whole, RATE).toFixed(1)} LUFS, peak ${peakOf(whole).toFixed(1)} dB`);
  let from = 0;
  for (const section of theme.sections) {
    const seconds = (section.bars * performance.seconds) / theme.sections.reduce((sum, { bars }) => sum + bars, 0);
    const cut = whole.map((samples) => samples.slice(Math.round(from * RATE), Math.round((from + seconds) * RATE)));
    console.log(`   ${section.name.padEnd(26)} ${loudness(cut, RATE).toFixed(1)} LUFS`);
    from += seconds;
  }
  if (parts) {
    for (const { name } of BAND) {
      if (!performance.played.some(({ instrument }) => instrument === name)) continue;
      const alone = mix(performance, { rate: RATE, only: [name], dry: true, made });
      if (parts === 'files') writeFileSync(`${folder}/${theme.id}-${name.replace(' ', '-')}.wav`, wav(alone, RATE));
      const loud = loudnessOverTime(alone, RATE).sort((a, b) => b - a);
      console.log(`   ${name.padEnd(16)} ${loudness(alone, RATE).toFixed(1)} LUFS, peak ${peakOf(alone).toFixed(1)} dB, loudest 0.4 s ${loud[0].toFixed(1)}`);
    }
  }
}
await server.close();

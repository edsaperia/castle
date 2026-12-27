// Renders the themes, or each instrument alone, to WAV files, and prints what can be measured of them. An instrument,
// not a guard: it asserts nothing, and CI does not run it.
//   node test/music/render.ts <folder> [seed] [theme's id, or all] [parts, or files for a file of each]
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';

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

function wav(channels: readonly Float32Array[]): Buffer {
  const [count, length] = [channels.length, channels[0].length];
  const out = Buffer.alloc(44 + length * count * 2);
  out.write('RIFF', 0); out.writeUInt32LE(out.length - 8, 4); out.write('WAVEfmt ', 8); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20);
  out.writeUInt16LE(count, 22); out.writeUInt32LE(RATE, 24); out.writeUInt32LE(RATE * count * 2, 28); out.writeUInt16LE(count * 2, 32); out.writeUInt16LE(16, 34);
  out.write('data', 36); out.writeUInt32LE(length * count * 2, 40);
  for (let k = 0; k < length; k++) channels.forEach((samples, c) => out.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[k])) * 32767), 44 + (k * count + c) * 2));
  return out;
}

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
  writeFileSync(`${folder}/${theme.id}.wav`, wav(whole));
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
      if (parts === 'files') writeFileSync(`${folder}/${theme.id}-${name.replace(' ', '-')}.wav`, wav(alone));
      const loud = loudnessOverTime(alone, RATE).sort((a, b) => b - a);
      console.log(`   ${name.padEnd(16)} ${loudness(alone, RATE).toFixed(1)} LUFS, peak ${peakOf(alone).toFixed(1)} dB, loudest 0.4 s ${loud[0].toFixed(1)}`);
    }
  }
}
await server.close();

// Makes files of a theme as the heist plays it, to listen to: the fox, the mouse and then both, on plan; and the way
// from swagger to blown and through the collapse to the chase. Prints how loud each part of each file is.
//   node test/music/heist.ts <folder> <theme's id> [seed]
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { wav } from './wav.ts';

const [folder = 'music-out', id = 'soft-paws', seed = '1'] = process.argv.slice(2);
const RATE = 44100;
mkdirSync(folder, { recursive: true });
const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
const load = <T>(path: string) => server.ssrLoadModule(path) as Promise<T>;
const { GAME_MUSIC } = await load<typeof import('../../src/music/game/tunes')>('/src/music/game/tunes.ts');
const { performGame, splice } = await load<typeof import('../../src/music/game/atLevel')>('/src/music/game/atLevel.ts');
const { TENSIONS } = await load<typeof import('../../src/music/game/tension')>('/src/music/game/tension.ts');
const { mix, LEAD_IN } = await load<typeof import('../../src/music/mix')>('/src/music/mix.ts');
const { loudness, peakOf } = await load<typeof import('../../src/music/measure')>('/src/music/measure.ts');

const performances = performGame(GAME_MUSIC.find(({ theme }) => theme.id === id)!, Number(seed));
const collapse = performances.length - 1;
const all = (which: number, without?: 'lute' | 'recorder') => Array.from({ length: performances[which].bars }, (_, bar) => ({ which, bar, without }));
const files: Record<string, [string, ReturnType<typeof all>][]> = {
  characters: [['the fox', all(1, 'recorder')], ['the mouse', all(1, 'lute')], ['both', all(1)]],
  levels: [...[0, 1, 2, 3].map((which) => [TENSIONS[which].name, all(which)] as [string, ReturnType<typeof all>]), ['It all falls down', all(collapse)], ['Blown', all(4)]],
};
const made = new Map<string, Float32Array>();
for (const [name, parts] of Object.entries(files)) {
  const whole = splice(performances, parts.flatMap(([, bars]) => bars));
  const mixed = mix(whole, { rate: RATE, made });
  writeFileSync(`${folder}/${id}-${name}.wav`, wav(mixed, RATE));
  console.log(`${id}, ${name}: ${whole.seconds.toFixed(1)} s, ${loudness(mixed, RATE).toFixed(1)} LUFS, peak ${peakOf(mixed).toFixed(1)} dB`);
  let from = LEAD_IN;
  for (const [part, bars] of parts) {
    const seconds = splice(performances, bars).seconds;
    console.log(`   ${from.toFixed(0).padStart(3)} s  ${part.padEnd(18)} ${loudness(mixed.map((samples) => samples.slice(from * RATE, (from + seconds) * RATE)), RATE).toFixed(1)} LUFS`);
    from += seconds;
  }
}
await server.close();

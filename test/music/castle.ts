// Makes files of the castle's own music, to listen to: a whole heist as the fox, the crew's four tunes one after another
// and then together, and the short cues over the tiptoe. Prints when each part begins and how loud it is.
//   node test/music/castle.ts <folder> [seed]
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import type { Performance, Played } from '../../src/music/perform';
import { wav } from './wav.ts';

const [folder = 'music-out', seedText = '1'] = process.argv.slice(2);
const [RATE, seed] = [44100, Number(seedText)];
mkdirSync(folder, { recursive: true });
const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
const load = <T>(path: string) => server.ssrLoadModule(path) as Promise<T>;
const { CASTLE_MUSIC } = await load<typeof import('../../src/music/heistMusic')>('/src/music/heistMusic.ts');
const { performHeist, SCENES } = await load<typeof import('../../src/music/game/scenes')>('/src/music/game/scenes.ts');
const { cuesFor, CUES } = await load<typeof import('../../src/music/game/cues')>('/src/music/game/cues.ts');
const { splice } = await load<typeof import('../../src/music/game/atLevel')>('/src/music/game/atLevel.ts');
const { secondsAt } = await load<typeof import('../../src/music/perform')>('/src/music/perform.ts');
const { CREW } = await load<typeof import('../../src/music/game/tunes')>('/src/music/game/tunes.ts');
const { mix, LEAD_IN } = await load<typeof import('../../src/music/mix')>('/src/music/mix.ts');
const { loudness, peakOf } = await load<typeof import('../../src/music/measure')>('/src/music/measure.ts');

const crew = Object.keys(CREW) as (keyof typeof CREW)[];
const of = Object.fromEntries(crew.map((who) => [who, performHeist(CASTLE_MUSIC, seed, who)]));
const cues = cuesFor(CASTLE_MUSIC, seed);
const made = new Map<string, Float32Array>();
type Part = readonly [string, Performance, number];

/** `extra` adds cues, given when each part begins. */
function save(name: string, parts: readonly Part[], extra: (begins: number[]) => Played[] = () => []) {
  const performances = parts.map(([, performance]) => performance);
  const joined = splice(performances, parts.flatMap(([, , bars], which) => Array.from({ length: bars }, (_, bar) => ({ which, bar: bar % performances[which].bars }))));
  let from = 0;
  const begins = parts.map(([, performance, bars]) => { const at = from; from += (bars * performance.seconds) / performance.bars; return at; });
  const mixed = mix({ ...joined, played: [...joined.played, ...extra(begins)] }, { rate: RATE, made });
  writeFileSync(`${folder}/${name}.wav`, wav(mixed, RATE));
  console.log(`${name}: ${joined.seconds.toFixed(1)} s, ${loudness(mixed, RATE).toFixed(1)} LUFS, peak ${peakOf(mixed).toFixed(1)} dB`);
  parts.forEach(([words], i) => console.log(`   ${begins[i].toFixed(0).padStart(3)} s  ${words.padEnd(18)} ${loudness(mixed.map((samples) => samples.slice((LEAD_IN + begins[i]) * RATE, (LEAD_IN + (begins[i + 1] ?? from)) * RATE)), RATE).toFixed(1)} LUFS`));
}
const cue = (name: keyof typeof CUES, over: Performance, begins: number, step: number): Played[] =>
  cues.at(name, step).played.map((one) => ({ ...one, at: one.at + begins + secondsAt(over.theme, step) }));

const fox = of.fox;
save('castle-heist', [['The road', fox[SCENES.road], 8], ['On plan', fox[1], 8], ['Swagger', fox[0], 8], ['Slipping', fox[2], 8], ['Nearly blown', fox[3], 8], ['On plan again', fox[1], 8], ['The crown room', fox[SCENES.crown], 8], ['Done', fox[SCENES.finale], 8]],
  (begins) => [...cue('beat done', fox[1], begins[1], 60), ...cue('taken', fox[0], begins[2], 28), ...cue('taken', fox[1], begins[5], 60)]);
save('castle-crew', [...crew.map((who): Part => [CREW[who].name, of[who][1], 8]), ['All four', fox[SCENES.finale], 8]]);
const names = Object.keys(CUES) as (keyof typeof CUES)[];
save('castle-cues', names.map((name): Part => [CUES[name], fox[1], 2]), (begins) => names.flatMap((name, i) => cue(name, fox[1], begins[i], 7)));
await server.close();

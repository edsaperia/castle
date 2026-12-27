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

// The opening: two rounds in the tavern, the candle, the flight, and the road.
const { cornerBand, flight, FLIGHT_SECONDS } = await load<typeof import('../../src/music/game/opening')>('/src/music/game/opening.ts');
const { road } = await load<typeof import('../../src/music/game/scenes')>('/src/music/game/scenes.ts');
const { perform } = await load<typeof import('../../src/music/perform')>('/src/music/perform.ts');
const { fire, voices, puff } = await load<typeof import('../../src/sounds/air')>('/src/sounds/air.ts');
const { AIR_LEVELS } = await load<typeof import('../../src/sounds/tavernAir')>('/src/sounds/tavernAir.ts');
const { AIR_SECONDS } = await load<typeof import('../../src/sounds/airSizes')>('/src/sounds/airSizes.ts');
const corner = splice(cornerBand(CASTLE_MUSIC).slice(0, 2).map((theme) => perform(theme, seed)), [0, 1].flatMap((which) => Array.from({ length: 8 }, (_, bar) => ({ which, bar }))));
const dark = 1.6;
const begins = 2 + corner.seconds - 1.2;
const length = Math.ceil((begins + dark + FLIGHT_SECONDS + 14) * RATE);
const opening = [new Float32Array(length), new Float32Array(length)];
const lay = (channels: readonly Float32Array[], at: number, until = Infinity) => channels.forEach((samples, ear) => {
  const start = Math.round((at - LEAD_IN) * RATE);
  // Stopped dead, as the player stops: a tenth of a second to nothing.
  for (let k = 0; k < samples.length && start + k < length; k++) if (start + k >= 0) opening[ear][start + k] += samples[k] * Math.exp(-Math.max(0, (start + k) / RATE - until) / 0.03);
});
const aired = (name: keyof typeof AIR_LEVELS, samples: Float32Array, from: number, until: number) => {
  const { level, side } = AIR_LEVELS[name];
  const angle = ((side + 1) * Math.PI) / 4;
  for (let k = Math.round(from * RATE); k < Math.min(length, until * RATE); k++) {
    const own = samples[(k - Math.round(from * RATE)) % samples.length] ?? 0;
    const value = own * 10 ** (level / 20) * Math.min(1, (k / RATE - from) / 2, (until - k / RATE) / 1.5);
    opening[0][k] += value * Math.cos(angle);
    opening[1][k] += value * Math.sin(angle);
  }
};
aired('fire', fire(AIR_SECONDS.fire, RATE, 1), 0, begins + dark + 1);
aired('voices', voices(AIR_SECONDS.voices, RATE, 2), 0, begins + dark + 1);
lay(mix(corner, { rate: RATE, made, place: 'corner' }), 2, begins);
const blown = puff(RATE, 3);
for (let k = 0; k < blown.length; k++) for (const ear of [0, 1]) opening[ear][Math.round(begins * RATE) + k] += blown[k] * 10 ** (AIR_LEVELS.puff.level / 20) * Math.SQRT1_2;
const flown = perform(flight(CASTLE_MUSIC, FLIGHT_SECONDS), seed);
lay(mix(flown, { rate: RATE, made }), begins + dark);
lay(mix(splice([perform(road(CASTLE_MUSIC, 'fox'), seed)], [0, 1, 2, 3].map((bar) => ({ which: 0, bar }))), { rate: RATE, made }), begins + dark + flown.seconds);
writeFileSync(`${folder}/castle-opening.wav`, wav(opening, RATE));
const cut = (from: number, to: number) => loudness(opening.map((samples) => samples.slice(from * RATE, to * RATE)), RATE).toFixed(1);
console.log(`castle-opening: ${(length / RATE).toFixed(1)} s, peak ${peakOf(opening).toFixed(1)} dB; the fire and voices ${cut(0.5, 1.9)}, with the band ${cut(2, begins)}, the candle out at ${begins.toFixed(1)} s, dark ${cut(begins + 0.5, begins + dark)}, the flight from ${(begins + dark).toFixed(1)} s ${cut(begins + dark, begins + dark + 10)}, the hit at ${(begins + dark + FLIGHT_SECONDS).toFixed(1)} s, LUFS`);
await server.close();

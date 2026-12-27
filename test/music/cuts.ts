// Makes files of a heist's cuts between the crew, to listen to: each beat's last two bars, what is heard as it is done, the
// cut, and the next one's tune. One file with every sound there could be, and one as the game plays it (`cueAfter`).
// Prints what is heard at each cut, and how often one player has to begin two notes at once, or nearly.
//   node test/music/cuts.ts <folder> [seed of the heist]
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import type { Performance, Played } from '../../src/music/perform';
import { wav } from './wav.ts';

const [folder = 'music-out', seedText = '3'] = process.argv.slice(2);
const [RATE, seed] = [44100, Number(seedText)];
mkdirSync(folder, { recursive: true });
const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
const load = <T>(path: string) => server.ssrLoadModule(path) as Promise<T>;
const { CASTLE_MUSIC, cueAfter } = await load<typeof import('../../src/music/heistMusic')>('/src/music/heistMusic.ts');
const { performHeist } = await load<typeof import('../../src/music/game/scenes')>('/src/music/game/scenes.ts');
const { cuesFor } = await load<typeof import('../../src/music/game/cues')>('/src/music/game/cues.ts');
const { splice } = await load<typeof import('../../src/music/game/atLevel')>('/src/music/game/atLevel.ts');
const { secondsAt } = await load<typeof import('../../src/music/perform')>('/src/music/perform.ts');
const { stepsPerBar } = await load<typeof import('../../src/music/theme')>('/src/music/theme.ts');
const { mix } = await load<typeof import('../../src/music/mix')>('/src/music/mix.ts');
const { writeAsk } = await load<typeof import('../../src/heist/writeAsk')>('/src/heist/writeAsk.ts');
const { chooseCut, CUT_SECONDS } = await load<typeof import('../../src/heist/cuts')>('/src/heist/cuts.ts');

const beats = writeAsk(seed).stops.filter(({ wayIn }) => !wayIn).map(({ who, thing }) => ({ who, item: thing && { kind: thing } }));
const cues = cuesFor(CASTLE_MUSIC, 1);
const crew = [...new Set(beats.map(({ who }) => who))];
const performances: Performance[] = crew.map((who) => performHeist(CASTLE_MUSIC, 1, who)[1]);
const { theme, bars: round, seconds } = performances[0];
const perBar = stepsPerBar(theme);
const BARS = 2;
const song = splice(performances, beats.flatMap(({ who }, i) => Array.from({ length: BARS }, (_, k) => ({ which: crew.indexOf(who), bar: (i * BARS + k) % round }))));
const timeOf = (step: number) => Math.floor(step / (round * perBar)) * seconds + secondsAt(theme, step % (round * perBar));
const nextStep = (at: number) => { let step = 0; while (timeOf(step) < at + 0.03) step++; return step; };

for (const isAll of [true, false]) {
  const extra: (Played & { cue: string })[] = [];
  const met = new Set(['fox']);
  for (let i = 1; i < beats.length; i++) {
    // Done somewhere in its last bar, and the tune goes over at the next.
    const at = timeOf((i * BARS - 1) * perBar) + 0.35 + 0.17 * (i % 4);
    const own: string[] = [];
    const cue = (name: Parameters<typeof cues.at>[0], when: number) => {
      const step = nextStep(when);
      own.push(`${name} at ${timeOf(step).toFixed(2)}`);
      extra.push(...cues.at(name, step).played.map((one) => ({ ...one, at: one.at + timeOf(step), cue: name })));
    };
    const done = cueAfter({ beats } as never, i) ?? (isAll ? 'beat done' : undefined);
    if (done) cue(done, at);
    const { who } = beats[i];
    if (who !== beats[i - 1].who) {
      const kind = chooseCut({ to: who, isFirstMeeting: !met.has(who), behind: 0, isSudden: beats[i - 1].item !== undefined });
      met.add(who);
      cue(kind === 'straight' ? 'straight cut' : kind, at + (kind === 'straight' ? 0.35 * CUT_SECONDS.straight : 0.02));
    }
    console.log(`   ${beats[i - 1].who} to ${who}: ${own.join(', ')}; the ${who}’s tune at ${timeOf(i * BARS * perBar).toFixed(2)}`);
  }
  const twice = extra.filter((one, i) => extra.some((other, k) => k > i && other.cue !== one.cue && other.instrument === one.instrument && Math.abs(other.at - one.at) < 0.12)).length;
  const name = isAll ? 'cuts-every-sound' : 'cuts';
  writeFileSync(`${folder}/${name}.wav`, wav(mix({ ...song, played: [...song.played, ...extra] }, { rate: RATE }), RATE));
  console.log(`${name}: ${song.seconds.toFixed(1)} s; ${extra.length} notes of the cues, ${twice} of them begun by one player with another cue’s\n`);
}
await server.close();

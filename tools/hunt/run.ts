// The fault hunter (docs/HUNTER.md):
//   npm run hunt -- [castles] [first seed] [processes]
// Makes that many castles (200, from seed 1, on as many processes as the machine has cores), hunts through each with
// every check, and writes hunt-report/report.md, the faults ranked by how often and how badly they show;
// hunt-report/findings.json, everything found; and hunt-report/shots.json, the worst finds of each kind, for
// `node tools/hunt/pictures.ts hunt-report/shots.json hunt-report/pictures`.
// HUNT_CHECKS=look,vaults runs only those checks (their names are in `tools/hunt/hunt.ts`), and HUNT_FOLDER=… writes elsewhere.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { KINDS, type Finding, type Hunted, type Kind } from './finding.ts';

const [count, first, processes] = [Number(process.argv[2] ?? 200), Number(process.argv[3] ?? 1), Number(process.argv[4] ?? availableParallelism())];
const folder = process.env.HUNT_FOLDER ?? 'hunt-report';
mkdirSync(folder, { recursive: true });
const started = Date.now();

const runs = Array.from({ length: processes }, (_, i) => new Promise<number>((done) => {
  const child = spawn('npx', ['vitest', 'run', '--config', 'tools/hunt/vitest.config.ts', '--reporter', 'dot'], {
    stdio: ['ignore', 'ignore', 'inherit'],
    env: { ...process.env, HUNT_COUNT: String(count), HUNT_FIRST: String(first), HUNT_SHARD: `${i + 1}/${processes}`, HUNT_OUT: join(folder, `shard-${i + 1}.jsonl`) },
  });
  child.on('exit', (code) => done(code ?? 1));
}));
const codes = await Promise.all(runs);
if (codes.some((code) => code !== 0)) console.error(`A hunting process failed (exit codes ${codes.join(', ')}): its castles are missing from the report.`);

const hunted: Hunted[] = Array.from({ length: processes }, (_, i) => readFileSync(join(folder, `shard-${i + 1}.jsonl`), 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line) as Hunted)).flat();
if (hunted.length === 0) throw new Error('No castle was hunted through.');

/** The address of a castle on the page, for a link: its whole recipe and its plan's seed. */
const NAMES: Record<string, string> = {
  floors: 'floors', pathsToTopRoom: 'paths', otherDestinationRooms: 'rooms', greatArches: 'arches', greatTowers: 'towers', towerRise: 'rise',
  stairwells: 'wells', descents: 'descents', scales: 'scales', magic: 'magic', symmetry: 'symmetry', symmetryDegree: 'degree', curtainWall: 'wall',
  roomSizes: 'sizes', siteKind: 'site', entrance: 'entrance',
};
const addressOf = ({ recipe, planSeed }: Hunted) => `?seed=${planSeed}&${Object.entries(recipe).filter(([key]) => NAMES[key]).map(([key, value]) => `${NAMES[key]}=${value}`).join('&')}`;

interface Tally { kind: Kind; castles: number; faults: number; size: number; worst: { castle: Hunted; finding: Finding }[] }
const tallies = (Object.keys(KINDS) as Kind[]).map((kind): Tally => {
  const own = hunted.flatMap((castle) => castle.findings.filter((finding) => finding.kind === kind).map((finding) => ({ castle, finding })));
  // The worst first, but one from each castle before a second from any.
  const sorted = own.sort((a, b) => b.finding.size - a.finding.size);
  const worst = [...sorted.filter(({ castle }, i) => sorted.findIndex((other) => other.castle === castle) === i), ...sorted].filter((one, i, all) => all.indexOf(one) === i);
  return { kind, castles: new Set(own.map(({ castle }) => castle)).size, faults: own.length, size: own.reduce((sum, { finding }) => sum + finding.size, 0), worst };
});
/** How often, as the share of castles with it, times how badly it shows. */
const score = ({ kind, castles }: Tally) => (KINDS[kind].visibility * castles) / hunted.length;
const ranked = tallies.filter(({ faults }) => faults > 0).sort((a, b) => score(b) - score(a));

const errors = hunted.flatMap((castle) => Object.entries(castle.errors).map(([check, error]) => ({ castle, check, error })));
const seconds = hunted.map(({ seconds }) => seconds).sort((a, b) => a - b);
const lines = [
  `# Fault hunt: ${hunted.length} castles`,
  '',
  `Seeds from ${first}, every other one the demo's recipe and the rest a spread (\`tools/hunt/castles.ts\`). ${Math.round((Date.now() - started) / 1000)} s on ${processes} processes; a castle took ${seconds[Math.floor(seconds.length / 2)].toFixed(0)} s in the middle, ${seconds[seconds.length - 1].toFixed(0)} s at most.`,
  '',
  '| Fault | Castles with it | Faults | How it shows | Score |',
  '|---|---|---|---|---|',
  ...ranked.map((tally) => `| ${tally.kind} | ${tally.castles} (${Math.round((100 * tally.castles) / hunted.length)}%) | ${tally.faults} | ${'●'.repeat(KINDS[tally.kind].visibility)} | ${score(tally).toFixed(2)} |`),
  '',
  ...(errors.length ? ['## Checks that failed to run', '', ...errors.slice(0, 20).map(({ castle, check, error }) => `- ${castle.name}, seed ${castle.planSeed}, ${check}: ${error.split('\n')[0]}`), ''] : []),
  ...ranked.flatMap((tally) => [
    `## ${tally.kind}`,
    '',
    `${KINDS[tally.kind].what[0].toUpperCase()}${KINDS[tally.kind].what.slice(1)}.`,
    '',
    ...tally.worst.slice(0, 8).map(({ castle, finding: { at, detail, size } }) => `- ${castle.name}, seed ${castle.planSeed} ([address](https://edsaperia.github.io/castle/${addressOf(castle)})), at ${at.map((v) => v.toFixed(2)).join(', ')}, size ${size.toFixed(3)}: ${detail}`),
    '',
  ]),
];
writeFileSync(join(folder, 'report.md'), lines.join('\n'));
writeFileSync(join(folder, 'findings.json'), JSON.stringify(hunted));

/** A place to see a find from, where it has none of its own: back from it, and up a little. */
const eyeFor = ({ at, eye }: Finding) => eye ?? [at[0] + 1.6, at[1] + 1.6, Math.max(at[2], 0) + 0.8];
const shots = ranked.flatMap((tally) => tally.worst.slice(0, 3).map(({ castle, finding }, i) => ({
  name: `${tally.kind.replaceAll(' ', '-')}-${i + 1}-seed${castle.planSeed}`, recipe: castle.recipe, seed: castle.planSeed, eye: eyeFor(finding), at: finding.at,
})));
writeFileSync(join(folder, 'shots.json'), JSON.stringify(shots, null, 1));
console.log(lines.slice(0, 7 + ranked.length).join('\n'));
console.log(`\nThe whole report: ${join(folder, 'report.md')}`);

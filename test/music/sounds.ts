// Makes a file of the sounds of the world, one after another, each as loud as it is close by, and prints when each begins;
// and one of a climb on a bare wall and one of a shot in a bare hall, as scripts play them, with what happens when:
//   node test/music/sounds.ts <folder>
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { wav } from './wav.ts';

const [folder = 'music-out'] = process.argv.slice(2);
mkdirSync(folder, { recursive: true });
const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
const load = <T>(path: string) => server.ssrLoadModule(path) as Promise<T>;
const { effect, EFFECT_RATE: RATE, loop, LOOPS, rateOf, SURFACES, VERSIONS } = await load<typeof import('../../src/sounds/effects')>('/src/sounds/effects.ts');
const { levelled } = await load<typeof import('../../src/sounds/levelled')>('/src/sounds/levelled.ts');
const { EFFECT_LEVELS, LOOP_LEVELS } = await load<typeof import('../../src/sounds/worldSizes')>('/src/sounds/worldSizes.ts');
const { PACES, TREADS } = await load<typeof import('../../src/sounds/ears')>('/src/sounds/ears.ts');
type Name = keyof typeof VERSIONS;

let out = new Float32Array(300 * RATE);
let at = 0.3;
const say = (words: string) => console.log(`${`${Math.floor(at / 60)}:${String(Math.floor(at % 60)).padStart(2, '0')}`}  ${words}`);
/** Adds samples made at some rate, played so much faster. */
function add(samples: Float32Array, from: number, loud = 1, faster = 1) {
  const start = Math.round(from * RATE);
  for (let k = 0; k * faster < samples.length - 1 && start + k < out.length; k++) {
    const [i, share] = [Math.floor(k * faster), (k * faster) % 1];
    out[start + k] += loud * (samples[i] * (1 - share) + samples[i + 1] * share);
  }
}
/** At the file's own rate, whatever it is made at. */
const sound = (name: Name, version: number) => {
  const [own, share] = [levelled(effect(name, version % VERSIONS[name]), EFFECT_LEVELS[name], 'peak'), rateOf(name) / RATE];
  return Float32Array.from({ length: Math.floor((own.length - 1) / share) }, (_, k) => { const at = k * share; const i = Math.floor(at); return own[i] + (own[i + 1] - own[i]) * (at - i); });
};
const steps = (surface: (typeof SURFACES)[number], who: string, pace: keyof typeof PACES, count: number, apart: number) => {
  const { loud, pitch, claws } = TREADS[who];
  for (let k = 0; k < count; k++, at += apart) {
    add(sound(`step on ${surface}`, k), at, loud * PACES[pace], pitch);
    if (['stone', 'tile', 'wood'].includes(surface)) add(sound('claws', k), at, claws * PACES[pace], pitch);
  }
  at += 0.5;
};
for (const surface of SURFACES) {
  say(`the fox on ${surface}, walking and then running`);
  steps(surface, 'fox', 'walking', 5, 0.42);
  steps(surface, 'fox', 'running', 6, 0.27);
}
say('the fox on stone, creeping');
steps('stone', 'fox', 'creeping', 5, 0.55);
for (const who of ['mouse', 'bat', 'dachshund']) {
  say(`the ${who} on tile`);
  steps('tile', who, 'walking', 7, 0.4);
}
for (const name of (Object.keys(VERSIONS) as Name[]).filter((own) => !own.startsWith('step on') && own !== 'claws')) {
  say(name);
  for (let version = 0; version < Math.min(2, VERSIONS[name]); version++) {
    const own = sound(name, version);
    add(own, at);
    at += own.length / RATE + 0.3;
  }
}
for (const name of Object.keys(LOOPS) as (keyof typeof LOOPS)[]) {
  say(`${name}, close by`);
  add(levelled(loop(name), LOOP_LEVELS[name], 'average').slice(0, 6 * LOOPS[name].rate), at, 1, LOOPS[name].rate / RATE);
  at += 6.5;
}
const all = out.slice(0, Math.ceil(at * RATE));
writeFileSync(`${folder}/sounds.wav`, wav([all, all], RATE));

// The climb, with the guard and the stones as far off as they are.
const { startClimb } = await load<typeof import('../../src/minigames/climb/climb')>('/src/minigames/climb/climb.ts');
const { layHolds } = await load<typeof import('../../src/minigames/climb/holds')>('/src/minigames/climb/holds.ts');
const { createClimbEars } = await load<typeof import('../../src/minigames/climb/sounds')>('/src/minigames/climb/sounds.ts');
const { flatWall } = await load<typeof import('../helpers/flatWall')>('/test/helpers/flatWall.ts');
const { playerNamed, TICK } = await load<typeof import('../helpers/climbers')>('/test/helpers/climbers.ts');
out = new Float32Array(180 * RATE);
const run = startClimb(layHolds(flatWall(), 4, 3)!);
const player = playerNamed('practised', run.climb, 3);
let stride = 0;
const ears = createClimbEars(run, () => stride);
let told = 0;
while (!run.result && run.time < 170) {
  run.tick(TICK, player(run));
  if (run.guard && !run.guard.isLooking) stride += TICK * 1.5;
  for (const { kind, number, at: when } of run.happenings) if (number > told) console.log(`   climb ${when.toFixed(1).padStart(5)} s  ${kind}`);
  told = run.happenings.at(-1)?.number ?? told;
  for (const { name, loud, pitch, after = 0, on } of ears('fox')) {
    const far = on ? Math.hypot(on.u - run.spot.u, on.v - run.spot.v) : 0;
    const near = on?.who === 'guard' ? 4.5 : 3.5;
    add(sound(name, Math.floor(run.time * 7)), 0.3 + run.time + after, loud * Math.min(1, near / Math.max(far, 0.01)), pitch);
  }
}
const climbed = out.slice(0, Math.ceil((run.time + 2) * RATE));
writeFileSync(`${folder}/climb.wav`, wav([climbed, climbed], RATE));

// The shot, with the marks as far off as they are.
const { startShot } = await load<typeof import('../../src/minigames/shot/shot')>('/src/minigames/shot/shot.ts');
const { createShotEars } = await load<typeof import('../../src/minigames/shot/sounds')>('/src/minigames/shot/sounds.ts');
const { bareHall, hallRange, shooter } = await load<typeof import('../helpers/shooters')>('/test/helpers/shooters.ts');
out = new Float32Array(120 * RATE);
const range = hallRange(4, 2);
const shot = startShot(range, bareHall());
const aims = shooter('practised', range, 2);
const listens = createShotEars(shot, () => 0);
told = 0;
while (!shot.result && shot.time < 100) {
  shot.tick(TICK, aims(shot));
  for (const { kind, number, at: when } of shot.happenings) if (number > told) console.log(`   shot ${when.toFixed(1).padStart(5)} s  ${kind}`);
  told = shot.happenings.at(-1)?.number ?? told;
  for (const { name, loud, pitch, after = 0, at: from, near = 1.5 } of listens('fox')) {
    const far = from ? Math.hypot(from.x - range.feet.x, from.y - range.feet.y - 0.8, from.z - range.feet.z) : 0;
    add(sound(name, Math.floor(shot.time * 7)), 0.3 + shot.time + after, loud * Math.min(1, near / Math.max(far, 0.01)), pitch);
  }
}
const shots = out.slice(0, Math.ceil((shot.time + 4) * RATE));
writeFileSync(`${folder}/shot.wav`, wav([shots, shots], RATE));
await server.close();

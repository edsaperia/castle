// Makes a file of the sounds of the world, one after another, each as loud as it is close by, and prints when each begins:
//   node test/music/sounds.ts <folder>
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { wav } from './wav.ts';

const [folder = 'music-out'] = process.argv.slice(2);
mkdirSync(folder, { recursive: true });
const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
const load = <T>(path: string) => server.ssrLoadModule(path) as Promise<T>;
const { effect, EFFECT_RATE: RATE, loop, LOOPS, SURFACES, VERSIONS } = await load<typeof import('../../src/sounds/effects')>('/src/sounds/effects.ts');
const { levelled } = await load<typeof import('../../src/sounds/levelled')>('/src/sounds/levelled.ts');
const { EFFECT_LEVELS, LOOP_LEVELS } = await load<typeof import('../../src/sounds/worldSizes')>('/src/sounds/worldSizes.ts');
const { PACES, TREADS } = await load<typeof import('../../src/sounds/ears')>('/src/sounds/ears.ts');
type Name = keyof typeof VERSIONS;

const out = new Float32Array(240 * RATE);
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
const sound = (name: Name, version: number) => levelled(effect(name, version % VERSIONS[name]), EFFECT_LEVELS[name], 'peak');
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
for (const name of ['fire', 'torch', 'wind'] as const) {
  say(`${name}, close by`);
  add(levelled(loop(name), LOOP_LEVELS[name], 'average').slice(0, 6 * LOOPS[name].rate), at, 1, LOOPS[name].rate / RATE);
  at += 6.5;
}
const all = out.slice(0, Math.ceil(at * RATE));
writeFileSync(`${folder}/sounds.wav`, wav([all, all], RATE));
await server.close();

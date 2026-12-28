import { defineConfig, mergeConfig } from 'vitest/config';
import own from '../../vite.config';
import { otherCastles } from './otherCastles';

const which = Number(process.env.OTHER ?? 1);
console.log(`With the castles of other dice, number ${which}.`);
// Nothing kept from run to run: vitest keeps each file as it was loaded, and would give the first dice it saw for every number after.
export default mergeConfig(own, defineConfig({ plugins: [otherCastles(which)], test: { fsModuleCache: false, testNamePattern: /^(?!.*\[(timed|to be recorded)\])/ } }));

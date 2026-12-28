import { defineConfig, mergeConfig } from 'vitest/config';
import own from '../../vite.config';
import { otherCastles } from './otherCastles';

const which = Number(process.env.OTHER ?? 1);
console.log(`With the castles of other dice, number ${which}.`);
export default mergeConfig(own, defineConfig({ plugins: [otherCastles(which)], test: { testNamePattern: /^(?!.*\[(timed|to be recorded)\])/ } }));

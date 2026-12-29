// The first half of the seeds of the browser checks of minigames being tried: see helpers/triedSeeds.ts.
import { checkTriedSeeds, TRIED } from './helpers/triedSeeds';

checkTriedSeeds(TRIED.slice(0, Math.ceil(TRIED.length / 2)));

// Bearbridge, Owlscar and Foxhall: see helpers/plannedHeists.ts.
import { CAMPAIGN_SEEDS, checkPlannedHeists } from './helpers/plannedHeists';

checkPlannedHeists(['bearbridge', 'owlscar', 'foxhall'].flatMap((id) => CAMPAIGN_SEEDS.map((seed) => [id, seed] as const)));

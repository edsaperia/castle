// Mousehold, Belfry Crag, Houndsmoor and Goosemere: see helpers/plannedHeists.ts. Goosemere 12 too, whose window was
// opened by Dog from where she began, at a round's first scene (#498).
import { CAMPAIGN_SEEDS, checkPlannedHeists } from './helpers/plannedHeists';

checkPlannedHeists([...['mousehold', 'belfry-crag', 'houndsmoor', 'goosemere'].flatMap((id) => CAMPAIGN_SEEDS.map((seed) => [id, seed] as const)), ['goosemere', 12]]);

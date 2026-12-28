// Every feature of the castle, in the order they are made: each can read what those before it have made. To add one, write
// its file in `features/` and give it a line here (docs/CASTLE.md, "Adding a feature").
import type { RoomLamp } from './daylight';
import type { CastleFeature, Made, MadeOnLand } from './feature';
import type { Furnishings } from './furnish';
import { approach } from './features/approach';
import { bridgePiers } from './features/bridgePiers';
import { buttresses } from './features/buttresses';
import { candlelit } from './features/candlelit';
import { chapel } from './features/chapel';
import { chimneys } from './features/chimneys';
import { clatter } from './features/clatter';
import { shutGive } from './features/shutGive';
import { cloths } from './features/cloths';
import { bells } from './features/bells';
import { corbelledTowers } from './features/corbelledTowers';
import { crown } from './features/crown';
import { crypts } from './features/crypts';
import { dentils } from './features/dentils';
import { doors } from './features/doors';
import { dozers } from './features/dozers';
import { dungeon } from './features/dungeon';
import { floorLevers } from './features/floorLevers';
import { greatDoors } from './features/greatDoors';
import { linkDoors } from './features/linkDoors';
import { gaoler } from './features/gaoler';
import { entrances } from './features/entrances';
import { furnishings } from './features/furnishings';
import { garden } from './features/garden';
import { globes } from './features/globes';
import { geese } from './features/geese';
import { greatArches } from './features/greatArches';
import { guards } from './features/guards';
import { heist } from './features/heist';
import { houseStatues } from './features/houseStatues';
import { lamps } from './features/lamps';
import { ledges } from './features/ledges';
import { lightWells } from './features/lightWells';
import { machines } from './features/machines';
import { wheelGuard } from './features/wheelGuard';
import { minigames } from './features/minigames';
import { mouldings } from './features/mouldings';
import { mouseholes } from './features/mouseholes';
import { openWindow } from './features/openWindow';
import { overChannel } from './features/overChannel';
import { packingChest } from './features/packingChest';
import { planting } from './features/planting';
import { prototypes } from './features/prototypes';
import { railings } from './features/railings';
import { ropes } from './features/ropes';
import { doorLantern } from './features/doorLantern';
import { sleepers } from './features/sleepers';
import { secretPassage } from './features/secretPassage';
import { stairs } from './features/stairs';
import { strongroom } from './features/strongroom';
import { walkways } from './features/walkways';
import { wallParts } from './features/wallParts';
import { wideHalls } from './features/wideHalls';

/** A feature whatever its name. What it has made is only ever given back to it. */
// The names differ from one to the next, and each part takes only what its own feature made.
export type AnyFeature = CastleFeature<any>;

export const FEATURES: readonly AnyFeature[] = [
  prototypes,
  stairs,
  bridgePiers,
  greatArches,
  bells,
  corbelledTowers,
  overChannel,
  packingChest,
  wideHalls,
  walkways,
  ledges,
  entrances,
  dentils,
  approach,
  planting,
  crown,
  lamps,
  doors,
  railings,
  lightWells,
  secretPassage,
  buttresses,
  chapel,
  crypts,
  furnishings,
  sleepers,
  dozers,
  doorLantern,
  candlelit,
  dungeon,
  linkDoors,
  strongroom,
  greatDoors,
  gaoler,
  geese,
  garden,
  houseStatues,
  cloths,
  mouldings,
  mouseholes,
  floorLevers,
  openWindow,
  ropes,
  machines,
  chimneys,
  wheelGuard,
  wallParts,
  guards,
  heist,
  clatter,
  shutGive,
  globes,
  minigames,
];

/** What one feature has made. */
export const madeBy = (made: Made | MadeOnLand, { name }: AnyFeature) => (made as unknown as Record<string, unknown>)[name];

/** The props of every feature that has some, with its name. */
export const propsOf = (made: Made): { name: string; props: Furnishings }[] =>
  FEATURES.flatMap((one) => (one.props ? [{ name: one.name, props: one.props(madeBy(made, one)) }] : []));

/** All the lights that features bring. */
export const lightsOf = (made: Made): RoomLamp[] => FEATURES.flatMap((one) => one.lights?.(madeBy(made, one)) ?? []);

/** What the player meets of the features, besides their stone and their props. */
export const solidsOf = (made: Made) => FEATURES.flatMap((one) => one.solids?.(madeBy(made, one)) ?? []);

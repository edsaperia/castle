// The browser checks that a landing needs: each script of test/browser/ with its arguments, a line for each. `minutes` is
// how long it takes on GitHub, by which they are shared out over its machines; the run's summary says how long each took.
export interface Check {
  /** As it is run: the script's name, and its arguments. */
  readonly run: string;
  readonly minutes: number;
  /** It listens to the time, so nothing else runs beside it. */
  readonly isAlone?: true;
}

export const CHECKS: readonly Check[] = [
  { run: 'blownOnTheTray', minutes: 4 },
  { run: 'campaign - mousehold', minutes: 2 },
  { run: 'campaign - belfry-crag:14', minutes: 8 },
  { run: 'capture', minutes: 2 },
  { run: 'clatter -', minutes: 1 },
  { run: 'dogsWork -', minutes: 4 },
  { run: 'gaoler', minutes: 2 },
  { run: 'gateShut -', minutes: 2 },
  { run: 'greatDoors 9 -', minutes: 1 },
  { run: 'guards -', minutes: 1 },
  { run: 'heist -', minutes: 6 },
  { run: 'heistDark -', minutes: 3 },
  { run: 'heistGames', minutes: 5 },
  { run: 'heistMusic -', minutes: 5, isAlone: true },
  { run: 'heistSite', minutes: 6 },
  { run: 'heistWindow -', minutes: 3 },
  // Its pictures go with the run's.
  { run: 'houseGuards crumb <pictures>', minutes: 1 },
  { run: 'hudRoom -', minutes: 3 },
  { run: 'iphone - heist', minutes: 2 },
  { run: 'minigames -', minutes: 11 },
  { run: 'mouse -', minutes: 2 },
  { run: 'mouseDoor 1 -', minutes: 2 },
  { run: 'mouseDoor 9 -', minutes: 2 },
  { run: 'narrator', minutes: 4 },
  { run: 'offline -', minutes: 2 },
  { run: 'opening', minutes: 1 },
  { run: 'pastTheGuards -', minutes: 4 },
  { run: 'sounds', minutes: 2 },
  { run: 'spring', minutes: 10 },
  { run: 'tavern -', minutes: 3 },
  { run: 'tavernStart -', minutes: 7 },
  ...['balance 7', 'balance 113', 'bank 8', 'barge 9', 'box 12', 'brew 9', 'cogs 2', 'echo 2', 'paw 6', 'ram 9', 'ram 16', 'sweep 10', 'swing 2', 'swoop 3', 'topple 9', 'trap 8', 'tug 3', 'walls 8']
    .map((which): Check => ({ run: `tried ${which}`, minutes: 2.5 })),
];

// The browser checks that a landing needs: each script of test/browser/ with its arguments, a line for each. `minutes` is
// how long it takes on GitHub, by which they are shared out over its machines; the run's summary says how long each took.
export interface Check {
  /** As it is run: the script's name, and its arguments. */
  readonly run: string;
  readonly minutes: number;
}

export const CHECKS: readonly Check[] = [
  { run: 'blownOnTheTray', minutes: 5 },
  { run: 'campaign - mousehold', minutes: 6 },
  { run: 'campaign - belfry-crag:14', minutes: 12 },
  { run: 'capture', minutes: 4 },
  { run: 'clatter -', minutes: 1 },
  { run: 'dogsWork -', minutes: 6 },
  { run: 'gaoler', minutes: 2 },
  { run: 'gateShut -', minutes: 5 },
  { run: 'greatDoors 9 -', minutes: 2 },
  { run: 'guards -', minutes: 2 },
  { run: 'heist -', minutes: 6 },
  { run: 'heistDark -', minutes: 4 },
  { run: 'heistGames', minutes: 5 },
  { run: 'heistMusic -', minutes: 6 },
  { run: 'heistSite', minutes: 7 },
  { run: 'heistWindow -', minutes: 4 },
  // Its pictures go with the run's, if it fails.
  { run: 'houseGuards crumb <pictures>', minutes: 4 },
  { run: 'hudRoom - 1/2', minutes: 6 },
  { run: 'hudRoom - 2/2', minutes: 6 },
  { run: 'iphone - heist', minutes: 5 },
  { run: 'minigames -', minutes: 9 },
  { run: 'mouse -', minutes: 3 },
  { run: 'mouseDoor 1 -', minutes: 3 },
  { run: 'mouseDoor 9 -', minutes: 3 },
  { run: 'narrator', minutes: 5 },
  { run: 'offline -', minutes: 3 },
  { run: 'opening', minutes: 1.5 },
  { run: 'pastTheGuards -', minutes: 4 },
  { run: 'sounds', minutes: 2 },
  { run: 'spring - - mousehold', minutes: 4 },
  { run: 'spring - - belfry-crag', minutes: 6 },
  { run: 'spring - - houndsmoor', minutes: 5 },
  { run: 'tavern -', minutes: 2 },
  { run: 'tavernStart -', minutes: 7 },
  // The new minigames, each in a heist that has it, by a seed to begin looking from.
  ...['balance 7', 'balance 113', 'bank 8', 'barge 9', 'box 12', 'brew 9', 'cogs 2', 'echo 2', 'paw 6', 'ram 9', 'ram 16', 'sweep 10', 'swing 2', 'swoop 3', 'topple 9', 'trap 8', 'tug 3', 'walls 8']
    .map((which): Check => ({ run: `tried ${which}`, minutes: 3 })),
];

// The browser checks that a landing needs: each script of test/browser/ with its arguments, a line for each. `minutes` is
// how long it takes on GitHub, by which they are shared out over its machines; the run's summary says how long each took.
export interface Check {
  /** As it is run: the script's name, and its arguments. */
  readonly run: string;
  readonly minutes: number;
}

export const CHECKS: readonly Check[] = [
  { run: 'blownOnTheTray', minutes: 3 },
  { run: 'campaign - mousehold', minutes: 5 },
  { run: 'campaign - belfry-crag:14', minutes: 7.5 },
  { run: 'capture - 104 - bonked,nobody', minutes: 5.5 },
  { run: 'capture - 104 - late,blown', minutes: 6.5 },
  { run: 'clatter -', minutes: 1 },
  { run: 'deeds -', minutes: 3 },
  { run: 'dogsWall 7 -', minutes: 2 },
  { run: 'dogsWork -', minutes: 3 },
  { run: 'edge -', minutes: 3 },
  { run: 'gaoler', minutes: 1 },
  { run: 'gateShut -', minutes: 2.5 },
  { run: 'graphicsLost', minutes: 2 },
  { run: 'greatDoors 9 -', minutes: 1 },
  { run: 'guards -', minutes: 1.5 },
  { run: 'heist -', minutes: 4.5 },
  { run: 'heistBar -', minutes: 2 },
  { run: 'heistDark -', minutes: 3.5 },
  { run: 'heistGames', minutes: 2 },
  { run: 'heistMusic -', minutes: 5 },
  { run: 'heistSet -', minutes: 2.5 },
  { run: 'heistSite', minutes: 3 },
  { run: 'heistWindow -', minutes: 1.5 },
  { run: 'landing - 3', minutes: 3 },
  { run: 'landing - 3 bonked', minutes: 2.5 },
  { run: 'landing - 3 locked', minutes: 2.5 },
  { run: 'vault -', minutes: 3 },
  { run: 'vault - 22', minutes: 3 },
  { run: 'allFour -', minutes: 3 },
  // Its pictures go with the run's, if it fails.
  { run: 'houseGuards crumb <pictures>', minutes: 1.5 },
  { run: 'hudRoom - 1/6', minutes: 3.5 },
  { run: 'hudRoom - 2/6', minutes: 3.5 },
  { run: 'hudRoom - 3/6', minutes: 3.5 },
  { run: 'hudRoom - 4/6', minutes: 3.5 },
  { run: 'hudRoom - 5/6', minutes: 3.5 },
  { run: 'hudRoom - 6/6', minutes: 3.5 },
  { run: 'iphone - heist', minutes: 2 },
  { run: 'minigames -', minutes: 6 },
  { run: 'latchedDoors -', minutes: 1.5 },
  { run: 'latchedDoors - guard', minutes: 3 },
  { run: 'lootFilm -', minutes: 3 },
  { run: 'mouse -', minutes: 2.5 },
  { run: 'menuPause', minutes: 2.5 },
  // Castles 1 and 9 have no such door any more.
  { run: 'mouseDoor 8 -', minutes: 1.5 },
  { run: 'narrator', minutes: 3 },
  { run: 'offline -', minutes: 1.5 },
  { run: 'opening', minutes: 1 },
  { run: 'pastTheGuards -', minutes: 3.5 },
  { run: 'peek -', minutes: 3 },
  { run: 'peek - walk', minutes: 2 },
  { run: 'phoneHints 3 -', minutes: 3 },
  { run: 'sounds', minutes: 1.5 },
  { run: 'spring - - mousehold', minutes: 2.5 },
  { run: 'spring - - belfry-crag', minutes: 3.5 },
  { run: 'spring - - houndsmoor', minutes: 4 },
  { run: 'tavern -', minutes: 1 },
  { run: 'tavernStart -', minutes: 5.5 },
  { run: 'telling - houndsmoor 5 4', minutes: 3 },
  { run: 'whyEmpty - houndsmoor', minutes: 2 },
  // The new minigames, each in a heist that has it at once (test/triedSeeds1.test.ts and 2 hold it so).
  ...['balance 8', 'balance 113', 'bank 8', 'barge 9', 'box 12', 'brew 15', 'cogs 2', 'echo 2', 'paw 6', 'ram 9', 'ram 16', 'sweep 12', 'swing 2', 'swoop 3', 'topple 9', 'trap 8', 'tug 3', 'walls 8']
    .map((which): Check => ({ run: `tried ${which}`, minutes: 2 })),
];

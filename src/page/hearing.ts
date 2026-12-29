// What is heard on the castle's page: everything of a picture, from where the player is and the way they look (their own
// steps, guards, sleepers, machines, a minigame's), and what the heist's own moments are to the music and to Fox.
import { strongroomEars } from '../castle/strongroom';
import type { OpenCastle } from '../castle/createCastle';
import { asleepIn, gaolerOf, stirAll } from '../guards/live';
import { houseOf } from '../houses';
import type { PlayerFigure } from '../crew/figure';
import { EYE_HEIGHT } from '../player/measures';
import type { Player } from '../player/movement';
import type { Doing } from '../crew/acts';
import { createSmallSounds } from '../sounds/smallSounds';
import type { CrewName } from '../heist/ask';
import { WARNINGS } from '../heist/spoken';
import { toHear } from '../castle/toHear';
import { createMachineEars } from '../machines/ears';
import { machinesInPlay } from '../machines/live';
import { underfootIn, type Underfoot } from '../castle/underfoot';
import { createGuardEars } from '../guards/sounds';
import { FAR_OFF, type AtHome } from '../campaign/atHome';
import type { HeistPlay } from '../heist/play/heistPlay';
import type { WorldSounds } from '../sounds/world';
import type { Narrator } from '../narrator/narrator';
import type { Scenes } from '../heist/scenes/scenes';
import type { MinigamePlay } from '../minigames/play';
import type { HeistMusic } from '../music/heistMusic';
import type { ClatterPlay } from '../clatter/play';
import type { GuardsPlay } from '../guards/play';
import type { SkySettings } from '../sky/settings';
import type { PageNow } from './now';

/** How near the gaoler has to be for his snoring to be listened to, in grid units. */
const GAOLER_HEARD = 12;

/** What hearing needs of the page. */
export interface HearingTools {
  now: PageNow;
  /** Whoever is played, as drawn. */
  fox: PlayerFigure;
  heistPlay: HeistPlay;
  guardsPlay: Pick<GuardsPlay, 'bodies'>;
  clatter: Pick<ClatterPlay, 'clatter'>;
  minigames: Pick<MinigamePlay, 'isPlaying' | 'heard'>;
  scenes: Pick<Scenes, 'isPlaying' | 'tell'>;
  sounds: WorldSounds;
  heistMusic: Pick<HeistMusic, 'cue'>;
  narrator: Pick<Narrator, 'warn'>;
  /** Why this castle is empty, and what ends the time here. */
  atHome: AtHome | undefined;
}

export function createHearing({ now, fox, heistPlay, guardsPlay, clatter, minigames, scenes, sounds, heistMusic, narrator, atHome }: HearingTools) {
  let underfoot: ((x: number, y: number, z: number) => Underfoot) | undefined;
  let [guardEars, gaolerEars, sleeperEars]: (ReturnType<typeof createGuardEars> | undefined)[] = [];
  /** Listens to the castle's machines, if it has any. */
  let vaultEars: ReturnType<typeof strongroomEars> | undefined;
  let machineEars: ReturnType<typeof createMachineEars> | undefined;
  /** A grunt or a gasp of whoever is played, now and then. */
  const smallSounds = createSmallSounds();

  /** The last castle's vault is heard no more, while the next is being opened. */
  function shut() { vaultEars = undefined; }

  /** A castle that can be walked in now, under its sky: what there is to hear in it. */
  function open(castle: OpenCastle, sky: SkySettings) {
    underfoot = underfootIn(castle);
    [guardEars, gaolerEars, sleeperEars] = [castle.plan.seed, castle.plan.seed + 1, castle.plan.seed + 2].map((seed) => createGuardEars(underfoot!, seed, houseOf(castle.plan.seed)));
    const machines = machinesInPlay(castle.dressed);
    sounds.open({ ...toHear(castle, sky, machines), ...(atHome && { needs: [atHome.heard.name] }) });
    // Its clock tells the hour that its sky does.
    for (const run of machines) if (run.machine.parts.some(({ kind }) => kind === 'hands')) run.put('hands', sky.hour);
    machineEars = machines.length ? createMachineEars(machines) : undefined;
    vaultEars = castle.strongroom && strongroomEars(castle.strongroom, castle.plan.recipe.strongroom === 'clock' ? machines.find(({ machine }) => machine.name === 'star clock') : undefined);
  }

  /** Everything of this picture that can be heard, from where the player is and the way they look. */
  function hear({ x, y, z, vx, vy, vz, standing, crouching = false }: Player, seconds: number, doing: Doing, yaw: number, isInMinigame: boolean) {
    if (!underfoot) return;
    const { castle } = now;
    const guards = [...guardsPlay.bodies(), ...heistPlay.asleep];
    // The gaoler's snoring is heard about the dungeon, and all but nothing else of him.
    const gaoler = castle && gaolerOf(castle.dressed)?.body;
    const isNear = (one: { x: number; y: number; z: number }) => Math.hypot(one.x - x, one.y - y, one.z - z) < GAOLER_HEARD;
    const isNearGaoler = gaoler !== undefined && isNear(gaoler);
    // And so are the others who are asleep: all of them, if any is near, for each is known by its place among them.
    const sleepers = castle ? asleepIn(castle.dressed).map(({ own }) => own.body) : [];
    const isNearSleeper = sleepers.some(isNear);
    sounds.advance({
      seconds, at: { x, y, z }, listener: { x, y: y + EYE_HEIGHT, z, yaw }, ...underfoot(x, y, z), animal: fox.animal.name,
      steps: now.motion!.steps, speed: Math.hypot(vx, vz), vy, standing, crouching, doing, taken: heistPlay.taken.length, isInMinigame, hasGuards: guards.length > 0 || isNearGaoler || isNearSleeper, hasMachines: machineEars !== undefined, guardsOf: castle && houseOf(castle.plan.seed), hasClatter: clatter.clatter !== undefined || isInMinigame,
    });
    if (machineEars) sounds.hear(machineEars());
    if (vaultEars) sounds.hear(vaultEars());
    if (guardEars) sounds.hear(guardEars(seconds, guards, { x, y, z }));
    if (gaolerEars && isNearGaoler) sounds.hear(gaolerEars(seconds, [gaoler], { x, y, z }));
    if (sleeperEars && isNearSleeper) sounds.hear(sleeperEars(seconds, sleepers, { x, y, z }));
    if (isInMinigame) {
      const heard = minigames.heard(fox.animal.name);
      sounds.hear([...heard, ...smallSounds({ seconds, animal: fox.animal.name, at: { x, y, z }, vy, standing, heard })]);
    } else sounds.hear(smallSounds({ seconds, animal: fox.animal.name, at: { x, y, z }, vy, standing, heard: [] }));
  }

  // The guide's moments, as the music's short sounds: a step done the right way, and a wrong turn. A beat's place reached
  // the music hears for itself, from the clock.
  addEventListener('heist-cue', (event) => {
    const kind = (event as CustomEvent<string>).detail;
    if (kind === 'right') heistMusic.cue('stage done');
    else if (kind === 'wrong') heistMusic.cue('wrong way');
  });
  // The countdown: a scene's time added, and its warnings at half a minute and ten seconds left, heard in the music and said by Fox.
  addEventListener('heist-countdown', (event) => {
    const { added, warning, share } = (event as CustomEvent<{ added?: number; warning?: 30 | 10; share?: 'half' | 'quarter' }>).detail;
    if (added) heistMusic.cue('time added');
    else if (warning) {
      heistMusic.cue(warning === 30 ? 'half a minute' : 'ten seconds');
      narrator.warn(heistPlay.tells(WARNINGS[warning]));
      // What ends it is on its way.
      if (atHome) theyComeHome(FAR_OFF[warning]);
      if (now.castle) stirAll(now.castle.dressed);
      // Shown and not said: he is saying how long there is. In a minigame there is no room for it.
      if (warning === 30 && atHome?.soon && !scenes.isPlaying && !minigames.isPlaying) scenes.tell(heistPlay.tells(atHome.soon), fox.animal.name as CrewName, 4, false);
    } else if (share && atHome) theyComeHome(FAR_OFF[share]); // Far off still: nobody stirs, and nothing is said.
  });
  /** What ends the time here is heard, over the player: the horns, the geese, or else the bell. */
  function theyComeHome(loud: number) {
    if (!now.walk) return;
    const { x, y, z } = now.walk.player;
    const { name, pitch } = atHome?.heard ?? { name: 'bell rings' as const, pitch: 0.62 };
    sounds.hear([{ name, loud, pitch, at: { x: x + 1, y: y + 4, z } }]);
  }
  // And each cut's own: a wipe and an iris are heard as they begin, a straight cut on the instant the picture changes.
  addEventListener('heist-cut', (event) => {
    const { kind, phase } = (event as CustomEvent<{ kind: 'wipe' | 'iris' | 'straight'; phase: string }>).detail;
    if (kind === 'straight' ? phase === 'switch' : phase === 'start') heistMusic.cue(kind === 'straight' ? 'straight cut' : kind);
  });

  return { open, shut, hear, theyComeHome };
}

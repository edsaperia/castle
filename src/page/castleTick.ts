// What the castle's own does in each picture of the page: something shut that is pushed at, its great doors, the bell,
// whoever is asleep in it or out on the lake, its globes and its mouseholes.
import { HOLE_EYES, holeEyesInPlay, type HoleSpot } from '../castle/holeEyes';
import { PEEK_KEY, type Deeds } from '../deeds/deed';
import type { OpenCastle } from '../castle/createCastle';
import { wakeAll } from '../guards/live';
import type { Player } from '../player/movement';
import { globesInPlay } from '../clatter/globes';
import { GIVES, hasGiven, pushedAgainst, pushTick, type Pushing } from '../castle/shutPush';
import { shutWaysIn } from '../castle/shutWays';
import { setShutGive } from '../castle/shutGive';
import { geeseInPlay } from '../castle/geese';
import { CLOCK_BELLS, clockAmong } from '../machines/clock';
import { machinesInPlay } from '../machines/live';
import type { HeistPlay } from '../heist/play/heistPlay';
import type { AtHome } from '../campaign/atHome';
import type { WorldSounds } from '../sounds/world';

/** What the castle's own needs of the page. */
export interface CastleTickTools {
  heistPlay: HeistPlay;
  deeds: Deeds;
  sounds: Pick<WorldSounds, 'hear'>;
  /** Why this castle is empty, and what ends the time here. */
  atHome: AtHome | undefined;
  theyComeHome(loud: number): void;
}

export function createCastleTick({ heistPlay, deeds, sounds, atHome, theyComeHome }: CastleTickTools) {
  /** Whoever is played pushing at something shut, and for how long (castle/shutPush.ts). */
  let pushing: Pushing = { since: 0 };

  /** Pushing at something shut: it gives a little, with dust and a rattle, and it is said what it wants. `goes` is them, turned the way that they push. */
  function push(castle: OpenCastle | undefined, player: Player, goes: Player, isTrying: boolean, seconds: number) {
    pushing = pushTick(pushing, castle && isTrying ? pushedAgainst([...shutWaysIn(castle.level), ...castle.dressed.doors.neverOpen], goes) : undefined, isTrying, seconds);
    if (castle && pushing.gives) {
      const { way, at } = pushing.gives;
      const side = Math.sign((player.x - way.at[0]) * way.out[0] + (-player.z - way.at[1]) * way.out[1]) || 1;
      setShutGive({ dressed: castle.dressed, at, toward: { x: way.out[0] * side, z: -way.out[1] * side }, top: way.at[2] + way.high });
      sounds.hear([{ ...GIVES[way.stuff ?? 'wood'], at }]);
    }
    // Said from its first give, and for as long as they go on pushing, and a little after.
    if (pushing.way && hasGiven(pushing)) heistPlay.pushedAt(pushing.way, player);
  }

  /** The great doors and the vault's, as they move. */
  function doors(castle: OpenCastle | undefined, player: Player, seconds: number) {
    castle?.greatDoors.tick(seconds);
    castle?.strongroom?.tick(seconds, player);
  }

  /** What tolls as the plan is blown: the castle's own great bell, if it has one, or whatever ends the time here. */
  function tolls(castle: OpenCastle | undefined) {
    const clock = heistPlay.tolls && castle && (atHome?.heard.name ?? 'bell rings') === 'bell rings' ? clockAmong(machinesInPlay(castle.dressed)) : undefined;
    if (clock) clock.ring(CLOCK_BELLS.hour);
    else if (heistPlay.tolls && (heistPlay.tolls - 1) % (atHome?.heard.every ?? 1) === 0) theyComeHome(1);
  }

  /** Mouse, with her eye to a mousehole that somebody lives in, for as long as the button is held. */
  const peeksIn = ({ x, y, z }: HoleSpot): boolean => deeds.offer({ id: `peek in ${x} ${z}`, at: { x, y: y + HOLE_EYES.up, z }, isBeside: true, word: 'Peek', shape: { kind: 'eye' }, gesture: { kind: 'hold' }, key: PEEK_KEY }).isHeld;

  /** Whoever is asleep in the castle or out on its lake, its globes and its mouseholes. */
  function household(castle: OpenCastle | undefined, player: Player, seconds: number, animal: string, { isInMinigame, isInScene }: { isInMinigame: boolean; isInScene: boolean }) {
    tolls(castle);
    if (!castle) return;
    // Whoever is asleep in the castle is up as the plan is blown.
    if (heistPlay.scramble !== undefined) wakeAll(castle.dressed);
    // Those who are out on the lake come home when the plan is blown, and are home until the next begins.
    const flock = geeseInPlay(castle.dressed);
    if (flock) sounds.hear(flock.advance(seconds, heistPlay.scramble !== undefined || (flock.isComing && heistPlay.clock.state !== 'waiting')));
    if (flock?.isAtGate) castle.greatDoors.open();
    if (!isInMinigame) sounds.hear(globesInPlay(castle.dressed)?.advance(seconds, player) ?? []);
    const holes = !isInMinigame && !isInScene ? holeEyesInPlay(castle.dressed) : undefined;
    if (holes) {
      sounds.hear(holes.advance(seconds, player, animal, ...(heistPlay.isOn ? [heistPlay.isHoleTheWay, peeksIn] : [])));
      const tried = holes.takeTried();
      if (tried && heistPlay.isOn) heistPlay.triesHole(tried);
    }
  }

  return { push, doors, household };
}

// Bat's way down on his wings as it is played (../glides.ts): at the edge its button, *Glide*, takes him over it, and from there he
// is steered down. Whoever comes down where there is no way on, on a roof or out on the land, is back at the edge.
import { findPathToAny } from '../../guards/navigation';
import type { Player, Wish } from '../../player/movement';
import { LONGEST_CATCH_UP } from '../../player/walk';
import type { CrewName } from '../ask';
import { WINGS } from '../friend';
import { SLACK } from '../../deeds/deed';
import { glideDeed } from '../walkDeeds';
import { BACK_UP, farFromOver, GLIDE, hasLanded, placesBy, waysFor, wishInFlight, type GlideDown } from '../glides';
import type { HeistNow, Spot } from './now';

/** Longer than this in the air, in seconds, he has flown off somewhere. */
const LOST = 30;
/** And if he is still at the edge after this, something holds him there: then he is only standing. */
const HELD = 4;
/** So near the edge he is told what his wings do: 4 m. */
const NEAR = 2;

export interface GlidingTools {
  speak(who: CrewName, words: string): void;
  playAs(who?: CrewName, spot?: Spot): void;
}

export function createGliding(heist: HeistNow, { speak, playAs }: GlidingTools) {
  let flight: { glide: GlideDown; beat: number; seconds: number } | undefined;
  /** The one on the way that is being played. */
  const glideNow = (): GlideDown | undefined => (heist.clock.state === 'running' && heist.playing === 'bat' && !heist.leaving && !heist.changing && !heist.cut ? heist.plan?.beats[heist.clock.beat]?.glide : undefined);

  return {
    get isFlying() { return flight !== undefined; },
    again() { flight = undefined; },
    /** Whether the button takes him over from where he stands: then there is no *Jump* besides, not for one picture, or it had the press (2026-12-29). */
    isAtEdge(player: Player): boolean {
      const glide = glideNow();
      return glide !== undefined && !flight && farFromOver(glide, player) <= SLACK;
    },
    /** The player's wish, as it is at the edge and in the air. There a jump is the same as its button. */
    wish(player: Player, wish: Wish): Wish {
      const glide = glideNow();
      if (!glide || (flight && flight.beat !== heist.clock.beat)) flight = undefined;
      else if (!flight) {
        const far = farFromOver(glide, player);
        const isPressed = far <= SLACK && heist.deeds.offer(glideDeed(glide, far)).isPressed;
        if (isPressed || (wish.jump && far <= 1)) flight = { glide, beat: heist.clock.beat, seconds: 0 };
      }
      return flight ? wishInFlight(flight.glide, player, wish) : wish;
    },
    /** A picture later: he is told of his wings as he comes to the edge, and once he is down, whether there is a way on. */
    advance(player: Player, seconds: number): void {
      const glide = glideNow();
      if (!glide || !heist.castle || !heist.graph) return;
      if (!heist.isWingsTold && Math.abs(player.y - glide.at.y) < 0.3 && Math.hypot(player.x - glide.at.x, player.z - glide.at.z) < NEAR) {
        heist.isWingsTold = true;
        speak('bat', WINGS.says);
      }
      if (!flight) return;
      // As long as he has flown, which on a slow machine is less than has passed.
      flight.seconds += Math.min(seconds, LONGEST_CATCH_UP);
      const isDown = hasLanded(glide, player);
      if (!isDown && player.standing && flight.seconds > HELD) flight = undefined;
      if (!flight || (!isDown && flight.seconds < LOST)) return;
      flight = undefined;
      const { storeys } = heist.castle.dressed;
      const ways = waysFor(heist.graph, heist.plan!, storeys, heist.clock.beat);
      const end = new Set([heist.plan!.beats[heist.clock.beat].route.path.at(-1)!]);
      if (isDown && placesBy(heist.graph, storeys, player).some((id) => findPathToAny(ways, id, end))) return;
      playAs('bat', { ...glide.at, yaw: Math.atan2(-glide.out[0], -glide.out[1]) });
      speak('bat', BACK_UP);
    },
    /** The room it is told as if he were in: on a balcony the one behind it, and in the air none, for he is only passing over what is under him. */
    roomFor(player: Player, room: string | undefined): string | undefined {
      if (flight) return undefined;
      const glide = glideNow();
      const isOut = glide && (glide.over === 'balcony' || glide.over === 'gallery') && Math.abs(player.y - glide.at.y) < 0.3 && Math.hypot(player.x - glide.at.x, player.z - glide.at.z) < GLIDE.reach;
      return isOut ? glide.room : room;
    },
  };
}
export type Gliding = ReturnType<typeof createGliding>;

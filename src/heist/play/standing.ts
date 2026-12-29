// What a heist has standing in the castle, in play: what its minigames are played with, from before they begin, and the ways
// that this shuts meanwhile; and what the castle is told to draw of the heist (../live.ts), the links' doors and keys with it.
import type { NavGraph } from '../../guards/navigation';
import { setHeistInPlay } from '../live';
import type { LinksNow } from './links';
import { minigameNamed } from '../../minigames/minigames';
import { setStanding } from '../../minigames/standing';
import { roundOf } from '../rounds';
import { roundShut } from '../walledUp';
import type { HeistNow } from './now';
import type { Where } from './where';

/** What this needs of the rest of the heist's play, besides the heist itself. */
export type StandingsTools = Pick<Where, 'roomOf'>;

export function createStandings(heist: HeistNow, { roomOf }: StandingsTools) {
  /** The rooms the links have left dark so far: their lamps shot out. */
  const dark = new Set<string>();

  /** What the links are played with, just now (`play/links.ts`). */
  const linksNow = (): LinksNow => ({ plan: heist.plan, castle: heist.castle, graph: heist.graph, doors: heist.doors, keys: heist.keys, windows: heist.windows, dark, clock: heist.clock, playing: heist.playing, spots: heist.spots, deeds: heist.deeds });

  /** Tells the castle all of the heist's that it draws. There is one place for it, for what is left out is not drawn. */
  function showInPlay() {
    if (heist.castle && heist.plan) setHeistInPlay({ dressed: heist.castle.dressed, things: heist.things, signs: heist.plan.signs ?? [], chest: heist.chest, doors: heist.doors, latched: heist.latched, keys: heist.keys, windows: heist.windows });
  }

  /** What the plan's minigames are played with stands in the castle from now on, as it was laid; but not round somebody who is there already. */
  function standThings() {
    heist.standing = new Map();
    const here = heist.seen && heist.isCounting ? roomOf(heist.seen) : undefined;
    heist.plan?.beats.forEach(({ game: asked }, i) => {
      if (!asked?.laid || (heist.clock.state !== 'waiting' && i < heist.clock.beat) || asked.room === here) return;
      const own = minigameNamed(asked.name)?.stand?.(asked.laid, heist.castle!);
      if (own) heist.standing.set(i, own);
    });
    if (heist.castle) setStanding(heist.castle.dressed, [...heist.standing.values()]);
    shutThings();
  }

  /** What is only there from its own round on comes as that begins: once they have gone deeper, and not while it is still offered. */
  function comeUp() {
    const beat = heist.plan?.beats[heist.clock.beat];
    if (!heist.plan || !beat || heist.leaving || heist.offer || heist.changing) return;
    for (const [i, own] of heist.standing) if (roundOf(heist.plan.beats[i]) <= roundOf(beat)) own.comes?.();
  }

  /** Nobody walks through what stands to be played with, unless it is being played. */
  function shutThings() {
    const now = [...heist.standing.values()].flatMap((own) => (own.isPlayed ? [] : own.shut()));
    if (!heist.castle || (now.length === heist.shutNow.length && now.every((way, i) => way === heist.shutNow[i]))) return;
    for (const way of heist.shutNow) heist.castle.shut.delete(way);
    for (const way of now) heist.castle.shut.add(way);
    heist.shutNow = now;
  }

  /** The ways as they are for whoever plays a beat: not through what another's minigame still shuts. That beat's own is come to. */
  function waysFor(beat: number): NavGraph {
    const of = heist.graph!;
    if (heist.openWays?.of !== of || heist.openWays.beat !== beat || heist.openWays.shut !== heist.shutNow) {
      const own = heist.standing.get(beat)?.shut() ?? [];
      heist.openWays = { of, beat, shut: heist.shutNow, ways: roundShut(of, heist.shutNow.filter((way) => !own.includes(way))) };
    }
    return heist.openWays.ways;
  }

  return { dark, linksNow, showInPlay, standThings, comeUp, shutThings, waysFor };
}

export type Standings = ReturnType<typeof createStandings>;

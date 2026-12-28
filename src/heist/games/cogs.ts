// The clockwork in a heist: Mouse's, on a bench in any room with some clear floor, best where it lifts a grille across the
// way that Mouse has to go next.
import { trainIn } from '../../castle/machines/clockTrain';
import { COGS } from '../../minigames/cogs/measures';
import { cogsPlaceIn } from '../../minigames/cogs/onPage';
import { taskOf } from '../../minigames/cogs/words';
import { layWorks } from '../../minigames/cogs/works';
import { gateIn } from '../../minigames/gate';
import type { GameCastle, HeistGame } from './game';

/** In one room it looks for a place from which there is a grille to lift so many times. */
const LOOKS = 5;

/** A bench in a room, with a grille in the way on into the next room of those gone through, if there is one. */
function benchWithGate(castle: GameCastle, rooms: readonly string[], room: string, seed: number) {
  const next = rooms[rooms.indexOf(room) + 1];
  if (next !== undefined) for (let look = 0; look < LOOKS; look++) {
    const place = cogsPlaceIn(castle, seed + look * 1009, room);
    const gate = place && gateIn(castle, place, next);
    if (gate) return { place, gate };
  }
  return undefined;
}

export const cogs: HeistGame = {
  name: 'cogs', who: 'mouse', isRough: true,
  // Its own first round is very easy, as fresh players said.
  harder: [[2], [3], [4]],
  *place(castle, { round, seed, room, beat }) {
    // A castle with a clock has its clockwork there (`clockwork.ts`), and no other.
    if (trainIn(castle.dressed.machines)) return undefined;
    const rooms = [...beat.route.through, beat.where.room];
    let found: { place: ReturnType<typeof cogsPlaceIn>; gate?: ReturnType<typeof gateIn> } | undefined = benchWithGate(castle, rooms, room, seed);
    yield;
    if (!found) {
      // Without one only if no room of the beat has one.
      for (const other of rooms) {
        if (other !== room && benchWithGate(castle, rooms, other, seed)) return undefined;
        yield;
      }
      found = { place: cogsPlaceIn(castle, seed, room) };
    }
    if (!found.place) return undefined;
    const works = layWorks(round, seed);
    return { par: COGS[round].par, task: taskOf(works), laid: { ...found, works } };
  },
};

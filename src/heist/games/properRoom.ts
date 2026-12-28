// Where a thing that Mouse works at would be kept: in a chamber or a destination room, and in a corridor, on a stair or in
// a hall that is only gone through where the beat has no such room for it.
import type { AskedPlace, GameCastle } from './game';

const isProper = ({ dressed }: GameCastle, id: string) => ['chamber', 'destinationRoom'].includes(dressed.storeys.plan.rooms.find((room) => room.id === id)?.kind ?? '');

/** The place in the room asked for, by `placeIn`; nothing if a better room of the same beat has one. */
export function inProperRoom<Place>(castle: GameCastle, { room, beat }: Pick<AskedPlace, 'room' | 'beat'>, placeIn: (room: string) => Place | undefined): Place | undefined {
  const place = placeIn(room);
  if (!place || isProper(castle, room)) return place;
  return [...beat.route.through, beat.where.room].some((other) => isProper(castle, other) && placeIn(other)) ? undefined : place;
}

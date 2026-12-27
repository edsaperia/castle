// Whether a plan can be carried out in its castle: every place exists and can be got to along its way, every thing is
// where the plan says, the words name only what is on the way, and each fact is left before it is needed (or the beat
// that needs it has a slower way). Gives back what is wrong, if anything.
import type { DressedCastle } from '../castle/dressCastle';
import { isRoom } from '../castle/storeys';
import type { NavGraph } from '../guards/navigation';
import type { Level } from '../player/level';
import { THING_SIZES } from '../play/carry';
import { BEAT_KINDS } from './beats';
import type { Plan } from './plan';
import { nameRooms } from './places';
import { roomsOf } from './stages';

export function checkPlan(plan: Plan, dressed: DressedCastle, graph: NavGraph, level?: Level): string[] {
  const { storeys } = dressed;
  const rooms = new Map(storeys.plan.rooms.map((room) => [room.id, room]));
  const names = nameRooms(dressed);
  const problems: string[] = [];
  const gate = graph.cell.findIndex((cell, id) => cell === storeys.plan.gate.cell && graph.floor[id] === storeys.plan.gate.floor && graph.kind[id] === 'cell');
  const left = new Set<string>();
  // Where each of the crew is: the first starts at the gate; the rest wherever their first beat sets out from.
  const ats = new Map<string, number>([[plan.crew[0], gate]]);
  plan.beats.forEach((beat, i) => {
    const say = (what: string) => problems.push(`beat ${i + 1} (${beat.kind} to ${beat.where.room}): ${what}`);
    if (!BEAT_KINDS.some(({ kind }) => kind === beat.kind)) say('no such kind of beat');
    const room = rooms.get(beat.where.room);
    if (!room) return say('no such room');
    if (room.floor !== beat.where.floor) say(`the room is on floor ${room.floor}, not ${beat.where.floor}`);

    // The way: from where the last beat ended, joined all along, into the room.
    const { path } = beat.route;
    if (ats.has(beat.who) && path[0] !== ats.get(beat.who)) say(`its way does not start where ${beat.who}’s beat before ended`);
    path.forEach((id, k) => { if (k > 0 && !graph.next[path[k - 1]].includes(id)) say(`its way is broken between places ${path[k - 1]} and ${id}`); });
    const end = path.at(-1)!;
    if (graph.room[end] !== beat.where.room) say('its way does not end in the room');
    ats.set(beat.who, end);

    // The thing: in the room, and standing on something there.
    if (beat.item) {
      const { x, y, z } = beat.item.at;
      const here = storeys.at(Math.floor(y / 2 + 0.2) + 1, storeys.cellAt(x, -z));
      if (!isRoom(here) || here.id !== beat.where.room) say(`the ${beat.item.kind} is not in the room`);
      // What the player meets of a piece can take the thing in, as the crown's stand takes the crown: the surface found is
      // at the thing's foot, or no higher than its top.
      const top = y + THING_SIZES[beat.item.kind].height;
      const surface = level?.surfaceBelow(x, z, top + 0.02, y - 0.05);
      if (level && (surface === undefined || surface < y - 0.02)) say(`the ${beat.item.kind} stands on nothing`);
    }

    // The words: only what is on the way, the room itself, and how to know it.
    const through = new Set(beat.route.through);
    for (const named of beat.named.rooms) if (named !== beat.where.room && !through.has(named)) say(`its words name ${named}, which is not on the way`);
    if (beat.named.landmark !== names.get(beat.where.room)?.landmark) say(`its words say to look for ${beat.named.landmark}, which is not what the room has`);

    // The stages: rooms of the way, in its order, the last the place itself.
    const order = roomsOf(graph, beat.route);
    let reached = 0;
    for (const { room } of beat.stages) {
      const at = order.indexOf(room, reached);
      if (at < 0) say(`a stage sends the player to ${room}, which is not on the way after the stage before`);
      else reached = at;
    }
    if (beat.stages.at(-1)?.room !== beat.where.room) say('its last stage is not the room itself');

    for (const fact of beat.needs) if (!left.has(fact) && beat.slower[fact] === undefined) say(`needs "${fact}", which no beat before leaves, and has no slower way`);
    for (const fact of beat.leaves) left.add(fact);
  });
  return problems;
}

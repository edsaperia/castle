// Whether a plan can be carried out in its castle: every place exists and can be got to along its way, every thing is
// where the plan says, the words name only what is on the way, and each fact is left before it is needed (or the beat
// that needs it has a slower way). Gives back what is wrong, if anything.
import type { DressedCastle } from '../castle/dressCastle';
import { isRoom } from '../castle/storeys';
import type { NavGraph } from '../guards/navigation';
import type { Level } from '../player/level';
import { isGreatPrize } from '../play/carry';
import { BEAT_KINDS } from './beats';
import { isGathered } from './goingOn';
import { LINK_KINDS } from './links';
import type { Plan } from './plan';
import { nameRooms } from './places';
import { gatePlace, stretchesOf, withPassages } from './route';
import { KINDS_OF } from './ways';
import { roomsOf } from './stages';

export function checkPlan(plan: Plan, dressed: DressedCastle, graph: NavGraph, level?: Level): string[] {
  const { storeys } = dressed;
  const rooms = new Map(storeys.plan.rooms.map((room) => [room.id, room]));
  const names = nameRooms(dressed);
  const problems: string[] = [];
  const gate = gatePlace(graph, storeys.plan.gate);
  const left = new Set<string>();
  // Where each of the crew is: where they start, or for the fox alone, at the gate.
  const ats = new Map<string, number>(plan.starts?.map(({ who, node }) => [who, node]) ?? [[plan.crew[0], gate]]);
  for (const { who, by, where, node, at } of plan.starts ?? []) {
    if (graph.room[node] !== where.room || graph.floor[node] !== where.floor) problems.push(`${who}'s start ${by} is not in ${where.room}`);
    const surface = level?.surfaceBelow(at.x, at.z, at.y + 0.3, at.y - 0.3);
    if (level && surface === undefined) problems.push(`${who} starts ${by} on nothing`);
  }
  const rounds = plan.beats.map(({ round }) => round ?? 1);
  rounds.forEach((round, i) => { if (i > 0 && round < rounds[i - 1]) problems.push(`beat ${i + 1} is in round ${round}, after one of round ${rounds[i - 1]}`); });
  if (plan.waysOut) {
    for (const round of new Set(rounds)) {
      for (const who of plan.crew) {
        const last = plan.beats.filter((beat) => beat.who === who && beat.round! <= round).at(-1)?.route.path.at(-1) ?? ats.get(who);
        const out = plan.waysOut.find((one) => one.who === who && one.round === round);
        if (!out) problems.push(`${who} has no way out after round ${round}`);
        else if (out.route.path[0] !== last || out.route.path.some((id, k) => k > 0 && !graph.next[out.route.path[k - 1]].includes(id))) problems.push(`${who}'s way out after round ${round} is broken`);
      }
    }
  }
  for (const { id, room, by, offers, overlooked } of plan.places ?? []) {
    if (overlooked && (plan.beats[overlooked.beat]?.where.room !== overlooked.room || !offers.overlookedFrom.includes(overlooked.room))) problems.push(`the place ${id} is not looked down into from ${overlooked.room}`);
    if (!rooms.has(room)) problems.push(`the place ${id} is in ${room}, and there is no such room`);
    by.forEach(({ who, beat, endsThere }, i) => {
      const own = plan.beats[beat];
      if (!own || own.who !== who) problems.push(`the place ${id} has ${who} in beat ${beat + 1}, which is not theirs`);
      else if (endsThere ? own.where.room !== room : !own.route.path.some((node) => graph.room[node] === room)) problems.push(`beat ${beat + 1} does not go to the place ${id}`);
      if (i > 0 && beat <= by[i - 1].beat) problems.push(`the place ${id} is come to by ${who} before ${by[i - 1].who}`);
    });
  }
  plan.beats.forEach((beat, i) => {
    const say = (what: string) => problems.push(`beat ${i + 1} (${beat.kind} to ${beat.where.room}): ${what}`);
    if (!BEAT_KINDS.some(({ kind }) => kind === beat.kind)) say('no such kind of beat');
    const room = rooms.get(beat.where.room);
    if (!room) return say('no such room');
    // A room that rises through several floors is on each of them: a stairwell's head is where its clock is.
    if (beat.where.floor < room.floor || beat.where.floor > room.floor + Math.max(1, room.floorsHigh) - 1) say(`the room is on floors ${room.floor} to ${room.floor + Math.max(1, room.floorsHigh) - 1}, not ${beat.where.floor}`);

    // The way: from where the last beat ended, joined all along, into the room.
    const { path } = beat.route;
    // Whoever begins a new round goes on from where the last one ended; and in any after the first, a scene may begin further
    // on, where somebody has walked already.
    const own = isGathered(plan, i) ? plan.beats[i - 1].route.path.at(-1) : ats.get(beat.who);
    const isFurther = (beat.round ?? 1) > 1 && plan.beats[i - 1].who !== beat.who && plan.beats.slice(0, i).some((other) => other.route.path.includes(path[0]));
    // With their walks to be short they keep together: whoever is next goes on from where the last one is, or was before a link's scene.
    const last = dressed.storeys.plan.recipe.shortWalks ? plan.beats.slice(0, i).reverse().find(({ kind }) => !LINK_KINDS.has(kind)) : undefined;
    const isBeside = last?.round === beat.round && last?.route.path.at(-1) === path[0];
    // Or further on still, where the plan says the long walk there is cut.
    if (path[0] !== own && !isFurther && !isBeside && !beat.isCut) say(`its way does not start where ${beat.who}’s beat before ended`);
    const stretches = stretchesOf(beat.route);
    const { next } = withPassages(graph, stretches.flatMap(({ passage }) => (passage ? [passage] : [])));
    if (stretches[0].from !== 0 || stretches.at(-1)!.to !== path.length - 1 || stretches.some((one, k) => k > 0 && one.from !== stretches[k - 1].to)) say('its stretches do not make up its way');
    for (const { kind, passage } of stretches) {
      if (!KINDS_OF[beat.who].includes(kind)) say(`a stretch of its way is ${kind}, which ${beat.who} does not do`);
      if (kind !== 'walked' && graph.passages?.find(({ id }) => id === passage)?.kind !== kind) say(`there is no passage ${passage} that is ${kind}`);
    }
    path.forEach((id, k) => { if (k > 0 && !next[path[k - 1]].includes(id)) say(`its way is broken between places ${path[k - 1]} and ${id}`); });
    const end = path.at(-1)!;
    if (graph.room[end] !== beat.where.room) say('its way does not end in the room');
    ats.set(beat.who, end);

    // Whoever is sprung: the last thing in its round, from a cell with its keys in the jail. They go on from there.
    if (beat.friend) {
      const { friend } = beat;
      const jail = dressed.dungeon?.places;
      if (!jail || jail.room !== beat.where.room) say('there is no jail there');
      else if (!jail.cells[friend.cell]) say(`the jail has no cell ${friend.cell}`);
      if (plan.beats[i + 1] && plan.beats[i + 1].round === beat.round) say('it is not the last of its round');
      if (ats.has(friend.who)) say(`${friend.who} is not locked up`);
      if (plan.friend !== friend.who) say(`the plan does not say that ${friend.who} joins it`);
      if (friend.node !== end) say('it does not end before the cell');
      ats.set(friend.who, end);
    }

    // The thing: in the room, and standing on something there.
    if (beat.item) {
      const { x, y, z } = beat.item.at;
      const here = storeys.under(x, y, z);
      if (!isRoom(here) || here.id !== beat.where.room) say(`the ${beat.item.kind} is not in the room`);
      // Its foot is on a piece of the room's furniture, at one of the places that are known to be bare (loot.ts). What the
      // player meets of a piece is a plain block round all that is on it, so that says nothing of how high its top is.
      const { source, spare = [] } = names.get(beat.where.room) ?? {};
      if (![...(source ? [source] : []), ...spare].some(({ at }) => Math.hypot(at.x - x, at.y - y, at.z - z) <= 0.01)) say(`the ${beat.item.kind} stands on nothing`);
      // And that block is there, but where the great prize hangs from a hook.
      const surface = level?.surfaceBelow(x, z, y + 1, y - 0.05);
      const hangs = dressed.crown[3] !== undefined && source?.kind === beat.item.kind && isGreatPrize(beat.item.kind);
      if (level && surface === undefined && !hangs) say(`there is no furniture where the ${beat.item.kind} is`);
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

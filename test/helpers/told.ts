// What is told of a scene, for tests of plans that have only what each is about: the rest of a beat is filled in, on a floor
// with two places, one in each of two rooms.
import type { NamedRoom } from '../../src/heist/places';
import type { Beat, Plan } from '../../src/heist/plan';
import { tellingOf, type SoFar, type Telling, type Ways } from '../../src/heist/telling/telling';

const HERE = { x: 0, y: 0, z: 0 };
const flat = (room: string): Ways => ({ x: [0, 4], y: [0, 0], height: [0, 0], floor: [1, 1], room: ['elsewhere', room] });
const filled = <T extends object>(own: T | undefined, rest: object): T => ({ ...rest, ...own }) as T;
const whole = (beat: Beat): Beat => ({
  ...filled(beat, { kind: 'walk', who: 'fox', round: 1, hour: 23, target: 10, needs: [], leaves: [] }), where: filled(beat.where, { room: 'there', floor: 1 }),
  route: { ...filled(beat.route, { length: 4, through: [] }), path: beat.route?.path?.length ? beat.route.path : [0, 1] },
  ...(beat.item && { item: filled(beat.item, { at: HERE, on: 'the long table' }) }), ...(beat.friend && { friend: filled(beat.friend, { cell: 0, by: 'keys', node: 1 }) }),
  ...(beat.links && { links: beat.links.map((link) => filled(link, { at: HERE })) }), ...(beat.game && { game: filled(beat.game, { round: 1, seed: 1, room: beat.where?.room ?? 'there' }) }),
});

export function toldOf(plan: Plan, i: number, names: ReadonlyMap<string, NamedRoom> = new Map(), graph?: Ways, soFar?: SoFar): Telling {
  const full: Plan = graph ? plan : { ...plan, beats: plan.beats.map(whole), ...(plan.doors && { doors: plan.doors.map((door) => ({ ...door, at: door.at ?? [0, 0, 0] })) }) };
  const named = new Map([...names].map(([room, own]) => [room, { ...own, short: own.short ?? own.name, isNotable: own.isNotable ?? true }]));
  return tellingOf(full, i, named, graph ?? flat(full.beats[i].where.room), soFar);
}

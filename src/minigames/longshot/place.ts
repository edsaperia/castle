// A place for the long shot, found in any castle: a wall-walk high up, and a post on the open ground far off beyond the
// castle, in plain sight from there all the way.
import { isRoom, type Storeys } from '../../castle/storeys';
import { fits } from '../../play/body';
import { castIn } from '../../play/bolts';
import { length, scale, sub, unit, type Vec } from '../../play/vec';
import type { Level } from '../../player/level';
import { createRng } from '../../rng';
import { metres } from '../../scale';
import type { Round } from '../frame';
import { FAR, POST, SHOULDER } from './measures';

export interface Range {
  readonly round: Round;
  readonly seed: number;
  readonly room: string;
  readonly feet: Vec;
  /** The middle of the board, and the ground its post stands on. */
  readonly mark: Vec;
  readonly ground: number;
  /**
   * Where the post is nearer than the long shot asks, as on a castle with no rope of 35 m: the wind blows harder across by
   * this share, and the board is smaller by it, so that it is never an easy one. 1, or none, as the rounds have it.
   */
  readonly harder?: number;
}

const WAYS = 24;
const STEPS = [0.55, 0.35, 0.15, 0].map(metres);
const CLEAR = metres(0.45);
/** Enough of them to choose from. */
const ENOUGH = 14;

export function* findRange(storeys: Storeys, level: Level, round: Round, seed: number, inRoom?: string): Generator<void, Range | undefined> {
  if (!level.cast) return undefined;
  const cast = castIn(level);
  const rng = createRng((seed * 6353 + round * 829) ^ 0x2a95);
  const found: { range: Range; worth: number }[] = [];
  const spots = storeys.plan.rooms.filter((room) => isRoom(room) && room.kind === 'wallWalk' && (inRoom === undefined || room.id === inRoom))
    .flatMap((room) => room.cells.map((id) => ({ room, id, worth: room.floor * 0.4 + rng() * 2 }))).sort((a, b) => b.worth - a.worth);
  for (const { room, id } of spots.slice(0, 120)) {
    yield;
    const [cx, cy] = storeys.cells.get(id)!.centre;
    const y = level.surfaceBelow(cx, -cy, (room.floor - 1) * 2 + metres(1), (room.floor - 1) * 2 - metres(1.5));
    if (y === undefined) continue;
    const turn = rng() * 7;
    for (let i = 0; i < WAYS; i++) {
      const at = turn + (i / WAYS) * 2 * Math.PI;
      const far = FAR.least + (FAR.most - FAR.least) * rng();
      // As near to the battlements on that side as one can stand, to look down through them.
      const feet = STEPS.map((on): Vec => ({ x: cx + Math.cos(at) * on, y, z: -cy + Math.sin(at) * on })).find((place) => fits(level, place));
      if (!feet) continue;
      const eye = { ...feet, y: feet.y + SHOULDER };
      const [x, z] = [feet.x + Math.cos(at) * far, feet.z + Math.sin(at) * far];
      if (storeys.cellAt(x, -z) !== undefined) continue;
      const ground = level.surfaceBelow(x, z, feet.y, feet.y - 60);
      if (ground === undefined || feet.y - ground < FAR.drop || level.nearest(x, z, ground + metres(0.4), ground + POST.high, metres(1.4))) continue;
      const mark: Vec = { x, y: ground + POST.high - metres(0.7), z };
      const way = unit(sub(mark, eye));
      const long = length(sub(mark, eye));
      const aside = unit({ x: way.z, y: 0, z: -way.x });
      const isOpen = [0, CLEAR, -CLEAR].every((by) => !cast({ x: eye.x + aside.x * by, y: eye.y + (by ? 0.1 : 0), z: eye.z + aside.z * by }, way, long - metres(0.6)));
      // And from over the shoulder.
      const back = scale(way, -1);
      if (!isOpen || cast(eye, { x: back.x, y: 0.2, z: back.z }, metres(1.4))) continue;
      found.push({ range: { round, seed, room: room.id, feet, mark, ground }, worth: rng() + (feet.y - ground) * 0.06 });
    }
    if (found.length >= ENOUGH) break;
  }
  return found.sort((a, b) => b.worth - a.worth)[0]?.range;
}

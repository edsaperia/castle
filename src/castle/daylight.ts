// The soft light indoors, worked out once for every corner of every room when the castle is made, so that drawing it
// costs nothing: the sky's, from windows and ways out, and what spills from one room into the next.
import type { MeshData, Place } from './meshData';

/** Somewhere light comes into a room: a window, a way out, or a way to another room. Places are in plan coordinates. */
export interface LightSource {
  at: Place;
  /** The level way into the room, of length 1. */
  inward: readonly [number, number];
  area: number;
  /** It is in the ceiling, and shines down. */
  isOverhead?: boolean;
}

/** A way between two rooms: it is a source in each, as bright as the other room is there. */
export interface LightWay extends LightSource {
  /** `inward` leads into the first. */
  rooms: readonly [string, string];
}

export interface RoomLamp { room: string | null; light: Place; strength: number; reach: number }

/** What still gets to the darkest corner, as a share of the sky's light outside. */
const DARKEST = 0.03;
const STRENGTH = 0.75;
/** How much of a room's light goes on through a way to the next. */
const PASSED_ON = 0.8;

/** What a source gives to a small face, as a share of its own brightness. */
function from(source: LightSource, place: Place, normal: Place | null): number {
  // It runs a million times for a castle, so it makes no lists.
  const { at, inward, area } = source;
  const dx = at[0] - place[0];
  const dy = at[1] - place[1];
  const dz = at[2] - place[2];
  const square = dx * dx + dy * dy + dz * dz + 0.15;
  const distance = Math.sqrt(square);
  // How squarely the face looks at the source, and the source at the face; stone all round throws some light back.
  const facing = normal ? Math.max(0, (dx * normal[0] + dy * normal[1] + dz * normal[2]) / distance) * 0.8 + 0.2 : 0.7;
  const shining = Math.max(0, (source.isOverhead ? dz : -(dx * inward[0] + dy * inward[1])) / distance) * 0.8 + 0.2;
  return (STRENGTH * area * facing * shining) / (square + area);
}

/**
 * Writes each corner's light. The first two numbers are the room's own, from 1 (0 is the open air), low byte first: its
 * lamps are looked up by it. The third is lamplight that comes from other rooms, and the last the sky's. A room among the
 * `shades` has only that share of both, whatever they come in by: somebody sleeps there (sleepers.ts).
 */
export function bakeLight(
  rooms: ReadonlyMap<string, readonly MeshData[]>, numberOf: (room: string) => number,
  sources: ReadonlyMap<string, readonly LightSource[]>, ways: readonly LightWay[], lamps: readonly RoomLamp[],
  shades: ReadonlyMap<string, number> = new Map(),
): void {
  const lampsIn = new Map<string, RoomLamp[]>();
  for (const lamp of lamps) if (lamp.room) lampsIn.set(lamp.room, [...(lampsIn.get(lamp.room) ?? []), lamp]);
  const skyAt = (room: string, place: Place) => (sources.get(room) ?? []).reduce((sum, source) => sum + from(source, place, null), 0);
  const lampAt = (room: string, place: Place) => (lampsIn.get(room) ?? []).reduce((sum, { light, strength }) =>
    sum + strength / ((light[0] - place[0]) ** 2 + (light[1] - place[1]) ** 2 + (light[2] - place[2]) ** 2 + 0.6), 0);

  /** Light that comes in from the rooms beside each room: the sky's and the lamps'. */
  const passed = new Map<string, { source: LightSource; sky: number; lamp: number }[]>();
  for (const way of ways) {
    const back = { ...way, inward: [-way.inward[0], -way.inward[1]] as const };
    for (const [into, other, source] of [[way.rooms[0], way.rooms[1], way], [way.rooms[1], way.rooms[0], back]] as const) {
      const [sky, lamp] = [PASSED_ON * skyAt(other, way.at), PASSED_ON * lampAt(other, way.at)];
      if (sky < 0.02 && lamp < 0.02) continue;
      if (!passed.has(into)) passed.set(into, []);
      passed.get(into)!.push({ source, sky, lamp });
    }
  }

  for (const [room, meshes] of rooms) {
    const [own, others, number, shade] = [sources.get(room) ?? [], passed.get(room) ?? [], numberOf(room), shades.get(room) ?? 1];
    for (const { positions, normals, light } of meshes) {
      for (let i = 0; i < positions.length / 3; i++) {
        const place: Place = [positions[i * 3], -positions[i * 3 + 2], positions[i * 3 + 1]];
        const normal: Place = [normals[i * 4] / 127, -normals[i * 4 + 2] / 127, normals[i * 4 + 1] / 127];
        let sky = DARKEST;
        let lamp = 0;
        for (const source of own) sky += from(source, place, normal);
        for (const other of others) {
          const share = from(other.source, place, normal);
          sky += share * other.sky;
          lamp += share * other.lamp;
        }
        light[i * 4] = number & 255;
        light[i * 4 + 1] = number >> 8;
        light[i * 4 + 2] = Math.round(255 * Math.min(1, lamp * shade));
        light[i * 4 + 3] = Math.round(255 * Math.min(1, sky * shade));
      }
    }
  }
}

// No doubles: nothing that stands on the furniture of a room can be taken for the thing there is to take in it
// (docs/FURNITURE.md). Every loose part of every piece is measured as it is made, so a new piece keeps to it too.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { DEMO_RECIPE, firstHeistPlan } from '../src/castle/createCastle';
import { dressCastle } from '../src/castle/dressCastle';
import { propsOf } from '../src/castle/features';
import { designsOf, FURNITURE_KINDS, sizesOf, type FurnitureKind } from '../src/furnitureFitting';
import { LOOT } from '../src/heist/loot';
import { nameRooms, TABLES_IN } from '../src/heist/places';
import { FURNITURE_STUFFS, furnitureBox } from '../src/materials/furniture';
import { createMaterialLibrary } from '../src/materials/library';
import type { ThingKind } from '../src/play/carry';
import { altar } from '../src/props/church';
import { furniture } from '../src/props/furniture';
import { thingShape } from '../src/props/playThings';
import { banquetTable } from '../src/props/tables';
import { metres } from '../src/scale';
import type { FloorPlan } from '../src/floorplan/floorPlan';
import type { DressedCastle } from '../src/castle/dressCastle';

type Prize = Exclude<ThingKind, 'Crown'>;
type Look = 'silver' | 'gold' | 'white' | 'dark metal' | 'brown wood' | 'blue' | 'glass' | 'bread';
/** What the parts look like that might be taken for something. All else, such as leather and red cloth, is like none of it. */
const LOOKS: Record<string, Look> = {
  pewter: 'silver', Pewter: 'silver', gilding: 'gold', Gilding: 'gold', copper: 'gold', china: 'white', iron: 'dark metal', 'Wrought iron': 'dark metal',
  oak: 'brown wood', walnut: 'brown wood', carved: 'brown wood', 'Rough timber': 'brown wood', 'blue velvet': 'blue', glass: 'glass', bread: 'bread',
};
const PRIZES: Partial<Record<ThingKind, Look>> = {
  'Silver ewer': 'silver', 'Jewelled hat': 'white', 'Jewelled book': 'blue', 'Marble king': 'dark metal', Telescope: 'blue', 'Scent bottle': 'glass', 'Jewel box': 'brown wood',
  'Game pie': 'bread', 'Honey cake': 'bread', 'Brass hand bell': 'gold', 'Silver dog bowl': 'silver', 'Music box': 'brown wood', 'Hunting horn': 'brown wood', 'Silver frog': 'silver', 'Silver fish': 'silver', 'Little beehive': 'gold', 'Amber bear': 'gold', 'Star globe': 'blue',
  'Diamond hourglass': 'glass', 'Gold candlestick': 'gold', 'Ruby goblet': 'gold', 'Golden hen': 'gold',
};
/** Pots, cups and jugs are made of these, and look alike by their shape. */
const WARE: ReadonlySet<Look> = new Set<Look>(['silver', 'gold', 'white', 'dark metal']);

/** One loose part, in metres: across at its widest and its narrowest, and up. */
interface Part { stuff: string; wide: number; narrow: number; high: number; foot: number; x: number; z: number }

/** The parts of a piece, each a run of triangles that touch. */
function partsOf(piece: THREE.Object3D): Part[] {
  const sheet = FURNITURE_STUFFS.map((stuff) => [stuff, furnitureBox(stuff)] as const);
  const [found, at] = [[] as Part[], new THREE.Vector3()];
  piece.updateMatrixWorld(true);
  piece.traverse((mesh) => {
    if (!(mesh instanceof THREE.Mesh)) return;
    const material = (mesh.material as THREE.Material).name;
    if (/flame/i.test(material) || /flame/i.test(mesh.name)) return;
    const [position, uv] = [mesh.geometry.getAttribute('position'), mesh.geometry.getAttribute('uv')];
    const [corners, joined] = [new Map<string, number>(), [] as number[]];
    const find = (i: number): number => { while (joined[i] !== i) i = joined[i] = joined[joined[i]]; return i; };
    const own = Array.from({ length: position.count }, (_, i) => {
      const key = [position.getX(i), position.getY(i), position.getZ(i)].map((n) => Math.round(n * 2e4)).join();
      if (!corners.has(key)) corners.set(key, joined.push(joined.length) - 1);
      return corners.get(key)!;
    });
    const turns: ArrayLike<number> = mesh.geometry.index?.array ?? own.map((_, i) => i);
    for (let i = 0; i < turns.length; i += 3) for (const k of [1, 2]) joined[find(own[turns[i]])] = find(own[turns[i + k]]);
    const boxes = new Map<number, { stuff: string; box: THREE.Box3 }>();
    own.forEach((corner, i) => {
      const part = find(corner);
      if (!boxes.has(part)) {
        const stuff = material !== 'Furniture' ? material
          : sheet.find(([, [left, low, width, height]]) => uv.getX(i) >= left - 1e-4 && uv.getX(i) <= left + width + 1e-4 && uv.getY(i) >= low - 1e-4 && uv.getY(i) <= low + height + 1e-4)?.[0] ?? 'unknown';
        boxes.set(part, { stuff, box: new THREE.Box3() });
      }
      boxes.get(part)!.box.expandByPoint(at.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld));
    });
    for (const { stuff, box } of boxes.values()) {
      const [size, middle] = [box.getSize(new THREE.Vector3()).divideScalar(metres(1)), box.getCenter(new THREE.Vector3()).divideScalar(metres(1))];
      found.push({ stuff, wide: Math.max(size.x, size.z), narrow: Math.min(size.x, size.z), high: size.y, foot: box.min.y / metres(1), x: middle.x, z: middle.z });
    }
  });
  return found;
}

const library = createMaterialLibrary(5);

/** What on a piece could be taken for a prize: as large, and of its colour, or a pot or cup of nearly its size. A stick with a candle in it is a candle. */
function doublesOn(piece: THREE.Object3D, kind: Prize): string[] {
  const shape = thingShape(kind);
  shape.computeBoundingBox();
  const size = shape.boundingBox!.getSize(new THREE.Vector3()).divideScalar(metres(1));
  const [wide, narrow, high] = [Math.max(size.x, size.z), Math.min(size.x, size.z), size.y];
  const [parts, look] = [partsOf(piece), PRIZES[kind]!];
  const within = (part: Part, share: number) => ([[part.wide, wide], [part.narrow, narrow], [part.high, high]] as const).every(([a, b]) => a > b * share && a < b / share);
  return parts.filter((part) => {
    const own = LOOKS[part.stuff];
    // On a top, not hung up, nor a part of the piece's legs and drawers.
    if (!own || part.foot < 0.6 || part.foot > 1.7) return false;
    if (parts.some(({ stuff, x, z, foot }) => /wax/i.test(stuff) && Math.hypot(x - part.x, z - part.z) < 0.02 && Math.abs(foot - part.foot - part.high) < 0.03)) return false;
    return (own === look && within(part, 0.5)) || (WARE.has(own) && WARE.has(look) && within(part, 0.625));
  }).map(({ stuff, wide: across, high: up }) => `${stuff}, ${across.toFixed(2)} m wide and ${up.toFixed(2)} m high`);
}

const madeOf = (kind: string, design?: string): THREE.Object3D[] => {
  if (kind === 'Altar') return [altar(library)];
  if (kind === 'Trestle table') return Array.from({ length: 12 }, (_, seed) => banquetTable(library, { width: 1.4, length: 3.8 }, { isLamp: false, seed })!);
  if (!(FURNITURE_KINDS as readonly string[]).includes(kind)) return [];
  const own = kind as FurnitureKind;
  return designsOf(own).filter((one) => !design || one === design).flatMap((one) => sizesOf(own, one).map((size) => furniture(library, own, { ...size, width: size.width + 1e-3 }, { design: one })!));
};

describe('nothing on a table can be taken for a thing to take', () => {
  /** Each prize, and every kind of piece that has been seen in a room with it. */
  const beside = new Map<Prize, Set<string>>();
  beforeAll(() => {
    // A set's piece can stand in any room. Another thing, where it is most at home: elsewhere it is only where its castle has nothing better for the room.
    for (const kind of Object.keys(PRIZES) as Prize[]) beside.set(kind, new Set((LOOT[kind]!.rooms ?? Object.keys(TABLES_IN) as (keyof typeof TABLES_IN)[]).flatMap((room) => TABLES_IN[room])));
  });
  // Each castle planned, dressed and looked through in hooks of its own, for all six in one took nearly half a minute.
  for (const seed of [3, 8, 21, 34, 55, 89]) {
    let [plan, dressed] = [] as unknown as [FloorPlan, DressedCastle];
    beforeAll(() => { plan = firstHeistPlan(DEMO_RECIPE, seed); });
    beforeAll(() => { dressed = dressCastle(plan); });
    beforeAll(() => {
      const sources = nameRooms(dressed);
      for (const { props: { models, pieces } } of propsOf(dressed)) for (const { room, model } of pieces) {
        const { source, short } = sources.get(room) ?? {};
        if (source && LOOT[source.kind]?.rooms?.some((one) => one === short)) beside.get(source.kind as Prize)?.add(models[model].kind);
      }
    });
  }

  it.each(Object.keys(PRIZES) as Prize[])('%s', (kind) => {
    const kinds = [...beside.get(kind)!];
    expect(kinds.length).toBeGreaterThan(0);
    const doubles = kinds.flatMap((piece) => madeOf(piece).flatMap((made) => doublesOn(made, kind).map((one) => `${piece}: ${one}`)));
    expect([...new Set(doubles)]).toEqual([]);
  });

  it('would have found the pewter jug that stood by the ewer', () => {
    const jug = new THREE.Mesh(new THREE.CylinderGeometry(metres(0.08), metres(0.08), metres(0.3), 10).translate(0, metres(0.99), 0), new THREE.MeshBasicMaterial({ name: 'Pewter' }));
    expect(doublesOn(jug, 'Silver ewer')).toHaveLength(1);
  });
});

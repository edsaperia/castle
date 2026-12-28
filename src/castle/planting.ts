// What is planted in the plots of the castle's grounds (docs/PLANTING.md), made on the thread that makes the land, whose
// slopes it follows: which piece goes where, and all their shapes in one mesh for each material.
import * as THREE from 'three';
import type { FloorPlan } from '../floorplan/floorPlan';
import { fitBench, fitFlowerBed, fitKnot, fitRound, KNOT_PATTERNS, OF_THE_HOUSE, STATUE_FIGURES, type GardenModel } from '../gardenFitting';
import type { Point } from '../grid/grid';
import { isInStone } from '../houses';
import { footingUnder, gardenShapes } from '../props/garden';
import { hedgeAlong } from '../props/plants';
import { createRng } from '../rng';
import { onRoad, type Approach } from './approach';
import { entrancesOf, outOfFrame } from './entrances';
import { topiaryShape, type GardenPiece } from './garden';
import type { Grounds, Plot } from './grounds';
import { makeMaze, type Maze } from './maze';
import { MeshMaker, type CastleMaterial, type MeshData } from './meshData';

/** The triangles of one plot in one of the meshes: from this place in its index to that. */
export interface PlotPart { material: CastleMaterial; from: number; to: number }
export interface PlantedPlot { kind: Plot['kind']; /** A ball round it, as it is drawn. */ ball: [x: number, y: number, z: number, radius: number]; parts: PlotPart[] }

export interface PlantedMaze { maze: Maze; /** Takes a place on its net to one in the plan. */ corner: Point; right: Point; up: Point }

export interface Planting {
  /** One mesh for each material. */
  meshes: MeshData[];
  plots: PlantedPlot[];
}

export interface Planted extends Planting {
  pieces: GardenPiece[];
  maze: PlantedMaze | null;
  /** The maze's hedges, as the player meets them: three numbers for each corner of each triangle. */
  hedges: Float32Array[];
}

export interface PlantingOptions {
  plan: FloorPlan;
  grounds: Grounds;
  approach: Approach | null;
  /** How high the ground is at a place in the plan, over the castle's own. */
  heightAt(x: number, y: number): number;
  chance(name: string): number;
}

/** A maze has this many cells a side, with hedges this thick and high: over the player's eyes, and too high to climb. */
export const MAZE = { cells: 9, thick: 0.3, high: 1.02 };
/** Pieces stand this far into the ground, which may lean. */
const SUNK = 0.04;
/** On open ground the sky counts for this much. */
const OPEN_SKY = 0.87;
/** An arbour keeps this far from the road's middle. */
const CLEAR_OF_ROAD = 2;

export function plantGrounds({ plan, grounds, approach, heightAt, chance }: PlantingOptions): Planted {
  const [front] = entrancesOf(plan);
  /** A palace has more, and more formal, gardens. */
  const isPalace = front.kind === 'porch';
  /** Its statues are of its own house. */
  const isHoused = isInStone(plan.recipe.house);
  const maker = new MeshMaker();
  const planted: Planted = { meshes: [], plots: [], pieces: [], maze: null, hedges: [] };
  const inPlan = (u: number, v: number) => outOfFrame(front, u, v);
  const pick = <T>(name: string, items: readonly T[]): T => items[Math.floor(chance(name) * items.length)];
  /** The way out from the gate, as pieces face it, and along the wall. */
  const [outwards, sideways] = [Math.atan2(front.out[1], front.out[0]), Math.atan2(front.along[1], front.along[0])];
  const up = new THREE.Vector3(0, 1, 0);
  const still = new THREE.Matrix4();

  /** Lays a shape on the ground, every corner of it as high over the ground there as it is over 0. */
  const drape = (geometry: THREE.BufferGeometry) => {
    const position = geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) position.setY(i, position.getY(i) + heightAt(position.getX(i), -position.getZ(i)));
    return geometry;
  };
  const add = (model: GardenModel | undefined, [u, v]: Point, facing: number) => {
    if (!model) return;
    const at = inPlan(u, v);
    const isDraped = model.kind === 'Flower bed' || model.kind === 'Knot garden';
    const level = isDraped ? 0 : heightAt(...(at as [number, number])) - SUNK;
    const matrix = new THREE.Matrix4().makeRotationAxis(up, facing + Math.PI / 2).setPosition(at[0], level, -at[1]);
    const shapes = gardenShapes(model);
    const lay = (material: CastleMaterial, geometry: THREE.BufferGeometry) => {
      const isLaid = material === 'Water' || material === 'Flowers';
      if (isDraped) maker.shape(material, drape(geometry.applyMatrix4(matrix)), still, isLaid);
      else maker.shape(material, geometry, matrix, isLaid);
    };
    if (!isDraped && shapes.has('Carved stone')) lay('Carved stone', footingUnder(shapes, 0.3));
    for (const [material, geometry] of shapes) lay(material, geometry);
    planted.pieces.push({ model, at, facing, fall: -level });
  };

  const topiaryAt = (name: string, at: Point, width = 0.6) => {
    const model = fitRound('Topiary', { width, height: 9 });
    add(model && { ...model, design: topiaryShape(chance(`topiary ${name}`)) }, at, chance(`topiary turn ${name}`) < 0.5 ? sideways : outwards);
  };
  const roseAt = (name: string, at: Point, width = 0.5) => {
    const model = fitRound('Rose bush', { width, height: 9 });
    add(model && { ...model, design: pick(`rose ${name}`, ['Pink', 'White']) }, at, chance(`rose turn ${name} ${at}`) * 6);
  };
  const centrepiece = (name: string, at: Point) => {
    const kind = pick(`middle ${name}`, ['Statue', 'Bird bath', 'Urn', 'Sundial', 'Topiary'] as const);
    if (kind === 'Topiary') return topiaryAt(name, at, 0.8);
    const model = fitRound(kind, { width: { Statue: 0.6, 'Bird bath': 0.42, Urn: 0.36, Sundial: 0.5 }[kind], height: 9 });
    add(model && { ...model, version: Math.floor(chance(`version ${name}`) * 3), ...(kind === 'Statue' && (isHoused ? { design: OF_THE_HOUSE } : { design: pick(`figure ${name}`, STATUE_FIGURES), isWorn: chance(`worn ${name}`) < 0.25 })) }, at, outwards + Math.PI);
  };

  function plantMaze({ at: [u, v], half: [half] }: Plot) {
    const maze = makeMaze(MAZE.cells, createRng(Math.floor(chance('maze ways') * 2 ** 31)));
    // Its way in is in the side nearest the gate.
    const [side] = ([[0, -1], [0, 1], [-1, 0], [1, 0]] as const).map((way) => ({ way, far: Math.hypot(u + way[0] * half, v + way[1] * half) })).sort((a, b) => a.far - b.far);
    const inwards: Point = [-side.way[0], -side.way[1]];
    const right: Point = [inwards[1], -inwards[0]];
    const step = (2 * half - MAZE.thick) / maze.size;
    const from = -half + MAZE.thick / 2;
    /** From the net to the gate's frame. */
    const place = ([i, j]: Point): Point => { const [a, b] = [from + i * step, from + j * step]; return [u + right[0] * a + inwards[0] * b, v + right[1] * a + inwards[1] * b]; };
    for (const [a, b] of maze.hedges) {
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      // Its ends go on by half its thickness, for corners to be whole.
      const over = MAZE.thick / 2 / step;
      const [dx, dy] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
      const count = Math.max(2, Math.round(long * 1.5) + 1);
      const line = Array.from({ length: count }, (_, k) => {
        const share = -over + ((long + 2 * over) * k) / (count - 1);
        const [x, y] = inPlan(...(place([a[0] + dx * share, a[1] + dy * share]) as [number, number]));
        return [x, -y] as const;
      });
      const hedge = drape(hedgeAlong(line, MAZE.thick, MAZE.high).translate(0, -SUNK, 0)).toNonIndexed();
      planted.hedges.push(hedge.getAttribute('position').array as Float32Array);
      maker.shape('Box hedge', hedge, still);
    }
    const middle = maze.size / 2;
    const facing = Math.atan2(-(front.along[1] * inwards[0] + front.out[1] * inwards[1]), -(front.along[0] * inwards[0] + front.out[0] * inwards[1]));
    const kind = pick('maze middle', ['Basin fountain', 'Statue', 'Tiered fountain'] as const);
    const model = fitRound(kind, { width: kind === 'Statue' ? 0.8 : 1.8, height: 9 });
    add(model && { ...model, ...(kind === 'Statue' && { design: isHoused ? OF_THE_HOUSE : pick('maze figure', STATUE_FIGURES) }) }, place([middle, middle]), facing);
    if (kind === 'Statue') for (const x of [-0.95, 0.95]) add(fitBench(0.8), place([middle + x, middle]), facing + (x * Math.PI) / 1.9);
    // Roses over the way in.
    const arbour = fitRound('Rose arbour', { width: step - MAZE.thick + 0.06, height: 9 });
    add(arbour, place([maze.entry + 0.5, 0]), facing);
    const [corner, ahead, aside] = [[0, 0], [0, 1], [1, 0]].map((spot) => inPlan(...(place(spot as unknown as Point) as [number, number])));
    planted.maze = { maze, corner, right: [aside[0] - corner[0], aside[1] - corner[1]], up: [ahead[0] - corner[0], ahead[1] - corner[1]] };
  }

  /** Where an arbour stands already: neighbours share their paths. */
  const arched = new Set<string>();
  const arches = ({ paths, at }: Plot, name: string) => {
    // Over the paths to its left and right, which lead away from the castle. The same on both sides of the way in.
    for (const path of paths.slice(0, 2)) {
      const spot: Point = [path.at[0], at[1]];
      const key = spot.map((n) => n.toFixed(1)).join();
      if (arched.has(key) || chance(`arbour ${Math.abs(spot[0]).toFixed(1)} ${name.split(' ')[1]}`) > (isPalace ? 0.45 : 0.25)) continue;
      arched.add(key);
      if (approach && onRoad(approach, ...(inPlan(...(spot as [number, number])) as [number, number])).away < CLEAR_OF_ROAD) continue;
      add(fitRound('Rose arbour', { width: path.half[0] * 2 + 0.2, height: 9 }), spot, outwards);
    }
  };

  for (const plot of grounds.plots) {
    const { at: [u, v], half: [half], kind, beds, isCrossed } = plot;
    const before = new Map(maker.counts());
    // Plots alike on both sides of the way in are planted alike.
    const name = `${Math.abs(u).toFixed(1)} ${v.toFixed(1)}`;
    if (kind === 'maze') plantMaze(plot);
    else if (kind === 'beds') {
      const [edging, version] = [chance(`edging ${name}`) < 0.65 ? 'Box' as const : 'Stone' as const, Math.floor(chance(`planting ${name}`) * 4)];
      beds.forEach(({ at, half: [a, b] }, k) => {
        const model = fitFlowerBed({ width: 2 * a, depth: 2 * b }, edging, true);
        // Those across from each other are the same.
        add(model && { ...model, version: version + (k === 0 || k === 3 ? 0 : 1) }, at, outwards);
      });
      if (chance(`centre ${name}`) < 0.75) centrepiece(name, [u, v]);
      arches(plot, name);
    } else if (kind === 'knot garden') {
      const model = fitKnot(2 * beds[0].half[0], pick(`knot ${name}`, KNOT_PATTERNS), true);
      add(model && { ...model, version: Math.floor(chance(`planting ${name}`) * 2) }, [u, v], outwards);
      if (isPalace) for (const x of [-1, 1]) for (const y of [-1, 1]) topiaryAt(`corner ${name}`, [u + x * (half - 0.32), v + y * (half - 0.32)], 0.4);
      arches(plot, name);
    } else if (!isCrossed) {
      const roll = chance(`lawn ${name}`) - (isPalace ? 0.3 : 0);
      if (roll < 0.35) {
        for (const x of [-1, 1]) for (const y of [-1, 1]) topiaryAt(`corner ${name}`, [u + x * (half - 0.7), v + y * (half - 0.7)]);
        centrepiece(name, [u, v]);
      } else if (roll < 0.62) {
        for (const x of [-1, 1]) for (const y of [-1.5, -0.5, 0.5, 1.5]) roseAt(`row ${name} ${Math.abs(y)}`, [u + x * (half - 0.8), v + y * 1.1]);
        if (chance(`bench ${name}`) < 0.6) for (const y of [-1, 1]) add(fitBench(0.9), [u, v + y * (half - 0.7)], y < 0 ? outwards : outwards + Math.PI);
      }
    }
    const parts = [...maker.counts()].map(([material, to]): PlotPart => ({ material, from: before.get(material) ?? 0, to })).filter(({ from, to }) => to > from);
    const [x, y] = inPlan(u, v);
    if (parts.length) planted.plots.push({ kind, ball: [x, heightAt(x, y) + 0.5, -y, (half + 1) * Math.SQRT2], parts });
  }
  planted.meshes = maker.finish();
  for (const { light } of planted.meshes) for (let i = 3; i < light.length; i += 4) light[i] = Math.round(OPEN_SKY * 255);
  return planted;
}

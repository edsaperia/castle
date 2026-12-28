import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { DEMO_RECIPE, firstHeistPlan } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { propsOf } from '../src/castle/features';
import { fitBanquetTable } from '../src/fitting';
import { designsOf, sizesOf, type FurnitureKind } from '../src/furnitureFitting';
import type { HeistStop } from '../src/heist/ask';
import { byGreatness, dealLoot, greatPrizeOf, LOOT, PLACES_FOR_LOOT, setKindOf, spotOn } from '../src/heist/loot';
import { nameRooms } from '../src/heist/places';
import { writeAsk } from '../src/heist/writeAsk';
import { createMaterialLibrary } from '../src/materials/library';
import { GREAT_PRIZES, isGreatPrize, THING_SIZES, type ThingKind } from '../src/play/carry';
import { HOARDS, type Hoard } from '../src/recipe/recipe';
import { CASTLES } from '../src/campaign/castles';
import { altar } from '../src/props/church';
import { furniture } from '../src/props/furniture';
import { thingShape } from '../src/props/playThings';
import { banquetTable } from '../src/props/tables';

const library = createMaterialLibrary(5);
const PRIZES = (Object.keys(LOOT) as ThingKind[]).filter((kind): kind is Exclude<ThingKind, 'Crown'> => kind !== 'Crown');

describe('a heist’s loot', () => {
  const CASTLES_OWN = HOARDS.filter((hoard) => hoard !== 'mixed');
  /** What a heist asks for, as a castle deals it, for many seeds. */
  const dealt = (hoard: Hoard) => Array.from({ length: 200 }, (_, seed) => dealLoot(writeAsk(seed, { loot: 'everyRound' }), hoard, seed).stops);
  const thingsIn = (stops: readonly HeistStop[], round: number) => stops.flatMap((stop) => (stop.round === round && stop.thing ? [stop.thing] : []));

  it('is each castle’s own, with one crown among them all, and it is the last', () => {
    expect(CASTLES.map(({ recipe }) => recipe.hoard)).toEqual(CASTLES.map(({ id }) => id));
    expect(CASTLES_OWN).toEqual(CASTLES.map(({ id }) => id));
    expect(CASTLES_OWN.map((hoard) => greatPrizeOf(hoard, 1))).toEqual(GREAT_PRIZES);
    expect(GREAT_PRIZES.at(-1)).toBe('Crown');
    for (const hoard of CASTLES_OWN) {
      const kinds = new Set(dealt(hoard).flatMap((stops) => stops.flatMap(({ thing }) => thing ?? [])));
      for (const kind of kinds) expect(LOOT[kind]!.of, `${kind} in ${hoard}`).toBe(hoard);
      expect(kinds.size, hoard).toBeGreaterThanOrEqual(4);
    }
  });

  it('has a set of its own in each of the four larger castles, which is never dealt as a single thing', () => {
    expect(CASTLES_OWN.map(setKindOf)).toEqual([undefined, undefined, undefined, 'Scent bottle', 'Amber necklace', 'Star globe', 'Gold candlestick']);
    const sets = CASTLES_OWN.flatMap((hoard) => setKindOf(hoard) ?? []);
    for (const hoard of HOARDS) for (const stops of dealt(hoard)) expect(stops.some(({ thing }) => thing && sets.includes(thing)), hoard).toBe(false);
  });

  it('grows from castle to castle, by what each great prize weighs and the space it takes, and no thing has a number', () => {
    const [weights, sizes] = [GREAT_PRIZES.map((kind) => LOOT[kind]!.weight), GREAT_PRIZES.map((kind) => THING_SIZES[kind].height * THING_SIZES[kind].radius ** 2)];
    // The crown is the last of them for what it is, and is no heavier than can be worn.
    for (let i = 1; i < GREAT_PRIZES.length - 1; i++) {
      expect(weights[i], GREAT_PRIZES[i]).toBeGreaterThan(weights[i - 1]);
      expect(sizes[i], GREAT_PRIZES[i]).toBeGreaterThan(sizes[i - 1]);
    }
    const all = Object.values(LOOT);
    expect(all.some((one) => 'worth' in one)).toBe(false);
    expect(new Set(all.map(({ name }) => name)).size).toBe(all.length);
    expect((Object.keys(LOOT) as ThingKind[]).sort(byGreatness)[0]).toBe('Crown');
  });

  it.each(HOARDS)('has greater things in each round than in the round before, and no round is left with nothing: %s', (hoard) => {
    for (const stops of dealt(hoard)) {
      const [first, second, last] = [1, 2, 3].map((round) => thingsIn(stops, round));
      for (const own of [first, second, last]) expect(own.length).toBeGreaterThan(0);
      const isAfter = (later: readonly ThingKind[], sooner: readonly ThingKind[]) => later.every((a) => LOOT[a]!.isKeepsake || sooner.every((b) => byGreatness(a, b) < 0));
      expect([isAfter(second, first), isAfter(last, second)]).toEqual([true, true]);
      const kinds = stops.flatMap(({ thing }) => thing ?? []);
      expect(new Set(kinds).size).toBe(kinds.length);
      expect(kinds.filter(isGreatPrize)).toHaveLength(1);
      // What is nothing to anybody else is never the only thing beside the great prize.
      if (kinds.some((kind) => LOOT[kind]!.isKeepsake)) expect(last.length).toBeGreaterThan(2);
    }
  });

  it('in a castle that is nobody’s is drawn from all of them, and is never the crown', () => {
    const kinds = dealt('mixed').flatMap((stops) => stops.flatMap(({ thing }) => thing ?? []));
    expect(kinds).not.toContain('Crown');
    expect(new Set(kinds.filter(isGreatPrize)).size).toBe(GREAT_PRIZES.length - 1);
    expect(new Set(kinds.map((kind) => LOOT[kind]!.of)).size).toBe(CASTLES.length);
  });

  it('leaves the rooms that a heist asks for as they were', () => {
    for (let seed = 0; seed < 50; seed++) {
      const ask = writeAsk(seed);
      const bare = (stops: readonly HeistStop[]) => stops.map(({ thing: _, sort: __, ...rest }) => rest);
      expect(bare(dealLoot(ask, 'mousehold', seed).stops)).toEqual(bare(ask.stops));
    }
  });

  it.each(PRIZES)('has a shape of the size it says, standing on its foot: %s', (kind) => {
    const shape = thingShape(kind);
    shape.computeBoundingBox();
    const { min, max } = shape.boundingBox!;
    const { height, radius } = THING_SIZES[kind];
    expect(Math.abs(min.y)).toBeLessThan(0.002);
    expect(Math.abs(max.y - height)).toBeLessThan(0.015);
    expect(Math.max(max.x, -min.x, max.z, -min.z)).toBeLessThanOrEqual(radius * 1.25);
    // There is one of each, and a great prize is what a whole room is looked at for.
    expect(shape.getAttribute('position').count / 3).toBeLessThan(isGreatPrize(kind) ? 4000 : 1200);
  });
});

/** How high a piece's top is under a spot, by a ray from above. */
function heightAt(piece: THREE.Object3D, x: number, z: number): number | undefined {
  const ray = new THREE.Raycaster(new THREE.Vector3(x, 50, z), new THREE.Vector3(0, -1, 0));
  // Only for the flames, which always face the eye.
  ray.camera = new THREE.PerspectiveCamera();
  return ray.intersectObject(piece, true).find(({ object }) => object instanceof THREE.Mesh)?.point.y;
}

describe('where a prize stands', () => {
  /** Every piece that has a place for one, at each size and with each dressing it is made in. */
  const pieces = PLACES_FOR_LOOT.flatMap((name): { name: string; piece: () => THREE.Object3D; spot: ReturnType<typeof spotOn> }[] => {
    if (name === 'Altar') return [{ name, piece: () => altar(library), spot: spotOn({ kind: 'Altar', width: 1 }) }];
    if (name === 'Trestle table') {
      return [1.4, 2, 2.6, 3.2, 3.8].flatMap((length) => [1, 2].map((seed) => ({
        name: `${name}, ${fitBanquetTable({ width: 1.4, length })!.middles} middles, laid ${seed}`,
        piece: () => banquetTable(library, { width: 1.4, length }, { isLamp: false, seed })!, spot: spotOn({ kind: 'Trestle table', width: 0.4 }),
      })));
    }
    const kind = (['Work table', 'Reading table', 'Desk', 'Chess table', 'Vanity', 'Chest', 'Console table'] as FurnitureKind[]).find((one) => name.startsWith(one))!;
    const design = name.slice(kind.length + 1);
    expect(designsOf(kind)).toContain(design);
    return sizesOf(kind, design).map((size) => ({
      name: `${name}, ${size.width.toFixed(2)} wide`, piece: () => furniture(library, kind, { ...size, width: size.width + 1e-3 }, { design })!,
      spot: spotOn({ kind, width: size.width, furniture: { design, timber: 'oak', depth: size.depth } }),
    }));
  });

  it.each(pieces)('is flat and bare: $name', ({ piece, spot }) => {
    const made = piece();
    made.updateMatrixWorld(true);
    const { left, out, height } = spot!;
    // Wide enough for the foot of the smallest prizes; the widest reach over what is low beside them.
    for (const reach of [0, 0.02, 0.04]) {
      for (let k = 0; k < 8; k++) {
        const under = heightAt(made, left + Math.cos((k * Math.PI) / 4) * reach, out + Math.sin((k * Math.PI) / 4) * reach);
        expect(under, `${reach} away, towards ${k}`).toBeDefined();
        expect(Math.abs(under! - height), `${reach} away, towards ${k}`).toBeLessThan(0.008);
      }
    }
  });
});

describe('in a castle', () => {
  let dressed: DressedCastle;
  beforeAll(() => { dressed = dressCastle(firstHeistPlan(DEMO_RECIPE, 3)); }, 60_000);

  it('each prize stands on the top of a piece that is drawn there, on its bare side', () => {
    const pieces = propsOf(dressed).flatMap(({ props: { models, pieces: own } }) => own.map((piece) => ({ piece, model: models[piece.model] })));
    let sided = 0;
    for (const { room, source } of nameRooms(dressed).values()) {
      if (!source || isGreatPrize(source.kind)) continue;
      const { at: { x, y, z } } = source;
      const heights = pieces.filter(({ piece, model }) => piece.room === room && spotOn(model)).flatMap(({ piece, model }) => {
        const { kind, width, length, furniture: made } = model;
        const drawn = kind === 'Altar' ? altar(library) : kind === 'Trestle table' ? banquetTable(library, { width: 1.4, length: length + 0.8 }, { isLamp: false, seed: model.version + 1 })!
          : furniture(library, kind as FurnitureKind, { width: width + 1e-3, depth: made!.depth + 1e-3, height: length + 1e-3 }, { design: made!.design })!;
        // As the page places a piece: its front, which is +z as it is made, along its facing in plan.
        drawn.rotation.y = piece.facing + Math.PI / 2;
        drawn.position.set(piece.at[0], piece.at[2], -piece.at[1]);
        drawn.updateMatrixWorld(true);
        const height = heightAt(drawn, x, z);
        if (height !== undefined && spotOn(model)!.left !== 0) sided++;
        return height === undefined ? [] : [height];
      });
      expect(heights, `${source.kind} in ${room}`).toHaveLength(1);
      expect(Math.abs(heights[0] - y), `${source.kind} in ${room}`).toBeLessThan(0.008);
    }
    // Some of them are to one side of the middle.
    expect(sided).toBeGreaterThan(0);
  });
});

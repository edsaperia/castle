import { beforeAll, describe, expect, it } from 'vitest';
import { DEMO_RECIPE, firstPlan } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { chapelRooms } from '../src/castle/chapel';
import { designsFor } from '../src/castle/glassSheet';
import { GLASS_TIER } from '../src/castle/glassTiles';
import { housesOf } from '../src/materials/flags';
import { GLAZING_DESIGNS, GLAZING_TIERS, GLAZING_VERSIONS, glazingSheet, roundelSceneOf } from '../src/materials/glazing';
import { versionBox } from '../src/materials/sheet';
import type { Surface } from '../src/materials/surface';
import { USUAL_RECIPE } from './helpers/usualRecipe';

const NEW = ['Scene roundels', 'House arms', 'Vine borders', 'Plain quarries'] as const;

/** The mean difference of two same-sized pictures' colours, 0 to 255. */
function apart(a: Surface, b: Surface): number {
  let sum = 0;
  for (let i = 0; i < a.colour.length; i += 4) for (let c = 0; c < 3; c++) sum += Math.abs(a.colour[i + c] - b.colour[i + c]);
  return sum / (a.colour.length / 4) / 3;
}

/** One version's pixels out of a sheet. */
function versionOf(surface: Surface, sheet: { across: number; up: number }, version: number): number[] {
  const [left, bottom, w, h] = versionBox(sheet, version).map((v, k) => Math.round(v * (k % 2 ? surface.height : surface.width)));
  const out: number[] = [];
  for (let y = bottom; y < bottom + h; y++) for (let x = left; x < left + w; x++) out.push(...surface.colour.subarray((y * surface.width + x) * 4, (y * surface.width + x) * 4 + 3));
  return out;
}

describe('the new stained glass', () => {
  const sheets = new Map(GLAZING_DESIGNS.map((design) => [design, glazingSheet(design, 1)]));

  it('is the same again for the same seed', () => {
    for (const design of NEW) expect(apart(glazingSheet(design, 1).surface, sheets.get(design)!.surface), design).toBe(0);
  });

  it('looks like none of the other designs, and its versions are not all alike', () => {
    for (const design of NEW) {
      for (const other of GLAZING_DESIGNS) if (other !== design) expect(apart(sheets.get(design)!.surface, sheets.get(other)!.surface), `${design} and ${other}`).toBeGreaterThan(8);
      const { surface, ...sheet } = sheets.get(design)!;
      const versions = Array.from({ length: GLAZING_VERSIONS }, (_, k) => versionOf(surface, sheet, k).join());
      expect(new Set(versions).size, design).toBeGreaterThan(1);
    }
  });

  it('shares its roundels out among five scenes, one to a version in turn', () => {
    const scenes = Array.from({ length: GLAZING_VERSIONS }, (_, k) => roundelSceneOf(k));
    expect(new Set(scenes).size).toBe(5);
    // No two versions side by side in the sheet's order have the same scene.
    for (let k = 1; k < scenes.length; k++) expect(scenes[k]).not.toBe(scenes[k - 1]);
  });

  it("carries the castle's own arms in its arms window", () => {
    // Seeds 1 and 2 have first houses with different fields, so their shields differ. The shield is the middle of a panel:
    // 0.35 to 0.85 panel widths up and 0.2 either side of its middle, in a panel 192 pixels wide.
    const [one, two] = [housesOf(1)[0], housesOf(2)[0]];
    expect(one.field).not.toEqual(two.field);
    const [a, b] = [glazingSheet('House arms', 1, one).surface, glazingSheet('House arms', 1, two).surface];
    let [sum, count] = [0, 0];
    for (let y = Math.round(0.35 * 192); y < 0.85 * 192; y++) {
      for (let x = 96 - 38; x < 96 + 38; x++) {
        // The light through the glass, which is what is seen of it and what the light shafts carry.
        const i = (y * a.width + x) * 4;
        for (let c = 0; c < 3; c++) sum += Math.abs(a.glow![i + c] - b.glow![i + c]);
        count += 3;
      }
    }
    // The same shield under two seeds' arms with only the quarries' tints changing would differ by nothing here.
    expect(sum / count).toBeGreaterThan(15);
  });
});

describe("a castle's glass", () => {
  it('has one design of each tier, the richest first, the same for its seed', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const designs = designsFor(seed);
      expect(designsFor(seed)).toEqual(designs);
      designs.slice(0, 3).forEach((design, tier) => expect(GLAZING_TIERS[tier]).toContain(design));
      // And then the chapel's.
      expect(designs).toHaveLength(4);
      expect(designs[3]).toBe('Scene roundels');
    }
    // Over a few castles, more than one design of each tier comes up.
    for (const tier of [0, 1, 2]) expect(new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => designsFor(seed)[tier])).size, `tier ${tier}`).toBeGreaterThan(1);
  });

  // Built once, before the test, as other castle tests do (#69): two castles take a few seconds.
  let castles: DressedCastle[] = [];
  beforeAll(() => {
    castles = [dressCastle(firstPlan(DEMO_RECIPE, 1)), dressCastle(firstPlan({ ...USUAL_RECIPE, floors: 4, symmetry: 'mirror' }, 7))];
  }, 60_000);

  it('is richest in the halls and plainest in the passages', () => {
    for (const castle of castles) {
      const kinds = new Map(castle.plan.rooms.map(({ id, kind }) => [id, kind]));
      // The room first in line to be the chapel has the chapel's own design, the fourth.
      const chapel = chapelRooms(castle.plan, castle.storeys).candidates[0]?.id;
      const seen = new Set<string>();
      for (const { room, tile } of castle.windows) {
        const kind = kinds.get(room)!;
        const { design } = castle.glass[tile];
        expect(design, `${kind} ${room}`).toBe(room === chapel ? 3 : GLASS_TIER[kind] ?? 2);
        seen.add(kind);
      }
      // The demo's great hall and its passages are both glazed, so the test sees both ends.
      if (castle.plan.seed === 1) expect([...seen]).toEqual(expect.arrayContaining(['greatHall']));
    }
  });
});

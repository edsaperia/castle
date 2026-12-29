// Paints a castle's stained glass on to its one sheet, from the glazing and tracery of src/props/ (docs/FURNISHINGS.md).
import * as THREE from 'three';
import { houseOf } from '../houses';
import { housesOf, type Arms } from '../materials/flags';
import { GLAZING_TIERS, glazingSheet, type GlazingDesign } from '../materials/glazing';
import { deriveSeed } from '../materials/noise';
import type { Sheet } from '../materials/sheet';
import { glazeCells, lightPicture, type LightPicture } from '../props/glazedCells';
import { greatWindowPlan, lancetRowPlan, type WindowPlan } from '../props/windowPlans';
import type { Means } from '../recipe/recipe';
import { chanceOf } from './chance';
import { CHAPEL_DESIGN, DESIGNS_IN_A_CASTLE, SHEET, TILE, tilePlace, type GlassTile } from './glassTiles';

/** Drawn once and kept, for a sheet of glazing takes about a third of a second to paint. */
const glazings = new Map<string, Sheet>();
function glazing(design: GlazingDesign, seed: number, castleSeed?: number): Sheet {
  // Only the house's arms differ from castle to castle; every other design is shared by all.
  // The house's arms in their own window, and in a castle that is somebody's, theirs on the shields window too (#213).
  const isHouse = castleSeed !== undefined && (design === 'House arms' || (design === 'Shields' && houseOf(castleSeed) !== undefined));
  const arms: Arms | undefined = isHouse ? housesOf(castleSeed!)[design === 'Shields' ? 2 : 0] : undefined;
  const key = `${design} ${seed}${arms ? ` ${castleSeed} ${houseOf(castleSeed!) ?? ''}` : ''}`;
  if (!glazings.has(key)) glazings.set(key, glazingSheet(design, seed, arms));
  return glazings.get(key)!;
}

/** Paints the sheets of panes for some designs ahead of time. */
export const prepareGlazing = (designs: readonly GlazingDesign[], seed: number, castleSeed?: number): void => { for (const design of designs) glazing(design, seed, castleSeed); };

/** The designs a castle has, the same for the same seed: one of each tier, the richest first (`GLAZING_TIERS`). The poorest house has small plain panes and nothing else (#213). */
export function designsFor(castleSeed: number, means: Means = 'any'): GlazingDesign[] {
  if (means === 'poor') return Array.from({ length: DESIGNS_IN_A_CASTLE + 1 }, () => 'Plain quarries');
  const chance = chanceOf(castleSeed);
  // One of each tier, then the chapel's.
  return [...GLAZING_TIERS.slice(0, DESIGNS_IN_A_CASTLE).map((tier) => tier[Math.floor(chance(`design ${tier[0]}`) * tier.length)]), CHAPEL_DESIGN];
}

/** A tile's glass as light comes through it: black for stone and lead. Row 0 is its bottom row. */
export function paintTile({ shape, panels, design, version }: GlassTile, designs: readonly GlazingDesign[], librarySeed: number, castleSeed?: number): LightPicture {
  const plan: WindowPlan = shape === 'great'
    ? greatWindowPlan({ lights: 2, panels, width: 0, height: 0 }, 'Branching bars')
    : lancetRowPlan({ lights: 1, panels: Math.max(1, panels), width: 0.48, height: 0.16 + panels * 0.48 });
  const sheet = glazing(designs[design], librarySeed, castleSeed);
  const cells = glazeCells(plan, designs[design], deriveSeed(version * 7 + 1, `${shape} ${panels}`), sheet);
  // The hole in the wall is the edge of the glass, so the window's own surround is left out.
  const bounds = new THREE.Box2();
  if (shape === 'great') bounds.setFromPoints(plan.outline(plan.surround));
  else for (const { outline } of plan.openings) for (const p of outline(0)) bounds.expandByPoint(p);
  return lightPicture(cells, sheet, bounds, TILE.height);
}

/** One tile's picture by itself, for a light shaft. */
export function tileTexture({ width, height, pixels }: LightPicture): THREE.DataTexture {
  return finished(new THREE.DataTexture(new Uint8Array(pixels), width, height));
}

function finished(texture: THREE.DataTexture): THREE.DataTexture {
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/** The one sheet with all the pictures on it. */
export const glassSheetTexture = (pixels: Uint8Array<ArrayBuffer>): THREE.DataTexture => finished(new THREE.DataTexture(pixels, SHEET.width, SHEET.height));

/** Lays all the pictures out on one sheet, each drawn out to fill its tile. */
export function glassSheet(pictures: readonly LightPicture[]): Uint8Array<ArrayBuffer> {
  const pixels = new Uint8Array(SHEET.width * SHEET.height * 4);
  const words = new Uint32Array(pixels.buffer);
  pictures.forEach((picture, index) => {
    const [x0, y0] = tilePlace(index);
    const from = new Uint32Array(picture.pixels.buffer, picture.pixels.byteOffset, picture.width * picture.height);
    for (let y = 0; y < TILE.height; y++) {
      const row = Math.min(picture.height - 1, Math.floor(((y + 0.5) / TILE.height) * picture.height)) * picture.width;
      for (let x = 0; x < TILE.width; x++) {
        words[(y0 + y) * SHEET.width + x0 + x] = from[row + Math.min(picture.width - 1, Math.floor(((x + 0.5) / TILE.width) * picture.width))];
      }
    }
  });
  return pixels;
}

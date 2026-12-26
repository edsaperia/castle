import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { ARMOUR, fitDisplay, fitWeaponRack, SHIELD_BEFORE, SHIELD_FORMS, WEAPONS, type Display } from '../src/armsFitting';
import { ARMS_STUFFS, armsSheet, shieldBox, stuffBox } from '../src/materials/arms';
import { HOUSES, housesOf, type PictureBox } from '../src/materials/flags';
import { cross } from '../src/materials/heraldry';
import { createMaterialLibrary } from '../src/materials/library';
import type { Colour, Surface } from '../src/materials/surface';
import { suitOfArmour, wallArms, weaponRack } from '../src/props/arms';
import { FINE_WORK } from '../src/props/sheetWork';
import { propBounds } from '../src/props/parts';

const library = createMaterialLibrary(5);
const ANY = { width: 9, height: 9 };
const DISPLAYS: Display[] = [
  ...SHIELD_FORMS.map((shield): Display => ({ kind: 'Shield', shield })),
  ...WEAPONS.flatMap((weapon): Display[] => [{ kind: 'Weapon', weapon }, { kind: 'Crossed weapons', weapon, shield: SHIELD_BEFORE[weapon] }]),
  { kind: 'Trophy', weapon: 'Sword', shield: 'Round shield' }, { kind: 'Trophy', weapon: 'Spear', shield: 'Heater shield' },
];
const meshes = (piece: THREE.Group) => piece.children as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[];
const triangles = (piece: THREE.Group, isFine: boolean) => meshes(piece).filter(({ name }) => (name === FINE_WORK) === isFine).reduce((sum, { geometry }) => sum + geometry.getAttribute('position').count / 3, 0);

describe('arms', () => {
  let made: [string, THREE.Group, { width: number; height: number }][];
  // The sheet of a seed takes a moment to paint, and is then shared by all of them.
  beforeAll(() => {
    made = DISPLAYS.map((display) => [JSON.stringify(display), wallArms(library, ANY, display)!, fitDisplay(ANY, display)!]);
    for (const width of [0.5, 1.2]) made.push([`rack ${width}`, weaponRack(library, { width, height: 1.2 })!, fitWeaponRack({ width, height: 1.2 })!]);
    made.push(['armour', suitOfArmour(library), ARMOUR]);
  });

  it('are as large as they were fitted, with their feet at 0 and their backs to the wall', () => {
    for (const [name, piece, { width, height }] of made) {
      const { min, max } = propBounds(piece);
      expect(max.x - min.x, name).toBeCloseTo(width, 2);
      expect(max.y - min.y, name).toBeCloseTo(height, 2);
      expect((min.x + max.x) / 2, name).toBeCloseTo(0, 2);
      expect(min.y, name).toBeCloseTo(0, 2);
      expect(min.z, name).toBeGreaterThan(-1e-6);
      // No deeper than a bookshelf, 0.15, but for the armour on its stand.
      expect(max.z, name).toBeLessThanOrEqual((name === 'armour' ? ARMOUR.depth : 0.15) + 1e-6);
    }
  });

  it('are each one draw, and one more of fine work for close by, of one shared picture', () => {
    const materials = new Set<THREE.Material>();
    for (const [name, piece] of made) {
      expect(meshes(piece).map((mesh) => mesh.name), name).toEqual([piece.name, FINE_WORK]);
      for (const { material } of meshes(piece)) materials.add(material);
      const most = name === 'armour' ? 1500 : name.startsWith('rack') || name.includes('Trophy') ? 1000 : 600;
      expect(triangles(piece, false), name).toBeLessThan(most);
    }
    expect(materials.size).toBe(1);
  });

  it('show only the pictures meant for them', () => {
    const boxes: PictureBox[] = [...ARMS_STUFFS.map(stuffBox), ...Array.from({ length: HOUSES }, (_, house) => [shieldBox('tall', house), shieldBox('round', house)]).flat()];
    const isIn = (u: number, v: number, [left, bottom, width, height]: PictureBox) => u > left - 1e-5 && u < left + width + 1e-5 && v > bottom - 1e-5 && v < bottom + height + 1e-5;
    for (const [name, piece] of made) {
      for (const { geometry } of meshes(piece)) {
        const uv = geometry.getAttribute('uv');
        let wrong = 0;
        for (let i = 0; i < uv.count; i += 3) if (!boxes.some((one) => [0, 1, 2].every((k) => isIn(uv.getX(i + k), uv.getY(i + k), one)))) wrong++;
        expect(wrong, name).toBe(0);
      }
    }
  });

  it('carry another house’s arms when asked, on the same shape', () => {
    const [own, guest] = [0, 2].map((house) => meshes(wallArms(library, ANY, { kind: 'Shield', shield: 'Kite shield' }, { house })!)[0].geometry);
    expect(guest.getAttribute('position').array).toEqual(own.getAttribute('position').array);
    expect(guest.getAttribute('uv').array).not.toEqual(own.getAttribute('uv').array);
  });

  it('face outwards all over a shield', () => {
    for (const shield of SHIELD_FORMS) {
      const position = meshes(wallArms(library, ANY, { kind: 'Shield', shield })!)[0].geometry.getAttribute('position');
      const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
      let inward = 0;
      for (let i = 0; i < position.count; i += 3) {
        a.fromBufferAttribute(position, i);
        const middle = a.clone().add(b.fromBufferAttribute(position, i + 1)).add(c.fromBufferAttribute(position, i + 2)).divideScalar(3);
        const facing = b.sub(a).cross(c.sub(a));
        // Out from the middle of its back: the front of it, and its edge all round.
        const { height } = fitDisplay(ANY, { kind: 'Shield', shield })!;
        if (facing.length() > 1e-9 && facing.normalize().dot(middle.sub(new THREE.Vector3(0, height / 2, 0)).normalize()) < -0.05) inward++;
      }
      expect(inward, shield).toBe(0);
    }
  });
});

describe('the sheet of a castle’s arms', () => {
  const plain = { width: 128, height: 128, pixels: new Uint8Array(128 * 128 * 4).fill(120) };
  const FIELDS: Colour[] = [[200, 0, 0], [0, 160, 0], [0, 0, 200]];
  let sheet: Surface;
  beforeAll(() => {
    const houses = housesOf(1).map((arms, i) => ({ ...arms, field: FIELDS[i], metal: [250, 250, 250] as Colour, figure: cross, division: 'plain' as const }));
    sheet = armsSheet(1, { iron: plain, timber: plain, gilding: plain }, houses);
  });
  const at = ([left, bottom, width, height]: PictureBox, across: number, up: number) => {
    const i = (Math.floor((bottom + height * up) * sheet.height) * sheet.width + Math.floor((left + width * across) * sheet.width)) * 4;
    return [...sheet.colour.slice(i, i + 3)];
  };
  const strongest = (colour: number[]) => colour.indexOf(Math.max(...colour));

  it('has each house’s field and figure, upright on tall shields and in the quarters of round ones', () => {
    for (let house = 0; house < HOUSES; house++) {
      const [tall, round] = [shieldBox('tall', house), shieldBox('round', house)];
      // A corner of the field; the middle of the large figure, a quarter of the way down; and a round shield's middle.
      expect(strongest(at(tall, 0.06, 0.94)), `field ${house}`).toBe(house);
      expect(Math.min(...at(tall, 0.5, 0.745))).toBeGreaterThan(150);
      expect(strongest(at(round, 0.5, 0.5))).toBe(house);
      for (const [across, up] of [[0.29, 0.29], [0.71, 0.29], [0.29, 0.71], [0.71, 0.71]]) expect(Math.min(...at(round, across, up))).toBeGreaterThan(150);
    }
  });

  it('is the same for the same seed', () => {
    const again = (seed: number) => armsSheet(seed, { iron: plain, timber: plain, gilding: plain }).colour;
    expect(again(3)).toEqual(again(3));
    expect(again(3)).not.toEqual(again(4));
  });
});

/**
 * The sizes of shields, weapons and the ways they are shown on a wall, and what fits a wall. Plain numbers in grid units
 * (2 m), so that a floor plan can ask without drawing anything (docs/ARMS.md). `src/props/arms.ts` makes them.
 */
import { fitRow, type Wall } from './fitting';
import { metres } from './scale';

export const SHIELD_FORMS = ['Heater shield', 'Round shield', 'Kite shield'] as const;
export type ShieldForm = (typeof SHIELD_FORMS)[number];
export const SHIELDS: Record<ShieldForm, Wall> = {
  'Heater shield': { width: metres(0.6), height: metres(0.72) },
  'Round shield': { width: metres(0.64), height: metres(0.64) },
  'Kite shield': { width: metres(0.56), height: metres(1.12) },
};

export const WEAPONS = ['Sword', 'Axe', 'Mace', 'Spear', 'Halberd'] as const;
export type Weapon = (typeof WEAPONS)[number];
export const WEAPON_LENGTHS: Record<Weapon, number> = { Sword: metres(1.24), Axe: metres(0.96), Mace: metres(0.9), Spear: metres(2), Halberd: metres(2) };
/** A sword's cross-guard: its width, and its middle's height over the pommel's foot. */
export const GUARD = { width: metres(0.24), up: metres(0.26) } as const;
/** The radius of its pommel. */
export const POMMEL = metres(0.028);
/** How far the head of an axe or halberd reaches from the middle of its shaft, before and behind, how much less at the ends of its curved edge, and how high it is there: from the top down. */
export const AXE_HEAD = { edge: metres(0.2), curve: metres(0.035), top: metres(0.02), foot: metres(0.3), back: metres(0.05) } as const;
export const HALBERD_HEAD = { edge: metres(0.19), curve: metres(0.03), top: metres(0.32), foot: metres(0.6), back: metres(0.14), spike: metres(0.45) } as const;
/** How far a mace's flanges stand out from its middle, and what share of that at their ends. */
export const MACE_HEAD = { out: metres(0.075), neck: 0.35, top: metres(0.05), foot: metres(0.2) } as const;
/** Half the width of a spear's head, and of any shaft at its foot. */
export const SPEAR_HEAD = { out: metres(0.045), up: metres(0.24) } as const;
export const SHAFT = metres(0.017);

/** A curved cutting edge, from its foot up. */
export const curvedEdge = ({ edge, curve, top: high, foot: low }: { edge: number; curve: number; top: number; foot: number }, top: number) =>
  Array.from({ length: 7 }, (_, k) => [edge - curve * (k / 3 - 1) ** 2, top - low + ((low - high) * k) / 6] as const);

/** The corners of a weapon's outline, from the middle of its length: across it, with its edge to +x, and up it. */
export function weaponCorners(weapon: Weapon): readonly (readonly [number, number])[] {
  const [top, foot] = [WEAPON_LENGTHS[weapon] / 2, -WEAPON_LENGTHS[weapon] / 2];
  const ends = [[0, top], [SHAFT, foot], [-SHAFT, foot]] as const;
  switch (weapon) {
    // Round its pommel, a ball, in eighths of a turn.
    case 'Sword': return [[0, top], ...Array.from({ length: 5 }, (_, k) => [-POMMEL * Math.cos((k * Math.PI) / 4), foot + POMMEL * (1 - Math.sin((k * Math.PI) / 4))] as const), [GUARD.width / 2, foot + GUARD.up], [-GUARD.width / 2, foot + GUARD.up]];
    case 'Axe': return [...ends, [SHAFT, top], [-SHAFT, top], ...curvedEdge(AXE_HEAD, top), [-AXE_HEAD.back, top - metres(0.1)]];
    case 'Halberd': return [...ends, ...curvedEdge(HALBERD_HEAD, top), [-HALBERD_HEAD.back, top - HALBERD_HEAD.spike]];
    case 'Mace': {
      // Each flange is widest halfway up.
      const [middle, neck] = [top - (MACE_HEAD.top + MACE_HEAD.foot) / 2, MACE_HEAD.out * MACE_HEAD.neck];
      return [...ends, [MACE_HEAD.out, middle], [-MACE_HEAD.out, middle], [neck, top - MACE_HEAD.top], [-neck, top - MACE_HEAD.top]];
    }
    case 'Spear': return [...ends, [SPEAR_HEAD.out, top - SPEAR_HEAD.up], [-SPEAR_HEAD.out, top - SPEAR_HEAD.up]];
  }
}

/** The form of the shield that a pair of weapons is crossed behind: one that leaves their heads in sight. */
export const SHIELD_BEFORE: Record<Weapon, ShieldForm> = { Sword: 'Heater shield', Axe: 'Round shield', Mace: 'Round shield', Spear: 'Kite shield', Halberd: 'Heater shield' };

/** How weapons are shown: one by itself, a pair crossed behind a shield, or a fan of three pairs behind one, called a trophy. */
export type Display =
  | { kind: 'Shield'; shield: ShieldForm }
  | { kind: 'Weapon'; weapon: Weapon }
  | { kind: 'Crossed weapons'; shield: ShieldForm; weapon: Weapon }
  | { kind: 'Trophy'; shield: ShieldForm; weapon: 'Sword' | 'Spear' };

/** A weapon in a display: how far it leans to its right from upright, in radians, whether its edge is turned to the left, and which is before which. */
export interface PlacedWeapon { weapon: Weapon; lean: number; isTurned: boolean; layer: number }

/** A shield before crossed swords, axes or maces is made this much smaller, to show more of them. */
const SMALLER = 0.8;
/** How large a display's shield is, as a share of its form's own size. */
export const shieldScale = (display: Display): number => (display.kind === 'Crossed weapons' && WEAPON_LENGTHS[display.weapon] < 0.7 ? SMALLER : 1);

const degrees = (angle: number) => (angle * Math.PI) / 180;
/** What stands between the pairs of a trophy. */
const BETWEEN = { Sword: 'Axe', Spear: 'Halberd' } as const;

/** Every pair crosses at the middle of the shield, each edge outward. */
export function weaponsOf(display: Display): PlacedWeapon[] {
  if (display.kind === 'Shield') return [];
  if (display.kind === 'Weapon') return [{ weapon: display.weapon, lean: 0, isTurned: false, layer: 0 }];
  const { weapon } = display;
  const pairs: [Weapon, number][] = display.kind === 'Trophy'
    ? [[display.weapon, 72], [BETWEEN[display.weapon], 46], [display.weapon, 20]]
    // Long shafts stand steeper, to go on a narrower wall.
    : [[weapon, WEAPON_LENGTHS[weapon] > 0.7 ? 30 : 43]];
  return pairs.flatMap(([own, lean], i) => [1, -1].map((way, k): PlacedWeapon => ({ weapon: own, lean: degrees(lean) * way, isTurned: way < 0, layer: i * 2 + k })));
}

/** The box round a display, from the middle of its shield or weapon. */
export function displayBounds(display: Display): { left: number; right: number; foot: number; top: number } {
  const points = weaponsOf(display).flatMap(({ weapon, lean, isTurned }) => weaponCorners(weapon).map(([across, up]) => {
    const x = isTurned ? -across : across;
    return [x * Math.cos(lean) + up * Math.sin(lean), up * Math.cos(lean) - x * Math.sin(lean)] as const;
  }));
  if (display.kind !== 'Weapon') {
    const { width, height } = SHIELDS[display.shield];
    const half = shieldScale(display) / 2;
    points.push([-width * half, -height * half], [width * half, height * half]);
  }
  const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)];
  return { left: Math.min(...xs), right: Math.max(...xs), foot: Math.min(...ys), top: Math.max(...ys) };
}

/** The size of a display, if it goes on a wall. */
export function fitDisplay(wall: Wall, display: Display): Wall | undefined {
  const { left, right, foot, top } = displayBounds(display);
  const size = { width: right - left, height: top - foot };
  return size.width <= wall.width + 1e-6 && size.height <= wall.height + 1e-6 ? size : undefined;
}

/** A rack for spears and halberds: its two posts together, the room each weapon has, and how far it stands out. */
export const WEAPON_RACK = { ends: metres(0.16), unit: metres(0.24), fewest: 3, most: 9, foot: metres(0.08), depth: metres(0.29) } as const;
export interface WeaponRackFit extends Wall { weapons: number }

export function fitWeaponRack(wall: Wall): WeaponRackFit | undefined {
  const { ends, unit, fewest, most, foot } = WEAPON_RACK;
  const height = foot + WEAPON_LENGTHS.Spear;
  const across = height <= wall.height + 1e-6 ? fitRow(wall.width, { ends, unit, fewest, most }) : undefined;
  return across && { weapons: across.repeats, width: across.size, height };
}

/** A suit of armour on its stand, its hands on its sword. */
export const ARMOUR = { width: metres(0.72), depth: metres(0.56), height: metres(1.91) } as const;

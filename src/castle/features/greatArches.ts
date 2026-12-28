// Blocks of rooms carried on great arches over open space: the vaults under them and the piers they stand on.
import type { GreatArch } from '../../floorplan/floorPlan';
import type { Point } from '../../grid/grid';
import { feature, type Building, type Vault } from '../feature';
import { HALF_BAND, vaultFacets } from '../greatVaults';
import { CAPITAL_FLARE, frameOf, pier, shaft } from '../halfWall';
import { FLOOR, FOOTING, PIER } from '../measures';
import { footAt } from '../overChannel';
import { isBuilt, pointKey } from '../storeys';
import { shapeOfArch } from '../vaultBays';
import { coresAt, drawRib, vaultRibs, wideHead, type VaultRib } from '../vaultRibs';
import { abacusReach, compoundPier, GREAT_PILLAR, shaftReach, shaftsIn, WIDE_SHAFTS } from '../compoundPier';

/** The pillars of the great arches, free and against walls, by their arch's first cell, and the ribs over them (#303). */
export interface GreatArches {
  pillars: { arch: string; at: Point; reach: number; abacus: number; springer: number }[];
  ribs: (VaultRib & { arch: string })[];
}

declare module '../feature' {
  interface Made { 'great arches': GreatArches }
}

export const greatArches = feature({
  name: 'great arches',

  vaults({ storeys }) {
    const { plan } = storeys;
    const found: Vault[] = [];
    for (const arch of plan.arches) {
      if (arch.over === 'hall') continue;
      const { rows, bays, springing, top, widest } = shapeOfArch(storeys, arch);
      const facets = bays.flatMap(({ a, b, isEnd }) => vaultFacets(rows, a, b, isEnd, springing, top, widest));
      found.push({ floor: arch.floor - 1, cells: arch.cells, facets });
    }
    return found;
  },

  make(castle) {
    const { storeys } = castle;
    const made: GreatArches = { pillars: [], ribs: [] };
    for (const arch of storeys.plan.arches) {
      if (arch.over === 'hall') continue;
      const { rows, bays, linesA, linesB, isAlongA, springing } = shapeOfArch(storeys, arch);
      // The great piers that are compound pillars, by place, and the half piers, whose shafts the ribs start over too.
      const free = new Set<string>();
      const halves = new Set<string>();
      /** Where each half pier stands, by its key. */
      const halfAt = new Map<string, Point>();
      for (const { at, from } of arch.piers) {
        const isAgainstWall = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4)
          .some((turn) => isBuilt(storeys.at(from, storeys.cellAt(at[0] + Math.cos(turn) * 0.1, at[1] + Math.sin(turn) * 0.1))));
        if (isAgainstWall) {
          halfPier(castle, at, arch, springing);
          halves.add(pointKey(at));
          halfAt.set(pointKey(at), at);
        } else if (compoundGreatPier(castle, at, (from - 1) * FLOOR, springing)) free.add(pointKey(at));
        else greatPier(castle, at, (from - 1) * FLOOR, springing, HALF_BAND);
      }
      // Ribs under its creases and its arches, from the shafts of its free pillars.
      const own = new Set(arch.cells);
      const facets = castle.undersideAt(arch.floor - 1, arch.cells[0]) ?? [];
      const [ends, across] = isAlongA ? [linesA, linesB] : [linesB, linesA];
      for (const s of [ends[0], ends.at(-1)!]) {
        for (const t of across) {
          const [a, b] = isAlongA ? [s, t] : [t, s];
          const at: Point = [rows.a[0] * a + rows.b[0] * b, rows.a[1] * a + rows.b[1] * b];
          halfPier(castle, at, arch, springing);
          halves.add(pointKey(at));
          halfAt.set(pointKey(at), at);
        }
      }
      // A rib starts over the half pier's own shaft, half its breadth out from the line it stands on.
      const coreAt = coresAt([...[...free].map((key) => ({ at: arch.piers.find(({ at }) => pointKey(at) === key)!.at, core: shaftReach(GREAT_PILLAR) })), ...[...halves].map((key) => ({ at: halfAt.get(key)!, core: PIER / 2 }))]);
      for (const rib of vaultRibs(rows, bays, facets, springing, (p) => own.has(storeys.cellAt(...p) ?? ''), coreAt)) {
        const [x, y] = rib.line[Math.floor(rib.line.length / 2)];
        drawRib(castle.outsideAt([x, y]), rib);
        made.ribs.push({ ...rib, arch: arch.cells[0] });
      }
      const head = wideHead(springing);
      for (const key of free) made.pillars.push({ arch: arch.cells[0], at: arch.piers.find(({ at }) => pointKey(at) === key)!.at, reach: abacusReach(GREAT_PILLAR), abacus: head.abacus, springer: head.springer });
      for (const key of halves) made.pillars.push({ arch: arch.cells[0], at: halfAt.get(key)!, reach: PIER + CAPITAL_FLARE, abacus: head.abacus, springer: head.springer });
    }
    return made;
  },
});

/** A pier against a wall, at an arch's end or beside it, down to whatever is the first to carry it. */
function halfPier(castle: Building, at: Point, { cells, floor }: GreatArch, springing: number) {
  const { storeys } = castle;
  const open = (on: number) => Array.from({ length: 12 }, (_, i) => ((i + 0.5) / 6) * Math.PI)
    .some((turn) => { const beside = storeys.cellAt(at[0] + Math.cos(turn) * PIER, at[1] + Math.sin(turn) * PIER); return beside !== undefined && cells.includes(beside) && !isBuilt(storeys.at(on, beside)); });
  let low = floor - 1;
  while (low > 1 && open(low - 1)) low--;
  // No thicker than the walls' own piers, foot and all, to leave the ways beside it clear.
  greatPier(castle, at, (low - 1) * FLOOR, springing, PIER, false);
  // No banner hangs over it.
  for (const id of cells) {
    for (const { from, to } of storeys.cells.get(id)!.sides) {
      const isStart = pointKey(from) === pointKey(at);
      if (!isStart && pointKey(to) !== pointKey(at)) continue;
      const { at: along, length } = frameOf(from, to, 0);
      const [[fx, fy], [tx, ty]] = isStart ? [along(0, 0, 0), along(0.35, 0, 0)] : [along(length - 0.35, 0, 0), along(length, 0, 0)];
      castle.takeWall({ from: [fx, fy], to: [tx, ty], low: (low - 1) * FLOOR, high: springing });
    }
  }
}

/** The part of a pier's profile between two heights. */
function between(profile: readonly (readonly [number, number])[], low: number, high: number): [number, number][] {
  const radiusAt = (z: number) => {
    const i = Math.max(1, profile.findIndex(([, height]) => height >= z));
    const [[r, from], [s, to]] = [profile[i - 1], profile[i]];
    return to - from < 1e-9 ? s : r + ((s - r) * (z - from)) / (to - from);
  };
  const [first, last] = [profile[0][1], profile.at(-1)![1]];
  const inside = profile.filter(([, z]) => z >= low && z <= high).map(([r, z]): [number, number] => [r, z]);
  return [...(low > first ? [[radiusAt(low), low] as [number, number]] : []), ...inside, ...(high < last ? [[radiusAt(high), high] as [number, number]] : [])];
}

/**
 * A compound pillar for a great pier that stands free in the open all the way up, on ground that needs no deep footing,
 * with a shaft under each arch and each crease of the vaults over it. Whether it was one.
 */
function compoundGreatPier(castle: Building, at: Point, foot: number, top: number): boolean {
  const { storeys } = castle;
  const depth = foot === 0 ? footAt(storeys, at) : 0;
  if (depth > FOOTING) return false;
  const reach = GREAT_PILLAR.plinth + 0.02;
  for (let floor = Math.floor(foot / FLOOR + 0.01) + 1; (floor - 1) * FLOOR < top; floor++) {
    const beside = Array.from({ length: 12 }, (_, i) => (i / 12) * 2 * Math.PI).some((turn) => isBuilt(storeys.at(floor, storeys.cellAt(at[0] + Math.cos(turn) * reach, at[1] + Math.sin(turn) * reach))));
    if (beside) return false;
  }
  if (foot === 0) castle.standOnGround(at);
  const whole = { at, from: 0, to: 2 * Math.PI };
  // Under the feet of the ribs, which start on its shafts at the springing.
  const head = wideHead(top);
  compoundPier(castle.outsideAt(at), whole, GREAT_PILLAR, { base: foot, hasFoot: true, head: head.abacus - foot, springer: head.springer - foot, sink: depth }, shaftsIn(whole, WIDE_SHAFTS, head.abacus - foot));
  return true;
}

/** A great pier, but for the parts of it that would stand inside a room beside it. */
function greatPier(castle: Building, at: Point, foot: number, top: number, radius: number, hasBase = true) {
  const { storeys } = castle;
  if (foot === 0) castle.standOnGround(at);
  // In a river it goes down to the bed.
  const depth = foot === 0 ? footAt(storeys, at) : 0;
  // Its abacus under the feet of the ribs that start on it, and a springer on that up to the vault (heads.ts).
  const head = wideHead(top);
  const own: [number, number][] = [...shaft(radius, 0, head.abacus - foot).slice(0, -1), [radius + CAPITAL_FLARE - 0.01, head.abacus - foot], [radius + CAPITAL_FLARE - 0.01, head.springer - foot + 0.02], [0, head.springer - foot + 0.02]];
  const [below, above] = hasBase ? [radius + 0.05, own] : [radius, [[radius, 0] as [number, number], ...own.slice(3)]];
  const profile = [...(foot === 0 ? [[below, -depth] as const] : []), ...above].map(([r, z]) => [r, z + foot] as const);
  const WEDGES = 12;
  if (depth > FOOTING) pier(castle.outsideAt(at), 'Carved stone', { at, from: 0, to: 2 * Math.PI }, 0, between(profile, -depth, 0));
  for (let floor = Math.floor(foot / FLOOR + 0.01) + 1; (floor - 1) * FLOOR < top; floor++) {
    const part = between(profile, floor > 1 ? (floor - 1) * FLOOR : depth > FOOTING ? 0 : -FOOTING, floor * FLOOR);
    for (let i = 0; i < WEDGES; i++) {
      const [from, to] = [(i / WEDGES) * 2 * Math.PI, ((i + 1) / WEDGES) * 2 * Math.PI];
      const beside = storeys.cellAt(at[0] + Math.cos((from + to) / 2) * radius, at[1] + Math.sin((from + to) / 2) * radius);
      if (!isBuilt(storeys.at(floor, beside))) pier(castle.outsideAt(at), 'Carved stone', { at, from, to }, 0, part);
    }
  }
}

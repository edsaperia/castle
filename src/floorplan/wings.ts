import type { Rng } from '../rng';
import { AIR, FREE, type Building } from './building';
import { wallSide } from './layOutRound';
import type { Walls } from './walls';

/**
 * Builds up the ranges along the inside of the wall, each side by itself: in a castle whose wings are free, the last
 * thing before they are filled. The core is left as it is, and so is the air under a bridge.
 */
export function raiseWings(building: Building, walls: Walls, core: ReadonlySet<number>, rng: Rng): void {
  const { lattice, mainFloors: floors } = building;
  const walk = Math.max(...walls.curtain) + 1;
  const wings = [0, 1, 2, 3].map(() => ({
    depth: 1 + Math.floor(rng() * 3),
    height: Math.min(floors, Math.max(walk, Math.round(floors * (0.25 + 0.5 * rng())))),
  }));
  for (let cell = 0; cell < lattice.count; cell++) {
    if (!building.inside[cell] || walls.curtain[cell] || walls.bailey[cell] || core.has(cell) || building.spanFrom[cell]) continue;
    const { depth, height } = wings[wallSide(lattice.a(cell), lattice.b(cell))];
    if (walls.depth[cell] > walls.ringInset + 1 + depth) continue;
    let top = height;
    for (let floor = 1; floor <= floors; floor++) {
      const owner = building.owner[floor][cell];
      if (owner >= 0 && building.rooms[owner].kind === 'bridge') top = Math.min(top, floor - 2);
    }
    if (top <= building.height[cell]) continue;
    building.height[cell] = top;
    // A wing over a gorge stands on piers from the ground floor up.
    if (building.channel[cell] && building.lowest === 1 && building.owner[1][cell] === AIR) building.owner[1][cell] = FREE;
  }
}

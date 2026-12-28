import type { DressedCastle } from '../../src/castle/dressCastle';
import type { Machine } from '../../src/machines/machine';

/** The machines that a castle's recipe asked for: all but its high bridges, which any heist's castle can have. */
export function askedMachines({ machines, drawnBridges }: Pick<DressedCastle, 'machines' | 'drawnBridges'>): Machine[] {
  const bridges = new Set(drawnBridges.map(({ name }) => name));
  return machines.filter(({ name }) => !bridges.has(name));
}

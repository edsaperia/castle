// The iron bed that a clock's wheels stand on (docs/MACHINES.md): a table of wrought iron, with a plate along its front
// and a cage behind that for the axles. The wheels are the machine's own parts (`machineParts.ts`).
import { box, Joinery, type Order } from './furnitureWork';

/** In metres: how high the plate is, how thick the bars are, how far out from the wall the cage and the plate begin and end, and how high the axle of the great wheel is. The plate is as deep as Mouse’s clockwork, which stands on it. */
export const FRAME = { plate: 0.72, thick: 0.05, cage: [0.05, 0.36], bed: [0.39, 0.79], bearing: 1.44 } as const;

export function clockFrame({ width, height }: Order): Joinery {
  const work = new Joinery();
  const { thick, plate, cage, bed: [near, far], bearing } = FRAME;
  const end = width / 2 - thick / 2;
  for (const x of [-end, end]) {
    for (const z of cage) work.solid('iron', box(thick, height, thick, x, height / 2, z));
    work.solid('iron', box(thick, plate - thick, thick, x, (plate - thick) / 2, far - thick / 2));
    for (const z of [...cage, far - thick / 2]) work.solid('iron', box(thick * 1.8, 0.03, thick * 1.8, x * 0.985, 0.015, z));
    work.solid('iron', box(thick, thick, far - thick, x, plate - thick / 2 - 0.012, far / 2 + thick / 2));
    work.solid('iron', box(thick, thick, cage[1] - cage[0], x, height - thick / 2, (cage[0] + cage[1]) / 2));
  }
  // The plate, for the wheels that lie flat, and what the axles of the others run in.
  work.solid('iron', box(width, 0.012, far - near, 0, plate - 0.006, (near + far) / 2));
  for (const z of cage) for (const y of [plate, bearing, bearing + 0.6, height - thick / 2]) work.solid('iron', box(width - thick, thick * 0.8, thick * 0.6, 0, y, z));
  for (const z of [cage[0], far - thick / 2]) work.solid('iron', box(width - thick, thick * 0.7, thick * 0.6, 0, 0.16, z));
  return work;
}

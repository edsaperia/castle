// The machines of the castle being walked in, going: their drawing (the `machines` feature's view) sets them here and moves
// them on, and whatever works them, sounds them or mends them finds them here.
import type { MachineRun } from './run';

/** How fast they go beside the clock on the wall: 0 while the page holds everything still, as it does for a playtest. */
let pace = 1;
export const setMachinesPace = (to: number): void => { pace = to; };
export const machinesPace = (): number => pace;

let current: { readonly dressed: object; readonly runs: readonly MachineRun[] } | undefined;
export const setMachinesInPlay = (dressed: object, runs: readonly MachineRun[] | undefined): void => {
  if (runs) current = { dressed, runs };
  else if (current?.dressed === dressed) current = undefined;
};
export const machinesInPlay = (dressed: object): readonly MachineRun[] => (current?.dressed === dressed ? current.runs : []);
/** Lets go again whatever has been shut since the castle was made, and puts back on it whatever was taken off, for a heist that begins anew. */
export function openAgain(dressed: object): void {
  for (const run of machinesInPlay(dressed)) for (const { id, fault } of run.machine.parts) {
    if (fault !== 'shut' && run.faultOf(id) === 'shut') run.mend(id);
    run.bare(id, false);
  }
}

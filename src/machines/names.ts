// The machines a castle's recipe can ask for (docs/MACHINES.md): one for each castle of the campaign, the lift's star clock by itself, and all of them.
export const MACHINE_NAMES = ['spit', 'clock', 'treadwheel', 'waterworks', 'mill', 'lift', 'star clock'] as const;
export type MachineName = (typeof MACHINE_NAMES)[number];
export type MachineChoice = MachineName | 'none' | 'all';

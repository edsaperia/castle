// The machines a castle can have, each in a file of its own beside this one: a new one needs that file and one line here
// (docs/MACHINES.md).
import type { Machine } from '../../machines/machine';
import type { MachineChoice, MachineName } from '../../machines/names';
import type { Building } from '../feature';
import { mill } from './mill';
import { treadwheel } from './treadwheel';
import { waterworks } from './waterworks';

export interface MachineMaker {
  /** What a recipe asks for it by. */
  readonly name: MachineName;
  /** The machine laid in this castle, or nothing where it has no space. It may add stone. */
  make(castle: Building): Machine | undefined;
}

export const MAKERS: readonly MachineMaker[] = [treadwheel, waterworks, mill];

export const makersOf = (asked: MachineChoice): readonly MachineMaker[] => MAKERS.filter(({ name }) => asked === 'all' || asked === name);

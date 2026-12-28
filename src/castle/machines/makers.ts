// The machines a castle can have, each in a file of its own beside this one: a new one needs that file and one line here
// (docs/MACHINES.md).
import type { Machine } from '../../machines/machine';
import type { MachineChoice, MachineName } from '../../machines/names';
import type { MachineRun } from '../../machines/run';
import type { Building } from '../feature';
import type { Storeys } from '../storeys';
import { clock } from './clock';
import { lift } from './lift';
import { mill } from './mill';
import { spit } from './spit';
import { starClock } from './starClock';
import { treadwheel } from './treadwheel';
import { waterworks } from './waterworks';

export interface MachineMaker {
  /** What a recipe asks for it by. */
  readonly name: MachineName;
  /** Another machine that it comes with, where a recipe asks for that one. */
  readonly goesWith?: MachineName;
  /** The machine laid in this castle, or nothing where it has no space. It may add stone. */
  make(castle: Building): Machine | undefined;
  /**
   * Whether the plan has a place for it, told before the castle is dressed (#350): `make` finds it there unless what furnishes
   * the castle stands in all of it. Planning a heist's castle asks this to keep its machine, which spares dressing it.
   */
  canBe?(storeys: Storeys): boolean;
  /** What it does by itself besides going round, such as striking the hour: asked once for each castle, and then told of the time that passes. */
  tends?(run: MachineRun): (seconds: number) => void;
}

export const MAKERS: readonly MachineMaker[] = [clock, treadwheel, waterworks, mill, spit, lift, starClock];

export const makersOf = (asked: MachineChoice): readonly MachineMaker[] => MAKERS.filter(({ name, goesWith }) => asked === 'all' || asked === name || asked === goesWith);

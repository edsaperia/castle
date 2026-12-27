import { buffersIn } from './packed';
import { takeHouses, type namedHouses } from '../houses';
import { TASKS, type TaskName } from './tasks';

/** One of `TASKS` to do, and what to call the answer. */
export interface Order { id: number; task: TaskName; order: unknown; /** Whose castles are whose, as the page knows it. */ houses: ReturnType<typeof namedHouses> }
/** `seconds` is how long the task took, without its wait for the thread. */
export type Answer = { id: number; result: unknown; seconds: number } | { id: number; refusal: string };

self.addEventListener('message', ({ data: { id, task, order, houses } }: MessageEvent<Order>) => {
  const began = performance.now();
  takeHouses(houses);
  try {
    const result = (TASKS[task] as (order: unknown) => unknown)(order);
    // Given away, not copied: a task must not keep anything that is in its result.
    self.postMessage({ id, result, seconds: (performance.now() - began) / 1000 } satisfies Answer, { transfer: [...buffersIn(result)] });
  } catch (error) {
    self.postMessage({ id, refusal: (error as Error).message } satisfies Answer);
  }
});

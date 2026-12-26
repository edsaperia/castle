import { setPaintStyle, type Style } from '../style';
import { buffersIn } from './packed';
import { TASKS, type TaskName } from './tasks';

/** One of `TASKS` to do, and what to call the answer, and the style to paint in (`src/style.ts`). */
export interface Order { id: number; task: TaskName; order: unknown; style: Style }
/** `seconds` is how long the task took, without its wait for the thread. */
export type Answer = { id: number; result: unknown; seconds: number } | { id: number; refusal: string };

self.addEventListener('message', ({ data: { id, task, order, style } }: MessageEvent<Order>) => {
  const began = performance.now();
  try {
    setPaintStyle(style);
    const result = (TASKS[task] as (order: unknown) => unknown)(order);
    // Given away, not copied: a task must not keep anything that is in its result.
    self.postMessage({ id, result, seconds: (performance.now() - began) / 1000 } satisfies Answer, { transfer: [...buffersIn(result)] });
  } catch (error) {
    self.postMessage({ id, refusal: (error as Error).message } satisfies Answer);
  }
});

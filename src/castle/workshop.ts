// Other threads that make the slow parts of a castle, so that the page never stands still while they do.
import type { OrderFor, ResultOf, TaskName } from './tasks';
import type { Answer, Order } from './worker';

/** Which thread does what. Each keeps what it can use again, so the same work always goes to the same one. */
const THREAD: Record<TaskName, number> = { blueprint: 0, stone: 0, materials: 1, furnishings: 1, glass: 2, land: 3 };

export interface Workshop {
  /** Does one of the tasks. It fails with the reason as the task gives it. */
  make<N extends TaskName>(task: N, order: OrderFor<N>): Promise<ResultOf<N>>;
}

export function createWorkshop(): Workshop {
  const threads: Worker[] = [];
  const waiting = new Map<number, { resolve(result: never): void; reject(error: Error): void }>();
  let last = 0;

  function thread(which: number): Worker {
    if (!threads[which]) {
      const worker = threads[which] = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
      worker.addEventListener('message', ({ data }: MessageEvent<Answer>) => {
        const { resolve, reject } = waiting.get(data.id)!;
        waiting.delete(data.id);
        if ('refusal' in data) reject(new Error(data.refusal));
        else resolve(data.result as never);
      });
      worker.addEventListener('error', ({ message }) => {
        for (const { reject } of waiting.values()) reject(new Error(message || 'The browser stopped the work.'));
        waiting.clear();
      });
    }
    return threads[which];
  }

  return {
    make: (task, order) => new Promise((resolve, reject) => {
      waiting.set(++last, { resolve, reject });
      thread(THREAD[task]).postMessage({ id: last, task, order } satisfies Order);
    }),
  };
}

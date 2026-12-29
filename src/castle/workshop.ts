// Other threads that make the slow parts of a castle, so that the page never stands still while they do.
import { buffersIn } from './packed';
import type { OrderFor, ResultOf, TaskName } from './tasks';
import { namedHouses } from '../houses';
import type { Answer, Order } from './worker';

/**
 * Which thread does what, unless it is asked for on another. Each keeps what it can use again, so the same work always
 * goes to the same one. All of a castle waits for its stone, so thread 0 does nothing else.
 */
const THREAD: Record<TaskName, number> = {
  plan: 0, stone: 0, materials: 1, lend: 1, furnishings: 1, glass: 2, plants: 2, flowers: 2, climbers: 2, paint: 3, terrain: 3, land: 3, level: 3,
};

export interface Asked {
  thread?: number;
  /** Whether what the order holds is given away and not copied, for the page has no more use for it. */
  isGiven?: boolean;
}

export interface Workshop {
  /** Does one of the tasks. It fails with the reason as the task gives it. */
  make<N extends TaskName>(task: N, order: OrderFor<N>, asked?: Asked): Promise<ResultOf<N>>;
  /**
   * Lets threads go that have nothing to do, or those of `which` that have not, with all that they have painted and kept.
   * The next order for one of them starts it anew, with nothing.
   */
  letGo(which?: readonly number[]): void;
  /** The tasks done so far and the seconds each took on its thread, in the order they were finished. */
  readonly took: readonly { task: TaskName; seconds: number }[];
}

export function createWorkshop(): Workshop {
  const threads: Worker[] = [];
  const took: { task: TaskName; seconds: number }[] = [];
  const waiting = new Map<number, { task: TaskName; which: number; resolve(result: never): void; reject(error: Error): void }>();
  let last = 0;

  /** Tells everyone who waits for a thread that it has failed, and lets it go: the next order starts another. */
  function giveUp(which: number, worker: Worker, why: string) {
    if (threads[which] !== worker) return;
    worker.terminate();
    delete threads[which];
    for (const [id, order] of waiting) {
      if (order.which !== which) continue;
      waiting.delete(id);
      order.reject(new Error(why));
    }
  }

  function thread(which: number): Worker {
    if (!threads[which]) {
      const worker = threads[which] = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
      worker.addEventListener('message', ({ data }: MessageEvent<Answer>) => {
        const { task, resolve, reject } = waiting.get(data.id)!;
        waiting.delete(data.id);
        if ('refusal' in data) reject(new Error(data.refusal));
        else {
          took.push({ task, seconds: data.seconds });
          resolve(data.result as never);
        }
      });
      // An error with no message is a script that could not be loaded or read.
      worker.addEventListener('error', ({ message }) => giveUp(which, worker, message || 'The browser stopped the work.'));
      worker.addEventListener('messageerror', () => giveUp(which, worker, 'The browser lost the finished work between two threads.'));
    }
    return threads[which];
  }

  return {
    took,
    letGo(which = [...threads.keys()]) {
      for (const one of which) {
        if ([...waiting.values()].some((order) => order.which === one)) continue;
        threads[one]?.terminate();
        delete threads[one];
      }
    },
    make: (task, order, { thread: which = THREAD[task], isGiven = false } = {}) => new Promise((resolve, reject) => {
      // If the browser refuses the thread or the order, that is the reason this fails.
      const worker = thread(which);
      worker.postMessage({ id: ++last, task, order, houses: namedHouses() } satisfies Order, isGiven ? [...buffersIn(order)] : []);
      waiting.set(last, { task, which, resolve, reject });
    }),
  };
}

// The page's side of its other threads, with a stand-in for the browser's threads that fails when it is told to.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createWorkshop } from '../src/castle/workshop';

class Thread extends EventTarget {
  static all: Thread[] = [];
  static refuses = false;
  isStopped = false;
  orders: { id: number; task: string }[] = [];
  constructor() {
    super();
    if (Thread.refuses) throw new Error('No more threads.');
    Thread.all.push(this);
  }
  postMessage(order: { id: number; task: string }) { this.orders.push(order); }
  terminate() { this.isStopped = true; }
  tell(type: string, more: object = {}) { this.dispatchEvent(Object.assign(new Event(type), more)); }
}
beforeEach(() => {
  [Thread.all, Thread.refuses] = [[], false];
  vi.stubGlobal('Worker', Thread);
});
afterEach(() => vi.unstubAllGlobals());

const outcome = (work: Promise<unknown>) => work.then((result) => ({ result }), (error: Error) => ({ failed: error.message }));
/** What has come of some work so far, without waiting for work that hangs. */
const soFar = (work: Promise<unknown>) => Promise.race([work, new Promise((resolve) => setImmediate(resolve, 'nothing yet'))]);
const land = { recipe: {} as never, plan: {} as never };
const stone = { recipe: {} as never, seed: 1 };

it('hands on the reason that a task gives', async () => {
  const work = outcome(createWorkshop().make('land', land));
  Thread.all[0].tell('message', { data: { id: 1, refusal: 'No land there.' } });
  expect(await soFar(work)).toEqual({ failed: 'No land there.' });
});

it('fails, and does not hang, when finished work cannot be read on this side', async () => {
  const work = outcome(createWorkshop().make('land', land));
  Thread.all[0].tell('messageerror');
  expect(await soFar(work)).toEqual({ failed: 'The browser lost the finished work between two threads.' });
});

it('fails all that waits for a thread that cannot start, and gives the next order to a new one', async () => {
  const workshop = createWorkshop();
  const work = [outcome(workshop.make('land', land)), outcome(workshop.make('land', land))];
  Thread.all[0].tell('error', { message: '' });
  expect(await soFar(Promise.all(work))).toEqual([{ failed: 'The browser stopped the work.' }, { failed: 'The browser stopped the work.' }]);
  const again = outcome(workshop.make('land', land));
  expect(Thread.all.map(({ isStopped }) => isStopped)).toEqual([true, false]);
  Thread.all[1].tell('message', { data: { id: Thread.all[1].orders[0].id, result: 'land' } });
  expect(await soFar(again)).toEqual({ result: 'land' });
  expect(workshop.took.map(({ task }) => task)).toEqual(['land']);
});

it('leaves the other threads at work when one fails', async () => {
  const workshop = createWorkshop();
  const [lost, kept] = [outcome(workshop.make('land', land)), outcome(workshop.make('stone', stone))];
  Thread.all[0].tell('error', { message: 'Out of memory' });
  Thread.all[1].tell('message', { data: { id: Thread.all[1].orders[0].id, result: 'stone' } });
  expect(await soFar(Promise.all([lost, kept]))).toEqual([{ failed: 'Out of memory' }, { result: 'stone' }]);
});

it('fails when the browser gives no more threads', async () => {
  Thread.refuses = true;
  expect(await soFar(outcome(createWorkshop().make('land', land)))).toEqual({ failed: 'No more threads.' });
});

it('lets go the threads that have nothing to do, and never one at work', async () => {
  const workshop = createWorkshop();
  const [made, waited] = [outcome(workshop.make('land', land)), outcome(workshop.make('stone', stone))];
  Thread.all[0].tell('message', { data: { id: Thread.all[0].orders[0].id, result: 'land' } });
  expect(await soFar(made)).toEqual({ result: 'land' });
  workshop.letGo();
  expect(Thread.all.map(({ isStopped }) => isStopped)).toEqual([true, false]);
  Thread.all[1].tell('message', { data: { id: Thread.all[1].orders[0].id, result: 'stone' } });
  expect(await soFar(waited)).toEqual({ result: 'stone' });
  // Asked for more, it begins again; and only those that are named are let go.
  const again = outcome(workshop.make('land', land));
  Thread.all[2].tell('message', { data: { id: Thread.all[2].orders[0].id, result: 'more land' } });
  expect(await soFar(again)).toEqual({ result: 'more land' });
  workshop.letGo([0]);
  expect(Thread.all.map(({ isStopped }) => isStopped)).toEqual([true, true, false]);
});

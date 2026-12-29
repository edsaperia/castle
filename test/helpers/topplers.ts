// A player of Dog's topple for the checks: it walks to each thing that stands the wrong way and turns it, then to the first
// of the run, and rams it, all through what the stick and its arrows ask for. It holds on to nothing outside itself, so
// that it can be played in the page too.
interface Page { evaluate<Given>(act: (given: Given) => void, given: Given): Promise<void> }

/* eslint-disable */
export function toppler(run: any): (seconds: number) => { right: number; up: number; press: boolean; isHeld: boolean; deeds?: Map<string, any> } {
  const STICK = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  const { hall } = run.laid;
  const next = (square: number, way: number) => {
    const [column, row] = [square % hall.width + STICK[way][0], Math.floor(square / hall.width) + STICK[way][1]];
    return column < 0 || row < 0 || column >= hall.width || row >= hall.height || !hall.open[row * hall.width + column] ? -1 : row * hall.width + column;
  };
  const stands = (square: number) => run.pieces.some((one: any) => one.square === square && !one.isDown);
  /** The first step towards any of some squares, -1 if she is on one, or undefined if there is no way. */
  const towards = (goals: number[]): number | undefined => {
    if (goals.includes(run.dog)) return -1;
    const queue: [number, number][] = [[run.dog, -1]];
    const seen = new Set([run.dog]);
    for (const [square, first] of queue) for (const way of [0, 1, 2, 3]) {
      const to = next(square, way);
      if (to < 0 || seen.has(to) || stands(to)) continue;
      seen.add(to);
      const step = first < 0 ? way : first;
      if (goals.includes(to)) return step;
      queue.push([to, step]);
    }
    return undefined;
  };
  /** One of its arrows down: only one that is there. */
  const down = (id: string, isPressed: boolean) => {
    if (!run.arrows.some((one: any) => one.id === id)) throw new Error(`no arrow to ${id}`);
    return new Map([[id, { isPressed, isHeld: true }]]);
  };
  let waits = 0;
  let isWinding = false;
  let plan: any;
  return (seconds) => {
    const nothing = { right: 0, up: 0, press: false, isHeld: false };
    if (run.burstAt !== undefined || run.moving || (run.falling && !run.falling.isOver)) return nothing;
    if (isWinding) {
      if (run.force >= 2) { isWinding = false; return nothing; }
      return { ...nothing, deeds: down('ram', false) };
    }
    if ((waits -= seconds) > 0 || run.turning) return nothing;
    plan ??= run.solution();
    const off = plan.run.find(({ piece, way }: any) => run.pieces[piece].way !== way);
    const own = run.pieces[(off ?? plan.run[0]).piece];
    // Beside one to be turned, on any side; behind the one to be rammed.
    const sides = [0, 1, 2, 3].filter((way) => off || way === plan.ram).map((way) => ({ way, square: next(own.square, (way + 2) % 4) })).filter(({ square }) => square >= 0);
    const step = towards(sides.map(({ square }) => square));
    if (step === undefined) throw new Error('no way there');
    if (step >= 0) return { ...nothing, right: STICK[step][0], up: STICK[step][1] };
    const { way } = sides.find(({ square }) => square === run.dog)!;
    const [right, up] = STICK[way];
    if (run.facing !== way) return { ...nothing, right, up };
    waits = 0.4;
    if (off) return { ...nothing, right, up, deeds: down('turn', true) };
    isWinding = true;
    return { ...nothing, right, up, deeds: down('ram', true) };
  };
}

/** Plays the one under way in the page to its end. */
export const playToppleOut = (page: Page): Promise<void> => page.evaluate((source: string) => {
  const { playing } = (window as any).castleChecks.minigames;
  const asks = new Function(`return (${source})`)()(playing.run);
  const tick = playing.tick;
  playing.tick = (seconds: number) => tick.call(playing, seconds, asks(seconds));
}, toppler.toString());

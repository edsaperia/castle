// Plays Dog's push that is under way in the castle's page to its end, by its best solution, through what the stick and the
// arrows on its things ask for: for the browser checks. It walks with the stick, and pushes and pulls by the arrows there are.
interface Page { evaluate(act: () => void): Promise<void> }

export const playPushOut = (page: Page): Promise<void> => page.evaluate(() => {
  const { playing } = (window as any).castleChecks.minigames;
  const { run } = playing;
  const tick = playing.tick;
  const STICK = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  let steps: { way: number; holding: boolean }[] = run.solution();
  let at = 0;
  playing.tick = (seconds: number) => {
    const asked = { right: 0, up: 0, press: false, isHeld: false };
    const next = steps[at];
    if (next && !run.moving && run.result === undefined) {
      const [right, up] = STICK[next.way];
      const arrow = run.arrows.find(({ kind, way }: any) => (next.holding ? kind === 'pull' && way === (next.way + 2) % 4 : kind === 'push' && way === next.way));
      if (next.holding && !arrow) throw new Error('no arrow to pull it by');
      Object.assign(asked, arrow ? { deeds: new Map([[arrow.id, { isPressed: true, isHeld: true }]]) } : { right, up });
      at++;
    }
    tick.call(playing, seconds, asked);
    // A step that was blocked after all: the way is found again from where the dog is.
    if (!run.moving && at > 0 && steps[at - 1] && run.happenings.at(-1)?.kind === 'blocked') [steps, at] = [run.solution(), 0];
  };
});

/**
 * The same for Dog's push on the castle's own cells: its best way from where the dog is, through the stick pointed at each
 * next cell as the picture has it, and the arrow of a sack held meanwhile, and of a crate pressed.
 */
export const playCellsOut = (page: Page): Promise<void> => page.evaluate(() => {
  const { playing } = (window as any).castleChecks.minigames;
  const { run, floor } = playing;
  const tick = playing.tick;
  const { cells } = run.board;
  let steps: { to: number; holding?: number }[] = run.solution();
  let at = 0;
  /** The stick pointed from the dog's cell to another, as the picture has right and up. */
  const toward = (cell: number) => {
    const here = cells[run.state.dog];
    const [dx, dz] = [cells[cell].x - here.x, cells[cell].z - here.z];
    const [right, up] = [dx * floor.right.x + dz * floor.right.z, dx * floor.away.x + dz * floor.away.z];
    const length = Math.hypot(right, up) || 1;
    return { right: right / length, up: up / length };
  };
  playing.tick = (seconds: number) => {
    let asked: Record<string, unknown> = { right: 0, up: 0, press: false, isHeld: false };
    const next = steps[at];
    if (next && !run.moving && run.result === undefined && run.took >= run.time) {
      const arrow = run.arrows.find(({ kind, cell }: any) => (next.holding !== undefined ? kind === 'pull' && cell === next.holding : kind === 'push' && cell === next.to));
      if (next.holding !== undefined && !arrow) throw new Error('no arrow to pull it by');
      asked = { ...asked, ...(next.holding === undefined && arrow ? {} : toward(next.to)), ...(arrow && { deeds: new Map([[arrow.id, { isPressed: true, isHeld: true }]]) }) };
    }
    const wasMoving = run.moving;
    tick.call(playing, seconds, asked);
    // On to the next once this step is under way; a step that was blocked after all, and the way is found again.
    if (next && !wasMoving && run.moving?.to.dog === next.to) at++;
    else if (next && !run.moving && run.happenings.at(-1)?.kind === 'blocked') [steps, at] = [run.solution(), 0];
  };
});

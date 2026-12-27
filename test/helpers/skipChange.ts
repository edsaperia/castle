// For the browser checks: past whatever is shown between two scenes of a heist, or at its end (src/heist/scenes/), a shot at a
// time; and a whole beat played by putting the player where its way ends, further in at an offer between rounds.
export const skipChange = (page: any): Promise<unknown> => page.waitForFunction(() => {
  const { scenes, heist, opening } = (window as any).castleChecks;
  // The end's plan is held until the table is there.
  if (opening.stage === 'home') return true;
  if (scenes.isPlaying) scenes.skip();
  return !scenes.isPlaying && !heist.isCutting;
}, null, { timeout: 90_000, polling: 300 });

/** Until beat `i` is over. A minigame on the way is left to the caller, and ends the wait. An offer before it is gone deeper at, unless it `staysAtOffer`. */
export const playBeat = async (page: any, i: number, staysAtOffer = false): Promise<'over' | 'minigame'> => (await page.waitForFunction(([i, staysAtOffer]: [number, boolean]) => {
  const { scenes, heist, minigames, castle, placePlayer } = (window as any).castleChecks;
  if (minigames.isPlaying) return 'minigame';
  if (scenes.isPlaying) return void scenes.skip();
  if (heist.isCutting) return undefined;
  if (heist.offer && staysAtOffer) return 'over';
  if (heist.offer) {
    // A room at a time, for the way is taken by the rooms walked through.
    const deeper = heist.offerWays?.deeper;
    if (!deeper) return undefined;
    if (deeper.at > 0 && deeper.at === deeper.segments.length - 1) {
      const { x, y, z } = heist.offerWays.deeperAt;
      return void placePlayer(x, y + 0.02, z);
    }
    const { room, floor } = deeper.segments[Math.min(deeper.segments.length - 1, deeper.at + 1)];
    const { storeys } = castle().dressed;
    const [x, y] = storeys.cells.get(storeys.plan.rooms.find(({ id }: { id: string }) => id === room).cells[0]).centre;
    placePlayer(x, (floor - 1) * 2 + 0.02, -y, 0);
    return undefined;
  }
  if (heist.clock.beat > i || heist.clock.state === 'done') return 'over';
  const { x, y, z } = heist.endOf(i);
  placePlayer(x, y + 0.02, z);
  return undefined;
}, [i, staysAtOffer], { timeout: 90_000, polling: 300 })).jsonValue();

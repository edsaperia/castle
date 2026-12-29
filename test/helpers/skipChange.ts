// For the browser checks: past whatever is shown between two scenes of a heist, or at its end (src/heist/scenes/), a shot at a
// time; and a whole beat played by putting the player where its way ends, further in at an offer between rounds.
export const skipChange = (page: any): Promise<unknown> => page.waitForFunction(() => {
  const { scenes, heist, opening } = (window as any).castleChecks;
  // The end's plan is held until the table is there.
  if (opening.stage === 'home') return true;
  // An offer answered by a press waits for it.
  if (scenes.isAsking) return true;
  if (scenes.isPlaying) scenes.skip();
  return !scenes.isPlaying && !heist.isCutting;
}, null, { timeout: 90_000, polling: 300 });

/** Until beat `i` is over. A minigame on the way is left to the caller, and ends the wait. An offer before it is gone deeper at, unless it `staysAtOffer`. */
export const playBeat = async (page: any, i: number, staysAtOffer = false): Promise<'over' | 'minigame'> => (await page.waitForFunction(([i, staysAtOffer]: [number, boolean]) => {
  const { scenes, heist, minigames, castle, placePlayer } = (window as any).castleChecks;
  if (minigames.isPlaying) return 'minigame';
  // By a press on the plan, or where the page is told so, by walking.
  if (scenes.isAsking) return staysAtOffer ? 'over' : void scenes.answer('deeper');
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
  // There already, with something to press is being pressed (pressDeeds.ts): they stay where they stand.
  if ((window as any).castleChecks.deeds().some(({ deed }: any) => deed.key === 'KeyE')) return undefined;
  const { x, y, z } = heist.endOf(i);
  placePlayer(x, y + 0.02, z);
  return undefined;
}, [i, staysAtOffer], { timeout: 90_000, polling: 300 })).jsonValue();

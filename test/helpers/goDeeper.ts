// For the browser checks: where the crew is offered to leave or go deeper, the player is put in one room of the way deeper after
// another until it is taken. Says whether there was an offer.
export async function goDeeper(page: any): Promise<boolean> {
  const isOffered = () => page.evaluate(() => (window as any).castleChecks.heist.offer !== undefined) as Promise<boolean>;
  if (!await isOffered()) return false;
  if (await page.evaluate(() => (window as any).castleChecks.scenes.isAsking)) {
    await page.tap('.offer-answer[data-answer=deeper]');
    await page.waitForFunction(() => (window as any).castleChecks.heist.offer === undefined, null, { timeout: 30_000 });
    return true;
  }
  await page.waitForFunction(() => (window as any).castleChecks.heist.offerWays?.deeper, null, { timeout: 30_000 });
  const rooms = await page.evaluate(() => (window as any).castleChecks.heist.offerWays.deeper.segments) as { room: string; floor: number }[];
  for (let k = 1; k < rooms.length && await isOffered(); k++) {
    await page.evaluate(({ room, floor }: { room: string; floor: number }) => {
      const { castle, placePlayer } = (window as any).castleChecks;
      const { storeys } = castle().dressed;
      const [x, y] = storeys.cells.get(storeys.plan.rooms.find(({ id }: { id: string }) => id === room).cells[0]).centre;
      placePlayer(x, (floor - 1) * 2 + 0.02, -y, 0);
    }, rooms[k]);
    await page.waitForFunction((k: number) => { const { heist } = (window as any).castleChecks; return heist.offer === undefined || heist.offerWays.deeper.at >= k; }, k, { timeout: 30_000 });
  }
  // Where the way out goes on through all of the way deeper, it is taken by stopping at its end.
  if (await isOffered()) {
    await page.evaluate(() => { const { heist, placePlayer } = (window as any).castleChecks; const end = heist.offerWays?.deeperAt; if (end) placePlayer(end.x, end.y + 0.02, end.z); });
    await page.waitForFunction(() => (window as any).castleChecks.heist.offer === undefined, null, { timeout: 30_000 });
  }
  return true;
}

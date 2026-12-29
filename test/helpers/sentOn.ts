// For the browser checks that ask a castle for a minigame by the address (`?heist&try=<name>`): a castle that has no place
// for it sends the page on to the next seed (`another()` in src/heist/tried.ts, which marks the address `looked=`), and
// making two castles may not fit in a check's time on a slow machine. So it is told at once, and plainly, as a failure that
// names the castle it came to: the seed the check asks for has drifted, and wants mending.

interface Page { waitForFunction(act: () => unknown, arg: null, options: { timeout: number }): Promise<unknown>; url(): string }

/** Waits until the heist is under way, or the page has been sent on to another castle, which fails. */
export async function untilBegunHere(page: Page, timeout = 120_000): Promise<void> {
  await page.waitForFunction(() => (window as any).castleChecks?.heist?.clock?.state === 'running' || new URLSearchParams(location.search).has('looked'), null, { timeout });
  const address = new URL(page.url()).searchParams;
  const looked = address.get('looked');
  if (looked) throw new Error(`sent on to castle ${address.get('seed')}, ${looked} after the one asked for, which has no place for ${address.get('try')}: give the check a seed that has it`);
}

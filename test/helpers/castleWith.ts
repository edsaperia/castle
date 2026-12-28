/**
 * Opens a heist in the first of these castles whose plan has what a check is about, for a castle changes whenever a rule
 * that makes it does: `has` is asked of `heist`, as "heist.plan.darks". What a plan has is placed while it waits, so each
 * castle is given a while after its plan is made. It tells which it is, and says so where that is not the first.
 */
export async function castleWith(page: any, addressOf: (seed: number) => string, seeds: readonly number[], has: string, seconds = 45): Promise<number> {
  const asked = (words: string, timeout: number) => page.waitForFunction((words: string) => new Function('heist', `return ${words}`)((window as any).castleChecks?.heist), words, { timeout, polling: 200 });
  for (const seed of seeds) {
    await page.goto(addressOf(seed));
    await asked('heist?.plan?.beats.length', 300_000);
    if (!await asked(has, seconds * 1000).then(() => true, () => false)) continue;
    if (seed !== seeds[0]) console.log(`--  castle ${seeds.slice(0, seeds.indexOf(seed)).join(', ')} has it no more (${has}): castle ${seed} is taken`);
    return seed;
  }
  throw new Error(`none of castles ${seeds.join(', ')} has it: ${has}`);
}

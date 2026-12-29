// The gaoler who can be woken, in a real Chromium (docs/heist/jail.md, *A gaoler who can be woken*):
//   node test/browser/gaoler.ts [folder for a picture]
// In Belfry Crag whoever runs by his table is warned, has him stir and then wake, and is had up, which takes 12 s off the
// countdown; in Mousehold he only stirs. GitHub runs it (docs/CHECKS.md). It needs a global Playwright, as `offline.ts`.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { pressDeeds } from '../helpers/pressDeeds.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const limit = { timeout: 180_000 };
const outDir = mkdtempSync(join(tmpdir(), 'castle-gaoler-'));
await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4393, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
for (const [castle, seed, wakes] of [['belfry-crag', 202, true], ['mousehold', 1, false]] as const) {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, serviceWorkers: 'block' });
  await pressDeeds(page);
  const errors: string[] = [];
  page.on('pageerror', (error: Error) => errors.push(error.message));
  await page.goto(`http://localhost:4393/castle/?castle=${castle}&heist&tavern=no&seed=${seed}&slack=300`);
  await page.waitForFunction(() => (window as any).castleChecks?.heist.plan && document.querySelector<HTMLElement>('#view')!.dataset.furnished, null, limit);
  await page.evaluate(() => {
    (window as any).told = [];
    addEventListener('heist-says', (event) => { const { words } = (event as CustomEvent).detail; if (words) (window as any).told.push(words); });
    (window as any).said = [];
    setInterval(() => { const { last } = (window as any).castleChecks.narrator.voice; if (last && last !== (window as any).said.at(-1)) (window as any).said.push(last); }, 50);
  });
  // A press lets sound out.
  await page.mouse.click(422, 200);
  await page.waitForFunction(() => (window as any).castleChecks.narrator.voice.canBeHeard, null, limit);
  // Up to the beat of the jail.
  await page.waitForFunction(() => {
    const { heist, scenes, minigames, placePlayer } = (window as any).castleChecks;
    if (heist.plan.beats[heist.clock.beat]?.friend && heist.plan.beats[heist.clock.beat].friend.by === 'keys' && !heist.isCutting) return true;
    // By the keys on their hook, wherever Mouse would pick the lock or Bat fly for them: it is the gaoler that is looked at.
    for (const beat of heist.plan.beats) { delete beat.game; if (beat.friend) beat.friend.by = 'keys'; }
    if (scenes.isPlaying) scenes.skip();
    if (scenes.isPlaying || heist.isCutting || minigames.isPlaying) return false;
    const { x, y, z } = heist.endOf(heist.clock.beat);
    placePlayer(x, y + 0.02, z);
    return false;
  }, null, { ...limit, polling: 300 });
  // Two metres or three from him, with space to run to and fro.
  await page.evaluate(() => {
    const { castle, placePlayer } = (window as any).castleChecks;
    const { level, dungeon: { gaoler, room }, dressed: { storeys } } = castle();
    const { cells } = storeys.plan.rooms.find(({ id }: any) => id === room);
    for (let k = 0; k < 24; k++) for (const far of [1, 1.3, 1.6]) {
      const [x, z] = [gaoler.x + Math.cos((k / 12) * Math.PI) * far, gaoler.z + Math.sin((k / 12) * Math.PI) * far];
      // Not behind a pillar of the vault, where he would wake and see nobody.
      const isSeen = level.cast(gaoler.x, gaoler.y + 0.65, gaoler.z, (x - gaoler.x) / far, 0, (z - gaoler.z) / far, far) === undefined;
      // In the jail itself, and not in the next room, by its open door.
      if (isSeen && cells.includes(storeys.cellAt(x, -z)) && !level.nearest(x, z, gaoler.y + 0.1, gaoler.y + 0.8, 0.4) && level.surfaceBelow(x, z, gaoler.y + 0.2, gaoler.y - 0.2) !== undefined) return placePlayer(x, gaoler.y + 0.02, z);
    }
    throw new Error('no space by the gaoler');
  });
  if (wakes) await page.waitForFunction(() => (window as any).told.includes('This one sleeps lightly. So nobody runs.'), null, { timeout: 20_000 });
  await page.keyboard.down('ShiftLeft');
  const lost = async () => (await page.evaluate(() => (window as any).castleChecks.heist.countdown.lost?.seconds) as number | undefined) ?? Infinity;
  let least = Infinity;
  for (let i = 0; i < 16 && !await page.evaluate(() => (window as any).told.some((words: string) => words.startsWith('He has seen us'))); i++) {
    const key = i % 2 ? 'KeyS' : 'KeyW';
    await page.keyboard.down(key);
    await page.waitForTimeout(500);
    await page.keyboard.up(key);
    least = Math.min(least, await lost());
  }
  // Once more: he may have seen us between the last look and the end of the running.
  least = Math.min(least, await lost());
  const told = await page.evaluate(() => (window as any).told) as string[];
  if (wakes) {
    // Whoever is behind the bars may have whispered first; neither takes the other's words away.
    assert.deepEqual(told.filter((words) => /light|stirs|awake|dream/.test(words)), ['This one sleeps lightly. So nobody runs.', 'He stirs. We go softly.', 'He’s awake! That wasn’t in the plan.', 'He has seen us. A dream, he decides. It took a while.']);
    assert.equal(least, 12);
    // Aloud too: the one between may be overtaken by the next before it begins.
    await page.waitForFunction(() => (window as any).said.some((words: string) => words.startsWith('He has seen us')), null, { timeout: 20_000 });
    const said = await page.evaluate(() => (window as any).said) as string[];
    assert.ok(said.includes('This one sleeps lightly. So nobody runs.') && said.includes('He’s awake! That wasn’t in the plan.'), JSON.stringify(said));
    console.log(`    aloud: ${said.filter((words) => /light|stirs|awake|dream/.test(words)).join(' / ')}`);
    if (process.argv[2]) await page.screenshot({ path: join(process.argv[2], 'gaoler-awake.jpg'), type: 'jpeg', quality: 85 });
  } else assert.ok(!told.some((words) => /light|stirs|awake/.test(words)), JSON.stringify(told));
  assert.deepEqual(errors, []);
  console.log(`ok  ${castle}: ${wakes ? 'a run by the gaoler wakes him, and 12 s are gone' : 'nothing wakes him'}`);
  await page.close();
}
await browser.close();
await server.close();
rmSync(outDir, { recursive: true, force: true });

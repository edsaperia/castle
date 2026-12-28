// The great doors at night in the built page: shut, with the small one open, by which one walks in; and open by day.
//   node test/browser/greatDoors.ts [seed, or 9] [folder for pictures, or -]
// GitHub runs it (docs/CHECKS.md).
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const [seed = '9', pictures = '-'] = process.argv.slice(2);
const outDir = mkdtempSync(join(tmpdir(), 'castle-great-doors-'));
await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4396, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
for (const time of ['night', 'noon']) {
  const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' })).newPage();
  const errors: string[] = [];
  page.on('pageerror', (error: Error) => errors.push(error.message));
  await page.goto(`http://localhost:4396/castle/?free&seed=${seed}&time=${time}&weather=clear`);
  await page.waitForFunction(() => (window as any).castleChecks?.castle() && document.querySelector<HTMLElement>('#view')!.dataset.player, null, { timeout: 120_000 });
  // How far out of the gate the player is.
  const far = () => page.evaluate(() => {
    const { doorway: { at, out } } = (window as any).castleChecks.castle().greatDoors.all[0];
    const [x, , z] = document.querySelector<HTMLElement>('#view')!.dataset.player!.split(' ').map(Number);
    return (x - at[0]) * out[0] + (-z - at[1]) * out[1];
  }) as Promise<number>;
  await page.evaluate(() => {
    const { castle: having, placePlayer } = (window as any).castleChecks;
    const castle = having();
    const { at, out } = castle.greatDoors.all[0].doorway;
    placePlayer(at[0] + out[0] * 1.7, at[2] + 0.1, -(at[1] + out[1] * 1.7), Math.atan2(out[0], -out[1]));
  });
  await page.waitForTimeout(1200);
  assert.equal(await page.evaluate(() => (window as any).castleChecks.castle().greatDoors.share), time === 'night' ? 0 : 1);
  if (pictures !== '-') await page.screenshot({ path: join(pictures, `great-doors-${time}.jpg`), type: 'jpeg', quality: 86 });
  assert.ok(await far() > 1);
  await page.keyboard.down('KeyW');
  await page.waitForFunction(() => {
    const { doorway: { at, out } } = (window as any).castleChecks.castle().greatDoors.all[0];
    const [x, , z] = document.querySelector<HTMLElement>('#view')!.dataset.player!.split(' ').map(Number);
    return (x - at[0]) * out[0] + (-z - at[1]) * out[1] < -0.6;
  }, null, { timeout: 60_000 });
  await page.keyboard.up('KeyW');
  assert.deepEqual(errors, []);
  console.log(time === 'night' ? 'ok  at night the great doors are shut, and one walks in by the small one' : 'ok  by day they stand open');
  await page.context().close();
}
await browser.close();
await server.close();
process.exit(0);

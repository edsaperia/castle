// Mouse through her own door in a heist, on `vite preview` of the build, at the size of a phone:
//   node test/browser/mouseDoor.ts [seed, or 8] [folder for pictures, or -]
// `?heist&try=mousedoor` begins just before it: she walks up, goes in, holds the button to lift the bar, and the big door
// stands open for whoever comes next, whose scene follows. GitHub runs it (docs/CHECKS.md).
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { untilBegunHere } from '../helpers/sentOn.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const [seed = '8', pictures = '-'] = process.argv.slice(2);
const outDir = mkdtempSync(join(tmpdir(), 'castle-mouse-door-'));
const limit = { timeout: 120_000 };
await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4397, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' })).newPage();
const errors: string[] = [];
page.on('pageerror', (error: Error) => errors.push(error.message));
const checks = <T>(read: string) => page.evaluate((read: string) => new Function('checks', `return ${read}`)((window as any).castleChecks), read) as Promise<T>;
const until = (read: string) => page.waitForFunction((read: string) => new Function('checks', `return ${read}`)((window as any).castleChecks), read, limit);
const picture = async (name: string) => { if (pictures !== '-') await page.screenshot({ path: join(pictures, `mouse-door-${name}.jpg`), type: 'jpeg', quality: 85 }); };

await page.goto(`http://localhost:4397/castle/?heist&try=mousedoor&seed=${seed}&time=day&weather=clear`);
// Castle `seed` has her door, or this fails at once, naming the castle the page was sent on to (helpers/sentOn.ts).
await untilBegunHere(page);
await until("checks?.heist.clock.state === 'running'");
// There may be others that are kept shut, such as one with a key.
const hers = 'checks.heist.doors.find(({ door }) => door.isMouses)';
const { isMouses, by, who } = await checks<{ isMouses?: boolean; by: number; who: string }>(`({ ...${hers}?.door, who: checks.heist.plan.beats[${hers}?.door.for]?.who })`);
assert.equal(isMouses, true, `castle ${seed} has a mouse door for her`);
assert.equal(await checks('checks.heist.clock.beat'), by);
assert.equal(await checks('checks.fox().animal'), 'mouse');
await picture('before');
await page.keyboard.down('KeyW');
await until('checks.minigames.isPlaying');
await page.keyboard.up('KeyW');
console.log('ok  Mouse walks up to the door that is shut, and goes in at her own');
// Slowly, for the pictures.
await page.evaluate(() => { (window as any).castleChecks.minigames.pace = 0.2; });
await until("checks.minigames.playing.seconds > 1.05");
await picture('in');
await until("checks.minigames.playing.button === 'Lift'");
assert.equal(await checks(`${hers}.share`), 0);
// On the bar itself, and no more in the corner (docs/DEEDS.md).
await until("document.querySelector('.deed.is-there[aria-label=\"Lift\"]')");
assert.equal(await page.isVisible('#jump'), false);
await page.waitForTimeout(400);
const box = (await page.locator('.deed.is-there[aria-label="Lift"]').boundingBox())!;
const session = await page.context().newCDPSession(page);
await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] });
await until(`${hers}.share > 0.15`);
await picture('bar');
await until(`${hers}.share >= 0.9`);
await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
await picture('open');
await page.evaluate(() => { (window as any).castleChecks.minigames.pace = 1; });
await until(`checks.heist.clock.beat > ${by}`);
assert.equal(await checks(`${hers}.share`), 1);
console.log('ok  the bar is lifted with a thumb, the big door opens and stays open, and the plan goes on');
await until('!checks.heist.isCutting && !checks.minigames.isPlaying');
await until(`checks.fox().animal === '${who}'`);
console.log(`ok  and then it is ${who}, whom it was opened for`);
assert.deepEqual(errors, []);
await browser.close();
await server.close();
process.exit(0);

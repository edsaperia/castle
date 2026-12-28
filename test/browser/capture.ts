// One of the crew caught in a heist, and another who comes for them, on `vite preview` of the build, at the size of a phone
// held sideways:
//   node test/browser/capture.ts [folder for pictures, or -] [seed] [more of the address]
// Whoever is seen past the guards is held up, and said to be nabbed; the picture cuts to one of the others, some way behind
// the guard who leads them off; bonked, he sleeps, and the heist goes on with the same beat as the one who was caught, from
// there. Too late, they go on all the same, some seconds the worse. They cry out as they are taken, Fox then says what to do
// about it, and whoever is freed says thank you. CI does not run it; it needs a global Playwright, as `iphone.ts`.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { beginWatch, toWatch } from '../helpers/toWatch.ts';
import { everyLineWrong } from '../../src/heist/scenes/wentWrong.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const pictures = process.argv[2] === '-' ? undefined : process.argv[2];
const [seed = '104', more = ''] = process.argv.slice(3);
const outDir = mkdtempSync(join(tmpdir(), 'castle-capture-'));
const NAMES: Record<string, string> = { fox: 'Fox', mouse: 'Mouse', bat: 'Bat', dachshund: 'Dog' };
/** What each of them says as they are caught, and once they are free (src/narrator/crew.ts). */
const CRIES: Record<string, string> = { fox: 'Evening', mouse: 'Mind the bottles', bat: 'Unhand me', dachshund: 'Put me down' };
const THANKS: Record<string, string> = { fox: 'But thank you', mouse: 'You came back for me', bat: 'I had a plan', dachshund: 'About time' };
const step = (text: string) => console.log(`ok  ${text}`);

await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4393, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const errors: string[] = [];
const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' })).newPage();
page.on('pageerror', (error: Error) => errors.push(error.message));
let shots = 0;
const picture = async (name: string) => { if (pictures) await page.screenshot({ path: join(pictures, `capture-${++shots}-${name}.jpg`), type: 'jpeg', quality: 85 }); };
const read = <T>(words: string) => page.evaluate((words: string) => new Function('heist', 'minigames', `return ${words}`)((window as any).castleChecks.heist, (window as any).castleChecks.minigames), words) as Promise<T>;
const until = (words: string, timeout = 60_000) => page.waitForFunction((words: string) => new Function('heist', 'minigames', `return ${words}`)((window as any).castleChecks.heist, (window as any).castleChecks.minigames), words, { timeout });
const animal = () => page.evaluate(() => (window as any).castleChecks.fox().animal) as Promise<string>;

for (const isBonked of [true, false]) {
  await page.goto(`http://localhost:4393/castle/?heist&tavern=no&seed=${seed}&time=night&season=summer&weather=clear&slack=6000${more}`);
  await page.waitForFunction(() => document.querySelector<HTMLElement>('#view')?.dataset.player && !document.body.classList.contains('making'), null, { timeout: 120_000 });
  const own = await toWatch(page);
  const who = await animal();
  await page.evaluate(() => {
    const told: string[] = (window as any).phases = [];
    addEventListener('heist-capture', (event) => told.push((event as CustomEvent).detail.phase));
    const said: string[] = (window as any).said = [];
    setInterval(() => { const { last } = (window as any).castleChecks.narrator.voice; if (last && last !== said.at(-1)) said.push(last); }, 50);
  });
  await page.touchscreen.tap(422, 200);
  await page.waitForFunction(() => (window as any).castleChecks.narrator.voice.canBeHeard, null, { timeout: 60_000 });
  await beginWatch(page);
  assert.equal(await read('heist.capture'), undefined);
  // Straight on, and at the nearest guard as soon as he notices, until he has them.
  await page.evaluate(() => {
    const { playing } = (window as any).castleChecks.minigames;
    const { run } = playing;
    const tick = playing.tick;
    const way = run.watch.straight;
    let gone = 0;
    playing.tick = (seconds: number) => {
      const { x, z, yaw } = run.player;
      while (gone < way.length - 1 && Math.hypot(way[gone].x - x, way[gone].z - z) < 0.2) gone++;
      const guard = run.guards.every(({ state }: { state: string }) => state === 'patrolling') ? way[gone] : run.guards.reduce((best: any, one: any) => (Math.hypot(one.x - x, one.z - z) < Math.hypot(best.x - x, best.z - z) ? one : best));
      const turn = Math.atan2(x - guard.x, z - guard.z) - yaw;
      tick.call(playing, seconds, { right: 0, up: 1, press: false, isHeld: false, turnLeft: Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, seconds * 6) });
    };
  });
  await page.waitForFunction(() => /nabbed/.test(document.querySelector('#minigame-now')!.textContent!), null, { timeout: 120_000 });
  const said = await page.textContent('#minigame-now');
  if (isBonked) await picture('nabbed');
  await until('minigames.playing?.friends');
  const rescuer = await read<string>('heist.capture.rescuer');
  assert.equal(await read('heist.capture.who'), who);
  assert.equal(await animal(), rescuer);
  assert.notEqual(rescuer, who);
  const [from, left] = await read<[number, number]>('[heist.capture.along, heist.countdown.left]');
  await until('!heist.isCutting');
  step(`${who} is caught in beat ${own + 1}, "${said}", and the picture cuts to the ${rescuer}: "${await page.textContent('.minigame-task').catch(() => '')}"`);
  if (isBonked) await picture('he-is-led-off');
  if (isBonked) await page.evaluate(() => {
    const { playing } = (window as any).castleChecks.minigames;
    const { run } = playing;
    const tick = playing.tick;
    playing.tick = (seconds: number) => {
      // Looking at him all the while, with the stick turned by as much, so that they go where they meant to.
      const off = Math.atan2(run.player.x - run.guard.x, run.player.z - run.guard.z) - run.player.yaw;
      const turnLeft = Math.atan2(Math.sin(off), Math.cos(off)) * Math.min(1, seconds * 3);
      const { right, up, ...asked } = playing.patient();
      const [sin, cos] = [Math.sin(turnLeft), Math.cos(turnLeft)];
      tick.call(playing, seconds, { ...asked, right: right * cos + up * sin, up: up * cos - right * sin, turnLeft });
    };
  });
  if (isBonked) {
    await until('minigames.playing.run.guard.down > 0', 180_000);
    await page.waitForTimeout(700);
    await picture('bonk');
  }
  await until(`heist.capture.phase === "${isBonked ? 'freed on the way' : 'got loose'}"`, 180_000);
  await until('!heist.isCutting && !minigames.isPlaying');
  assert.equal(await animal(), who);
  assert.equal(await read('heist.clock.beat'), own);
  assert.deepEqual(await page.evaluate(() => (window as any).phases), ['led off', isBonked ? 'freed on the way' : 'got loose']);
  const [along, now, taken, stage] = await read<[number, number, number, string]>('[heist.capture.along, heist.countdown.left, minigames.playing?.run?.time ?? 0, heist.stage]');
  assert.ok(along >= from);
  // With what it is given as they are freed, for the walk back to where they were caught, too: that walk is still to come, at
  // 1.4 m/s, and once it has been walked they are the worse for it.
  const back = await read<number>(`heist.plan.beats[${own}].route.length * 2`) / 1.4;
  assert.ok(now - back < left, `${left} s left at the cut, ${now} s now, and ${back} s to walk`);
  await page.waitForTimeout(1500);
  if (isBonked) await picture('free');
  const heard = await page.evaluate(() => (window as any).said) as string[];
  const [name, their] = [NAMES[who], (words: string) => heard.findIndex((line) => words && line.startsWith('“') && line.includes(words))];
  const [cry, task, thanks] = [their(CRIES[who]), heard.indexOf(`He’s got ${who === 'fox' ? 'me' : name}. So ${NAMES[rescuer]} comes up behind him, and bonk.`), their(THANKS[who])];
  // The picture cuts by way of the plan, bent (#286), and the cut's own words are said over it: nothing else comes between.
  assert.ok(cry >= 0 && task > cry, `the cry, and then the task: ${JSON.stringify(heard)}`);
  assert.deepEqual(heard.slice(cry + 1, task), [`Meanwhile, ${NAMES[rescuer]}…`]);
  assert.equal(thanks > task, isBonked, JSON.stringify(heard));
  // Those from before the tap were only not let out.
  // For now, neither are the lines of a plan gone wrong (#286), which are shown and still to be recorded (#335, in batch 28): this goes as they come.
  const mute = await page.evaluate(() => { const { voice } = (window as any).castleChecks.narrator; return voice.unsaid.filter((line: string) => !voice.has(line)); }) as string[];
  assert.deepEqual(mute.filter((line) => !everyLineWrong().includes(line)), []);
  step(`heard: ${heard.slice(cry).join(' ')}`);
  // The other two may be too: but nobody twice.
  assert.deepEqual(await page.evaluate(() => { const { drawnOthers, fox } = (window as any).castleChecks; return drawnOthers().includes(fox().animal); }), false);
  step(`${isBonked ? 'bonked' : 'too late'}: ${who} goes on from ${Math.round(along * 100)}% of the guard's way, ${Math.round(left - now)} s off the countdown since the cut (${Math.round(taken)} s of it played): "${await read('heist.stage') ?? stage}"`);
  // Their beat can be ended from there, and the next one begins.
  await page.evaluate(() => {
    const { heist, placePlayer } = (window as any).castleChecks;
    const at = heist.endOf(heist.clock.beat);
    placePlayer(at.x, at.y + 0.02, at.z, 0);
  });
  await until(`heist.clock.beat > ${own} || heist.clock.state === "done"`);
  step('and does what they came for');
}

assert.deepEqual(errors, []);
step('no errors on the page');
await browser.close();
await new Promise<void>((done) => server.httpServer.close(() => done()));

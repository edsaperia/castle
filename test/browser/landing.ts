// The guard on the landing in a whole chain (docs/heist/guards.md, *The guard on the landing*), on `vite preview` of the build, at the size
// of a phone held sideways: Owlscar's Mouse past him on her way to the star clock, the clock set going once and for all, and then
// whoever the lift is for up past him on it.
//   node test/browser/landing.ts [folder for pictures, or -] [seed, or -] [bonked or locked]
// With no seed it looks for the first castle that has him on her way to her clock: one named by its number was another castle a
// night later, with nothing wrong (#386). Or she is caught by him, and bonked free or locked up and sprung: her clock is still to be mended after (a player stood at it
// with nothing to do, #407).
// CI does not run it; it needs a global Playwright, as `iphone.ts`.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { untilBegunHere } from '../helpers/sentOn.ts';
import { openCell } from '../helpers/openCell.ts';
import { playEvadeOut } from '../helpers/playEvade.ts';
import { pressDeeds } from '../helpers/pressDeeds.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const pictures = process.argv[2] === '-' ? undefined : process.argv[2];
/** Looked through in this order: 3 first, which has him as this is written, for each one that has not takes a minute. */
const SEEDS = process.argv[3] && process.argv[3] !== '-' ? [Number(process.argv[3])] : [3, ...Array.from({ length: 20 }, (_, i) => i + 1)];
const how = process.argv[4] as 'bonked' | 'locked' | undefined;
const outDir = mkdtempSync(join(tmpdir(), 'castle-landing-'));
const step = (text: string) => console.log(`ok  ${text}`);

process.env.SITE = 'heist';
await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4404, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const page = await context.newPage();
  await pressDeeds(page);
  const errors: string[] = [];
  page.on('pageerror', (error: Error) => errors.push(error.message));
  const picture = async (name: string) => { if (pictures) await page.screenshot({ path: join(pictures, `landing-${name}.jpg`), type: 'jpeg', quality: 82 }); };
  const names = ['heist', 'minigames', 'scenes', 'castle', 'player', 'machines', 'placePlayer'];
  const read = <T>(words: string) => page.evaluate(([words, names]: [string, string[]]) => new Function(...names, `return ${words}`)(...names.map((name) => (window as any).castleChecks[name])), [words, names]) as Promise<T>;
  const until = (words: string, timeout = 120_000) => page.waitForFunction(([words, names]: [string, string[]]) => { const own = (window as any).castleChecks; return own && new Function(...names, `return ${words}`)(...names.map((name) => own[name])); }, [words, names], { timeout, polling: 100 });
  /** The page goes on when it can no longer draw, and only says so. */
  const isDrawn = async () => {
    assert.doesNotMatch(await page.evaluate(() => document.body.innerText), /cannot be drawn/);
    assert.deepEqual(errors, []);
  };
  const beat = 'heist.plan.beats[heist.clock.beat]';

  let found: number | undefined;
  for (const seed of SEEDS) {
    await page.goto(`http://localhost:4404/heist/?castle=owlscar&seed=${seed}&tavern=no&try=cogs&slack=900&time=noon`);
    await until('heist?.plan', 300_000);
    // A castle asked for by its seed has her clock, or this fails at once, naming the castle the page was sent on to (helpers/sentOn.ts).
    if (SEEDS.length === 1) await untilBegunHere(page, 240_000);
    await until("heist.clock.state === 'running' && !heist.isCutting && !scenes.isPlaying && !document.body.classList.contains('making')", 240_000);
    // The guards are placed a little after the rest of the plan; and a heist begun at her clock is one that has it.
    if (await until(`${beat}.kind === 'mend' && ${beat}.onStairs`, 20_000).then(() => true, () => false)) { found = seed; break; }
    console.log(`    none in ${seed}`);
  }
  assert.ok(found !== undefined, `a castle of ${SEEDS.join(', ')} has him on her way to the clock`);
  step(`he is on her way to the clock in Owlscar ${found}`);
  const mends = await read<number>('heist.clock.beat');
  await read(`(({ x, y, z }) => placePlayer(x, y + 0.02, z, 0))(${beat}.onStairs.watch.start)`);
  await until('minigames.isPlaying && minigames.playing.run.watch');
  if (how) await caughtAndFreed();
  else {
    await page.waitForTimeout(3000);
    await picture('waits');
    await playEvadeOut(page);
    // Without a graphics card it goes slower than the clock.
    await until('!minigames.isPlaying', 400_000);
    assert.equal(await read('minigames.playing.run.timesCaught'), 0);
    await isDrawn();
    step('Mouse is past the guard on the landing, unseen');

    await read(`(({ x, y, z, yaw }) => placePlayer(x, y + 0.02, z, yaw))(heist.endOf(heist.clock.beat))`);
    await until('minigames.isPlaying && !minigames.playing.run.watch');
    // Left alone, its help puts the cogs in.
    await read('(minigames.pace = 5, 0)');
    await until(`heist.clock.beat > ${mends}`, 300_000);
    await read('(minigames.pace = 1, 0)');
    assert.equal(await read('machines().find(({ machine }) => machine.name === "star clock").stateOf("lift shaft")'), 'going');
    await isDrawn();
    step('her clock is set going once, and the next scene comes');

    await page.waitForFunction(() => { const { scenes, heist } = (window as any).castleChecks; if (scenes.isAsking) scenes.answer('deeper'); else if (scenes.isPlaying) scenes.skip(); return !scenes.isPlaying && !heist.isCutting; }, null, { timeout: 120_000, polling: 200 });
    assert.ok(await read<boolean>(`${beat}.needs.includes('lift goes') && ${beat}.onStairs !== undefined`), 'the next scene is on the lift');
    const lift = 'machines().find(({ machine }) => machine.name === "lift")';
    await until(`${lift}.movedOf('lift') === 0`);
    await read(`(({ x, y, z }) => placePlayer(x, y + 0.05, z, 0))(${lift}.machine.parts.find(({ id }) => id === 'lift').at)`);
    await until(`${lift}.movedOf('lift') > 0.4`);
    await picture('ride');
    await until(`${lift}.movedOf('lift') > 0.7`);
    await picture('past-him');
    await until(`${lift}.movedOf('lift') >= 1`);
    const [guard, rider] = await read<[number, number]>(`[${beat}.onStairs.watch.guards[0].posts[0].y, player().y]`);
    assert.ok(rider > guard + 1.5, `${rider} is over ${guard}`);
    assert.equal(await read('minigames.isPlaying && minigames.playing.run.watch !== undefined && minigames.playing.run.watch.isOnStair === true'), false);
    await isDrawn();
    step('the lift takes the next of them up past him, and he is not met from it');
  }

  /** Into his arms, and out of them the one way or the other; and then to her clock. */
  async function caughtAndFreed() {
    if (how === 'locked') await page.evaluate(() => { (window as any).castleChecks.heist.isNobodyNear = true; });
    // At him, wherever he is.
    await page.evaluate(() => {
      const { playing } = (window as any).castleChecks.minigames;
      const { run, tick } = playing;
      playing.tick = (seconds: number) => {
        const { x, z, yaw } = run.player;
        const [guard] = run.guards;
        const turn = Math.atan2(x - guard.x, z - guard.z) - yaw;
        tick.call(playing, seconds, { right: 0, up: 1, press: false, isHeld: false, turnLeft: Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, seconds * 6) });
      };
    });
    await until('heist.capture !== undefined', 200_000);
    if (how === 'bonked') {
      await until('minigames.playing?.friends && !heist.isCutting', 200_000);
      await page.evaluate(() => {
        const { playing } = (window as any).castleChecks.minigames;
        const { run, tick } = playing;
        playing.tick = (seconds: number) => {
          // Looking at him all the while, with the stick turned by as much, as `capture.ts` has it.
          const off = Math.atan2(run.player.x - run.guard.x, run.player.z - run.guard.z) - run.player.yaw;
          const turnLeft = Math.atan2(Math.sin(off), Math.cos(off)) * Math.min(1, seconds * 3);
          const { right, up, ...asked } = playing.patient();
          const [sin, cos] = [Math.sin(turnLeft), Math.cos(turnLeft)];
          tick.call(playing, seconds, { ...asked, right: right * cos + up * sin, up: up * cos - right * sin, turnLeft });
        };
      });
      await until('heist.capture.phase === "freed on the way"', 240_000);
    } else {
      await until('heist.capture.phase === "locked up"', 200_000);
      for (let i = 0; i < 120 && await read('heist.capture.phase === "locked up"'); i++) {
        if (await read('scenes.isPlaying')) await read('(scenes.skip(), 0)');
        else if (await read('minigames.isPlaying')) await openCell(page);
        else if (!await read('heist.isCutting')) await page.evaluate(() => {
          const { heist, placePlayer, castle } = (window as any).castleChecks;
          const { friend } = heist.plan.beats[heist.clock.beat];
          if (!friend) return;
          const { x, y, z, yaw } = castle().dungeon.cells[friend.cell].door;
          const at = friend.by === 'keys' && !castle().dungeon.keys.isTaken ? heist.endOf(heist.clock.beat) : { x: x - Math.sin(yaw) * 0.6, y, z: z - Math.cos(yaw) * 0.6 };
          placePlayer(at.x, at.y + 0.02, at.z, yaw + Math.PI);
        });
        await page.waitForTimeout(700);
      }
      assert.equal(await read('heist.capture.phase'), 'sprung');
    }
    await page.waitForFunction(() => { const { scenes, heist, minigames } = (window as any).castleChecks; if (scenes.isPlaying) scenes.skip(); return !scenes.isPlaying && !heist.isCutting && !minigames.isPlaying; }, null, { timeout: 120_000, polling: 200 });
    await page.waitForTimeout(1500);
    assert.equal(await read(`${beat}.kind`), 'mend', 'her scene is not over before she is at the clock');
    await isDrawn();
    step(`caught on the stairs and ${how === 'bonked' ? 'bonked free' : 'sprung'}, Mouse goes on to the clock`);
    await read(`(({ x, y, z, yaw }) => placePlayer(x, y + 0.02, z, yaw))(heist.endOf(heist.clock.beat))`);
    await until('minigames.isPlaying && !minigames.playing.run.watch', 60_000);
    await picture(`mends-after-${how}`);
    await isDrawn();
    step('and it is there to be mended');
  }
} finally {
  await browser.close();
  await server.close();
}

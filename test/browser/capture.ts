// One of the crew caught in a heist, and another who comes for them, on `vite preview` of the build, at the size of a phone
// held sideways:
//   node test/browser/capture.ts [folder for pictures, or -] [seed] [more of the address, or -] [bonked, late, nobody or blown, or some with commas: only those; else all four]
// Whoever is seen past the guards is held up, and said to be nabbed; the picture cuts to one of the others, some way behind
// the guard who leads them off; bonked, he sleeps, and the heist goes on with the same beat as the one who was caught, from
// there. Too late, or with nobody near, they are taken to a cell, which is told on the plan with the guard's pawn, and are
// sprung from it. They cry out as they are taken, Fox then says what to do about it, and whoever is freed on the way says
// thank you. GitHub runs it (docs/CHECKS.md); it needs a global Playwright, as `iphone.ts`.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { backupWords, everyLineWrong } from '../../src/heist/scenes/wentWrong.ts';
import { openCell } from '../helpers/openCell.ts';
import { endBeat } from '../helpers/endBeat.ts';
import { beginWatch, toWatch } from '../helpers/toWatch.ts';
import { pressDeeds } from '../helpers/pressDeeds.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const pictures = process.argv[2] === '-' ? undefined : process.argv[2];
const [seed = '104', asked = '-', only] = process.argv.slice(3);
const more = asked === '-' ? '' : asked;
const outDir = mkdtempSync(join(tmpdir(), 'castle-capture-'));
const NAMES: Record<string, string> = { fox: 'old fox', mouse: 'our mouse', bat: 'our bat', dachshund: 'our dog' };
/** What each of them says as they are caught, and once they are free (src/narrator/crew.ts). */
const CRIES: Record<string, string> = { fox: 'Evening', mouse: 'Mind the bottles', bat: 'Unhand me', dachshund: 'Put me down' };
const THANKS: Record<string, string> = { fox: 'But thank you', mouse: 'You came back for me', bat: 'I had a plan', dachshund: 'About time' };
/** What Fox says of the first slip, or of the second (src/heist/scenes/wentWrong.ts). */
const BACKUPS = [1, 2].flatMap((nth) => [0, 1, 2, 3].map((seed) => backupWords(seed, nth)));
const step = (text: string) => console.log(`ok  ${text}`);

await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4393, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const errors: string[] = [];
const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' })).newPage();
await pressDeeds(page);
page.on('pageerror', (error: Error) => errors.push(error.message));
let shots = 0;
const picture = async (name: string) => { if (pictures) await page.screenshot({ path: join(pictures, `capture-${++shots}-${name}.jpg`), type: 'jpeg', quality: 85 }); };
const read = <T>(words: string) => page.evaluate((words: string) => new Function('heist', 'minigames', `return ${words}`)((window as any).castleChecks.heist, (window as any).castleChecks.minigames), words) as Promise<T>;
const until = (words: string, timeout = 60_000) => page.waitForFunction((words: string) => new Function('heist', 'minigames', `return ${words}`)((window as any).castleChecks.heist, (window as any).castleChecks.minigames), words, { timeout });
const animal = () => page.evaluate(() => (window as any).castleChecks.fox().animal) as Promise<string>;

for (const how of ['bonked', 'late', 'nobody', 'blown'] as const) {
  if (only && !only.split(',').includes(how)) continue;
  const isBonked = how === 'bonked';
  await page.goto(`http://localhost:4393/castle/?heist&tavern=no&seed=${seed}&time=night&season=summer&weather=clear&slack=6000${more}`);
  await page.waitForFunction(() => document.querySelector<HTMLElement>('#view')?.dataset.player && !document.body.classList.contains('making'), null, { timeout: 120_000 });
  // Only the scene past the guards: the other minigames on the way have checks of their own.
  await until('heist.plan?.beats.some(({ game }) => game?.watch)', 120_000);
  await page.evaluate(() => { for (const beat of (window as any).castleChecks.heist.plan.beats) if (!beat.game?.watch) delete beat.game; });
  const own = await toWatch(page);
  const who = await animal();
  await page.evaluate(() => {
    const told: string[] = (window as any).phases = [];
    addEventListener('heist-capture', (event) => told.push((event as CustomEvent).detail.phase));
    // No more of a scene in one picture than a phone has, however slow the pictures are here: else its lines go by unsaid.
    const { scenes } = (window as any).castleChecks;
    const goes = scenes.advance;
    scenes.advance = (seconds: number, walk: unknown) => goes(Math.min(seconds, 0.12), walk);
    const lines: string[] = (window as any).lines = [];
    addEventListener('heist-says', (event) => { const { words } = (event as CustomEvent).detail; if (words) lines.push(words); });
    const said: string[] = (window as any).said = [];
    setInterval(() => { const { last } = (window as any).castleChecks.narrator.voice; if (last && last !== said.at(-1)) said.push(last); }, 50);
  });
  if (how === 'nobody' || how === 'blown') await page.evaluate(() => { (window as any).castleChecks.heist.isNobodyNear = true; });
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
  const isAlone = how === 'nobody' || how === 'blown';
  if (!isAlone) await until('minigames.playing?.friends');
  else await until('heist.capture?.phase === "locked up"');
  const rescuer = await read<string>('heist.capture.rescuer');
  assert.equal(await read('heist.capture.who'), who);
  if (!isAlone) assert.equal(await animal(), rescuer);
  assert.notEqual(rescuer, who);
  const [from, left] = await read<[number, number]>('[heist.capture.along, heist.countdown.left]');
  if (!isAlone) await until('!heist.isCutting');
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
  if (!isBonked) {
    await until('heist.capture.phase === "locked up"', 180_000);
    await page.waitForFunction(() => (window as any).castleChecks.scenes.part === 'plan', null, { timeout: 60_000 });
    for (let i = 1; await page.evaluate(() => (window as any).castleChecks.scenes.part === 'plan'); i++) { await page.waitForTimeout(700); await picture(`plan-${i}`); }
    await page.waitForFunction(() => !(window as any).castleChecks.scenes.isPlaying, null, { timeout: 60_000 });
    const told: string[] = await page.evaluate(() => (window as any).lines);
    assert.ok([...told].some((line) => /^They have /.test(line)) && told.some((line) => BACKUPS.some((words) => line.startsWith(words!))) && told.some((line) => / and out (?:I come|comes (?:the|our) (?:mouse|bat|dog)(?: friend)?)\.$/.test(line)), [...told].join(' / '));
    await until('!heist.isCutting');
    assert.equal(await animal(), rescuer);
    assert.equal(await read('heist.plan.beats[heist.clock.beat].isBackup'), true);
    assert.equal(await read('heist.clock.beat'), own);
    await page.waitForTimeout(800);
    await picture('sets-out');
    assert.match(await page.textContent('#heist .heist-clock') as string, /To the dungeon.*, to let (me|(?:the|our) (?:mouse|bat|dog)(?: friend)?) out/);
    const by = await read<string>('heist.plan.beats[heist.clock.beat].friend.by');
    const walk = await read<number>('heist.plan.beats[heist.clock.beat].route.length * 2');
    step(`${how}: "${[...told].join(' ')}" The ${rescuer} is ${Math.round(walk)} m from the cell, with ${Math.round(await read<number>('heist.left')) - 6000} s: "${await read('heist.stage')}"`);
    if (how === 'blown') {
      // Out of time meanwhile: in the uproar whoever is locked up gets loose, and their door stands open.
      await page.evaluate(() => { const { heist } = (window as any).castleChecks; heist.advance(heist.left + 1, heist.player); });
      await until('heist.isLeaving');
      assert.equal(await read('heist.capture.phase'), 'got loose');
      assert.equal(await page.evaluate((who: string) => {
        const { heist, castle } = (window as any).castleChecks;
        const { friend } = heist.plan.beats.find(({ isBackup }: { isBackup?: true }) => isBackup);
        return friend.who === who && castle().dungeon.cells[friend.cell].door.share;
      }, who), 1);
      await page.waitForTimeout(3000);
      step(`blown: ${who} gets loose, and the ${rescuer} runs for it: "${await page.textContent('#heist .heist-line')}"`);
      continue;
    }
    // Where each way of opening it begins: by the keys, and then at the door.
    // For as long as it takes: on a slow machine forty looks were over before the door was, and what came after was waited for in vain.
    for (const since = Date.now(); Date.now() - since < 150_000 && await read('heist.capture.phase === "locked up"');) {
      if (await read('minigames.isPlaying')) {
        await page.waitForTimeout(1500);
        await picture(by);
        // What to do is not under the countdown.
        const [words, clock] = await Promise.all(['#minigame-now', '#heist-countdown'].map((one) => page.locator(one).boundingBox()));
        assert.ok(words && clock && (words.x + words.width <= clock.x || words.y >= clock.y + clock.height), `${JSON.stringify(words)} under ${JSON.stringify(clock)}`);
        await openCell(page);
      } else if (!await read('heist.isCutting')) {
        await page.evaluate((by: string) => {
          const { heist, placePlayer, castle } = (window as any).castleChecks;
          const { friend } = heist.plan.beats[heist.clock.beat];
          // The door may have opened since the last look.
          if (!friend) return;
          const { x, y, z, yaw } = castle().dungeon.cells[friend.cell].door;
          const at = by === 'keys' || by === 'paw' ? heist.endOf(heist.clock.beat) : { x: x - Math.sin(yaw) * 0.6, y, z: z - Math.cos(yaw) * 0.6 };
          placePlayer(at.x, at.y + 0.02, at.z, yaw + Math.PI);
        }, by);
      }
      await page.waitForTimeout(700);
    }
    assert.equal(await read('heist.capture.phase'), 'sprung', `the ${rescuer} is at the cell, in ${await read('heist.room')}: "${await read('heist.stage')}"`);
    // The change after it, whichever part of it is on by now: where few pictures are drawn, the first may be over.
    await page.waitForFunction(() => (window as any).castleChecks.scenes.part !== undefined, null, { timeout: 60_000 });
    await page.waitForTimeout(2500);
    await picture('out');
  }
  await until(`heist.capture.phase === "${isBonked ? 'freed on the way' : 'sprung'}"`, 180_000);
  // An offer after it waits on the plan until it is answered.
  // This check lets a scene have no more than 0.12 s in one picture (above), and Fox is heard out in it: at two pictures a second, its some 15 s are over a minute.
  await page.waitForFunction(() => { const { scenes, heist, minigames } = (window as any).castleChecks; if (scenes.isAsking) scenes.answer('deeper'); return !heist.isCutting && !minigames.isPlaying; }, null, { timeout: 180_000, polling: 200 });
  assert.equal(await animal(), who);
  // After one that the plan did not have, the beat that was broken off.
  const now = own + (isBonked ? 0 : 1);
  assert.equal(await read('heist.clock.beat'), now);
  assert.deepEqual(await page.evaluate(() => (window as any).phases), ['led off', ...(isBonked ? ['freed on the way'] : ['locked up', 'sprung'])]);
  const [along, has, taken, stage] = await read<[number, number, number, string]>('[heist.capture.along, heist.countdown.left, minigames.playing?.run?.time ?? 0, heist.stage]');
  assert.ok(along >= from);
  // With what it is given as they are freed, for the walk back to where they were caught, too: that walk is still to come, at
  // 1.4 m/s, and once it has been walked they are the worse for it.
  const back = await read<number>(`heist.plan.beats[${now}].route.length * 2`) / 1.4;
  assert.ok(has <= Math.max(left, back) + 1 && has - back < left, `${left} s left at the cut, ${has} s now, and ${back} s to walk`);
  await page.waitForTimeout(1500);
  await picture(isBonked ? 'free' : 'goes-on');
  const heard = await page.evaluate(() => (window as any).said) as string[];
  const [name, their] = [NAMES[who], (words: string) => heard.findIndex((line) => words && line.startsWith('“') && line.includes(words))];
  const [cry, task, thanks] = [their(CRIES[who]), heard.indexOf(`He’s got ${who === 'fox' ? 'me' : name}. So ${NAMES[rescuer].replace('our', 'the')} comes up behind him, and bonk.`), their(THANKS[who])];
  // The picture cuts by way of the plan, bent (#286), and it is said whom they have and that there is a backup, as one line (#411), and then the cut's own words: nothing else comes between.
  assert.ok(cry >= 0 && (isAlone ? task < 0 : task > cry), `the cry, and then the task: ${JSON.stringify(heard)}`);
  if (!isAlone) assert.deepEqual(heard.slice(cry + 1, task).filter((line) => !everyLineWrong().some((words) => line === words || line === `They have ${who === 'fox' ? 'me' : name}. ${words}`)), [`Meanwhile, ${NAMES[rescuer].replace('our', 'the')}…`]);
  assert.equal(thanks > cry, isBonked, JSON.stringify(heard));
  // Those from before the tap were only not let out.
  const mute = await page.evaluate(() => { const { voice } = (window as any).castleChecks.narrator; return voice.unsaid.filter((line: string) => !voice.has(line)); }) as string[];
  // New words come before their recordings (`npm run test:recorded`): those are shown, and not said.
  if (mute.length) console.log(`    still to be recorded: ${mute.join(' ')}`);
  step(`heard: ${heard.slice(cry).join(' ')}`);
  // The other two may be too: but nobody twice.
  assert.deepEqual(await page.evaluate(() => { const { drawnOthers, fox } = (window as any).castleChecks; return drawnOthers().includes(fox().animal); }), false);
  step(`${how}: ${who} goes on from ${Math.round(along * 100)}% of the guard's way, ${Math.round(left - has)} s off the countdown since the cut (${Math.round(taken)} s of it played): "${await read('heist.stage') ?? stage}"`);
  // Their beat can be ended from there, and the next one begins.
  await endBeat(page, now);
  await until(`heist.clock.beat > ${now} || heist.clock.state === "done"`);
  step('and does what they came for');
}

assert.deepEqual(errors, []);
step('no errors on the page');
await browser.close();
await new Promise<void>((done) => server.httpServer.close(() => done()));

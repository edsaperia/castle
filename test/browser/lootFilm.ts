// The film of what there is to take (#408), on `vite preview` of the build, at the size of a phone held sideways:
//   node test/browser/lootFilm.ts [folder for pictures, or -] [castle, or goosemere] [seed, or 9]
// The briefing opens with the castle's own job, and then cuts to each thing where it stands, by itself, for as long as Fox
// speaks of it; a tap goes on to the next, *Skip* leaves them all, and *Let's go* pressed before the castle is furnished shows nothing empty. And before
// the offer to leave or go deeper, the next round's best is seen. CI does not run it; it needs a global Playwright.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { letBatIn } from '../helpers/playGlide.ts';
import { playOut } from '../helpers/playOut.ts';
import { playBeat } from '../helpers/skipChange.ts';
import { pressDeeds } from '../helpers/pressDeeds.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const [folder = '-', castle = 'goosemere', seed = '9'] = process.argv.slice(2);
const pictures = folder === '-' ? undefined : folder;
const outDir = mkdtempSync(join(tmpdir(), 'castle-film-'));
await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4432, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const limit = { timeout: 240_000 };
const step = (text: string) => console.log(`ok  ${text}`);
const errors: string[] = [];
/** Every way of saying what sort of job it is has the castle's name in it (test/lootFilm.test.ts). */
const name = castle.split('-').map((word) => word[0].toUpperCase() + word.slice(1)).join(' ');

async function open(address: string) {
  const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: pictures ? 2 : 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' })).newPage();
  await pressDeeds(page);
  page.on('pageerror', (error: Error) => errors.push(error.message));
  await page.goto(`http://localhost:4432/castle/?castle=${castle}&heist&seed=${seed}${address}`);
  return page;
}
/** Notes each line as it comes, whether it is over the film, and whether the castle was furnished then. */
const note = (page: any) => page.evaluate(() => {
  const w = window as any;
  w.lines = [];
  // When he ends of himself: for a line that cuts him off he does not.
  const { voice } = w.castleChecks.narrator;
  const told = voice.onSpeaking;
  voice.onSpeaking = (isSpeaking: boolean) => { told?.(isSpeaking); const now = w.lines.at(-1); if (!isSpeaking && now) now.heard = performance.now() / 1000 - now.at; };
  const look = () => {
    const words = document.querySelector('.tavern-line')?.textContent;
    const isFilm = document.querySelector('#tavern')?.classList.contains('is-filming') === true;
    const last = w.lines.at(-1);
    if (words && (last?.words !== words || last.isFilm !== isFilm)) w.lines.push({ words, isFilm, at: performance.now() / 1000, isFurnished: document.querySelector<HTMLElement>('#view')!.dataset.furnished !== undefined });
    if (w.castleChecks.opening.stage === 'briefing') w.isBriefed = true;
    if (!w.isBriefed || w.castleChecks.opening.stage === 'briefing') requestAnimationFrame(look);
    else w.over = performance.now() / 1000;
  };
  look();
});
type Told = { words: string; isFilm: boolean; at: number; isFurnished: boolean; heard?: number };
const lines = (page: any) => page.evaluate(() => (window as any).lines) as Promise<Told[]>;

try {
  const page = await open('');
  await page.waitForSelector('.tavern-go', limit);
  await page.waitForFunction(() => document.querySelector<HTMLElement>('#view')!.dataset.furnished && (window as any).castleChecks.heist.plan, null, limit);
  await page.waitForTimeout(8000);
  await note(page);
  await page.tap('.tavern-go');
  // Nobody presses anything until the film is over.
  await page.waitForFunction(() => document.querySelector('#tavern')?.classList.contains('is-filming'), null, limit);
  for (let last = ''; await page.evaluate(() => document.querySelector('#tavern')!.classList.contains('is-filming'));) {
    const now = await page.textContent('.tavern-line');
    if (now !== last && pictures) {
      await page.waitForTimeout(700);
      await page.screenshot({ path: join(pictures, `film-${(await lines(page)).filter(({ isFilm }) => isFilm).length}.jpg`), type: 'jpeg', quality: 85 });
    }
    last = now;
    await page.waitForTimeout(100);
  }
  const things = await page.evaluate(() => (window as any).castleChecks.opening.inSight) as { kind: string; share: number }[];
  assert.ok(things.length > 1 && things.every(({ share }) => share > 0.5), `nothing hides what is told of: ${JSON.stringify(things)}`);
  step(`each thing is in plain sight: ${things.map(({ kind, share }) => `${kind} ${Math.round(share * 100)}%`).join(', ')}`);
  const told = await lines(page);
  const film = told.filter(({ isFilm }) => isFilm);
  assert.ok(told[0].words.includes(name) && !told[0].isFilm, told[0].words);
  assert.match(film[0].words, /^First up, /);
  // Foxhall's is the crown, in its vault, and every other castle has a great prize of its own.
  assert.match(film.at(-1)!.words, castle === 'foxhall' ? /^And the crown, in the vault\.$/ : /^And the big one, .+, (at the very top|in the vault)\.$/);
  assert.deepEqual(told.slice(0, film.length + 2).map(({ isFilm }) => isFilm), [false, ...film.map(() => true), false]);
  const lasted = told[film.length + 1].at - film[0].at;
  // Each shot is there until he has been heard out, and hardly longer: with nobody speaking the film was under 18 s, and what he says of five things is some 22 s by itself.
  const shots = film.map(({ words, at, heard = 0 }, i) => ({ words, heard, stays: told[i + 2].at - at }));
  console.log(shots.map(({ words, heard, stays }) => `    ${heard.toFixed(1)} s spoken of ${stays.toFixed(1)}  ${words}`).join('\n'));
  for (const { words, heard, stays } of shots) {
    assert.ok(heard > 1, `he is heard out: ${words}`);
    assert.ok(stays - heard < 1.5 || stays < 3.5, `${stays} s, of which he speaks for ${heard}: ${words}`);
  }
  const quiet = lasted - shots.reduce((sum, { heard }) => sum + heard, 0);
  assert.ok(lasted > 6 && quiet < 6, `${lasted} s of film, ${quiet} s of it with nothing said`);
  step(`“${told[0].words}” and then ${film.length} shots by themselves in ${lasted.toFixed(1)} s: ${film.map(({ words }) => `“${words}”`).join(' ')}`);
  assert.ok(!/great hall|chapel|study/.test((await lines(page)).slice(film.length + 1).map(({ words }) => words).join(' ')));
  await page.context().close();

  const other = await open('');
  await other.waitForSelector('.tavern-go', limit);
  await note(other);
  // At once, with the castle still being made.
  await other.tap('.tavern-go');
  await other.waitForFunction(() => document.querySelector('#tavern')?.classList.contains('is-filming'), null, limit);
  const early = await lines(other);
  assert.ok(early.filter(({ isFilm }) => isFilm).every(({ isFurnished }) => isFurnished), JSON.stringify(early));
  // What is on the screen now, and not what was last noted: that is once a picture, and where few are drawn a second it is behind.
  const first = await other.textContent('.tavern-line') as string;
  assert.match(first, /^First up, /);
  await other.waitForTimeout(400);
  await other.touchscreen.tap(400, 120);
  const then = await (await other.waitForFunction((words: string) => { const now = document.querySelector('.tavern-line')?.textContent; return now !== words && now; }, first, { timeout: 1500 })).jsonValue() as string;
  assert.match(then, /^Second, |^And the /);
  await other.tap('.tavern-skip');
  await other.waitForFunction(() => (window as any).castleChecks.opening.stage !== 'briefing', null, { timeout: 5000 });
  assert.equal(await other.locator('#tavern.is-filming').count(), 0);
  step(`pressed at once, ${early.length - 1} line${early.length === 2 ? '' : 's'} at the table and then the film, once there is furniture in it; a tap goes on to the next shot, and Skip leaves them all`);
  await other.context().close();

  const deeper = await open('&tavern=no');
  await deeper.waitForFunction(() => (window as any).castleChecks?.heist.plan && !document.body.classList.contains('making'), null, limit);
  await deeper.evaluate(() => {
    const w = window as any;
    w.parts = [];
    const look = () => {
      const { part, isPlaying } = w.castleChecks.scenes;
      const words = document.querySelector<HTMLElement>('#heist-says')!;
      if (isPlaying && part === 'stake') w.parts.push({ part, words: words.hidden ? '' : words.textContent });
      requestAnimationFrame(look);
    };
    look();
  });
  // Every beat of the first round, to the offer; what is played in a room is played by itself.
  const isOffered = () => deeper.evaluate(() => (window as any).castleChecks.heist.offer !== undefined) as Promise<boolean>;
  // A step from where they begin: straight ahead may be a wall, as in Foxhall 9.
  await deeper.evaluate(() => { const { heist, placePlayer } = (window as any).castleChecks; const { x, y, z } = heist.plan.starts[0].at; placePlayer(x + 0.4, y, z); });
  await deeper.waitForFunction(() => (window as any).castleChecks.heist.clock.state === 'running', null, limit);
  while (!await isOffered()) {
    const beat = await deeper.evaluate(() => (window as any).castleChecks.heist.clock.beat) as number;
    const isLast = await deeper.evaluate((i: number) => { const { beats } = (window as any).castleChecks.heist.plan; return beats[i + 1]?.round !== beats[i].round; }, beat) as boolean;
    // The last one's change is not skipped, for the offer is what it goes on to.
    const isGame = isLast ? await (await deeper.waitForFunction((i: number) => {
      const { scenes, heist, minigames, placePlayer } = (window as any).castleChecks;
      if (minigames.isPlaying) return 'minigame';
      if (heist.offer !== undefined) return 'offered';
      if (scenes.isPlaying || heist.isCutting) return undefined;
      const { x, y, z } = heist.endOf(i);
      placePlayer(x, y + 0.02, z);
      return undefined;
    }, beat, { timeout: 90_000, polling: 300 })).jsonValue() === 'minigame' : await playBeat(deeper, beat, true) === 'minigame';
    if (isGame && !await letBatIn(deeper)) {
      await playOut(deeper);
      await deeper.waitForFunction(() => !(window as any).castleChecks.minigames.isPlaying, null, { timeout: 300_000 });
    }
  }
  await deeper.waitForFunction(() => (window as any).castleChecks.scenes.part === 'stake', null, { timeout: 30_000 });
  await deeper.waitForTimeout(900);
  if (pictures) await deeper.screenshot({ path: join(pictures, 'stake.jpg'), type: 'jpeg', quality: 85 });
  await deeper.waitForFunction(() => (window as any).castleChecks.scenes.isAsking, null, { timeout: 60_000 });
  const stake = (await deeper.evaluate(() => (window as any).parts) as { words: string }[]).at(-1)!.words;
  assert.match(stake, /^[A-Z].+, .+\.$/);
  step(`before the offer, what is at stake is seen: “${stake}”, and then the plan asks`);
  assert.deepEqual(errors, []);
  step('no errors on any page');
} finally {
  await browser.close();
  await server.close();
  rmSync(outDir, { recursive: true, force: true });
}
process.exit(0);

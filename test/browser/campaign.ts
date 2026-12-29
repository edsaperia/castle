// The campaign on the heist's own site, by touch, at the size of a phone held sideways (#161):
//   node test/browser/campaign.ts [folder for pictures, or -] [castle…]
// The bare address opens on the map; Mousehold's tavern, with nothing to choose but its own controls; the fox leaves after
// the first round, wins a star, and walks on to Belfry Crag, which is then open; a heist blown there wins nothing and is
// tried again at another seed; and free play is as it was. Then each castle that is named, such as `mousehold owlscar:12`, with its seed or without, is played to its crown. GitHub runs it (docs/CHECKS.md): it takes some two minutes and a global Playwright.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { goDeeper } from '../helpers/goDeeper.ts';
import { playClimbOut } from '../helpers/playClimb.ts';
import { letBatIn } from '../helpers/playGlide.ts';
import { playOut } from '../helpers/playOut.ts';
import { playBeat, skipChange } from '../helpers/skipChange.ts';
import { skipTalk } from '../helpers/skipTalk.ts';
import { pressDeeds } from '../helpers/pressDeeds.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const pictures = !process.argv[2] || process.argv[2] === '-' ? undefined : process.argv[2];
const outDir = mkdtempSync(join(tmpdir(), 'campaign-'));
process.env.SITE = 'heist';
await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4402, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: pictures ? 2 : 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
const page = await context.newPage();
await pressDeeds(page);
// Every line that is shown at the table, in the heist and in its minigames, with whether Fox is alone in it then (src/heist/alone.ts).
await page.addInitScript(() => {
  const read: { words: string; isAlone: boolean }[] = (window as any).linesRead = [];
  const look = () => {
    const heist = (window as any).castleChecks?.heist;
    if (!heist?.plan) return;
    const isAlone = heist.tells('we') === 'I';
    for (const { innerText } of document.querySelectorAll<HTMLElement>('.tavern-line, #heist, #minigame, #heist-says')) if (innerText && !read.some(({ words }) => words === innerText)) read.push({ words: innerText, isAlone });
  };
  setInterval(look, 50);
});
const limit = { timeout: 90_000 };
const step = (text: string) => console.log(`ok  ${text}`);
const errors: string[] = [];
page.on('pageerror', (error: Error) => errors.push(error.message));
page.on('console', (message: any) => { if (message.type() === 'error') errors.push(message.text()); });
const picture = async (name: string) => { if (pictures) await page.screenshot({ path: join(pictures, `${name}.jpg`), type: 'jpeg', quality: 85 }); };
const until = (wanted: string) => page.waitForFunction((wanted: string) => (window as any).castleChecks?.opening.stage === wanted, wanted, limit);
const castles = () => page.locator('a.castle').evaluateAll((all: Element[]) => all.map((one) => one.getAttribute('data-castle'))) as Promise<string[]>;
const record = () => page.evaluate(() => JSON.parse(localStorage.getItem('castle campaign') ?? 'null'));
const tried = () => page.evaluate(() => (window as any).castleChecks.castle()?.plan.seed) as Promise<number>;

/** From the table to where the clock starts, passing over the talk and the flight. */
async function setOff() {
  await page.waitForFunction(() => (window as any).castleChecks?.heist.plan, null, limit);
  await page.tap('.tavern-go');
  await skipTalk(page);
  // Every try is another castle: there may be no way to fly round one, and then it goes straight to the wall.
  const next = await (await page.waitForFunction(() => { const { stage } = (window as any).castleChecks.opening; return ['air', 'wall', 'over'].includes(stage) && stage; }, null, limit)).jsonValue() as string;
  if (next === 'air') await page.touchscreen.tap(600, 200);
  await page.waitForFunction(() => ['wall', 'over'].includes((window as any).castleChecks.opening.stage), null, limit);
  if (await page.evaluate(() => (window as any).castleChecks.opening.stage === 'wall')) await playClimbOut(page);
  await until('over');
  await skipChange(page);
  console.log(`    seed ${await tried()}: from the table to ${next === 'air' ? 'the flight' : `the ${next}, with no flight`}`);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 100, y: 300 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 100, y: 230 }] });
  await page.waitForFunction(() => (window as any).castleChecks.heist.clock.state === 'running', null, limit);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
const now = () => page.evaluate(() => { const { heist, minigames } = (window as any).castleChecks; return { beat: heist.clock.beat, state: heist.clock.state, isOffered: heist.offer !== undefined, isInMinigame: minigames.isPlaying }; }) as Promise<{ beat: number; state: string; isOffered: boolean; isInMinigame: boolean }>;
/** Plays the minigame under way to its end. The guards' rounds take their time, and longer on a slow machine. */
async function playGame() {
  if (await letBatIn(page)) return 'glide';
  // A barred door that is lifted by hand, or one on trial, has no `run`.
  const name = await page.evaluate(() => { const { meterName, run } = (window as any).castleChecks.minigames.playing; return !run ? meterName || 'another' : run.watch !== undefined ? 'evade' : 'shot'; }) as string;
  await playOut(page);
  await page.evaluate(() => { (window as any).castleChecks.minigames.pace = 2; });
  await page.waitForFunction(() => !(window as any).castleChecks.minigames.isPlaying, null, { timeout: 300_000 });
  await page.evaluate(() => { (window as any).castleChecks.minigames.pace = 1; });
  return name;
}
/** Plays a beat of a round, or somebody's way out, until it is over. The last of a round ends at the offer. */
async function doBeat(i: number) {
  for (const end = Date.now() + limit.timeout; Date.now() < end;) {
    await skipChange(page);
    const { beat, state, isOffered } = await now();
    if (beat > i || state !== 'running' || isOffered) return;
    if (await playBeat(page, i, true) === 'minigame') await playGame();
  }
  assert.fail(`beat ${i} is never over`);
}
/** Everybody out, by whatever way they have, and home. */
async function getOut() {
  for (;;) {
    await skipChange(page);
    const { beat, state } = await now();
    if (state !== 'running') break;
    await doBeat(beat);
  }
  await skipChange(page);
  await until('home');
  await page.waitForSelector('.tavern-outcome', limit);
}

/** Who is at the table, as it is told to whoever cannot see it. */
const seated = async () => /night[^.]*\. (.*?) sits? /.exec((await page.getAttribute('.tavern-picture', 'aria-label'))!)?.[1];

try {
  await page.goto('http://localhost:4402/heist/');
  await page.waitForSelector('#map svg', limit);
  assert.equal(new URL(page.url()).pathname, '/heist/map.html');
  assert.deepEqual([await castles(), await record()], [['mousehold'], null]);
  assert.deepEqual(await page.locator('.castle').evaluateAll((all: Element[]) => [all.length, all.filter((one) => one.querySelector('.unknown')).length]), [7, 6], 'every castle is drawn, and all but the first with a ? for its arms');
  await page.locator('[data-far=foxhall] .press').evaluate((one: Element) => one.dispatchEvent(new MouseEvent('click', { bubbles: true })));
  assert.equal(await page.textContent('#told'), 'Not yet. Mousehold first.');
  await picture('map-start');
  step('the bare address opens on the map, with Mousehold alone to press');

  // Chosen for free play, and nothing to the campaign.
  await page.evaluate(() => localStorage.setItem('castle heist hardness', 'hard'));
  await page.tap('a[data-castle=mousehold]');
  await page.waitForSelector('.tavern-go', limit);
  assert.equal(new URL(page.url()).search, '?castle=mousehold');
  assert.deepEqual(await page.locator('.tavern-name').allTextContents(), ['Mousehold', 'Controls and music']);
  await page.waitForFunction(() => (window as any).castleChecks?.heist.plan, null, limit);
  const [size, crew, seconds] = await page.evaluate(() => { const { castle, heist } = (window as any).castleChecks; return [castle().plan.footprint.radius, heist.plan.crew, performance.now() / 1000]; });
  assert.deepEqual([size, crew], [14, ['fox']]);
  assert.equal(await page.evaluate(() => (window as any).castleChecks.castle().plan.recipe.house), 'crumb');
  await page.waitForTimeout(1500);
  await picture('mousehold-table');
  assert.equal(await seated(), 'A fox');
  const hidden = await page.evaluate(() => ['start-again', 'choose'].map((id) => (document.getElementById(id) as HTMLElement).hidden));
  assert.deepEqual(hidden, [true, true]);
  step(`its tavern: a castle 56 m across for the fox alone, held by the house of the mice, planned ${seconds.toFixed(0)} s after the press, and nothing to choose`);

  await setOff();
  const firstSeed = await tried();
  // Every beat of the first round, and then the offer is taken.
  while (!(await now()).isOffered) {
    const { beat, state } = await now();
    // A heist that is over before its offer would be waited for without end.
    if (state !== 'running') assert.fail(`seed ${firstSeed} is ${state} in beat ${beat}, before its offer: ${JSON.stringify(await page.evaluate(() => { const { heist } = (window as any).castleChecks; return { clock: heist.clock, beats: heist.plan.beats.map(({ kind, who, target }: any) => [kind, who, target]), line: document.querySelector('#heist')?.textContent }; }))}`);
    await doBeat(beat);
  }
  // On the plan, held until it is answered: a press anywhere else answers nothing.
  // Whoever presses to hurry it on, though it be where *Go deeper* will be, has chosen nothing.
  for (let i = 0; i < 60 && !await page.evaluate(() => (window as any).castleChecks.scenes.isAsking); i++) {
    await page.touchscreen.tap(700, 350);
    assert.ok((await now()).isOffered, `hurried on by ${i + 1} presses, the offer still stands`);
    await page.waitForTimeout(150);
  }
  await page.waitForFunction(() => (window as any).castleChecks.scenes.isAsking, null, limit);
  await picture('mousehold-offer');
  await page.touchscreen.tap(30, 60);
  await page.waitForTimeout(1200);
  assert.ok((await now()).isOffered, 'pressed beside the two, the offer still stands');
  const answers = await page.locator('.offer-answer').evaluateAll((all: HTMLElement[]) => all.map((one) => { const { width, height, right, bottom } = one.getBoundingClientRect(); return { words: one.innerText, isLarge: width >= 44 && height >= 44, isIn: right <= innerWidth && bottom <= innerHeight }; }));
  assert.match(answers[0].words, /^Leave\nWe keep our mouse/);
  assert.match(answers[1].words, /^Go deeper\nThere’s still .+\nIf time runs out, we lose everything$/);
  assert.ok(answers.every(({ isLarge, isIn }: { isLarge: boolean; isIn: boolean }) => isLarge && isIn), JSON.stringify(answers));
  await page.tap('.offer-answer[data-answer=out]');
  // The first of the way is told as the picture opens, before anybody can walk.
  await page.waitForFunction(() => (window as any).castleChecks.scenes.part === 'opening' && getComputedStyle(document.querySelector('#heist')!).visibility === 'visible', null, limit);
  assert.match((await page.textContent('#heist .heist-line'))!, /\w.*[.,]/);
  await page.waitForFunction(() => (window as any).castleChecks.heist.isLeaving || (window as any).castleChecks.heist.clock.state === 'done', null, limit);
  await getOut();
  assert.match((await page.textContent('.tavern-outcome h2'))!, /^Mousehold is won\. /);
  assert.equal(await page.evaluate(() => (window as any).castleChecks.heist.story?.freed), true, 'Mouse is out of the jail');
  assert.deepEqual(await record(), { version: 1, stars: { mousehold: 1 }, last: { mousehold: { seed: firstSeed, isBlown: false } } });
  await page.waitForTimeout(pictures ? 3000 : 200);
  await picture('mousehold-won');
  assert.equal(await seated(), 'A fox and a mouse', 'the friend who was freed sits down at home');
  step('Mouse is let out of the jail, and leaving after that first round wins the castle, with one star, which is kept');

  // Alone until she is out, he is "I", and from then on it is "we".
  const read = await page.evaluate(() => (window as any).linesRead) as { words: string; isAlone: boolean }[];
  const alone = read.filter(({ isAlone }) => isAlone).map(({ words }) => words);
  if (pictures) console.log(alone.map((words) => `      ${words.replace(/\n/g, ' / ')}`).join('\n'));
  assert.ok(alone.length > 5 && read.length > alone.length, `${alone.length} of ${read.length} lines were read while he was alone`);
  assert.deepEqual(alone.filter((words) => /\b(?:we|us|ours)\b|\bour\b(?! (?:mouse|bat|dog)\b)/i.test(words.replace(/“[^”]*”/g, ''))), []);
  // The guard with the keys may sleep so near to her door that it is open before anybody could read that he has them.
  assert.ok(alone.some((words) => /I have the keys|the keys first/.test(words)), `the keys are told of while he is alone: ${JSON.stringify(alone.slice(-6))}`);
  assert.ok(alone.some((words) => /\bI\b/.test(words)), 'and he is I');
  step('till then Fox was by himself, and said so');

  await page.tap('.tavern-outcome button:has-text("On to Belfry Crag")');
  await page.waitForSelector('#map svg', limit);
  assert.equal(await page.textContent('#told'), 'Our mouse joins the crew. The road goes on to Belfry Crag.');
  assert.deepEqual(await castles(), ['mousehold', 'belfry-crag']);
  const foxAt = () => page.evaluate(() => { const { left, top } = document.querySelector('[data-stand=fox]')!.getBoundingClientRect(); return [left, top]; }) as Promise<[number, number]>;
  const before = await foxAt();
  await page.waitForTimeout(1500);
  await picture('map-walking');
  await page.waitForTimeout(3000);
  const after = await foxAt();
  assert.ok(after[0] > before[0] + 40, `the fox went from ${before} to ${after}`);
  assert.equal(new URL(page.url()).search, '');
  const inPlain = () => page.locator('[data-at].is-plain').count() as Promise<number>;
  assert.equal(await inPlain(), 0, 'Belfry Crag and its land have their colours');
  await picture('map-second');
  // Once more, and pressed on the way: they are there at once, and the press does nothing else.
  await page.goto('http://localhost:4402/heist/map.html?from=mousehold&had=0');
  await page.waitForSelector('[data-at].is-plain', { ...limit, state: 'attached' });
  await page.locator('a[data-castle=mousehold] .press').evaluate((one: Element) => one.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })));
  assert.deepEqual([await inPlain(), await page.isVisible('#card'), await foxAt()], [0, false, after]);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('http://localhost:4402/heist/map.html?from=mousehold&had=0');
  await page.waitForSelector('#map svg', limit);
  assert.deepEqual([await inPlain(), await foxAt()], [0, after], 'nothing walks for whoever wants less motion');
  await page.emulateMedia({ reducedMotion: null });
  step('back on the map Mouse joins, the pawns walk on with the colour, a press has them there, and Belfry Crag is open');

  await page.tap('a[data-castle=belfry-crag]');
  await page.waitForSelector('.tavern-go', limit);
  await setOff();
  const secondSeed = await tried();
  assert.deepEqual(await page.evaluate(() => (window as any).castleChecks.heist.plan.crew), ['fox', 'mouse']);
  assert.notEqual(secondSeed, firstSeed);
  await page.evaluate(() => { const { heist } = (window as any).castleChecks; heist.advance(1000, heist.player); });
  // The word, and the scramble: whoever only stands there is out all the same, after so long.
  // By day it is the castle's own (src/campaign/atHome.ts).
  await page.waitForFunction(() => ['The bell!', 'Blown!'].includes(document.querySelector('#heist-blown')!.textContent!), null, { timeout: 10_000 });
  await picture('belfry-blown');
  assert.equal(await page.evaluate(() => (window as any).castleChecks.heist.plan.beats.filter(({ kind }: { kind: string }) => kind === 'out').length), 1, 'only one has to run for it');
  await page.waitForFunction(() => (window as any).castleChecks.heist.clock.state === 'done', null, limit);
  assert.equal(await page.isVisible('#heist-blown'), false);
  await getOut();
  assert.match((await page.textContent('.tavern-outcome h2'))!, /^(So\. Instead…|Right\. A clean sheet\.|So here’s what we do instead\.)$/);
  // The blown try is kept, for the castle where the game is learnt gives more time after each (src/campaign/castles.ts).
  assert.deepEqual(await record(), { version: 1, stars: { mousehold: 1 }, blown: { 'belfry-crag': 1 }, last: { mousehold: { seed: firstSeed, isBlown: false }, 'belfry-crag': { seed: secondSeed, isBlown: true } } });
  await page.waitForTimeout(pictures ? 3000 : 200);
  await picture('belfry-not-won');
  assert.equal(await seated(), 'A fox and a mouse', 'and does not when the castle was not won');
  await page.tap('.tavern-outcome button:has-text("What did we do instead?")');
  await until('table');
  await page.waitForFunction((seed: number) => { const seedNow = (window as any).castleChecks.castle()?.plan.seed; return seedNow !== undefined && seedNow !== seed; }, secondSeed, limit);
  assert.equal(await page.evaluate(() => (window as any).castleChecks.castle().plan.footprint.radius), 16);
  step('blown, that was only a plan nobody tried, no star is kept for it, and what they did instead is another castle of the same kind');

  // Trying again begins inside, at the top of the climb, and Fox says one line in place of the briefing (#161).
  assert.equal(await page.isVisible('.tavern-whole'), true, 'the whole plan is offered, for whoever asks');
  await page.waitForFunction(() => { const { heist } = (window as any).castleChecks; return heist.plan && heist.openingClimb !== 'looking'; }, null, limit);
  const hasClimb = await page.evaluate(() => typeof (window as any).castleChecks.heist.openingClimb === 'object');
  // Where the fox is as it comes in: where the first scene is somebody else's, the picture cuts to them a moment later (#547).
  await page.evaluate(() => { const stages: string[] = (window as any).stages = []; addEventListener('castle opening', (event) => { const stage = (event as CustomEvent<string>).detail; stages.push(stage); if (stage === 'over') { const { player, fox } = (window as any).castleChecks; (window as any).cameIn = { at: player(), who: fox()?.animal }; } }); });
  await page.tap('.tavern-go');
  await page.waitForFunction(() => document.querySelector('.tavern-said')?.textContent?.startsWith('Again, then.'), null, limit);
  await until('over');
  const stages = await page.evaluate(() => (window as any).stages) as string[];
  if (hasClimb) {
    assert.ok(!stages.includes('air') && !stages.includes('wall'), `straight in, with no flight and no climb: ${stages.join(', ')}`);
    const [{ at, who }, top] = await page.evaluate(() => [(window as any).cameIn, (window as any).castleChecks.heist.openingClimb.climb.top.arrival]);
    assert.equal(who, 'fox', 'the fox comes in');
    assert.ok(Math.hypot(at.x - top.x, at.z - top.z) < 0.5, `the fox is at the top of the climb: ${JSON.stringify(at)}, and it is ${JSON.stringify(top)}`);
  }
  step(`trying again, one line from Fox, and ${hasClimb ? 'in at the top of the climb, with no flight and no climb' : 'on, for this castle has no climb'}`);

  // Back to the map, through the cog, leaving the heist.
  await page.tap('#cog');
  await page.tap('#to-map');
  if (await page.isVisible('.leave-ask button:has-text("Leave the heist")')) await page.tap('.leave-ask button:has-text("Leave the heist")');
  await page.waitForSelector('#map svg', limit);
  // The card of a castle that is won: a press beside it, though on another castle or on free play, only closes it (#429).
  for (const beside of ['a[data-castle=belfry-crag]', '#free']) {
    await page.tap('a[data-castle=mousehold]');
    assert.equal(await page.isVisible('#card'), true);
    const { x, y } = await page.locator(beside).evaluate((one: Element) => {
      // Somewhere on it that the card does not cover.
      const { left, top, width, height } = one.getBoundingClientRect();
      for (let i = 1; i < 20; i++) for (let j = 1; j < 20; j++) { const [x, y] = [left + (width * i) / 20, top + (height * j) / 20]; if (one.contains(document.elementFromPoint(x, y))) return { x, y }; }
      return { x: NaN, y: NaN };
    });
    await page.touchscreen.tap(x, y);
    await page.waitForTimeout(500);
    assert.deepEqual([await page.isVisible('#card'), new URL(page.url()).pathname], [false, '/heist/map.html'], `pressed on ${beside}`);
  }
  step('a press beside the card of a castle that is won only closes the card');
  // From the map too, a castle whose last try came home blown is tried again from inside (#161).
  await page.tap('a[data-castle=belfry-crag]');
  await page.waitForSelector('.tavern-go', limit);
  await page.waitForSelector('.tavern-whole', limit);
  step('and from the map, Belfry Crag, blown last time, is tried again from inside, with the whole plan for whoever asks');
  await page.tap('.tavern-words.by-plan');
  await page.waitForSelector('#map svg', limit);
  await page.tap('#free');
  await page.waitForSelector('.tavern-go', limit);
  assert.equal(new URL(page.url()).search, '?free');
  assert.deepEqual(await page.locator('.tavern-name').allTextContents(), ['Hour and weather', 'The castle', 'How hard', 'Controls and music']);
  assert.equal(await page.textContent('.by-dice .tavern-now'), 'Hard');
  step('and from the map to free play, with all there is to choose, as it was left');
  // Whole heists, to the crown, of the castles named after the folder.
  for (const own of process.argv.slice(3)) {
    const [id, seed] = own.split(':');
    await page.goto(`http://localhost:4402/heist/?castle=${id}${seed ? `&seed=${seed}` : ''}`);
    await page.waitForSelector('.tavern-go', limit);
    await setOff();
    // The scenes are placed while the crew talk, so all of them are known by now.
    const beats = await page.evaluate(() => (window as any).castleChecks.heist.plan.beats.map(({ who, round, game }: any) => ({ who, round, game: game?.name }))) as { who: string; round: number; game?: string }[];
    const watches = beats.filter(({ game }) => game === 'evade').length;
    const played: string[] = [];
    for (let i = 0; i < beats.length; i++) {
      // A scene past the guards is only for whoever comes in where it begins. One that begins where they stand may have been played at once.
      if (beats[i].game === 'evade' && played.filter((name) => name === 'evade').length < beats.slice(0, i + 1).filter(({ game }) => game === 'evade').length) {
        for (const end = Date.now() + limit.timeout; ;) {
          await skipChange(page);
          const { beat, state, isOffered, isInMinigame } = await now();
          assert.ok(Date.now() < end && state === 'running', `${id}, seed ${await tried()}: beat ${i} never comes to its guards; ${JSON.stringify(await page.evaluate(() => { const { heist, player } = (window as any).castleChecks; return { beat: heist.clock.beat, state: heist.clock.state, isLeaving: heist.isLeaving, story: heist.story?.ending, room: heist.room, line: heist.stage, at: player() }; }))}`);
          if (isInMinigame && !await letBatIn(page)) break;
          if (isOffered) await goDeeper(page);
          else if (beat === i) await page.evaluate((i: number) => {
            const { heist, placePlayer, player } = (window as any).castleChecks;
            // A door into the guards' room that is still shut, as one is that somebody was put past, is opened first, as a player opens it (helpers/pressDeeds.ts): put before it once, or it is never taken hold of.
            const shut = heist.latched.find(({ door, share }: any) => door.room === heist.plan.beats[i].game.room && share < 1)?.door;
            const [x, y, z] = shut ? [shut.at[0] - shut.out[0] * 0.8, shut.at[2], -(shut.at[1] - shut.out[1] * 0.8)] : (({ x, y, z }) => [x, y, z])(heist.plan.beats[i].game.watch.start);
            const at = player();
            if (!shut || Math.hypot(at.x - x, at.y - y, at.z - z) > 0.4) placePlayer(x, y + 0.02, z, shut ? Math.atan2(-shut.out[0], shut.out[1]) : undefined);
          }, i);
          await page.waitForTimeout(200);
        }
      }
      while (await playBeat(page, i) === 'minigame') {
        if (beats[i].game === 'evade') await picture(`${id}-guards`);
        played.push(await playGame());
      }
    }
    await getOut();
    assert.match((await page.textContent('.tavern-outcome h2'))!, / is won\. We have the [A-Za-z ]+\./);
    const stars = `${(await record()).stars[id]} of 3 stars`;
    assert.match(stars, /^[23] of 3 stars$/);
    assert.equal(played.filter((name) => name === 'evade').length, watches);
    await picture(`${id}-crown`);
    step(`${id}, to the crown: ${beats.length} beats, ${watches} of them past the guards; played ${played.join(', ') || 'no minigame'}; ${stars}`);
  }
  assert.deepEqual(errors, []);
  step('no errors on any page');
} finally {
  await browser.close();
  await new Promise((done) => server.httpServer.close(done));
  rmSync(outDir, { recursive: true, force: true });
}

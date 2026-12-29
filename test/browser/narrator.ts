// Fox's voice in the real castle, on `vite preview` of the build, at the size of a phone held sideways:
//   node test/browser/narrator.ts [folder for pictures]
// His recordings are fetched only once the castle can be walked in; nothing is said before a tap; the first line is said
// after one, over music that goes down; a wrong turn cuts in; a press on the words has them said again; and the cog's two
// switches turn off the voice and the words, and are kept. GitHub runs it (docs/CHECKS.md); it needs a global Playwright, as `iphone.ts`.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { endBeat } from '../helpers/endBeat.ts';
import { pressDeeds } from '../helpers/pressDeeds.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const pictures = process.argv[2];
const outDir = mkdtempSync(join(tmpdir(), 'castle-narrator-'));
const step = (text: string) => console.log(`ok  ${text}`);

await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4397, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=user-gesture-required'] });
const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: pictures ? 2 : 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
const page = await context.newPage();
await pressDeeds(page);
const errors: string[] = [];
page.on('pageerror', (error: Error) => errors.push(error.message));
const fetched: { url: string; wasWalkable: boolean }[] = [];
await page.exposeFunction('fetchedPack', (url: string, wasWalkable: boolean) => void fetched.push({ url, wasWalkable }));
await page.addInitScript(() => {
  const own = window.fetch;
  window.fetch = (...rest: Parameters<typeof fetch>) => {
    if (String(rest[0]).includes('.pack')) (window as any).fetchedPack(String(rest[0]), Boolean((window as any).castleChecks?.castle?.()));
    return own(...rest);
  };
});
const checks = <T>(read: string) => page.evaluate((read: string) => new Function('checks', `return ${read}`)((window as any).castleChecks), read) as Promise<T>;
const until = (read: string, timeout = 60_000) => page.waitForFunction((read: string) => new Function('checks', `return ${read}`)((window as any).castleChecks), read, { timeout });
const shot = async (name: string) => { if (pictures) await page.screenshot({ path: join(pictures, `${name}.jpg`), type: 'jpeg', quality: 85 }); };
const words = () => page.locator('#heist .heist-line').first();

try {
  await page.goto('http://localhost:4397/castle/?heist&seed=12&hoard=foxhall&time=noon&season=summer&weather=clear&tavern=no');
  await until('checks && checks.heist.plan && checks.heist.toSay', 240_000);
  await until('checks.narrator.voice.has("The door straight ahead.")');
  await until('checks.narrator.voice.has("The crown. That one is for last.")');
  assert.deepEqual(fetched.map(({ url, wasWalkable }) => [url.match(/recordings|later|seldom|rare/)?.[0], wasWalkable]), [['recordings', true], ['later', true], ['seldom', true], ['rare', true]]);
  step('his recordings are fetched once, when the castle can be walked in: what every heist needs, and then the rest');
  await page.waitForTimeout(1500);
  assert.equal(await checks('checks.narrator.voice.last'), undefined);
  step('nothing is said before a tap');

  // Named at once, and not waited for: a line that he has no recording of is only shown.
  const unsaid = await checks<string[]>('((toSay) => { const own = [toSay.brief, toSay.words].filter(Boolean); return own.some((line) => checks.narrator.voice.has(line)) ? [] : own; })(checks.heist.toSay)');
  assert.deepEqual(unsaid, [], 'his first line has no recording yet');
  await page.touchscreen.tap(422, 200);
  await until('checks.narrator.voice.last');
  const first = await checks<string>('checks.narrator.voice.last');
  await until('!checks.narrator.voice.isSpeaking');
  step(`after one: “${first}”`);
  await shot('voice-and-words');

  // Not said again for standing there a moment; but at a press on the words, the whole of it.
  // Once he has said it again by himself, at five seconds and at fourteen, so that what is heard next is the press's.
  await until('checks.heist.toSay.still > 16 && !checks.narrator.voice.isSpeaking');
  const whole = await checks<string>('checks.heist.toSay.words');
  await words().tap();
  await until('checks.narrator.voice.isSpeaking', 5000);
  assert.equal(await checks('checks.narrator.voice.last'), whole);
  step(`a press on the words: “${whole}”`);

  await page.locator('#cog[aria-expanded="false"]').tap();
  await page.locator('#narrator-words').scrollIntoViewIfNeeded();
  await shot('in-the-cog');
  await page.locator('#narrator-words').uncheck();
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => document.body.dataset.narrated === 'none', null, { timeout: 5000 });
  assert.equal(await words().isVisible(), false);
  await shot('voice-alone');
  await page.locator('#cog[aria-expanded="false"]').tap();
  await page.locator('#narrator-voice').uncheck();
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => document.body.dataset.narrated === 'full', null, { timeout: 5000 });
  assert.equal(await words().isVisible(), true);
  assert.equal(await checks('checks.narrator.voice.isSpeaking'), false);
  assert.equal(await page.evaluate(() => localStorage.getItem('castle narrator')), '{"voice":false,"words":false}');
  step('each switch turns its own off, both are kept, and with the voice off the words are always shown');

  // From the tavern: the briefing, the plan between scenes, and every line on the way that comes up is one he has.
  await page.evaluate(() => localStorage.clear());
  await page.goto('http://localhost:4397/castle/?heist&seed=12&time=noon&season=summer&weather=clear&slack=900');
  await page.waitForSelector('.tavern-go', { timeout: 120_000 });
  await until('checks && checks.heist.plan && checks.narrator.voice.has("The door straight ahead.")', 240_000);
  // Sitting down, one of the four has a word, once a tap lets it out.
  await page.touchscreen.tap(422, 60);
  await until('/^“.+” says (old fox|the (mouse|bat|dog))\\.$/.test(checks.narrator.voice.last)', 30_000);
  step(`at the table: ${await checks<string>('checks.narrator.voice.last')}`);
  await page.tap('.tavern-go');
  const briefing: string[] = [];
  while (await page.isVisible('.tavern-line')) {
    const line = (await page.textContent('.tavern-line'))!;
    // A new line comes before its recording (`npm run test:recorded`): it is shown, and not said.
    if (await checks(`checks.narrator.voice.has(${JSON.stringify(line)})`)) await until(`checks.narrator.voice.last === ${JSON.stringify(line)}`, 20_000);
    else console.log(`    still to be recorded: ${line}`);
    briefing.push(line);
    await page.waitForTimeout(400);
    await page.touchscreen.tap(500, 120);
    await page.waitForFunction((line: string) => document.querySelector('.tavern-line')?.textContent !== line, line, { timeout: 20_000 });
  }
  assert.ok(briefing.length >= 6, briefing.join(' / '));
  step(`the briefing, ${briefing.length} lines, each said as it is shown: “${briefing[2]}”`);
  // Round the castle and on to the wall: told of in the air, and then no more while the climb lasts.
  await until('checks.opening.stage === "wall" && !checks.narrator.isTelling', 180_000);
  await page.waitForTimeout(3000);
  assert.equal(await checks('checks.narrator.voice.last'), 'Tomorrow, then, by daylight. First, I’ll scale the wall.');
  step('in the air, for it is noon there, “Tomorrow, then, by daylight. First, I’ll scale the wall.”, and on it he leaves the paws their quiet');

  await page.goto('http://localhost:4397/castle/?heist&seed=12&time=noon&season=summer&weather=clear&tavern=no&slack=900');
  await until('checks && checks.heist.toSay && checks.narrator.voice.has("The door straight ahead.")', 240_000);
  await page.evaluate(() => {
    const w = window as any;
    w.plans = [];
    addEventListener('heist-says', (event) => {
      const { words } = (event as CustomEvent<{ words: string }>).detail;
      if (words) w.plans.push(words);
    });
    w.said = [];
    setInterval(() => { const { last } = w.castleChecks.narrator.voice; if (last && last !== w.said.at(-1)) w.said.push(last); }, 50);
  });
  await page.touchscreen.tap(422, 200);
  await until('checks.narrator.voice.last');
  for (const beat of [0, 1]) {
    await endBeat(page, beat);
    await until(`checks.heist.clock.beat > ${beat}`, 90_000);
    // The plan is told; an offer is held there until it is answered; and then the way of whoever is next.
    await until('checks.scenes.isAsking || (!checks.heist.isChanging && checks.heist.toSay)', 180_000);
    if (await checks('checks.scenes.isAsking')) await page.tap('.offer-answer[data-answer=deeper]');
    await until(`!checks.heist.isChanging && !checks.minigames.isPlaying && checks.heist.toSay`, 180_000);
    // Slow pictures are slow time: the way is said as soon as a third of a second of play has gone.
    await page.waitForFunction(() => { const { said, plans } = window as any; return !plans.includes(said.at(-1)) && !/^(We leave now|“)/.test(said.at(-1)); }, null, { timeout: 60_000 });
  }
  const { plans, said } = await page.evaluate(() => ({ plans: (window as any).plans, said: (window as any).said })) as { plans: string[]; said: string[] };
  assert.ok(plans.length >= 2);
  assert.ok(said.some((line) => /^“.+” says (old fox|the (mouse|bat|dog))\.$/.test(line)), `nobody but Fox: ${JSON.stringify(said)}`);
  // The offer is said without its sums.
  // New words come before their recordings (`npm run test:recorded`): those are shown, and not said.
  const toRecord = await page.evaluate((plans: string[]) => plans.filter((words) => !words.startsWith('We leave now') && !(window as any).castleChecks.narrator.voice.has(words)), plans) as string[];
  for (const words of plans.filter((words) => !toRecord.includes(words))) assert.ok(said.includes(words) || (words.startsWith('We leave now') && said.some((line) => line.startsWith('We leave now, or we go deeper'))), `not said: “${words}”, but ${JSON.stringify(said)}`);
  assert.ok(!plans.includes(said.at(-1)!) && !said.at(-1)!.startsWith('We leave now'), `nothing after the plan: ${JSON.stringify(said)}`);
  assert.deepEqual((await checks<string[]>('checks.narrator.voice.unsaid')).filter((words) => !toRecord.includes(words)), []);
  if (toRecord.length) console.log(`    still to be recorded: ${toRecord.join(' ')}`);
  step(`two scenes, with the plan between them: ${said.map((line) => `“${line}”`).join(' ')}`);
  // One of the crew cries out in their own voice, when a guard has them.
  await until('!(checks.narrator.isTelling && checks.narrator.voice.isSpeaking)');
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('heist-capture', { detail: { who: 'mouse', phase: 'led off' } })));
  await until('checks.narrator.voice.last === "“Mind the bottles! Mind the bottles!” says the mouse."', 20_000);
  step('Mouse cries out in her own voice as a guard takes her');
  // A minigame: one line as it begins, which says what it is for (src/minigames/shot/words.ts `whyOf`).
  assert.equal(await checks('checks.minigames.begin("shot", 1, 1)'), true);
  await until('/: we want (the dark|that sack|the others).*\\.$/.test(checks.narrator.voice.last)', 60_000);
  step(`a minigame begins with “${await checks<string>('checks.narrator.voice.last')}”`);
  assert.deepEqual(errors, []);
  step('no errors');
} finally {
  await browser.close();
  await server.close();
}

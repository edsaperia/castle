// A playtest of the heist by fresh eyes (docs/HEIST.md, *Playtests*): the real castle in a browser, played a turn at a
// time by someone who has only what a player has, the picture on the screen and the words, through a few commands over
// HTTP. Between turns the castle is held still (`castleChecks.hold`), so that thinking costs no time on the heist's clock.
//   node test/browser/heistPlaytest.ts <site, e.g. http://localhost:4400/castle/> <port> <seed> <folder for pictures and the log> [more of the address]
// With `&walks` in that, the beats' minigames are left out, for a playtest of the walking alone; `&time=night` has it dark.
// Then, from the player's side:
//   curl -s localhost:<port>/look            the picture and the words, as they are
//   curl -s localhost:<port>/turn?deg=-45     turn on the spot: left is negative, right positive
//   curl -s localhost:<port>/walk?s=1.5       walk forward for so many seconds (0.2 to 4); /back?s=1 steps back
//   curl -s localhost:<port>/side?s=1&to=left steps sideways
//   any of those with &how=run or &how=creep  at a run, or crouched
// Each answers with the path of a new picture and the words on the screen, and says when something beside the player was
// heard to clink or to crash (src/clatter/). The log (log.json in the folder) has, besides,
// where the player was and in which room, and the heist's clock, for whoever reads the results afterwards. CI does not
// run it; it needs the global Playwright, as `iphone.ts`.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const [site, portText, seedText, folder, more = ''] = process.argv.slice(2);
if (!site || !portText || !seedText || !folder) throw new Error('usage: node test/browser/heistPlaytest.ts <site> <port> <seed> <folder>');
mkdirSync(folder, { recursive: true });
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
// A phone held sideways, as Ed plays.
const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
const errors: string[] = [];
page.on('pageerror', (error: Error) => errors.push(error.message));
await page.goto(`${site}?heist${more}&tavern=no&slack=900&seed=${seedText}&time=noon&season=summer&weather=clear`);
const limit = { timeout: 300_000 };
await page.waitForFunction(() => document.querySelector<HTMLElement>('#view')?.dataset.player && !document.body.classList.contains('making'), null, limit);
await page.waitForFunction(() => (window as any).castleChecks.heist.plan, null, limit);
// The keys' help is for the first look; a playtester moves by command.
await page.addStyleTag({ content: '#help { display: none !important; }' });

// Where the game puts them: the heist's own start, from which its first line is told. The clock starts as they set out.
await page.waitForTimeout(500);
await page.evaluate(() => (window as any).castleChecks.hold(true));
if (more.includes('&walks')) await page.evaluate(() => { (window as any).castleChecks.minigames.begin = () => false; });
// What a player would hear of the things that can fall, put into words.
await page.evaluate(() => {
  const { clatter } = (window as any).castleChecks;
  const heard: string[] = ((window as any).playtestHeard = []);
  const advance = clatter.advance;
  const [rocked, over] = [new Set<number>(), new Set<number>()];
  clatter.advance = (...asked: unknown[]) => {
    const sounds = advance(...asked);
    clatter.clatter?.things.forEach(({ lean, isOver }: { lean: number; isOver: boolean }, i: number) => {
      if (isOver && !over.has(i)) heard.push('a great crash, close by');
      else if (lean !== 0 && !isOver && !rocked.has(i)) heard.push('a clink, close by');
      if (isOver) over.add(i);
      else over.delete(i);
      if (lean !== 0) rocked.add(i);
      else rocked.delete(i);
    });
    return sounds;
  };
});

interface Entry { turn: number; act: string; words: string; room?: string; floor: number; at: number[]; clock: unknown; picture: string }
const log: Entry[] = [];
let turn = 0;

async function state() {
  return page.evaluate(() => {
    const { castle, player, heist } = (window as any).castleChecks;
    const me = player();
    const { storeys } = castle().dressed;
    const floor = Math.floor(me.y / 2 + 0.2) + 1;
    const here = storeys.at(floor, storeys.cellAt(me.x, -me.z));
    const { state, beat, elapsed, took } = heist.clock;
    return {
      words: document.querySelector('#heist')?.textContent ?? '',
      lines: [...document.querySelectorAll('#heist p, #heist li')].map((one) => one.textContent ?? ''),
      room: here && 'id' in here ? here.id : undefined, floor, at: [me.x, me.y, me.z, me.yaw],
      clock: { state, beat, elapsed, took, beats: heist.plan.beats.length, targets: heist.plan.beats.map((one: { target: number }) => one.target) },
    };
  });
}

async function answer(act: string): Promise<string> {
  // A picture or two for what was done to show.
  await page.evaluate(() => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); }));
  const now = await state();
  const picture = join(folder, `turn-${String(++turn).padStart(3, '0')}.jpg`);
  await page.screenshot({ path: picture, type: 'jpeg', quality: 75 });
  const heard: string[] = await page.evaluate(() => (window as any).playtestHeard.splice(0) as string[]);
  log.push({ turn, act: heard.length ? `${act} (${heard.join('; ')})` : act, words: now.lines.join(' | '), room: now.room, floor: now.floor, at: now.at, clock: now.clock, picture });
  writeFileSync(join(folder, 'log.json'), JSON.stringify({ seed: Number(seedText), errors, log }, null, 1));
  const ears = heard.length ? `you hear: ${heard.join('; ')}\n` : '';
  const over = now.clock.state === 'done' ? '\nThe heist is over: every beat is done.' : now.clock.state === 'blown' ? '\nThe heist is over: the plan is blown.' : '';
  return `picture: ${picture}\nwords on the screen:\n${now.lines.map((line: string) => `  ${line}`).join('\n')}${over}\n${ears}`;
}

/** Lets the castle go on for so long, with a key held. */
async function hold(key: string | undefined, seconds: number, how: string | null) {
  if (how === 'creep') await page.keyboard.press('KeyC');
  if (how === 'run') await page.keyboard.down('ShiftLeft');
  await page.evaluate(() => (window as any).castleChecks.hold(false));
  if (key) await page.keyboard.down(key);
  await page.waitForTimeout(seconds * 1000);
  if (key) await page.keyboard.up(key);
  if (how === 'run') await page.keyboard.up('ShiftLeft');
  // The player stops at once on letting go; a moment for the last step to be walked.
  await page.waitForTimeout(120);
  if (how === 'creep') await page.keyboard.press('KeyC');
  await page.evaluate(() => (window as any).castleChecks.hold(true));
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, Number.isFinite(value) ? value : low));
let busy = Promise.resolve('');
createServer((request, response) => {
  const url = new URL(request.url ?? '/', 'http://localhost');
  const go = async (): Promise<string> => {
    const seconds = clamp(Number(url.searchParams.get('s')), 0.2, 4);
    const how = url.searchParams.get('how');
    const at = how ? ` at a ${how}` : '';
    switch (url.pathname) {
      case '/look': return answer('look');
      case '/turn': {
        const degrees = clamp(Number(url.searchParams.get('deg')), -180, 180);
        // Right is a smaller yaw.
        await page.evaluate((radians: number) => { const { player, face } = (window as any).castleChecks; face(player().yaw - radians); }, (degrees * Math.PI) / 180);
        // The camera comes round behind the fox, while the walk and the clock stay held.
        await page.waitForTimeout(1500);
        return answer(`turn ${degrees}`);
      }
      case '/walk': await hold('KeyW', seconds, how); return answer(`walk ${seconds}${at}`);
      case '/back': await hold('KeyS', seconds, how); return answer(`back ${seconds}`);
      case '/side': await hold(url.searchParams.get('to') === 'left' ? 'KeyA' : 'KeyD', seconds, how); return answer(`side ${url.searchParams.get('to')} ${seconds}`);
      default: return 'commands: /look, /turn?deg=, /walk?s=, /back?s=, /side?s=&to=left|right, each with &how=run|creep if wanted\n';
    }
  };
  // One command at a time, in the order they come.
  busy = busy.then(go, go);
  busy.then((text) => response.end(text), (error: Error) => { response.statusCode = 500; response.end(`${error.message}\n`); });
}).listen(Number(portText), () => console.log(`playtest of seed ${seedText} ready on port ${portText}`));

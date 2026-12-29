// Every minigame's words and buttons in a heist, on `vite preview` of the build: no two of the boxes on the screen are over
// one another, on a phone held sideways (844 by 390 and 667 by 375) and upright (390 by 844, which is drawn sideways).
//   node test/browser/hudRoom.ts [folder for pictures, or -] [names, or all, or 1/2]
// Each is begun in a heist's castle that has a place for it. It is looked at as it is, and again at its worst: its line
// as long as any game's, and the countdown at its largest, in its last seconds with time just added. GitHub runs it (docs/CHECKS.md);
// it needs a global Playwright, as `iphone.ts`.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const pictures = process.argv[2] && process.argv[2] !== '-' ? process.argv[2] : undefined;
/** Every minigame's name, as `src/minigames/names.ts` lists them. */
const NAMES = [...readFileSync(new URL('../../src/minigames/names.ts', import.meta.url), 'utf8').matchAll(/\{ name: '([a-z]+)'/g)].map(([, name]) => name);
/** `2/3` is the second third of them. */
const [share, shares] = process.argv[3]?.split('/').map(Number) ?? [];
const asked = shares ? NAMES.filter((_, i) => i % shares === share - 1) : process.argv[3] && process.argv[3] !== 'all' ? process.argv[3].split(',') : NAMES;
const outDir = mkdtempSync(join(tmpdir(), 'castle-hud-room-'));
const limit = { timeout: 180_000 };
/** The castles looked in, by seed: those with places for every game between them. */
const SEEDS = [3, 5, 9, 12, 21, 30];
const STARTS = ['shot', 'box', 'cogs', 'brew'];
/** Those that only one castle of the campaign has, begun there. */
const OWN: Readonly<Record<string, string>> = { pipes: 'castle=goosemere&seed=15', sluice: 'castle=bearbridge&seed=2', hoist: 'castle=bearbridge&seed=2', wheel: 'castle=houndsmoor&seed=3', stopped: 'castle=houndsmoor&seed=3', haul: 'castle=foxhall&seed=4' };
const SIZES = [{ name: 'sideways', width: 844, height: 390 }, { name: 'small sideways', width: 667, height: 375 }, { name: 'upright', width: 390, height: 844 }];
/** Everything that stands on the screen in a minigame: the heist's words and clock, the cog, the minigame's own, and the thumbs'. */
const BOXES = ['#heist', '#heist-countdown', '#cog', '#minigame', '#minigame-now', '#minigame-meter', '#minigame-actions', '#move-stick', '#jump', '.deed.is-there'];
/** The longest line that any minigame says, and a little more. */
const LONG = 'Dig in before the river pulls: watch the red spots, and let go of the chain the moment that it turns.';

await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4411, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const context = await browser.newContext({ viewport: SIZES[0], isMobile: true, hasTouch: true, serviceWorkers: 'block' });
const page = await context.newPage();
const errors: string[] = [];
page.on('pageerror', (error: Error) => errors.push(error.message));

interface Box { name: string; left: number; top: number; right: number; bottom: number }
/** What stands on the screen now, each as one box: the countdown with what hangs under it. In the page's own drawing, which an upright phone turns. */
const boxesNow = (selectors: readonly string[], isWorst: boolean) => page.evaluate(({ selectors, isWorst }: { selectors: readonly string[]; isWorst: boolean }) => {
  if (isWorst) {
    const clock = document.querySelector<HTMLElement>('#heist-countdown');
    if (clock && !clock.hidden) {
      clock.classList.add('is-low');
      // Grown already, and at the top of its beat (heist-beat, heist.css), and not wherever in either the picture falls.
      clock.style.transition = 'none';
      clock.style.animation = 'none';
      clock.style.transform = 'scale(1.12)';
      clock.querySelector<HTMLElement>('.heist-added')!.textContent = '+0:45';
      clock.querySelector<HTMLElement>('.heist-why')!.hidden = false;
    }
  }
  const shown = (element: HTMLElement) => {
    for (let at: HTMLElement | null = element; at; at = at.parentElement) {
      const style = getComputedStyle(at);
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) < 0.05) return false;
    }
    return true;
  };
  const found: { name: string; left: number; top: number; right: number; bottom: number }[] = [];
  for (const selector of selectors) {
    const element = document.querySelector<HTMLElement>(selector);
    if (!element || !shown(element)) continue;
    // The ring that closes on a timed button is a line that passes, under the words (minigames.css), and no box: the button is.
    const rects = [element, ...element.querySelectorAll<HTMLElement>('*')].filter((one) => shown(one) && !one.matches('.deed-closes')).map((one) => one.getBoundingClientRect()).filter(({ width, height }) => width > 0 && height > 0);
    if (!rects.length) continue;
    found.push({ name: selector, left: Math.min(...rects.map(({ left }) => left)), top: Math.min(...rects.map(({ top }) => top)), right: Math.max(...rects.map(({ right }) => right)), bottom: Math.max(...rects.map(({ bottom }) => bottom)) });
  }
  return found;
}, { selectors, isWorst }) as Promise<Box[]>;
/** Has the game say this line, or none, from now on, as it would itself: its introduction too. */
const say = (words: string | undefined) => page.evaluate((long: string | undefined) => {
  const playing = (window as any).castleChecks.minigames.playing;
  if (!playing) return false;
  playing.itsOwn ??= { says: Object.getOwnPropertyDescriptor(playing, 'says'), intro: Object.getOwnPropertyDescriptor(playing, 'intro') };
  let says: PropertyDescriptor | undefined;
  for (let at = playing; at && !says; at = Object.getPrototypeOf(at)) says = Object.getOwnPropertyDescriptor(at, 'says');
  const own = says?.get ? says.get.bind(playing) : () => says?.value;
  Object.defineProperty(playing, 'says', { configurable: true, get: () => ({ ...own(), now: long }) });
  Object.defineProperty(playing, 'intro', { configurable: true, value: long });
  return true;
}, words) as Promise<boolean>;

const overlapsOf = (boxes: readonly Box[]) => boxes.flatMap((one, i) => boxes.slice(i + 1).flatMap((other) => {
  const [wide, high] = [Math.min(one.right, other.right) - Math.max(one.left, other.left), Math.min(one.bottom, other.bottom) - Math.max(one.top, other.top)];
  return wide > 1 && high > 1 ? [`${one.name} and ${other.name} (${Math.round(wide)} by ${Math.round(high)})`] : [];
}));

/** Where the words of a minigame stand and by which rules, for whoever reads of a fault that only a slow machine has. */
const howItIs = () => page.evaluate(() => {
  const now = document.querySelector<HTMLElement>('#minigame-now')!;
  const { left, right, top } = now.getBoundingClientRect();
  return `${innerWidth} wide, body “${document.body.className}”, words from ${Math.round(left)} to ${Math.round(right)} at ${Math.round(top)}, no wider than ${getComputedStyle(now).maxWidth}, “${now.className}”, ${(window as any).castleChecks.minigames.playing?.doing ?? ''}`;
});
const faults: string[] = [];
const left = new Set(asked);
const visits = [...SEEDS.map((seed, i) => ({ seed: String(seed), address: `try=${STARTS[i % STARTS.length]}&seed=${seed}` })), ...Object.entries(OWN).map(([name, address]) => ({ seed: address, address: `${address}&try=${name}` }))];
for (const { seed, address } of visits) {
  if (!left.size) break;
  // No other castle is made for those that only their own has.
  if ([...left].every((name) => OWN[name] && OWN[name] !== seed)) continue;
  await page.setViewportSize(SIZES[0]);
  // Begun at a game that the castle has, which is a heist's way in with no table.
  await page.goto(`http://localhost:4411/castle/?heist&${address}&time=night&weather=clear`);
  if (!(await page.waitForFunction(() => (window as any).castleChecks?.heist.clock.state === 'running', null, limit).then(() => true, () => false))) {
    console.log(`--  castle ${seed} did not begin its heist`);
    continue;
  }
  for (const name of [...left]) {
    const begun = await page.evaluate((name: string) => (window as any).castleChecks.minigames.begin(name, 3, 7), name).catch(() => false);
    if (!begun) continue;
    await page.waitForFunction(() => (window as any).castleChecks.minigames.playing?.seconds > 0.4, null, { timeout: 30_000 }).catch(() => undefined);
    if (!(await page.evaluate(() => (window as any).castleChecks.minigames.isPlaying))) continue;
    left.delete(name);
    for (const size of SIZES) {
      // One that is in parts, as the long shot, may be over by now: it is begun again.
      if (!(await page.evaluate(() => (window as any).castleChecks.minigames.isPlaying))) {
        await page.evaluate((name: string) => (window as any).castleChecks.minigames.begin(name, 3, 7), name);
        await page.waitForFunction(() => (window as any).castleChecks.minigames.playing?.seconds > 0.4, null, { timeout: 30_000 }).catch(() => undefined);
      }
      await page.setViewportSize(size);
      await page.waitForTimeout(250);
      // Drawn twice at this size, however slowly, and a line that was fading as it changed is gone.
      await page.evaluate(() => new Promise((drawn) => { requestAnimationFrame(() => requestAnimationFrame(drawn)); }));
      await page.waitForTimeout(300);
      for (const isWorst of [false, true]) {
        if (isWorst) {
          if (!(await say(LONG))) {
            faults.push(`${name}, ${size.name}: over before it could be looked at its worst`);
            continue;
          }
          await page.waitForTimeout(200);
        }
        const found = overlapsOf(await boxesNow(BOXES, isWorst));
        if (found.length) console.log(`--  ${name}, ${size.name}: ${await howItIs()}`);
        if (found.length) faults.push(`${name}, ${size.name}${isWorst ? ', at its worst' : ''}: ${found.join('; ')}`);
      }
      // As its line fades, which has to stay where it was read until it is gone: slowly, for a machine that draws slowly.
      await page.evaluate(() => { document.querySelector<HTMLElement>('#minigame-now')!.style.transitionDuration = '20s'; });
      await say(undefined);
      await page.evaluate(() => new Promise((drawn) => { requestAnimationFrame(() => requestAnimationFrame(drawn)); }));
      const fading = overlapsOf(await boxesNow(BOXES, true));
      if (fading.length) faults.push(`${name}, ${size.name}, as its line fades: ${fading.join('; ')}`);
      await page.evaluate(() => {
        document.querySelector<HTMLElement>('#minigame-now')!.style.transitionDuration = '';
        const { playing } = (window as any).castleChecks.minigames;
        if (playing) for (const [name, own] of Object.entries(playing.itsOwn as Record<string, PropertyDescriptor | undefined>)) { if (own) Object.defineProperty(playing, name, own); else delete playing[name]; }
      });
      if (pictures) await page.screenshot({ path: join(pictures, `hud-${name}-${size.width}x${size.height}.jpg`), type: 'jpeg', quality: 80 });
    }
    await page.setViewportSize(SIZES[0]);
    await page.evaluate(() => (window as any).castleChecks.minigames.stop());
    console.log(`ok  ${name}, in castle ${seed}`);
  }
}

await browser.close();
server.httpServer.close();
console.log(`not looked at, having no place in these castles: ${[...left].join(', ') || 'none'}`);
for (const fault of faults) console.log(`over one another: ${fault}`);
assert.deepEqual(errors, []);
assert.deepEqual(faults, []);
console.log('ok  no two boxes over one another');

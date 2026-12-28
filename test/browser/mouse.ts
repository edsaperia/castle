// Mouse's four puzzles in the built page, at the size of a phone, each solved by touch on the picture, and her way through the walls:
//   node test/browser/mouse.ts [folder for pictures, or -]
// The trap floor stone by stone, the box bolt by bolt, the clockwork cog by cog and the recipe bottle by bottle, from what
// each run knows of its own answer; that each is then over, with its card, and nothing went wrong on the page. GitHub runs it (docs/CHECKS.md).
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const [pictures = '-'] = process.argv.slice(2);
const outDir = mkdtempSync(join(tmpdir(), 'castle-mouse-'));
const limit = { timeout: 120_000 };
await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4399, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });

/** What to do next, worked out in the page: a tap or a drag, from place to place in the drawing; or nothing, once it is solved. */
type Next = { from: number[]; to?: number[] } | 'wait' | undefined;
const NEXT: Record<string, string> = {
  // The nearest sound stone that nobody has trodden on, beside one that is known.
  trap: `
    if (run.since !== undefined) return undefined;
    if (run.doing !== 'stands' || run.waiting.length) return 'wait';
    const { wide, high, open, isFalse } = run.floor; const { origin, right, away } = place.ground;
    for (const one of [...run.chalked.keys()].sort((a, b) => (b % wide) - (a % wide))) for (const [dx, dy] of [[1, 0], [1, 1], [1, -1], [0, 1], [0, -1], [-1, 0]]) {
      const [x, y] = [one % wide + dx, Math.floor(one / wide) + dy]; const stone = y * wide + x;
      if (x < 0 || y < 0 || x >= wide || y >= high || !open[stone] || isFalse[stone] || run.chalked.has(stone)) continue;
      const [u, v] = [x / 3, y / 3];
      return { from: [origin.x + right.x * u + away.x * v, origin.y + 0.05, origin.z + right.z * u + away.z * v] };
    }`,
  // The next slide of the fewest, by trying every one.
  box: `
    if (run.since !== undefined) return undefined;
    const { bolts } = run.lid; const now = run.at.map(Math.round);
    if (run.at.some((at, k) => Math.abs(at - now[k]) > 0.01)) return 'wait';
    const taken = (all, but) => { const own = new Set(); bolts.forEach((b, k) => { if (k !== but) for (let i = 0; i < b.long; i++) own.add(b.isAcross ? b.row * 6 + all[k] + i : (all[k] + i) * 6 + b.row); }); return own; };
    const seen = new Map([[now.join(), { all: now }]]);
    for (const [key, { all }] of seen) {
      if (all[0] === 4) {
        let one = seen.get(key); while (seen.get(one.before).before !== undefined) one = seen.get(one.before);
        const { k, to } = one.slide; const { long, isAcross, row } = bolts[k];
        const at = (p) => { const [x, y] = isAcross ? [p + long / 2, row + 0.5] : [row + 0.5, p + long / 2]; return on((x - 3) * 0.045, (y - 3) * 0.045); };
        return { from: at(now[k]), to: at(to) };
      }
      all.forEach((from, k) => { const full = taken(all, k); const { long, isAcross, row } = bolts[k]; for (const way of [1, -1]) for (let to = from + way; to >= 0 && to + long <= 6; to += way) {
        const lead = way > 0 ? to + long - 1 : to; if (full.has(isAcross ? row * 6 + lead : lead * 6 + row)) break;
        const next = all.map((p, j) => (j === k ? to : p)); if (!seen.has(next.join())) seen.set(next.join(), { all: next, before: key, slide: { k, to } });
      } });
    }`,
  // Each cog to the peg it was made for, held a little short of it, for it is seen beyond the finger.
  cogs: `
    if (run.since !== undefined) return undefined;
    const { cogs, pegs, answer } = run.works; const at = ({ x, y }, off = 0) => on((x - 14.45 / 2) * 0.035, (y - off - 2.75) * 0.035);
    const cog = cogs.findIndex((_, k) => answer[k] !== undefined && run.placed[k] !== answer[k]);
    return cog < 0 ? 'wait' : { from: at(run.at[cog]), to: at(pegs[answer[cog]], 0.4) };`,
  // The right bottles in their order, and then the pot.
  brew: `
    if (run.since !== undefined) return undefined;
    if (run.pouring !== undefined) return 'wait';
    const at = (x, y) => on((x - 14.45 / 2) * 0.035, (y - 2.75) * 0.035);
    const free = run.answer.findIndex((bottle, k) => run.rack[k] !== bottle);
    return free < 0 ? { from: at(7.95, 3.5) } : { from: at(0.95 + 1.4 * run.answer[free], 1.15) };`,
};

for (const name of Object.keys(NEXT)) {
  const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' })).newPage();
  const errors: string[] = [];
  page.on('pageerror', (error: Error) => errors.push(error.message));
  await page.goto(`http://localhost:4399/castle/?minigame=${name}&round=1&seed=9`);
  await page.waitForFunction(() => (window as any).castleChecks?.minigames.playing?.run?.time > 0.1, null, limit);
  const next = () => page.evaluate((body: string) => {
    const { playing } = (window as any).castleChecks.minigames;
    const { run, place } = playing;
    const eye = place.over ?? place.ground.camera;
    /** A place on the bench: so far to the right of its middle, and so far away, 0.7 m up. */
    const on = (u: number, v: number) => [place.at.x + place.right.x * u + place.away.x * v, place.at.y + 0.35, place.at.z + place.right.z * u + place.away.z * v];
    const own = new Function('run', 'place', 'on', body)(run, place, on);
    if (!own || own === 'wait') return own;
    const onPicture = ([x, y, z]: number[]) => {
      const [dx, dy, dz] = [x - eye.x, y - eye.y, z - eye.z];
      const [sin, cos, ps, pc] = [Math.sin(eye.yaw), Math.cos(eye.yaw), Math.sin(eye.pitch), Math.cos(eye.pitch)];
      const level = -dx * sin - dz * cos;
      const [ahead, up] = [level * pc + dy * ps, dy * pc - level * ps];
      const scale = ((eye.zoom ?? 1) / Math.tan(Math.PI / 6)) * (innerHeight / 2);
      return [innerWidth / 2 + ((dx * cos - dz * sin) / ahead) * scale, innerHeight / 2 - (up / ahead) * scale];
    };
    return { from: onPicture(own.from), ...(own.to && { to: onPicture(own.to) }) };
  }, NEXT[name]) as Promise<Next>;
  let moves = 0;
  for (let tries = 0; tries < 400; tries++) {
    const move = await next();
    if (!move) break;
    if (move === 'wait') { await page.waitForTimeout(60); continue; }
    if (++moves === 2 && pictures !== '-') await page.screenshot({ path: join(pictures, `mouse-${name}.jpg`), type: 'jpeg', quality: 82 });
    // Down and up in one go, for a picture here takes longer than a tap may.
    await page.evaluate(({ from: [x, y], to }: { from: number[]; to?: number[] }) => {
      const own = document.elementFromPoint(x, y)!;
      const send = (type: string, [clientX, clientY]: number[]) => own.dispatchEvent(new PointerEvent(type, { clientX, clientY, pointerId: 1, pointerType: 'touch', isPrimary: true, bubbles: true, button: 0, buttons: 1 }));
      // The page has made no such finger, so it cannot be kept by the picture.
      own.setPointerCapture = () => {};
      send('pointerdown', [x, y]);
      if (to) for (const k of [0.4, 0.8, 1]) send('pointermove', [x + (to[0] - x) * k, y + (to[1] - y) * k]);
      send('pointerup', to ?? [x, y]);
    }, move);
    await page.waitForTimeout(350);
  }
  await page.waitForSelector('#minigame-card:not([hidden])', limit);
  const result = await page.evaluate(() => (window as any).castleChecks.minigames.playing.run.result) as { grade: string; noises: number; mistakes: number };
  assert.equal(result.mistakes, 0, `the ${name} needed no help`);
  assert.equal(result.noises, 0);
  assert.deepEqual(errors, []);
  console.log(`ok  the ${name} is solved by touch, in ${moves} moves: ${await page.locator('#minigame-card h2, #minigame-card p').first().textContent()}`);
  await page.context().close();
}

// Inside the walls, by the stick, with a wrong turn first and the way back from it.
{
  const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' })).newPage();
  const errors: string[] = [];
  page.on('pageerror', (error: Error) => errors.push(error.message));
  await page.goto('http://localhost:4399/castle/?minigame=walls&round=1&seed=6');
  await page.waitForFunction(() => (window as any).castleChecks?.minigames.playing?.run?.time > 0.1, null, limit);
  const session = await page.context().newCDPSession(page);
  const touch = (type: string, ...touchPoints: { x: number; y: number }[]) => session.send('Input.dispatchTouchEvent', { type, touchPoints });
  let held = '';
  /** Holds the stick one way, or lets it go. */
  const push = async (way: string) => {
    if (way === held) return;
    if (held) await touch('touchEnd');
    held = way;
    if (!way) return;
    await touch('touchStart', { x: 110, y: 290 });
    const [dx, dy] = { up: [0, -60], down: [0, 60], left: [-60, 0], right: [60, 0] }[way]!;
    await touch('touchMove', { x: 110 + dx, y: 290 + dy });
  };
  const wayOf = (name: string) => (name.includes('left') ? 'left' : name.includes('right') ? 'right' : 'up');
  let hasErred = false;
  let hasTurned = false;
  for (let tries = 0; tries < 900; tries++) {
    const now = await page.evaluate(() => { const { doing, options, turns, result } = (window as any).castleChecks.minigames.playing.run; return { doing, turns, names: options.map(({ name }: { name: string }) => name), isOver: !!result }; }) as { doing: string; turns: string[]; names: string[]; isOver: boolean };
    if (now.isOver) break;
    if (now.doing === 'chooses') {
      await push('');
      await page.waitForTimeout(120);
      const wrong = now.names.find((name) => name !== now.turns[0])!;
      if (!hasErred && pictures !== '-') await page.screenshot({ path: join(pictures, 'mouse-walls.jpg'), type: 'jpeg', quality: 82 });
      await push(wayOf(hasErred ? now.turns[0] : wrong));
      hasErred = true;
      await page.waitForFunction(() => (window as any).castleChecks.minigames.playing.run.doing !== 'chooses', null, limit);
    } else if (now.doing === 'blocked') { await push('down'); hasTurned = true; }
    else if (now.doing === 'goes') await push('up');
    else await push('');
    await page.waitForTimeout(60);
  }
  await push('');
  await page.waitForSelector('#minigame-card:not([hidden])', limit);
  const { mistakes } = await page.evaluate(() => (window as any).castleChecks.minigames.playing.run.result) as { mistakes: number };
  assert.ok(hasTurned, 'the wrong way was blocked');
  assert.equal(mistakes, 1);
  assert.deepEqual(errors, []);
  console.log('ok  the way through the walls is gone by the stick, back from a wrong turn and out');
  await page.context().close();
}
await browser.close();
await server.close();
process.exit(0);

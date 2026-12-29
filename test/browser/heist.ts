// The heist in the real castle, on `vite preview` of the build, at the size of a phone held sideways:
//   node test/browser/heist.ts [folder for pictures, or -]
// With `?heist`, and no tavern before it (`tavernStart.ts` has that), the castle is built round its heist, and the player starts as the fox in the room behind the open window; the clock starts as
// they set out; each next beat puts the player where its own one of the crew is, as that animal;
// each beat's line shows in turn as the player reaches each place; the last ends the heist with each beat's time against
// its target; and a plan left too long is blown, and *Start again* puts the player back at the start. The box of words
// keeps clear of the cog. GitHub runs it (docs/CHECKS.md); it needs a global Playwright, as `iphone.ts`.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { letBatIn } from '../helpers/playGlide.ts';
import { playOut } from '../helpers/playOut.ts';
import { pressDeeds } from '../helpers/pressDeeds.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const pictures = process.argv[2] === '-' ? undefined : process.argv[2];
const outDir = mkdtempSync(join(tmpdir(), 'castle-heist-'));
const limit = { timeout: 120_000 };
const step = (text: string) => console.log(`ok  ${text}`);

await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4398, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: pictures ? 2 : 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
const page = await context.newPage();
await pressDeeds(page);
const errors: string[] = [];
page.on('pageerror', (error: Error) => errors.push(error.message));
const picture = async (name: string) => { if (pictures) await page.screenshot({ path: join(pictures, `${name}.jpg`), type: 'jpeg', quality: 82 }); };
const words = () => page.textContent('#heist') as Promise<string>;
const heist = <T>(read: string) => page.evaluate((read: string) => new Function('heist', `return ${read}`)((window as any).castleChecks.heist), read) as Promise<T>;
const placeAt = (spot: { x: number; y: number; z: number }, yaw = 0) => page.evaluate(([x, y, z, yaw]: number[]) => (window as any).castleChecks.placePlayer(x, y + 0.02, z, yaw), [spot.x, spot.y, spot.z, yaw]);

// The timeline page, on a phone held upright, scrolls to its last beat: with a wheel, for a script can scroll even a page
// that is stuck.
const upright = await (await browser.newContext({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' })).newPage();
await upright.goto('http://localhost:4398/castle/heist.html?seed=6');
await upright.waitForSelector('#beats li', limit);
await upright.mouse.move(195, 300);
await upright.mouse.wheel(0, 100_000);
await upright.waitForFunction(() => scrollY > 0 && document.querySelector('#beats li:last-child')!.getBoundingClientRect().bottom <= innerHeight, null, { timeout: 5000 });
await upright.close();
step('the timeline page scrolls to its last beat on a phone');

// Castle 6: its Bat glides in, at a window Fox opens for him (seed 3, before, has its Bat over the roofs by his rope since
// night batch 29, whose way in is a minigame of its own).
await page.goto('http://localhost:4398/castle/?heist&tavern=no&seed=6&offer=walk&time=noon&season=summer&weather=clear');
await page.waitForFunction(() => document.querySelector<HTMLElement>('#view')?.dataset.player && !document.body.classList.contains('making'), null, limit);
await page.waitForFunction(() => (window as any).castleChecks.heist.plan, null, limit);
await page.waitForFunction(() => document.querySelector('#heist')?.textContent?.includes('The clock starts as you set out'), null, limit);
const count = await heist<number>('heist.plan.beats.length');
assert.ok(count >= 4, `${count} beats`);
assert.equal(await heist<string>('heist.clock.state'), 'waiting');
await picture('heist-0-the-road');
// The box of words keeps clear of the cog.
const [box, cog] = await Promise.all(['#heist', '#cog'].map((selector) => page.locator(selector).boundingBox()));
assert.ok(box && cog && (box.x + box.width < cog.x || box.y > cog.y + cog.height), `the words at ${JSON.stringify(box)}, the cog at ${JSON.stringify(cog)}`);
const starts = await heist<{ who: string; by: string; at: { x: number; y: number; z: number } }[]>('heist.plan.starts');
assert.deepEqual(starts.map(({ who }) => who), ['fox', 'mouse', 'bat', 'dachshund']);
const here = () => page.evaluate(() => { const { heist, fox } = (window as any).castleChecks; return { ...heist.player, animal: fox().animal }; }) as Promise<{ x: number; y: number; z: number; animal: string }>;
const isAt = async (spot: { x: number; z: number }, animal: string) => {
  // The player is where the last picture had them.
  await page.evaluate(() => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); }));
  const now = await here();
  assert.ok(Math.hypot(now.x - spot.x, now.z - spot.z) < 0.3 && now.animal === animal, `the ${now.animal} at ${now.x}, ${now.z}, and not the ${animal} at ${spot.x}, ${spot.z}`);
};
await isAt(starts[0].at, 'fox');
step(`a plan of ${count} beats is made; the player is the fox in the room behind the open window, and the clock waits for them to set out`);

// Setting out: the clock starts. The cues for sounds are listened for from here on.
await page.evaluate(() => {
  (window as any).heard = [];
  addEventListener('heist-cue', (event) => (window as any).heard.push((event as CustomEvent).detail));
  (window as any).cuts = [];
  [(window as any).added, (window as any).faces] = [[], []];
  // Each addition, and the countdown as it shows in the next picture, "+" and all: a slow machine's pictures are far apart.
  addEventListener('heist-countdown', (event) => {
    (window as any).added.push((event as CustomEvent).detail);
    if (!(event as CustomEvent).detail.added) return;
    // In the first of the next pictures that has the "+", which is there for 2.5 s of play: on a slow machine, two pictures or three.
    const look = (more: number) => requestAnimationFrame(() => {
      const face = document.querySelector('#heist-countdown')!.textContent!;
      if (face.includes('+') || more === 0) (window as any).faces.push(face);
      else look(more - 1);
    });
    look(4);
  });
  addEventListener('heist-cut', (event) => (window as any).cuts.push({ ...(event as CustomEvent).detail, state: (window as any).castleChecks.heist.clock.state }));
});
// A few steps on from the start.
const setOut = async () => placeAt({ x: starts[0].at.x + 0.4, y: starts[0].at.y, z: starts[0].at.z });
await setOut();
await page.waitForFunction(() => (window as any).castleChecks.heist.clock.state === 'running', null, { timeout: 10_000 });
await page.waitForFunction(() => /\b(door|arch|gate|stair|way out)\b/.test(document.querySelector('#heist .heist-line')?.textContent ?? ''), null, { timeout: 10_000 });
await page.waitForFunction(() => getComputedStyle(document.querySelector('#heist')!).opacity === '1', null, { timeout: 5_000 });
assert.match(await page.textContent('#heist .heist-clock') as string, /· To /);
await picture('heist-1-setting-out');
// The countdown: on the screen, the first scene's time added as it starts, clear of the cog, the stick and the buttons.
const face = await (await page.waitForFunction(() => (window as any).faces[0], null, { timeout: 10_000 })).jsonValue() as string;
assert.match(face, /^\d+:\d\d\+\d+:\d\d(time for this scene)?$/);
const countdownClear = await page.evaluate(() => {
  const box = document.querySelector('#heist-countdown')!.getBoundingClientRect();
  return ['#cog', '#move-stick', '#jump', '#crouch', '#heist'].filter((selector) => { const r = document.querySelector(selector)?.getBoundingClientRect(); return r && r.width && box.left < r.right && r.left < box.right && box.top < r.bottom && r.top < box.bottom; });
});
assert.deepEqual(countdownClear, [], 'the countdown clear of the cog, the stick, the buttons and the words');
step(`the countdown shows as the first scene starts, with what it adds: "${face}"`);
// A phone locked in the middle of a scene: the one long picture when it is opened again does not spend the countdown.
// Where a scene begins in those seconds its time is added, and so is that of a minigame just placed in this one (the plan is
// then another): either would hide what the picture spent, and it is locked again.
const locked = await page.evaluate(async () => {
  const { heist } = (window as any).castleChecks;
  let isAdded = false;
  const note = ({ detail }: any) => { isAdded ||= Boolean(detail.added); };
  addEventListener('heist-countdown', note);
  for (let tries = 0; tries < 4; tries++) {
    isAdded = false;
    const [left, plan, until] = [heist.left, heist.plan, performance.now() + 6000];
    while (performance.now() < until);
    await new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); });
    if (!isAdded && heist.plan === plan) {
      removeEventListener('heist-countdown', note);
      return left - heist.left;
    }
  }
  return NaN;
});
assert.ok(locked > 0 && locked < 4, `6 s with no pictures took ${locked} s off the countdown`);
step(`6 s with no pictures, as on a locked phone, take ${locked.toFixed(1)} s off the countdown`);
step(`setting out the clock starts, and the words come back with the first line, and where the beat goes: "${await page.textContent('#heist .heist-line')}" / "${await page.textContent('#heist .heist-clock')}"`);
/** Puts the player in the middle of a cell of a room, on a floor. */
/** Puts the player in the middle of a cell of a room: its first, or the one farthest from somewhere (x and z), as one passing by. */
const intoRoom = (room: string, floor?: number, on = page, awayFrom?: { x: number; z: number }) => on.evaluate(([room, floor, away]: [string, number | undefined, { x: number; z: number } | undefined]) => {
  const { castle, placePlayer } = (window as any).castleChecks;
  const { storeys } = castle().dressed;
  const own = storeys.plan.rooms.find(({ id }: { id: string }) => id === room);
  const far = (cell: string) => { const [x, y] = storeys.cells.get(cell).centre; return away ? Math.hypot(x - away.x, -y - away.z) : 0; };
  const cell = away ? [...own.cells].sort((a: string, b: string) => far(b) - far(a))[0] : own.cells[0];
  const [x, y] = storeys.cells.get(cell).centre;
  placePlayer(x, ((floor ?? own.floor) - 1) * 2 + 0.02, -y, 0);
}, [room, floor, awayFrom] as [string, number | undefined, { x: number; z: number } | undefined]);
let isWrongTried = false;
/** What has been seen of the change between two scenes, part by part, and what was said. */
interface Seen { parts: string[]; said: string[]; clock: number[]; isOver: boolean[] }
/**
 * The change after a scene (src/heist/scenes/), or the end of the heist: skipped a shot at a time, or watched to its end, which
 * takes some ten seconds. Its parts and its words are listened for from the page's side, for a slow machine draws few pictures.
 */
let changesSeen = 0;
await page.evaluate(() => {
  const { scenes, heist } = (window as any).castleChecks;
  // Each with the beat that it goes on to: one that ends as it begins has its change right after the one before.
  const changes: { beat: number; parts: string[]; said: string[]; clock: number[]; isOver: boolean[] }[] = (window as any).changes = [];
  let wasPlaying = false;
  const look = () => {
    requestAnimationFrame(look);
    const isPlaying = scenes.isPlaying;
    // A picture that took long may have the end of one, a scene that is over at once, and the next one's beginning.
    if (isPlaying && (!wasPlaying || changes.at(-1)!.beat !== heist.clock.beat)) changes.push({ beat: heist.clock.beat, parts: [], said: [], clock: [], isOver: [] });
    wasPlaying = isPlaying;
    if (!isPlaying) return;
    const seen = changes.at(-1)!;
    const words = document.querySelector<HTMLElement>('#heist-says')!;
    if (scenes.part && seen.parts.at(-1) !== scenes.part) {
      seen.parts.push(scenes.part);
      seen.clock.push(heist.clock.elapsed);
      seen.isOver.push(getComputedStyle(document.querySelector('#cog')!).visibility === 'hidden');
    }
    if (!words.hidden && seen.said.at(-1) !== words.textContent) seen.said.push(words.textContent!);
  };
  look();
});
const change = async (isWatched = false, name?: string): Promise<Seen> => {
  await page.waitForFunction((count: number) => (window as any).changes.length > count, changesSeen, { timeout: 15_000 });
  const which = changesSeen++;
  if (name && pictures) {
    // Put at a time in each part, for a slow machine is past it before a picture is taken.
    for (const [part, time] of [['closing', 1.9], ['plan', 5], ['the-next', 6], ['opening', 9.2]] as const) {
      await page.evaluate((time: number) => (window as any).castleChecks.scenes.seek(time), time);
      await page.evaluate(() => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); }));
      await picture(`${name}-${part}`);
    }
  }
  if (!isWatched) {
    await page.waitForFunction(() => {
      const { scenes } = (window as any).castleChecks;
      if (scenes.isPlaying) scenes.skip();
      return !scenes.isPlaying;
    }, null, { timeout: 30_000, polling: 400 });
  }
  await page.waitForFunction(() => !(window as any).castleChecks.scenes.isPlaying, null, { timeout: 60_000 });
  await page.evaluate(() => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); }));
  return page.evaluate((which: number) => (window as any).changes[which], which);
};
/** At an offer between rounds, walks room by room along one of its ways until it is taken: the door out or further in. */
const choose = async (way: 'out' | 'deeper') => {
  await page.waitForFunction((way: string) => (window as any).castleChecks.heist.offerWays?.[way], way, { timeout: 10_000 });
  const rooms = await heist<{ room: string; floor: number }[]>(`heist.offerWays.${way}.segments`);
  // Going deeper, one passes the way out by, rather than standing at it, where the way out goes the same way at first.
  const outAt = way === 'deeper' ? await heist<{ x: number; z: number }>('heist.offerWays.outAt') : undefined;
  for (let k = 1; k < rooms.length; k++) {
    await intoRoom(rooms[k].room, rooms[k].floor, page, outAt);
    const gone = await (await page.waitForFunction(([way, k]: [string, number]) => {
      const { heist } = (window as any).castleChecks;
      return heist.offer === undefined ? 'taken' : heist.offerWays[way].at >= k && 'not yet';
    }, [way, k] as [string, number], { timeout: 10_000 })).jsonValue();
    if (gone === 'taken') return;
  }
  // A way out that the way deeper goes on through is taken at the way out itself: the gate, or the window they came in by.
  if (way === 'out') {
    await placeAt(await heist<{ x: number; y: number; z: number }>('heist.offerWays.outAt'));
    await page.waitForFunction(() => (window as any).castleChecks.heist.offer === undefined, null, { timeout: 10_000 });
    return;
  }
  throw new Error(`walked the whole way ${way} and the offer still stands`);
};
// Into the next room of the way: the step is ticked.
const waySegments = () => heist<{ room: string; floor: number; out: number }[]>('heist.guiding.segments');
let segments = await waySegments();
// A minigame in that room begins as one comes in. It is played first, and the way told anew from there, with nothing to tick yet.
if (segments.length >= 3 && await heist<string | undefined>('heist.plan.beats[0].game?.room') === segments[1].room) {
  await intoRoom(segments[1].room, segments[1].floor);
  await page.waitForFunction(() => (window as any).castleChecks.minigames.isPlaying, null, { timeout: 10_000 });
  await playOut(page);
  await page.waitForFunction((room: string) => { const { heist, minigames } = (window as any).castleChecks; return !minigames.isPlaying && heist.guiding?.segments[0].room === room; }, segments[1].room, { timeout: 10_000 });
  segments = await waySegments();
}
if (segments.length >= 3) {
  // A minigame that the beat has in that room would begin instead, and whether its place has been found by now hangs on the machine.
  await page.evaluate((room: string) => { const { heist } = (window as any).castleChecks; const beat = heist.plan.beats[heist.clock.beat]; if (beat.game?.room === room) delete beat.game; }, segments[1].room);
  // Looked for from before they step in: it is gone again after 2.5 s, which a slow page can take to begin looking.
  const isTicked = page.waitForFunction(() => {
    const [done, next] = ['#heist .heist-done', '#heist .heist-line'].map((selector) => document.querySelector(selector)?.textContent ?? '');
    return done.startsWith('✓ ') && `"${done}", then "${next}"`;
  }, null, { timeout: 20_000 });
  await intoRoom(segments[1].room, segments[1].floor);
  const ticked = await (await isTicked).jsonValue();
  await picture('heist-1-a-step-ticked');
  step(`in the next room of the way, the step is ticked: ${ticked}`);
  // Into a room off the way, next to one on it: said at once, and how to put it right. The first room on the way, after
  // the one just entered, with a way out that is off the way; the player is taken there room by room, then off.
  const { k, off } = await page.evaluate((segments: { room: string; floor: number }[]) => {
    const { castle } = (window as any).castleChecks;
    const { storeys } = castle().dressed;
    const rooms = new Set(segments.map(({ room }) => room));
    for (let k = 1; k < segments.length - 1; k++) {
      const here = segments[k];
      if (storeys.plan.rooms.find(({ id }: { id: string }) => id === here.room)?.kind.startsWith('stair')) continue;
      for (const { floor, between } of storeys.plan.openings) {
        if (floor !== here.floor) continue;
        const [a, b] = between.map((cell: string) => storeys.at(floor, cell));
        if (!a?.id || !b?.id) continue;
        if (a.id === here.room && !rooms.has(b.id) && b.kind !== 'courtyard') return { k, off: b.id as string };
        if (b.id === here.room && !rooms.has(a.id) && a.kind !== 'courtyard') return { k, off: a.id as string };
      }
    }
    return { k: 0, off: undefined };
  }, segments);
  for (let i = 2; i <= k; i++) {
    await intoRoom(segments[i].room, segments[i].floor);
    await page.waitForFunction((i: number) => (window as any).castleChecks.heist.guiding.at === i, i, { timeout: 10_000 });
  }
  if (off) {
    await intoRoom(off, segments[k].floor);
    isWrongTried = true;
    const wrong = await (await page.waitForFunction(() => {
      const words = document.querySelector('#heist .heist-line.is-wrong')?.textContent ?? '';
      return words.startsWith('That’s not the plan.') && words;
    }, null, { timeout: 10_000 })).jsonValue();
    await picture('heist-1-the-wrong-way');
    step(`in a room off the way: "${wrong}"`);
  }
}

type Spot = { x: number; y: number; z: number };
const facing = (from: Spot, to: Spot) => Math.atan2(from.x - to.x, from.z - to.z);
/**
 * The key, in beat `i`: taken from its nail, and handed on as two of its hands meet, whoever is played walking up to the
 * other. Told, the line said near each is waited for, and pictures taken; else it is only done, as a quick player does it.
 */
async function keyScene(i: number, isTold: boolean) {
  const key = await heist<{ handed: number; key: { at: Spot; facing: [number, number]; room: string; hands: { who: string; beat: number }[]; door: number } } | undefined>('heist.keys[0]');
  // In a scene before it can be taken, the key on its nail, from out in front of it and to each side in turn, so that the
  // one played is not in front of it.
  if (pictures && isTold && key && key.handed === 0 && !isKeyPictured && i < key.key.hands[0].beat) {
    await page.waitForFunction(() => !(window as any).castleChecks.heist.isCutting, null, limit);
    const { at, facing: out } = key.key;
    // Square on to the wall, a little to one side, so that the key is seen beside the one played and not behind them.
    for (const [n, side] of [1, -1].entries()) {
      const back = { x: at.x + out[0] * 1.6 - out[1] * 0.6 * side, y: at.y - 0.6, z: at.z - out[1] * 1.6 - out[0] * 0.6 * side };
      await placeAt(back, facing({ x: at.x + out[0], y: 0, z: at.z - out[1] }, at));
      await page.waitForTimeout(800);
      await picture(`heist-link-key-on-its-nail-${n + 1}`);
    }
    isKeyPictured = true;
  }
  if (key && key.key.hands.some(({ beat }) => beat === i)) {
    await page.waitForFunction(() => !(window as any).castleChecks.heist.isCutting, null, limit);
    const { at, facing: out, hands } = key.key;
    const floor = at.y - 0.6;
    if (key.handed === 0 && hands[0].beat === i) {
      // Near it, the line says to take it; unless it was taken as they came in, by a window beside it.
      const back = { x: at.x + out[0] * 2, y: floor, z: at.z - out[1] * 2 };
      await placeAt(back, facing(back, at));
      // A minigame in its room is played first, as it would be on the way in; then back to the key.
      await page.evaluate(() => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); }));
      if (await page.evaluate(() => (window as any).castleChecks.minigames.isPlaying)) {
        await playOut(page);
        await page.waitForFunction(() => !(window as any).castleChecks.minigames.isPlaying, null, limit);
        await placeAt(back, facing(back, at));
      }
      if (isTold) {
        await page.waitForFunction(() => document.querySelector('#heist .heist-line')?.textContent === 'We take the key.' || (window as any).castleChecks.heist.keys[0].handed >= 1, null, { timeout: 10_000 }).catch(async (error: unknown) => {
          console.log('near the key:', JSON.stringify(await page.evaluate(() => { const { heist, player } = (window as any).castleChecks; return { line: document.querySelector('#heist .heist-line')?.textContent, keyLine: heist.keyLine, playing: heist.playing, cutting: heist.isCutting, handed: heist.keys[0].handed, beat: heist.clock.beat, state: heist.clock.state, who: heist.plan.beats[heist.clock.beat].who, player: player(), key: heist.keys[0].key.at }; })));
          throw error;
        });
        keyLineSeen = await page.evaluate(() => document.querySelector('#heist .heist-line')?.textContent ?? '');
      }
      keyTaken = await heist<string>(`heist.plan.beats[${i}].links.find(({ kind }) => kind === 'key').words`);
      // Where taking it is what ends the scene, it is taken there at the end, as the scene's own end is reached (endOf
      // says that is under the nail); else now, for the scene goes on with it.
      if (await heist<number>(`heist.plan.beats[${i}].hand`) !== 1) {
        const under = { x: at.x + out[0] * 0.5, y: floor, z: at.z - out[1] * 0.5 };
        await placeAt(under, facing(under, at));
        await page.waitForFunction(() => (window as any).castleChecks.heist.keys[0].handed >= 1, null, { timeout: 10_000 });
      }
    }
    // Each of its hands after the first, whose beat this is: whoever is played walks up to the other, where they were left.
    for (let k = 1; k < hands.length; k++) {
      if (hands[k].beat !== i) continue;
      const playing = await heist<string>(`heist.plan.beats[${i}].who`);
      const other = playing === hands[k].who ? hands[k - 1].who : hands[k].who;
      const there = await heist<Spot>(`heist.spotOf('${other}')`);
      const me = await page.evaluate(() => { const { x, y, z } = (window as any).castleChecks.player(); return { x, y, z }; });
      const far = Math.hypot(me.x - there.x, me.z - there.z) || 1;
      // Some steps off, towards where the player was, facing them: the line says to give it, if the player has it.
      const near = { x: there.x + ((me.x - there.x) / far) * 2.5, y: there.y, z: there.z + ((me.z - there.z) / far) * 2.5 };
      await placeAt(near, facing(near, there));
      if (isTold && playing === hands[k - 1].who) {
        await page.waitForFunction((line: string) => document.querySelector('#heist .heist-line')?.textContent === line, other === 'fox' ? 'So the key comes over to me, just here.' : `So the key goes over to ${({ dachshund: 'our dog', mouse: 'our mouse', bat: 'our bat' } as Record<string, string>)[other]}, just here.`, { timeout: 10_000 });
        if (pictures && k === hands.length - 1) {
          await page.waitForTimeout(800);
          await picture('heist-link-key-given');
        }
      }
      await placeAt({ x: there.x + ((me.x - there.x) / far) * 0.6, y: there.y, z: there.z + ((me.z - there.z) / far) * 0.6 }, facing(near, there));
      await page.waitForFunction((k: number) => (window as any).castleChecks.heist.keys[0].handed >= k + 1, k, { timeout: 10_000 });
      if (k === hands.length - 1) keyBrought = await heist<string>(`heist.plan.beats[${i}].links.filter(({ kind }) => kind === 'key').at(-1).words`);
    }
  }
  return key;
}

// Each beat in turn, by putting the player where its way ends; before the first thing is taken, a look at it.
let isThingSeen = false;
/** Whether a change has been watched whole. */
let isWatchedOnce = false;
let isPicturedOnce = false;
const whose = await heist<string[]>('heist.plan.beats.map(({ who }) => who)');
/** The offers made between rounds. */
const offered: string[] = [];
/** Where each of the crew was last. */
const last = new Map(starts.map(({ who, at }) => [who, at]));
/** The links met on the way, by their words. */
const links: string[] = [];
/** The door of the first, and whether it has been seen open by the one who needed it. */
let linkDoor: { at: [number, number, number]; out: [number, number]; for: number } | undefined;
let isDoorSeen = false;
/** The key's links, as said, and whether its door was opened with it. */
let [keyTaken, keyBrought, keyDoorOpened] = ['', '', false];
/** Whether the key has been pictured on its nail, and the line said as its first hand came near it. */
let [isKeyPictured, keyLineSeen] = [false, ''];
/** The lamps-out link's words, once its room was seen dark, and whether it has been pictured dark. */
let darkSeen = '';
let isDarkPictured = false;
for (let i = 0; i < count; i++) {
  let end = await heist<{ x: number; y: number; z: number }>(`heist.endOf(${i})`);
  const item = await heist<{ at: { x: number; y: number; z: number } } | undefined>(`heist.plan.beats[${i}].item`);
  if (item && !isThingSeen && pictures) {
    // A step back from where it is reached, facing it.
    const [dx, dz] = [end.x - item.at.x, end.z - item.at.z];
    const far = Math.hypot(dx, dz) || 1;
    const back = { x: item.at.x + (dx / far) * 0.9, y: end.y, z: item.at.z + (dz / far) * 0.9 };
    await placeAt(back, Math.atan2(dx, dz));
    await page.waitForTimeout(800);
    await picture(`heist-${i + 2}-the-${(await heist<string>(`heist.plan.beats[${i}].item.kind`)).toLowerCase().replace(' ', '-')}`);
    isThingSeen = true;
  }
  // The one who needs the door, in their own scene, sees it standing open from their side.
  if (pictures && linkDoor?.for === i && !isDoorSeen) {
    await page.waitForFunction(() => !(window as any).castleChecks.heist.isCutting, null, limit);
    const [x, y, z] = linkDoor.at;
    await placeAt({ x: x - linkDoor.out[0] * 1.2, y: z, z: -(y - linkDoor.out[1] * 1.2) }, Math.atan2(-linkDoor.out[0], linkDoor.out[1]));
    await page.waitForTimeout(800);
    await picture('heist-link-door-open');
    isDoorSeen = true;
  }
  const key = await keyScene(i, true);
  // Where the beat ends is known only once the key has come to whoever it was for in it (endOf says where it is next till then).
  if (key) end = await heist<{ x: number; y: number; z: number }>(`heist.endOf(${i})`);
  const locked = key && await heist<{ at: [number, number, number]; out: [number, number]; for: number } | undefined>(`heist.doors.find(({ door }) => door.lock === 'key' && door.for === ${i})?.door`);
  if (key && locked) {
    await page.waitForFunction(() => !(window as any).castleChecks.heist.isCutting, null, limit);
    const solid = () => page.evaluate(([x, y, z]: number[]) => (window as any).castleChecks.castle().level.nearest(x, -y, z + 0.3, z + 1.2, 0.05) !== undefined, locked.at);
    assert.equal(await solid(), true, 'the locked door is solid until it is opened');
    const [x, y, z] = locked.at;
    const door = { x, y: z, z: -y };
    const back = { x: x + locked.out[0] * 1.5, y: z, z: -(y + locked.out[1] * 1.5) };
    await placeAt(back, facing(back, door));
    await page.waitForFunction(() => document.querySelector('#heist .heist-line')?.textContent === 'We unlock the door.', null, { timeout: 10_000 });
    if (pictures) {
      await page.waitForTimeout(800);
      await picture('heist-link-key-door-locked');
    }
    await placeAt({ x: x + locked.out[0] * 0.4, y: z, z: -(y + locked.out[1] * 0.4) }, facing(back, door));
    await page.waitForFunction((i: number) => (window as any).castleChecks.heist.doors.find(({ door }: { door: { for: number; lock?: string } }) => door.lock === 'key' && door.for === i).share === 1, i, { timeout: 10_000 });
    assert.equal(await solid(), false, 'the door it unlocked is open');
    if (pictures) {
      await placeAt(back, facing(back, door));
      await page.waitForTimeout(800);
      await picture('heist-link-key-door-open');
    }
    keyDoorOpened = true;
  }
  // The lamps out: the room seen lit before the shot, and dark once it is done. Pictured from the same place, by the first
  // of the crew from the one who crosses it on who is not Bat, whose wings fill the picture when the camera is pressed close.
  const darkLink = await heist<{ room: string; by: number; for: number; at: { x: number; y: number; z: number }; words: string } | undefined>('heist.plan.darks && (({ room, by, for: need }, { at, words }) => ({ room, by, for: need, at, words }))(heist.plan.darks[0], heist.plan.beats[heist.plan.darks[0].by].links.find(({ kind }) => kind === "dark"))');
  if (darkLink && (i === darkLink.by - 1 || (i >= darkLink.for && !isDarkPictured))) {
    await page.waitForFunction(() => !(window as any).castleChecks.heist.isCutting, null, limit);
    assert.equal(await heist<boolean>(`heist.dark.has('${darkLink.room}')`), i >= darkLink.for, i >= darkLink.for ? 'the room is dark once the shot is done' : 'the room is lit before the shot');
    if (i === darkLink.for) darkSeen = darkLink.words;
    const isBat = await heist<string>(`heist.plan.beats[${i}].who`) === 'bat';
    if (pictures && !(i >= darkLink.for && isBat)) {
      await placeAt(darkLink.at, 0.6);
      await page.waitForTimeout(1200);
      await picture(i >= darkLink.for ? 'heist-link-dark-out' : 'heist-link-dark-lit');
      if (i >= darkLink.for) isDarkPictured = true;
    }
  }
  // A link: the door that one of the crew unbars for another is shut and solid until they come up to it on its barred side.
  const link = await heist<{ share: number; door: { at: [number, number, number]; out: [number, number]; for: number } } | undefined>(`heist.doors.find(({ door }) => door.by === ${i} && door.lock !== 'key')`);
  if (link) {
    // Once the change to this scene is over.
    await page.waitForFunction(() => !(window as any).castleChecks.heist.isCutting, null, limit);
    const solid = () => page.evaluate(([x, y, z]: number[]) => (window as any).castleChecks.castle().level.nearest(x, -y, z + 0.3, z + 1.2, 0.05) !== undefined, link.door.at);
    assert.equal(link.share, 0);
    assert.equal(await solid(), true, 'the door is solid while it is shut');
    const goal = await heist<string>(`heist.plan.beats[${i}].links.map(({ words }) => words).join(' ')`);
    assert.match(goal, /^(I unbar|(?:The|Our) (?:mouse|bat|dog)(?: friend)? unbars) a door, so that (I|(?:the|our) (?:mouse|bat|dog)(?: friend)?) can come through\.$/);
    // In the door's room, a step or two back from it and out of reach, facing it: the line is which door, "We unbar the door to …"
    const [x, y, z] = link.door.at;
    const near = { x: x + link.door.out[0] * 0.9, y: z, z: -(y + link.door.out[1] * 0.9) };
    await placeAt(near, Math.atan2(link.door.out[0], -link.door.out[1]));
    // A minigame in its room is played first, as it would be on the way in; then back to the door.
    await page.evaluate(() => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); }));
    if (await page.evaluate(() => (window as any).castleChecks.minigames.isPlaying)) {
      await playOut(page);
      await page.waitForFunction(() => !(window as any).castleChecks.minigames.isPlaying, null, limit);
      await placeAt(near, Math.atan2(link.door.out[0], -link.door.out[1]));
    }
    await page.waitForFunction(() => /^We unbar the door( to .+)?\.$/.test(document.querySelector('#heist .heist-line')?.textContent ?? ''), null, { timeout: 10_000 }).catch(async (error: unknown) => {
      console.log('near the door:', JSON.stringify(await page.evaluate(() => { const { heist, minigames, player } = (window as any).castleChecks; return { line: document.querySelector('#heist .heist-line')?.textContent, beat: heist.clock.beat, state: heist.clock.state, kind: heist.plan.beats[heist.clock.beat].kind, game: minigames.isPlaying, cutting: heist.isCutting, player: player() }; })));
      throw error;
    });
    assert.equal(await heist<number>(`heist.doors.find(({ door }) => door.by === ${i} && door.lock !== 'key').share`), 0);
    if (pictures) {
      await page.waitForTimeout(800);
      await picture('heist-link-door-barred');
    }
    // Up to it on its barred side, within reach, as the way there comes: whether sent to it or going through it.
    await placeAt({ x: x + link.door.out[0] * 0.36, y: z, z: -(y + link.door.out[1] * 0.36) }, Math.atan2(link.door.out[0], -link.door.out[1]));
    // It does not open by itself: the bar is taken hold of, and lifted for as long as the button is held.
    await page.waitForFunction(() => (window as any).castleChecks.minigames.isPlaying, null, { timeout: 10_000 });
    assert.equal(await page.evaluate(() => (window as any).castleChecks.minigames.playing.meterName), 'Bar');
    await page.waitForTimeout(600);
    assert.equal(await heist<number>(`heist.doors.find(({ door }) => door.by === ${i} && door.lock !== 'key').share`), 0, 'not open until the bar is lifted');
    await playOut(page);
    await page.waitForFunction((i: number) => (window as any).castleChecks.heist.doors.find(({ door }: { door: { by: number; lock?: string } }) => door.by === i && door.lock !== 'key').share === 1, i, { timeout: 10_000 });
    await placeAt(end);
    assert.equal(await solid(), false, 'the door is open, and not in the way');
    links.push(goal);
    linkDoor = link.door;
  } else await placeAt(end);
  // A minigame in that room is played first.
  await page.evaluate(() => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); }));
  // The bat's flight in is none of this beat's: it is played once the cut to the bat is over.
  if (await page.evaluate(() => { const { minigames } = (window as any).castleChecks; return minigames.isPlaying && minigames.playing.run?.glide === undefined; })) {
    await playOut(page);
    await page.waitForFunction(() => !(window as any).castleChecks.minigames.isPlaying, null, limit);
    // Unless the beat is over with the game: the player is the next of the crew then, who would be put here.
    await page.evaluate(([i, x, y, z]: number[]) => {
      const { heist, placePlayer } = (window as any).castleChecks;
      if (heist.clock.beat === i && !heist.isCutting) placePlayer(x, y + 0.02, z, 0);
    }, [i, end.x, end.y, end.z]);
  }
  await page.waitForFunction((i: number) => (window as any).castleChecks.heist.clock.beat > i || (window as any).castleChecks.heist.clock.state !== 'running', i, { timeout: 10_000 });
  // The scene is over: the change to whoever is next, or to the offer after a round; the first of them watched to its end.
  const isChange = i < count - 1 && (whose[i + 1] !== whose[i] || await heist<string | undefined>('heist.offer') !== undefined);
  if (!isChange && i < count - 1) {
    // The same one goes on: a thing taken is seen, or what is next is told over the plan (docs/heist/telling.md). Neither is counted.
    await page.waitForTimeout(500);
    await page.waitForFunction((next: number) => { const { scenes, heist } = (window as any).castleChecks; if (heist.clock.beat > next) return true; if (scenes.isPlaying) scenes.skip(); return !scenes.isPlaying && !heist.isChanging; }, i + 1, { timeout: 30_000, polling: 300 });
    changesSeen = await page.evaluate((next: number) => (window as any).changes.filter(({ beat }: { beat: number }) => beat <= next).length, i + 1);
  }
  if (isChange) {
    const goal = await heist<string | undefined>('heist.offer') === undefined;
    const isWatched = goal && !isWatchedOnce;
    // And the one after that is the one to have pictures of.
    const isPictured = goal && isWatchedOnce && !isPicturedOnce;
    if (isPictured) isPicturedOnce = true;
    const seen = await change(isWatched, isPictured ? 'heist-change' : undefined);
    if (isWatched) {
      isWatchedOnce = true;
      // The bat's first scene begins in the sky, with its own flight in place of an opening shot.
      const isByAir = await heist<boolean>(`heist.plan.beats[${i + 1}].comesIn !== undefined`);
      // The castle from above is less than half a second, which a slow machine can go past between two pictures.
      assert.deepEqual(seen.parts.filter((part) => part !== 'above'), ['closing', 'plan', 'down', ...(isByAir ? [] : ['opening'])]);
      assert.ok(seen.clock.every((one) => one === seen.clock[0]), `no clock runs in a change: ${JSON.stringify(seen.clock)}`);
      assert.ok(seen.isOver.every(Boolean), 'nothing is over the picture in a change');
      // What was done, a thing taken or a place got to, or a link's own words; then what is told of the next scene.
      const [isDone, ...goal] = seen.said;
      const links = await heist<string[]>('heist.plan.beats.flatMap(({ links = [] }) => links.map(({ words }) => words))');
      assert.ok(/ (is ours|as planned)\.$/.test(isDone) || links.includes(isDone), `“${isDone}” is none of the plan’s own: ${links.join(' ')}`);
      assert.match(goal.join(' | '), /^(First,|Next,|Then|Meanwhile,|Last of all,|And to finish,|And then, at last,) (I’ll|(?:the|our) (?:mouse|bat|dog)(?: friend)? will) .+\.$/);
      step(`the change to the next of the crew is watched whole, ${seen.parts.join(', ')}, with no clock running: "${seen.said.join(' ')}"`);
    }
  }
  // The end of a round: the offer, said, and taken by walking further in.
  let further: { x: number; y: number; z: number } | undefined;
  if (i < count - 1 && await heist<string | undefined>('heist.offer')) {
    const offer = await heist<string>('heist.offer');
    assert.match(offer, /^We leave now with .*, or we go deeper for .*\. (\d+ seconds?|[\d½]+ minutes?), and more with each scene\.$/);
    // The choice was told on the plan. On the screen, no larger than any other line: the way to each, a shared door said once.
    assert.match(await words(), /^Leave now, or go deeper\?(.+Then: out .+; or deeper, to .+\.|Out .+Deeper, to .+)(\d+ seconds?|[\d½]+ minutes?), and more with each scene$/);
    const clear = await page.evaluate(() => {
      const box = document.querySelector('#heist')!.getBoundingClientRect();
      const others = ['#cog', '#move-stick', '#jump', '#crouch'].flatMap((selector) => { const one = document.querySelector(selector); return one ? [[selector, one.getBoundingClientRect()] as const] : []; });
      const over = others.filter(([, r]) => r.width && box.left < r.right && r.left < box.right && box.top < r.bottom && r.top < box.bottom).map(([selector]) => selector);
      return { over, high: box.height / innerHeight, wide: box.right / innerWidth };
    });
    assert.deepEqual(clear.over, [], `the offer clear of the cog, the stick and the buttons`);
    assert.ok(clear.high < 0.45 && clear.wide < 0.6, `the offer leaves the doors to be seen: ${JSON.stringify(clear)}`);
    if (!offered.length) await picture('heist-offer');
    offered.push(offer);
    await choose('deeper');
    assert.equal(await heist<boolean>('heist.isLeaving'), false);
    // To whoever is next by the plan again, without the closing shot, which came before the offer.
    if (whose[i + 1] !== whose[i]) {
      const after = await change();
      assert.ok(!after.parts.includes('closing'), `after the offer: ${JSON.stringify(after)}, of ${JSON.stringify(await page.evaluate(() => (window as any).changes.map(({ parts, said }: Seen) => [parts, said])))}`);
    }
    // Where the walk left them: as they are, or once the picture has cut away from them, where they were left.
    further = whose[i + 1] === whose[i] ? await here() : await heist<{ x: number; y: number; z: number }>(`heist.others().find(({ who }) => who === '${whose[i]}').at`);
  }
  // Further in, the one played is left where the walk took them.
  last.set(whose[i], further ?? end);
  // A scene in which the key came to somebody may end as it does, wherever they were: they are left there.
  if (!further && i < count - 1 && whose[i + 1] !== whose[i] && key?.key.hands.some(({ beat }) => beat === i)) {
    last.set(whose[i], await heist<{ x: number; y: number; z: number }>(`heist.others().find(({ who }) => who === '${whose[i]}').at`));
  } else if (!further && i < count - 1 && whose[i + 1] !== whose[i]) {
    // They have stepped up to what they took, a metre or so at most.
    const left = await heist<{ x: number; y: number; z: number }>(`heist.others().find(({ who }) => who === '${whose[i]}').at`);
    assert.ok(Math.hypot(left.x - end.x, left.z - end.z) < 0.7, `the ${whose[i]} left at ${JSON.stringify(left)}, and not by ${JSON.stringify(end)}`);
    last.set(whose[i], left);
  }
  if (i < count - 1) {
    if (await letBatIn(page)) step('the bat flies in, and its beat goes on from the window');
    // The picture is of whoever is next, where they were, and the next beat's line.
    // Where they were left, or where the plan has their way begin, on what somebody else has walked already.
    const begins = await here();
    const first = await page.evaluate((i: number) => { const { plan, graph } = (window as any).castleChecks.heist; const [id] = plan.beats[i].route.path; return { x: graph.x[id], z: -graph.y[id] }; }, i + 1) as { x: number; z: number };
    const isAtFirst = begins.animal === whose[i + 1] && Math.hypot(begins.x - first.x, begins.z - first.z) < 2.5;
    // Whoever walked on to answer an offer was left where they had walked to, and goes on from there.
    if (!isAtFirst) await isAt(last.get(whose[i + 1])!, whose[i + 1]);
    await page.waitForFunction((n: number) => (window as any).castleChecks.heist.clock.beat === n - 1, i + 2, { timeout: 10_000 });
    if (pictures) await page.waitForTimeout(600);
    if (i < 4) await picture(`heist-${i + 2}-beat-${i + 2}`);
  }
}
assert.equal(await heist<string>('heist.clock.state'), 'done');
// Its castle has a barred door in some layouts and not in others: heistBar.ts is the check that asks for one.
if (links.length) step(`a link: the door shut, barred and solid until its bar is lifted, held, from its side, then open: "${links[0]}"`);
assert.match(keyTaken, /^(I take|(?:The|Our) (?:mouse|bat|dog)(?: friend)? takes) a key, so that (I|(?:the|our) (?:mouse|bat|dog)(?: friend)?) can open a door\.$/);
assert.ok(keyDoorOpened, 'the locked door opened with its key');
if (await heist<boolean>('heist.plan.darks !== undefined')) {
  assert.match(darkSeen, /^(I shoot|(?:The|Our) (?:mouse|bat|dog)(?: friend)? shoots) out the lamps, so that (I|(?:the|our) (?:mouse|bat|dog)(?: friend)?) can cross unseen\.$/);
  step(`a link: the room lit before the shot, and dark once it is done, for the one who crosses it: "${darkSeen}"`);
} else step('no shot in a lit room that another crosses later, so no lamps out in this castle');
step(keyLineSeen === 'We take the key.' ? 'near the key, the line is "We take the key."' : 'the key was taken as its first hand came in, by a window beside it');
step(`a link: the key taken from its nail and brought on, and the locked door opened with it: "${keyTaken}"${keyBrought && keyBrought !== keyTaken ? `, "${keyBrought}"` : ''}`);
// The end: the crown put on, each of them away, and the plan as far as they got.
const ending = await change();
assert.equal(ending.parts[0], 'closing');
assert.equal(ending.parts.at(-1), 'plan');
for (const name of ['I ', 'mouse', 'bat', 'dog']) assert.ok(ending.said.some((words) => words.includes(name)), `${name} is seen to get away: ${JSON.stringify(ending)}`);
assert.deepEqual(await heist<unknown[]>('heist.others()'), []);
step(`at the end each of them is seen to get away: "${ending.said.join(' ')}"`);
assert.equal(offered.length, 2, `an offer after each round but the last: ${JSON.stringify(offered)}`);
step(`after each round but the last, the offer, taken by walking further in: "${offered[0]}"`);
// The crown is gone from its stand, picture after picture: the prototypes, which put it back each picture while they
// are off, are drawn before the heist (src/castle/features.ts), and the heist hides it after them.
await page.evaluate(() => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done))); }));
assert.equal(await heist<boolean>('heist.isPrizeOnStand'), false);
// The crown, gone from its stand once taken: seen from a step back from where it was reached.
if (pictures) {
  const crownBeat = count - 1;
  const end = await heist<{ x: number; y: number; z: number }>(`heist.endOf(${crownBeat})`);
  const crown = await heist<{ x: number; y: number; z: number }>(`heist.plan.beats[${crownBeat}].item.at`);
  const [dx, dz] = [end.x - crown.x, end.z - crown.z];
  const far = Math.hypot(dx, dz) || 1;
  // From the free eye (x and y in plan, z up), for in third person the fox would stand before the stand.
  await page.evaluate(([x, y, z, yaw]: number[]) => (window as any).castleChecks.lookFrom(x, y, z, yaw, -0.25), [crown.x + (dx / far) * 1.3, -(crown.z + (dz / far) * 1.3), crown.y + 0.5, Math.atan2(dx, dz)]);
  await page.waitForTimeout(800);
  await picture('heist-9-the-crown-taken');
}
const result = await words();
assert.match(result, /^We have the ([A-Za-z ]+)\. Away with .* the \1\.Done, /);
assert.equal((await page.locator('#heist li').count()), count);
await picture('heist-9-done');
step(`each beat shows in turn; the last, the crown, takes it off its stand and ends the heist: "${result.slice(0, 120)}…"`);
// The cues for sounds: a step done, a wrong turn, a place reached.
const heard = await page.evaluate(() => (window as any).heard as string[]);
for (const cue of ['right', 'arrived', ...(isWrongTried ? ['wrong'] : [])]) assert.ok(heard.includes(cue), `the cue "${cue}" among ${JSON.stringify(heard)}`);
step(`the cues for sounds were sent: ${[...new Set(heard)].join(', ')}`);
// The cuts between the crew: each begun, its picture changed and ended, and the copy of the last picture not empty (an
// iPhone hands back an empty one if it is not taken in the picture it is drawn in).
await page.waitForFunction(() => !(window as any).castleChecks.cut().isPlaying, null, limit);
const cuts: { kind: string; from: string; to: string; phase: string }[] = await page.evaluate(() => (window as any).cuts);
const kinds = [...new Set(cuts.map(({ kind }) => kind))];
if (new Set(whose).size > 1) {
  for (const phase of ['start', 'switch', 'end']) assert.ok(cuts.some((one) => one.phase === phase), `a cut's ${phase} among ${JSON.stringify(cuts)}`);
  assert.equal(await page.evaluate(() => (window as any).castleChecks.cut().copied), true);
  assert.equal(cuts.filter(({ phase }) => phase === 'start').length, cuts.filter(({ phase }) => phase === 'end').length);
}
step(`the picture cut between the crew ${cuts.filter(({ phase }) => phase === 'start').length} times, by ${kinds.join(', ')}; the copy of the picture was not empty`);
// Each scene added its time as it began, for the music to hear: one for each change of who is played, and the first.
const added: { added: number; left: number }[] = await page.evaluate(() => (window as any).added.filter((one: { added?: number }) => one.added));
const changes = whose.filter((who, i) => i > 0 && who !== whose[i - 1]).length;
assert.ok(added.length >= changes + 1 && added.every(({ added: seconds, left }) => seconds > 0 && left >= seconds), `the additions: ${JSON.stringify(added)}`);
step(`each scene added its time as it began: ${added.map(({ added: seconds }) => `+${seconds} s`).join(', ')}`);

/** Each of the crew walked out in turn, by being put where their way out ends: the cuts between them quick. */
const getOut = async (name: string, begun: number) => {
  const outs = await heist<{ who: string; kind: string }[]>('heist.plan.beats.filter(({ kind }) => kind === \'out\').map(({ who, kind }) => ({ who, kind }))');
  // The beats left are each of the crew getting out: the one played may be out already, for the way out was the door they took.
  const left = await heist<string[]>('heist.plan.beats.slice(heist.clock.beat).map(({ kind }) => kind)');
  assert.ok(left.every((kind) => kind === 'out'), `the beats left are each one out: ${JSON.stringify(left)}`);
  assert.ok(new Set(outs.map(({ who }) => who)).size === outs.length, `each gets out once: ${JSON.stringify(outs)}`);
  let isPictured = false;
  while (await heist<string>('heist.clock.state') === 'running') {
    // One who was at their way out already is simply away: their escape is seen first, and then the next is put in place.
    if (await heist<boolean>('heist.isCutting')) {
      const away = await change();
      assert.equal(away.parts[0], 'escape');
      continue;
    }
    const j = await heist<number>('heist.clock.beat');
    if (!isPictured) { await page.waitForTimeout(600); await picture(`heist-${name}`); isPictured = true; }
    await placeAt(await heist<{ x: number; y: number; z: number }>(`heist.endOf(${j})`));
    await page.waitForFunction((j: number) => (window as any).castleChecks.heist.clock.beat > j || (window as any).castleChecks.heist.clock.state !== 'running', j, { timeout: 10_000 });
    // Each is seen to be away as they are out, and after the last of them the plan.
    const out = await change();
    assert.equal(out.parts[0], 'escape');
    if (await heist<string>('heist.clock.state') === 'running') assert.ok(!out.parts.includes('plan'), `straight on to the next who is still inside: ${out.parts.join(', ')}`);
    else assert.equal(out.parts.at(-1), 'plan');
  }
  const cutsOut: { kind: string; phase: string; state: string }[] = (await page.evaluate(() => (window as any).cuts)).slice(begun);
  const gettingOut = cutsOut.filter(({ phase, state }) => phase === 'start' && state === 'running').map(({ kind }) => kind);
  assert.ok(gettingOut.every((kind) => kind === 'straight'), `the cuts getting out are straight: ${JSON.stringify(cutsOut)}`);
  return { quick: gettingOut, who: outs.map(({ who }) => who) };
};

// Start again, play the first round, and at the offer take the way out: each of the crew gets out, and the end says
// what was got away with and what was left.
await page.click('#heist button');
await page.waitForFunction(() => (window as any).castleChecks.heist.clock.state === 'waiting', null, { timeout: 10_000 });
step('Start again puts the player back at the start, with the clock waiting');
/** Each beat's whole sentence, for the timeline page: read now, the plan made again with its minigames in, for leaving cuts it short. */
const planned = await heist<string[]>('heist.plan.beats.map((beat) => beat.words)');
await isAt(starts[0].at, 'fox');
await setOut();
await page.waitForFunction(() => (window as any).castleChecks.heist.clock.state === 'running', null, { timeout: 10_000 });
const firstRound = await heist<number>('heist.plan.beats.filter(({ round }) => round === 1).length');
for (let i = 0; i < firstRound; i++) {
  await letBatIn(page);
  await keyScene(i, false);
  await placeAt(await heist<{ x: number; y: number; z: number }>(`heist.endOf(${i})`));
  // A minigame in that room is played first, as above.
  await page.evaluate(() => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); }));
  if (await page.evaluate(() => { const { minigames } = (window as any).castleChecks; return minigames.isPlaying && minigames.playing.run?.glide === undefined; })) {
    await playOut(page);
    await page.waitForFunction(() => !(window as any).castleChecks.minigames.isPlaying, null, limit);
    if (await heist<number>('heist.clock.beat') === i) await placeAt(await heist<{ x: number; y: number; z: number }>(`heist.endOf(${i})`));
  }
  await page.waitForFunction((i: number) => (window as any).castleChecks.heist.clock.beat > i, i, { timeout: 10_000 });
  // A cut to whoever is next, or to the offer after the round; none between two beats of the same one.
  if (i === firstRound - 1 || await heist<boolean>(`heist.plan.beats[${i + 1}].who !== heist.plan.beats[${i}].who`)) await change();
}
assert.ok(await heist<string | undefined>('heist.offer'), 'the offer after the first round');
const beforeOut = (await page.evaluate(() => (window as any).cuts.length)) as number;
await choose('out');
assert.equal(await heist<boolean>('heist.isLeaving'), true);
const { quick: leftCuts, who: gotOut } = await getOut('leaving', beforeOut);
const away = await words();
assert.match(away, /^Out after round 1 of 3, away with the .*\. Left further in: .*the [a-z ]+\./);
await picture('heist-away');
step(`at the offer, walking out: ${gotOut.join(', ')} ${gotOut.length === 1 ? 'gets' : 'get'} out in turn, with ${leftCuts.length ? `${leftCuts.join(', ')} cuts` : 'no cut'} (the others never left their ways in), and the end says "${away.split('.Done')[0]}."`);

// Start again, go a room along, and wait there too long: the plan is blown, and the fox scrambles back out.
await page.click('#heist button');
await page.waitForFunction(() => (window as any).castleChecks.heist.clock.state === 'waiting', null, { timeout: 10_000 });
await isAt(starts[0].at, 'fox');
await setOut();
await page.waitForFunction(() => (window as any).castleChecks.heist.clock.state === 'running', null, { timeout: 10_000 });
await intoRoom(segments[1].room, segments[1].floor);
// The countdown runs: in the last ten seconds it is larger and warmer. Then time is let pass in one go, as the tavern's
// check does, for the first scene alone is minutes long.
await page.waitForFunction(() => (window as any).castleChecks.heist.isCounting, null, { timeout: 10_000 });
const big = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('#heist-countdown')!).fontSize));
// Half a minute left: it warns, by look and by sound, and then again at ten seconds.
const toWarning = await page.evaluate(() => (window as any).castleChecks.heist.left - 28);
await page.evaluate((seconds: number) => { const { heist } = (window as any).castleChecks; heist.advance(seconds, heist.player); }, toWarning);
await page.waitForFunction(() => document.querySelector('#heist-countdown')!.classList.contains('is-warned'), null, { timeout: 10_000 });
await page.waitForTimeout(400);
await picture('heist-countdown-warned');
const nearly = await page.evaluate(() => (window as any).castleChecks.heist.left - 8);
await page.evaluate((seconds: number) => { const { heist } = (window as any).castleChecks; heist.advance(seconds, heist.player); }, nearly);
const warnings = await page.evaluate(() => (window as any).added.filter((one: { warning?: number }) => one.warning).map((one: { warning: number }) => one.warning));
assert.deepEqual(warnings.slice(-2), [30, 10], `the warnings: ${JSON.stringify(warnings)}`);
await page.waitForFunction(() => document.querySelector('#heist-countdown')!.classList.contains('is-low'), null, { timeout: 10_000 });
// It grows into that, slower where pictures are few.
await page.waitForFunction((big: number) => parseFloat(getComputedStyle(document.querySelector('#heist-countdown')!).fontSize) > big, big, { timeout: 5_000 }).catch(() => undefined);
const low = await page.evaluate(() => ({ face: document.querySelector('#heist-countdown .heist-time')!.textContent, size: parseFloat(getComputedStyle(document.querySelector('#heist-countdown')!).fontSize) }));
assert.match(low.face!, /^0:0\d$/);
assert.ok(low.size > big, `larger in the last ten seconds: ${low.size} px against ${big} px`);
await picture('heist-countdown-low');
// To within half a second of 0:00, and the rest as the page's own time goes: the scramble is 3 s, and a single leap of
// time would be all of it at once.
await page.evaluate(() => { const { heist } = (window as any).castleChecks; heist.advance(Math.max(0, heist.left - 0.5), heist.player); });
await page.waitForFunction(() => (window as any).castleChecks.heist.isLeaving, null, { timeout: 10_000 });
await page.waitForFunction(() => (document.querySelector('#heist .heist-line')?.textContent ?? '')=== 'Blown! Run!', null, { timeout: 10_000 });
assert.equal(await page.isVisible('#heist-countdown'), false);
await picture('heist-8-blown');
step(`the countdown warns at half a minute and ten seconds left (${warnings.slice(-2).join(', ')}); it reads ${low.face} in its last seconds, at ${low.size} px against ${big} px; at 0:00 the plan is blown, it goes, and the line says so: "${await page.textContent('#heist .heist-line')}"`);
// Standing where they are, with nowhere to run to: in some four seconds a guard has them by the collar, and there the
// picture stops, until the table is under it (#161: 22 s of it was taken for the game frozen).
const blownAt = Date.now();
await page.waitForFunction(() => (window as any).castleChecks.heist.isCutting, null, { timeout: 8_000 });
const caughtIn = (Date.now() - blownAt) / 1000;
assert.ok(caughtIn < 5, `caught in ${caughtIn} s`);
const stopped = await change();
assert.deepEqual(stopped.parts, ['caught', 'stopped']);
const scrambled = await words();
assert.match(scrambled, /^…and that’s why we didn’t try that\./);
step(`blown, a guard has them by the collar ${caughtIn.toFixed(1)} s after the word, standing still, the picture stops, and the end says "${scrambled.split('.Start')[0]}"`);

// The timeline page shows the same plan for the same seed under the same sky: each beat's whole sentence. The sky counts, for
// the guards see further by day, so it is asked of both.
const timeline = await context.newPage();
timeline.on('pageerror', (error: Error) => errors.push(`timeline: ${error.message}`));
// It has what the device has seen the least of (tried.ts): as the plan above was made none had been, and some have since.
await timeline.addInitScript(() => { const { getItem } = Storage.prototype; Storage.prototype.getItem = function (key) { return key === 'castle games tried' ? null : getItem.call(this, key); }; });
await timeline.setViewportSize({ width: 980, height: 700 });
await timeline.goto('http://localhost:4398/castle/heist.html?seed=6&time=noon&season=summer&weather=clear');
await timeline.waitForFunction(() => document.querySelectorAll('#beats li').length > 0, null, limit);
assert.deepEqual(await timeline.locator('#beats .words').allTextContents(), planned);
assert.equal(await timeline.locator('#timeline > div').count(), planned.length);
assert.equal(await timeline.locator('#problems li').count(), 0);
if (pictures) await timeline.screenshot({ path: join(pictures, 'heist-timeline.jpg'), type: 'jpeg', quality: 82, fullPage: true });
step(`the timeline page shows the same ${planned.length} beats for seed 6, and the check finds nothing wrong`);

// The signs at the forks (src/heist/signs.ts), in a castle whose first beat's way passes some: the line on the screen names
// each by its colour, as the player comes to it. The unit tests read the plan's own lines, which this does not.
const SIGNED = 57;
const signed = await context.newPage();
signed.on('pageerror', (error: Error) => errors.push(`signs: ${error.message}`));
const openSeed = async (seed: number) => {
  await signed.goto(`http://localhost:4398/castle/?heist&tavern=no&seed=${seed}&time=noon&season=summer&weather=clear`);
  await signed.waitForFunction(() => document.querySelector<HTMLElement>('#view')?.dataset.player && !document.body.classList.contains('making'), null, limit);
  await signed.waitForFunction(() => (window as any).castleChecks.heist.plan, null, limit);
};
await openSeed(19);
// Before they set out: the fox faces into the castle, and the door to take is off to one side, some 60 degrees to the
// right by the plan. The way itself holds still however they turn (#366), and its side, under it, goes with them (#536).
const firstLine = async () => { await signed.waitForTimeout(400); return await signed.textContent('#heist p') as string; };
await signed.waitForFunction(() => document.querySelector('#heist')?.textContent?.includes('The clock starts as you set out'), null, limit);
const asTheyStand = await firstLine();
assert.match(asTheyStand, /^The (door|arch|way out|spiral stair)/);
const sideNow = () => signed.textContent('#heist .heist-side') as Promise<string>;
const sideAsTheyStand = await sideNow();
await signed.evaluate(() => { const { player, face } = (window as any).castleChecks; face(player().yaw + 1.6); });
await signed.waitForFunction((before: string) => document.querySelector('#heist .heist-side')?.textContent !== before, sideAsTheyStand, { timeout: 5_000 });
const asTheyTurn = await firstLine();
assert.equal(asTheyTurn, asTheyStand);
step(`before they set out, the first line is as the player first faces, and stays so as they turn: "${asTheyStand}"; its side goes from "${sideAsTheyStand}" to "${await sideNow()}"`);
// Another castle, whose first beat's way passes signs.
await openSeed(SIGNED);
await signed.evaluate(() => { const { heist, placePlayer } = (window as any).castleChecks; const { x, y, z } = heist.plan.starts[0].at; placePlayer(x + 0.4, y + 0.02, z, 0); });
await signed.waitForFunction(() => (window as any).castleChecks.heist.clock.state === 'running' && (window as any).castleChecks.heist.guiding, null, limit);
/** The rooms of the first beat's way that are walked across, each with the colour of the sign by the door to take, if it has one. */
const way = await signed.evaluate(() => {
  const { heist } = (window as any).castleChecks;
  const segments: { room: string; floor: number; out: number; door?: { x: number; y: number } }[] = heist.guiding.segments;
  return segments.map(({ room, floor, out, door }, i) => ({
    room, floor, colour: heist.plan.signs.find((sign: { room: string; floor: number; to: string; door: { x: number; y: number } }) =>
      sign.room === room && sign.floor === out && sign.floor === floor && sign.to === segments[i + 1]?.room && door && Math.hypot(sign.door.x - door.x, sign.door.y - door.y) < 0.1)?.colour as string | undefined,
  }));
});
const named: string[] = [];
for (const [i, { room, floor, colour }] of way.slice(0, -1).entries()) {
  await intoRoom(room, floor, signed);
  await signed.waitForFunction((i: number) => (window as any).castleChecks.heist.guiding.at === i, i, { timeout: 10_000 });
  // In the room of a door to unbar, that is what is said.
  if (!colour || /We unbar/.test(await signed.textContent('#heist .heist-line') as string)) continue;
  await signed.waitForTimeout(300);
  const line = await signed.textContent('#heist .heist-line') as string;
  assert.ok(line.includes(`by the ${colour} shield`), `the sign in ${room} is ${colour}, and the line on the screen is "${line}"`);
  named.push(line);
}
assert.ok(named.length > 0, `the first beat of castle ${SIGNED} passes a sign`);
step(`the line on the screen names the signs on the way: ${named.map((line) => `"${line}"`).join(', ')}`);

assert.deepEqual(errors, []);
step('no errors on the page');
await browser.close();
await new Promise<void>((done) => server.httpServer.close(() => done()));

// The heist in the real castle, on `vite preview` of the build, at the size of a phone held sideways:
//   node test/browser/heist.ts [folder for pictures, or -]
// With `?heist`, and no tavern before it (`tavernStart.ts` has that), the castle is built round its heist, and the player starts as the fox on the wall-walk; the clock starts as
// they set out; each next beat puts the player where its own one of the crew is, as that animal;
// each beat's line shows in turn as the player reaches each place; the last ends the heist with each beat's time against
// its target; and a plan left too long is blown, and *Start again* puts the player back at the start. The box of words
// keeps clear of the cog. CI does not run it; it needs a global Playwright, as `iphone.ts`.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { letBatIn } from '../helpers/playGlide.ts';
import { playShotOut } from '../helpers/playShot.ts';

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
const errors: string[] = [];
page.on('pageerror', (error: Error) => errors.push(error.message));
const picture = async (name: string) => { if (pictures) await page.screenshot({ path: join(pictures, `${name}.jpg`), type: 'jpeg', quality: 82 }); };
const words = () => page.textContent('#heist') as Promise<string>;
const heist = <T>(read: string) => page.evaluate((read: string) => new Function('heist', `return ${read}`)((window as any).castleChecks.heist), read) as Promise<T>;
const placeAt = (spot: { x: number; y: number; z: number }, yaw = 0) => page.evaluate(([x, y, z, yaw]: number[]) => (window as any).castleChecks.placePlayer(x, y + 0.02, z, yaw), [spot.x, spot.y, spot.z, yaw]);

// The timeline page, on a phone held upright, scrolls to its last beat: with a wheel, for a script can scroll even a page
// that is stuck.
const upright = await (await browser.newContext({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' })).newPage();
await upright.goto('http://localhost:4398/castle/heist.html?seed=3');
await upright.waitForSelector('#beats li', limit);
await upright.mouse.move(195, 300);
await upright.mouse.wheel(0, 100_000);
await upright.waitForFunction(() => scrollY > 0 && document.querySelector('#beats li:last-child')!.getBoundingClientRect().bottom <= innerHeight, null, { timeout: 5000 });
await upright.close();
step('the timeline page scrolls to its last beat on a phone');

await page.goto('http://localhost:4398/castle/?heist&tavern=no&seed=3&time=noon&season=summer&weather=clear');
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
step(`a plan of ${count} beats is made; the player is the fox on the wall-walk, and the clock waits for them to set out`);

// Setting out: the clock starts. The cues for sounds are listened for from here on.
await page.evaluate(() => {
  (window as any).heard = [];
  addEventListener('heist-cue', (event) => (window as any).heard.push((event as CustomEvent).detail));
  (window as any).cuts = [];
  addEventListener('heist-cut', (event) => (window as any).cuts.push((event as CustomEvent).detail));
});
// A few steps along from the start on the wall-walk.
const setOut = async () => placeAt({ x: starts[0].at.x + 0.4, y: starts[0].at.y, z: starts[0].at.z });
await setOut();
await page.waitForFunction(() => (window as any).castleChecks.heist.clock.state === 'running', null, { timeout: 10_000 });
await page.waitForFunction(() => /\b(into|stair)\b/.test(document.querySelector('#heist .heist-line')?.textContent ?? ''), null, { timeout: 10_000 });
await page.waitForFunction(() => getComputedStyle(document.querySelector('#heist')!).opacity === '1', null, { timeout: 5_000 });
assert.match(await page.textContent('#heist .heist-clock') as string, /Beat 1 of \d+: to /);
await picture('heist-1-setting-out');
step(`setting out the clock starts, and the words come back with the first line, and where the beat goes: "${await page.textContent('#heist .heist-line')}" / "${await page.textContent('#heist .heist-clock')}"`);
/** Puts the player in the middle of a cell of a room, on a floor. */
const intoRoom = (room: string, floor?: number, on = page) => on.evaluate(([room, floor]: [string, number | undefined]) => {
  const { castle, placePlayer } = (window as any).castleChecks;
  const { storeys } = castle().dressed;
  const own = storeys.plan.rooms.find(({ id }: { id: string }) => id === room);
  const [x, y] = storeys.cells.get(own.cells[0]).centre;
  placePlayer(x, ((floor ?? own.floor) - 1) * 2 + 0.02, -y, 0);
}, [room, floor] as [string, number | undefined]);
let isWrongTried = false;
// Into the next room of the way: the step is ticked.
const segments = await heist<{ room: string; floor: number; out: number }[]>('heist.guiding.segments');
if (segments.length >= 3) {
  await intoRoom(segments[1].room, segments[1].floor);
  // Read as it shows: it is gone again after a few seconds.
  const ticked = await (await page.waitForFunction(() => {
    const [done, next] = ['#heist .heist-done', '#heist .heist-line'].map((selector) => document.querySelector(selector)?.textContent ?? '');
    return done.startsWith('✓ ') && `"${done}", then "${next}"`;
  }, null, { timeout: 10_000 })).jsonValue();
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
      return words.startsWith('Not that way.') && words;
    }, null, { timeout: 10_000 })).jsonValue();
    await picture('heist-1-the-wrong-way');
    step(`in a room off the way: "${wrong}"`);
  }
}

// Each beat in turn, by putting the player where its way ends; before the first thing is taken, a look at it.
let isThingSeen = false;
/** The kinds of cut a picture has been taken of. */
const pictured = new Set<string>();
const whose = await heist<string[]>('heist.plan.beats.map(({ who }) => who)');
/** Where each of the crew was last. */
const last = new Map(starts.map(({ who, at }) => [who, at]));
for (let i = 0; i < count; i++) {
  const end = await heist<{ x: number; y: number; z: number }>(`heist.endOf(${i})`);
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
  await placeAt(end);
  // A minigame in that room is played first.
  await page.evaluate(() => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); }));
  // The bat's flight in is none of this beat's: it is played once the cut to the bat is over.
  if (await page.evaluate(() => { const { minigames } = (window as any).castleChecks; return minigames.isPlaying && minigames.playing.who !== 'bat'; })) {
    await playShotOut(page);
    await page.waitForFunction(() => !(window as any).castleChecks.minigames.isPlaying, null, limit);
    // Unless the beat is over with the game: the player is the next of the crew then, who would be put here.
    await page.evaluate(([i, x, y, z]: number[]) => {
      const { heist, placePlayer } = (window as any).castleChecks;
      if (heist.clock.beat === i && !heist.isCutting) placePlayer(x, y + 0.02, z, 0);
    }, [i, end.x, end.y, end.z]);
  }
  if (i === 0) {
    // The place reached said bigger, for a moment: read as it shows.
    const arrived = await (await page.waitForFunction(() => {
      const words = document.querySelector('#heist .heist-arrived')?.textContent ?? '';
      return words.startsWith('✓ ') && words;
    }, null, { timeout: 10_000 })).jsonValue();
    step(`a beat's place reached is said bigger: "${arrived}"`);
  }
  await page.waitForFunction((i: number) => (window as any).castleChecks.heist.clock.beat > i || (window as any).castleChecks.heist.clock.state !== 'running', i, { timeout: 10_000 });
  // A cut to the next of the crew, if it is someone else's beat: a picture of each kind, held part of the way through.
  if (pictures && i < count - 1 && whose[i + 1] !== whose[i]) {
    // Held as it begins, and put part of its way: a slow machine draws too few pictures to catch it.
    const playing = await page.waitForFunction(() => { const { heist, cut, hold } = (window as any).castleChecks; if (heist.cut && cut().isPlaying) { hold(true); return heist.cut.kind; } return !heist.isCutting && heist.clock.beat > 0 && 'over'; }, null, { timeout: 15_000, polling: 'raf' });
    const kind = await playing.jsonValue() as string;
    if (kind !== 'over' && !pictured.has(kind)) {
      await page.evaluate((t: number) => (window as any).castleChecks.seekCut(t), kind === 'straight' ? 0.2 : 0.4);
      await page.evaluate(() => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); }));
      await picture(`heist-cut-${kind}-to-the-${whose[i + 1]}`);
      pictured.add(kind);
    }
    await page.evaluate(() => (window as any).castleChecks.hold(false));
  }
  last.set(whose[i], end);
  if (i < count - 1) {
    if (await letBatIn(page)) step('the bat flies in, and its beat goes on from the window');
    // The picture is of whoever is next, where they were, and the next beat's line.
    await isAt(last.get(whose[i + 1])!, whose[i + 1]);
    await page.waitForFunction((n: number) => document.querySelector('#heist .heist-clock')!.textContent!.includes(`Beat ${n} of`), i + 2, { timeout: 10_000 });
    if (pictures) await page.waitForTimeout(600);
    if (i < 4) await picture(`heist-${i + 2}-beat-${i + 2}`);
  }
}
assert.equal(await heist<string>('heist.clock.state'), 'done');
// The crown is gone from its stand, picture after picture: the prototypes, which put it back each picture while they
// are off, are drawn before the heist (src/castle/features.ts), and the heist hides it after them.
await page.evaluate(() => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done))); }));
assert.equal(await heist<boolean>('heist.isCrownOnStand'), false);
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
assert.match(result, /^Done, /);
assert.equal((await page.locator('#heist li').count()), count);
await picture('heist-9-done');
step(`each beat shows in turn; the last, the crown, takes it off its stand and ends the heist: "${result.slice(0, 120)}…"`);
// The cues for sounds: a step done, a wrong turn, a place reached.
const heard = await page.evaluate(() => (window as any).heard as string[]);
for (const cue of ['right', 'arrived', ...(isWrongTried ? ['wrong'] : [])]) assert.ok(heard.includes(cue), `the cue "${cue}" among ${JSON.stringify(heard)}`);
step(`the cues for sounds were sent: ${[...new Set(heard)].join(', ')}`);
// The cuts between the crew: each begun, its picture changed and ended, and the copy of the last picture not empty (an
// iPhone hands back an empty one if it is not taken in the picture it is drawn in).
// Counted once the last looks after the crown are over, for each of those is a cut too.
await page.waitForFunction(() => { const { heist } = (window as any).castleChecks; return !heist.isCutting && !heist.isLastLooking; }, null, limit);
const cuts: { kind: string; from: string; to: string; phase: string }[] = await page.evaluate(() => (window as any).cuts);
const kinds = [...new Set(cuts.map(({ kind }) => kind))];
if (new Set(whose).size > 1) {
  for (const phase of ['start', 'switch', 'end']) assert.ok(cuts.some((one) => one.phase === phase), `a cut's ${phase} among ${JSON.stringify(cuts)}`);
  assert.equal(await page.evaluate(() => (window as any).castleChecks.cut().copied), true);
  assert.equal(cuts.filter(({ phase }) => phase === 'start').length, cuts.filter(({ phase }) => phase === 'end').length);
}
step(`the picture cut between the crew ${cuts.filter(({ phase }) => phase === 'start').length} times, by ${kinds.join(', ')}; the copy of the picture was not empty`);

// Start again, and wait at the gate too long: the plan is blown.
await page.click('#heist button');
await page.waitForFunction(() => (window as any).castleChecks.heist.clock.state === 'waiting', null, { timeout: 10_000 });
step('Start again puts the player back at the start, with the clock waiting');
await isAt(starts[0].at, 'fox');
await setOut();
const firstTarget = await heist<number>('heist.plan.beats[0].target');
await page.waitForFunction(() => (window as any).castleChecks.heist.clock.state === 'blown', null, { timeout: (firstTarget + 60) * 1000 });
assert.match(await words(), /^The plan is blown: \d+ s behind\./);
await picture('heist-8-blown');
step(`standing still, the plan is blown once over ${firstTarget} s and 30 more: "${(await words()).slice(0, 60)}…"`);

// The timeline page shows the same plan for the same seed: each beat's whole sentence.
const planned = await heist<string[]>('heist.plan.beats.map((beat) => beat.words)');
const timeline = await context.newPage();
timeline.on('pageerror', (error: Error) => errors.push(`timeline: ${error.message}`));
await timeline.setViewportSize({ width: 980, height: 700 });
await timeline.goto('http://localhost:4398/castle/heist.html?seed=3');
await timeline.waitForFunction(() => document.querySelectorAll('#beats li').length > 0, null, limit);
assert.deepEqual(await timeline.locator('#beats .words').allTextContents(), planned);
assert.equal(await timeline.locator('#timeline > div').count(), planned.length);
assert.equal(await timeline.locator('#problems li').count(), 0);
if (pictures) await timeline.screenshot({ path: join(pictures, 'heist-timeline.jpg'), type: 'jpeg', quality: 82, fullPage: true });
step(`the timeline page shows the same ${planned.length} beats for seed 3, and the check finds nothing wrong`);

// The signs at the forks (src/heist/signs.ts), in a castle whose first beat's way passes some: the line on the screen names
// each by its colour, as the player comes to it. The unit tests read the plan's own lines, which this does not.
const signed = await context.newPage();
signed.on('pageerror', (error: Error) => errors.push(`signs: ${error.message}`));
await signed.goto('http://localhost:4398/castle/?heist&tavern=no&seed=106&time=noon&season=summer&weather=clear');
await signed.waitForFunction(() => document.querySelector<HTMLElement>('#view')?.dataset.player && !document.body.classList.contains('making'), null, limit);
await signed.waitForFunction(() => (window as any).castleChecks.heist.plan, null, limit);
// Before they set out: the fox faces into the castle, and the door to take is off to one side, 52 degrees to the right by
// the plan. The line is as they face, and once they turn that way, it is straight ahead.
const firstLine = async () => { await signed.waitForTimeout(400); return await signed.textContent('#heist p') as string; };
await signed.waitForFunction(() => document.querySelector('#heist')?.textContent?.includes('The clock starts as you set out'), null, limit);
const asTheyStand = await firstLine();
assert.match(asTheyStand, /^The door [^,.:]*on your right/);
await signed.evaluate(() => { const { heist, face } = (window as any).castleChecks; face(heist.plan.starts[0].yaw - 0.9); });
const asTheyTurn = await firstLine();
assert.match(asTheyTurn, /^The door [^,.:]*straight ahead/);
step(`before they set out, the first line is as the player faces: "${asTheyStand}", and turned to it, "${asTheyTurn}"`);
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
  if (!colour) continue;
  await signed.waitForTimeout(300);
  const line = await signed.textContent('#heist .heist-line') as string;
  assert.ok(line.includes(`by the ${colour} shield`), `the sign in ${room} is ${colour}, and the line on the screen is "${line}"`);
  named.push(line);
}
assert.ok(named.length > 0, 'the first beat of castle 106 passes a sign');
step(`the line on the screen names the signs on the way: ${named.map((line) => `"${line}"`).join(', ')}`);

assert.deepEqual(errors, []);
step('no errors on the page');
await browser.close();
await new Promise<void>((done) => server.httpServer.close(() => done()));

// A friend is sprung from the jail in a real Chromium (docs/heist/jail.md), in the castles of the campaign:
//   node test/browser/spring.ts [folder for pictures, or -] [phone, or -] [one castle]
// They wave and whisper as one comes; the keys, then the door, by walking up to each; both are seen as they meet; the offer
// begins with them; leaving, each is seen to get away, them too; and Start again has them behind bars again. It places the
// player from beat to beat, for the walks are `spring.test.ts`'s, and leaves out the shots. Some fifteen minutes without a graphics card, so GitHub runs
// it (docs/CHECKS.md). It needs a global Playwright, as `offline.ts`.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { letBatIn } from '../helpers/playGlide.ts';
import { playOut } from '../helpers/playOut.ts';
import { pressDeeds } from '../helpers/pressDeeds.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const pictures = !process.argv[2] || process.argv[2] === '-' ? undefined : process.argv[2];
const isPhone = process.argv[3] === 'phone';
const step = (text: string) => console.log(`ok  ${text}`);
const limit = { timeout: 180_000 };
/** Each castle with a seed whose jail is come to on foot, without the bat's flight, and who is in it. */
const CASTLES = [['mousehold', 1, 'mouse', 'our mouse'], ['belfry-crag', 12, 'bat', 'our bat'], ['houndsmoor', 2, 'dachshund', 'our dog']] as const;

const outDir = mkdtempSync(join(tmpdir(), 'castle-spring-'));
await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4391, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
for (const [castle, seed, who, name] of CASTLES) {
  if (process.argv[4] && process.argv[4] !== castle) continue;
  const context = await browser.newContext({ viewport: isPhone ? { width: 844, height: 390 } : { width: 1280, height: 720 }, deviceScaleFactor: 1, isMobile: isPhone, hasTouch: isPhone });
  const page = await context.newPage();
  await pressDeeds(page);
  const errors: string[] = [];
  page.on('pageerror', (error: Error) => errors.push(error.message));
  /** With whatever scene is on held still, for a picture takes longer than a moment of it. */
  const picture = async (what: string) => {
    if (!pictures) return;
    await page.evaluate(() => { const { scenes } = (window as any).castleChecks; scenes.goes = scenes.advance; scenes.advance = () => {}; });
    await page.screenshot({ path: join(pictures, `${castle}-${what}${isPhone ? '-phone' : ''}.jpg`), type: 'jpeg', quality: 85 });
    await page.evaluate(() => { const { scenes } = (window as any).castleChecks; scenes.advance = scenes.goes; });
  };
  await page.goto(`http://localhost:4391/castle/?heist&castle=${castle}&seed=${seed}&tavern=no&slack=600&offer=walk`);
  await page.waitForFunction(() => (window as any).castleChecks?.heist.plan?.beats.length, null, limit);
  await page.waitForTimeout(3000);

  /** Skips whatever scene is on, until the player has the stick again. */
  const settle = async () => {
    for (let i = 0; i < 80; i++) {
      const isOn = await page.evaluate(() => { const c = (window as any).castleChecks; if (c.scenes.isPlaying) c.scenes.skip(); return c.scenes.isPlaying || c.heist.isChanging || c.heist.cut !== undefined; });
      if (!isOn) return;
      await page.waitForTimeout(300);
    }
  };
  const put = (at: { x: number; y: number; z: number; yaw: number }) => page.evaluate((to: typeof at) => (window as any).castleChecks.placePlayer(to.x, to.y + 0.02, to.z, to.yaw), at);

  /**
   * Beat by beat to the jail. Which beat that is is asked anew each time: the plan is made again some seconds after it is
   * first there, as its minigames are placed, and two of its beats may have become one, which on a slow machine is later than this.
   */
  const toTheJail = async () => {
    let [beat, again] = [-1, 0];
    for (;;) {
      assert(again < 30, `beat ${beat + 1} of ${castle} is never done`);
      await settle();
      // Bat's way in, by the glide or over the roofs, if it began before his beats' minigames were taken out.
      await letBatIn(page);
      // One that was placed only after they were taken out of the plan, as on a slow machine, is left as a player leaves it.
      if (await page.evaluate(() => { const { minigames } = (window as any).castleChecks; return minigames.isPlaying && minigames.playing.run?.glide === undefined; })) await playOut(page);
      const now: number | undefined = await page.evaluate(() => {
        const c = (window as any).castleChecks;
        const [{ beats }, { beat: at }] = [c.heist.plan, c.heist.clock];
        if (at >= beats.findIndex((one: any) => one.friend)) return undefined;
        for (const own of beats) delete own.game;
        const to = c.heist.endOf(at);
        c.placePlayer(to.x + 0.02, to.y + 0.02, to.z, 0);
        return at;
      });
      if (now === undefined) break;
      [beat, again] = [now, now === beat ? again + 1 : 0];
      await page.waitForTimeout(1200);
    }
    assert.equal(await page.evaluate(() => { const { heist } = (window as any).castleChecks; return heist.plan.beats[heist.clock.beat].friend !== undefined; }), true, 'the beat in the jail is not passed by');
  };
  await toTheJail();

  // Bat comes in by the sky first, which goes faster here and gets him in though nobody steers.
  await page.waitForTimeout(1500);
  await settle();
  await page.evaluate(() => { (window as any).castleChecks.minigames.pace = 8; });
  await page.waitForFunction(() => { const c = (window as any).castleChecks; return !c.minigames.isPlaying && !c.scenes.isPlaying && !c.heist.isChanging && c.heist.cut === undefined; }, null, limit);
  await page.evaluate(() => { (window as any).castleChecks.minigames.pace = 1; });

  // In sight of their door, further from it than it opens, and not by the keys, nor where Fox stands to have them off the gaoler's hook.
  const places = await page.evaluate(() => {
    const c = (window as any).castleChecks;
    const [{ dungeon, level }, { friend }] = [c.castle(), c.heist.plan.beats.find((beat: any) => beat.friend)];
    const { x, y, z, yaw } = dungeon.cells[friend.cell].door;
    const ahead = (spot: { x: number; y: number; z: number; yaw: number }, far: number) => ({ x: spot.x - Math.sin(spot.yaw) * far, y: spot.y, z: spot.z - Math.cos(spot.yaw) * far, yaw: spot.yaw + Math.PI });
    let seen: any;
    for (let far = 0.95; far < 2; far += 0.1) for (let turn = -0.8; turn <= 0.8; turn += 0.1) {
      const [px, pz] = [x - Math.sin(yaw + turn) * far, z - Math.cos(yaw + turn) * far];
      const isFree = !level.nearest(px, pz, y + 0.1, y + 0.9, 0.18) && level.surfaceBelow(px, pz, y + 0.3, y - 0.3) !== undefined
        && !level.cast(px, y + 0.7, pz, Math.sin(yaw + turn), 0, Math.cos(yaw + turn), far - 0.1) && [dungeon.keys, ...(friend.by === 'paw' ? [c.heist.endOf(c.heist.clock.beat)] : [])].every((spot) => Math.hypot(px - spot.x, pz - spot.z) > 0.65);
      if (isFree) seen = { x: px, y, z: pz, yaw: Math.atan2(px - x, pz - z) };
    }
    return { seen, keys: { ...ahead(dungeon.keys, 0.4), y }, door: ahead({ x, y, z, yaw }, 0.6) };
  });
  assert(places.seen, 'there is a place that their door is seen from');
  // The words are up for three seconds by the clock, and a wave is shorter: a picture or two of a slow machine, so that either
  // could be over before it was asked for. Every line is written down as it is put up, and whether they have waved, picture by
  // picture. Another line may be before the whisper, for each waits its turn.
  await page.evaluate((one: string) => {
    const own = document.querySelector<HTMLElement>('#heist-says')!;
    const seen = { lines: [] as string[], hasWaved: false };
    new MutationObserver(() => { if (!own.hidden) seen.lines.push(own.textContent ?? ''); }).observe(own, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
    const look = () => {
      seen.hasWaved ||= (window as any).castleChecks.heist.others().find(({ who: other }: any) => other === one)?.doing?.play === 'waves through';
      if (!seen.hasWaved) requestAnimationFrame(look);
    };
    Object.assign(window, { seen });
    look();
  }, who);
  await put(places.seen);
  const by: string = await page.evaluate(() => (window as any).castleChecks.heist.plan.beats.find((beat: any) => beat.friend).friend.by);
  // Before Fox has the keys off the gaoler's hook they only wave: the whisper is for after, when it says where to go.
  const whisper = by === 'paw' ? undefined : `whispers ${name.replace('our', 'the')}`;
  await page.waitForFunction((whisper: string | undefined) => (window as any).seen.hasWaved && (whisper === undefined || (window as any).seen.lines.some((line: string) => line.includes(whisper))), whisper, limit).catch(async (error: unknown) => {
    console.log(`no wave, or no “${whisper}”:`, JSON.stringify(await page.evaluate(() => (window as any).seen)));
    throw error;
  });
  if (by === 'paw') assert.equal(await page.evaluate(() => (window as any).seen.lines.some((line: string) => line.includes('whispers'))), false);
  await page.waitForTimeout(700);
  await picture('1-wave');
  step(`${castle}: ${name} waves through the bars${by === 'paw' ? '' : ', and whispers'}`);

  if (by === 'lock') {
    // Mouse needs no keys: at the door the lock begins. Left alone it fills itself in the end, which goes faster here.
    await page.waitForFunction((one: string) => (window as any).castleChecks.heist.stage?.includes(`our mouse picks the lock on ${one.replace('our', 'the')}’s door, `), name, limit);
    await put(places.door);
    await page.waitForFunction(() => (window as any).castleChecks.minigames.isPlaying, null, limit);
    // The eye is where Mouse's head is, so nothing of Mouse is before the lock.
    await page.waitForFunction(() => (window as any).castleChecks.fox().isDrawn === false, null, limit);
    await page.waitForTimeout(2500);
    assert.equal(await page.evaluate(() => (window as any).castleChecks.fox().isDrawn), false);
    await picture('1-lock');
    await page.evaluate(() => { (window as any).castleChecks.minigames.pace = 6; });
    await page.waitForFunction(() => !(window as any).castleChecks.minigames.isPlaying, null, limit);
    await page.evaluate(() => { (window as any).castleChecks.minigames.pace = 1; });
    assert.equal(await page.evaluate(() => (window as any).castleChecks.castle().dungeon.keys.isTaken), false);
  } else if (by === 'snatch') {
    // Bat is up in the air as soon as he has the room for it, and takes the keys and the lock on the wing.
    // Where he has none from the place their door is seen from, he goes on to the door, and is up from there.
    await page.waitForTimeout(3000);
    if (!await page.evaluate(() => (window as any).castleChecks.minigames.isPlaying)) await put(places.door);
    await page.waitForFunction(() => (window as any).castleChecks.minigames.playing?.run?.part === 'round', null, limit);
    await picture('1-snatch');
    for (let i = 0; i < 400 && await page.evaluate(() => (window as any).castleChecks.minigames.isPlaying); i++) {
      if (await page.evaluate(() => (window as any).castleChecks.minigames.playing?.run?.isGreen)) await page.keyboard.press('Space');
      await page.waitForTimeout(60);
    }
    assert.equal(await page.evaluate(() => (window as any).castleChecks.castle().dungeon.keys.isTaken), true);
  } else {
    await put(places.door);
    await page.waitForTimeout(1500);
    assert.equal(await page.evaluate(() => (window as any).castleChecks.scenes.isPlaying), false, 'the door opens to nobody without the keys');
    if (by === 'paw') {
      // Off the gaoler's hook, from behind him.
      await put(await page.evaluate(() => { const { heist, castle } = (window as any).castleChecks; return { ...heist.endOf(heist.clock.beat), yaw: castle().dungeon.gaoler.yaw }; }));
      await page.waitForFunction(() => (window as any).castleChecks.minigames.playing?.shows !== undefined, null, limit);
      await page.waitForTimeout(1200);
      await picture('1-paw');
      assert.equal(await page.evaluate(() => (window as any).castleChecks.castle().dungeon.keys.isTaken), false);
      await playOut(page);
    } else await put(places.keys);
    await page.waitForFunction(() => (window as any).castleChecks.castle().dungeon.keys.isTaken, null, limit);
    await page.waitForFunction((one: string) => (window as any).castleChecks.heist.stage?.includes(`we have the keys. Now ${one.replace('our', 'the')}’s door`), name, limit);
    if (by === 'paw') {
      // And now the whisper, which says where.
      await put(places.seen);
      await page.waitForFunction((words: string) => { const own = document.querySelector<HTMLElement>('#heist-says'); return own && !own.hidden && own.textContent?.includes(words); }, `whispers ${name.replace('our', 'the')}`, limit);
    }
    await put(places.door);
  }
  await page.waitForFunction(() => (window as any).castleChecks.scenes.isPlaying, null, limit);
  await page.waitForFunction(() => (window as any).castleChecks.scenes.time > 2.4, null, limit);
  await page.waitForFunction((one: string) => document.querySelector('#heist-says')?.textContent?.includes(`says ${one.replace('our', 'the')}`), name, limit);
  await picture('2-out');
  step(`${castle}: ${({ lock: 'the lock', snatch: 'the snatch', keys: 'the keys', paw: 'the gaoler’s keys' })[by]}, the door, and ${name} is out`);

  // On a slow machine the plan may have gone by already, while the last picture was taken.
  await page.waitForFunction(() => { const { scenes } = (window as any).castleChecks; return !scenes.isPlaying || scenes.part === 'plan' && scenes.time > 7.4; }, null, limit);
  await picture('3-plan');
  await settle();
  await page.waitForFunction((one: string) => (window as any).castleChecks.heist.offer?.startsWith(`We leave now with ${one}`), name, limit);
  await page.waitForTimeout(600);
  await picture('4-offer');
  // Its two ways are found a little at a time, after the words are up.
  await page.waitForFunction(() => { const ways = (window as any).castleChecks.heist.offerWays; return ways?.out && ways.deeper; }, null, limit);
  step(`${castle}: the offer begins with ${name}`);

  // Leaving: into the first room that is only on the way out, and from there to each one's own way out.
  await page.evaluate(() => {
    const c = (window as any).castleChecks;
    const { out, deeper } = c.heist.offerWays;
    const further = new Set(deeper.segments.map(({ room }: any) => room));
    const { storeys } = c.castle().dressed;
    const only = out.segments.find(({ room: own }: any) => !further.has(own));
    // Or where the way deeper goes on through all of them, at the way out itself.
    if (!only) { const { x, y, z } = c.heist.offerWays.outAt; return c.placePlayer(x, y + 0.02, z, 0); }
    const room = storeys.plan.rooms.find(({ id }: any) => id === only.room);
    const [x, y] = storeys.cells.get(room.cells[0]).centre;
    c.placePlayer(x, (room.floor - 1) * 2 + 0.02, -y, 0);
  });
  await page.waitForFunction(() => (window as any).castleChecks.heist.isLeaving, null, limit);
  const seen = new Set<string>();
  for (let i = 0; i < 400 && !await page.evaluate(() => document.body.classList.contains('heist-ended') || !(window as any).castleChecks.heist.isChanging && (window as any).castleChecks.heist.clock.state === 'done'); i++) {
    const now = await page.evaluate(() => {
      const c = (window as any).castleChecks;
      if (c.scenes.part === 'escape') return c.fox().animal;
      if (!c.heist.isChanging && c.heist.clock.state === 'running') { const to = c.heist.endOf(c.heist.clock.beat); if (to) c.placePlayer(to.x, to.y + 0.02, to.z, 0); }
      return undefined;
    });
    if (now === who && !seen.has(now)) { await page.waitForTimeout(500); await picture('5-away'); }
    if (now) seen.add(now);
    await page.waitForTimeout(250);
  }
  const story = await page.evaluate(() => { const { heist } = (window as any).castleChecks; return { ...heist.story, away: heist.end.escapes.map(({ who: own }: any) => own) }; });
  assert.equal(story.freed, true);
  assert(story.away.includes(who), `${name} is not left behind`);
  assert.match(story.headline, new RegExp(`with ${name}\\.$`));
  assert(seen.has(who) || !await page.evaluate((one: string) => (window as any).castleChecks.escapes?.[one], who), `${name} is seen to get away`);
  step(`${castle}: ${name} gets away with the rest (${[...seen].join(', ')} seen). ${story.deeds.join(' ')}`);

  await page.evaluate(() => (window as any).castleChecks.heist.reset());
  await page.waitForTimeout(500);
  assert.deepEqual(await page.evaluate((one: string) => { const c = (window as any).castleChecks; const { dungeon } = c.castle(); return [dungeon.keys.isTaken, dungeon.things.isGone, ...dungeon.cells.map(({ door }: any) => door.share), c.heist.story, c.heist.others().some(({ who: own }: any) => own === one)]; }, who),
    [false, false, ...Array.from({ length: await page.evaluate(() => (window as any).castleChecks.castle().dungeon.cells.length) }, () => 0), undefined, true]);
  step(`${castle}: started again, ${name} is behind bars, and the keys are on their board`);

  // Another castle, with fewer cells than this one has: nobody is looked for in a cell that it has not got, or is there at all.
  assert.deepEqual(await page.evaluate((one: string) => {
    const { heist, castle } = (window as any).castleChecks;
    const own = castle();
    const isHere = () => heist.others().some(({ who: own }: any) => own === one);
    const wasHere = isHere();
    try {
      heist.open(Object.create(own, { dungeon: { value: { ...own.dungeon, cells: [] } } }));
      return [wasHere && !isHere(), heist.atBars, undefined];
    } catch (error) {
      return [false, undefined, String(error)];
    } finally {
      heist.open(own);
    }
  }, who), [true, undefined, undefined]);
  await page.waitForFunction(() => (window as any).castleChecks.heist.plan?.beats.length, null, limit);
  step(`${castle}: and a castle with fewer cells can be opened after it`);

  // Out of time with Mouse at the lock: the lock is over, the door is shut, and whoever is in there is at the bars.
  if (by === 'lock') {
    await toTheJail();
    await put(places.door);
    await page.waitForFunction(() => (window as any).castleChecks.minigames.isPlaying, null, limit);
    // Leaving, the plan has only the ways out.
    const cell = await page.evaluate(() => (window as any).castleChecks.heist.plan.beats.find((beat: any) => beat.friend).friend.cell);
    await page.evaluate(() => { const { heist } = (window as any).castleChecks; heist.advance(heist.left + 1, heist.player); });
    await page.waitForFunction(() => (window as any).castleChecks.heist.isLeaving, null, limit);
    assert.deepEqual(await page.evaluate(([one, cell]: [string, number]) => {
      const c = (window as any).castleChecks;
      return [c.minigames.isPlaying, c.castle().dungeon.cells[cell].door.share, c.heist.others().find(({ who: own }: any) => own === one)?.doing?.play !== undefined];
    }, [who, cell] as [string, number]), [false, 0, true]);
    step(`${castle}: blown at the lock, Mouse has the stick again, and ${name} is still behind bars`);
  }
  assert.deepEqual(errors, []);
  await context.close();
}
await browser.close();
await new Promise((done) => server.httpServer.close(done));
rmSync(outDir, { recursive: true, force: true });

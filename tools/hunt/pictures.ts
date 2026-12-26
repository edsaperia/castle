// Pictures of the hunter's finds from the player's eye, on `vite preview` of the build (docs/HUNTER.md):
//   node tools/hunt/pictures.ts <shots.json> <folder>
// Each shot is { name, recipe, seed, eye: [x, y, z], at: [x, y, z] } in plan, z up: the castle with that recipe and seed,
// seen from the eye towards the place. It needs a global Playwright, as test/browser/offline.ts does.
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';

interface Shot { name: string; recipe: Record<string, string | number>; seed: number; eye: number[]; at: number[] }

const { chromium } = createRequire(import.meta.url)('playwright');
const [shotsFile, folder] = process.argv.slice(2);
if (!shotsFile || !folder) throw new Error('usage: node tools/hunt/pictures.ts <shots.json> <folder>');
const shots = JSON.parse(readFileSync(shotsFile, 'utf8')) as Shot[];
mkdirSync(folder, { recursive: true });

/** The address's names for the recipe's properties (`src/castle/address.ts`). */
const NAMES: Record<string, string> = {
  floors: 'floors', pathsToTopRoom: 'paths', otherDestinationRooms: 'rooms', greatArches: 'arches', greatTowers: 'towers', towerRise: 'rise',
  stairwells: 'wells', descents: 'descents', scales: 'scales', magic: 'magic', symmetry: 'symmetry', symmetryDegree: 'degree', curtainWall: 'wall',
  roomSizes: 'sizes', siteKind: 'site', entrance: 'entrance',
};

const outDir = mkdtempSync(join(tmpdir(), 'castle-hunt-'));
await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4396, strictPort: true } });
const browser = await chromium.launch();
const limit = { timeout: 120_000 };
try {
  // One page for each castle, which takes a while to make, and every shot of it there.
  const castles = new Map<string, Shot[]>();
  for (const shot of shots) {
    const key = JSON.stringify([shot.recipe, shot.seed]);
    castles.set(key, [...(castles.get(key) ?? []), shot]);
  }
  for (const own of castles.values()) {
    const { recipe, seed } = own[0];
    const address = new URLSearchParams({ seed: String(seed), season: 'summer', weather: 'clear', time: 'noon' });
    for (const [property, value] of Object.entries(recipe)) if (NAMES[property]) address.set(NAMES[property], String(value));
    const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 2 });
    await page.goto(`http://localhost:4396/castle/?${address}`);
    await page.waitForFunction(() => document.querySelector<HTMLElement>('#view')?.dataset.player && !document.body.classList.contains('making'), null, limit);
    // The hint and the cog are not part of the castle.
    await page.addStyleTag({ content: '#help, #cog, #options { display: none !important; }' });
    // A ring round the middle of the picture, where the find is.
    await page.evaluate(() => {
      const ring = document.createElement('div');
      ring.style.cssText = 'position:fixed;left:50%;top:50%;width:28px;height:28px;margin:-15px 0 0 -15px;border:2px solid #f03;border-radius:50%;pointer-events:none;z-index:99';
      document.body.append(ring);
    });
    for (const { name, eye, at } of own) {
      const [dx, dy, dz] = [0, 1, 2].map((k) => at[k] - eye[k]);
      // As the player's: turned from looking along the plan's y, anticlockwise; and up.
      const [yaw, pitch] = [Math.atan2(-dx, dy), Math.atan2(dz, Math.hypot(dx, dy))];
      await page.evaluate(([x, y, z, turn, up]: number[]) => (window as unknown as { castleChecks: { lookFrom(...n: number[]): void } }).castleChecks.lookFrom(x, y, z, turn, up), [eye[0], eye[1], eye[2], yaw, pitch]);
      // Long enough for the rooms in sight, their props and their light to be drawn.
      for (let i = 0; i < 30; i++) await page.evaluate(() => new Promise((done) => { requestAnimationFrame(() => done(null)); }));
      await page.screenshot({ path: join(folder, `${name}.jpg`), type: 'jpeg', quality: 85 });
      console.log(`ok  ${name}`);
    }
    await page.close();
  }
} finally {
  await browser.close();
  await new Promise((done) => server.httpServer.close(done));
  rmSync(outDir, { recursive: true, force: true });
}

// The golden glow (src/castle/lootGlow.ts) is outwards from a thing and never over it: each is drawn with it and without,
// near, across a room and from above, and its own pixels are the same; and round it, the glow is there and brightest by its outline.
//   node test/browser/lootGlow.ts [folder for its pictures]
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'vite';
const { chromium } = createRequire(import.meta.url)('playwright');
const folder = process.argv[2];
const server = await createServer({ logLevel: 'error', server: { port: 4391, strictPort: true, hmr: false, watch: null } });
await server.listen();
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 500, height: 400 } });
page.on('pageerror', (error: Error) => { console.log('ERR', error.message); process.exitCode = 1; });
await page.goto('http://localhost:4391/castle/heist.html');
const KINDS = ['Gold candlestick', 'Music box', 'Jewelled bell', 'Crown'];
/** How far off, and how high over the thing the eye is, in metres. */
const FROM: Record<string, [number, number]> = { near: [0.7, 0.35], 'across a room': [6, 0.6], 'from above': [0.5, 1] };
const seen = await page.evaluate(async ({ KINDS, FROM }: { KINDS: string[]; FROM: Record<string, [number, number]> }) => {
  const load = (path: string) => import(/* @vite-ignore */ `/castle/${path}`);
  const [glows, { standingPrize, STAND }, { thingShape }, { THING_SIZES, isGreatPrize }, { createMaterialLibrary }, { metres }] = await Promise.all(['src/castle/lootGlow.ts', 'src/castle/crown.ts', 'src/props/playThings.ts', 'src/play/carry.ts', 'src/materials/library.ts', 'src/scale.ts'].map(load));
  const THREE = await import(/* @vite-ignore */ (performance.getEntriesByType('resource') as PerformanceResourceTiming[]).map(({ name }) => name).find((name) => /deps\/three\.js/.test(name))!);
  const [wide, high] = [500, 400];
  const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
  renderer.setSize(wide, high, false);
  const library = createMaterialLibrary(1);
  const read = () => { const canvas = document.createElement('canvas'); [canvas.width, canvas.height] = [wide, high]; const own = canvas.getContext('2d')!; own.drawImage(renderer.domElement, 0, 0); return own.getImageData(0, 0, wide, high).data; };
  const results = [];
  for (const kind of KINDS) for (const [from, [off, up]] of Object.entries(FROM)) {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x2a2622);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x887766, 2.4));
    const foot = isGreatPrize(kind) ? STAND.height : 0.4;
    // A table, or its stand, and a wall behind.
    const wood = new THREE.MeshLambertMaterial({ color: 0x5a4632 });
    if (!isGreatPrize(kind)) scene.add(new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.05, 0.6).translate(0, foot - 0.025, 0), wood));
    scene.add(new THREE.Mesh(new THREE.PlaneGeometry(8, 5).translate(0, 1, -0.5), new THREE.MeshLambertMaterial({ color: 0x8d8579 })));
    let thing: any;
    if (isGreatPrize(kind)) { const stand = standingPrize(library, [0, 0, 0], kind); scene.add(stand); thing = stand.getObjectByName('Great prize'); }
    else { thing = new THREE.Mesh(thingShape(kind), glows.lootMaterial()); thing.position.y = foot; thing.renderOrder = glows.AFTER_GLOW; scene.add(thing); }
    const glow = glows.createLootGlow();
    scene.add(glow.object);
    glow.show([{ kind, at: { x: 0, y: foot, z: 0 }, isTaken: false }], () => true, 0.83);
    const { height } = THING_SIZES[kind];
    const camera = new THREE.PerspectiveCamera(50, wide / high, 0.02, 60);
    camera.position.set(metres(off) * 0.3, foot + height / 2 + metres(up), metres(off));
    camera.lookAt(0, foot + height / 2, 0);
    const draw = () => { renderer.render(scene, camera); return read(); };
    draw();
    const withIt = draw();
    const picture = renderer.domElement.toDataURL('image/png');
    glow.object.visible = false;
    const without = draw();
    thing.visible = false;
    const bare = draw();
    // The thing's own pixels: those that change as it goes, but for the shadowless rest.
    const own = new Uint8Array(wide * high);
    for (let i = 0; i < own.length; i++) own[i] = Math.abs(without[i * 4] - bare[i * 4]) + Math.abs(without[i * 4 + 1] - bare[i * 4 + 1]) + Math.abs(without[i * 4 + 2] - bare[i * 4 + 2]) > 0 ? 1 : 0;
    let [size, changed] = [0, 0];
    /** How much light there is more, by how many pixels off the thing. */
    const lit: number[] = [];
    const count: number[] = [];
    let edge = [...own.keys()].filter((i) => own[i]);
    size = edge.length;
    for (const i of edge) for (let c = 0; c < 3; c++) if (withIt[i * 4 + c] !== without[i * 4 + c]) { changed++; break; }
    const reached = Uint8Array.from(own);
    for (let ring = 0; ring < 24; ring++) {
      const next: number[] = [];
      for (const i of edge) for (const to of [i - 1, i + 1, i - wide, i + wide]) if (to >= 0 && to < reached.length && !reached[to] && Math.abs((to % wide) - (i % wide)) <= 1) { reached[to] = 1; next.push(to); }
      lit.push(next.reduce((sum, i) => sum + withIt[i * 4] - without[i * 4], 0) / Math.max(1, next.length));
      count.push(next.length);
      edge = next;
    }
    results.push({ kind, from, size, changed, lit, picture });
    glow.dispose();
  }
  return results;
}, { KINDS, FROM });
for (const { kind, from, size, changed, lit, picture } of seen) {
  const isRight = size > 8 && changed === 0 && lit[1] > 12 && lit[1] > lit[lit.length - 1];
  if (!isRight) process.exitCode = 1;
  console.log(`${isRight ? 'ok ' : 'NOT'} ${kind}, ${from}: ${size} pixels of its own, ${changed} changed; light by its outline ${lit[1].toFixed(0)}, and 24 off ${lit[23].toFixed(0)}`);
  if (folder) { mkdirSync(folder, { recursive: true }); writeFileSync(`${folder}/${kind} ${from}.png`, Buffer.from(picture.split(',')[1], 'base64')); }
}
await browser.close();
await server.close();
process.exit();

// Writes the crew as they sit at the table, as triangles (an OBJ file, in metres), for room.py to throw their shadows:
//   node art/tavern/crew.ts <file.obj> [the table in the page's address, such as 'castle=mousehold']
// It needs a global Playwright, as the scripts in test/browser/ do.
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const server = await createServer({ logLevel: 'error', server: { port: 4391, strictPort: true } });
await server.listen();
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 320, height: 160 } });
await page.goto(`http://localhost:4391/castle/tavern.html?seed=12&still=3&${process.argv[3] ?? ''}`);
await page.waitForFunction(() => document.querySelector<HTMLElement>('#view')?.dataset.shown, null, { timeout: 60_000 });
const corners = (await page.evaluate(() => (window as any).tavern.posed())) as number[];
const lines: string[] = [];
for (let i = 0; i < corners.length; i += 3) lines.push(`v ${corners[i].toFixed(4)} ${corners[i + 1].toFixed(4)} ${corners[i + 2].toFixed(4)}`);
for (let i = 1; i <= corners.length / 3; i += 3) lines.push(`f ${i} ${i + 1} ${i + 2}`);
writeFileSync(process.argv[2], `${lines.join('\n')}\n`);
console.log(`${corners.length / 9} triangles`);
await browser.close();
await server.close();

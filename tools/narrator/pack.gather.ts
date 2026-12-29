// CLIPS=<folder> npx vitest run pack --config tools/narrator/vitest.config.ts
// Puts Fox's recordings (make.py) into src/narrator/recordings.pack, later.pack, seldom.pack and rare.pack, as MP3, which every browser opens. It needs `ffmpeg`.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'vitest';
import { writePack } from '../../src/narrator/pack';

/** As make.py names them. */
const fileOf = (key: string) => {
  const [, who, line] = key.match(/^(\w+): (.+)$/) ?? [];
  if (who) return `own-${who}-${line.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.wav`;
  return `${key.slice(0, -1).replace(/[^a-z0-9]+/g, '-')}.${key.endsWith('.') ? 'ends' : 'on'}.wav`;
};

const folder = process.env.CLIPS;
it.runIf(folder)('packs the recordings', () => {
  const keys = ['own', 'phrases'].flatMap((list) => JSON.parse(readFileSync(`tools/narrator/${list}.json`, 'utf8')) as string[]);
  const missing = keys.filter((key) => !existsSync(join(folder!, fileOf(key))));
  const recordings = new Map(keys.filter((key) => !missing.includes(key)).map((key) => [key, new Uint8Array(
    execFileSync('ffmpeg', ['-loglevel', 'error', '-i', join(folder!, fileOf(key)), '-ac', '1', '-ar', '24000', '-b:a', '32k', '-map_metadata', '-1', '-f', 'mp3', '-']),
  )]));
  const [later, seldom, rare] = ['later', 'seldom', 'rare'].map((list) => new Set(JSON.parse(readFileSync(`tools/narrator/${list}.json`, 'utf8')) as string[]));
  for (const [name, isIn] of [['recordings', (key: string) => !later.has(key) && !seldom.has(key) && !rare.has(key)], ['later', (key: string) => later.has(key)], ['seldom', (key: string) => seldom.has(key)], ['rare', (key: string) => rare.has(key)]] as const) {
    const pack = writePack(new Map([...recordings].filter(([key]) => isIn(key))));
    writeFileSync(`src/narrator/${name}.pack`, pack);
    console.log(`${name}.pack: ${(pack.length / 1e6).toFixed(2)} MB`);
  }
  console.log(`${recordings.size} recordings; ${missing.length} not made yet`, missing.slice(0, 10));
});

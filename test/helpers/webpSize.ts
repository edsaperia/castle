import { readFileSync } from 'node:fs';

/** How many pixels wide and high a WebP picture is, from its first bytes, whichever of the three kinds it is. */
export function webpSize(path: string): readonly [wide: number, high: number] {
  const file = readFileSync(path);
  const kind = file.toString('latin1', 12, 16);
  if (kind === 'VP8X') return [file.readUIntLE(24, 3) + 1, file.readUIntLE(27, 3) + 1];
  if (kind === 'VP8 ') return [file.readUInt16LE(26) & 0x3fff, file.readUInt16LE(28) & 0x3fff];
  if (kind === 'VP8L') { const bits = file.readUInt32LE(21); return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1]; }
  throw new Error(`${path} is no WebP picture`);
}

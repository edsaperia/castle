// Whether a pull request changes nothing but the page for a VR headset, which no other page has any part in: then the game is as it
// was, and its own checks have nothing to find (docs/CHECKS.md). `node tools/tests/onlyVr.ts` reads the files changed, a line each.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const VR = [/^vr\.html$/, /^src\/vrPage\.(ts|css)$/, /^src\/vr\/[^/]+\.ts$/, /^test\/vr[A-Z]\w*\.test\.ts$/, /^docs\/MAP\.md$/];
export const isVr = (file: string): boolean => VR.some((one) => one.test(file));
/** Of no files at all it says no: something went wrong as they were listed. */
export const isOnlyVr = (files: readonly string[]): boolean => files.length > 0 && files.every(isVr);

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) console.log(isOnlyVr(readFileSync(0, 'utf8').split('\n').filter(Boolean)) ? 'yes' : 'no');

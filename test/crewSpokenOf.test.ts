// The crew are never called by a name (Ed, 2026-12-28: "Narrator shouldn't say "mouse", "dog" etc; those aren't their
// names. Instead "the dog will open the way for us" "our mouse will pick the lock" "our bat friend will leave a rope for old
// fox""): every text in the source is read, so that a new line cannot bring one back.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseAst } from 'vite';
import { describe, expect, it } from 'vitest';
import { beforehand, doing, everyForm, labelOf, plain, spokenOf, willDo } from '../src/heist/crewNames';

/** But for the portrait of a fox cub, by the name that its kind has in the code. */
const NAME = /\b(Fox|Mouse|Bat|Dog)\b(?!-| cub portrait)/;
/** What the pages call an animal that is chosen, and names of things for whoever builds: nothing here is said of the crew. */
const NOT_SAID = ['src/crew/', 'src/workshop/', 'src/musicPage.ts', 'src/props/doors.ts', 'src/recipe/recipe.ts'];

/** Every text in a file, and every part of one with something put in, with its line. */
function textsOf(file: string): { line: number; text: string }[] {
  const code = readFileSync(file, 'utf8');
  const found: { line: number; text: string }[] = [];
  const visit = (node: unknown): void => {
    if (Array.isArray(node)) return node.forEach(visit);
    if (!node || typeof node !== 'object') return;
    const { type, value, start } = node as { type?: string; value?: unknown; start?: number };
    if (type === 'ImportDeclaration') return;
    const text = type === 'Literal' && typeof value === 'string' ? value : type === 'TemplateElement' ? (value as { cooked: string }).cooked : undefined;
    if (text !== undefined) found.push({ line: code.slice(0, start).split('\n').length, text });
    else Object.values(node).forEach(visit);
  };
  visit(parseAst(code, { lang: 'ts' }).body);
  return found;
}

describe('how the crew are spoken of', () => {
  const files = readdirSync('src', { recursive: true }).map((one) => join('src', String(one))).filter((one) => one.endsWith('.ts') && !NOT_SAID.some((own) => one.startsWith(own)));

  it('is by no name, in any text there is', () => {
    expect(files.length).toBeGreaterThan(300);
    expect(files.flatMap((file) => textsOf(file).filter(({ text }) => NAME.test(text)).map(({ line, text }) => `${file}:${line} ${text}`)).join('\n')).toBe('');
  });

  it('nor on any page of the game', () => {
    const pages = ['index.html', 'map.html', 'heist.html', 'minigames.html', 'tavern.html'];
    expect(pages.flatMap((page) => readFileSync(page, 'utf8').replace(/<!--[^]*?-->/g, '').split('\n').filter((line) => NAME.test(line)).map((line) => `${page}: ${line.trim()}`)).join('\n')).toBe('');
  });

  it('is the dog, our dog or our dog friend, by turns, and two in a line not alike', () => {
    const line = '{dachshund} breaks through a wall, so that {mouse} can come through.';
    expect([0, 1, 7].map((turn) => spokenOf(line, turn))).toEqual([
      'The dog breaks through a wall, so that our mouse can come through.', 'Our dog breaks through a wall, so that the mouse can come through.',
      'Our dog friend breaks through a wall, so that the mouse can come through.',
    ]);
    // Every turn is one of those there are to record, no two on end are alike, and a friend is the rarest.
    const turns = Array.from({ length: 48 }, (_, turn) => spokenOf(line, turn));
    expect(turns.every((one) => everyForm(line).includes(one))).toBe(true);
    turns.slice(1).forEach((one, i) => expect(one).not.toBe(turns[i]));
    expect(turns.filter((one) => one.includes('friend')).length).toBe(4);
    expect([labelOf('dachshund'), labelOf('fox')]).toEqual(['The dog', 'Old fox']);
  });

  it('is told with will before it is done, and Fox is I', () => {
    expect(['unbars a door', 'scurries to the hall', 'pinches the ewer', 'goes over the roofs', 'has a shot to make', 'evades the guard', 'flies in'].map(plain))
      .toEqual(['unbar a door', 'scurry to the hall', 'pinch the ewer', 'go over the roofs', 'have a shot to make', 'evade the guard', 'fly in']);
    expect([doing('fox', 'unbars a door'), willDo('fox', 'unbars a door'), spokenOf(`${willDo('bat', 'leaves a rope for old fox')}.`, 7)]).toEqual(['I unbar a door', 'I’ll unbar a door', 'Our bat friend will leave a rope for old fox.']);
    expect(['The dog unbars a door, so that I can come through.', 'Our bat friend takes a key.', 'I shoot out the lamps.'].map(beforehand)).toEqual(['The dog will unbar a door, so that I can come through.', 'Our bat friend will take a key.', 'I’ll shoot out the lamps.']);
  });
});

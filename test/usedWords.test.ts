// Told where a link is used (src/heist/usedWords.ts): whoever comes to what another made for them is told who saw to it.
import { describe, expect, it } from 'vitest';
import type { Beat, Plan, PlanLink } from '../src/heist/plan';
import { everyUsedLine, USED_TOLD, usedHere } from '../src/heist/usedWords';

// A door at plan (10, 5), so drawn at x 10, z -5; the dark room's middle at plan (30, 0).
const link = (kind: PlanLink['kind'], beat: number, at: { x: number; z: number }, till?: { x: number; z: number }): PlanLink => ({ kind, words: '', for: 'fox', beat, at: { x: at.x, y: 0, z: at.z }, ...(till && { till: { x: till.x, y: 0, z: till.z } }) });
const beat = (who: Beat['who'], kind: string, links: PlanLink[] = [], game?: string) => ({ who, kind, links, ...(game && { game: { name: game } }) }) as unknown as Beat;
const plan = (beats: Beat[]): Pick<Plan, 'beats' | 'seed'> => ({ beats, seed: 0 });

describe('what is told where a link is used', () => {
  const unbarred = plan([beat('bat', 'unbar', [link('door', 2, { x: 10, z: -5 })]), beat('mouse', 'walk'), beat('fox', 'walk')]);
  it('tells who unbarred the door, within reach of it, in the scene it is for', () => {
    // 3 from it: told; 5 from it: not.
    expect(usedHere(unbarred, 2, 13, 5)).toBe('The bat has unbarred this door.');
    expect(USED_TOLD).toBe(4);
    expect(usedHere(unbarred, 2, 15, 5)).toBeUndefined();
    // In another scene, nothing.
    expect(usedHere(unbarred, 1, 10, 5)).toBeUndefined();
  });
  it('tells the lamps put out, the rope left (by either end) and the lift going', () => {
    const made = plan([beat('fox', 'pick up', [link('dark', 3, { x: 30, z: 0 })]), beat('bat', 'walk', [link('rope', 3, { x: 0, z: 0 }, { x: 0, z: -20 })]), beat('mouse', 'mend', [link('lift', 4, { x: 50, z: 0 })]), beat('bat', 'walk'), beat('dachshund', 'walk')]);
    expect(usedHere(made, 3, 31, 0)).toBe('I’ve put the lamps out.');
    expect(usedHere(made, 3, 0, 18)).toBe('Our bat has left the rope here.');
    expect(usedHere(made, 4, 50, 2)).toMatch(/^(The|Our) mouse has the lift going\.$/);
  });
  it('leaves Dog’s ram and her shifted sacks to their own line', () => {
    const rammed = plan([beat('dachshund', 'break', [link('door', 1, { x: 0, z: 0 })]), beat('fox', 'walk')]);
    const shifted = plan([beat('dachshund', 'walk', [link('door', 1, { x: 0, z: 0 })], 'push'), beat('fox', 'walk')]);
    expect([usedHere(rammed, 1, 0, 0), usedHere(shifted, 1, 0, 0)]).toEqual([undefined, undefined]);
  });
  it('names nobody (#437)', () => {
    for (const line of everyUsedLine()) expect(line).not.toMatch(/\b(Mouse|Bat|Dog|Fox)\b/);
  });
});

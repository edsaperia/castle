// Which of the three files each of the narrator's recordings is in (tools/narrator/choose.ts).
import { describe, expect, it } from 'vitest';
import { filesOf } from '../tools/narrator/choose';

describe('the files of Fox’s recordings', () => {
  // As long as each other, so that as many is as much.
  const [soon, often, once, always, ...never] = ['now.', 'way.', 'jug.', 'out.', 'aaa.', 'bbb.', 'ccc.', 'ddd.'];
  const castles = Array.from({ length: 10 }, (_, i) => [...(i < 3 ? ['Way.'] : []), ...(i === 9 ? ['Jug.'] : [])]);
  const { later, seldom } = filesOf([soon, often, once, always, ...never], castles, ['Now.'], ['Out.']);
  it('leave in the first what any heist may say at once, and what many castles say', () => {
    expect([...later, ...seldom]).not.toContain(soon);
    expect([...later, ...seldom]).not.toContain(often);
    expect(later.length + seldom.length).toBe(6);
  });
  it('share the rest evenly, the likeliest in the second', () => {
    expect(later).toEqual([once, always, never[0]]);
    expect(seldom).toEqual(never.slice(1));
  });
});

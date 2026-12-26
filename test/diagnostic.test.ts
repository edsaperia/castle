import { describe, expect, it } from 'vitest';
import { createErrorList, diagnosticText, type Condition } from '../src/castle/diagnostic';

const WALKING: Condition = {
  stage: 'done', seconds: 12.7, errors: [],
  stages: [{ name: 'making the stone', seconds: 1.26 }, { name: 'furnishing', seconds: 0.5 }], tasks: [{ name: 'blueprint', seconds: 0.31 }], hasWalk: true, isDrawing: false, isMaking: false, pictures: 340,
  player: { x: 1, y: 0.051, z: -12.25, yaw: 3.14159, standing: true },
  stick: { touch: -1438265983, push: { right: 0, up: 1 } }, wish: { right: 0, forward: 1, fast: true },
  graphics: 'Apple GPU', code: 'index-abc.js', userAgent: 'Mozilla/5.0 (iPhone)',
};

describe('the diagnostic', () => {
  it('says how a walk is going', () => {
    expect(diagnosticText(WALKING)).toBe(`Stage: done, 12 s
Took: making the stone 1.3, furnishing 0.5
Threads: blueprint 0.3
Errors: none
Walk: yes  drawing: no  making: no  pictures: 340
Player: 1.00 0.05 -12.25, facing 3.14, standing
Stick: touch -1438265983, right 0.00, up 1.00
Walk is told: right 0.00, forward 1.00, fast
Graphics: Apple GPU
Code: index-abc.js
Mozilla/5.0 (iPhone)`);
  });

  it('says where a castle that is not ready has got to, and what went wrong', () => {
    const text = diagnosticText({
      ...WALKING, stage: 'failed while making the stone', stages: [], tasks: [], errors: ['Error: out of memory', 'TypeError: x is undefined'],
      hasWalk: false, isDrawing: true, isMaking: true, pictures: 0, player: undefined,
      stick: { touch: undefined, push: { right: 0, up: 0 } }, wish: { right: 0, forward: 0, fast: false }, graphics: 'not started',
    });
    expect(text.split('\n').slice(0, 10)).toEqual([
      'Stage: failed while making the stone, 12 s', 'Took: none yet', 'Threads: none yet', 'Errors: ', '  Error: out of memory', '  TypeError: x is undefined',
      'Walk: no  drawing: yes  making: yes  pictures: 0', 'Player: none', 'Stick: free, right 0.00, up 0.00', 'Walk is told: right 0.00, forward 0.00',
    ]);
  });

  it('keeps the first five different errors', () => {
    const { errors, add } = createErrorList();
    for (const what of [new TypeError('a'), new TypeError('a'), 'b', 'c', 'd', 'e', 'f']) add(what);
    expect(errors).toEqual(['TypeError: a', 'b', 'c', 'd', 'e']);
  });
});

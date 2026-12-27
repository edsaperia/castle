import { afterEach, describe, expect, it, vi } from 'vitest';
import { createCopyBox } from '../src/castle/copyText';
import { createErrorList, createWalkRecord, diagnosticText, placesOf, reportText, type Condition, type Report } from '../src/castle/diagnostic';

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

describe('the report to paste', () => {
  const REPORT: Report = {
    ...WALKING, when: '2026-12-26T16:30:00.000Z', commit: 'abc123', offline: 'page came from the kept site; kept: 1a2b (this page)',
    address: 'https://example.test/castle/', castle: 'seed 12, ?seed=12', sky: 'autumn, storm, 17.5 h', told: [{ words: 'TypeError: a', places: 'draw view.js:3:4' }, { words: 'b', places: '' }],
    lastWalk: { seconds: 2.04, ago: 4, distance: 0.01 }, pitch: -0.1, lookTouch: undefined, settings: { look: 1.25, move: 0.8, isUpInverted: true, view: 'third', playAs: 'bat' },
    touches: [{ words: 'touch -7 down at 1, 2: move', ago: 6.12 }], screen: '844 by 390 at 3',
  };

  it('says everything, in lines that can be read on a phone', () => {
    expect(reportText(REPORT)).toBe(`Castle debug info, 2026-12-26T16:30:00.000Z
Version: abc123
Offline: page came from the kept site; kept: 1a2b (this page)
Address: https://example.test/castle/
Castle: seed 12, ?seed=12
Sky: autumn, storm, 17.5 h
Stage: done, 12 s
Took: making the stone 1.3, furnishing 0.5
Threads: blueprint 0.3
Errors: 
  TypeError: a [draw view.js:3:4]
  b
Walk: yes  drawing: no  making: no  pictures: 340
Player: 1.00 0.05 -12.25, facing 3.14, standing
Stick: touch -1438265983, right 0.00, up 1.00
Walk is told: right 0.00, forward 1.00, fast
Graphics: Apple GPU
Code: index-abc.js
Mozilla/5.0 (iPhone)
Pitch: -0.10
Look: by swiping, free
Sensitivity: look 125%, move 80%, up and down inverted
View: third person, as the bat
Last walk: told for 2.0 s, until 4.0 s ago, went 0.01 (STUCK)
Touches: 
  6.1 s ago: touch -7 down at 1, 2: move
Screen: 844 by 390 at 3`);
  });

  it('calls nobody stuck who got somewhere, or was hardly told to walk', () => {
    const line = (lastWalk?: Report['lastWalk']) => reportText({ ...REPORT, lastWalk }).split('\n').find((one) => one.startsWith('Last walk'));
    expect(line({ seconds: 2, ago: 1, distance: 3.5 })).toBe('Last walk: told for 2.0 s, until 1.0 s ago, went 3.50');
    expect(line({ seconds: 0.1, ago: 1, distance: 0 })).toBe('Last walk: told for 0.1 s, until 1.0 s ago, went 0.00');
    expect(line(undefined)).toBe('Last walk: never told to');
  });

  it('gives the first three places of an error, from Chrome and from Safari', () => {
    const chrome = Object.assign(new Error('a'), { stack: 'Error: a\n    at draw (https://x.test/castle/assets/index-1.js:3:4)\n    at https://x.test/castle/assets/index-1.js:5:6\n    at c (https://x.test/a.js:7:8)\n    at d (https://x.test/a.js:9:9)' });
    expect(placesOf(chrome)).toBe('draw (index-1.js:3:4) < index-1.js:5:6 < c (a.js:7:8)');
    const safari = Object.assign(new Error('a'), { stack: 'draw@https://x.test/castle/assets/index-1.js:3:4\n@https://x.test/castle/assets/index-1.js:5:6' });
    expect(placesOf(safari)).toBe('draw@index-1.js:3:4 < @index-1.js:5:6');
    expect(placesOf('only words')).toBe('');
  });

  it('remembers the last walk after the stick is let go, as it must be to press the button', () => {
    const record = createWalkRecord();
    expect(record.read(0)).toBeUndefined();
    record.add(1, true, 9);
    record.add(1.5, false, 0);
    for (const now of [10, 11, 12]) record.add(now, true, 0.5);
    record.add(12.5, false, 0.1);
    expect(record.read(15)).toEqual({ seconds: 2, ago: 3, distance: 1.5 });
  });
});

describe('copying', () => {
  afterEach(() => vi.unstubAllGlobals());
  /** The box, with as much of its two elements as it uses. */
  function open(isCopiedByHand: boolean, writeText?: (text: string) => Promise<void>) {
    const area = { value: '', focus: vi.fn(), select: vi.fn(), setSelectionRange: vi.fn() };
    const button = new EventTarget();
    const box = { hidden: true, querySelector: (name: string) => (name === 'textarea' ? area : button) };
    vi.stubGlobal('navigator', writeText ? { clipboard: { writeText } } : {});
    vi.stubGlobal('document', { execCommand: () => isCopiedByHand });
    return { area, button, box, ...createCopyBox(box as unknown as HTMLElement) };
  }

  it('asks the clipboard before anything else, or an iPhone would refuse', async () => {
    const asked: string[] = [];
    const { box, copy } = open(false, async (text) => { asked.push(text); });
    const done = copy('words');
    expect(asked).toEqual(['words']);
    expect(await done).toBe(true);
    expect(box.hidden).toBe(true);
  });

  it.each([['refuses', () => Promise.reject(new Error('NotAllowedError'))], ['is not there', undefined]] as const)('selects the text in a box when the clipboard %s', async (_, writeText) => {
    const { area, button, box, copy } = open(false, writeText);
    expect(await copy('words')).toBe(false);
    expect([box.hidden, area.value]).toEqual([false, 'words']);
    expect(area.setSelectionRange).toHaveBeenCalledWith(0, 5);
    button.dispatchEvent(new Event('click'));
    expect(box.hidden).toBe(true);
  });

  it('needs no box when the old way of copying works', async () => {
    const { box, copy } = open(true);
    expect(await copy('words')).toBe(true);
    expect(box.hidden).toBe(true);
  });
});

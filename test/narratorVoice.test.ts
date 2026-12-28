import { CREW_NAMES } from '../src/heist/ask';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { keysFor, readPack, recordingsFor, writePack } from '../src/narrator/pack';
import { phrasesOf } from '../src/narrator/phrases';
import { ownKey, ownLine, quoted, speakerAt } from '../src/narrator/crew';
import { createNarrator } from '../src/narrator/narrator';
import { createVoice, type Voice } from '../src/narrator/voice';
import type { Speaker } from '../src/sounds/speaker';

const packOf = (...keys: string[]) => ({ has: (key: string) => keys.includes(key) });
const bytes = (...all: number[]) => new Uint8Array(all);

describe('the narrator’s recordings', () => {
  it('come back out of their one file as they went in', () => {
    const pack = readPack(writePack(new Map([['the door,', bytes(1, 2, 3)], ['into the café.', bytes()], ['then left,', bytes(4)]])).buffer as ArrayBuffer);
    expect(pack.keys).toEqual(['the door,', 'into the café.', 'then left,']);
    expect([...new Uint8Array(pack.recording('the door,')!)]).toEqual([1, 2, 3]);
    expect([...new Uint8Array(pack.recording('then left,')!)]).toEqual([4]);
    expect(pack.recording('then right,')).toBeUndefined();
  });

  const phrase = (words: string) => phrasesOf(words)[0];
  it('make a phrase: its own first, else the other way of saying it', () => {
    expect(keysFor(phrase('The door,'), packOf('the door,', 'the door.'))).toEqual(['the door,']);
    expect(keysFor(phrase('The door,'), packOf('the door.'))).toEqual(['the door.']);
  });
  it('make a rare phrase of the fewest others, and none of more than three', () => {
    const pack = packOf('the door,', 'by the green shield,', 'the door by the green shield,', 'on the left,', 'on the left.');
    expect(keysFor(phrase('The door by the green shield on the left.'), pack)).toEqual(['the door by the green shield,', 'on the left.']);
    expect(keysFor(phrase('The door by the red shield on the left.'), pack)).toBeUndefined();
    expect(keysFor(phrase('a b c d,'), packOf('a,', 'b,', 'c,', 'd,'))).toBeUndefined();
    expect(keysFor(phrase('a b c,'), packOf('a,', 'b,', 'c,'))).toEqual(['a,', 'b,', 'c,']);
    expect(keysFor(phrase('a b c d,'), packOf('a b c,', 'a,', 'b,', 'c d,', 'b c d,'))).toEqual(['a,', 'b c d,']);
  });
  it('make a whole line or none of it, for a line with a hole in it misleads', () => {
    expect(recordingsFor('The door, into the crypt.', packOf('the door,'))).toBeUndefined();
    const said = recordingsFor('The door on the left, into the crypt.', packOf('the door,', 'on the left,', 'into the crypt.'))!;
    expect(said.map(({ key }) => key)).toEqual(['the door,', 'on the left,', 'into the crypt.']);
    expect(said[0].breath).toBeLessThan(said[1].breath);
  });
});

/** A mixer that only keeps account: each recording is as many seconds long as its first byte says, in tenths. */
class Mixer {
  currentTime = 0;
  state = 'running';
  destination = {};
  started: { at: number; stopped?: number; seconds: number }[] = [];
  decodeAudioData = async (data: ArrayBuffer) => ({ duration: new Uint8Array(data)[0] / 10 });
}
let mixer: Mixer;
beforeEach(() => {
  vi.useFakeTimers();
  mixer = new Mixer();
  vi.stubGlobal('GainNode', class { gain = { setTargetAtTime() {} }; connect() { return this; } });
  vi.stubGlobal('AudioBufferSourceNode', class {
    own: Mixer['started'][number];
    constructor(_: unknown, { buffer }: { buffer: { duration: number } }) { this.own = { at: NaN, seconds: buffer.duration }; mixer.started.push(this.own); }
    connect() { return this; }
    start(at: number) { this.own.at = at; }
    stop(at: number) { this.own.stopped = at; }
  });
  vi.stubGlobal('SpeechSynthesisUtterance', class { constructor(readonly text: string) {} });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
/** Lets time pass, on the mixer's clock too. */
async function pass(seconds: number) {
  mixer.currentTime += seconds;
  await vi.advanceTimersByTimeAsync(seconds * 1000);
}
const speakerOf = (): Speaker => ({ context: mixer as unknown as AudioContext, wake() {}, onOpen() {} });
const FILE = () => writePack(new Map([['one,', bytes(10)], ['two.', bytes(5)], ['three.', bytes(20)]])).buffer as ArrayBuffer;

describe('the narrator’s voice', () => {
  it('says a line’s recordings one after another, with a breath between, and tells as it begins and ends', async () => {
    const voice = createVoice({ speaker: speakerOf(), fetchPacks: [async () => FILE()] });
    voice.prepare();
    await pass(0);
    const told: boolean[] = [];
    voice.onSpeaking = (is) => told.push(is);
    voice.say('One, two.', 'after');
    await pass(0);
    const [one, two] = mixer.started;
    expect(two.at - one.at).toBeCloseTo(1.09);
    expect(told).toEqual([true]);
    await pass(2.5);
    expect(told).toEqual([true, false]);
  });
  it('ends the phrase it is in before the next line, and drops the rest', async () => {
    const voice = createVoice({ speaker: speakerOf(), fetchPacks: [async () => FILE()] });
    voice.prepare();
    await pass(0);
    voice.say('One, two.', 'after');
    await pass(0);
    await pass(0.6);
    voice.say('Three.', 'after');
    await pass(0);
    const [one, two, three] = mixer.started;
    expect(one.stopped).toBeUndefined();
    expect(two.stopped).toBeDefined();
    expect(three.at).toBeGreaterThanOrEqual(one.at + one.seconds);
    expect(three.at).toBeLessThan(one.at + one.seconds + 0.1);
  });
  it('cuts a phrase off for the next line, if its end is not soon', async () => {
    const voice = createVoice({ speaker: speakerOf(), fetchPacks: [async () => FILE()] });
    voice.prepare();
    await pass(0);
    voice.say('Three.', 'after');
    await pass(0);
    await pass(0.5);
    voice.say('One, two.', 'after');
    await pass(0);
    expect(mixer.started[0].stopped).toBeLessThan(0.6);
    expect(mixer.started[1].at).toBeLessThan(0.7);
  });
  it('cuts in at once with a wrong turn', async () => {
    const voice = createVoice({ speaker: speakerOf(), fetchPacks: [async () => FILE()] });
    voice.prepare();
    await pass(0);
    voice.say('One, two.', 'after');
    await pass(0);
    await pass(0.5);
    voice.say('Three.', 'now');
    await pass(0);
    expect(mixer.started[0].stopped).toBeLessThan(0.6);
    expect(mixer.started[2].at).toBeLessThan(0.7);
  });
  it('says nothing for a line it has no recording of, and stops the one before, which is of a moment that is over', async () => {
    const voice = createVoice({ speaker: speakerOf(), fetchPacks: [async () => FILE()] });
    voice.prepare();
    await pass(0);
    voice.say('One, two.', 'after');
    await pass(0.1);
    voice.say('Four.', 'after');
    await pass(0);
    expect([voice.isSpeaking, voice.unsaid, mixer.started.length]).toEqual([false, ['Four.'], 2]);
    expect(mixer.started[1].stopped).toBeDefined();
  });
  it('drops a line whose recordings are opened too late, and tells how long one takes that is said', async () => {
    const voice = createVoice({ speaker: speakerOf(), fetchPacks: [async () => FILE()] });
    voice.prepare();
    await pass(0);
    const took: number[] = [];
    let opened = () => {};
    mixer.decodeAudioData = () => new Promise((done) => { opened = () => done({ duration: 1 }); });
    voice.say('Three.', 'now', { begun: (seconds) => took.push(seconds) });
    mixer.currentTime += 1.5;
    opened();
    await pass(0);
    expect([mixer.started, took]).toEqual([[], []]);
    // A line of a scene is as true a little later.
    voice.say('Two.', 'now', { isStory: true });
    mixer.currentTime += 1.5;
    opened();
    await pass(0);
    expect(mixer.started.length).toBe(1);
    voice.say('Three.', 'now', { begun: (seconds) => took.push(seconds) });
    await pass(0);
    expect(took[0]).toBeCloseTo(1 + 0.02 + 0.34);
  });
  it('waits longer for a word at the table, where the page may stand still as the first tap lets sound out, but not past the next line', async () => {
    const voice = createVoice({ speaker: speakerOf(), fetchPacks: [async () => FILE()] });
    voice.prepare();
    await pass(0);
    let opened = () => {};
    mixer.decodeAudioData = () => new Promise((done) => { opened = () => done({ duration: 1 }); });
    const lateBy = async (seconds: number, more: object, next?: string) => {
      const before = mixer.started.length;
      const line = ['One.', 'Two.', 'Three.'][said++];
      voice.say(line, 'now', more);
      mixer.currentTime += seconds;
      if (next) voice.hush();
      opened();
      await pass(0);
      return mixer.started.length > before;
    };
    let said = 0;
    expect(await lateBy(6, { isStory: true })).toBe(false);
    expect(await lateBy(6, { isStory: true, isUnhurried: true })).toBe(true);
    expect(await lateBy(6, { isStory: true, isUnhurried: true }, 'the briefing')).toBe(false);
  });
  it('asks again for recordings that did not come', async () => {
    let asked = 0;
    const voice = createVoice({ speaker: speakerOf(), fetchPacks: [async () => { if (++asked === 1) throw new Error('no connection'); return FILE(); }] });
    voice.prepare();
    await pass(0);
    expect(voice.canBeHeard).toBe(false);
    voice.prepare();
    voice.prepare();
    await pass(0);
    expect([voice.canBeHeard, asked]).toEqual([true, 2]);
  });
  it('says what has come while the rest is on its way, and asks again only for what did not come', async () => {
    const asked: string[] = [];
    let come = () => {};
    const voice = createVoice({ speaker: speakerOf(), fetchPacks: [
      async () => { asked.push('first'); return FILE(); },
      async () => { asked.push('rest'); if (asked.length === 2) throw new Error('no connection'); await new Promise<void>((done) => { come = done; }); return writePack(new Map([['four.', bytes(7)]])).buffer as ArrayBuffer; },
    ] });
    voice.prepare();
    await pass(0);
    expect([voice.has('Three.'), voice.has('Four.')]).toEqual([true, false]);
    voice.prepare();
    await pass(0);
    expect([voice.has('Three.'), voice.has('Four.'), asked]).toEqual([true, false, ['first', 'rest', 'rest']]);
    come();
    await pass(0);
    expect([voice.has('Three. Four.'), asked.length]).toEqual([true, 3]);
    voice.say('Three. Four.', 'now');
    await pass(0);
    expect(mixer.started.map(({ seconds }) => seconds)).toEqual([2, 0.7]);
  });
});

describe('the narrator', () => {
  function make(kept?: string, now?: () => number) {
    const said: string[] = [];
    const voice = { say: (line: string, when: string) => void said.push(`${when}: ${line}`), hush: () => void said.push('hush'), prepare() {}, has: (line: string) => line !== 'No recording.', isSpeaking: false, canBeHeard: true, onSpeaking: undefined, last: undefined, unsaid: [] as string[] } as Voice & { canBeHeard: boolean };
    const store = new Map(kept ? [['castle narrator', kept]] : []);
    const page = { dataset: {} as Record<string, string> };
    const narrator = createNarrator({ getItem: (key) => store.get(key) ?? null, setItem: (key, value) => void store.set(key, value) }, voice, () => {}, page as unknown as HTMLElement, now);
    return { said, voice, store, page, narrator };
  }
  it('says nothing aloud with the voice off, and keeps the switches', () => {
    const { said, narrator, store, page } = make('{"voice":false}');
    narrator.follow(1, { step: 'a', words: 'A.' });
    narrator.follow(1, { step: 'a', words: 'A.' });
    narrator.tell('B.');
    expect([said, page.dataset.narrated]).toEqual([[], 'full']);
    narrator.set({ voice: true, words: false });
    expect(store.get('castle narrator')).toBe('{"voice":true,"words":false}');
    expect(page.dataset.narrated).toBe('none');
  });
  it('says as much of a line of the story as is recorded, from its beginning, shows all of it, and leaves time to read the rest', () => {
    const { said, narrator, voice, page } = make('{"words":false}');
    voice.has = (line) => ['I did wonder. ', 'No matter. It is.'].some((one) => one.trim() === line);
    const held: number[] = [];
    voice.say = (line, when, how) => { said.push(`${when}: ${line}`); how?.begun?.(2); };
    narrator.tell('I did wonder. Next, Bat springs me.', (seconds) => held.push(seconds));
    narrator.tell('No matter. It is. Then Dog comes.');
    expect(said).toEqual(['now: I did wonder.', 'now: No matter. It is.']);
    expect(held[0]).toBeGreaterThan(3);
    expect(page.dataset.narrated).toBe('small');
    expect(voice.unsaid).toEqual(['I did wonder. Next, Bat springs me.', 'No matter. It is. Then Dog comes.']);
    // Never from its middle, nor one of the crew's own words in part.
    narrator.tell('Unknown. I did wonder.');
    narrator.tell('“I did wonder.” says Bat.');
    expect(said.slice(2)).toEqual(['now: Unknown. I did wonder.', 'now: “I did wonder.” says Bat.']);
  });
  it('shows words that are switched off whenever they cannot be heard, and does not use a line up in silence', () => {
    const { said, narrator, voice, page } = make('{"words":false}');
    voice.canBeHeard = false;
    narrator.follow(1, { step: 'a', words: 'A.' });
    narrator.follow(1, { step: 'a', words: 'A.' });
    expect([said, page.dataset.narrated]).toEqual([[], 'small']);
    voice.canBeHeard = true;
    narrator.follow(1, { step: 'a', words: 'A.' });
    narrator.follow(1, { step: 'a', words: 'A.' });
    expect([said, page.dataset.narrated]).toEqual([['after: A.'], 'none']);
    narrator.follow(0.1, { step: 'b', words: 'No recording.' });
    expect(page.dataset.narrated).toBe('small');
  });
  it('has both on at first, and whatever was kept', () => {
    for (const kept of [undefined, 'null', 'nonsense', '3']) expect(make(kept).narrator.telling).toEqual({ voice: true, words: true });
  });
  it('warns at once, and says the line it cut off again, briefly', () => {
    const { said, narrator, voice } = make();
    narrator.follow(1, { step: 'a', words: 'The whole.', brief: 'Brief.' });
    narrator.warn('Thirty seconds.');
    (voice as { isSpeaking: boolean }).isSpeaking = true;
    narrator.warn('Ten seconds.');
    expect(said).toEqual(['now: Thirty seconds.', 'now: Ten seconds. Brief.']);
  });
  it('lets one of the crew have a word of their own, in turn and not on the heels of the last, and never over a scene’s line', () => {
    let time = 0;
    const { said, narrator, voice } = make(undefined, () => time);
    const lines = [0, 1].map((turn) => `now: ${ownLine('mouse', 'taken', turn)}`);
    expect(narrator.own('mouse', 'taken')).toBe(true);
    time = 3;
    expect(narrator.own('mouse', 'taken')).toBe(true);
    expect(said).toEqual([lines[0]]);
    // But whoever is caught cries out, however lately somebody spoke.
    narrator.own('mouse', 'caught');
    expect(said.splice(1)).toEqual([`now: ${ownLine('mouse', 'caught')}`]);
    time = 10;
    narrator.own('mouse', 'taken');
    expect(said).toEqual(lines);
    time = 20;
    narrator.tell('Tonight.');
    (voice as { isSpeaking: boolean }).isSpeaking = true;
    narrator.own('mouse', 'caught');
    expect(said).toEqual([...lines, 'now: Tonight.']);
    // Once it has been said, they may: at home, when Fox has told how it went.
    (voice as { isSpeaking: boolean }).isSpeaking = false;
    narrator.own('mouse', 'home');
    expect(said.at(-1)).toBe(`now: ${ownLine('mouse', 'home')}`);
    narrator.set({ voice: false });
    expect(narrator.own('mouse', 'taken')).toBe(false);
  });
  it('has nobody speak of the night by day', () => {
    let time = 0;
    const { said, narrator } = make(undefined, () => time);
    narrator.own('bat', 'first', true);
    time += 20;
    narrator.own('fox', 'caught', true);
    expect(said).toEqual(['now: “Daylight. How very vulgar.” says the bat.', expect.stringContaining('Good day.')]);
    expect(CREW_NAMES.flatMap((who) => (['table', 'first', 'taken', 'oh no', 'caught', 'rescued', 'home', 'nothing'] as const).map((moment) => ownLine(who, moment, 0, true))).filter((line) => /night|evening/i.test(line))).toEqual([]);
  });
  it('lets a word of theirs end before the way goes on, but for a wrong turn', () => {
    const { said, narrator, voice } = make(undefined, () => time);
    let time = 0;
    const now = (step: string, isWrong = false) => ({ step, words: `${step}.`, isWrong });
    narrator.own('bat', 'taken');
    (voice as { isSpeaking: boolean }).isSpeaking = true;
    time = 2;
    narrator.follow(1, now('a'));
    narrator.follow(1, now('a'));
    expect(said).toHaveLength(1);
    narrator.follow(0.1, now('b', true));
    expect(said[1]).toBe('now: b.');
    time = 20;
    narrator.own('bat', 'taken');
    (voice as { isSpeaking: boolean }).isSpeaking = false;
    time = 22;
    narrator.follow(1, now('c'));
    narrator.follow(1, now('c'));
    expect(said.at(-1)).toBe('after: c.');
  });
  it('begins a minigame with its line, after the cry of one whom a guard has just taken', () => {
    let time = 0;
    const { said, narrator, voice } = make(undefined, () => time);
    const speaks = (is: boolean) => { (voice as { isSpeaking: boolean }).isSpeaking = is; };
    narrator.begin('And past them, without a sound.');
    expect(said).toEqual(['now: And past them, without a sound.']);
    narrator.own('mouse', 'caught');
    speaks(true);
    narrator.begin('Up behind him.');
    time = 2;
    narrator.follow(1, undefined);
    expect(said).toEqual(['now: And past them, without a sound.', `now: ${ownLine('mouse', 'caught')}`]);
    speaks(false);
    narrator.follow(0.1, undefined);
    narrator.follow(0.1, undefined);
    expect(said.slice(2)).toEqual(['now: Up behind him.']);
    // A warning is said at once, and nothing of what waited comes after it.
    time = 20;
    narrator.own('mouse', 'rescued');
    narrator.begin('And past them, without a sound.');
    narrator.warn('Ten seconds.');
    time = 30;
    narrator.follow(0.1, undefined);
    expect(said.at(-1)).toBe('now: Ten seconds.');
  });
  it('lets a minigame’s line begin as late as a story’s, for a page that stalls as the minigame begins, but not a warning', () => {
    let time = 0;
    const { narrator, voice } = make(undefined, () => time);
    const late: (boolean | undefined)[] = [];
    voice.say = (_line, _when, more) => void late.push(more?.isStory);
    narrator.begin('Up behind him.');
    narrator.warn('Ten seconds.');
    narrator.own('mouse', 'caught');
    narrator.begin('Up behind him.');
    time = 2;
    narrator.follow(1, undefined);
    expect(late).toEqual([true, undefined, true, true]);
  });
  it.each([undefined, ''])('says a scene’s own line at once, over the heist’s, which waits until it is over, told by %j', (none) => {
    const { said, narrator } = make();
    narrator.tell('Tonight.');
    narrator.follow(1, { step: 'a', words: 'A.' });
    narrator.follow(1, { step: 'a', words: 'A.' });
    expect(said).toEqual(['now: Tonight.']);
    narrator.tell(none);
    narrator.follow(1, { step: 'a', words: 'A.' });
    narrator.follow(1, { step: 'a', words: 'A.' });
    expect(said).toEqual(['now: Tonight.', 'hush', 'after: A.']);
  });
});

describe('a line that quotes one of the crew', () => {
  it('is theirs to say, with what is between the marks', () => {
    expect(quoted('“You came! I knew you would,” says the mouse.')).toEqual({ who: 'mouse', line: 'You came! I knew you would.' });
    expect(quoted('“Psst. Over here,” I whisper.')).toEqual({ who: 'fox', line: 'Psst. Over here.' });
    expect(quoted('The mouse leaves by the road, as luggage.')).toBeUndefined();
    expect(quoted(ownLine('mouse', 'caught')!)).toEqual({ who: 'mouse', line: 'Mind the bottles! Mind the bottles!' });
  });
  it('is said from the one recording of it, and by nobody else', () => {
    const line = '“Psst! In here!” whispers the mouse.';
    expect(recordingsFor(line, packOf(ownKey(quoted(line)!)))?.map(({ key }) => key)).toEqual(['mouse: Psst! In here!']);
    expect(recordingsFor(line, packOf('psst.', 'in here.', 'whispers mouse.'))).toBeUndefined();
  });
});

it('has each at the table speak in turn, and Bat own to nothing but rarely', () => {
  const all = ['fox', 'mouse', 'bat', 'dachshund'] as const;
  expect([0, 1, 2, 3, 4].map((turn) => speakerAt(all, 'table', turn))).toEqual([...all, 'fox']);
  const nothing = Array.from({ length: 7 }, (_, turn) => speakerAt(all, 'nothing', turn));
  expect(nothing.filter((who) => who === 'bat')).toHaveLength(1);
  expect(speakerAt(['bat'], 'nothing', 3)).toBe('bat');
  expect(speakerAt([], 'home', 1)).toBeUndefined();
});

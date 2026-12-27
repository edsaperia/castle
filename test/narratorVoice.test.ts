import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { keysFor, readPack, recordingsFor, writePack } from '../src/narrator/pack';
import { phrasesOf } from '../src/narrator/phrases';
import { createNarrator } from '../src/narrator/narrator';
import { createVoice, deviceVoice, type Voice } from '../src/narrator/voice';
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
    const pack = packOf('the door,', 'by the green shield,', 'the door by the green shield,', 'on your left,', 'on your left.');
    expect(keysFor(phrase('The door by the green shield on your left.'), pack)).toEqual(['the door by the green shield,', 'on your left.']);
    expect(keysFor(phrase('The door by the red shield on your left.'), pack)).toBeUndefined();
    expect(keysFor(phrase('a b c d,'), packOf('a,', 'b,', 'c,', 'd,'))).toBeUndefined();
    expect(keysFor(phrase('a b c,'), packOf('a,', 'b,', 'c,'))).toEqual(['a,', 'b,', 'c,']);
    expect(keysFor(phrase('a b c d,'), packOf('a b c,', 'a,', 'b,', 'c d,', 'b c d,'))).toEqual(['a,', 'b c d,']);
  });
  it('make a whole line or none of it, for a line with a hole in it misleads', () => {
    expect(recordingsFor('The door, into the crypt.', packOf('the door,'))).toBeUndefined();
    const said = recordingsFor('The door on your left, into the crypt.', packOf('the door,', 'on your left,', 'into the crypt.'))!;
    expect(said.map(({ key }) => key)).toEqual(['the door,', 'on your left,', 'into the crypt.']);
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
const device = () => { const said: string[] = []; return { said, speak: (own: { text: string }) => void said.push(own.text), cancel() {}, getVoices: () => [] as SpeechSynthesisVoice[] }; };

describe('the narrator’s voice', () => {
  it('says a line’s recordings one after another, with a breath between, and tells as it begins and ends', async () => {
    const voice = createVoice({ speaker: speakerOf(), fetchPack: async () => FILE() });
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
    const voice = createVoice({ speaker: speakerOf(), fetchPack: async () => FILE() });
    voice.say('One, two.', 'after');
    await pass(0);
    await pass(0.5);
    voice.say('Three.', 'after');
    await pass(0);
    const [one, two, three] = mixer.started;
    expect(one.stopped).toBeUndefined();
    expect(two.stopped).toBeDefined();
    expect(three.at).toBeGreaterThanOrEqual(one.at + one.seconds);
    expect(three.at).toBeLessThan(one.at + one.seconds + 0.1);
  });
  it('cuts in at once with a wrong turn', async () => {
    const voice = createVoice({ speaker: speakerOf(), fetchPack: async () => FILE() });
    voice.say('One, two.', 'after');
    await pass(0);
    await pass(0.5);
    voice.say('Three.', 'now');
    await pass(0);
    expect(mixer.started[0].stopped).toBeLessThan(0.6);
    expect(mixer.started[2].at).toBeLessThan(0.7);
  });
  it('has the device say what it has no recording of, and everything if the recordings do not come', async () => {
    const own = device();
    const voice = createVoice({ speaker: speakerOf(), fetchPack: async () => FILE(), device: own as never });
    voice.say('Four.', 'after');
    await pass(0);
    expect([own.said, voice.last?.by, mixer.started]).toEqual([['Four.'], 'device', []]);
    const other = device();
    createVoice({ speaker: speakerOf(), fetchPack: () => new Promise(() => {}), device: other as never }).say('One, two.', 'after');
    await pass(2);
    expect(other.said).toEqual([]);
    await pass(1.5);
    expect(other.said).toEqual(['One, two.']);
  });
  it('asks the device for a British voice, or for an English one', () => {
    const voices = ['fr-FR', 'en-US', 'en_GB'].map((lang) => ({ lang }) as SpeechSynthesisVoice);
    expect(deviceVoice(voices)?.lang).toBe('en_GB');
    expect(deviceVoice(voices.slice(0, 2))?.lang).toBe('en-US');
    expect(deviceVoice(voices.slice(0, 1))).toBeUndefined();
  });
});

describe('the narrator', () => {
  function make(kept?: string) {
    const said: string[] = [];
    const voice = { say: (line: string, when: string) => void said.push(`${when}: ${line}`), hush: () => void said.push('hush'), prepare() {}, isSpeaking: false, canBeHeard: true, onSpeaking: undefined, last: undefined } as Voice & { canBeHeard: boolean };
    const store = new Map(kept ? [['castle narrator', kept]] : []);
    const page = { dataset: {} as Record<string, string> };
    const narrator = createNarrator({ getItem: (key) => store.get(key) ?? null, setItem: (key, value) => void store.set(key, value) }, voice, () => {}, page as unknown as HTMLElement);
    return { said, voice, store, page, narrator };
  }
  it('says nothing aloud with words only, and keeps the choice', () => {
    const { said, narrator, store, page } = make('words only');
    narrator.follow(1, { step: 'a', words: 'A.' });
    narrator.follow(1, { step: 'a', words: 'A.' });
    narrator.tell('B.');
    expect([said, page.dataset.narrated]).toEqual([[], 'full']);
    narrator.telling = 'voice only';
    expect(store.get('castle narrator')).toBe('voice only');
    expect(page.dataset.narrated).toBe('none');
  });
  it('shows the words of a voice alone until it can be heard, and does not use a line up in silence', () => {
    const { said, narrator, voice, page } = make('voice only');
    voice.canBeHeard = false;
    narrator.follow(1, { step: 'a', words: 'A.' });
    narrator.follow(1, { step: 'a', words: 'A.' });
    expect([said, page.dataset.narrated]).toEqual([[], 'small']);
    voice.canBeHeard = true;
    narrator.follow(1, { step: 'a', words: 'A.' });
    narrator.follow(1, { step: 'a', words: 'A.' });
    expect([said, page.dataset.narrated]).toEqual([['after: A.'], 'none']);
  });
  it('says a scene’s own line at once, over the heist’s, which waits until it is over', () => {
    const { said, narrator } = make();
    narrator.tell('Tonight.');
    narrator.follow(1, { step: 'a', words: 'A.' });
    narrator.follow(1, { step: 'a', words: 'A.' });
    expect(said).toEqual(['now: Tonight.']);
    narrator.tell(undefined);
    narrator.follow(1, { step: 'a', words: 'A.' });
    narrator.follow(1, { step: 'a', words: 'A.' });
    expect(said).toEqual(['now: Tonight.', 'hush', 'after: A.']);
  });
});

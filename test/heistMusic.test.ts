import { describe, expect, it } from 'vitest';
import type { Clock } from '../src/heist/clock';
import type { Beat, Plan } from '../src/heist/plan';
import { BAND } from '../src/music/band';
import { cuesFor, CUES, type CueName } from '../src/music/game/cues';
import { finale, performHeist, road, SCENES } from '../src/music/game/scenes';
import { scoreFor } from '../src/music/game/score';
import { TENSIONS, tensionAt } from '../src/music/game/tension';
import { CREW, type Crew } from '../src/music/game/tunes';
import { CASTLE_MUSIC, createHeistMusic, cueAfter, knockAt, momentOf, UNDER_A_VOICE, type HeistToHear } from '../src/music/heistMusic';
import { loudness, peakOf } from '../src/music/measure';
import { mix } from '../src/music/mix';
import { writtenNotes, writtenStrokes, type Performance } from '../src/music/perform';
import { pitch } from '../src/music/pitch';
import { leadAfter, type Bar, type MusicPlayer, type Programme } from '../src/music/player';
import { barsIn, stepsPerBar } from '../src/music/theme';
import { readSound, saveSound } from '../src/sounds/soundSwitch';
import { wakeOnTouch } from '../src/sounds/speaker';
import type { TavernAir } from '../src/sounds/tavernAir';

const ALL = Object.keys(CREW) as Crew[];
const scenes = performHeist(CASTLE_MUSIC, 1, 'fox');
const store = (kept?: string) => {
  let value = kept ?? null;
  return { getItem: () => value, setItem: (_: string, next: string) => { value = next; } };
};
/** A plan of three beats: walk, pick up, and the crown. */
const PLAN: Plan = {
  seed: 0, crew: ['fox'],
  beats: ['hall', 'study', 'crown room'].map((room, i): Beat => ({
    kind: i ? 'pick up' : 'walk', who: 'fox', where: { room, floor: 1 }, hour: 23, route: { path: [], length: 0, through: [] },
    target: 60, needs: [], leaves: [], slower: {}, words: '', stages: [], named: { rooms: [], landmark: '' },
    ...(i ? { item: { kind: 'Book', at: { x: 0, y: 0, z: 0 }, on: 'desk', stand: { x: 0, y: 0 } } as unknown as Beat['item'] } : {}),
  })),
};
const at = (clock: Partial<Clock>, room?: string): HeistToHear => ({ isOn: true, plan: PLAN, clock: { state: 'running', beat: 0, elapsed: 0, took: [], ...clock }, room });

describe('the scenes of the heist', () => {
  it('has every one of the crew’s tunes, and each animal of the game has one', async () => {
    const { CREW: animals } = await import('../src/crew/crew');
    expect(animals.map(({ name }) => name).sort()).toEqual([...ALL].sort());
    for (const who of ALL) expect(CASTLE_MUSIC.tunes[who], who).toBeDefined();
  });

  it('keeps every scene in the mode, within reach, and in eight bars, so that any can follow any', () => {
    const { theme: base } = CASTLE_MUSIC;
    for (const who of ALL) {
      const performances = performHeist(CASTLE_MUSIC, 1, who);
      expect(performances).toHaveLength(9);
      performances.forEach(({ theme, bars }, which) => {
        expect(bars, theme.sections[0].name).toBe(which === SCENES.collapse ? 2 : 8);
        for (const player of BAND) {
          if (player.strokes) {
            for (const { stroke } of writtenStrokes(theme, player.name)) expect(Object.keys(player.strokes)).toContain(stroke);
            continue;
          }
          for (const { pitches } of writtenNotes(theme, player.name)) for (const { name, key } of pitches) {
            expect([...base.notes, ...Object.keys(base.added)]).toContain(name);
            expect(key, `${player.name} ${name}`).toBeGreaterThanOrEqual(player.range![0]);
            expect(key, `${player.name} ${name}`).toBeLessThanOrEqual(player.range![1]);
          }
        }
      });
    }
  });

  it('gives each of the crew their own instrument, and the others keep quiet until the end', () => {
    const plays = (performance: Performance) => ALL.filter((who) => performance.played.some(({ instrument }) => instrument === CREW[who].plays));
    for (const who of ALL) {
      const performances = performHeist(CASTLE_MUSIC, 1, who);
      for (const which of [0, 1, 2, 3, 4, SCENES.road]) expect(plays(performances[which]), `${who}, scene ${which}`).toEqual([who]);
      expect(plays(performances[SCENES.crown])).toEqual([]);
      expect(plays(performances[SCENES.finale]).sort()).toEqual([...ALL].sort());
    }
  });

  it('has only a drone and one player on the road, who plays about half the time', () => {
    const theme = road(CASTLE_MUSIC, 'fox');
    expect(Object.keys(theme.sections[0].parts).sort()).toEqual(['hurdy-gurdy', 'lute']);
    const bars = new Set(writtenNotes(theme, 'lute').map((note) => Math.floor(note.at / stepsPerBar(theme))));
    expect([...bars]).toEqual([0, 1, 4, 5]);
  });

  it('stops dead at the end', () => {
    const theme = finale(CASTLE_MUSIC);
    const last = Math.max(...ALL.flatMap((who) => writtenNotes(theme, CREW[who].plays)).map(({ at: from, steps }) => from + steps));
    expect(barsIn(theme) * stepsPerBar(theme) - last).toBeGreaterThanOrEqual(2);
  });

  // One mix to a test: each is quick even on a slow machine.
  const mixes = [...ALL.map((who) => [`on plan, as the ${who}`, () => performHeist(CASTLE_MUSIC, 1, who)[1], -20.5, -15.5] as const),
    ...ALL.map((who) => [`blown, as the ${who}`, () => performHeist(CASTLE_MUSIC, 1, who)[4], -20.5, -14.5] as const),
    ['on the road', () => scenes[SCENES.road], -31, -21] as const, ['in the crown room', () => scenes[SCENES.crown], -31, -21] as const, ['when it is done', () => scenes[SCENES.finale], -18, -14] as const];
  it.each(mixes)('is as loud as it should be %s, with room above', (_, performance, least, most) => {
    const whole = mix(performance(), { rate: 22050 });
    expect(peakOf(whole)).toBeLessThan(-1);
    expect(loudness(whole, 22050)).toBeGreaterThan(least);
    expect(loudness(whole, 22050)).toBeLessThan(most);
  });
});

describe('the score', () => {
  const NAMES = ['swagger', 'on plan', 'slipping', 'nearly', 'chase', 'collapse', 'road', 'crown', 'finale'];
  type Asked = readonly [Parameters<ReturnType<typeof scoreFor>['now']>[0], number];
  const run = (asked: readonly Asked[], ready: (which: number) => boolean = () => true): string[] => {
    const score = scoreFor(scenes, ...asked[0]);
    let last: Bar | undefined;
    return asked.map((one) => {
      score.now(...one);
      last = score.next(last, ready);
      return last ? `${NAMES[last.which]} ${last.bar}` : 'over';
    });
  };
  const times = (one: Asked, count: number): Asked[] => Array.from({ length: count }, () => one);

  it('goes from the road through the gate without starting the tune again', () => {
    expect(run([['road', 0], ['road', 0], ['in play', 0], ['in play', 8], ['in play', -20]])).toEqual(['road 0', 'road 1', 'on plan 2', 'slipping 3', 'swagger 4']);
  });

  it('holds its breath in the crown room, unless it is nearly blown', () => {
    expect(run([['in play', 0], ['crown room', 0], ['crown room', 6]])).toEqual(['on plan 0', 'crown 1', 'crown 2']);
    expect(run([['in play', 20], ['crown room', 20]])).toEqual(['nearly 0', 'nearly 1']);
  });

  it('falls apart when blown, gives chase twice round, and is over', () => {
    const played = run([['in play', 20], ...times(['in play', 31], 19)]);
    expect(played.slice(0, 5)).toEqual(['nearly 0', 'collapse 0', 'collapse 1', 'chase 0', 'chase 1']);
    expect(played.slice(9, 13)).toEqual(['chase 6', 'chase 7', 'chase 0', 'chase 1']);
    expect(played.at(-1)).toBe('over');
    expect(played.filter((one) => one.startsWith('chase'))).toHaveLength(16);
  });

  it('plays everyone’s tune from the top when it is done, twice, and is over', () => {
    const played = run([['crown room', 0], ['crown room', 0], ...times(['done', -5], 17)]);
    expect(played.slice(0, 4)).toEqual(['crown 0', 'crown 1', 'finale 0', 'finale 1']);
    expect(played.filter((one) => one.startsWith('finale'))).toHaveLength(16);
    expect(played.at(-1)).toBe('over');
  });

  it('goes back to the road when the heist is started again, even out of the collapse', () => {
    expect(run([['in play', 31], ['road', 0], ['in play', 0]])).toEqual(['chase 0', 'road 1', 'on plan 2']);
    expect(run([['in play', 0], ['in play', 31], ['road', 0]])).toEqual(['on plan 0', 'collapse 0', 'road 0']);
  });

  it('waits for what is not made yet, and goes round meanwhile', () => {
    expect(run(times(['in play', 0], 1).concat(times(['done', 0], 2)), (which) => which !== SCENES.finale)).toEqual(['on plan 0', 'on plan 1', 'on plan 2']);
  });
});

describe('the lead the player keeps', () => {
  it('is short on a smooth page, longer than a stall at once, and shortens again in time', () => {
    let lead = 0.4;
    for (let k = 0; k < 50; k++) lead = leadAfter(lead, 0.1);
    expect(lead).toBe(0.4);
    lead = leadAfter(lead, 0.8);
    expect(lead).toBeCloseTo(1.28, 6);
    // Stalls that keep coming keep it: ten smooth looks between them are not enough to forget.
    for (let k = 0; k < 10; k++) lead = leadAfter(lead, 0.1);
    expect(lead).toBeGreaterThan(1);
    for (let k = 0; k < 1200; k++) lead = leadAfter(lead, 0.1);
    expect(lead).toBeLessThan(0.41);
    expect(leadAfter(0.4, 30)).toBe(1.6);
  });
});

describe('the cues', () => {
  const cues = cuesFor(CASTLE_MUSIC, 1);
  const bass = writtenNotes({ ...CASTLE_MUSIC.theme, sections: [{ name: '', bars: 8, parts: { 'plucked bass': CASTLE_MUSIC.bass } }] }, 'plucked bass');

  it('are in tune with the bass wherever they fall: never a semitone from it', () => {
    for (const cue of Object.keys(CUES) as CueName[]) for (let step = 0; step < 64; step++) {
      const own = cues.at(cue, step);
      expect(own.played.length, cue).toBeGreaterThan(0);
      const under = bass.filter((note) => note.at <= step).at(-1)!.pitches[0].key;
      for (const { sound } of own.played) for (const { hertz } of sound.notes) {
        const key = Math.round(69 + 12 * Math.log2(hertz[0] / pitch('a4').hertz));
        expect([1, 11], `${cue} at step ${step}: ${key} over ${under}`).not.toContain(Math.abs(key - under) % 12);
      }
    }
  });

  it('are short, and come round with the eight bars', () => {
    for (const { played } of cues.all) expect(Math.max(...played.map((one) => one.at))).toBeLessThan(0.7);
    expect(cues.at('taken', 64 + 3)).toBe(cues.at('taken', 3));
  });
});

describe('the music follows the heist', () => {
  // Seed 3's first scene is given 221 s, on top of the 30 s in hand.
  it('with the countdown, is on plan from the start of a scene, and grows tense only as the last of its time runs down', () => {
    const levelAt = (left: number, given: number) => TENSIONS[tensionAt(momentOf({ ...at({}, 'hall'), left, given })!.behind)].name;
    expect([251, 150, 46, 45, 30, 20, 5, 0].map((left) => levelAt(left, 221))).toEqual(['On plan', 'On plan', 'On plan', 'Slipping', 'Slipping', 'Nearly blown', 'Nearly blown', 'Blown']);
    // A minute kept from the scenes before.
    expect(levelAt(281, 221)).toBe('Swagger');
    expect(levelAt(266, 221)).toBe('On plan');
  });

  it('knows where the heist has got to', () => {
    expect(momentOf(at({ state: 'waiting' }))).toEqual({ moment: 'road', behind: 0 });
    expect(momentOf(at({ elapsed: 70 }, 'hall'))).toEqual({ moment: 'in play', behind: 10 });
    expect(momentOf(at({ beat: 1, took: [40] }, 'study'))).toEqual({ moment: 'in play', behind: -20 });
    expect(momentOf(at({ beat: 2, took: [60, 60] }, 'crown room'))).toEqual({ moment: 'crown room', behind: 0 });
    // Only there, and only for the last beat.
    expect(momentOf(at({ beat: 1, took: [60] }, 'crown room'))?.moment).toBe('in play');
    expect(momentOf(at({ beat: 2, took: [60, 60] }, 'hall'))?.moment).toBe('in play');
    expect(momentOf(at({ beat: 2, took: [60, 60] }))?.moment).toBe('in play');
    expect(momentOf(at({ state: 'blown', elapsed: 95 }, 'crown room'))).toEqual({ moment: 'in play', behind: 35 });
    expect(momentOf(at({ state: 'done', beat: 3, took: [60, 60, 50] }))).toEqual({ moment: 'done', behind: -10 });
    // Blown, it is done in a few seconds, by the collar, and the chase goes on through that till the picture stops: no
    // finale, and at the level of *Blown* however far behind the plan was.
    const blown = momentOf({ ...at({ state: 'done', beat: 3, took: [60, 60, 50] }), isBlown: true })!;
    expect(blown.moment).toBe('in play');
    expect(TENSIONS[tensionAt(blown.behind)].name).toBe('Blown');
    expect(momentOf({ ...at({}), isOn: false })).toBeUndefined();
    expect(momentOf({ ...at({}), plan: undefined })).toBeUndefined();
  });

  /** Writes down what a player is asked, in place of the browser's sound, which there is none of here. */
  function listen(kept?: string) {
    const asked: string[] = [];
    let programme: Programme | undefined;
    let [isAwake, isPlaying] = [false, false];
    const player: MusicPlayer = {
      play(next) { programme = next; isPlaying = true; asked.push('play'); },
      stop() { isPlaying = false; asked.push('stop'); player.onChange?.('stopped'); },
      wake() { isAwake = true; player.onAwake?.(); },
      get isAwake() { return isAwake; },
      get isPlaying() { return isPlaying; },
      turnTo() { asked.push('turn'); },
      cue(choose) { asked.push(choose(0).theme.sections[0].name); },
      prepare() { asked.push('prepare'); }, setPlace(place, seconds = 0) { asked.push(seconds ? `${place} in ${seconds} s` : place); },
      setPart() {}, setVolume(volume) { asked.push(`volume ${volume}`); }, position: () => undefined,
    };
    const air: TavernAir = { prepare() {}, begin() { asked.push('fire'); }, puff() { asked.push('puff'); }, cough() { asked.push('cough'); }, end() { asked.push('fire out'); }, setVolume() {} };
    let time = 0;
    const music = createHeistMusic(store(kept), player, air, () => time);
    asked.length = 0;
    return { asked, player, music, pass: (seconds: number) => { time += seconds; }, first: () => programme!.next(undefined, () => true)!.which };
  }

  it('starts after a tap, on the road, and not before', () => {
    const { asked, player, music, first } = listen();
    music.follow(at({ state: 'waiting' }), 'fox');
    expect(asked).toEqual([]);
    player.wake();
    music.follow(at({ state: 'waiting' }), 'fox');
    music.follow(at({ state: 'waiting' }), 'fox');
    expect(asked).toEqual(['play']);
    expect(first()).toBe(SCENES.road);
  });

  it('goes down under a voice and back up to where it was set, though it is set meanwhile', () => {
    const { asked, music } = listen('{"isOn":true,"volume":0.8}');
    music.duck(true);
    music.duck(true);
    music.set({ volume: 0.4 });
    music.duck(false);
    expect(asked.map((one) => Number(one.replace('volume ', '')))).toEqual([0.8 * UNDER_A_VOICE, 0.4 * UNDER_A_VOICE, 0.4]);
    expect(UNDER_A_VOICE).toBeLessThan(0.5);
  });

  it('marks a beat done and a thing taken, once each, and leaves the end to the finale', () => {
    const { asked, player, music } = listen();
    player.wake();
    music.follow(at({}), 'fox');
    for (const clock of [{ beat: 1, took: [50] }, { beat: 1, took: [50] }, { beat: 2, took: [50, 50] }, { state: 'done' as const, beat: 3, took: [50, 50, 50] }]) music.follow(at(clock), 'fox');
    expect(asked).toEqual(['play', 'beat done', 'taken']);
  });

  it('leaves it to the cut to say that a beat is done, when one follows, but tells of a thing taken all the same', () => {
    const [walk, thing, crown] = PLAN.beats;
    const mouse = { ...walk, who: 'mouse' as const };
    expect(cueAfter({ beats: [walk, walk] }, 1)).toBe('beat done');
    expect(cueAfter({ beats: [walk, mouse] }, 1)).toBeUndefined();
    expect(cueAfter({ beats: [thing, mouse] }, 1)).toBe('taken');
    expect(cueAfter({ beats: [walk, mouse, crown] }, 2)).toBeUndefined();
    const { asked, player, music } = listen();
    player.wake();
    const plan = { ...PLAN, beats: [walk, mouse, crown] };
    for (const clock of [{}, { beat: 1, took: [50] }]) music.follow({ ...at(clock), plan }, 'fox');
    expect(asked).toEqual(['play']);
  });

  it('hands the tune over when another of the crew is played, without stopping', () => {
    const { asked, player, music } = listen();
    player.wake();
    for (const who of ['fox', 'mouse', 'mouse', 'nobody']) music.follow(at({}), who);
    expect(asked).toEqual(['play', 'turn', 'turn']);
  });

  it('is quiet once the finale is over, and plays again when the heist is started again', () => {
    const { asked, player, music } = listen();
    player.wake();
    const done = at({ state: 'done', beat: 3, took: [50, 50, 50] });
    music.follow(done, 'fox');
    player.stop();
    music.follow(done, 'fox');
    music.follow(done, 'fox');
    expect(asked).toEqual(['play', 'stop']);
    music.follow(at({ state: 'waiting' }), 'fox');
    expect(asked).toEqual(['play', 'stop', 'play']);
  });

  it('stops when it is turned off, or the heist is, and keeps the choice on the device', () => {
    const { asked, player, music } = listen();
    player.wake();
    music.follow(at({}), 'fox');
    music.set({ isOn: false });
    music.follow(at({}), 'fox');
    expect(asked).toEqual(['play', 'volume 0.7', 'stop']);
    music.set({ isOn: true });
    music.follow(at({}), 'fox');
    music.follow({ ...at({}), isOn: false }, 'fox');
    expect(asked.slice(3)).toEqual(['volume 0.7', 'play', 'stop']);
    // Nothing is asked of a player that was turned off before.
    const off = listen('{"isOn":false}');
    off.player.wake();
    off.music.follow(at({}), 'fox');
    expect(off.asked).toEqual([]);
  });

  it('plays in the corner of the tavern from the first tap, and stops dead with the candle', () => {
    const { asked, player, music, first } = listen();
    music.opening.tavern();
    expect(asked).toEqual(['fire', 'corner', 'prepare']);
    player.wake();
    expect(asked.slice(3)).toEqual(['corner', 'play']);
    // The castle is behind the table already, with no heist yet, or with one that waits to begin: the band goes on.
    music.follow({ ...at({}), isOn: false }, 'fox');
    music.follow(at({ state: 'waiting' }), 'fox');
    expect(asked.slice(3)).toEqual(['corner', 'play']);
    expect(first()).toBe(0);
    asked.length = 0;
    music.opening.candleOut();
    expect(asked).toEqual(['stop', 'puff']);
  });

  it('comes out of its corner for the flight, and hands over to the heist without a gap', () => {
    const { asked, player, music, first, pass } = listen();
    player.wake();
    music.opening.tavern({ flight: 9 });
    music.opening.candleOut();
    asked.length = 0;
    music.opening.flight(9);
    expect(asked).toEqual(['fire out', 'corner', 'play', 'here in 1.6 s']);
    expect(first()).toBe(4);
    pass(9);
    music.opening.landed();
    // The heist is not ready for a moment, and then it is.
    music.follow({ ...at({ state: 'waiting' }), plan: undefined }, 'fox');
    music.follow(at({ state: 'waiting' }), 'fox');
    music.follow(at({ state: 'waiting' }), 'fox');
    expect(asked.slice(4)).toEqual(['fire out', 'here in 0.1 s', 'turn']);
  });

  it('goes straight to the hit when the flight is cut short', () => {
    const { asked, player, music, first, pass } = listen();
    player.wake();
    music.opening.tavern();
    music.opening.flight();
    pass(3);
    asked.length = 0;
    music.opening.landed();
    expect(asked).toEqual(['fire out', 'here', 'play']);
    expect(first()).toBe(5);
  });

  it('leaves the tavern quietly, and has only the fire and the voices in it when turned off', () => {
    const { asked, player, music } = listen();
    player.wake();
    music.opening.tavern();
    asked.length = 0;
    music.opening.end();
    expect(asked).toEqual(['fire out', 'stop', 'here']);
    expect(music.opening.isOn).toBe(false);
    const off = listen('{"isOn":false}');
    off.player.wake();
    off.music.opening.tavern();
    off.music.opening.candleOut();
    off.music.opening.flight();
    off.music.opening.landed();
    expect(off.asked.filter((one) => ['play', 'prepare', 'fire', 'puff'].includes(one))).toEqual(['fire', 'puff']);
    // Turned on in the tavern, it begins.
    off.music.opening.tavern();
    off.asked.length = 0;
    off.music.set({ isOn: true });
    expect(off.asked).toContain('play');
  });

  it('gives settings that work, whatever is kept', () => {
    for (const kept of [undefined, 'nonsense', 'null', '7', '{"volume":9}', '{"volume":"loud"}']) expect(readSound(store(kept), 'own')).toEqual({ isOn: true, volume: 0.7 });
    const own = store();
    saveSound(own, 'own', { isOn: false, volume: 0 });
    expect(readSound(own, 'own')).toEqual({ isOn: false, volume: 0 });
    expect(readSound({ getItem: () => { throw new Error('refused'); }, setItem: () => {} }, 'own')).toEqual({ isOn: true, volume: 0.7 });
  });

  it('is woken by a lift, a click or a key, only while it is wanted', () => {
    const page = new EventTarget();
    let [wakes, isWanted] = [0, false];
    wakeOnTouch({ wake: () => { wakes++; } }, () => isWanted, page);
    page.dispatchEvent(new Event('click'));
    expect(wakes).toBe(0);
    isWanted = true;
    for (const kind of ['pointerup', 'touchend', 'click', 'keydown', 'pointerdown', 'touchstart']) page.dispatchEvent(new Event(kind));
    expect(wakes).toBe(4);
  });
});

describe('the countdown’s last seconds', () => {
  it('are knocked one by one, the last three harder, and never as time is added', () => {
    const heard: (string | undefined)[] = [];
    let before = 12;
    for (let tenth = 119; tenth >= 0; tenth--) {
      const knock = knockAt(before, tenth / 10);
      if (knock) heard.push(knock);
      before = tenth / 10;
    }
    expect(heard).toEqual([...Array(6).fill('last seconds'), ...Array(3).fill('last three')]);
    expect(knockAt(4, 8.5)).toBeUndefined();
    expect(knockAt(Infinity, 5)).toBe('last seconds');
  });
});

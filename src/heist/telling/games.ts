// What is told of a minigame before it is played: what is in the way, and what they do about it. As what happens, and never
// as what the thumbs do. A kind with no line here is only walked up to, so a new one is given its own
// (test/telling.test.ts asks for each in the list). Plain data.
import type { CrewName } from '../ask';
import type { Beat } from '../plan';
import type { NamedRoom } from '../places';
import type { Token } from './telling';
import { capital, inPlace, She, she, soThat, verb } from './words';

type Game = NonNullable<Beat['game']>;
export interface AtGame {
  readonly game: Game;
  readonly beat: Beat;
  readonly who: CrewName;
  /** Its room, and whether it is the one that they are on their way to. */
  readonly place: NamedRoom | undefined;
  readonly isThere: boolean;
  /** Whether what one of them was to make so for it is so: his dinner sent up, his fountain stopped, the draught in his cup. */
  isUsed(kind: 'dinner' | 'water' | 'draught'): boolean;
  /** Whom something is made so for in this beat, if anybody. */
  forWhom(kind: 'door' | 'water' | 'draught' | 'dark'): CrewName | undefined;
  /** How a thing comes off a sleeper's hook. */
  readonly softly: string;
  /** One of several ways of saying it. */
  either(all: readonly string[]): string;
}
/** A sentence of it, with what is put on the plan at the game's place. */
export interface AtIt { readonly words: string; /** The same in fewer words, where there is much to tell; none at all, if it may be left out. */ readonly short?: string; /** It is shortened with the one before it, or not at all. */ readonly isPaired?: true; readonly token?: Token; readonly state?: 'there' | 'set up' | 'used' }

/** What is in the way, and then what is done about it. */
const two = (token: Token, isThereWords: string, does: string, inOne?: string): AtIt[] => [{ words: `${isThereWords}.`, token, ...(inOne && { short: `${inOne}.` }) }, { words: `${does}.`, ...(inOne && { short: '', isPaired: true as const }) }];

const TOLD: Partial<Record<Game['name'], (at: AtGame, where: string) => readonly AtIt[]>> = {
  evade({ game: { watch }, who, isUsed, either }, where) {
    const by = she(who, 'slips by behind him');
    if (isUsed('dinner')) return [{ words: `The guard ${where} is at his dinner, and ${by}.`, token: 'dinner', state: 'used' }];
    if (isUsed('water')) return [{ words: `The guard ${where} is looking at his dry fountain, and ${by}.`, token: 'water', state: 'used' }];
    const isTwo = (watch?.guards.length ?? 1) > 1;
    if (isUsed('draught')) return [{ words: isTwo ? `One of the guards ${where} drinks our draught, and down he goes.` : `The guard ${where} drinks our draught, and down he goes.`, token: 'draught', state: 'used' }, ...(isTwo ? [{ words: `${She(who, 'slips by the other')}.` }] : [])];
    if (isTwo) return two('guard', `There are two guards ${where}`, She(who, 'slips by them unseen'));
    return two('guard', watch?.dinner ? `There’s a guard ${where}, waiting for his dinner` : `There’s a guard ${where}`, either([capital(by), She(who, 'waits till he turns')]), watch?.dinner ? undefined : `${She(who, 'slips by a guard')} ${where}`);
  },
  // The crossbow is Fox's, whoever's scene it is: he comes with it (src/minigames/shot/brought.ts).
  shot({ game: { task = '' }, who, forWhom }, where) {
    const lamps = /lanterns/.test(task) ? 'shoots out the lanterns' : /lantern/.test(task) ? 'shoots out the lantern' : undefined;
    const all = [lamps, /sack/.test(task) ? 'shoots down a sack' : undefined, /bell/.test(task) ? `${lamps ? 'rings' : 'shoots at'} the bell` : undefined].flatMap((does) => (does ? [verb('fox', does)] : []));
    const dark = forWhom('dark');
    const does = all.length ? all : [verb('fox', 'has a shot to make')];
    if (who !== 'fox') return [{ words: `${capital(where)}, I turn up with my crossbow, and ${does.join(', and ')}${dark ? `, ${soThat('fox', dark, 'cross in the dark')}` : ''}.`, short: `I turn up with my crossbow, and ${dark ? does.join(', and ') : does[0]}${dark ? `, ${soThat('fox', dark, 'cross in the dark')}` : ''}.`, token: dark ? 'dark' : 'lamp', ...(dark && { state: 'set up' as const }) }];
    return [{ ...(!dark && { short: '' }), words: `${capital(where)}, I ${does.join(', and ')}${dark ? `, ${soThat(who, dark, 'cross in the dark')}` : ''}.`, token: dark ? 'dark' : 'lamp', ...(dark && { state: 'set up' as const }) }];
  },
  paw({ game: { laid }, who, softly }, where) {
    const takes = (laid as { takes?: string } | undefined)?.takes;
    if (takes === 'crown') return [{ words: 'My cousin’s asleep in there, with the crown on his hook.', token: 'asleep' }, { words: `Off it comes, ${softly}.` }];
    if (takes === 'bell') return [{ words: 'There’s a bat asleep over the jewelled bell.', token: 'asleep' }, { words: `${She(who, 'lifts it off its hook')}, and it never rings.` }];
    return [{ words: `There’s a guard asleep ${where}, with his keys on a hook.`, short: `There’s a guard asleep ${where}.`, token: 'asleep' }, { words: `Off they come, ${softly}.`, short: `Off come his keys, ${softly}.`, isPaired: true, token: 'key' }];
  },
  bank: ({ who }, where) => two('lamp', `There are sacks on ropes, round a corner ${where}`, She(who, 'cuts them down')),
  sweep: ({ who }, where) => two('lamp', `There are lanterns swinging ${where}`, She(who, 'goes from dark to dark')),
  balance({ game: { laid }, who }, where) {
    const { kind, isBuilt } = (laid as { stretches: readonly { kind: string; isBuilt?: boolean }[] }).stretches[0];
    if (kind === 'rope') return [{ words: `${She(who, 'crosses by our rope')}, high up.`, token: 'rope', state: 'used' }];
    if (kind === 'beam') return [{ words: `${capital(where)}, ${she(who, 'crosses by a beam')}, high up.` }];
    return isBuilt ? two('door', 'There’s a barred door on the way', `${She(who, 'goes round it')}, by the ledge outside`, `${She(who, 'goes round a barred door')}, by the ledge outside`) : [{ words: `${She(who, 'goes along the ledge outside')}, from window to window.` }];
  },
  trap: ({ who }, where) => two('lever', `Half the floor ${where} is a trap`, She(who, 'finds the stones that are safe')),
  box: ({ who }, where) => [{ words: `${She(who, 'opens a puzzle box')} ${where}.`, token: 'box' }],
  cogs({ game: { laid }, beat, who }, where) {
    if (beat.kind === 'mend') return [];
    const { gate, part } = (laid ?? {}) as { gate?: unknown; part?: unknown };
    if (gate) return two('grille', `There’s a grille ${where}, worked by clockwork`, She(who, 'gets it going'));
    return part ? [{ words: `${She(who, 'starts the great clock')}.`, token: 'lever', state: 'set up' }, { words: 'When it strikes, nobody hears a thing.', short: '' }] : [{ words: `${She(who, 'gets an old clock going')}.`, token: 'lever' }];
  },
  pipes: ({ who, forWhom }) => { const other = forWhom('water'); return [{ words: `${She(who, 'turns off the fountain')}${other ? `, ${soThat(who, other, 'slip past the guard')}` : ''}.`, token: 'water', ...(other && { state: 'set up' as const }) }]; },
  brew: ({ who, forWhom }, where) => { const other = forWhom('draught'); return [{ words: `${capital(where)}, ${she(who, 'brews a sleeping draught')}${other ? `, ${soThat(who, other, 'slip past a guard')}` : ''}.`, token: 'draught', state: 'set up' }]; },
  walls: ({ who }) => [{ words: `${She(who, 'goes in at a mousehole')}, and through the walls.` }],
  swing: ({ who }, where) => [{ short: `${She(who, 'swings across')}, and never touches the floor.`, words: `${capital(where)}, ${she(who, 'swings across')}, and never touches the floor.` }],
  echo: ({ who }, where) => two('dark', `It’s pitch dark ${where}`, She(who, 'finds the way by ear'), `${She(who, 'flies it in the dark')}, by ear`),
  swoop: ({ who }, where) => [{ words: `${capital(where)}, ${she(who, 'puts out every candle')}, in one swoop.`, token: 'dark', state: 'set up' }],
  push: ({ who, forWhom }, where) => { const other = forWhom('door'); return two('wall', `There are sacks ${where}`, `${She(who, 'shifts them')}${other ? `, ${soThat(who, other, 'come through')}` : ''}`); },
  ram: ({ game: { laid }, who, forWhom }) => {
    const other = forWhom('door');
    const isDoor = (laid as { shut?: string } | undefined)?.shut === 'door';
    const why = other ? `, ${soThat(who, other, 'come through')}` : '';
    return two('wall', isDoor ? 'There’s a jammed door in the way' : 'There’s a wall in the way', `${She(who, 'breaks through it')}${why}`, `${She(who, isDoor ? 'breaks through a jammed door' : 'breaks through a wall')}${why}`);
  },
  barge: ({ who }, where) => two('wall', `There’s a barricade ${where}`, She(who, 'goes straight through it')),
  topple: ({ who }, where) => two('wall', `There’s a barricade ${where}`, She(who, 'brings the furniture down on it')),
  tug: ({ who }, where) => two('grille', `There’s a grille down ${where}, and a guard on its chain`, She(who, 'pulls harder')),
  hoist: ({ who }) => [{ words: `${She(who, 'stops the mill')}. The guard goes to see why, and up he goes on the hoist.`, token: 'mill', state: 'set up' }],
  sluice: ({ who }) => [{ words: `${She(who, 'stops the mill')}, and the river runs off from before the vault.`, token: 'mill', state: 'set up' }],
  stopped: ({ who }) => [{ words: `${She(who, 'stops the great wheel')}. The guard goes to see why, and ${she(who, 'lets the bridge down')}, for our way out.`, token: 'bridge', state: 'set up' }],
  wheel: ({ who }) => [{ words: `${She(who, 'turns the great wheel')}, and lets the bridge down, for our way out.`, token: 'bridge', state: 'set up' }],
  longshot: ({ who }, where) => (who === 'fox' ? [{ words: 'From the roof, I shoot a rope across the river, for our way home.', token: 'rope', state: 'set up' }] : [{ words: `${capital(where)}, ${she(who, 'puts the great crossbow together')}.`, token: 'box' }]),
};

/** What is told of it, in its room or on the way; nothing, of one that is told of already as what they come for. */
export const atGame = (at: AtGame): readonly AtIt[] => TOLD[at.game.name]?.(at, inPlace(at.place, at.isThere)) ?? [];
/** Those that have their own words, or are told of as the scene itself is. */
export const isTold = (name: string): boolean => name in TOLD || name === 'fit' || name === 'haul';

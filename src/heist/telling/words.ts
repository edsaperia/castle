// The words of the telling (telling.ts): short phrases that recur, so that Fox has not a recording for each scene there can
// be. What is still to come is told with *will* as somebody sets off, and goes on in the present, as one tells a plan
// (Ed, 2026-12-29: "Then our mouse opens a window, so that the bat can come in"). Whoever is in one is marked. Plain data.
import type { CrewName } from '../ask';
import { thingName } from '../beats/pickUp';
import { doneTo, doer, marked, plain, WHOSE, willDo } from '../crewNames';
import { floorName, type NamedRoom } from '../places';
import type { ThingKind } from '../../play/carry';

export const capital = (words: string): string => words[0].toUpperCase() + words.slice(1);
const oneOf = (name: string) => (/^[aeiou]/.test(name) ? 'an' : 'a');

/** After who it is has been said. */
export const SHE: Readonly<Record<CrewName, string>> = { fox: 'I', mouse: 'she', bat: 'he', dachshund: 'she' };
export const HER: Readonly<Record<CrewName, string>> = { fox: 'me', mouse: 'her', bat: 'him', dachshund: 'her' };
/** What they do, without who: "picks the lock", of Fox "pick the lock". */
export const verb = (who: CrewName, does: string): string => (who === 'fox' ? plain(does) : does);
/** "she picks the lock", "I pick the lock"; and at a sentence's beginning. */
export const she = (who: CrewName, does: string): string => `${SHE[who]} ${verb(who, does)}`;
export const She = (who: CrewName, does: string): string => capital(she(who, does));
/** "so that our dog can come through"; or "so that she can", where it is for themselves. */
export const soThat = (who: CrewName, forWho: CrewName, can: string): string => `so that ${forWho === who ? SHE[who] : doer(forWho)} can ${can}`;
/** "that I’ve opened", "that our mouse has opened". */
export const hasDone = (who: CrewName, done: string): string => (who === 'fox' ? `I’ve ${done}` : `${marked(who)} has ${done}`);

/** Every joining word there is. */
export const JOINS = ['First,', 'Next,', 'Then', 'Meanwhile,', 'Last of all,', 'And to finish,', 'And then, at last,'] as const;
export type Joining = (typeof JOINS)[number];
/** Before the great prize: another in another heist. */
export const LAST_OF_ALL: readonly Joining[] = JOINS.slice(4);
export const isLastOfAll = (joins: Joining): boolean => LAST_OF_ALL.includes(joins);
/** Off a sleeper's hook. */
export const QUIETLY = ['without a clink', 'and he never stirs', 'ever so softly'] as const;
export const quietly = (nth: number): string => QUIETLY[nth % QUIETLY.length];
/** "Then {mouse} will go up", "Next, I’ll go up". */
export const setsOff = (joins: Joining, who: CrewName, does: string): string => `${joins} ${willDo(who, does)}`;

/** To get from one floor to another, by how many it is up, or down if less than none: two ways, for it is heard often. */
export function moves(up: number): readonly string[] {
  if (up >= 3) return ['goes all the way up', 'climbs right up'];
  if (up > 0) return ['goes up', 'nips up'];
  if (up <= -3) return ['goes all the way down', 'goes right down'];
  return up < 0 ? ['goes down', 'slips down'] : ['goes along', 'goes over'];
}
/** The same after something else: "In by the window, and down". */
export const andOn = (up: number): string => (up >= 3 ? 'and right up' : up > 0 ? 'and up' : up <= -3 ? 'and right down' : up < 0 ? 'and down' : 'and on');
/** And where the same one goes on, with nobody else between. */
export const onAgain = (up: number): string => (up > 0 ? 'on up' : up < 0 ? 'on down' : 'on');
/**
 * A room by its name, or by its floor if it has none. Of two alike on two floors no floor is said: that it is up or down is,
 * and the plan shows which.
 */
const theName = ({ short, isOnly, isOnlyShort }: Pick<NamedRoom, 'short' | 'isOnly' | 'isOnlyShort'>) => `${isOnly || isOnlyShort ? 'the' : oneOf(short)} ${short}`;
export const toPlace = (place: NamedRoom | undefined, floor: number): string => (place?.isNotable ? `to ${theName(place)}` : `to the ${floorName(floor)}`);
/** In a room on the way, or in the one just told of. */
export const inPlace = (place: NamedRoom | undefined, isThere: boolean): string => (isThere ? 'in there' : place?.isNotable ? `${/^(bridge|wall-walk)/.test(place.short) ? 'on' : 'in'} ${theName(place)}` : 'on the way');

/** What is told of a way: neither a stair nor a corridor, which look like others, whatever hangs in them. */
export const isOnTheWay = ({ short, isNotable }: Pick<NamedRoom, 'short' | 'isNotable'>): boolean => isNotable && !/stair|^corridor/.test(short);
/** "through the kitchen, and across a court": rooms on the way that one knows again. */
export const through = (place: Pick<NamedRoom, 'short' | 'isOnly' | 'isOnlyShort'>): string => (/^walk along/.test(place.short) ? 'along the wall' : `${/^court$/.test(place.short) ? 'across' : /^bridge/.test(place.short) ? 'over' : 'through'} ${theName(place)}`);
export const throughRooms = (rooms: readonly NamedRoom[]): string => rooms.map(through).join(', and ');

/** A thing to be taken, and what it lies on, where there is time for that. */
export const theThing = (who: CrewName, kind: ThingKind): readonly string[] => [`There’s the ${thingName(kind)}`, `${She(who, 'takes')} the ${thingName(kind)}`];
export const thePrize = (kind: ThingKind): string => `And there’s the ${thingName(kind)}.`;
/** Pieces of a set that lie by the way. */
export const thePieces = (kind: ThingKind, many: number): string => (many === 1 ? `There’s ${oneOf(thingName(kind))} ${thingName(kind)} on the way, too.` : `There are ${thingName(kind)}s on the way, too.`);

/** Somebody let out, by how: "The gaoler’s asleep. She picks the lock, and out comes our bat." */
export function springs(who: CrewName, friend: CrewName, by: 'keys' | 'lock' | 'snatch' | 'paw', softly: string, roomOf?: CrewName): readonly string[] {
  // Before a room of somebody's own there is no gaoler: one of the house is on a chair by the door.
  const [sits, asleep] = roomOf ? [`There’s a guard on a chair by ${WHOSE[roomOf]} door`, `The guard by ${WHOSE[roomOf]} door is asleep.`] : ['There’s a gaoler', 'The gaoler’s asleep.'];
  const out = friend === 'fox' ? 'and out I come' : `and out comes ${marked(friend)}`;
  if (by === 'paw') return [`${sits}, fast asleep, with the keys on his hook.`, `Off they come, ${softly}, ${out}.`];
  return [asleep, `${She(who, by === 'lock' ? 'picks the lock' : by === 'snatch' ? 'takes the keys on the wing' : 'takes the keys off the wall')}, ${out}.`];
}
export { doneTo };

/** What each may set off to do, besides getting from floor to floor (`moves`); what is said that they do on the way and there; and what is said whole. For whoever records them. */
export const SETS_OFF: readonly string[] = ['gets out', 'picks the lock', 'hauls the door open', 'goes over the roofs', 'comes in at the open window', 'glides in at a window', 'goes up to the star clock', 'takes a key', 'stays', 'goes along'];
export const DOES: Readonly<Record<CrewName | 'anybody', readonly string[]>> = {
  anybody: [
    'waits', 'opens the locked door', 'unbars a door on the way', 'takes the bar off a door', 'opens a window', 'brings', 'takes a key', 'goes up behind his back',
    'slips by behind him', 'waits till he turns', 'slips by them unseen', 'slips by the other', 'slips by a guard', 'takes the keys off the wall', 'pulls the lever by the spit',
    'lifts it off its hook',
  ],
  fox: ['shoots out the lanterns', 'shoots out the lantern', 'shoots down a sack', 'shoots at the bell', 'has a shot to make', 'rides up in the lift', 'cuts them down', 'goes from dark to dark', 'crosses by our rope', 'crosses by a beam', 'goes round it', 'goes round a barred door', 'goes along the ledge outside'],
  mouse: [
    'sets it going', 'picks the lock', 'finds the stones that are safe', 'opens a puzzle box', 'gets it going', 'starts the great clock', 'gets an old clock going', 'turns off the fountain',
    'brews a sleeping draught', 'goes in at a mousehole', 'puts the great crossbow together',
  ],
  bat: ['takes the keys on the wing', 'swings across', 'finds the way by ear', 'flies it in the dark', 'puts out every candle'],
  dachshund: [
    'rides up in the lift', 'shifts them', 'breaks through it', 'breaks through a wall', 'breaks through a jammed door', 'goes straight through it', 'brings the furniture down on it', 'pulls harder', 'stops the mill', 'stops the great wheel', 'turns the great wheel',
  ],
};
/** Said as they are, or up to where it is; without who. */
export const WHOLE: readonly string[] = [
  'in by the window,', ...[3, 1, 0, -1, -3].map((up) => `${andOn(up)},`), 'and in I go.', 'and out I come.', 'high up.', 'for later.', 'for a locked door.', 'with the key,', 'the key from there,', 'me the key from there.', 'me the key.', 'the key from the wall,', 'the key.', 'too.', 'picks the lock.', 'hauls the door open.',
  ...['go up', 'nip up', 'go down', 'slip down', 'go along', 'go over', 'go all the way up', 'climb right up', 'go all the way down', 'go right down'].map((move) => `and ${move},`),
  ...['come through', 'come in', 'cross in the dark', 'slip by behind him', 'slip past the guard', 'slip past a guard', 'ride up in the lift'].map((can) => `can ${can}.`),
  'the gaoler’s asleep.', 'there’s a gaoler,', 'there’s a guard on a chair by her door,', 'the guard by her door is asleep.', 'fast asleep,', 'with the keys on his hook.', 'off they come,', ...QUIETLY.flatMap((how) => [`${how},`, `${how}.`]), 'and goes up with the guard’s dinner,', 'and up goes the guard’s dinner,',
  'there’s a guard,', 'there’s a guard asleep,', 'there are two guards,', 'the guard,', 'one of the guards,', 'waiting for his dinner.', 'is at his dinner,', 'is looking at his dry fountain,', 'drinks our draught,', 'and down he goes.', 'softly,', 'past him.',
  'there’s a guard on the stairs,', 'past the guard on the stairs.', 'on the stairs.', 'and she goes up behind his back.', 'and he goes up behind his back.', 'and I go up behind his back.', 'and she slips by behind him.', 'and he slips by behind him.', 'and I slip by behind him.',
  'the lamps are out,', 'it’s pitch dark,', 'by ear.', 'and ring the bell,', 'and ring the bell.', 'and shoot down a sack,', 'and shoot down a sack.', 'I turn up with my crossbow,', ...['shoot out the lanterns', 'shoot out the lantern', 'shoot at the bell', 'have a shot to make'].flatMap((does) => [`and ${does},`, `and ${does}.`]),
  'a key in there.', ...[1, 0, -1].flatMap((up) => [`and ${onAgain(up)} with it,`]), 'and back up with it,', 'and back down with it,', 'and back with it,', 'to me,',
  'with his keys on a hook.', 'off come his keys,', 'my cousin’s asleep in there,', 'with the crown on his hook.', 'off it comes,', 'there’s a bat asleep over the jewelled bell.', 'and it never rings.',
  'there are sacks on ropes,', 'round a corner,', 'there are lanterns swinging,', 'there’s a barred door on the way.', 'by the ledge outside.', 'from window to window.', 'half the floor,', 'is a trap.', 'there’s a grille,', 'worked by clockwork.', 'when it strikes,', 'nobody hears a thing.', 'and when it strikes,', 'it opens the vault.',
  'and through the walls.', 'and never touches the floor.', 'in one swoop.', 'there are sacks,', 'there’s a jammed door in the way.', 'there’s a wall in the way.', 'there’s a barricade,', 'there’s a grille down,', 'and a guard on its chain.',
  'the guard goes to see why,', 'and up he goes on the hoist.', 'and the river runs off from before the vault.', 'and she lets the bridge down,', 'and lets the bridge down,', 'for our way out.', 'from the roof,', 'I shoot a rope across the river,', 'for our way home.',
  'the clock strikes,', 'and the vault opens.', 'the river has run off by then,', 'and the vault’s open.', 'there’s a key,', 'and there she waits,', 'and there he waits,', 'and there I wait,',
];

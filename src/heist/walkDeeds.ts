// What whoever is played can do on a walk of the heist, each with its own button at its own thing (docs/DEEDS.md): what they
// are called, and with which gesture. None of them can be failed, and none is done before its button is pressed.
import { PAWS_KEY, type Deed, type Place } from '../deeds/deed';
import { metres } from '../scale';
import { knobOf } from '../machines/levers';
import type { Part } from '../machines/machine';
import type { LinkDoor, LinkWindow } from './plan';
import type { GlideDown } from './glides';
import { handleOf, type LatchedInPlay } from './latched';

/** A bar is so high on its door, and a cell's lock on its own: where the paws are. */
const [BAR_HIGH, LOCK_HIGH] = [metres(1), metres(0.9)];
/** What is taken has its button a little over its foot. */
const OVER_FOOT = metres(0.12);

const byPaw = { key: PAWS_KEY } as const;
/** A thing taken, or a ring of keys, which are to be seen: it stands beside them. */
export const takeDeed = (id: string, { x, y, z }: Place, far: number): Deed => ({ id: `take ${id}`, at: { x, y: y + OVER_FOOT, z }, isBeside: true, word: 'Take', gesture: { kind: 'press' }, far, ...byPaw });
/** A door with a key to it, the links' or a cell's. */
export const unlockDeed = (id: string, { x, y, z }: Place, far: number): Deed => ({ id: `unlock ${id}`, at: { x, y: y + LOCK_HIGH, z }, word: 'Unlock', gesture: { kind: 'press' }, far, ...byPaw });
/** A door's bar, held up: how far it is up already is the rim. The same on the walk up to it and in its scene, so that a thumb keeps it. */
export const liftDeed = ({ at: [x, y, z] }: Pick<LinkDoor, 'at'>, lifted: number, far?: number): Deed => ({ id: `lift ${x} ${y} ${z}`, at: { x, y: z + BAR_HIGH, z: -y }, word: 'Lift', gesture: { kind: 'hold' }, ring: { share: lifted, is: 'fills' }, ...(far !== undefined && { far }), ...byPaw });
/** A machine's lever, dragged over the way it goes. */
export const pullDeed = (id: string, lever: Part, far: number): Deed => ({ id: `pull ${id}`, at: knobOf(lever, 0), word: 'Pull', gesture: { kind: 'drag', to: knobOf(lever, 1) }, far, ...byPaw });
/** A window's shutters, from their middle to the side: they are pushed back along the wall. */
export function openDeed({ at, out: [ox, oz], width, foot, top }: Pick<LinkWindow, 'at' | 'out' | 'width' | 'foot' | 'top'>, far: number): Deed {
  const y = (foot + top) / 2;
  // To the right of one who looks out of it.
  return { id: `open ${at.x} ${at.y} ${at.z}`, at: { x: at.x, y, z: at.z }, word: 'Open', gesture: { kind: 'drag', to: { x: at.x - oz * (width / 2), y, z: at.z + ox * (width / 2) } }, far, ...byPaw };
}
/**
 * A door that is only shut, by its handle: drawn along the way that it swings, or tapped for a shove. `from` is how far open it
 * was as they took hold of it. Where somebody would hear, its rim is how much quiet is left in it. `aside` is which way it swings
 * for them as they see it, where its handle is out of their sight: then it is under their thumb.
 */
export const openLatchedDeed = (one: LatchedInPlay, from: number, isListened: boolean, far: number, aside?: 'left' | 'right'): Deed => ({ id: `open door ${one.door.at.join(' ')}`, at: aside ? 'right thumb' : handleOf(one, 0), word: 'Open', gesture: { kind: 'drag', to: aside ?? handleOf(one, 1), from }, ...(isListened && { ring: { share: 1 - one.strain, is: 'runs out' } }), far, ...byPaw });
/** Bat over the edge: out over it, where he goes. */
export const glideDeed = ({ id, at, out: [ox, oz], clear }: Pick<GlideDown, 'id' | 'at' | 'out' | 'clear'>, far: number): Deed => ({ id, at: { x: at.x + ox * clear, y: at.y + metres(1.1), z: at.z + oz * clear }, word: 'Glide', gesture: { kind: 'press' }, far, key: 'Space' });

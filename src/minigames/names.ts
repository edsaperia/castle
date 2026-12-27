// The minigames by name, for a page that only lists them and needs none of their code.
import { ROUNDS, type Round } from './frame';

export const NAMED = [
  { name: 'climb', label: 'The climb', words: 'Up the castle’s outside wall, by paw and hook, and over the top.' },
  { name: 'shot', label: 'The shot', words: 'Lanterns, ropes and bells across a hall or a court, by crossbow.' },
  { name: 'glide', label: 'The glide', words: 'The bat, down out of the sky, through rings of fireflies, and in at a high window.' },
  { name: 'fit', label: 'The lock', words: 'Mouse, with a lock and a handful of pieces to fit into it.' },
  { name: 'push', label: 'The push', words: 'Dog shifts crates over a store room’s floor, pushing and pulling, until every plate is held down.' },
  { name: 'evade', label: 'Past the guards', words: 'Through a room with guards on their rounds, from shadow to shadow, unseen.' },
  { name: 'drop', label: 'The drop', words: 'Bat, round and round a hall, with a ham for a guard’s head and the keys for a friend’s paws.' },
  { name: 'snatch', label: 'The snatch', words: 'Bat, round and round under a dungeon’s vault: the keys off their hook in passing, and then the lock.' },
] as const;

/** What a page's address asks for: `?minigame=climb&round=2&turn=1`. `turn` gives another wall and other holds in the same castle. */
export interface AskedFor { name: string; round: Round; turn: number }

export function askedFor(search: string): AskedFor | undefined {
  const address = new URLSearchParams(search);
  const name = address.get('minigame');
  if (!name) return undefined;
  const round = ROUNDS.find((one) => one === Number(address.get('round'))) ?? 1;
  const turn = Math.max(0, Math.floor(Number(address.get('turn')) || 0));
  return { name, round, turn };
}

/** Whether a dungeon is asked for, which a castle built round a heist has: for the snatch, or for the lock on a cell's door (`?minigame=fit&cell`). */
export function asksForCell(search: string): boolean {
  const name = askedFor(search)?.name;
  return name === 'snatch' || name === 'fit' && new URLSearchParams(search).has('cell');
}

// The minigames by name, for a page that only lists them and needs none of their code.
import { ROUNDS, type Round } from './frame';

export const NAMED = [
  { name: 'climb', label: 'The climb', words: 'Up the castle’s outside wall, by paw and hook, and over the top.' },
  { name: 'shot', label: 'The shot', words: 'Lanterns, ropes and bells across a hall or a court, by crossbow.' },
  { name: 'glide', label: 'The glide', words: 'The bat, down out of the sky, through rings of fireflies, and in at a high window.' },
  { name: 'fit', label: 'The lock', words: 'Mouse, with a lock and a handful of pieces to fit into it.' },
  { name: 'push', label: 'The push', words: 'Dog shifts crates over a store room’s floor, pushing and pulling, until every plate is held down.' },
  { name: 'barge', label: 'The barge', words: 'Dog winds up, lets go, and slides over a polished floor through whatever is in the way, until the barricade is down.' },
  { name: 'topple', label: 'The topple', words: 'Dog turns armour, bookcases and columns to fall one on another, and then rams the first of them.' },
  { name: 'tug', label: 'The tug', words: 'Dog and a guard on the chain of a portcullis: dig in while he pulls, heave while he rests, and know when to let go.' },
  { name: 'ram', label: 'The ram', words: 'A doorway walled up, or a door that sticks: Dog knocks, winds up just so far, and makes a way for everybody.' },
  { name: 'sluice', label: 'The sluice', words: 'Dog and a river on the two ends of a chain: haul the mill’s sluice off its catch, and let it drop.' },
  { name: 'tray', label: 'The tray', words: 'Dog, a shield, the loot, and every stair between her and the way out.' },
  { name: 'evade', label: 'Past the guards', words: 'Through a room with guards on their rounds, from shadow to shadow, unseen.' },
  { name: 'bonk', label: 'The bonk', words: 'A guard leads a friend off. Up behind him, out of his light, and knock him out by hand.' },
  { name: 'drop', label: 'The drop', words: 'Bat, round and round a hall, with a ham for a guard’s head and the keys for a friend’s paws.' },
  { name: 'snatch', label: 'The snatch', words: 'Bat, round and round under a dungeon’s vault: the keys off their hook in passing, and then the lock.' },
  { name: 'trap', label: 'The trap floor', words: 'Mouse, over a floor where some of the stones are false, with an ear to each.' },
  { name: 'swoop', label: 'One swoop', words: 'Bat, a hall of candles, and one line through them all: draw it, let go, and he flies it.' },
  { name: 'roofs', label: 'Over the roofs', words: 'Bat’s kit, to try: run, leap, climb, swing on a hook and glide, anywhere on the castle.' },
  { name: 'over', label: 'Over and across', words: 'Bat, over the roofs to an open window, and a rope pulled tight from it to another. It isn’t for Bat.' },
  { name: 'swing', label: 'The swing', words: 'Bat, from chandelier to beam to bell rope, down halls and through arches: hold, let go, spin.' },
  { name: 'echo', label: 'The echo', words: 'Bat, in the dark: one cry shows what hangs and what stands ahead, and then he flies it from memory.' },
  { name: 'bank', label: 'The bank shot', words: 'Fox, a crossbow and a wall of shields: cut the ropes that hang round the corner.' },
  { name: 'paw', label: 'The steady paw', words: 'Fox, a sleeping guard, and his keys on a crooked hook: along it and off, and not a clink.' },
  { name: 'box', label: 'The puzzle box', words: 'Mouse, with a box of sliding bolts, and the gold one to get out.' },
  { name: 'cogs', label: 'The clockwork', words: 'Mouse, a clock with its cogs out, and a wheel that has to turn the right way.' },
  { name: 'pipes', label: 'The pipes', words: 'Mouse, a wall of copper pipes and a fountain: turn them until the water runs to the goose instead.' },
  { name: 'brew', label: 'The recipe', words: 'Mouse, a shelf of bottles and a pot: which go in, in what order? The smoke says how near.' },
  { name: 'sweep', label: 'The sweep', words: 'Fox, a long floor and swinging lanterns: from dark to dark, and the nearer the light the better.' },
  { name: 'wheel', label: 'The great wheel', words: 'Dog walks in the wheel by the gate, and the drawbridge comes down as she goes.' },
  { name: 'balance', label: 'The beam and the ledge', words: 'Fox’s own way: along a ledge between two windows, and over a hall by a beam, between the gusts.' },
  { name: 'walls', label: 'Inside the walls', words: 'Mouse, in at a mousehole and out at another, along inside the castle’s own walls: remember the turns.' },
  { name: 'longshot', label: 'The long shot', words: 'Fox on a roof with skis, a lute, a bottle, a washing line and an umbrella: one bolt, a long way.' },
] as const;

/** What a page's address asks for: `?minigame=climb&round=2&turn=1`. `turn` gives another wall and other holds in the same castle. */
export interface AskedFor { name: string; round: Round; turn: number }

export function askedFor(search: string): AskedFor | undefined {
  const address = new URLSearchParams(search);
  // `?bat` is his kit, to try on the roofs.
  const name = address.get('minigame') ?? (address.has('bat') ? 'roofs' : null);
  if (!name) return undefined;
  const round = ROUNDS.find((one) => one === Number(address.get('round'))) ?? 1;
  const turn = Math.max(0, Math.floor(Number(address.get('turn')) || 0));
  return { name, round, turn };
}

/** Whether a dungeon is asked for, which a castle built round a heist has: for the snatch, or for the lock on a cell's door (`?minigame=fit&cell`). */
export function asksForCell(search: string): boolean {
  const name = askedFor(search)?.name;
  return name === 'snatch' || name === 'over' || name === 'fit' && new URLSearchParams(search).has('cell');
}

/** Whether the crown on its hook is asked for: the steady paw, in a castle whose vault is the family's (#407), which only one built round a heist has (`?castle=foxhall&minigame=paw`). */
export const asksForCrown = (search: string, { strongroom }: { readonly strongroom?: string }): boolean => strongroom === 'family' && askedFor(search)?.name === 'paw';

/** Whether the lock's rules are asked for on the long shot's pieces instead (`?minigame=fit&crossbow`, #276): Mouse puts the great crossbow together. */
export const asksForCrossbow = (search: string): boolean => askedFor(search)?.name === 'fit' && new URLSearchParams(search).has('crossbow');

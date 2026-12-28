// The minigames by name, for a page that only lists them and needs none of their code.
import { ROUNDS, type Round } from './frame';

export const NAMED = [
  { name: 'climb', label: 'The climb', words: 'Up the castle’s outside wall, by paw and hook, and over the top.' },
  { name: 'shot', label: 'The shot', words: 'Lanterns, ropes and bells across a hall or a court, by crossbow.' },
  { name: 'glide', label: 'The glide', words: 'The bat, down out of the sky, through rings of fireflies, and in at a high window.' },
  { name: 'fit', label: 'The lock', words: 'The mouse, with a lock and a handful of pieces to fit into it.' },
  { name: 'push', label: 'The push', words: 'The dog shifts crates over a store room’s floor, pushing and pulling, until every plate is held down.' },
  { name: 'barge', label: 'The barge', words: 'The dog winds up, lets go, and slides over a polished floor through whatever is in the way, until the barricade is down.' },
  { name: 'topple', label: 'The topple', words: 'The dog turns armour, bookcases and columns to fall one on another, and then rams the first of them.' },
  { name: 'tug', label: 'The tug', words: 'The dog and a guard on the chain of a portcullis: dig in while he pulls, heave while he rests, and know when to let go.' },
  { name: 'ram', label: 'The ram', words: 'A doorway walled up, or a door that sticks: the dog knocks, winds up just so far, and makes a way for everybody.' },
  { name: 'sluice', label: 'The sluice', words: 'The dog and a river on the two ends of a chain: haul the mill’s sluice off its catch, and let it drop.' },
  { name: 'hoist', label: 'The guard and the hoist', words: 'The dog stops the mill, and the guard who hangs on its rope to see why goes up with it.' },
  { name: 'haul', label: 'The vault', words: 'The dog and the great door of a vault, on the two ends of a chain: dig in as it swings to, heave as it hangs, and let go.' },
  { name: 'tray', label: 'The tray', words: 'The dog, a shield, the loot, and every stair between her and the way out.' },
  { name: 'evade', label: 'Past the guards', words: 'Through a room with guards on their rounds, from shadow to shadow, unseen.' },
  { name: 'bonk', label: 'The bonk', words: 'A guard leads a friend off. Up behind him, out of his light, and knock him out by hand.' },
  { name: 'drop', label: 'The drop', words: 'The bat, round and round a hall, with a ham for a guard’s head and the keys for a friend’s paws.' },
  { name: 'snatch', label: 'The snatch', words: 'The bat, round and round under a dungeon’s vault: the keys off their hook in passing, and then the lock.' },
  { name: 'trap', label: 'The trap floor', words: 'The mouse, over a floor where some of the stones are false, with an ear to each.' },
  { name: 'swoop', label: 'One swoop', words: 'The bat, a hall of candles, and one line through them all: draw it, let go, and he flies it.' },
  { name: 'roofs', label: 'Over the roofs', words: 'The bat’s kit, to try: run, leap, climb, swing on a hook and glide, anywhere on the castle.' },
  { name: 'over', label: 'Over and across', words: 'The bat, over the roofs to an open window, and a rope pulled tight from it to another. He won’t need it.' },
  { name: 'swing', label: 'The swing', words: 'The bat, from chandelier to beam to bell rope, down halls and through arches: hold, let go, spin.' },
  { name: 'echo', label: 'The echo', words: 'The bat, in the dark: one cry shows what hangs and what stands ahead, and then he flies it from memory.' },
  { name: 'bank', label: 'The bank shot', words: 'Old fox, a crossbow and a wall of shields: cut the ropes that hang round the corner.' },
  { name: 'paw', label: 'The steady paw', words: 'Old fox, a sleeping guard, and his keys on a crooked hook: along it and off, and not a clink.' },
  { name: 'box', label: 'The puzzle box', words: 'The mouse, with a box of sliding bolts, and the gold one to get out.' },
  { name: 'cogs', label: 'The clockwork', words: 'The mouse, a clock with its cogs out, and a wheel that has to turn the right way.' },
  { name: 'pipes', label: 'The pipes', words: 'The mouse, a wall of copper pipes and a fountain: turn them until the water runs to the goose instead.' },
  { name: 'brew', label: 'The recipe', words: 'The mouse, a shelf of bottles and a pot: which go in, in what order? The smoke says how near.' },
  { name: 'sweep', label: 'The sweep', words: 'Old fox, a long floor and swinging lanterns: from dark to dark, and the nearer the light the better.' },
  { name: 'wheel', label: 'The great wheel', words: 'The dog walks in the wheel by the gate, and the drawbridge comes down as she goes.' },
  { name: 'stopped', label: 'The wheel that stopped', words: 'A guard winds the bridge up, the dog has hold of his wheel, and he goes to see why.' },
  { name: 'balance', label: 'The beam and the ledge', words: 'Old fox’s own way: along a ledge between two windows, and over a hall by a beam, between the gusts.' },
  { name: 'walls', label: 'Inside the walls', words: 'The mouse, in at a mousehole and out at another, along inside the castle’s own walls: remember the turns.' },
  { name: 'longshot', label: 'The long shot', words: 'Old fox on a roof with skis, a lute, a bottle, a washing line and an umbrella: one bolt, a long way.' },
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

/** Whether the crown on its hook, or what opens the door before it, is asked for: the steady paw, the lock or the haul, in a castle whose vault is the family's (#407), which only one built round a heist has (`?castle=foxhall&minigame=paw`). */
export const asksForCrown = (search: string, { strongroom }: { readonly strongroom?: string }): boolean => strongroom === 'family' && VAULT_GAMES.includes(askedFor(search)?.name ?? '');
const VAULT_GAMES: readonly string[] = ['paw', 'fit', 'haul'];

/** Whether the lock's rules are asked for on the long shot's pieces instead (`?minigame=fit&crossbow`, #276): Mouse puts the great crossbow together. */
export const asksForCrossbow = (search: string): boolean => askedFor(search)?.name === 'fit' && new URLSearchParams(search).has('crossbow');

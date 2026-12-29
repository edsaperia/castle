// Whether what Fox tells of a plan's scenes (src/heist/telling/) is so: each thing that he can say held against the plan, by
// rules that know only his words, and each thing that is met in a scene looked for among them. A list of what is wrong.
import type { CrewName } from '../../src/heist/ask';
import { LOOT } from '../../src/heist/loot';
import { floorName, type NamedRoom } from '../../src/heist/places';
import type { Beat, Plan } from '../../src/heist/plan';
import { everyTellingPiece } from '../../src/heist/telling/every';
import { scenesFrom, tellingOf, type SoFar, type Telling, type Ways } from '../../src/heist/telling/telling';
import { keysFor } from '../../src/narrator/pack';
import { keyOf, phrasesOf } from '../../src/narrator/phrases';
import type { ThingKind } from '../../src/play/carry';

const WHO: Readonly<Record<string, CrewName>> = { mouse: 'mouse', bat: 'bat', dog: 'dachshund' };
const whoIn = (words: string): CrewName | undefined => (/\b(?:I|me|I’ll|I’ve)\b/.test(words) ? 'fox' : WHO[words.match(/\b(?:the|our|The|Our) (mouse|bat|dog)\b(?! asleep)/)?.[1] ?? '']);
interface At { readonly plan: Plan; readonly beat: Beat; readonly k: number; readonly soFar: SoFar }
const isMade = ({ plan, k, soFar }: At, is: (beat: Beat, by: number) => boolean) => plan.beats.some((beat, by) => by < k && !soFar.undone?.has(by) && is(beat, by));
const guards = ({ game }: Beat) => game?.watch?.guards.length ?? 0;
const takes = ({ game }: Beat) => (game?.laid as { takes?: string } | undefined)?.takes;
const kindOfWay = ({ game }: Beat) => (game?.name === 'balance' ? (game.laid as { stretches: readonly { kind: string; isBuilt?: boolean }[] }).stretches[0] : undefined);
const seenTo = (kind: 'dinner' | 'water' | 'draught') => (at: At) => at.beat.game?.fed !== undefined && isMade(at, (one) => one[kind]?.for === at.beat.who);

/** What he can say of a beat, and whether it is so. `isMust`: wherever it is so, it is to be said. */
const SAYINGS: readonly { readonly says: RegExp; readonly isSo: (at: At) => boolean; readonly isMust?: true }[] = [
  { says: /There are two guards/, isSo: ({ beat }) => guards(beat) === 2 },
  { says: /There’s a guard (?!asleep|on the stairs|on a chair by h)|slips? by a guard (?!on the stairs)/, isSo: ({ beat }) => guards(beat) === 1 },
  { says: /two guards|There’s a guard (?!asleep|on the stairs|on a chair by h)|slips? by a guard (?!on the stairs)|The guard (?:in|on)|One of the guards/, isSo: ({ beat }) => guards(beat) > 0, isMust: true },
  { says: /guard on the stairs/, isSo: ({ beat }) => beat.onStairs !== undefined, isMust: true },
  { says: /The guard .* is at his dinner/, isSo: seenTo('dinner'), isMust: true },
  { says: /is looking at his dry fountain/, isSo: seenTo('water'), isMust: true },
  { says: /drinks our draught/, isSo: seenTo('draught'), isMust: true },
  { says: /with his keys on a hook|Off come his keys|guard asleep .*\. Off they come/, isSo: ({ beat }) => beat.game?.name === 'paw' && takes(beat) === undefined, isMust: true },
  { says: /crown on his hook/, isSo: ({ beat }) => takes(beat) === 'crown', isMust: true },
  { says: /asleep over the jewelled bell/, isSo: ({ beat }) => takes(beat) === 'bell', isMust: true },
  // It may go unsaid, where there is much to tell and nobody else is helped by it: then which rooms they go through is told before it.
  { says: /shoots? (?!a rope)|a shot to make/, isSo: ({ beat }) => beat.game?.name === 'shot' },
  // The crossbow is Fox's, whoever's scene it is.
  { says: /\b(?:she|he) (?:shoots|has a shot)/i, isSo: () => false }, { says: /I turn up with my crossbow/, isSo: ({ beat }) => beat.game?.name === 'shot' && beat.who !== 'fox', isMust: true },
  { says: /with it, to /, isSo: ({ plan, k, beat }) => beat.kind === 'key' && plan.keys?.some(({ hands, room }) => hands[0].beat === k && hands[1]?.beat === k && room !== beat.where.room) === true, isMust: true },
  { says: /shoots? out the lantern/, isSo: ({ beat }) => /lantern/.test(beat.game?.task ?? '') },
  { says: /rings? the bell/, isSo: ({ beat }) => /bell/.test(beat.game?.task ?? '') },
  { says: /can cross in the dark/, isSo: ({ plan, k }) => plan.darks?.some(({ by }) => by === k) === true, isMust: true },
  { says: /The lamps are out/, isSo: (at) => at.plan.darks?.some((one) => one.for === at.k && isMade(at, (_, by) => by === one.by)) === true, isMust: true },
  { says: /by our rope/, isSo: ({ beat }) => kindOfWay(beat)?.kind === 'rope', isMust: true },
  { says: /barred door/, isSo: ({ beat }) => kindOfWay(beat)?.kind === 'ledge' && kindOfWay(beat)!.isBuilt === true, isMust: true },
  { says: /ledge outside/, isSo: ({ beat }) => kindOfWay(beat)?.kind === 'ledge', isMust: true },
  { says: /by a beam/, isSo: ({ beat }) => kindOfWay(beat)?.kind === 'beam', isMust: true },
  ...([['box', /puzzle box/], ['trap', /is a trap/], ['pipes', /turns? off the fountain/], ['brew', /brews? a sleeping draught/], ['walls', /mousehole/], ['swing', /swings? across/], ['echo', /pitch dark|in the dark, by ear/], ['swoop', /every candle/], ['push', /There are sacks (?!on)/],
    ['ram', /wall in the way|jammed door|breaks? through a wall/], ['barge', /goes? straight through it/], ['topple', /furniture down/], ['tug', /a guard on its chain/], ['hoist', /up he goes on the hoist/], ['sluice', /the river runs off from/], ['stopped', /stops? the great wheel/], ['wheel', /turns? the great wheel/],
    ['sweep', /lanterns swinging/], ['bank', /sacks on ropes/], ['longshot', /great crossbow|rope across the river/]] as const).map(([name, says]) => ({ says, isSo: ({ beat }: At) => beat.game?.name === name, isMust: true as const })),
  { says: /worked by clockwork/, isSo: ({ beat }) => beat.game?.name === 'cogs' && (beat.game.laid as { gate?: unknown }).gate !== undefined && beat.kind !== 'mend', isMust: true },
  { says: /star clock/, isSo: ({ beat }) => beat.kind === 'mend', isMust: true },
  { says: /can ride up in the lift/, isSo: ({ beat }) => beat.links?.some(({ kind }) => kind === 'lift') === true, isMust: true },
  { says: /(?<!can )rides? up in the lift[.,]/, isSo: (at) => isMade(at, ({ links }) => links?.some(({ kind, beat }) => kind === 'lift' && beat === at.k) === true), isMust: true },
  { says: /opens? the locked door/, isSo: ({ plan, k }) => plan.doors?.some((door) => door.for === k && door.lock === 'key') === true, isMust: true },
  { says: /opens? a window/, isSo: ({ plan, k }) => plan.windows?.some(({ by }) => by === k) === true, isMust: true },
  { says: /open window/, isSo: (at) => at.beat.comesIn !== undefined && (at.plan.windows?.some((one) => one.for === at.k && isMade(at, (_, by) => by === one.by)) ?? false) },
  { says: /And in comes/, isSo: ({ plan, k }) => plan.windows?.some((one) => one.for === k && one.by === k - 1) === true },
  { says: /glides? in at a window/, isSo: ({ beat }) => beat.comesIn?.name === 'glide' }, { says: /over the roofs/, isSo: ({ beat }) => beat.comesIn?.name === 'over' },
  { says: /leaving a rope for/, isSo: ({ beat }) => beat.links?.some(({ kind }) => kind === 'rope') === true, isMust: true },
  { says: /the bar off a door/, isSo: ({ beat }) => beat.kind === 'unbar', isMust: true },
  { says: /unbars? a door on the way/, isSo: ({ plan, k, beat }) => beat.kind !== 'unbar' && plan.doors?.some((door) => door.by === k && door.for !== k && (door.lock ?? 'bar') === 'bar') === true, isMust: true },
  { says: /by the (?:door|way) that .* opened/, isSo: (at) => at.plan.doors?.some((door) => door.for === at.k && isMade(at, (_, by) => by === door.by)) === true },
  { says: /(?:takes?|brings?) .*\bkey\b(?! from)|the key from/, isSo: ({ plan, k, beat }) => plan.keys?.some(({ hands }) => hands.some((one) => one.beat === k && (one.who === beat.who || beat.kind === 'pass'))) === true },
  { says: /The gaoler’s asleep|There’s a gaoler|a guard on a chair by h|he guard by h(?:er|is) door/, isSo: ({ beat }) => beat.friend !== undefined, isMust: true },
  { says: /picks? the lock/, isSo: ({ beat }) => beat.friend?.by === 'lock' || beat.kind === 'lock', isMust: true },
  { says: /keys on the wing/, isSo: ({ beat }) => beat.friend?.by === 'snatch', isMust: true },
  { says: /pulls? the lever by the spit/, isSo: ({ beat }) => beat.dinner !== undefined, isMust: true },
  { says: /goes up with the guard’s dinner/, isSo: ({ beat }) => beat.dinner?.rides === true, isMust: true },
  { says: /(?:The river has run off|The clock strikes), ?.*the vault|The river has run off by then/, isSo: (at) => at.plan.doors?.some((door) => door.for === at.k && door.lock === 'strongroom' && isMade(at, (_, by) => by === door.by) && door.opener !== 'family') === true, isMust: true },
  { says: /it opens the vault/, isSo: ({ plan, k }) => plan.doors?.some((door) => door.by === k && door.opener === 'clock') === true, isMust: true },
];

/** Whom each beat makes something so for, by what it is: a way through, a lamp out, a lift, a dinner. */
function forWhom({ plan, beat, k }: At): Set<CrewName> {
  const { beats, doors = [], darks = [], windows = [], keys = [] } = plan;
  return new Set([...(beat.links ?? []).map((link) => link.for), ...[...doors, ...darks, ...windows].filter(({ by }) => by === k).map((one) => beats[one.for].who), ...keys.flatMap(({ hands }) => hands.filter((_, i) => hands[i - 1]?.beat === k || hands[i]?.beat === k).map(({ who }) => who)), ...[beat.dinner, beat.water, beat.draught].flatMap((one) => (one ? [one.for] : [])), ...(beat.friend ? [beat.friend.who] : [])]);
}

const pieces = new Set(everyTellingPiece().flatMap(phrasesOf).map(keyOf));
/** So many words of one scene at the most, and in one phrase. */
const [MOST, IN_ONE] = [48, 24];

export function wrongIn(telling: Telling, plan: Plan, names: ReadonlyMap<string, NamedRoom>, graph: Ways, soFar: SoFar = {}): string[] {
  const wrong: string[] = [];
  const phrases = [...telling.phrases, ...telling.later];
  const say = (what: string) => wrong.push(`${telling.beats.join()}: ${what}: “${telling.words}”`);
  const beatsOf = (k: number): At => ({ plan, beat: plan.beats[k], k, soFar });
  // Who.
  if (!telling.words.startsWith('In by the window') && whoIn(telling.phrases[0].words.split(' will ')[0]) !== plan.beats[telling.beats[0]].who && !/^(?:Then|Last of all,|And to finish,|And then, at last,) on /.test(telling.words)) say('it is somebody else’s');
  // To where: up or down, and a room that they come to, by its name; or a floor.
  const firstOf = telling.beats.filter((k) => telling.phrases[0].beat === k || k < telling.phrases[0].beat);
  // Of one who comes in by the air that is told first, and then on to where.
  const first = telling.phrases[0].shown.some((one) => one.is === 'page' && one.floor === 'roofs') ? telling.phrases.slice(0, 2) : telling.phrases.slice(0, 1);
  const words = first.map((one) => one.words).join(' ');
  const [from, end] = [plan.beats[firstOf[0]].route.path[0], plan.beats[telling.phrases[0].beat]];
  const page = first.at(-1)!.shown.find((one) => one.is === 'page');
  if (page?.is === 'page' && page.floor !== 'roofs') {
    const up = page.floor - graph.floor[from];
    const told = /star clock/.test(words) ? up : / (?:up|down) /.test(words) ? (/ up /.test(words) ? 1 : -1) : 0;
    if (Math.sign(up) !== Math.sign(told)) say(`it goes ${up} floors`);
    if (/all the way|right (?:up|down)/.test(words) && Math.abs(up) < 3) say('it is not so far');
    const [, to] = words.match(/ to (?:the|an?) ([^,.]+)/) ?? [];
    const reached = [...new Set(end.route.path.map((node) => graph.room[node])), end.where.room].flatMap((room) => names.get(room) ?? []);
    if (to && !/star clock|door of the vault/.test(to) && !reached.some(({ short }) => short === to) && !/floor/.test(to)) say(`they do not come to ${to}`);
    if (to && /^\w+ floor$/.test(to) && to !== floorName(page.floor as number)) say('it is another floor');
  }
  // By which rooms: each on the way, between its ends, and in the order that they come to them.
  for (const parts of scenesFrom(plan, telling.beats[0])) {
    const by = phrases.filter(({ beat, shown }) => parts.includes(beat) && shown.some(({ is }) => is === 'room')).flatMap((one) => one.words.replace(/\.$/, '').split(', and '));
    const way = parts.flatMap((k) => plan.beats[k].route.path).map((node) => names.get(graph.room[node])?.short);
    let since = 0;
    for (const one of by) {
      const at = way.indexOf(one === 'Along the wall' || one === 'along the wall' ? 'walk along the wall' : one.replace(/^\w+ (?:the|an?) /, ''), since);
      if (at < 0) say(`they do not come ${one}`); else since = at;
    }
  }
  // Of a walk in two parts, either.
  for (const parts of scenesFrom(plan, telling.beats[0])) {
    const own = phrases.filter(({ beat }) => parts.includes(beat)).map((one) => one.words).join(' ');
    if (plan.beats[parts.at(-1)!].kind === 'out') continue;
    for (const { says, isSo, isMust } of SAYINGS) {
      const is = says.test(own);
      if (is && !parts.some((k) => isSo(beatsOf(k)))) say(`${says} is not so`);
      if (!is && isMust && parts.some((k) => isSo(beatsOf(k)))) say(`nothing is said of ${says}`);
    }
  }
  for (const k of telling.beats) {
    const at = beatsOf(k);
    const own = phrases.filter(({ beat }) => beat === k).map((one) => one.words).join(' ');
    if (at.beat.kind === 'out') continue;
    // Whom it is for.
    for (const { 1: whom } of own.matchAll(/so that ((?:I|she|he|the \w+|our \w+)(?: friend)?) can/g)) {
      const who = whom === 'she' || whom === 'he' ? at.beat.who : whoIn(whom);
      if (!who || !forWhom(at).has(who)) say(`it is not for ${whom}`);
    }
    // What there is to take.
    const route = new Set([...at.beat.route.path.map((node) => graph.room[node]), at.beat.where.room]);
    const things = [...(at.beat.item ? [at.beat.item.kind] : []), ...(plan.set?.round === at.beat.round ? plan.set!.pieces.filter(({ room }) => route.has(room)).map(() => plan.set!.kind) : [])];
    for (const [kind, { name }] of Object.entries(LOOT) as [ThingKind, { name: string }][]) if (new RegExp(`(?:the|an?) ${name}\\b(?! on its)`).test(own.replace('asleep over the jewelled bell', '')) && name !== 'crown' && !things.includes(kind)) say(`there is no ${name}`);
    if (at.beat.item && !own.includes(LOOT[at.beat.item.kind]!.name)) say(`the ${LOOT[at.beat.item.kind]!.name} goes untold`);
  }
  // Short enough to be heard before it is played; nothing twice; nobody told what to do; and all of it can be recorded.
  for (const k of telling.beats) if (telling.phrases.filter(({ beat }) => beat === k).reduce((sum, one) => sum + one.words.split(' ').length, 0) > MOST) say('it is too long');
  if (telling.phrases.some((one) => one.words.split(' ').length > IN_ONE)) say('one phrase is too long');
  if (new Set(telling.phrases.map((one) => one.words)).size < telling.phrases.length) say('the same is said twice');
  if (/\byou\b|\{|undefined|  |\d|\bminutes?\b|\bseconds\b| on the way on the way/i.test(telling.words)) say('it is not said so');
  for (const phrase of phrasesOf(phrases.map((one) => one.words).join(' '))) if (!keysFor(phrase, pieces)) say(`“${phrase.words}” is no piece that is recorded`);
  // What is shown is in the castle, and in the room that it is said to be in.
  for (const { shown } of phrases) for (const one of shown) {
    const at = 'at' in one ? one.at : undefined;
    if (at && ![at.x, at.y, at.z].every(Number.isFinite)) say(`a ${one.is} is nowhere`);
    if (one.is === 'token' && one.room !== undefined && !names.has(one.room) && !graph.room.includes(one.room) && !plan.doors?.some(({ room, other }) => room === one.room || other === one.room)) say(`there is no room ${one.room}`);
  }
  return wrong;
}

/** Every scene of a plan, from first to last, as it goes well; and as it goes badly, with whatever is made so for another left undone. */
export function wrongInPlan(plan: Plan, names: ReadonlyMap<string, NamedRoom>, graph: Ways): string[] {
  const all = (soFar: SoFar) => {
    const wrong: string[] = [];
    for (let i = 0; i < plan.beats.length;) {
      const telling = tellingOf(plan, i, names, graph, soFar);
      wrong.push(...wrongIn(telling, plan, names, graph, soFar));
      i = telling.beats.at(-1)! + 1;
    }
    return wrong;
  };
  return [...all({}), ...all({ undone: new Set(plan.beats.keys()) }).map((one) => `with all left undone, ${one}`)];
}

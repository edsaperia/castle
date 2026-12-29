// What each of the crew says for themselves, in their own voice: a few short lines. A line of the heist that quotes one of
// them ("“Psst! In here!” whispers the mouse.") is theirs to say, and not Fox's. Each is one recording, whole.
import type { CrewName } from '../heist/ask';
import { CREW_NAMES } from '../heist/ask';
import { the } from '../heist/crewNames';
import { HOLE_SAYS } from '../heist/holeWords';
import { ON_A_LEVEL, THANKS, WHISPERS } from '../heist/friend';

/**
 * `table`: sitting down to plan. `first`: played for the first time in a heist. `taken`: they have the thing. `oh no`:
 * something went over with a crash. `caught`: a guard has them. `rescued`: and has them no more. `home`: back at the table
 * with something, or with `nothing`.
 */
export type Moment = 'table' | 'first' | 'taken' | 'oh no' | 'caught' | 'rescued' | 'home' | 'nothing';

/** More than one where it comes often, in turn (the coordinator and Ed, #171). */
const OWN: Readonly<Record<CrewName, Readonly<Record<Moment, readonly string[]>>>> = {
  fox: {
    table: ['Right. Mugs off the plan.'],
    first: ['Here we go, then.'],
    taken: ['Thank you kindly.', 'That will do nicely.', 'Nobody will miss it. Much.'],
    'oh no': ['Ah. That was loud.', 'Nobody heard that.'],
    caught: ['Ah. Evening. Lovely night for it.'],
    rescued: ['I had him just where I wanted him. But thank you.'],
    home: ['Not bad. Same again tomorrow?'],
    nothing: ['Well. Nobody got wet.'],
  },
  mouse: {
    table: ['I’ve brought the small picks. And the smaller picks.'],
    first: ['In I go. Hush, now.'],
    taken: ['Got it! Got it, got it.', 'Oh, it’s pretty. In you go.', 'Mine now. Sorry!'],
    'oh no': ['Oh no. Oh no, oh no.', 'Sorry! Sorry.'],
    caught: ['Mind the bottles! Mind the bottles!'],
    rescued: ['You came back for me! Thank you, thank you.'],
    home: ['Everyone back? All of us? Good.'],
    nothing: ['Never mind. We’ll go again.'],
  },
  bat: {
    table: ['I was here before any of you. You did not see me.'],
    first: ['The night has arrived.'],
    taken: ['Mine. All mine! Well... ours.', 'It suits me.', 'They will speak of this. Quietly.'],
    'oh no': ['I meant that.', 'Curses. Oh, curses!'],
    caught: ['Unhand me, villain! No, really, let go!'],
    rescued: ['I had a plan, you know. But... thank you.'],
    home: ['You may applaud.'],
    nothing: ['We shall not speak of this.'],
  },
  dachshund: {
    table: ['I’ve dug us a way in. You’re welcome.'],
    first: ['Right! Mind out! Coming through!'],
    taken: ['Got it! Ha!', 'That’s mine, that is.', 'Finders keepers!'],
    'oh no': ['It started it!', 'That was like that.'],
    caught: ['Oi! Put me down!'],
    rescued: ['About time! What kept you?'],
    home: ['Who’s hungry? I’m hungry.'],
    nothing: ['We was robbed!'],
  },
};

/** What they say instead where it is day outside (docs/ASLEEP.md). Until it is recorded they say nothing then. */
export const BY_DAY: Readonly<Record<string, string>> = {
  'The night has arrived.': 'Daylight. How very vulgar.',
  'Ah. Evening. Lovely night for it.': 'Ah. Good day. Lovely day for it.',
};

export interface Own { readonly who: CrewName; readonly line: string }

/** What one of them says at a moment, the `turn`th time, as the heist writes it down: a quotation. */
export function ownLine(who: CrewName, moment: Moment, turn = 0, isDay = false): string {
  const lines = OWN[who][moment];
  const line = lines[turn % lines.length];
  return `“${(isDay && BY_DAY[line]) || line}” says ${the(who)}.`;
}

/** Whose words a line is made of, if it quotes somebody: Fox says "I" of himself. */
export function quoted(line: string): Own | undefined {
  const [, said, name] = line.match(/^“(.+)” (?:says|whispers) ([\w ]+)\.$/) ?? line.match(/^“(.+)” (I) (?:say|whisper)\.$/) ?? [];
  const who = CREW_NAMES.find((one) => the(one) === (name === 'I' ? the('fox') : name));
  return said && who ? { who, line: said.replace(/,$/, '.') } : undefined;
}

/** What a recording of theirs is kept by. */
export const ownKey = ({ who, line }: Own): string => `${who}: ${line}`;

/** Every one of them, for whoever records them. */
export const everyOwnLine = (): Own[] => CREW_NAMES.flatMap((who) => [
  ...Object.values(OWN[who]).flat().flatMap((line) => [line, BY_DAY[line] ?? []].flat()).map((line) => ({ who, line })),
  ...[WHISPERS[who], ON_A_LEVEL[who], THANKS[who], ...(who === 'mouse' ? Object.values(HOLE_SAYS) : [])].flatMap((line) => (line && quoted(line)) || []),
]);

/** Who speaks as they sit down, or home again, the `turn`th time: each at the table in turn. Bat owns to nothing but rarely. */
export function speakerAt(crew: readonly CrewName[], moment: 'table' | 'home' | 'nothing', turn: number): CrewName | undefined {
  const others = crew.filter((who) => who !== 'bat');
  const round = moment === 'nothing' && others.length < crew.length && others.length ? [...others, ...others, 'bat' as const] : crew;
  return round[turn % round.length];
}

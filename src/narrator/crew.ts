// What each of the crew says for themselves, in their own voice: a few short lines. A line of the heist that quotes one of
// them ("“Psst! In here!” whispers Mouse.") is theirs to say, and not Fox's. Each is one recording, whole.
import type { CrewName } from '../heist/ask';
import { CREW_NAMES } from '../heist/ask';
import { NAMES } from '../heist/crewNames';
import { THANKS, WHISPERS } from '../heist/friend';

/** `taken`: they have the thing. `oh no`: something went over with a crash. `caught`: a guard has them. `rescued`: and has them no more. */
export type Moment = 'taken' | 'oh no' | 'caught' | 'rescued';

/** More than one where it comes often, in turn. Bat's and Dog's wait for Ed's choice of their voices. */
const OWN: Readonly<Partial<Record<CrewName, Readonly<Record<Moment, readonly string[]>>>>> = {
  fox: {
    taken: ['Thank you kindly.', 'That will do nicely.', 'Nobody will miss it. Much.'],
    'oh no': ['Ah. That was loud.', 'Nobody heard that.'],
    caught: ['Ah. Evening, officer.'],
    rescued: ['I had him just where I wanted him. But thank you.'],
  },
  mouse: {
    taken: ['Got it! Got it, got it.', 'Oh, it’s pretty. In you go.', 'Mine now. Sorry!'],
    'oh no': ['Oh no. Oh no, oh no.', 'Sorry! Sorry.'],
    caught: ['Help! A guard has got me!'],
    rescued: ['You came back for me! Thank you, thank you.'],
  },
};

export interface Own { readonly who: CrewName; readonly line: string }

/** What one of them says at a moment, the `turn`th time, as the heist writes it down: a quotation. */
export function ownLine(who: CrewName, moment: Moment, turn = 0): string | undefined {
  const lines = OWN[who]?.[moment];
  return lines && `“${lines[turn % lines.length]}” says ${NAMES[who]}.`;
}

/** Whose words a line is made of, if it quotes somebody: Fox says "I" of himself. */
export function quoted(line: string): Own | undefined {
  const [, said, name] = line.match(/^“(.+)” (?:says|whispers) (\w+)\.$/) ?? line.match(/^“(.+)” (I) (?:say|whisper)\.$/) ?? [];
  const who = CREW_NAMES.find((one) => NAMES[one] === (name === 'I' ? NAMES.fox : name));
  return said && who ? { who, line: said.replace(/,$/, '.') } : undefined;
}

/** What a recording of theirs is kept by. */
export const ownKey = ({ who, line }: Own): string => `${who}: ${line}`;

/** Every line of those who have a voice, for whoever records them. */
export const everyOwnLine = (): Own[] => (Object.keys(OWN) as CrewName[]).flatMap((who) => [
  ...Object.values(OWN[who]!).flat().map((line) => ({ who, line })),
  ...[WHISPERS[who], THANKS[who]].flatMap((line) => quoted(line) ?? []),
]);

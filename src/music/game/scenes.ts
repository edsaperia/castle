// The heist from end to end as music: the road up to the castle, the five levels while the clock runs, the crown room,
// the collapse, and the full band when it is done. All but the collapse are the same eight bars, so any can give way to
// any other at a bar line. To add one (a round's lift, the offer between rounds, the way out): make its theme here, give
// it a place in SCENES, and say in `scoreFor` (score.ts) when it is heard.
import { perform, type Performance } from '../perform';
import { again, barsOf, stepsPerBar, type Section, type Theme } from '../theme';
import { crewOf, performGame, tuneOf } from './atLevel';
import { TENSIONS } from './tension';
import { CREW, type Crew, type GameMusic } from './tunes';

/** Where each scene is in the list that `performHeist` gives; the levels come first, by their number. */
export const SCENES = { collapse: TENSIONS.length, road: TENSIONS.length + 1, crown: TENSIONS.length + 2, finale: TENSIONS.length + 3 } as const;

const oneSection = (music: GameMusic, name: string, pace: number, ornaments: number, section: Pick<Section, 'parts' | 'level'>): Theme => ({
  ...music.theme, id: `${music.theme.id}-${name}`, stepsPerMinute: music.theme.stepsPerMinute * pace, ornaments, droneBars: 2,
  sections: [{ name, bars: barsOf(music.bass), ...section }],
});

/** The walk up: a drone, and whoever is walking plays two bars of their tune, thinks about it for two, and goes on. */
export function road(music: GameMusic, who: Crew): Theme {
  const perBar = stepsPerBar(music.theme);
  const [held] = (music.theme.sections[0].parts['hurdy-gurdy'] as string).split('|');
  return oneSection(music, 'The road', 0.88, 0.5, {
    parts: {
      'hurdy-gurdy': again(held, barsOf(music.bass)),
      [CREW[who].plays]: tuneOf(music, who).filter(({ at }) => Math.floor(at / perBar) % 4 < 2),
    },
    level: { 'hurdy-gurdy': 2, [CREW[who].plays]: -2 },
  });
}

/** The crown room: everyone holds their breath. No drum, no tune, only something that glitters. */
export const crownRoom = (music: GameMusic): Theme =>
  oneSection(music, 'The crown room', 0.8, 0, { parts: music.crown ?? {}, level: { psaltery: 2, 'plucked bass': -3, 'finger cymbals': 1 } });

/** Done: everyone's tune at once, and the whole band behind them. */
export function finale(music: GameMusic): Theme {
  const all = music.theme.sections.at(-1)!.parts;
  return oneSection(music, 'Done', 1.04, 0.5, {
    parts: {
      ...Object.fromEntries(crewOf(music).map((who) => [CREW[who].plays, tuneOf(music, who)])),
      gittern: music.chords, 'plucked bass': music.bass,
      ...Object.fromEntries((['frame drum', 'tabor', 'finger cymbals', 'finger snaps'] as const).flatMap((name) => (all[name] ? [[name, all[name]]] : []))),
    },
    level: { gittern: -3, 'plucked bass': -1, 'frame drum': -2, tabor: -2, vielle: -3, bombard: -3, recorder: -1 },
  });
}

/** The whole heist, in the order of SCENES, as one of the crew plays it. */
export const performHeist = (music: GameMusic, seed: number, who: Crew): readonly Performance[] =>
  [...performGame(music, seed, [who]), ...[road(music, who), crownRoom(music), finale(music)].map((theme) => perform(theme, seed))];

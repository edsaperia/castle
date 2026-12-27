// A short phrase for each player alone, so that each can be heard: a theme with one player and one section.
import { playerOf } from './band';
import type { InstrumentName, Theme } from './theme';
import { crookedStair } from './themes/crookedStair';
import { nimbleFingers } from './themes/nimbleFingers';
import { softPaws } from './themes/softPaws';

const PHRASES: Readonly<Record<InstrumentName, readonly [Theme, number, string]>> = {
  lute: [softPaws, 4, `
    -:1 a4':1 d5>:2 c5':1 a4':1 -:2 | -:1 b4':1 g4:2 a4':2 -:2 |
    -:1 a4':1 (d5:1 e5:1) f5>:2 e5':1 c5':1 | d5':1 b4':1 d5':1 bb4':1 a4:4`],
  gittern: [softPaws, 4, `
    -:1 [d4 a4]':1 -:1 [d4 a4]':1 [e4 a4]':1 -:1 [d4 a4]':1 -:1 | -:1 [d4 g4]':1 -:1 [d4 g4]':1 [e4 g4]':2 -:2 |
    d5':1 c5':1 a4':1 g4':1 a4':1 c5':1 -:1 e4':1 | [d4 a4 d5]>:2 -:6`],
  psaltery: [crookedStair, 4, `
    e5:2 b4:2 g4:3 | f5:1 e5:1 d5:1 c5:1 b4:3 | a4:1 c5:1 e5:2 d5:3 | [e4 b4 e5]:7`],
  'plucked bass': [softPaws, 4, `
    d3':2 a2':2 d3':2 c3':2 | b2':2 bb2':2 a2':2 -:2 | f2':2 g2':2 a2':2 c#3':2 | d3':1 -:3 d2':1 -:3`],
  vielle: [softPaws, 4, `
    (d5:6 b4:1 c5:1) | (d5:3 e5:1) (d5:2 b4:2) | (f5>:4 e5:2) c5:2 | (bb4:2 g4:2) a4:4`],
  recorder: [nimbleFingers, 8, nimbleFingers.sections[1].parts.recorder as string],
  shawm: [nimbleFingers, 4, `
    g4':2 a4':1 b4':2 g4':1 | d5>:3 b4':2 -:1 | (e4:1 f4:1 g4:1) a4':2 f#4':1 | g4>:4 -:2`],
  bombard: [crookedStair, 8, crookedStair.sections[1].parts.bombard as string],
  'hurdy-gurdy': [nimbleFingers, 4, `[g2 g3 d4]:6 | [g2 g3 d4]:6 | [g2 g3 d4]:6 | [g2 g3 d4]:6`],
  'buzzing bridge': [nimbleFingers, 4, `g3':2 g3':1 g3':3 | g3':2 g3':1 g3':3 | g3':1 g3':1 g3':1 g3':3 | g3:6`],
  tabor: [nimbleFingers, 4, 'x.oo.o|x.ox.o|x.oxoo|x..x..'],
  'frame drum': [softPaws, 4, 'D..t..t.|D..D..tt|D..t.tt.|D.D.D...'],
  'finger cymbals': [softPaws, 2, 'x...x...|x.x.x...'],
  'finger snaps': [softPaws, 2, '..x...x.|..x...xx'],
};

export function soloFor(name: InstrumentName): Theme {
  const [theme, bars, text] = PHRASES[name];
  return { ...theme, id: `solo-${name.replaceAll(' ', '-')}`, name: `The ${name}`, about: playerOf(name).about, lead: name, sections: [{ name: 'Alone', bars, parts: { [name]: text } }] };
}

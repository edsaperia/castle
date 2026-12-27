// The dentils under the castle's ledges, over its grand doorways and round its tall rooms (docs/DENTILS.md).
import { houseOf } from '../../houses';
import { stoneOf } from '../../materials/houseStone';
import { dentilRelief } from '../../materials/dentils';
import { layDentils, type Dentils } from '../dentils';
import { createDentilsView } from '../dentilsView';
import { feature } from '../feature';

declare module '../feature' {
  interface Made { dentils: Dentils }
}

export const dentils = feature({
  name: 'dentils',

  make: layDentils,
  meshes: ({ relief }) => (relief ? [relief] : []),
  paint: (seed) => dentilRelief(seed, stoneOf(houseOf(seed))),

  view: ({ materials, isPhone }) => ({ castle: { dressed }, picture }) => {
    const { relief, courses } = dressed.dentils;
    if (!relief) return {};
    const { object, showFor, dispose } = createDentilsView(courses, relief, picture!, materials, isPhone);
    return { outside: object, showFor, dispose };
  },
});

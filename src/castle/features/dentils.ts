// The dentils under the castle's ledges, over its grand doorways and round its tall rooms (docs/DENTILS.md).
import { dentilRelief } from '../../materials/dentils';
import { layDentils, type Dentils } from '../dentils';
import { createDentilsView } from '../dentilsView';
import { feature } from '../feature';
import { shadeOutside } from '../skyShade';

declare module '../feature' {
  interface Made { dentils: Dentils }
}

export const dentils = feature({
  name: 'dentils',

  make(castle) {
    const made = layDentils(castle);
    if (made.relief) shadeOutside([[made.relief]], castle.storeys);
    return made;
  },
  paint: dentilRelief,

  view: ({ materials, isPhone }) => ({ castle: { dressed }, picture }) => {
    const { relief, courses } = dressed.dentils;
    if (!relief) return {};
    const { object, showFor, dispose } = createDentilsView(courses, relief, picture!, materials, isPhone);
    return { outside: object, showFor, dispose };
  },
});

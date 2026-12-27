// The castle's flags, pennants and banners, moving in the sky's wind (docs/FLAGS.md).
import { clothSheet } from '../../materials/flags';
import { placeCloths, type CastleCloths } from '../cloths';
import { createClothsView } from '../clothsView';
import { feature } from '../feature';

declare module '../feature' {
  interface Made { cloths: CastleCloths }
}

export const cloths = feature({
  name: 'cloths',

  make: ({ made: { lamps, buttresses }, ...castle }) => placeCloths({ ...castle, lamps, buttresses }),
  paint: clothSheet,

  view: ({ materials: { light } }) => ({ castle: { dressed }, sky, rooms, picture }) => {
    const { outside, inRooms, blow, dispose } = createClothsView(dressed, dressed.cloths, picture!, sky.wind, light);
    for (const [id, banners] of inRooms) rooms.get(id)!.add(banners);
    return { outside, move: blow, dispose };
  },
});

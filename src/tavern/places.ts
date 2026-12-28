// Where things are in the tavern, in metres: x to the right, y up and z towards the viewer, from the floor under the table's
// middle. `places.json` is read by the scripts that make the pictures of the room too (art/tavern/), so the two agree.
import places from './places.json';

export type Place = readonly [x: number, y: number, z: number];

export const CAMERA = places.camera as unknown as Place;
export const LOOK_AT = places.lookAt as unknown as Place;
export const TABLE = places.table;
/** The candle's flame. */
export const CANDLE = places.candle as unknown as Place;
export const FIRE = places.fire as unknown as Place;
export const BEAM = places.beam;
export const WINDOW = places.window;
/** The way the moon's light goes, in through the window. */
export const MOON_GOES = places.moonGoes as unknown as Place;
export const BACK_WALL = places.back;
/** The plan's sheet: its middle on the table, and degrees it is turned. */
export const PLAN = places.plan;
/** Where three of them sit, and how high their seats are. The bat has a chair of his own (`crewAtTable.ts`); `seats.bat` is where he once hung from the beam. */
export const SEATS = places.seats;

// The globes in studies, libraries and games rooms: brushed past, they spin, and slow down by themselves. They never fall,
// and nobody counts them. Plain data; the `globes` feature draws those that have been set turning.
import type { DressedCastle } from '../castle/dressCastle';
import type { Player } from '../player/movement';
import { metres } from '../scale';
import type { HeardAt } from '../sounds/ears';

/** A globe where it stands: its foot in the drawing's coordinates, and how far its stand is turned, as its model is. */
export interface GlobeSpot { readonly room: string; readonly x: number; readonly y: number; readonly z: number; readonly turned: number }
export interface GlobeNow { readonly spot: GlobeSpot; /** How far it has turned since the castle was made, in radians. */ readonly turn: number; readonly pace: number }

/** Its middle over the floor, before the back of its stand, and half its width, as `globeOnStand` makes it. */
export const GLOBE = { up: metres(0.8), out: metres(0.375), radius: metres(0.29) } as const;
export const BRUSH = {
  /** One who comes this near to its middle, and as fast as this, brushes it: its stand keeps them off by nearly as much. */
  near: metres(0.95), least: metres(0.5),
  /** Radians a second for each unit a second that it is brushed at, the most it turns, and the share of it that is lost a second. */
  spins: 5, most: 9, dies: 0.45,
} as const;

/** Every globe of a castle, from its furniture. */
export function globesOf({ furnishings: { models, pieces } }: Pick<DressedCastle, 'furnishings'>): GlobeSpot[] {
  return pieces.flatMap(({ model, room, at: [x, y, z], facing }) => {
    if (models[model].kind !== 'Globe') return [];
    // Its back is at its place: its middle is before that, the way it faces.
    return [{ room, x: x + Math.cos(facing) * GLOBE.out, y: z, z: -y - Math.sin(facing) * GLOBE.out, turned: facing + Math.PI / 2 }];
  });
}

export interface Globes {
  /** Those that have been turned at all. */
  readonly turned: readonly GlobeNow[];
  /** Lets time pass, with the player there, and says what is to be heard. */
  advance(seconds: number, player: Pick<Player, 'x' | 'y' | 'z' | 'vx' | 'vz'>): readonly HeardAt[];
}

export function createGlobes(spots: readonly GlobeSpot[]): Globes {
  const all = spots.map((spot) => ({ spot, turn: 0, pace: 0, isBrushed: false }));
  return {
    get turned() { return all.filter(({ turn }) => turn !== 0); },
    advance(seconds, { x, y, z, vx, vz }) {
      const heard: HeardAt[] = [];
      for (const own of all) {
        const [dx, dz] = [own.spot.x - x, own.spot.z - z];
        const far = Math.hypot(dx, dz);
        const isNear = far < BRUSH.near && Math.abs(y - own.spot.y) < 0.5;
        if (isNear && far > 1e-6 && Math.hypot(vx, vz) > BRUSH.least) {
          // Its near side goes along with them: past it on its right hand, it turns one way, and on its left the other.
          const past = (vx * dz - vz * dx) / far;
          const pace = Math.max(-BRUSH.most, Math.min(BRUSH.most, -(past || 1e-3) * BRUSH.spins));
          if (Math.abs(pace) > Math.abs(own.pace) || pace * own.pace < 0) own.pace = pace;
          if (!own.isBrushed) heard.push({ name: 'claws', loud: 0.5, pitch: 0.7, at: { x: own.spot.x, y: own.spot.y + GLOBE.up, z: own.spot.z }, near: 3 });
        }
        own.isBrushed = isNear;
        own.turn += own.pace * seconds;
        own.pace *= Math.exp(-BRUSH.dies * seconds);
        if (Math.abs(own.pace) < 0.02) own.pace = 0;
      }
      return heard;
    },
  };
}

// The page sets those of the castle being walked in, and the feature's view finds them.
let current: { readonly dressed: object; readonly globes: Globes } | undefined;
export const setGlobesInPlay = (dressed: object, globes: Globes): void => { current = { dressed, globes }; };
export const globesInPlay = (dressed: object): Globes | undefined => (current?.dressed === dressed ? current.globes : undefined);

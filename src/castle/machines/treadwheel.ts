// The gate's machine (docs/MACHINES.md, *The treadwheel*): a wheel with a guard walking in it, in the middle of the gate hall
// beside the way in, whose drum winds the chains of the drawbridge and the portcullis. The ways through the hall go round
// its edge, so there is space for it in nearly every castle with a gatehouse, and one sees the chains all the way.
import type { Machine, Part } from '../../machines/machine';
import { TREADWHEEL, TREADWHEEL_HIGH } from '../../props/treadwheel';
import { metres } from '../../scale';
import { entrancesOf, outOfFrame } from '../entrances';
import { FLOOR, HALF_WALL, wayThrough } from '../measures';
import { distance } from '../../architecture/plan';
import type { MachineMaker } from './makers';
import { wheelSpotOf } from './wheelPlace';

/** The pulleys on the wall over the gate, over the castle's ground, and how far out from its face. */
const PULLEYS = { high: metres(5), out: metres(0.36), radius: metres(0.17) } as const;
/** The chain goes from its one end to its other as the bridge does. */
const CHAIN_GOES = { rate: 0.12, ends: true } as const;
/** A brisk walk, in metres a second, turns it as fast as this. */
const WALK = 1.05;

export const treadwheel: MachineMaker = {
  name: 'treadwheel',
  make({ storeys }): Machine | undefined {
    const spot = wheelSpotOf(storeys);
    if (!spot) return undefined;
    const { plan } = storeys;
    const entrance = entrancesOf(plan)[0];
    const { along: [ax, ay], out: [ox, oy], gatehouse, bridge } = entrance;
    const ground = (spot.floor - 1) * FLOOR;
    const place = (u: number, v: number, high: number) => { const [x, y] = outOfFrame(entrance, u, v); return { x, y: ground + high, z: -y }; };
    const middle = place(spot.along, spot.out, TREADWHEEL_HIGH);
    // Its axle points to the line of the gate, and whoever walks in it faces the gate, so its floor goes away from there.
    const yaw = Math.atan2(-ay * spot.side, -ax * spot.side);
    const facesZ = Math.sign(ox * Math.sin(yaw) - oy * Math.cos(yaw));
    const drum = place(spot.along - spot.side * metres(TREADWHEEL.drum.at), spot.out, TREADWHEEL_HIGH);
    const offDrum = { ...drum, y: drum.y + metres(TREADWHEEL.drum.radius) };
    // Facing back into the hall from the wall, and turning as the chain goes over them.
    const [wall, back] = [-HALF_WALL - PULLEYS.out, Math.atan2(-ox, oy)];
    const [high, over] = [place(spot.along - spot.side * metres(TREADWHEEL.drum.at), wall, PULLEYS.high), place(0, wall, PULLEYS.high)];
    const grille = wayThrough('gate', distance(...plan.gates[0].edge));
    const inHall = { room: spot.room } as const;
    const parts: Part[] = [
      { id: 'wheel', kind: 'treadwheel', ...inHall, at: middle, yaw, size: metres(TREADWHEEL.rim), rate: (facesZ * WALK) / TREADWHEEL.floor },
      // It has hold of the wheel by a catch, and lets go of it once all the chain is out: the wheel then turns by itself.
      { id: 'drum', kind: 'drum', what: 'chain', ...inHall, at: drum, to: high, yaw, size: metres(TREADWHEEL.drum.radius), needs: ['turning'], by: ['wheel'], ...CHAIN_GOES },
      { id: 'high pulley', kind: 'pulley', ...inHall, at: high, to: offDrum, yaw: back, size: PULLEYS.radius, needs: ['pulling'], by: ['drum'], after: 0.3, ...CHAIN_GOES },
      { id: 'gate pulley', kind: 'pulley', ...inHall, at: over, to: high, yaw: back, size: PULLEYS.radius, needs: ['pulling'], by: ['high pulley'], after: 0.3, ...CHAIN_GOES },
      { id: 'grille chain', kind: 'pulley', what: 'chain', ...inHall, at: { ...over, y: ground + grille.top + 0.1 }, to: over, yaw: back, size: PULLEYS.radius, needs: ['pulling'], by: ['gate pulley'], after: 0.2, ...CHAIN_GOES },
      { id: 'portcullis', kind: 'works', what: 'portcullis', ...inHall, at: place(0, 0, 0), yaw: back, size: grille.width / 2, needs: ['pulling'], by: ['grille chain'], after: 0.3, rate: 0.16, ends: true },
      { id: 'front portcullis', kind: 'works', what: 'portcullis', room: null, at: place(0, gatehouse!.passage.length - 0.38, 0), yaw: back, size: gatehouse!.arch.half, needs: ['pulling'], by: ['high pulley'], after: 0.5, rate: 0.16, ends: true },
      ...(bridge ? [{ id: 'drawbridge', kind: 'works', what: 'drawbridge', room: null, at: place(0, bridge.from, 0), yaw: back, size: bridge.lands - bridge.from, needs: ['pulling'], by: ['high pulley'], after: 0.6, rate: 0.12, ends: true } as const] : []),
    ];
    return gatehouse && { name: 'treadwheel', parts };
  },
};

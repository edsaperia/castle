// Draws the great doors of a castle's gates while they are shut for the night, and as somebody throws them open
// (`src/castle/greatDoors.ts`): the gate's own leaves on their own hinges, with a second face to the outside, and the small
// door in the right one standing open with the light of the hall coming out by it. By day the castle's own are drawn.
import * as THREE from 'three';
import { fitLeaves, fitWicket } from '../../doorFitting';
import { glowRound } from '../../props/doorGlow';
import { doorLeaf, wicketLeaf } from '../../props/doors';
import { metres } from '../../scale';
import { lightInRoom } from '../castleLight';
import { feature } from '../feature';
import { areBetween, greatDoorsInPlay, type GreatDoors } from '../greatDoors';
import { lineOfSight } from '../seeThrough';
import { hungAt, takeDown, type Pose } from '../ownLeaves';
import { placeByHand } from './machines';

/** The small door stands so far open, into the castle. */
const AJAR = (74 * Math.PI) / 180;

export const greatDoors = feature({
  name: 'greatDoors',

  view: ({ materials: { library, light } }) => ({ castle: { dressed } }) => {
    const outside = new THREE.Group();
    outside.name = 'Great doors';
    const warm = new THREE.MeshBasicMaterial({ color: 0xffb45e, transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    let made: { hinge: THREE.Group; shut: Pose; open: Pose; glow?: THREE.Mesh }[] | undefined;
    let shown = 1;

    function build({ all }: GreatDoors) {
      made = [];
      for (const { doorway } of all) for (const { way, hand, isGrand, shut, open, hasMouses: hasSmall } of hungAt(doorway)) {
        const hinge = new THREE.Group();
        hinge.position.y = doorway.at[2];
        const wicket = hasSmall ? fitWicket(way, fitLeaves(way, 2)!) : undefined;
        const kind = { leaves: 2, isGrand, ...(wicket && { hasWicket: 'open' as const }) } as const;
        const inner = doorLeaf(library, way, { ...kind, hand });
        // Open, their fronts are seen; shut, that is the side to the hall. Whoever comes up to them sees as good a face.
        const other = hand === 'left' ? 'right' : 'left';
        const outer = doorLeaf(library, way, { ...kind, hand: other });
        if (!inner || !outer) continue;
        outer.rotation.y = Math.PI;
        hinge.add(inner, outer);
        let glow: THREE.Mesh | undefined;
        if (wicket) {
          const small = wicketLeaf(library, way, hand);
          if (small) {
            const side = hand === 'left' ? 1 : -1;
            small.position.set(side * wicket.from, 0, 0);
            small.rotation.y = -side * AJAR;
            hinge.add(small);
          }
          glow = new THREE.Mesh(glowRound(wicket, 1, metres(0.012)), warm);
          glow.position.x = other === 'left' ? wicket.from : -(wicket.from + wicket.width);
          outer.add(glow);
        }
        lightInRoom(hinge, light, 0, 1);
        outside.add(hinge);
        made.push({ hinge, shut, open, ...(glow && { glow }) });
      }
      takeDown('night', dressed, all.flatMap(({ doorway }) => doorway.leaves.map(({ piece }) => piece)));
    }
    function clear() {
      for (const { hinge } of made ?? []) {
        hinge.removeFromParent();
        hinge.traverse((part) => { if (part instanceof THREE.Mesh) part.geometry.dispose(); });
      }
      if (made) takeDown('night', undefined);
      made = undefined;
    }

    return {
      outside,
      move() {
        const doors = greatDoorsInPlay(dressed);
        const share = doors?.share ?? 1;
        const { ends } = lineOfSight;
        outside.visible = !(doors && share < 1 && ends && doors.all.some((door) => areBetween(door, ends.camera, ends.player)));
        if (share === shown && (made !== undefined) === share < 1) return;
        shown = share;
        if (!doors || share >= 1) return clear();
        if (!made) build(doors);
        const k = share * share * (3 - 2 * share);
        for (const { hinge, shut, open, glow } of made ?? []) {
          hinge.position.set(shut.x + (open.x - shut.x) * k, hinge.position.y, -(shut.y + (open.y - shut.y) * k));
          hinge.rotation.y = shut.turn + (open.turn - shut.turn) * k;
          if (glow) glow.visible = share === 0;
          placeByHand(hinge);
        }
      },
      dispose() {
        clear();
        warm.dispose();
      },
    };
  },
});

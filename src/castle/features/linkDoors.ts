// The doors that a heist's links keep shut (src/heist/links.ts): a planked door in the doorway, with a bar across it on
// the side it is opened from, until one of the crew comes up to it there. Then the bar is lifted off and the door swings
// open, out of the way, and stays open. Its solid part is the castle's level (linkWays.ts); this only draws it.
import * as THREE from 'three';
import { archedWay, DOOR, fitLeaves, fitMouseDoor, heightIn, type WicketFit } from '../../doorFitting';
import { heistInPlay, type DoorInPlay } from '../../heist/live';
import { doorLeaf, mouseFlap } from '../../props/doors';
import { metres } from '../../scale';
import { lightInRoom } from '../castleLight';
import { feature } from '../feature';
import { HALF_WALL } from '../measures';

/** A door swings this far open, into the side it was opened from; the bar is lifted so high and falls away. */
const SWING = (95 * Math.PI) / 180;
/** And a mouse door so far. */
const FLAP = (100 * Math.PI) / 180;
const BAR = { high: metres(0.16), deep: metres(0.12), lift: metres(0.5), at: 0.42, colour: 0xc89a62 };

/** Shut, a leaf's back is this far from the middle of the wall: a little in from its face. */
const FACE = HALF_WALL * 0.8;
interface Pose { readonly x: number; readonly y: number; readonly turn: number }

/** The light round the edge of a mouse door, and on the floor before it: `side` is 1 for its front. In the hole's own coordinates, over the floor. */
function glowRound({ width, height, step }: WicketFit, side: 1 | -1): THREE.BufferGeometry {
  const head = archedWay({ width, height });
  const ring = metres(0.022);
  const edge = Array.from({ length: 13 }, (_, i) => (i / 12) * width).map((x) => [x, step + heightIn(head, x)] as const);
  const line = [[0, step], ...edge, [width, step]] as const;
  const at = side > 0 ? DOOR.thick + metres(0.03) : -metres(0.05);
  const places: number[] = [];
  const quad = (...corners: readonly (readonly [number, number, number])[]) => { for (const k of [0, 1, 2, 0, 2, 3]) places.push(...corners[k]); };
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const inner = ([x, y]: readonly [number, number]) => [width / 2 + (x - width / 2) * (1 - ring / (width / 2)), step + (y - step) * (1 - ring / height), at] as const;
    quad([a[0], a[1], at], [b[0], b[1], at], inner(b), inner(a));
  }
  quad([0, step, at], [width, step, at], [width, step + ring, at], [0, step + ring, at]);
  // On the floor it falls wider the further it goes.
  quad([0, metres(0.012), at], [width, metres(0.012), at], [width * 1.5, metres(0.012), at + side * metres(0.55)], [-width * 0.5, metres(0.012), at + side * metres(0.55)]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(places, 3));
  return geometry;
}

export const linkDoors = feature({
  name: 'linkDoors',

  view: ({ materials: { library, light } }) => ({ castle: { dressed } }) => {
    const object = new THREE.Group();
    object.name = 'Link doors';
    // The bar is pale new oak, to be seen at once against the dark door; it rests on two iron brackets.
    const timber = new THREE.MeshStandardMaterial({ map: library.get('Rough timber').map, color: BAR.colour, roughness: 0.85 });
    const iron = new THREE.MeshStandardMaterial({ color: 0x2e2a26, roughness: 0.6, metalness: 0.4 });
    const pale = new THREE.MeshStandardMaterial({ map: library.get('Rough timber').map, color: 0xffe0b0, roughness: 0.8, emissive: 0x3a2410 });
    const warm = new THREE.MeshBasicMaterial({ color: 0xffb45e, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    let made: { doors: readonly DoorInPlay[]; parts: { one: DoorInPlay; hinge: THREE.Group; bar: THREE.Mesh; brackets: THREE.Group; flap?: THREE.Group; glow?: THREE.Mesh; shut: Pose; open: Pose; rooms: readonly string[]; share: number }[] } | undefined;
    let inSight: ReadonlySet<string> = new Set();

    /** Builds the doors anew whenever the heist in play has other doors: a new plan, or none. */
    function build(doors: readonly DoorInPlay[]) {
      clear();
      made = { doors, parts: [] };
      for (const one of doors) {
        const { at: [x, y, z], out, half, high, room, other, leaf: own } = one.door;
        const hand = own?.hand ?? 'left';
        const way = own?.way ?? { width: half * 2, springing: high - half * Math.sqrt(3), top: high };
        const leaf = doorLeaf(library, way, { leaves: 1, hand, ...(one.door.isMouses && { mouseDoor: 'open' as const }) });
        if (!leaf) continue;
        // It opens into the room that the castle's own leaf stands in, or else into the barred side. Its front is to the
        // other side, and shut it is nearly level with the face of the wall that it opens from.
        const isInward = !own || own.room === room;
        const into = isInward ? out : [-out[0], -out[1]];
        const shutTurn = Math.atan2(-into[0], into[1]);
        const side = hand === 'left' ? 1 : -1;
        const along = [Math.cos(shutTurn) * side, Math.sin(shutTurn) * side];
        const shut = { x: x - along[0] * half + into[0] * FACE, y: y - along[1] * half + into[1] * FACE, turn: shutTurn };
        const open = own ? { x: own.hinge[0], y: own.hinge[1], turn: shutTurn + Math.atan2(Math.sin(own.turn - shutTurn), Math.cos(own.turn - shutTurn)) } : { ...shut, turn: shutTurn + side * SWING };
        const hinge = new THREE.Group();
        hinge.position.set(shut.x, z, -shut.y);
        hinge.rotation.y = shut.turn;
        hinge.add(leaf);
        // Mouse's own, in the hole at its foot, of paler wood; and the light of the room beyond, round it and on the floor.
        const hole = one.door.isMouses ? fitMouseDoor(fitLeaves(way, 1)!) : undefined;
        const flap = hole && mouseFlap(library);
        let glow: THREE.Mesh | undefined;
        if (hole && flap) {
          const from = hand === 'left' ? hole.from : -(hole.from + hole.width);
          flap.position.set(from, hole.step, 0);
          flap.traverse((part) => { if (part instanceof THREE.Mesh && part.material.map === timber.map) part.material = pale; });
          leaf.add(flap);
          // She comes from the side that it is not barred on: that is its front, if it opens into the barred room.
          glow = new THREE.Mesh(glowRound(hole, isInward ? 1 : -1), warm);
          glow.position.set(from, 0, 0);
          leaf.add(glow);
        }
        // The bar across it, on the barred side, in the drawing's coordinates.
        const bar = new THREE.Mesh(new THREE.BoxGeometry(half * 2.2, BAR.high, BAR.deep), timber);
        const front = BAR.deep / 2 + metres(0.05) + Math.max(HALF_WALL, isInward ? FACE + metres(0.05) : 0);
        const turn = Math.atan2(out[1], out[0]) + Math.PI / 2;
        bar.position.set(x + out[0] * front, z + high * BAR.at, -(y + out[1] * front));
        bar.rotation.y = turn;
        // The brackets stay on the wall either side when the bar is lifted off.
        const brackets = new THREE.Group();
        for (const side of [-1, 1]) {
          const bracket = new THREE.Mesh(new THREE.BoxGeometry(metres(0.05), BAR.high * 1.6, BAR.deep * 1.5), iron);
          bracket.position.set(side * half * 1.02, -BAR.high * 0.3, 0);
          brackets.add(bracket);
        }
        brackets.position.copy(bar.position);
        brackets.rotation.y = turn;
        const number = dressed.roomNumbers.get(room);
        if (number !== undefined) {
          lightInRoom(hinge, light, number, 0.1);
          lightInRoom(bar, light, number, 0.1);
          lightInRoom(brackets, light, number, 0.1);
        }
        // These move, as the castle's own objects do not.
        for (const moving of [hinge, leaf, bar, ...(flap ? [flap] : [])]) moving.matrixAutoUpdate = true;
        object.add(hinge, bar, brackets);
        made.parts.push({ one, hinge, bar, brackets, flap, glow, shut, open, rooms: [room, other], share: -1 });
      }
      show();
    }

    function show() {
      for (const part of made?.parts ?? []) {
        const isSeen = part.rooms.some((room) => inSight.has(room));
        part.hinge.visible = part.brackets.visible = isSeen;
        part.bar.visible = isSeen && part.one.share < 1 / 3;
      }
    }

    function clear() {
      for (const part of made?.parts ?? []) {
        object.remove(part.hinge, part.bar, part.brackets);
        for (const own of [part.hinge, part.brackets]) own.traverse((one) => { if (one instanceof THREE.Mesh) one.geometry.dispose(); });
        part.bar.geometry.dispose();
      }
      made = undefined;
    }

    return {
      object,
      showFor({ rooms }) {
        inSight = rooms;
        show();
      },
      move() {
        const doors = heistInPlay(dressed)?.doors ?? [];
        if (doors !== made?.doors) build(doors);
        for (const part of made?.parts ?? []) {
          if (part.flap) {
            // Pushed away from the side she comes from.
            const turned = (part.one.flap ?? 0) * FLAP * (part.one.door.leaf && part.one.door.leaf.room !== part.one.door.room ? -1 : 1);
            if (part.flap.rotation.y !== turned) { part.flap.rotation.y = turned; part.hinge.updateMatrixWorld(true); }
          }
          if (part.share === part.one.share) continue;
          part.share = part.one.share;
          // The bar goes up first, then the door swings, out of the way into the side it was opened from.
          const lift = Math.min(1, part.share * 3);
          const swing = Math.max(0, (part.share - 1 / 3) * 1.5);
          part.bar.position.y = part.one.door.at[2] + part.one.door.high * BAR.at + lift * BAR.lift;
          part.bar.visible = lift < 1 && part.rooms.some((room) => inSight.has(room));
          const k = Math.min(1, swing);
          const { shut, open } = part;
          part.hinge.position.set(shut.x + (open.x - shut.x) * k, part.hinge.position.y, -(shut.y + (open.y - shut.y) * k));
          part.hinge.rotation.y = shut.turn + (open.turn - shut.turn) * k;
          if (part.glow) part.glow.visible = k === 0;
          part.hinge.updateMatrixWorld(true);
          part.bar.updateMatrixWorld(true);
        }
      },
      dispose() {
        clear();
        timber.dispose();
        iron.dispose();
        pale.dispose();
        warm.dispose();
      },
    };
  },
});

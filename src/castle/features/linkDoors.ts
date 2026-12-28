// The doors that a heist's links keep shut (src/heist/links.ts): a planked door in the doorway, with a bar across it on
// the side it is opened from, until one of the crew comes up to it there; or locked, with an iron lock plate on both
// faces, until whoever has its key comes to it. Then the bar is lifted off, or the lock turned, and the door swings open,
// out of the way, and stays open. And the keys, each on its board by a door until it is taken. Its solid part is the
// castle's shut ways (shutWays.ts); this only draws it.
import * as THREE from 'three';
import { fitLeaves, fitMouseDoor } from '../../doorFitting';
import { heistInPlay, type DoorInPlay, type KeyInPlay, type WindowInPlay } from '../../heist/live';
import { doorLeaf, mouseFlap } from '../../props/doors';
import { metres } from '../../scale';
import { glowRound } from '../../props/doorGlow';
import { lightInRoom } from '../castleLight';
import { feature } from '../feature';
import { HALF_WALL } from '../measures';
import { FACE, hungAt, opensInward, type Pose } from '../ownLeaves';

/** A mouse door swings this far. */
const FLAP = (100 * Math.PI) / 180;
/** The bar is lifted so high and falls away. */
const BAR = { high: metres(0.16), deep: metres(0.12), lift: metres(0.5), at: 0.42, colour: 0xc89a62 };

interface SwingingLeaf { readonly hinge: THREE.Group; readonly shut: Pose; readonly open: Pose }

/** How thick a window's shutters are, and how far they swing back, opened: to the wall beside it, for a board that stands out into the room was before the camera, which keeps clear of the walls and knows nothing of these. */
const SHUTTER = { thick: metres(0.05), swing: Math.PI * 0.96 };

/** A lock plate, how high it is on the door and how far in from its edge; a key, big as castle keys are, in bright brass to be seen. */
const LOCK = { wide: metres(0.13), high: metres(0.2), thick: metres(0.015), at: metres(1.0), in: metres(0.13) };
const KEY = { long: metres(0.3), ring: metres(0.05), colour: 0xd9a83a, board: { wide: metres(0.26), high: metres(0.5), thick: metres(0.025) } };

/** In the paws or at a belt it is so much smaller, for the shortest of them has her hips 33 cm up; and it gives so much light of its own, wherever it is taken. */
const HELD = { size: 0.72, shines: 0.45 };
/** On its nail it glints, once in so many seconds, for this share of them. */
const GLINT = { every: 3.2, lasts: 0.16, across: metres(0.26), colour: 0xffe9a8 };

/** The glint: a star of four thin points, flat in x and y. */
function glintShape(): THREE.BufferGeometry {
  const [long, thin] = [GLINT.across / 2, GLINT.across / 30];
  const points = [[long, 0], [thin, thin], [0, long], [-thin, thin], [-long, 0], [-thin, -thin], [0, -long], [thin, -thin]];
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points.flatMap(([x, y], i) => [0, 0, 0, x, y, 0, ...points[(i + 1) % points.length], 0]), 3));
}

/** A key hanging from its nail, or without one: the ring at the top, at the foot of the group, the shaft and its bit below, flat in x and y. */
function keyMesh(brass: THREE.Material, iron?: THREE.Material): THREE.Group {
  const key = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(KEY.ring, KEY.ring * 0.3, 6, 14), brass);
  ring.position.y = -KEY.ring;
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(KEY.ring * 0.4, KEY.long, KEY.ring * 0.4), brass);
  shaft.position.y = -KEY.ring * 2 - KEY.long / 2;
  const bit = new THREE.Mesh(new THREE.BoxGeometry(KEY.ring * 1.1, KEY.ring * 0.9, KEY.ring * 0.4), brass);
  bit.position.set(KEY.ring * 0.55, -KEY.ring * 2 - KEY.long + KEY.ring * 0.5, 0);
  key.add(ring, shaft, bit);
  if (!iron) return key;
  const nail = new THREE.Mesh(new THREE.CylinderGeometry(metres(0.008), metres(0.008), metres(0.06), 5).rotateX(Math.PI / 2), iron);
  nail.position.set(0, -KEY.ring * 0.3, -metres(0.02));
  key.add(nail);
  return key;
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
    let made: { doors: readonly DoorInPlay[]; parts: { one: DoorInPlay; leaves: SwingingLeaf[]; bar: THREE.Mesh; brackets: THREE.Group; flap?: THREE.Group; glow?: THREE.Mesh; rooms: readonly string[]; share: number }[] } | undefined;
    const brass = new THREE.MeshStandardMaterial({ color: KEY.colour, roughness: 0.35, metalness: 0.8, emissive: KEY.colour, emissiveIntensity: 0.15 });
    const keyhole = new THREE.MeshBasicMaterial({ color: 0x050403 });
    const board = new THREE.MeshStandardMaterial({ map: library.get('Rough timber').map, color: 0x4a3322, roughness: 0.9 });
    let hung: { keys: readonly KeyInPlay[]; parts: { one: KeyInPlay; mesh: THREE.Group; glint: THREE.Mesh; held: THREE.Group; board: THREE.Mesh }[] } | undefined;
    // The same brass, but lit by itself, for it goes from room to room.
    const carried = new THREE.MeshLambertMaterial({ color: KEY.colour, emissive: KEY.colour, emissiveIntensity: HELD.shines });
    const shine = new THREE.MeshBasicMaterial({ color: GLINT.colour, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
    const startedAt = performance.now();
    let shuttered: { windows: readonly WindowInPlay[]; parts: { one: WindowInPlay; hinges: { hinge: THREE.Group; shut: number; open: number }[]; share: number }[] } | undefined;
    let inSight: ReadonlySet<string> = new Set();

    /** Builds the doors anew whenever the heist in play has other doors: a new plan, or none. */
    function build(doors: readonly DoorInPlay[]) {
      clear();
      made = { doors, parts: [] };
      for (const one of doors) {
        const { at: [x, y, z], out, half, high, room, other } = one.door;
        const isInward = opensInward(one.door);
        const leaves: SwingingLeaf[] = [];
        let [flap, glow]: [THREE.Group?, THREE.Mesh?] = [];
        for (const { way, hand, leaves: count, isGrand, shut, open, hasMouses } of hungAt(one.door)) {
          const isHers = one.door.isMouses === true && hasMouses;
          const leaf = doorLeaf(library, way, { leaves: count, hand, isGrand, ...(isHers && { mouseDoor: 'open' as const }) });
          if (!leaf) continue;
          const hinge = new THREE.Group();
          hinge.position.set(shut.x, z, -shut.y);
          hinge.rotation.y = shut.turn;
          hinge.add(leaf);
          leaves.push({ hinge, shut, open });
          // A locked one has a lock plate on each face, near its free edge, with its keyhole.
          if (one.door.lock === 'key') {
            const box = new THREE.Box3().setFromObject(leaf);
            const edge = hand === 'left' ? box.max.x - LOCK.in : box.min.x + LOCK.in;
            for (const face of [box.max.z + LOCK.thick / 2, box.min.z - LOCK.thick / 2]) {
              const plate = new THREE.Mesh(new THREE.BoxGeometry(LOCK.wide, LOCK.high, LOCK.thick), iron);
              plate.position.set(edge, LOCK.at, face);
              const slot = new THREE.Mesh(new THREE.BoxGeometry(LOCK.wide * 0.18, LOCK.high * 0.35, LOCK.thick * 1.2), keyhole);
              slot.position.copy(plate.position);
              leaf.add(plate, slot);
            }
          }
          // Mouse's own, in the hole at its foot, of paler wood; and the light of the room beyond, round it and on the floor.
          const hole = isHers ? fitMouseDoor(fitLeaves(way, count)!) : undefined;
          if (!hole) continue;
          const from = hand === 'left' ? hole.from : -(hole.from + hole.width);
          flap = mouseFlap(library);
          flap.position.set(from, hole.step, 0);
          flap.traverse((part) => { if (part instanceof THREE.Mesh && part.material.map === timber.map) part.material = pale; });
          // She comes from the side that it is not barred on: that is its front, if it opens into the barred room.
          glow = new THREE.Mesh(glowRound(hole, isInward ? 1 : -1), warm);
          glow.position.set(from, 0, 0);
          leaf.add(flap, glow);
        }
        if (!leaves.length) continue;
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
          for (const { hinge } of leaves) lightInRoom(hinge, light, number, 0.1);
          lightInRoom(bar, light, number, 0.1);
          lightInRoom(brackets, light, number, 0.1);
        }
        // These move, as the castle's own objects do not.
        for (const moving of [...leaves.flatMap(({ hinge }) => [hinge, ...hinge.children]), bar, ...(flap ? [flap] : [])]) moving.matrixAutoUpdate = true;
        object.add(...leaves.map(({ hinge }) => hinge), bar, brackets);
        made.parts.push({ one, leaves, bar, brackets, flap, glow, rooms: [room, other], share: -1 });
      }
      show();
    }

    /** Hangs the keys anew whenever the heist in play has other keys. */
    function hang(keys: readonly KeyInPlay[]) {
      unhang();
      hung = { keys, parts: [] };
      for (const one of keys) {
        const { at, facing, room } = one.key;
        const mesh = keyMesh(brass, iron);
        const plank = new THREE.Mesh(new THREE.BoxGeometry(KEY.board.wide, KEY.board.high, KEY.board.thick), board);
        // Flat on the wall, which faces into its room: +z along that, in the drawing's coordinates; the board just behind.
        const wall = new THREE.Vector3(facing[0], 0, -facing[1]);
        mesh.rotation.y = plank.rotation.y = Math.atan2(facing[0], -facing[1]);
        mesh.position.set(at.x, at.y, at.z);
        plank.position.set(at.x, at.y - KEY.board.high / 2 + KEY.ring * 0.6, at.z).addScaledVector(wall, -KEY.board.thick / 2 - metres(0.01));
        const number = dressed.roomNumbers.get(room);
        if (number !== undefined) for (const own of [mesh, plank]) lightInRoom(own, light, number, 0.1);
        // Off the face of the ring, where it is seen from the room.
        const glint = new THREE.Mesh(glintShape(), shine);
        glint.position.set(KEY.ring * 0.7, -KEY.ring * 0.6, KEY.ring * 0.5);
        glint.matrixAutoUpdate = true;
        mesh.add(glint);
        const held = keyMesh(carried);
        held.visible = false;
        held.traverse((part) => { part.frustumCulled = false; });
        held.matrixAutoUpdate = true;
        object.add(mesh, plank, held);
        hung.parts.push({ one, mesh, glint, held, board: plank });
      }
      show();
    }

    function unhang() {
      for (const part of hung?.parts ?? []) {
        object.remove(part.mesh, part.board, part.held);
        for (const own of [part.mesh, part.held]) own.traverse((one) => { if (one instanceof THREE.Mesh) one.geometry.dispose(); });
        part.board.geometry.dispose();
      }
      hung = undefined;
    }

    /**
     * A link's window (links.ts) has two planked shutters inside it, on the room's face of the wall, shut across it until it
     * is opened, then swung back into the room. Made anew whenever the heist in play has other windows.
     */
    function shutter(windows: readonly WindowInPlay[]) {
      unshutter();
      shuttered = { windows, parts: [] };
      for (const one of windows) {
        const { at, out: [ox, oz], width, foot, top, room } = one.window;
        const high = top - foot;
        // Along the wall, and the face of the wall in the room, a hair in from it.
        const [ax, az] = [oz, -ox];
        const face = HALF_WALL + SHUTTER.thick / 2 + metres(0.01);
        const hinges = [1, -1].map((side) => {
          const hinge = new THREE.Group();
          hinge.position.set(at.x - ox * face + ax * side * width / 2, foot, at.z - oz * face + az * side * width / 2);
          // Its leaf reaches from the hinge to the middle of the window.
          const [vx, vz] = [-ax * side, -az * side];
          const shut = Math.atan2(-vz, vx);
          // Opened, the leaf turns into the room: towards the way in from the window.
          const sign = Math.sign(-Math.sin(shut) * -ox + -Math.cos(shut) * -oz) || 1;
          const leaf = new THREE.Mesh(new THREE.BoxGeometry(width / 2 - metres(0.01), high, SHUTTER.thick).translate(width / 4, high / 2, 0), timber);
          const bands = [0.2, 0.8].map((share) => new THREE.Mesh(new THREE.BoxGeometry(width / 2 * 0.8, metres(0.04), SHUTTER.thick * 1.3).translate(width / 5, high * share, 0), iron));
          hinge.add(leaf, ...bands);
          hinge.rotation.y = shut;
          const number = dressed.roomNumbers.get(room);
          if (number !== undefined) lightInRoom(hinge, light, number, 0.1);
          object.add(hinge);
          return { hinge, shut, open: shut + sign * SHUTTER.swing };
        });
        shuttered.parts.push({ one, hinges, share: -1 });
      }
      show();
    }

    function unshutter() {
      for (const part of shuttered?.parts ?? []) for (const { hinge } of part.hinges) {
        object.remove(hinge);
        hinge.traverse((one) => { if (one instanceof THREE.Mesh) one.geometry.dispose(); });
      }
      shuttered = undefined;
    }

    function show() {
      for (const part of shuttered?.parts ?? []) for (const { hinge } of part.hinges) hinge.visible = inSight.has(part.one.window.room);
      for (const part of made?.parts ?? []) {
        const isSeen = part.rooms.some((room) => inSight.has(room));
        const isBarred = part.one.door.lock !== 'key';
        for (const { hinge } of part.leaves) hinge.visible = isSeen;
        part.brackets.visible = isSeen && isBarred;
        part.bar.visible = isSeen && isBarred && part.one.share < 1 / 3;
      }
      // A key is seen on its nail until it is taken; its board stays.
      for (const part of hung?.parts ?? []) {
        part.mesh.visible = part.one.handed === 0 && inSight.has(part.one.key.room);
        part.board.visible = inSight.has(part.one.key.room);
      }
    }

    function clear() {
      for (const part of made?.parts ?? []) {
        const hinges = part.leaves.map(({ hinge }) => hinge);
        object.remove(...hinges, part.bar, part.brackets);
        for (const own of [...hinges, part.brackets]) own.traverse((one) => { if (one instanceof THREE.Mesh) one.geometry.dispose(); });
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
        const keys = heistInPlay(dressed)?.keys ?? [];
        if (keys !== hung?.keys) hang(keys);
        const glints = Math.max(0, 1 - Math.abs((((performance.now() - startedAt) / 1000) % GLINT.every) / (GLINT.every * GLINT.lasts) * 2 - 1));
        for (const { one, mesh, glint, held } of hung?.parts ?? []) {
          if (mesh.visible && one.handed > 0) mesh.visible = false;
          glint.visible = glints > 0;
          glint.scale.setScalar(Math.max(0.01, glints));
          glint.rotation.z = glints * 0.5;
          if (mesh.visible) glint.updateMatrixWorld(true);
          held.visible = one.carried !== undefined;
          if (!one.carried) continue;
          const { x, y, z, turn, size } = one.carried;
          held.scale.setScalar(HELD.size * size);
          held.position.set(x, y, z);
          // Its flat side is to whoever stands before the one who has it.
          held.rotation.y = turn;
          held.updateMatrixWorld(true);
        }
        const windows = heistInPlay(dressed)?.windows ?? [];
        if (windows !== shuttered?.windows) shutter(windows);
        for (const part of shuttered?.parts ?? []) {
          if (part.share === part.one.share) continue;
          part.share = part.one.share;
          for (const { hinge, shut, open } of part.hinges) {
            hinge.rotation.y = shut + (open - shut) * part.share;
            hinge.updateMatrixWorld(true);
          }
        }
        for (const part of made?.parts ?? []) {
          if (part.flap) {
            // Pushed away from the side she comes from.
            const turned = (part.one.flap ?? 0) * FLAP * (opensInward(part.one.door) ? 1 : -1);
            if (part.flap.rotation.y !== turned) { part.flap.rotation.y = turned; part.flap.updateMatrixWorld(true); }
          }
          if (part.share === part.one.share) continue;
          part.share = part.one.share;
          // The bar goes up first, then the door swings, out of the way into the side it was opened from.
          const lift = Math.min(1, part.share * 3);
          const swing = Math.max(0, (part.share - 1 / 3) * 1.5);
          part.bar.position.y = part.one.door.at[2] + part.one.door.high * BAR.at + lift * BAR.lift;
          part.bar.visible = lift < 1 && part.one.door.lock !== 'key' && part.rooms.some((room) => inSight.has(room));
          const k = Math.min(1, swing);
          for (const { hinge, shut, open } of part.leaves) {
            hinge.position.set(shut.x + (open.x - shut.x) * k, hinge.position.y, -(shut.y + (open.y - shut.y) * k));
            hinge.rotation.y = shut.turn + (open.turn - shut.turn) * k;
            hinge.updateMatrixWorld(true);
          }
          if (part.glow) part.glow.visible = k === 0;
          part.bar.updateMatrixWorld(true);
        }
      },
      dispose() {
        clear();
        unhang();
        unshutter();
        for (const own of [brass, keyhole, board, carried, shine]) own.dispose();
        timber.dispose();
        iron.dispose();
        pale.dispose();
        warm.dispose();
      },
    };
  },
});

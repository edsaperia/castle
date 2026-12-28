// How Mouse's clockwork is drawn as part of the castle's clock (`clockTrain.ts`): the plate, its pegs, the leather beside
// it, and each cog on its peg or on the leather, in the clock's own metals. While Mouse is at it, she draws it (`cogs/view.ts`).
import * as THREE from 'three';
import { BOARD, LIES, MIDDLE, SIZES, TEETH, THICK, TRAY, UNIT } from '../../minigames/cogs/measures';
import { anglesOf, looseAt, turningOf, wheelsOf } from '../../minigames/cogs/works';
import { joined, METAL, tinted, toothed } from '../../props/machineParts';
import { box } from '../../props/parts';
import { trainOf } from './clockTrain';
import { WORKED, type DrawPart } from './drawn';

/** A metal for each size of cog, near to those that Mouse sees close to. */
const COPPERS = [0xb87352, METAL.steel, 0x8a5f4e, 0x6f7c8c, 0xd08a62] as const;
const LEATHER = 0x4f3524;

const peg = (x: number, y: number, long: number) => tinted(new THREE.CylinderGeometry(0.11, 0.13, long, 10).rotateX(Math.PI / 2).translate(x, y, long / 2), METAL.brass);
const cogOf = (size: number, colour: number) => joined([tinted(toothed(size, Math.round(size * TEETH), THICK), colour), tinted(new THREE.CylinderGeometry(size * 0.16, size * 0.16, THICK * 1.8, 12).rotateX(Math.PI / 2).translate(0, 0, THICK * 0.9), METAL.iron)]);

export const train: DrawPart = (part) => {
  const own = trainOf(part);
  const { works } = own;
  const object = new THREE.Group();
  const flat = new THREE.Group();
  flat.rotation.x = -Math.PI / 2;
  flat.position.set(-MIDDLE.x * UNIT, 0, MIDDLE.y * UNIT);
  flat.scale.setScalar(UNIT);
  object.add(flat);
  const put = (geometry: THREE.BufferGeometry, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, WORKED);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    flat.add(mesh);
    return mesh;
  };
  put(joined([
    tinted(box(BOARD.wide, BOARD.high, LIES.plate, BOARD.wide / 2, BOARD.high / 2, LIES.plate / 2), METAL.iron),
    tinted(box(TRAY.to - TRAY.from, BOARD.high, LIES.plate * 0.6, (TRAY.from + TRAY.to) / 2, BOARD.high / 2, LIES.plate * 0.3), LEATHER),
    ...works.pegs.map(({ x, y }) => peg(x, y, LIES.cog)),
  ]));
  const fixed = [works.drive, ...works.goals].map(({ size, x, y }, k) => put(cogOf(size, k ? METAL.gilt : 0x9fb0c4), x, y, LIES.cog));
  const homes = looseAt(works.cogs)!;
  const loose = works.cogs.map((size) => put(cogOf(size, COPPERS[SIZES.findIndex((one) => one === size)])));
  return {
    object,
    // The wheel that drives goes on while the rest lies about.
    follows: (run) => (own.isPlayed ? 'played' : `${run.movedOf(part.by![0])} ${own.placed.join()}`),
    show(_, run) {
      object.visible = !own.isPlayed;
      const wheels = wheelsOf(works, own.placed);
      const angles = anglesOf(wheels, turningOf(works, own.placed), run.movedOf(part.by![0]), wheels.map(() => 0));
      fixed.forEach((mesh, k) => { mesh.rotation.z = angles[k]; });
      loose.forEach((mesh, cog) => {
        const at = own.placed[cog];
        const { x, y } = at === undefined ? homes[cog] : works.pegs[at];
        mesh.position.set(x, y, at === undefined ? LIES.plate * 0.7 : LIES.cog);
        mesh.rotation.z = at === undefined ? 0 : angles[wheels.findIndex((wheel) => wheel.cog === cog)];
      });
    },
  };
};

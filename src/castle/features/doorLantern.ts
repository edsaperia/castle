// The lantern before the door of the family's vault (`src/castle/doorLantern.ts`): there and burning once Bat has set it down.
import * as THREE from 'three';
import { lanternFrame, lanternGlass } from '../../props/shotTargets';
import { lightInRoom } from '../castleLight';
import { DOOR_LANTERN, isLanternDown, lanternPlace, type LanternPlace } from '../doorLantern';
import { feature } from '../feature';

declare module '../feature' {
  interface Made { doorLantern: LanternPlace | undefined }
}

/** Only its own light is within so much of it. */
const ITS_OWN = 0.05;

export const doorLantern = feature({
  name: 'doorLantern',
  make: ({ storeys, made: { doors } }) => lanternPlace({ storeys, doors }),
  lights: (own) => (own ? [{ room: own.room, light: [...own.at, own.base + DOOR_LANTERN.lightAt] as const, strength: DOOR_LANTERN.strength, reach: DOOR_LANTERN.reach }] : []),

  view: ({ materials: { light } }) => ({ castle: { dressed, snuffed } }) => {
    const own = dressed.doorLantern;
    if (!own) return {};
    const { room, at: [x, y], base } = own;
    const { up, radius } = DOOR_LANTERN;
    const object = new THREE.Group();
    object.name = 'Lantern before the vault';
    const iron = new THREE.MeshLambertMaterial({ vertexColors: true });
    const glass = new THREE.MeshBasicMaterial({ color: 0xffc56a, fog: false });
    const frame = new THREE.Group().add(new THREE.Mesh(lanternFrame(radius), iron));
    lightInRoom(frame, light, dressed.roomNumbers.get(room)!, 0.15);
    object.add(frame, new THREE.Mesh(lanternGlass(radius), glass));
    object.position.set(x, base + up, -y);
    object.visible = false;
    let isSeen = false;
    const show = () => {
      const isDown = isLanternDown(dressed);
      snuffed.burn(room, x, y, ITS_OWN, isDown ? 1 : 0);
      object.visible = isDown && isSeen;
    };
    show();
    return {
      object,
      showFor({ rooms }) { isSeen = rooms.has(room); show(); },
      move: show,
      dispose() {
        object.traverse((part) => { if (part instanceof THREE.Mesh) part.geometry.dispose(); });
        iron.dispose();
        glass.dispose();
      },
    };
  },
});

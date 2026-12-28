// The drawing of the long shot put together (#276, docs/LONG_SHOT.md): the lute on its back, seen from straight above,
// with chalk round the places in its straps, and the skis, the line and the bottle about it as they were carried. When
// all three are home the crossbow is whole, and Fox slides the umbrella in along the neck as the run's bolt goes back.
// It reads the run, and changes nothing in it.
import * as THREE from 'three';
import { lightByCarried } from '../../../castle/carriedLight';
import { bottleShape, lineShape, longShotShape, luteOnItsBack, skisSideBySide, umbrellaInStock } from '../../../props/longShot';
import { band } from '../../../props/lockWorks';
import { metres } from '../../../scale';
import type { MinigameStage } from '../../stage';
import { CROSSBOW_PIECES, CROSSBOW_SQUARE, LUTE_ON_GRID, type CrossbowPiece } from './puzzle';
import { outlineOf, type At } from '../cut';
import type { FitRun } from '../fit';
import { PICTURE } from '../measures';

export interface CrossbowView { draw(run: FitRun): void; dispose(): void }

/** Where it lies: the middle of the picture on the roof, and the way Mouse faces it, as a yaw. */
export interface CrossbowPlace { readonly at: { readonly x: number; readonly y: number; readonly z: number }; readonly yaw: number }

/** How far the umbrella slides along the neck as Fox puts it in, in metres; and how high a piece in the paws is, in hands. */
const SLIDES = 0.9;
const HELD = 0.2;
/** How deep the lute's bowl is under its belly, in metres. */
const BOWL = 0.12;

/** Each piece flat on the roof, its middle where its shape's middle is: x right, y up, -z away from Fox. */
const PROPS: Readonly<Record<CrossbowPiece, () => THREE.BufferGeometry>> = {
  skis: skisSideBySide,
  line: lineShape,
  bottle: () => bottleShape().rotateX(Math.PI / 2).translate(0, metres(0.041), -metres(0.1675)),
};

/** Metres on the roof for one hand of the picture, so that a square is `CROSSBOW_SQUARE`. */
export const metresPerHand = (run: Pick<FitRun, 'square'>): number => CROSSBOW_SQUARE / run.square;

export function createCrossbowView(stage: MinigameStage, place: CrossbowPlace, run: FitRun): CrossbowView {
  const { puzzle: { hollow, pieces }, square, corner } = run;
  const perHand = metres(metresPerHand(run));
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const own = <T extends THREE.Material>(material: T) => { materials.push(material); return material; };
  const wood = own(lightByCarried(new THREE.MeshLambertMaterial({ vertexColors: true }), stage.carried));

  // On the roof, turned the way Mouse faces; the picture in that is in hands, x right, y away and z up.
  const onRoof = new THREE.Group();
  onRoof.position.set(place.at.x, place.at.y, place.at.z);
  onRoof.rotation.y = place.yaw;
  stage.group.add(onRoof);
  const picture = new THREE.Group();
  picture.rotation.x = -Math.PI / 2;
  picture.scale.setScalar(perHand);
  onRoof.add(picture);
  /** A prop, made in the drawing's units with y up and -z away, put into the picture. */
  const prop = (geometry: THREE.BufferGeometry, to: THREE.Object3D) => {
    geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, wood);
    mesh.rotation.x = Math.PI / 2;
    mesh.scale.setScalar(1 / perHand);
    mesh.castShadow = true;
    to.add(mesh);
    return mesh;
  };
  const inHands = ([x, y]: At): At => [corner.x + x * square, corner.y + y * square];

  // Dog's tarpaulin under it all, so that nothing is lost on the roof.
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(PICTURE.wide * 2 + 0.4, 2.3), own(lightByCarried(new THREE.MeshLambertMaterial({ color: 0x6b6a4a }), stage.carried)));
  geometries.push(sheet.geometry);
  sheet.position.z = 0.002;
  sheet.receiveShadow = true;
  picture.add(sheet);

  // The lute, its belly's middle on its squares, and chalk round each place in its straps.
  const { belly } = LUTE_ON_GRID;
  const luteAt = inHands([belly.x + belly.wide / 2, belly.y + belly.high / 2]);
  const lute = new THREE.Group();
  // On its back, on the bowl: the belly is so high off the roof.
  lute.position.set(luteAt[0], luteAt[1], metres(BOWL) / perHand);
  picture.add(lute);
  const alone = prop(luteOnItsBack(), lute);
  const whole = new THREE.Group();
  whole.visible = false;
  lute.add(whole);
  prop(longShotShape(0, 3), whole);
  const umbrella = new THREE.Group();
  whole.add(umbrella);
  // Along the neck, where it rests until Dog winds the string back to it.
  prop(umbrellaInStock(1), umbrella);
  const chalk = own(new THREE.MeshBasicMaterial({ color: 0xe9e2cf, transparent: true, opacity: 0.8, depthWrite: false }));
  const chalked = new THREE.Group();
  picture.add(chalked);
  for (const line of outlineOf(hollow) ?? []) {
    const geometry = band(line.map(inHands), 0.018, 0.004);
    geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, chalk);
    mesh.position.z = 0.004;
    chalked.add(mesh);
  }

  // The pieces, each turning about its own middle.
  const drawn = pieces.map((_, i) => {
    const group = new THREE.Group();
    picture.add(group);
    prop(PROPS[CROSSBOW_PIECES[i]](), group);
    return group;
  });

  return {
    draw(now) {
      const isWhole = now.homes === pieces.length;
      alone.visible = !isWhole;
      whole.visible = isWhole;
      chalked.visible = !isWhole;
      now.pieces.forEach(({ at, turn, short, isHeld }, i) => {
        const group = drawn[i];
        group.visible = !isWhole;
        group.position.set(at.x, at.y, isHeld ? HELD : 0.01);
        group.rotation.z = (-(turn - short) * Math.PI) / 2;
      });
      // Fox slides the umbrella in from behind, along the neck, as the lock's bolt would go back.
      umbrella.visible = now.bolt > 0;
      umbrella.position.y = (-(1 - now.bolt) * metres(SLIDES)) / perHand;
    },
    dispose() {
      stage.group.remove(onRoof);
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
    },
  };
}

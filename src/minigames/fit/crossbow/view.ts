// The drawing of the long shot put together (#276, docs/LONG_SHOT.md), seen from behind Mouse's shoulder: the lute on its
// back on a cloth whose corner lifts in the wind, by a lantern's light, with its straps, hook and cradle, and the pieces
// about it as they were carried. A ski that goes into its strap springs out to its own side; once both are in and the
// line is on its hook, the line runs from tip to tip as a string; as Dog winds, the skis bend into a bow; and Fox slides
// the umbrella in along the neck. It reads the run and the page's own `Shown`, and changes nothing in either.
import * as THREE from 'three';
import { lightByCarried } from '../../../castle/carriedLight';
import { bendOf, bottleInCradle, bottleShape, lineShape, luteFittings, luteOnItsBack, nutOf, oneSkiShape, skiPlace, skiTip, umbrellaInStock } from '../../../props/longShot';
import { metres } from '../../../scale';
import type { MinigameStage } from '../../stage';
import type { FitRun } from '../fit';
import { PICTURE } from '../measures';
import { CROSSBOW_PIECES, CROSSBOW_SQUARE, LUTE_MIDDLE, type CrossbowPiece } from './puzzle';

/** What the page has made so besides the run: how far Dog has wound it, from 0 to 1, and how far the umbrella is in. */
export interface Shown { readonly wound: number; readonly bolt: number; /** Whether the eye is looking through the bottle. */ readonly isThroughGlass?: boolean }
export interface CrossbowView { draw(run: FitRun, shown: Shown): void; dispose(): void }

/** Where it lies: the middle of the picture on the roof, and the way Mouse faces it, as a yaw. */
export interface CrossbowPlace { readonly at: { readonly x: number; readonly y: number; readonly z: number }; readonly yaw: number }

/** How far the umbrella slides along the neck as Fox puts it in, and how deep the lute's bowl is under its belly, in metres. */
const SLIDES = 0.9;
export const BOWL = 0.12;
/** How high a piece in the paws is, in hands; and how long a piece takes to spring to its place, in seconds. */
const HELD = 0.12;
const SPRINGS = 0.18;
/** A piece let go where it does not go shows its place for so long after, in seconds. */
const GHOST_AFTER = 1.5;
/** The cloth's corner that the wind lifts: how high, at most, in hands, and how fast. */
const WIND = { high: 0.16, pace: 2.3 } as const;
/** The eye that looks through the bottle, at its neck: metres to the right of the belly's middle, behind it, and over the belly, clear of the cradle's forks. */
export const GLASS_EYE = { x: 0.075, behind: 0.5, high: 0.17 } as const;

/** Metres on the roof for one hand of the picture, so that a square of the puzzle is `CROSSBOW_SQUARE`. */
export const metresPerHand = (run: Pick<FitRun, 'square'>): number => CROSSBOW_SQUARE / run.square;
/** The lute's belly's middle in the picture, in hands. */
export const luteInPicture = ({ corner, square }: Pick<FitRun, 'corner' | 'square'>) => ({ x: corner.x + LUTE_MIDDLE.x * square, y: corner.y + LUTE_MIDDLE.y * square });

/** Each piece loose, flat on the roof, its middle at the origin: x right, y up, -z away from Fox. */
const LOOSE: Readonly<Record<CrossbowPiece, () => THREE.BufferGeometry>> = {
  'left ski': () => oneSkiShape().rotateY(Math.PI / 2),
  'right ski': () => oneSkiShape().rotateY(-Math.PI / 2),
  line: lineShape,
  bottle: () => bottleShape().rotateX(Math.PI / 2).translate(0, metres(0.041), -metres(0.1675)),
};
const ease = (k: number) => { const t = Math.min(1, Math.max(0, k)); return t * t * (3 - 2 * t); };

export function createCrossbowView(stage: MinigameStage, place: CrossbowPlace, run: FitRun): CrossbowView {
  const { puzzle: { pieces } } = run;
  const perHand = metres(metresPerHand(run));
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const own = <T extends THREE.Material>(material: T) => { materials.push(material); return material; };
  const lit = (look: THREE.MeshLambertMaterialParameters) => own(lightByCarried(new THREE.MeshLambertMaterial(look), stage.carried));
  const wood = lit({ vertexColors: true });

  // On the roof, turned the way Mouse faces; the picture in that is in hands, x right, y away and z up.
  const onRoof = new THREE.Group();
  onRoof.position.set(place.at.x, place.at.y, place.at.z);
  onRoof.rotation.y = place.yaw;
  stage.group.add(onRoof);
  const picture = new THREE.Group();
  picture.rotation.x = -Math.PI / 2;
  picture.scale.setScalar(perHand);
  onRoof.add(picture);
  const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material, to: THREE.Object3D) => {
    geometries.push(geometry);
    const one = new THREE.Mesh(geometry, material);
    one.castShadow = true;
    to.add(one);
    return one;
  };
  /** A group in the picture whose own coordinates are the drawing's units, y up and -z away, as the props are made. */
  const inUnits = (to: THREE.Object3D) => {
    const group = new THREE.Group();
    group.rotation.x = Math.PI / 2;
    group.scale.setScalar(1 / perHand);
    to.add(group);
    return group;
  };

  // The cloth it lies on, filling the picture, its far right corner lifting in the wind.
  const clothShape = new THREE.PlaneGeometry(PICTURE.wide * 2 + 0.6, 2.6, 28, 14);
  const flat = Float32Array.from(clothShape.getAttribute('position').array);
  const cloth = mesh(clothShape, lit({ color: 0x8c8466, side: THREE.DoubleSide }), picture);
  cloth.position.z = 0.002;
  cloth.castShadow = false;
  cloth.receiveShadow = true;
  const [clothX, clothY] = [PICTURE.wide + 0.3, 1.3];
  // A lantern's light from beyond the foot of the picture, warm and low.
  const lantern = new THREE.PointLight(0xffb468, 2.2, metres(5), 1.4);
  lantern.position.set(-PICTURE.wide * 0.7, -1.2, 0.6);
  picture.add(lantern);

  // The lute on its back, on its bowl, with its straps, hook and cradle; and in its own frame, what is put on it.
  const lutePlace = luteInPicture(run);
  const lute = new THREE.Group();
  lute.position.set(lutePlace.x, lutePlace.y, metres(BOWL) / perHand);
  picture.add(lute);
  const frame = inUnits(lute);
  mesh(luteOnItsBack(), wood, frame);
  mesh(luteFittings(), wood, frame);

  /** Where a piece's squares are, in the lute's frame: metres to the right, and behind the belly's middle. */
  const footprint = (i: number) => {
    const { home, turned } = pieces[i];
    const middle = { x: home.x + turned[0].wide / 2, y: home.y + turned[0].high / 2 };
    return new THREE.Vector3(metres((middle.x - LUTE_MIDDLE.x) * CROSSBOW_SQUARE), 0, metres((LUTE_MIDDLE.y - middle.y) * CROSSBOW_SQUARE));
  };
  const skiSide = (name: CrossbowPiece) => (name === 'left ski' ? -1 : 1);

  // Each piece twice: loose in the picture, and at home on the lute.
  const ghostly = own(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.5, depthWrite: false, fog: false }));
  const drawn = CROSSBOW_PIECES.map((name, i) => {
    const loose = new THREE.Group();
    picture.add(loose);
    mesh(LOOSE[name](), wood, inUnits(loose));
    const shape = name === 'bottle' ? bottleInCradle() : name === 'line' ? lineShape().scale(0.55, 0.55, 0.55) : oneSkiShape();
    const home = mesh(shape, wood, frame);
    home.matrixAutoUpdate = false;
    // While it is in the paws, it shows faintly where it goes: what is being made, and this piece's part in it.
    const ghost = new THREE.Mesh(shape, ghostly);
    ghost.matrixAutoUpdate = false;
    ghost.visible = false;
    frame.add(ghost);
    return { name, loose, home, ghost, from: footprint(i), k: 0 };
  });
  /** Where each piece is at home, unmoved. */
  const homeMatrix = (name: CrossbowPiece, bend: number) => {
    if (name === 'left ski' || name === 'right ski') return skiPlace(skiSide(name), bend);
    if (name === 'line') return new THREE.Matrix4().makeTranslation(0, metres(0.03), metres(0.72));
    return new THREE.Matrix4();
  };
  const homeMiddle = (name: CrossbowPiece) => {
    if (name === 'left ski' || name === 'right ski') return new THREE.Vector3().setFromMatrixPosition(skiPlace(skiSide(name)));
    if (name === 'line') return new THREE.Vector3(0, 0, metres(0.72));
    return new THREE.Vector3(metres(0.075), 0, metres(0.2875));
  };

  // The string: two lengths, each a thin rod from a ski's tip to the nut, set afresh each picture.
  const stringMaterial = lit({ color: 0xd2c098 });
  const strings = [-1, 1].map(() => {
    const one = mesh(new THREE.CylinderGeometry(metres(0.0045), metres(0.0045), 1, 4).translate(0, 0.5, 0), stringMaterial, frame);
    one.visible = false;
    return one;
  });
  const lay = (one: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3) => {
    one.position.copy(from);
    one.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
    one.scale.set(1, from.distanceTo(to), 1);
  };

  // Looking through the bottle: the bottle itself is not drawn, and its glass rings the view, 0.2 m before the eye at its
  // neck, so that three quarters of the picture's height is seen through it, tinted a little green.
  const glassAt = new THREE.Vector3(metres(GLASS_EYE.x), metres(GLASS_EYE.high), metres(GLASS_EYE.behind - 0.2));
  const inner = metres(0.2 * Math.tan(Math.PI / 6) * 0.75);
  // In a frame of its own, for the lute and all on it are not drawn while one looks: the circle is dark but for what lies
  // beyond, the river and the far bank.
  const glassFrame = inUnits(lute);
  const ring = mesh(new THREE.RingGeometry(inner, inner * 8, 40), own(new THREE.MeshBasicMaterial({ color: 0x0d2414, side: THREE.DoubleSide, fog: false })), glassFrame);
  const tint = mesh(new THREE.CircleGeometry(inner, 40), own(new THREE.MeshBasicMaterial({ color: 0x3f8a4c, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, fog: false })), glassFrame);
  for (const one of [ring, tint]) {
    one.position.copy(glassAt);
    one.visible = false;
    one.castShadow = false;
    one.renderOrder = 10;
  }

  // The umbrella, along the neck, to be slid in from behind.
  const umbrella = mesh(umbrellaInStock(1), wood, frame);

  let last: number | undefined;
  return {
    draw(now, { wound, bolt, isThroughGlass = false }) {
      ring.visible = tint.visible = isThroughGlass;
      frame.visible = !isThroughGlass;
      const seconds = last === undefined ? 0 : Math.max(0, now.time - last);
      last = now.time;
      // The wind in the cloth's corner.
      const position = clothShape.getAttribute('position') as THREE.BufferAttribute;
      const gust = 0.5 + 0.5 * Math.sin(now.time * WIND.pace) * Math.sin(now.time * WIND.pace * 0.37 + 1);
      for (let v = 0; v < position.count; v++) {
        const [x, y] = [flat[v * 3], flat[v * 3 + 1]];
        const near = Math.max(0, 1 - Math.hypot(x - clothX, y - clothY) / 0.9);
        position.setZ(v, near * near * WIND.high * gust);
      }
      position.needsUpdate = true;

      const isHome = (i: number) => now.pieces[i].slot !== undefined && !now.pieces[i].isHeld;
      const skisIn = isHome(0) && isHome(1);
      const isStrung = skisIn && isHome(2);
      const bend = isStrung ? bendOf(wound) : 0;
      now.pieces.forEach(({ at, turn, short, isHeld }, i) => {
        const piece = drawn[i];
        piece.k = isHome(i) ? Math.min(1, piece.k + seconds / SPRINGS) : 0;
        piece.loose.visible = piece.k === 0;
        piece.loose.position.set(at.x, at.y, isHeld ? HELD : 0.01);
        piece.loose.rotation.z = (-(turn - short) * Math.PI) / 2;
        // At home it springs from over its squares to its place: a ski out to its own side.
        const { home } = piece;
        home.visible = piece.k > 0 && !(piece.name === 'line' && isStrung);
        const off = piece.from.clone().sub(homeMiddle(piece.name)).multiplyScalar(1 - ease(piece.k));
        home.matrix.copy(new THREE.Matrix4().makeTranslation(off.x, off.y, off.z).multiply(homeMatrix(piece.name, bend)));
        // And for a moment after it was let go where it does not go, or turned wrong, which shows the way round it goes.
        const slipped = now.happenings.some(({ kind, piece: which, at: when }) => (kind === 'slips' || kind === 'turned wrong') && which === i && now.time - when < GHOST_AFTER);
        piece.ghost.visible = (isHeld || slipped) && piece.k === 0;
        if (piece.ghost.visible) piece.ghost.matrix.copy(homeMatrix(piece.name, bend));
      });
      // Strung, the line runs from tip to tip by the nut, and comes back with the nut as Dog winds.
      const nut = nutOf(wound);
      strings.forEach((one, k) => {
        one.visible = isStrung;
        if (isStrung) lay(one, skiTip(k === 0 ? -1 : 1, bend), nut);
      });
      umbrella.visible = bolt > 0;
      umbrella.position.z = (1 - ease(bolt)) * metres(SLIDES);
    },
    dispose() {
      stage.group.remove(onRoof);
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
    },
  };
}

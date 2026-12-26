import * as THREE from 'three';
import { surfaceMaterial, type MaterialLibrary } from '../materials/library';
import { altarpiecePictures } from '../materials/paintings';
import { ALTARPIECE, fitAltarpiece, paintingPixels } from '../paintingFitting';
import type { Contact } from './contactShadow';
import { frameGeometry } from './furnishings';
import { box, Parts } from './parts';

export interface AltarpieceOptions {
  seed?: number;
  /** How far the panels stand out from the wall. */
  depth?: number;
  /** How far the wings are opened towards the room, in radians: 0 is flat to the wall. */
  open?: number;
}

/**
 * An altarpiece of three gilt-framed panels on a low base, the largest that fits the space over an altar: the middle
 * twice as wide as each wing, the wings turned a little towards the room on their hinges. Its back is at z = 0, for the
 * wall, and its foot at height 0, to stand on the altar. Nothing if not even the smallest fits.
 */
export function altarpiece(library: MaterialLibrary, space: { width: number; height: number }, { seed = library.seed, depth = 0.03, open = 0.3 }: AltarpieceOptions = {}): THREE.Group | undefined {
  const fit = fitAltarpiece(space);
  if (!fit) return undefined;
  const { wing } = fit;
  const frame = wing * ALTARPIECE.frame;
  const tall = wing * ALTARPIECE.tall + frame * 2;
  const [wingWidth, middleWidth] = [wing + frame * 2, wing * 2 + frame * 2];
  const parts = new Parts(library);
  const [left, middle, right] = altarpiecePictures(seed, wing / (wing * ALTARPIECE.tall), (wing * 2) / (wing * ALTARPIECE.tall), paintingPixels(wing * ALTARPIECE.tall));
  // The base, as wide as the panels with the wings flat.
  parts.add('Gilding', box(fit.width, ALTARPIECE.base, depth * 2.2, 0, ALTARPIECE.base / 2, depth * 1.1));
  const panel = (width: number, picture: typeof left, move: THREE.Matrix4) => {
    const border = frame / Math.min(width, tall);
    const geometry = frameGeometry(width, tall, depth, border * Math.min(width, tall), 'Gilt');
    parts.add('Gilding', geometry.applyMatrix4(move));
    parts.addWith(surfaceMaterial(picture), new THREE.PlaneGeometry(width - frame * 2, tall - frame * 2).translate(0, tall / 2, depth * 0.3).applyMatrix4(move));
  };
  const lift = new THREE.Matrix4().makeTranslation(0, ALTARPIECE.base, depth * 0.2);
  panel(middleWidth, middle, lift);
  for (const side of [-1, 1]) {
    // Each wing hangs from the middle panel's edge, and turns about it towards the room.
    const hinge = side * (middleWidth / 2);
    const move = new THREE.Matrix4().makeTranslation(hinge, ALTARPIECE.base, depth * 0.2)
      .multiply(new THREE.Matrix4().makeRotationY(-side * open))
      .multiply(new THREE.Matrix4().makeTranslation(side * (wingWidth / 2), 0, 0));
    panel(wingWidth, side < 0 ? left : right, move);
  }
  const group = parts.build('Altarpiece');
  group.userData.contact = { on: 'wall', width: fit.width, height: fit.height, middle: [0, fit.height / 2], spread: depth * 3 } satisfies Contact;
  return group;
}

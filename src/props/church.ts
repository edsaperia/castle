// The furniture of a chapel: its altar with the frontal, cross, candlesticks and painted triptych over it, its pews, its
// pulpit with a sounding board, its font, and a tomb with an effigy on it. Each stands with its front towards +z and its
// foot at height 0, its back at z = 0 if it stands against a wall, or its middle there if it stands free.
import * as THREE from 'three';
import { surfaceMaterial, type MaterialLibrary } from '../materials/library';
import { portraitPicture } from '../materials/pictures';
import { metres } from '../scale';
import { box, Parts, post, turned } from './parts';
import { shared } from './shared';

/** The colours of an altar's frontal, by the season of the church's year. */
export const FRONTALS = { Red: 0x7a1f1f, Green: 0x2f5a32, Violet: 0x4a2a5e, White: 0xe8e0cc } as const;
export type FrontalColour = keyof typeof FRONTALS;

const cloth = (library: MaterialLibrary, colour: FrontalColour) =>
  shared(library, `frontal ${colour}`, () => new THREE.MeshStandardMaterial({ name: `${colour} frontal`, color: FRONTALS[colour], roughness: 0.95 }));

/** How large each piece is, in units. */
export const CHURCH = {
  altar: { width: metres(2.2), depth: metres(0.9), height: metres(1.0) },
  /** The triptych over an altar, open: its middle panel twice as wide as each wing. */
  triptych: { width: metres(2.0), height: metres(1.5) },
  pew: { width: metres(2.4), depth: metres(0.75), height: metres(1.0) },
  pulpit: { width: metres(1.2), depth: metres(1.2), height: metres(3.6) },
  font: { width: metres(0.9), depth: metres(0.9), height: metres(1.5) },
  tomb: { width: metres(2.2), depth: metres(1.0), height: metres(0.95) },
};

/** The altar against the east wall: a stone table with a frontal, a cross and two candlesticks, and a painted triptych standing over its back. */
export function altar(library: MaterialLibrary, { colour = 'Red' as FrontalColour, seed = library.seed } = {}): THREE.Group {
  const parts = new Parts(library);
  const { width, depth, height } = CHURCH.altar;
  const slab = metres(0.1);
  parts.add('Carved stone', box(width * 0.92, height - slab, depth * 0.85, 0, (height - slab) / 2, depth / 2));
  parts.add('Carved stone', box(width, slab, depth, 0, height - slab / 2, depth / 2));
  // The frontal hangs over the front, with a deeper band at its top.
  parts.addWith(cloth(library, colour), box(width * 0.9, height - slab - metres(0.04), metres(0.02), 0, (height - slab) / 2 + metres(0.02), depth * 0.925 + metres(0.01)));
  parts.add('Gilding', box(width * 0.9, metres(0.12), metres(0.025), 0, height - slab - metres(0.08), depth * 0.925 + metres(0.02)));
  // The cross in the middle, on a stepped foot, and a candlestick to each side.
  const top = height;
  parts.add('Gilding', box(metres(0.22), metres(0.06), metres(0.14), 0, top + metres(0.03), depth * 0.35));
  parts.add('Gilding', box(metres(0.05), metres(0.62), metres(0.04), 0, top + metres(0.37), depth * 0.35));
  parts.add('Gilding', box(metres(0.32), metres(0.05), metres(0.04), 0, top + metres(0.5), depth * 0.35));
  for (const side of [-1, 1]) {
    const x = side * width * 0.32;
    parts.add('Gilding', turned([[metres(0.09), 0], [metres(0.09), metres(0.03)], [metres(0.025), metres(0.08)], [metres(0.02), metres(0.38)], [metres(0.05), metres(0.42)], [metres(0.05), metres(0.45)], [0, metres(0.45)]], x, top, depth * 0.35, 10));
    parts.addWith(shared(library, 'candle wax', () => new THREE.MeshStandardMaterial({ name: 'Candle wax', color: 0xf2ead2, roughness: 0.7 })), post(metres(0.022), metres(0.3), x, top + metres(0.45), depth * 0.35));
  }
  // The triptych stands behind, on a gilded shelf.
  const { width: across, height: high } = CHURCH.triptych;
  const foot = top + metres(0.08);
  parts.add('Gilding', box(across + metres(0.1), metres(0.08), metres(0.16), 0, top + metres(0.04), metres(0.1)));
  const panels: [number, number][] = [[-across * 3 / 8, across / 4], [0, across / 2], [across * 3 / 8, across / 4]];
  panels.forEach(([x, w], i) => {
    const h = i === 1 ? high : high * 0.8;
    parts.add('Gilding', box(w, h, metres(0.06), x, foot + h / 2, metres(0.05)));
    // A pointed gable over each panel.
    const gable = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x - w / 2, foot + h, metres(0.081)), new THREE.Vector3(x + w / 2, foot + h, metres(0.081)), new THREE.Vector3(x, foot + h + w * 0.45, metres(0.081))]);
    gable.computeVertexNormals();
    parts.add('Gilding', gable);
    const inner = [w - metres(0.12), h - metres(0.12)] as const;
    const surface = portraitPicture(seed * 3 + i, inner[0] / inner[1]);
    parts.addWith(surfaceMaterial(surface), new THREE.PlaneGeometry(...inner).translate(x, foot + h / 2, metres(0.082)));
  });
  const group = parts.build('Altar');
  return group;
}

/** A pew: a bench with a back and a carved end at each side, for people facing +z. */
export function pew(library: MaterialLibrary, { width = CHURCH.pew.width, isStall = false } = {}): THREE.Group {
  const parts = new Parts(library);
  const { depth, height } = CHURCH.pew;
  const seat = metres(0.45);
  const plank = metres(0.05);
  parts.add('Rough timber', box(width - plank * 2, plank, depth * 0.55, 0, seat, depth * 0.55));
  parts.add('Rough timber', box(width - plank * 2, height - seat, plank, 0, seat + (height - seat) / 2, depth * 0.22));
  // A book-board along the back, for the pew behind.
  parts.add('Rough timber', box(width - plank * 2, plank, metres(0.18), 0, height - metres(0.15), depth * 0.12));
  // Ends rising to a carved poppy-head on a stall, a rounded top on a pew.
  for (const side of [-1, 1]) {
    const x = side * (width / 2 - plank / 2);
    parts.add('Rough timber', box(plank, height, depth, x, height / 2, depth / 2));
    if (isStall) parts.add('Rough timber', turned([[0, 0], [metres(0.07), metres(0.04)], [metres(0.09), metres(0.12)], [metres(0.05), metres(0.2)], [0, metres(0.24)]], x, height, depth * 0.3, 6));
    else parts.add('Rough timber', new THREE.CylinderGeometry(depth / 2, depth / 2, plank, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI / 2).translate(x, height, depth / 2));
  }
  return parts.build(isStall ? 'Choir stall' : 'Pew');
}

/** A pulpit: a six-sided timber drum on a stem with steps up its back, and a sounding board over it on a back board. */
export function pulpit(library: MaterialLibrary): THREE.Group {
  const parts = new Parts(library);
  const { width, height } = CHURCH.pulpit;
  const r = width / 2;
  const [floor, rim] = [metres(1.5), metres(2.55)];
  parts.add('Carved stone', turned([[r * 0.5, 0], [r * 0.5, metres(0.2)], [r * 0.3, metres(0.35)], [r * 0.25, floor - metres(0.35)], [r * 0.9, floor - metres(0.05)], [r, floor], [0, floor]], 0, 0, r, 6));
  parts.add('Rough timber', turned([[r, floor], [r, rim], [r * 1.06, rim + metres(0.04)], [r * 1.06, rim + metres(0.09)], [r * 0.95, rim + metres(0.09)]], 0, 0, r, 6));
  // The back board at the wall and the sounding board over the drum.
  parts.add('Rough timber', box(width * 0.5, height - rim, metres(0.06), 0, rim + (height - rim) / 2, metres(0.03)));
  parts.add('Rough timber', turned([[0, height], [r * 1.2, height], [r * 1.2, height - metres(0.1)], [r * 0.9, height - metres(0.16)], [0, height - metres(0.16)]], 0, 0, r, 6));
  parts.add('Gilding', turned([[metres(0.06), height], [0, height + metres(0.3)]], 0, 0, r, 6));
  // Steps up beside it.
  for (let k = 0; k < 6; k++) {
    const h = (floor / 6) * (k + 1);
    parts.add('Carved stone', box(metres(0.4), h, metres(0.2), r + metres(0.2), h / 2, r * 2 - metres(0.1) - k * metres(0.18)));
  }
  return parts.build('Pulpit');
}

/** A font: an eight-sided stone bowl on a stem and a broad step, with a timber cover and its spire. */
export function font(library: MaterialLibrary): THREE.Group {
  const parts = new Parts(library);
  const { width, height } = CHURCH.font;
  const r = width / 2;
  const bowl = metres(1.0);
  parts.add('Carved stone', turned([[r * 1.1, 0], [r * 1.1, metres(0.15)], [r * 0.45, metres(0.15)], [r * 0.4, metres(0.25)], [r * 0.35, metres(0.6)], [r * 0.95, metres(0.72)], [r, bowl], [r * 0.85, bowl], [r * 0.85, bowl - metres(0.1)], [0, bowl - metres(0.1)]], 0, 0, 0, 8));
  parts.add('Rough timber', turned([[r * 0.95, bowl], [r * 0.95, bowl + metres(0.08)], [r * 0.5, bowl + metres(0.14)], [0, height]], 0, 0, 0, 8));
  parts.add('Gilding', turned([[metres(0.04), height - metres(0.05)], [metres(0.05), height], [0, height + metres(0.08)]], 0, 0, 0, 8));
  return parts.build('Font');
}

/** A tomb chest against a wall, with a stone effigy lying on it, hands joined, its head on a cushion. */
export function tomb(library: MaterialLibrary): THREE.Group {
  const parts = new Parts(library);
  const { width, depth, height } = CHURCH.tomb;
  const chest = height - metres(0.35);
  parts.add('Carved stone', box(width, chest - metres(0.08), depth * 0.92, 0, (chest - metres(0.08)) / 2, depth / 2));
  parts.add('Carved stone', box(width + metres(0.06), metres(0.08), depth, 0, chest - metres(0.04), depth / 2));
  // Blind arcading along its front.
  for (let k = 0; k < 4; k++) parts.add('Carved stone', box(metres(0.06), chest * 0.6, metres(0.03), -width / 2 + (width / 4) * (k + 0.5), chest * 0.42, depth * 0.96 + metres(0.01)));
  // The effigy: body, head on a cushion, joined hands and feet against a little beast.
  const lying = (w: number, h: number, l: number, along: number) => box(l, h, w, along, chest + h / 2, depth / 2);
  parts.add('Carved stone', lying(metres(0.5), metres(0.22), metres(1.5), metres(0.05)));
  parts.add('Carved stone', lying(metres(0.45), metres(0.1), metres(0.35), -width / 2 + metres(0.3)));
  parts.add('Carved stone', new THREE.SphereGeometry(metres(0.13), 8, 6).translate(-width / 2 + metres(0.35), chest + metres(0.24), depth / 2));
  parts.add('Carved stone', box(metres(0.08), metres(0.22), metres(0.1), -metres(0.15), chest + metres(0.3), depth / 2));
  parts.add('Carved stone', box(metres(0.3), metres(0.2), metres(0.32), width / 2 - metres(0.25), chest + metres(0.1), depth / 2));
  return parts.build('Tomb');
}

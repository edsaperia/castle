// The open window that a heist's climber comes in by (docs/MINIGAMES.md, *The climb*): its casements folded back against
// the wall, a curtain that the wind draws out over the sill, and the room's warm light round it, to be seen from the
// ground. `climbWindow.ts` chooses where it is. The windows at the ends of a ledge (`ledges.ts`) stand open too, with no curtain.
import * as THREE from 'three';
import { direction, leftOf } from '../../architecture/plan';
import { metres } from '../../scale';
import type { CastleWindow, DressedCastle } from '../dressCastle';
import { feature } from '../feature';
import { holeLine } from '../halfWall';
import { HALF_WALL } from '../measures';
import { springingOf } from '../openWindow';

/** Where its glass would be: its middle in plan, the way it faces, and its size. */
interface OpenPane { at: readonly [number, number]; yaw: number; width: number; foot: number; top: number }

declare module '../feature' {
  interface Made { 'open window': readonly OpenPane[] }
}

/** The casements, in grid units: how thick their frames are, how wide, and how far they are open, in radians: flat against the wall by a ledge, for whoever goes along it. */
const CASEMENT = { thick: metres(0.05), frame: metres(0.07), open: 2.35, flat: 3.08, lattice: 3 } as const;
/** The curtain: its rows and columns, and how far out of the window it is drawn. */
const CURTAIN = { across: 16, down: 14, out: metres(0.75), share: 0.42 } as const;
const FOLDS = 19;
/** How far the light round it is seen on the wall, and how strong it is by night and at noon: no stronger, for the lantern beside it to show the stone. */
const GLOW = { reach: metres(4.6), night: 0.4, day: 0.2 } as const;
const WARM = 0xffb45e;

/** Turned and put so that x goes along the wall to the right as seen from outside, y up from the ground, and z out of the wall's middle. */
function placeOf({ storeys }: Pick<DressedCastle, 'storeys'>, { cell, side }: CastleWindow): Pick<OpenPane, 'at' | 'yaw'> {
  const { from, to } = storeys.cells.get(cell)!.sides[side];
  const [ix, iy] = leftOf(direction(from, to));
  return { at: [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2], yaw: Math.atan2(-ix, iy) };
}

/** The outline of half an arch, from its middle at x = 0 out to its jamb at `way` × half its width. */
function halfArch(window: CastleWindow, way: number, inset: number): THREE.Vector2[] {
  const { width, foot, top } = window;
  const line = holeLine(width, { width: width - 2 * inset, springing: springingOf(window) - foot, top: top - foot - inset, sill: inset }).map(([s, z]) => new THREE.Vector2(s - width / 2, z));
  const half = line.filter(({ x }) => x <= 1e-6);
  const own = [...half, new THREE.Vector2(-inset, inset)];
  own[own.length - 2].x = -inset;
  return way < 0 ? own : own.map(({ x, y }) => new THREE.Vector2(-x, y)).reverse();
}

/** One casement, hinged on its jamb at x = 0. */
function casement(window: CastleWindow, way: number, isFlat: boolean, frame: THREE.Material, pane: THREE.Material): THREE.Group {
  const outline = new THREE.Shape(halfArch(window, way, 0.004));
  outline.holes.push(new THREE.Path(halfArch(window, way, CASEMENT.frame).reverse()));
  const leaf = new THREE.Group();
  const toHinge = (-way * window.width) / 2;
  const wood = new THREE.ExtrudeGeometry(outline, { depth: CASEMENT.thick, bevelEnabled: false }).translate(toHinge, 0, -CASEMENT.thick / 2);
  leaf.add(new THREE.Mesh(wood, frame));
  leaf.add(new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(halfArch(window, way, CASEMENT.frame))).translate(toHinge, 0, 0), pane));
  // Its leads.
  const high = springingOf(window) - window.foot;
  for (let k = 1; k <= CASEMENT.lattice; k++) {
    leaf.add(new THREE.Mesh(new THREE.BoxGeometry(window.width / 2 - 2 * CASEMENT.frame, metres(0.025), metres(0.03)).translate(toHinge + (way * window.width) / 4, (high * k) / CASEMENT.lattice, 0), frame));
  }
  leaf.add(new THREE.Mesh(new THREE.BoxGeometry(metres(0.025), high, metres(0.03)).translate(toHinge + (way * window.width) / 4, high / 2 + CASEMENT.frame / 2, 0), frame));
  // Open outwards, and back.
  leaf.rotation.y = way * (isFlat ? CASEMENT.flat : CASEMENT.open);
  leaf.position.set((way * window.width) / 2, window.foot, HALF_WALL + CASEMENT.thick);
  return leaf;
}

/** The curtain's cloth, which `blow` moves: it hangs inside from the top of the window, and the wind draws it out over the sill. */
function curtain(window: CastleWindow, material: THREE.Material, wind: number) {
  const { width, foot, top } = window;
  const high = top - foot;
  const wide = width * CURTAIN.share;
  const geometry = new THREE.PlaneGeometry(1, 1, CURTAIN.across, CURTAIN.down);
  // Its folds are darker where they go in, and a gilded hem runs along its foot.
  const [plain, deep, hem] = [0xa83a32, 0x5d1a1c, 0xc79a4a].map((colour) => new THREE.Color(colour));
  const colours = Array.from({ length: (CURTAIN.across + 1) * (CURTAIN.down + 1) }, (_, i) => {
    const [across, down] = [(i % (CURTAIN.across + 1)) / CURTAIN.across, Math.floor(i / (CURTAIN.across + 1)) / CURTAIN.down];
    return (down > 0.9 ? hem : plain).clone().lerp(deep, down > 0.9 ? 0 : 0.5 - 0.5 * Math.sin(across * FOLDS)).toArray();
  });
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours.flat(), 3));
  const places = geometry.getAttribute('position') as THREE.BufferAttribute;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'Curtain';
  mesh.frustumCulled = false;
  /** `near` is from 0 to 1 as one comes close: it is drawn aside, out of the way of whoever comes in. */
  const blow = (seconds: number, near = 0) => {
    const gust = 0.55 + 0.45 * Math.min(1, wind * 1.6) + 0.12 * Math.sin(seconds * 0.9) + 0.08 * Math.sin(seconds * 2.3);
    for (let j = 0, i = 0; j <= CURTAIN.down; j++) {
      const down = j / CURTAIN.down;
      for (let k = 0; k <= CURTAIN.across; k++, i++) {
        const across = k / CURTAIN.across;
        // Folds that run down it, and waves that run out to its end.
        const fold = Math.sin(across * FOLDS) * metres(0.06);
        const wave = Math.sin(down * 7 - seconds * 3.4 + across * 1.7) * metres(0.13) * down * down;
        const out = -HALF_WALL - metres(0.06) + fold * (1 - down * 0.5) + (CURTAIN.out + HALF_WALL) * gust * down ** 1.7 * (1 - near);
        // It clears the sill where it goes over it.
        const drop = high * (0.86 * down - 0.1 * down * down) + wave;
        places.setXYZ(i, -width / 2 + wide * across * (1 - 0.7 * near) + metres(0.12) * (1 - near) * down * Math.sin(seconds * 1.3 + down * 3), top - metres(0.12) - drop, out + wave * 0.6);
      }
    }
    places.needsUpdate = true;
    geometry.computeVertexNormals();
  };
  blow(0);
  return { mesh, blow };
}

/** Light round the window, on the wall and in the air before it, strongest at the window. */
const glowMaterial = (strength: number) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { warm: { value: new THREE.Color(WARM).multiplyScalar(strength) } },
  vertexShader: 'varying vec2 at; varying float far; void main() { at = uv * 2.0 - 1.0; vec4 place = modelViewMatrix * vec4(position, 1.0); far = -place.z; gl_Position = projectionMatrix * place; }',
  fragmentShader: `
    uniform vec3 warm;
    varying vec2 at;
    varying float far;
    void main() {
      float near = max(0.0, 1.0 - length(at));
      // Close to, one sees the lit room itself.
      gl_FragColor = vec4(warm * near * near * near * smoothstep(1.6, 4.2, far), 1.0);
      #include <colorspace_fragment>
    }`,
});

export const openWindow = feature({
  name: 'open window',

  make: ({ windows, storeys }) => windows.filter(({ isOpen }) => isOpen).map((one) => ({ ...placeOf({ storeys }, one), width: one.width, foot: one.foot, top: one.top })),
  // Whoever walks in the room is kept from falling out of it.
  solids: (own) => own.map(({ at: [x, y], yaw, width, foot, top }) => new THREE.BoxGeometry(width, top - foot, 0.02).translate(0, (foot + top) / 2, 0).rotateY(yaw).translate(x, 0, -y)),

  view: ({ camera }) => ({ castle: { dressed }, sky }) => {
    const open = dressed.windows.filter(({ isOpen }) => isOpen);
    if (!open.length) return {};
    const isByLedge = ({ cell, side, floor }: CastleWindow) => [...dressed.ledges, ...(dressed.ropeway ? [dressed.ropeway] : [])].some((ledge) => ledge.floor === floor && ledge.ends.some((end) => end.cell === cell && end.side === side));
    const outside = new THREE.Group();
    const night = 1 - Math.min(1, sky.direct.source === 'moon' ? 0 : sky.direct.strength / 2);
    const wood = new THREE.MeshLambertMaterial({ color: 0x4a3322 });
    const pane = new THREE.MeshLambertMaterial({ color: 0x9fb7bd, emissive: WARM, emissiveIntensity: 0.12 + 0.2 * night, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
    // The room's light is behind it.
    const cloth = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x7a2414, emissiveIntensity: 0.15 + 0.35 * night, side: THREE.DoubleSide });
    const light = glowMaterial(GLOW.day + (GLOW.night - GLOW.day) * night);
    const curtains: ((seconds: number) => void)[] = [];
    for (const window of open) {
      const group = new THREE.Group();
      const { at: [x, y], yaw } = placeOf(dressed, window);
      group.position.set(x, 0, -y);
      group.rotation.y = yaw;
      outside.add(group);
      for (const way of [-1, 1]) group.add(casement(window, way, isByLedge(window), wood, pane));
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(2 * GLOW.reach, 2 * GLOW.reach).translate(0, (window.foot + window.top) / 2, HALF_WALL + metres(0.12)), light);
      glow.name = 'Light of the open window';
      group.add(glow);
      if (window.isOpen !== 'climb') continue;
      const { mesh, blow } = curtain(window, cloth, sky.wind);
      group.add(mesh);
      curtains.push((seconds) => {
        const far = Math.hypot(camera.position.x - x, camera.position.y - window.foot - 0.5, camera.position.z + y);
        blow(seconds, 1 - THREE.MathUtils.smoothstep(far, 1.4, 3));
      });
    }
    return {
      outside,
      move(seconds) { for (const blow of curtains) blow(seconds); },
      dispose: () => { for (const one of [wood, pane, cloth, light]) one.dispose(); },
    };
  },
});

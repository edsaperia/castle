// The rooms' furnishings, drawn. Pieces that are the same are drawn at once, and only those in the rooms in sight; what is
// small on them only when it is close by.
import { EMBERS, type Snuffed } from './snuffed';
import * as THREE from 'three';
import type { MaterialName } from '../materials/library';
import { contactShadows, type Contact } from '../props/contactShadow';
import { lightByCorner } from './castleLight';
import { goingLeaf } from './seeThrough';
import type { CastleMaterials } from './castleMaterials';
import { createCopies, createFlames, flameMaterial, GLOW, type Copies, type CornerLight, type Flame, type Piece } from './copies';
import type { DressedCastle } from './dressCastle';
import { modelKey, type Furnishings, type Model } from './furnish';
import type { PackedModels, PropPicture } from './models';
import { openGeometry } from './packed';

/** What is on a table is drawn this near, on no more than this many tables of a kind. */
const NEAR = 5;
const MOST_IN_FULL = 2;

/** What is made of simpler shapes from afar is so beyond this: 16 m. */
const AFAR = 8;

interface OpenModel { always: Piece[]; small: Piece[]; far: Piece[]; contact?: Contact; flames: { at: THREE.Vector3; height: number }[] }

/** What stands open, and goes where it is between the camera and the player. */
const LEAVES: ReadonlySet<string> = new Set(['Door leaf', 'Iron gate leaf']);
/** Another material that shows the same, with nothing done to its shader yet. */
const plainOf = ({ map, normalMap, side, vertexColors }: THREE.MeshLambertMaterial) => new THREE.MeshLambertMaterial({ map, normalMap, side, vertexColors });

/** Every model made so far, for all castles. */
export interface ModelStore {
  /** Those of a castle's that have not been made yet. */
  missing(models: readonly Model[]): Model[];
  /** `maker` tells apart the pictures of different threads, which each name their own. */
  add(models: readonly Model[], made: PackedModels, maker?: string): void;
  get(model: Model): OpenModel;
  readonly flames: THREE.ShaderMaterial;
}

export function createModelStore({ library, light }: CastleMaterials): ModelStore {
  const models = new Map<string, OpenModel>();
  const materials = new Map<string, THREE.Material>();
  const small = lightByCorner(new THREE.MeshLambertMaterial({ vertexColors: true }), light);

  const textureOf = (pixels: Uint8Array<ArrayBuffer>, { width, height, wraps }: PropPicture, isColour: boolean) => {
    const texture = new THREE.DataTexture(pixels, width, height);
    texture.colorSpace = isColour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    [texture.wrapS, texture.wrapT] = [wraps[0] ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping, wraps[1] ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping];
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = 4;
    texture.needsUpdate = true;
    return texture;
  };

  return {
    flames: flameMaterial(),
    missing: (wanted) => wanted.filter((model) => !models.has(modelKey(model))),
    add(wanted, made, maker = '') {
      const own = (name: string) => (made.pictures.has(name) ? `${maker} ${name}` : name);
      for (const [name, picture] of made.pictures) {
        const key = own(name);
        if (materials.has(key)) continue;
        const material = new THREE.MeshLambertMaterial({ map: textureOf(picture.pixels, picture, true), side: picture.isTwoSided ? THREE.DoubleSide : THREE.FrontSide });
        if (picture.facing) material.normalMap = textureOf(picture.facing, picture, false);
        materials.set(key, lightByCorner(material, light));
      }
      made.models.forEach(({ pieces, flames, contact }, i) => {
        const open: OpenModel = { contact, always: [], small: [], far: [], flames: flames.map(({ at, height }) => ({ at: new THREE.Vector3(...at), height })) };
        // A door's leaf goes where it is between the camera and the player, in materials of its own.
        const isLeaf = LEAVES.has(wanted[i].kind);
        for (const { material: called, geometry: packed, isSmall, isFar } of pieces) {
          const name = called && own(called);
          const geometry = openGeometry(packed);
          const isTinted = geometry.hasAttribute('color');
          if (name !== null && !materials.has(name)) {
            // One of the library's: the props carry shares of a repeat, unlike the castle's own stone.
            materials.set(name, lightByCorner(new THREE.MeshLambertMaterial({ map: library.get(name as MaterialName).map }), light));
          }
          let material = name === null ? small : materials.get(name)!;
          if (isLeaf) {
            const key = `${name}, of a leaf`;
            if (!materials.has(key)) materials.set(key, goingLeaf(lightByCorner(plainOf(material as THREE.MeshLambertMaterial), light)));
            material = materials.get(key)!;
          }
          if (name !== null && isTinted) (material as THREE.MeshLambertMaterial).vertexColors = true;
          (isFar ? open.far : isSmall ? open.small : open.always).push({ geometry, material });
        }
        models.set(modelKey(wanted[i]), open);
      });
    },
    get: (model) => models.get(modelKey(model))!,
  };
}

export interface FurnishingsView {
  readonly object: THREE.Object3D;
  /** Shows what is in some rooms, and of that only what `sees` says, by the ball round each piece. */
  showFor(rooms: ReadonlySet<string>, eye: { x: number; y: number; z: number }, sees?: (room: string, ball: THREE.Sphere) => boolean): void;
  burn(seconds: number): void;
  /** The triangles, nine numbers each, of what stands near a place, all that is on a table among it: for a camera to be put where nothing hides a thing there. */
  near(at: { x: number; y: number; z: number }, reach: number): number[];
  dispose(): void;
}

const UP = new THREE.Vector3(0, 1, 0);
const NONE_AWAY: ReadonlySet<number> = new Set();

const isSame = <T>(some: readonly T[], others: readonly T[]) => some.length === others.length && some.every((one, i) => one === others[i]);

export function createFurnishingsView({ models, pieces }: Furnishings, light: Uint8Array, roomNumbers: DressedCastle['roomNumbers'], store: ModelStore, snuffed?: Snuffed, takenDown: () => ReadonlySet<number> = () => NONE_AWAY): FurnishingsView {
  const object = new THREE.Group();
  object.name = 'Furnishings';
  // What can be knocked over is drawn by whoever does the falling.
  const placed = pieces.flatMap(({ at: [x, y, z], facing, room, model, isLoose }, i) => (isLoose ? [] : [{
    i, room, model, place: new THREE.Vector3(x, z, -y),
    matrix: new THREE.Matrix4().makeRotationAxis(UP, facing + Math.PI / 2).setPosition(x, z, -y),
    light: [((roomNumbers.get(room) ?? 0) & 255) / 255, ((roomNumbers.get(room) ?? 0) >> 8) / 255, light[i * 4 + 2] / 255, light[i * 4 + 3] / 255] satisfies CornerLight,
  }]));
  type Placed = (typeof placed)[number];
  const byRoom = new Map<string, Placed[]>();
  for (const piece of placed) byRoom.set(piece.room, [...(byRoom.get(piece.room) ?? []), piece]);

  const kinds = models.map((model, i): { open: OpenModel; always: Copies; small: Copies | null; far: Copies | null; shown: { all: Placed[]; near: Placed[] } } => {
    const open = store.get(model);
    const own = placed.filter((piece) => piece.model === i).length;
    return { open, always: createCopies(object, open.always, own), small: open.small.length ? createCopies(object, open.small, MOST_IN_FULL) : null, far: open.far.length ? createCopies(object, open.far, own) : null, shown: { all: [], near: [] } };
  });
  /** Round each piece where it stands, with its flames and their glow. */
  const balls = new Map(placed.map((piece) => {
    const { always, small, open } = kinds[piece.model];
    const ball = always.ball.clone();
    if (small) ball.union(small.ball);
    for (const { at, height } of open.flames) ball.union(new THREE.Sphere(at, height * GLOW));
    return [piece, ball.applyMatrix4(piece.matrix)] as const;
  }));
  const flames = createFlames(object, placed.reduce((sum, { model }) => sum + kinds[model].open.flames.length, 0), store.flames);
  /** The shadows that flat pieces press on what is behind them: one shape for each room. */
  const shadows = new Map([...byRoom].flatMap(([room, own]) => {
    const flat = own.flatMap(({ model, matrix }) => { const { contact } = kinds[model].open; return contact ? [{ contact, matrix }] : []; });
    return flat.length ? [[room, contactShadows(flat)] as const] : [];
  }));
  for (const mesh of shadows.values()) {
    mesh.visible = false;
    object.add(mesh);
  }
  let inSight: readonly Placed[] = [];
  let version = snuffed?.version;
  const spot = new THREE.Vector3();
  const showFlames = () => flames.show(inSight.flatMap(({ model, matrix, room, place }) => {
    const share = snuffed?.shareOf(room, place.x, -place.z) ?? 1;
    return share <= EMBERS ? [] : kinds[model].open.flames.map(({ at, height }): Flame => {
      spot.copy(at).applyMatrix4(matrix);
      return [spot.x, spot.y, spot.z, height * share];
    });
  }));

  return {
    object,
    showFor(rooms, { x, y, z }, sees = () => true) {
      const away = takenDown();
      const all = [...rooms].flatMap((room) => byRoom.get(room) ?? []).filter(({ i }) => !away.has(i));
      const seen = all.filter((piece) => sees(piece.room, balls.get(piece)!));
      const isSeen = new Set(seen);
      const eye = new THREE.Vector3(x, y, z);
      const groups = new Map<number, Placed[]>();
      const add = (to: Map<number, Placed[]>, piece: Placed) => {
        const own = to.get(piece.model);
        if (own) own.push(piece);
        else to.set(piece.model, [piece]);
      };
      for (const piece of all) add(groups, piece);
      kinds.forEach(({ small }, i) => {
        const near = small && (groups.get(i) ?? []).filter(({ place }) => place.distanceTo(eye) < NEAR).sort((a, b) => a.place.distanceTo(eye) - b.place.distanceTo(eye)).slice(0, MOST_IN_FULL);
        // The nearest are chosen from all round, so that turning changes nothing.
        if (near) small.show(near.filter((piece) => isSeen.has(piece)));
      });
      for (const kind of kinds) {
        if (!kind.far) continue;
        const own = seen.filter((piece) => kinds[piece.model] === kind);
        const near = own.filter(({ place }) => place.distanceTo(eye) < AFAR);
        // They are handed over again only when they are not the same.
        if (isSame(near, kind.shown.near) && isSame(own, kind.shown.all)) continue;
        const far = own.filter(({ place }) => place.distanceTo(eye) >= AFAR);
        kind.shown = { all: own, near };
        kind.always.show(near);
        kind.far.show(far);
      }
      for (const [room, mesh] of shadows) mesh.visible = rooms.has(room);
      // The rest is handed to the graphics chip again only when it is not the same.
      if (isSame(seen, inSight)) return;
      const [before, now] = [new Map<number, Placed[]>(), new Map<number, Placed[]>()];
      for (const piece of inSight) add(before, piece);
      for (const piece of seen) add(now, piece);
      inSight = seen;
      kinds.forEach(({ always, far }, i) => {
        const [was, own] = [before.get(i) ?? [], now.get(i) ?? []];
        if (!far && !isSame(was, own)) always.show(own);
      });
      showFlames();
    },
    near(at, reach) {
      const away = takenDown();
      const middle = new THREE.Vector3(at.x, at.y, at.z);
      const corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
      const found: number[] = [];
      for (const piece of placed) {
        if (away.has(piece.i) || balls.get(piece)!.distanceToPoint(middle) > reach) continue;
        const { always, small } = kinds[piece.model].open;
        for (const { geometry } of [...always, ...small]) {
          const { index } = geometry;
          const positions = geometry.getAttribute('position');
          const count = index ? index.count : positions.count;
          for (let i = 0; i < count; i += 3) {
            corners.forEach((corner, k) => corner.fromBufferAttribute(positions, index ? index.getX(i + k) : i + k).applyMatrix4(piece.matrix));
            // What is no higher than its foot hides nothing of it.
            if (corners.every((corner) => corner.y < at.y + 0.004) || corners.every((corner) => corner.distanceTo(middle) > reach)) continue;
            for (const { x, y, z } of corners) found.push(x, y, z);
          }
        }
      }
      return found;
    },
    burn(seconds) {
      store.flames.uniforms.seconds.value = seconds % 1000;
      if (!snuffed || version === snuffed.version) return;
      version = snuffed.version;
      showFlames();
    },
    dispose() {
      for (const { always, small, far } of kinds) {
        always.dispose();
        small?.dispose();
        far?.dispose();
      }
      flames.dispose();
      for (const { geometry, material } of shadows.values()) {
        geometry.dispose();
        material.dispose();
      }
    },
  };
}

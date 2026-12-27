// The drawing of the clockwork: the open works of a clock on a bench, its pegs, the wheel that drives and those that are
// to turn with their arrows, the loose cogs on their leather, and its bell. A rough one. It reads the run, and
// changes nothing in it. All of it is measured in the works' own units, from the middle of the bench.
import * as THREE from 'three';
import type { PolishName } from '../../materials/polishedMetal';
import { portcullis } from '../../props/doors';
import { boxLine, cutMetal, jewel, nail, screwHead, wheel } from '../../props/lockWorks';
import { metres } from '../../scale';
import type { BenchPlace } from '../bench';
import { ease } from '../crane';
import type { Gate } from '../gate';
import { createPolishes } from '../polishes';
import type { MinigameStage } from '../stage';
import type { CogsRun } from './cogs';
import { BOARD, HIGH, LIFTS, MIDDLE, SIZES, TEETH, TRAY, UNIT } from './measures';
import type { Way, Wheel } from './works';

export interface CogsView { draw(run: CogsRun, seconds: number): void; dispose(): void }

const THICK = 0.16;
/** How high things are over the bench: the plate, a cog on its peg, and one in the fingers. */
const LIES = { plate: 0.1, cog: 0.2, held: 0.62 } as const;
/** Each size of cog has its own metal, to be told apart by. */
const METALS: readonly (readonly [PolishName, number])[] = [['copper', 0xffffff], ['steel', 0xffffff], ['copper', 0xc09a90], ['steel', 0xaab8c8], ['copper', 0xffc8a0]];

/** A wheel whose teeth meet another's at `size` from its middle, with the first tooth to the right. */
function cogShape(size: number): THREE.BufferGeometry {
  const teeth = Math.round(size * TEETH);
  return wheel(teeth, size / (1 - (Math.PI * 0.65) / teeth), THICK).rotateZ(-Math.PI / (4 * teeth));
}

export function createCogsView({ group, library }: MinigameStage, { at, away }: BenchPlace, run: CogsRun, gate?: Gate): CogsView {
  const { works } = run;
  const own = new THREE.Group();
  own.position.set(at.x, at.y, at.z);
  own.rotation.y = Math.atan2(-away.x, -away.z);
  group.add(own);
  const kept: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(one: T): T => { kept.push(one); return one; };
  const polish = createPolishes(works.seed, keep);
  const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material, to: THREE.Object3D, x = 0, y = 0, z = 0) => {
    const made = new THREE.Mesh(keep(geometry), material);
    made.position.set(x, y, z);
    made.frustumCulled = false;
    to.add(made);
    return made;
  };
  const light = (colour: number, opacity = 1) => keep(new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity, depthWrite: false, fog: false }));

  // The bench it lies on.
  const [wide, deep] = [(TRAY.to + 0.6) * UNIT, (BOARD.high + 0.6) * UNIT];
  const wood = keep(library ? library.get('Rough timber').clone() : new THREE.MeshLambertMaterial({ color: 0x7a5636 }));
  const top = metres(0.06);
  mesh(new THREE.BoxGeometry(wide, top, deep), wood, own, 0, HIGH - top / 2, 0);
  for (const x of [-1, 1]) for (const z of [-1, 1]) mesh(new THREE.BoxGeometry(metres(0.07), HIGH - top, metres(0.07)), wood, own, x * (wide / 2 - metres(0.06)), (HIGH - top) / 2, z * (deep / 2 - metres(0.06)));

  const flat = new THREE.Group();
  flat.rotation.x = -Math.PI / 2;
  flat.position.set(-MIDDLE.x * UNIT, HIGH, MIDDLE.y * UNIT);
  flat.scale.setScalar(UNIT);
  own.add(flat);
  mesh(cutMetal([boxLine(0, 0, BOARD.wide, BOARD.high, 0.3)], LIES.plate, 0.05), polish('iron', 0xe8dccb), flat);
  mesh(cutMetal([boxLine(TRAY.from, 0, TRAY.to, BOARD.high, 0.3)], LIES.plate * 0.6, 0.04), polish('leather'), flat);
  for (const [x, y] of [[0.3, 0.3], [BOARD.wide - 0.3, 0.3], [0.3, BOARD.high - 0.3], [BOARD.wide - 0.3, BOARD.high - 0.3]]) mesh(screwHead(0.13), polish('steel'), flat, x, y, LIES.plate).rotation.z = x * 2.1;

  // The pegs, each on a round seat; a cog has a cap of its own where one goes through it.
  const brass = polish('brass');
  for (const { x, y } of works.pegs) {
    mesh(new THREE.CircleGeometry(0.3, 20), light(0x120d0a, 0.55), flat, x, y, LIES.plate + 0.004);
    mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.2, 12).rotateX(Math.PI / 2), brass, flat, x, y, 0.1);
  }

  const shapes = new Map<number, THREE.BufferGeometry>();
  const shapeOf = (size: number) => { if (!shapes.has(size)) shapes.set(size, keep(cogShape(size))); return shapes.get(size)!; };
  const wheelAt = (size: number, material: THREE.Material, x: number, y: number) => {
    const made = new THREE.Mesh(shapeOf(size), material);
    made.position.set(x, y, LIES.cog);
    made.frustumCulled = false;
    flat.add(made);
    return made;
  };
  /** A round dial over a wheel, with an arrow on it for which way it goes. It stays as it is while the wheel turns. */
  const dialOn = ({ x, y, size }: Wheel, way: Way, face: number, colour: number) => {
    const [dial, radius] = [new THREE.Group(), size * 0.42];
    const material = keep(new THREE.MeshBasicMaterial({ color: colour, fog: false }));
    dial.position.set(x, y, LIES.cog + THICK + 0.02);
    flat.add(dial);
    const plate = keep(new THREE.MeshBasicMaterial({ color: face, fog: false }));
    mesh(new THREE.CircleGeometry(size * 0.72, 32), plate, dial);
    mesh(new THREE.TorusGeometry(size * 0.72, 0.04, 6, 36), brass, dial);
    const [from, long] = [Math.PI * 0.25, Math.PI * 1.35];
    mesh(new THREE.RingGeometry(radius - 0.06, radius + 0.06, 28, 1, from, long), material, dial, 0, 0, 0.012);
    const end = way > 0 ? from + long : from;
    const head = mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, 0.21), new THREE.Vector2(0.34, 0), new THREE.Vector2(0, -0.21)])), keep(material.clone()), dial, Math.cos(end) * radius, Math.sin(end) * radius, 0.014);
    head.rotation.z = end + (way * Math.PI) / 2;
    return { plate, paints: [material, head.material as THREE.MeshBasicMaterial] };
  };
  const drive = wheelAt(works.drive.size, polish('steel', 0x9fb0c4), works.drive.x, works.drive.y);
  dialOn(works.drive, 1, 0x35404c, 0xc8d6e4);
  mesh(jewel(0.13), polish('ruby'), flat, works.drive.x, works.drive.y, LIES.cog + THICK + 0.02);
  const goals = works.goals.map((goal) => {
    const { size, x, y, way } = goal;
    const turns = wheelAt(size, brass, x, y);
    const glow = light(0xffcf7a, 0);
    mesh(new THREE.RingGeometry(size * 1.08, size * 1.3, 36), glow, flat, x, y, LIES.plate + 0.01);
    return { turns, glow, ...dialOn(goal, way, 0xf3e6c8, 0x3a2a1c) };
  });
  const cogs = works.cogs.map((size) => {
    const [metal, colour] = METALS[SIZES.findIndex((one) => one === size)];
    const made = wheelAt(size, polish(metal, colour), 0, 0);
    mesh(nail(0.11), brass, made, 0, 0, THICK);
    const shadow = mesh(new THREE.CircleGeometry(size * 1.02, 28), light(0x0a0705, 0.4), flat);
    return { made, shadow };
  });
  const [ring, cursor] = [mesh(new THREE.RingGeometry(0.32, 0.46, 28), light(0xfff0c0, 0.95), flat), mesh(new THREE.RingGeometry(0.5, 0.6, 28), light(0xffffff, 0.8), flat)];

  const blocks = Array.from({ length: 4 }, () => mesh(new THREE.RingGeometry(0.86, 1.06, 40), light(0xff4a2e, 0.85), flat));

  // Its bell, on the far edge of the bench.
  const bell = new THREE.Group();
  bell.position.set(BOARD.wide * 0.72, BOARD.high + 0.12, 0.1);
  flat.add(bell);
  mesh(new THREE.SphereGeometry(0.62, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), brass, bell, 0, 0, 0);
  mesh(nail(0.13), polish('steel'), bell, 0, 0, 0.6);
  // The grille that it lifts, the castle's own iron, which goes up into the wall.
  const grille = gate && library && portcullis(library, gate.way);
  if (gate && grille) {
    grille.position.set(gate.at.x, gate.at.y, gate.at.z);
    grille.rotation.y = gate.yaw;
    group.add(grille);
  }
  let clock = 0;

  return {
    draw(now, seconds) {
      clock += seconds;
      const { turning, held, aim, since } = now;
      if (gate && grille) grille.position.y = gate.at.y + gate.way.top * ease(((since ?? 0) - LIFTS.from) / LIFTS.takes);
      // What is jammed strains to and fro.
      const strain = turning.isJammed ? 0.025 * Math.sin(clock * 38) * (0.5 + 0.5 * Math.sin(clock * 5)) : 0;
      drive.rotation.z = now.fixed[0] + strain;
      goals.forEach(({ turns, plate, paints, glow }, k) => {
        turns.rotation.z = now.fixed[k + 1] + strain;
        const way = turning.ways[k + 1] * works.goals[k].way;
        plate.color.setHex(way > 0 ? 0xffe9a0 : 0xf3e6c8);
        for (const paint of paints) paint.color.setHex(way > 0 ? 0x2f7d3c : way < 0 ? 0xc0352b : 0x3a2a1c);
        glow.opacity = way > 0 ? 0.55 + 0.2 * Math.sin(clock * 6) : 0;
      });
      cogs.forEach(({ made, shadow }, k) => {
        const { x, y } = now.at[k];
        const isHeld = held === k;
        const lies = isHeld ? LIES.held : now.placed[k] === undefined ? LIES.plate * 0.7 : LIES.cog;
        made.position.set(x, y, lies);
        made.rotation.z = now.angles[k] + (now.placed[k] === undefined ? 0 : strain);
        const off = isHeld ? 0.2 : 0.06;
        shadow.position.set(x + off, y - off, (now.placed[k] === undefined && !isHeld ? LIES.plate * 0.6 : LIES.plate) + 0.012);
      });
      ring.visible = aim !== undefined;
      if (aim) {
        ring.position.set(works.pegs[aim.peg].x, works.pegs[aim.peg].y, LIES.held + THICK + 0.05);
        (ring.material as THREE.MeshBasicMaterial).color.setHex(aim.hasRoom ? 0xfff0c0 : 0xff5a3c);
      }
      blocks.forEach((one, k) => {
        const by = now.blocks[k];
        one.visible = by !== undefined;
        if (by) { one.position.set(by.x, by.y, LIES.cog + THICK + 0.05); one.scale.setScalar(by.size); }
      });
      cursor.visible = now.cursor !== undefined && held === undefined;
      if (now.cursor) cursor.position.set(now.cursor.x, now.cursor.y, LIES.cog + THICK + 0.05);
      const struck = now.happenings.filter(({ kind }) => kind === 'strikes').at(-1);
      const rings = struck && since !== undefined ? Math.max(0, 1 - (now.time - struck.at) / 0.5) : 0;
      bell.rotation.y = 0.28 * rings * Math.sin((now.time - (struck?.at ?? 0)) * 34);
      bell.scale.setScalar(1 + 0.12 * rings);
    },
    dispose() {
      own.removeFromParent();
      grille?.removeFromParent();
      grille?.traverse((one) => { if (one instanceof THREE.Mesh) one.geometry.dispose(); });
      for (const one of kept) one.dispose();
    },
  };
}

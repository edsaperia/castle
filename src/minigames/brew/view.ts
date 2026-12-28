// The drawing of the recipe: bottles on a bench, the rack they are put in, the pot with its smoke, and a slate with every
// try. A rough one. It reads the run, and changes nothing in it. All of it is measured in the bench's own units.
import * as THREE from 'three';
import { boxLine, cutMetal } from '../../props/lockWorks';
import { collar, cork, pot, potion, POTIONS } from '../../props/potions';
import { createRng } from '../../rng';
import { metres } from '../../scale';
import type { BenchPlace } from '../bench';
import { ease } from '../crane';
import { createPolishes } from '../polishes';
import type { MinigameStage } from '../stage';
import { BOTTLE, DONE, HIGH, MIDDLE, POT, POURS, RACK, BREW, SLATE, TOP, UNIT } from './measures';
import { inRack, inRow, together, type BrewRun, type Smoke } from './brew';

export interface BrewView { draw(run: BrewRun, seconds: number): void; dispose(): void }

const COLOURS: Readonly<Record<Smoke, number>> = { gold: 0xffc53d, blue: 0x4f9dff, none: 0x6d675f };
/** How high a bottle's middle lies, and one that is held. */
const LIES = { bottle: 0.45, held: 1.15 } as const;
const DEEP = 0.85;
/** A puff is seen for so many seconds, and is made of so many balls. */
const [LASTS, BALLS] = [2.6, 6];

/** Two strokes across each other, as far out as `reach`. */
function crossOf(reach: number, wide: number): THREE.BufferGeometry {
  const [a, b] = [reach + wide / 2, reach - wide / 2].map((out) => out * Math.SQRT1_2);
  const c = wide * Math.SQRT1_2;
  return new THREE.ShapeGeometry(new THREE.Shape([[a, b], [c, 0], [a, -b], [b, -a], [0, -c], [-b, -a], [-a, -b], [-c, 0], [-a, b], [-b, a], [0, c], [b, a]].map(([x, y]) => new THREE.Vector2(x, y)).reverse()));
}

export function createBrewView({ group, library }: MinigameStage, { at, away }: BenchPlace, run: BrewRun): BrewView {
  const { takes, isEachSeen } = BREW[run.round];
  const rng = createRng(run.seed * 41 + 7);
  const own = new THREE.Group();
  own.position.set(at.x, at.y, at.z);
  own.rotation.y = Math.atan2(-away.x, -away.z);
  group.add(own);
  const kept: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(one: T): T => { kept.push(one); return one; };
  const polish = createPolishes(run.seed, keep);
  const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material, to: THREE.Object3D, x = 0, y = 0, z = 0) => {
    const made = new THREE.Mesh(keep(geometry), material);
    made.position.set(x, y, z);
    made.frustumCulled = false;
    to.add(made);
    return made;
  };
  const light = (colour: number, opacity = 1) => keep(new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity, depthWrite: false, fog: false }));

  const [wide, deep] = [(TOP.wide + 0.6) * UNIT, (TOP.high + 0.6) * UNIT];
  const wood = keep(library ? library.get('Rough timber').clone() : new THREE.MeshLambertMaterial({ color: 0x7a5636 }));
  const top = metres(0.06);
  mesh(new THREE.BoxGeometry(wide, top, deep), wood, own, 0, HIGH - top / 2, 0);
  for (const x of [-1, 1]) for (const z of [-1, 1]) mesh(new THREE.BoxGeometry(metres(0.07), HIGH - top, metres(0.07)), wood, own, x * (wide / 2 - metres(0.06)), (HIGH - top) / 2, z * (deep / 2 - metres(0.06)));
  const flat = new THREE.Group();
  flat.rotation.x = -Math.PI / 2;
  flat.position.set(-MIDDLE.x * UNIT, HIGH, MIDDLE.y * UNIT);
  flat.scale.setScalar(UNIT);
  own.add(flat);

  // The cloth that the bottles lie on, and the rack with a hollow for each that goes in.
  mesh(cutMetal([boxLine(0.12, 0.12, SLATE.from - 0.25, 2.2, 0.25)], 0.05, 0.03), polish('leather'), flat);
  const long = RACK.each * takes;
  const brass = polish('brass');
  mesh(cutMetal([boxLine(RACK.x - RACK.each / 2 - 0.1, RACK.y - 1.12, RACK.x - RACK.each / 2 + long + 0.1, RACK.y + 1.12, 0.2)], 0.16, 0.06), brass, flat);
  const hollows = Array.from({ length: takes }, (_, k) => mesh(cutMetal([boxLine(-0.6, -1, 0.6, 1, 0.18)], 0.04, 0.02), polish('leather', 0xb09a88), flat, inRack(k).x, inRack(k).y, 0.15));
  // Arrows from there to the pot: this is the way they go in.
  const arrows = light(0xffe2a0, 0.8);
  for (const k of [0, 1, 2]) mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, 0.22), new THREE.Vector2(0.22, 0), new THREE.Vector2(0, -0.22)])), arrows, flat, RACK.x - RACK.each / 2 + long + 0.2 + k * Math.min(0.24, (POT.x - POT.size - RACK.x + RACK.each / 2 - long - 0.3) / 3), RACK.y, 0.06);

  const iron = polish('iron', 0xe0d6cc);
  mesh(pot(POT.size, DEEP), keep(Object.assign(iron.clone(), { side: THREE.DoubleSide })), flat, POT.x, POT.y);
  mesh(new THREE.TorusGeometry(0.24, 0.07, 8, 18), iron, flat, POT.x, POT.y + POT.size + 0.12, DEEP * 0.95);
  const brew = keep(new THREE.MeshBasicMaterial({ color: 0x3f6b4a, fog: false }));
  const plain = new THREE.Color(0x3f6b4a);
  mesh(new THREE.CircleGeometry(POT.size * 0.84, 32), brew, flat, POT.x, POT.y, DEEP * 0.78);
  const ready = light(0xffe2a0, 0);
  mesh(new THREE.RingGeometry(POT.size * 1.03, POT.size * 1.15, 40), ready, flat, POT.x, POT.y, DEEP * 1.1);
  const bubble = light(0xffffff, 0.35);
  const bubbles = Array.from({ length: 7 }, () => ({ made: mesh(new THREE.SphereGeometry(0.11, 10, 8), bubble, flat), angle: rng() * 7, far: Math.sqrt(rng()) * 0.95, pace: 0.6 + rng() * 0.8, from: rng() }));

  // The bottles.
  const shapes = POTIONS.map((one) => keep(potion(one)));
  const glasses = POTIONS.map(({ colour }) => { const made = polish('glass', colour); made.map = null; return made; });
  const [corks, collars, stuff] = [keep(cork()), keep(collar()), polish('leather', 0xffd9a8)];
  const bottleOf = (which: number, to: THREE.Object3D) => {
    const one = new THREE.Group();
    for (const [shape, material] of [[shapes[which], glasses[which]], [corks, stuff], [collars, brass]] as const) {
      const part = new THREE.Mesh(shape, material);
      part.frustumCulled = false;
      one.add(part);
    }
    to.add(one);
    return one;
  };
  const bottles = run.at.map((_, which) => ({ made: bottleOf(which, flat), shadow: mesh(new THREE.CircleGeometry(0.62, 24).scale(0.85, 1.3, 1), light(0x0a0705, 0.4), flat) }));
  for (const which of run.at.keys()) mesh(new THREE.CircleGeometry(0.42, 24).scale(0.9, 1.4, 1), light(0x0a0705, 0.28), flat, inRow(which).x, inRow(which).y, 0.055);
  const [aim, cursor] = [mesh(cutMetal([boxLine(-0.66, -1.06, 0.66, 1.06, 0.2), [...boxLine(-0.58, -0.98, 0.58, 0.98, 0.18)].reverse()], 0.03, 0.01), light(0xfff0c0, 0.95), flat), mesh(new THREE.RingGeometry(0.62, 0.74, 28), light(0xffffff, 0.85), flat)];
  const pins = Array.from({ length: takes }, (_, k) => mesh(new THREE.SphereGeometry(0.13, 12, 8), polish('ruby'), flat, inRack(k).x, inRack(k).y - 1.06, 0.2));

  // The slate, with a line for each of the latest tries.
  mesh(cutMetal([boxLine(SLATE.from, SLATE.low, SLATE.to, SLATE.high, 0.2)], 0.12, 0.05), wood, flat);
  mesh(cutMetal([boxLine(SLATE.from + 0.16, SLATE.low + 0.16, SLATE.to - 0.16, SLATE.high - 0.16, 0.12)], 0.02, 0.01), keep(new THREE.MeshBasicMaterial({ color: 0x23282c, fog: false })), flat, 0, 0, 0.115);
  const each = (SLATE.high - SLATE.low - 0.5) / SLATE.rows;
  const chalk = { gold: light(COLOURS.gold), blue: light(COLOURS.blue), none: light(0xb8a78e) } as const;
  // What is not in it at all has a cross of plain chalk, and no ring: that looked like a blue one.
  const [dot, cross] = [keep(new THREE.CircleGeometry(0.14, 16)), keep(crossOf(0.13, 0.05))];
  let lines: THREE.Group[] = [];
  function write(index: number) {
    const line = new THREE.Group();
    flat.add(line);
    const { order, smoke } = run.tries[index];
    const step = isEachSeen ? 1.32 : 0.74;
    order.forEach((which, k) => {
      const small = bottleOf(which, line);
      // Flat on the slate, so that it stands before no mark.
      small.scale.set(0.38, 0.38, 0.08);
      small.position.set(0.46 + step * k, 0, 0.05);
    });
    (isEachSeen ? smoke : together(smoke)).forEach((one, k) => {
      const mark = new THREE.Mesh(one === 'none' ? cross : dot, chalk[one]);
      mark.frustumCulled = false;
      if (isEachSeen) mark.position.set(0.46 + step * k + 0.52, 0, 0.02);
      else mark.position.set(0.46 + step * takes + 0.1 + (k % 2) * 0.36, k < 2 ? 0.17 : -0.17, 0.02);
      line.add(mark);
    });
    lines.push(line);
  }

  // The smoke: a puff for each bottle, of a few soft balls.
  const ball = keep(new THREE.SphereGeometry(1, 14, 10));
  const puffs = Array.from({ length: takes }, () => {
    const material = light(0xffffff, 0);
    return { material, balls: Array.from({ length: BALLS }, () => { const made = new THREE.Mesh(ball, material); made.frustumCulled = false; made.renderOrder = 6; flat.add(made); return { made, x: (rng() - 0.5) * 0.7, y: (rng() - 0.5) * 0.7, size: 0.2 + rng() * 0.18, late: rng() * 0.25 }; }) };
  });
  const [gold, mixed] = [new THREE.Color(0xffcf4a), new THREE.Color()];
  let clock = 0;

  return {
    draw(now, seconds) {
      clock += seconds;
      const { held, pouring, since, tries } = now;
      const tipped = pouring === undefined ? 0 : Math.sin(Math.PI * Math.min(1, pouring / POURS.tips));
      bottles.forEach(({ made, shadow }, which) => {
        const { x, y } = now.at[which];
        const place = now.rack.indexOf(which);
        const isHeld = held === which;
        const tip = place >= 0 ? tipped : 0;
        // To the pot and over, and back.
        made.position.set(x + (POT.x - POT.size * 0.7 - x) * tip, y + (POT.y + (place - (takes - 1) / 2) * 0.5 - y) * tip, isHeld ? LIES.held : LIES.bottle + tip * 1.4);
        made.rotation.z = (-tip * Math.PI) / 1.9;
        const off = isHeld ? 0.22 : 0.07;
        shadow.visible = tip < 0.1;
        shadow.position.set(x + off, y - off, place >= 0 ? 0.2 : 0.06);
      });
      hollows.forEach((one, k) => { one.scale.setScalar(now.aim === k ? 1.03 : 1); });
      pins.forEach((one, k) => { one.visible = now.given.has(k); });
      aim.visible = now.aim !== undefined;
      if (now.aim !== undefined) aim.position.set(inRack(now.aim).x, inRack(now.aim).y, 0.2);
      cursor.visible = now.cursor !== undefined && held === undefined;
      if (now.cursor) cursor.position.set(now.cursor.x, now.cursor.y, BOTTLE.long + 0.2);

      // The pot shines once it can be tapped.
      const isReady = pouring === undefined && since === undefined && now.rack.every((bottle) => bottle !== undefined);
      ready.opacity = isReady ? 0.55 + 0.35 * Math.sin(clock * 5) : 0;
      arrows.opacity = isReady ? 0.6 + 0.3 * Math.sin(clock * 5) : 0.25;
      const latest = tries.at(-1);
      if (latest) {
        mixed.setRGB(0, 0, 0);
        for (const which of latest.order) mixed.add(new THREE.Color(POTIONS[which].colour).multiplyScalar(0.8 / takes));
        brew.color.lerp(since !== undefined ? gold : mixed, Math.min(1, seconds * 5));
      } else brew.color.copy(plain);
      for (const { made, angle, far, pace, from } of bubbles) {
        const through = (clock * pace * (since !== undefined ? 2.2 : 1) + from) % 1;
        made.position.set(POT.x + Math.cos(angle) * far, POT.y + Math.sin(angle) * far, DEEP * 0.78);
        made.scale.setScalar(Math.sin(Math.PI * through) * 1.1 + 0.01);
      }

      while (lines.length < tries.length) write(lines.length);
      lines.forEach((line, k) => {
        const row = k - Math.max(0, tries.length - SLATE.rows);
        line.visible = row >= 0;
        line.position.set(SLATE.from + 0.2, SLATE.high - 0.25 - each * (row + 0.5), 0.14);
      });

      // Its smoke: over each bottle, or all of it out of the pot.
      const age = latest ? now.time - latest.at : Infinity;
      const smoke = latest ? (isEachSeen ? latest.smoke : together(latest.smoke)) : [];
      puffs.forEach(({ material, balls }, k) => {
        const kind = smoke[k];
        const isSeen = kind !== undefined && kind !== 'none' && (age < LASTS || since !== undefined);
        const own = isEachSeen ? inRack(k) : { x: POT.x + (k - (takes - 1) / 2) * 0.72, y: POT.y + 0.1 };
        if (isSeen) material.color.setHex(COLOURS[kind]);
        const through = since !== undefined ? (age * 0.4) % 1 : age / LASTS;
        material.opacity = isSeen ? 0.62 * Math.min(1, age * 5) * (1 - ease((through - 0.55) / 0.45)) : 0;
        for (const { made, x, y, size, late } of balls) {
          const up = Math.max(0, through - late * 0.3);
          made.visible = isSeen;
          made.position.set(own.x + x * (0.6 + 0.5 * up), own.y + y * (0.5 + up) + 0.45 + up * 0.75, 0.95);
          made.scale.setScalar(size * (0.7 + 0.7 * up) + (since !== undefined && since > DONE.gold ? 0.06 : 0));
        }
      });
    },
    dispose() {
      own.removeFromParent();
      lines = [];
      for (const one of kept) one.dispose();
    },
  };
}

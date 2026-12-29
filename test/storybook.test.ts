import { readdirSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Doing } from '../src/crew/acts';
import { animalNamed, CREW, plainAnimalNamed } from '../src/crew/crew';
import { createFigure, type Figure } from '../src/crew/figure';
import { createMotion, type Pose } from '../src/crew/motion';
import { SHOWINGS } from '../src/crew/showing';
import { feelingOfGuards } from '../src/crew/storybook/ofGuards';
import { createPerformer } from '../src/crew/storybook/performer';
import { readModel } from '../src/crew/storybook/readModel';
import type { Outfit } from '../src/crew/storybook/outfits';
import { BARS_AHEAD, BONKS_FROM, HUG_APART, SCRUFF_AT, SHOULDERS, tallerBy } from '../src/crew/storybook/together';
import { modelSource } from '../src/crew/storybook/source';
import { placePlayer, type Player } from '../src/player/movement';
import { expectWithin } from './helpers/pace';

// In grid units, 2 m each, but where metres are said. The body is a cylinder 0.125 across its middle and 0.875 tall. The
// wall it climbs is 0.125 before its middle; the ceiling it hangs from is 0.925 over its feet.

/** What each was made to be, in metres: how tall to its ears, how high its hips are, and how far it goes in a stride, or for the mouse in a creep of two and a stop;
 * how wide its trunk is, the bat's short cape and the fox's sword and satchel and all; and how many corners of its soles are seen on the ground, which are few on the bat's claws. */
const KNOWN = [
  { name: 'fox', tall: [1.8, 1.95], hips: 0.59, goes: { walk: 0.915, run: 1.733, creep: 0.804 }, holdsAt: 0.7, crownAt: 0.9, hasBow: true, looksWith: 'its eyes', hangsBy: /^(hand|fing)/, falls: 'afraid', trails: 'tail3', wide: 0.32, treads: 100 },
  { name: 'mouse', tall: [1.15, 1.25], hips: 0.325, goes: { walk: 0.52, run: 1.04, creep: 0.92 }, holdsAt: 0.4, crownAt: 0.6, hasBow: false, looksWith: 'its head', hangsBy: /^(hand|fing)/, falls: 'afraid', trails: 'tail3', wide: 0.3, treads: 100 },
  { name: 'bat', tall: [1.6, 1.72], hips: 0.71, goes: { walk: 0.9, run: 1.733, creep: 0.804 }, holdsAt: 0.7, crownAt: 0.75, hasBow: false, looksWith: 'its eyes', hangsBy: /^foot/, falls: 'delighted', trails: 'ray2L', wide: 0.38, treads: 100 },
  { name: 'dachshund', tall: [1.27, 1.37], hips: 0.33, goes: { walk: 0.72, run: 1.56, creep: 0.52 }, holdsAt: 0.5, crownAt: 0.65, hasBow: false, looksWith: 'its eyes', hangsBy: /^(hand|fing)/, falls: 'afraid', trails: 'tail3', wide: 0.3, treads: 100 },
] as const;

it('knows every one of the crew that has a model file', () => expect(KNOWN.map(({ name }) => name)).toEqual(CREW.filter(({ model }) => model).map(({ name }) => name)));

describe.each(KNOWN)('the storybook $name', ({ name: who, tall, hips: hipsAt, goes, holdsAt, crownAt, hasBow, looksWith, hangsBy, falls, trails, wide, treads }) => {
  const FILE = new URL(`../src/crew/storybook/${who}.glb`, import.meta.url);
  const bytes = () => { const file = readFileSync(FILE); return file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer; };
  const model = readModel(bytes());
  const fox = animalNamed(who);
  fox.model!.give(bytes());

  const TICK = 1 / 60;
  const at = (x: number, y: number, z: number, more: Partial<Player> = {}): Player => ({ ...placePlayer(x, y, z), standing: true, ...more });
  const WALL_AHEAD: Doing = { hold: { on: 'wall', out: [0, 1] } };
  const CEILING: Doing = { hold: { on: 'ceiling' } };
  const ROPE: Doing = { hold: { on: 'rope', up: [0, 1, 0], isPulled: false } };

  interface Moment { readonly player: Player; readonly doing?: Doing }
  /** Plays the fox through moments, one each 60th of a second, calling back with its pose at each. */
  function play(moments: number, moment: (i: number) => Moment, each: (pose: Pose, i: number, player: Player) => void, motion = createMotion(0, fox.habits)) {
    for (let i = 0; i < moments; i++) {
      const { player, doing } = moment(i);
      motion.advance(player, TICK, undefined, doing);
      each(motion.pose(), i, player);
    }
    return motion;
  }
  const meshOf = (figure: Figure) => {
    let found: THREE.SkinnedMesh | undefined;
    figure.object.traverse((one) => { if (one instanceof THREE.SkinnedMesh) found = one; });
    return found!;
  };
  /** Every corner as drawn, or those that go most with some of its bones, but for the crossbow it has put away, in metres. */
  function corners(figure: Figure, on?: RegExp): THREE.Vector3[] {
    figure.object.updateMatrixWorld(true);
    const mesh = meshOf(figure);
    mesh.skeleton.update();
    const [index, weight] = [mesh.geometry.getAttribute('skinIndex'), mesh.geometry.getAttribute('skinWeight')];
    const found: THREE.Vector3[] = [];
    for (let i = 0; i < index.count; i++) {
      const name = mesh.skeleton.bones[index.getX(i)].name;
      if (name === 'bow' || weight.getX(i) < 0.5 || (on && !on.test(name))) continue;
      found.push(mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld).multiplyScalar(2));
    }
    return found;
  }
  const posed = (pose: Pose, x = 0, y = 0, z = 0, facing = 0) => {
    figure.place(x, y, z, facing);
    figure.apply(pose);
    return figure;
  };
  const figure = createFigure(fox);
  const least = (values: number[]) => values.reduce((a, b) => Math.min(a, b), Infinity);
  const most = (values: number[]) => values.reduce((a, b) => Math.max(a, b), -Infinity);
  const PAWS = /^(hand|fing)/;

  describe('its file', () => {
    it('is light enough for a phone: under 560 KB, 8,500 triangles and one draw besides its shadow', () => {
      const triangles = model.triangles.length / 3;
      console.log(`the ${who}: ${triangles} triangles, ${model.bones.length} bones, ${Object.keys(model.clips).length} clips, ${Math.round(bytes().byteLength / 1000)} KB`);
      expect(bytes().byteLength).toBeLessThan(560_000);
      expect(triangles).toBeLessThan(8500);
      const meshes: THREE.Mesh[] = [];
      figure.object.traverse((one) => { if (one instanceof THREE.Mesh) meshes.push(one); });
      expect(meshes.length).toBe(2);
      expect(meshOf(figure).geometry.getAttribute('position').count).toBe(triangles * 3);
    });

    it('is one shape however many are drawn, which goes with the last of them', () => {
      // A model of its own, which none of the other tests draw.
      fox.model!.give(bytes());
      const [first, second] = [createFigure(fox), createFigure(fox)];
      const { geometry } = meshOf(first);
      expect(meshOf(second).geometry).toBe(geometry);
      let gone = 0;
      geometry.addEventListener('dispose', () => gone++);
      first.dispose();
      first.dispose();
      expect(gone).toBe(0);
      second.dispose();
      expect(gone).toBe(1);
      const next = createFigure(fox);
      expect(meshOf(next).geometry).not.toBe(geometry);
      next.dispose();
    });

    it('keeps of its face\'s shapes only the corners they move, and moves those as they say', () => {
      const shapes = meshOf(figure).geometry.morphAttributes.position!;
      expect(shapes.reduce((sum, { array }) => sum + array.length, 0)).toBe(model.shapes.reduce((sum, { by }) => sum + by.length, 0));
      model.shapes.forEach(({ name, corners, by }, k) => {
        const shape = shapes[k] as THREE.BufferAttribute;
        expect([shape.name, shape.count]).toEqual([name, model.triangles.length]);
        const wanted = new Map(Array.from(corners, (corner, i) => [corner, [...by.subarray(i * 3, i * 3 + 3)]]));
        const wrong = Array.from(model.triangles).findIndex((corner, i) => (wanted.get(corner) ?? [0, 0, 0]).some((much, j) => shape.getComponent(i, j) !== much || [shape.getX(i), shape.getY(i), shape.getZ(i)][j] !== much));
        expect(wrong).toBe(-1);
      });
    });

    it('ties every corner to its bones with whole weights', () => {
      for (let i = 0; i < model.weights.length; i += 4) {
        const sum = model.weights[i] + model.weights[i + 1] + model.weights[i + 2] + model.weights[i + 3];
        if (sum !== 255 || most([...model.joints.subarray(i, i + 4)]) >= model.bones.length) throw new Error(`corner ${i / 4}`);
      }
    });

    it('has a face that can feel, blink, look and speak', () => {
      expect(model.shapes.map(({ name }) => name).sort()).toEqual(['afraid', 'alert', 'blink', 'delighted', 'look left', 'look up', 'sly', 'speak', 'straining']);
      for (const { name, by } of model.shapes) expect(most([...by].map(Math.abs)), name).toBeGreaterThan(0.005);
    });

    it('has clips that go round without a jump, and ends of those that do not that are near how it stands', () => {
      for (const { name, loops, tracks } of Object.values(model.clips)) {
        if (!loops) continue;
        for (const { values, isMove, times } of tracks) {
          if (times.length < 2) continue;
          const size = isMove ? 3 : 4;
          const last = values.length - size;
          for (let k = 0; k < size; k++) if (Math.abs(Math.abs(values[k]) - Math.abs(values[last + k])) > 0.004) throw new Error(`${name} does not close`);
        }
      }
    });

    it('is refused if it is something else', () => expect(() => readModel(new ArrayBuffer(64))).toThrow('not a GLB'));
  });

  describe('what it plays', () => {
    it('has a clip for everything the crew do, and every clip is played by something', () => {
      const played = new Set<string>();
      const note = (pose: Pose) => {
        expect(pose.performance!.layers.length).toBeGreaterThan(0);
        for (const { clips, weight } of pose.performance!.layers) for (const { clip, weight: share } of clips) {
          expect(model.clips[clip], clip).toBeDefined();
          if (weight * share > 0.5) played.add(clip);
        }
      };
      for (const showing of SHOWINGS) play(Math.round((showing.name === 'Standing' ? 26 : 5) / TICK), (i) => showing.at(i * TICK), note);
      // Turned on the spot, as by what it aims at; pulled in by the hook; and on the rope and the wall and ceiling without moving.
      for (const yaw of [2, -2]) play(60, () => ({ player: at(0, 0, 0), doing: { aim: { yaw, pitch: 0 } } }), note);
      play(60, () => ({ player: at(0, 1, 0, { standing: false }), doing: { hold: { on: 'rope', up: [0, 1, 0], isPulled: true } } }), note);
      play(60, () => ({ player: at(0, 0, 0), doing: { play: 'take', tableAt: 0.9 } }), note);
      for (const beside of [0.48, -0.48]) play(60, () => ({ player: at(0, 0, 0), doing: { play: 'hug', beside } }), note);
      play(60, () => ({ player: at(0, 0, 0), doing: { play: 'bonk', strikesAt: 1.75 } }), note);
      for (const banks of [1, -1]) play(90, () => ({ player: at(0, 0, 0), doing: { play: 'glide laden', banks } }), note);
      for (const doing of [WALL_AHEAD, CEILING, ROPE]) play(60, () => ({ player: at(0, 1, 0, { standing: false }), doing }), note);
      // The bat's chair is the tavern's, which plays that itself (test/tavern.test.ts).
      expect(Object.keys(model.clips).filter((clip) => !played.has(clip))).toEqual(who === 'bat' ? ['astride'] : []);
    });

    it('strides with the ground: its paces go as far as it does', () => {
      // 1.4 m/s for 4 s is 5.6 m; 3.5 m/s, 14 m; crouched at 0.9 m/s, 3.6 m.
      for (const [clip, pace, crouching, strides] of [['walk', 0.7, false, 5.6 / goes.walk], ['run', 1.75, false, 14 / goes.run], ['creep', 0.45, true, 3.6 / goes.creep]] as const) {
        let [rounds, before] = [0, 0];
        play(240 + 60, (i) => ({ player: at(0, 0, -pace * i * TICK, { vz: -pace, crouching }) }), (pose, i) => {
          const now = pose.performance!.layers[0].clips.find((one) => one.clip === clip)!.at;
          if (i > 60) rounds += (((now - before) % 1) + 1) % 1;
          before = now;
        });
        expect(Math.abs(rounds - strides), clip).toBeLessThan(0.15);
      }
    });
  });

  describe('its feet', () => {
    it('stand it as tall as it should be, on the ground, its body within the player\'s', () => {
      play(60, () => ({ player: at(0, 0, 0) }), (pose, i) => {
        if (i < 59) return;
        const all = corners(posed(pose));
        expect(most(all.map(({ y }) => y))).toBeGreaterThan(tall[0]);
        expect(most(all.map(({ y }) => y))).toBeLessThan(tall[1]);
        expect(Math.abs(least(all.map(({ y }) => y)))).toBeLessThan(0.01);
        const trunk = corners(figure, /^(hips|spine|chest|thigh)/);
        expect(most(trunk.map(({ x, z }) => Math.hypot(x, z)))).toBeLessThan(wide);
      });
    });

    it('stay where they are put, at every pace: a sole on the ground does not slide', () => {
      for (const [pace, crouching] of [[0.7, false], [1.75, false], [0.45, true]] as const) {
        let before: THREE.Vector3[] | undefined;
        let [slid, held] = [0, 0];
        play(180, (i) => ({ player: at(0, 0, -pace * i * TICK, { vz: -pace, crouching }) }), (pose, i, player) => {
          if (i < 90) return;
          const soles = corners(posed(pose, 0, 0, player.z), /^foot/);
          if (before) soles.forEach((now, k) => {
            // On the ground now and a picture ago, within 4 mm.
            if (now.y > 0.004 || before![k].y > 0.004) return;
            held++;
            slid = Math.max(slid, Math.hypot(now.x - before![k].x, now.z - before![k].z));
          });
          before = soles;
        });
        expect(held).toBeGreaterThan(treads);
        // In metres a picture. The ground itself goes by at 15 to 58 mm.
        expect(slid, `at ${pace * 2} m/s`).toBeLessThan(0.006);
      }
    });

    it('are heard as they come down: a step is counted as a sole touches the ground, at every pace', () => {
      for (const [pace, crouching] of [[0.7, false], [1.75, false], [0.45, true]] as const) {
        const isDown = [true, true, true, true];
        const [touched, counted]: number[][] = [[], []];
        let steps = 0;
        const motion = createMotion(0, fox.habits);
        play(240, (i) => ({ player: at(0, 0, -pace * i * TICK, { vz: -pace, crouching }) }), (pose, i) => {
          if (i > 60 && motion.steps > steps) counted.push(i);
          steps = motion.steps;
          if (i < 50) return;
          posed(pose);
          // A front paw comes down too, of one that goes on all fours.
          [/^footL/, /^footR/, /^(hand|fing)L/, /^(hand|fing)R/].forEach((foot, k) => {
            const now = least(corners(figure, foot).map(({ y }) => y)) < 0.008;
            if (now && !isDown[k]) touched.push(i);
            isDown[k] = now;
          });
        }, motion);
        expect(counted.length).toBeGreaterThan(5);
        // Each within 5 pictures of 60 a second: less than anybody hears.
        for (const step of counted.slice(1, -1)) expect(least(touched.map((one) => Math.abs(one - step))), `at ${pace * 2} m/s, picture ${step}`).toBeLessThanOrEqual(5);
      }
    });

    it('are never in the floor by more than 1.5 cm, nor both off it by more than a run\'s hop', () => {
      for (const [pace, crouching] of [[0, false], [0.7, false], [1.75, false], [0, true], [0.45, true]] as const) {
        play(150, (i) => ({ player: at(0, 0, -pace * i * TICK, { vz: -pace, crouching }) }), (pose, i) => {
          if (i < 60 || i % 4 > 0) return;
          const lowest = least(corners(posed(pose)).map(({ y }) => y));
          expect(lowest).toBeGreaterThan(-0.015);
          expect(lowest).toBeLessThan(pace > 1 ? 0.12 : 0.02);
        });
      }
    });
  });

  describe('its paws', () => {
    const settled = 60;
    it('are on the wall it climbs, up, down and along, and nothing of it is in the wall', () => {
      for (const [up, along] of [[0.35, 0], [-0.35, 0], [0, 0.35], [0, -0.35], [0, 0]]) {
        let [deepest, nearest] = [Infinity, Infinity];
        play(settled + 90, (i) => ({ player: at(along * i * TICK, 5 + up * i * TICK, 0, { standing: false }), doing: WALL_AHEAD }), (pose, i) => {
          if (i < settled || i % 5 > 0) return;
          posed(pose);
          deepest = Math.min(deepest, least(corners(figure).map(({ z }) => z)));
          nearest = Math.min(nearest, least(corners(figure, PAWS).map(({ z }) => z)));
          // One paw at least is on it at every moment, within 1.5 cm.
          expect(least(corners(figure, PAWS).map(({ z }) => z))).toBeLessThan(-0.25 + 0.015);
        });
        expect(deepest, `${up} ${along}`).toBeGreaterThan(-0.25 - 0.01);
        expect(nearest).toBeLessThan(-0.25 + 0.01);
      }
    });

    it('are up at the ceiling it hangs from, still or going along, and nothing of it is in the ceiling', () => {
      for (const pace of [0, 0.3]) {
        play(settled + 90, (i) => ({ player: at(0, 1, -pace * i * TICK, { standing: false, vz: -pace }), doing: CEILING }), (pose, i) => {
          if (i < settled || i % 5 > 0) return;
          const highest = most(corners(posed(pose)).map(({ y }) => y));
          expect(highest).toBeLessThan(1.85 + 0.01);
          expect(most(corners(figure, hangsBy).map(({ y }) => y))).toBeGreaterThan(1.85 - 0.025);
        });
      }
    });

    it('are on the rope, over where it is drawn from, and its head is not', () => {
      play(settled + 60, (i) => ({ player: at(0, 1 + 0.6 * i * TICK, 0, { standing: false }), doing: ROPE }), (pose, i) => {
        if (i < settled || i % 5 > 0) return;
        posed(pose);
        const paws = corners(figure, PAWS);
        // It hangs down the body's middle to 1.65 m over the feet.
        expect(most(paws.map(({ y }) => y))).toBeGreaterThan(1.65);
        expect(least(paws.map(({ x, z }) => Math.hypot(x, z)))).toBeLessThan(0.03);
        expect(least(corners(figure, /^head/).filter(({ y }) => y > 1.65).map(({ x, z }) => Math.hypot(x, z)))).toBeGreaterThan(0.012);
      });
    });

    it('stay on a rope that swings, whichever way it faces, and its feet are left behind', () => {
      for (const facing of [0, Math.PI / 2, 2.4, -2]) {
        const [aheadX, aheadZ] = [-Math.sin(facing), -Math.cos(facing)];
        const up = [aheadX * Math.SQRT1_2, Math.SQRT1_2, aheadZ * Math.SQRT1_2] as const;
        const motion = createMotion(0, fox.habits);
        for (let i = 0; i < 90; i++) motion.advance(at(0, 0, 0, { standing: false }), TICK, facing, { hold: { on: 'rope', up, isPulled: false } });
        posed(motion.pose(), 0, 0, 0, facing);
        // The rope is held over the middle of it: the paws stay there, and the hips are behind them.
        const ahead = (on: RegExp) => { const all = corners(figure, on); return all.reduce((sum, { x, z }) => sum + (x * aheadX + z * aheadZ) / all.length, 0); };
        const aside = (on: RegExp) => { const all = corners(figure, on); return all.reduce((sum, { x, z }) => sum + (x * aheadZ - z * aheadX) / all.length, 0); };
        expect(Math.abs(ahead(PAWS)), `${facing}`).toBeLessThan(0.25);
        expect(ahead(/^hips/), `${facing}`).toBeLessThan(-0.2);
        expect(Math.abs(aside(/^hips/)), `${facing}`).toBeLessThan(0.15);
      }
    });

    it('hold what it carries out before its body, and the crossbow only when it aims', () => {
      play(90, () => ({ player: at(0, 0, 0), doing: { isCarrying: true } }), (pose, i) => {
        if (i < 89) return;
        posed(pose);
        const { x, y, z } = figure.pawsAt();
        const front = least(corners(figure, /^(hips|spine|chest)/).map((corner) => corner.z));
        expect(z * 2).toBeLessThan(front);
        expect(Math.abs(x * 2)).toBeLessThan(0.05);
        expect(y * 2).toBeGreaterThan(holdsAt);
        expect(pose.performance!.bow).toBe(0);
      });
      play(60, () => ({ player: at(0, 0, 0), doing: { aim: { yaw: 0, pitch: 0.5 } } }), (pose, i) => {
        if (i < 59) return;
        expect(pose.performance!.bow).toBe(1);
        expect(pose.performance!.aimUp).toBeCloseTo(0.5, 2);
        posed(pose);
        const bow = meshOf(figure).skeleton.bones.find(({ name }) => name === 'bow');
        // Only the fox has one; the others point with their paws.
        expect(bow?.scale.x).toBe(hasBow ? 1 : undefined);
        // They are up before it, higher than it carries.
        expect(figure.pawsAt().y * 2).toBeGreaterThan(holdsAt + 0.15);
      });
    });
  });

  describe('its movements for the scenes', () => {
    const metresOf = ({ x, y, z }: { x: number; y: number; z: number }) => new THREE.Vector3(x, y, z).multiplyScalar(2);
    const pictures = (seconds: number) => Math.round(seconds / TICK);

    it.each([0.6, 0.75, 0.9])('has both paws about a thing on a table %s m high as it takes it, and then lifts it', (tableAt) => {
      const { taken } = model.clips.take.marks;
      const places: THREE.Vector3[] = [];
      play(pictures(1.9), () => ({ player: at(0, 0, 0), doing: { play: 'take', tableAt } }), (pose, i) => {
        posed(pose);
        if (i === pictures(taken)) {
          for (const [side, sign] of [['L', -1], ['R', 1]] as const) {
            const paw = corners(figure, new RegExp(`^(hand|fing)${side}`));
            // The lowest of it is on the table, within 3 cm, and it is on its own side of the thing.
            expect(Math.abs(least(paw.map(({ y }) => y)) - tableAt), side).toBeLessThan(0.03);
            expect((sign * paw.reduce((sum, { x }) => sum + x, 0)) / paw.length, side).toBeGreaterThan(0.03);
          }
        }
        places.push(metresOf(figure.pawsAt()));
      });
      // Within its reach, before it; and held before its chest or its face at the end, wherever it was from.
      const [from, held] = [places[pictures(taken)], places.at(-1)!];
      expect(-from.z).toBeGreaterThan(0.25);
      expect(-from.z).toBeLessThan(0.6);
      expect(-held.z).toBeGreaterThan(0.15);
      expect(Math.abs(held.x)).toBeLessThan(0.03);
      if (tableAt < 0.7) expect(held.y).toBeGreaterThan(from.y);
    });

    it('puts away what it holds from where it held it, and is done with it by the time it says', () => {
      const { gone } = model.clips['put away'].marks;
      const places: THREE.Vector3[] = [];
      const motion = play(pictures(1.9), () => ({ player: at(0, 0, 0), doing: { play: 'take' } }), (pose) => { posed(pose); places.push(metresOf(figure.pawsAt())); });
      const held = places.at(-1)!;
      play(pictures(gone) + 1, () => ({ player: at(0, 0, 0), doing: { play: 'put away' } }), (pose) => { posed(pose); places.push(metresOf(figure.pawsAt())); }, motion);
      expect(places[pictures(1.9)].distanceTo(held)).toBeLessThan(0.02);
      // Drawn in against its body, and down.
      expect(places.at(-1)!.y).toBeLessThan(held.y - 0.05);
      expect(-places.at(-1)!.z).toBeLessThan(-held.z);
    });

    it('goes from each to the next with no bone that jumps', () => {
      const turns = new Map<string, THREE.Quaternion>();
      let most = { by: 0, what: '' };
      const motion = createMotion(0, fox.habits);
      const own = ['take', 'put away', 'wave on', 'fly', 'glide', 'out over the sill', 'on to the sill', 'out of the hole', 'behind bars', 'waves through', 'behind bars', 'hug', 'look up for it', 'caught it', 'look up for it', 'missed it', 'held by the scruff', 'bonk',
        'fly laden', 'glide laden', 'let go', 'glide', 'bow', 'at a lock', 'it gives', 'lean on it', 'proud'].filter((clip) => clip in model.clips);
      for (const clip of own) {
        const { seconds, isAway } = model.clips[clip];
        play(pictures(seconds) + 20, () => ({ player: at(0, 0, 0), doing: { play: clip, banks: 1, beside: 0.2, strikesAt: 1.42 } }), (pose, i) => {
          for (const bone of meshOf(posed(pose)).skeleton.bones) {
            const { name } = bone;
            const seen = model.hangs.includes(name) ? bone.getWorldQuaternion(new THREE.Quaternion()) : bone.quaternion.clone();
            const by = turns.get(name)?.angleTo(seen) ?? 0;
            // One that begins away from its place is cut to.
            if (by > most.by && !(i === 0 && isAway[0])) most = { by, what: `${name} in ${clip}, picture ${i}` };
            turns.set(name, seen);
          }
        }, motion);
        turns.clear();
      }
      // As for the rest of what it does.
      expect(most.by, most.what).toBeLessThan(0.7);
    });

    if (who === 'dachshund') it('scurries as it pushes and pulls, on legs that are quick and do not jump', () => {
      for (const clip of ['push', 'pull']) {
        const mostIn = (tick: number) => {
          const [turns, motion] = [new Map<string, THREE.Quaternion>(), createMotion(0, fox.habits)];
          let most = 0;
          for (let i = 0; i < 1 / tick; i++) {
            motion.advance(at(0, 0, 0), tick, undefined, { play: clip });
            for (const { name, quaternion } of meshOf(posed(motion.pose())).skeleton.bones) {
              most = Math.max(most, turns.get(name)?.angleTo(quaternion) ?? 0);
              turns.set(name, quaternion.clone());
            }
          }
          return most;
        };
        // Its shins fold and stretch five times and more in a second. In an eighth of the time they go an eighth as far.
        expect(mostIn(TICK), clip).toBeLessThan(1.6);
        expect(mostIn(TICK / 8), clip).toBeLessThan(1.6 / 5);
      }
    });

    it('holds on to two bars of a cell, a gap to either side of the one its face is before, and has none of them in its head', () => {
      const GAP = 0.1286;
      play(pictures(4.5), () => ({ player: at(0, 0, 0), doing: { play: 'behind bars' } }), (pose, i) => {
        if (i < 40 || i % 8 > 0) return;
        posed(pose);
        for (const [side, sign] of [['L', -1], ['R', 1]] as const) {
          const off = least(corners(figure, new RegExp(`^(hand|fing)${side}`)).map(({ x, z }) => Math.hypot(x - sign * GAP * 1.5, z + BARS_AHEAD)));
          expect(off, side).toBeLessThan(0.03);
        }
        const near = corners(figure, /^head/).map(({ x, z }) => Math.min(...[-1.5, -0.5, 0.5, 1.5].map((k) => Math.hypot(x - k * GAP, z + BARS_AHEAD))));
        // A bar is 1.8 cm from its middle to its face; whiskers may touch one.
        expect(least(near)).toBeGreaterThan(0.012);
      });
    });

    it('waves a paw out beyond the bars', () => {
      let furthest = 0;
      play(pictures(1.8), () => ({ player: at(0, 0, 0), doing: { play: 'waves through' } }), (pose) => { posed(pose); furthest = Math.min(furthest, least(corners(figure, /^(hand|fing)L/).map(({ z }) => z))); });
      expect(-furthest).toBeGreaterThan(BARS_AHEAD + 0.06);
    });

    it('looks up with its paws out, and has what it catches between them', () => {
      play(pictures(2), () => ({ player: at(0, 0, 0), doing: { play: 'look up for it' } }), (pose, i) => {
        if (i < 60 || i % 10 > 0) return;
        const { x, y, z } = metresOf(posed(pose).pawsAt());
        expect(-z).toBeGreaterThan(0.2);
        expect(Math.abs(x)).toBeLessThan(0.06);
        expect(y).toBeGreaterThan(holdsAt);
      });
      const { caught } = model.clips['caught it'].marks;
      expect(caught).toBeGreaterThan(0.1);
      play(pictures(1.2), () => ({ player: at(0, 0, 0), doing: { play: 'caught it' } }), (pose, i) => {
        posed(pose);
        if (i < pictures(1.1)) return;
        const apart = figure.attach('handL').getWorldPosition(new THREE.Vector3()).distanceTo(figure.attach('handR').getWorldPosition(new THREE.Vector3())) * 2;
        expect(apart).toBeLessThan(0.25);
        expect(-metresOf(figure.pawsAt()).z).toBeGreaterThan(0.15);
      });
    });

    it('hangs by its scruff from where a fist is, its feet drawn up', () => {
      play(pictures(4), () => ({ player: at(0, 0, 0, { standing: false }), doing: { play: 'held by the scruff' } }), (pose, i) => {
        if (i < 60 || i % 12 > 0) return;
        const all = corners(posed(pose));
        expect(Math.abs(least(all.map(({ y }) => y)))).toBeLessThan(0.05);
        // The back of its neck, or of what it has round it, is there.
        const fist = new THREE.Vector3(0, SCRUFF_AT[who], 0);
        expect(least(corners(figure, /^(neck|chest|head|cape|scarf)/).map((corner) => corner.distanceTo(fist)))).toBeLessThan(0.09);
      });
    });

    it.each([1.2, 1.42, 1.75])('brings what it swings down on a helmet %s m up, and is back where it was', (strikesAt) => {
      const { lands } = model.clips.bonk.marks;
      const end = new THREE.Object3D();
      end.position.y = 0.24 / 2;
      figure.attach('grip').add(end);
      play(pictures(1), () => ({ player: at(0, 0, 0), doing: { play: 'bonk', strikesAt } }), (pose, i) => {
        posed(pose).object.updateMatrixWorld(true);
        const now = metresOf(end.getWorldPosition(new THREE.Vector3()));
        if (i === pictures(lands)) {
          expect(Math.abs(now.y - strikesAt)).toBeLessThan(0.12);
          expect(Math.abs(now.z + BONKS_FROM)).toBeLessThan(0.15);
          expect(Math.abs(now.x)).toBeLessThan(0.12);
        }
      });
      end.removeFromParent();
      expect(Math.abs(least(corners(figure).map(({ y }) => y)))).toBeLessThan(0.02);
    });

    if (who === 'bat') it('has its feet under it for what it carries, and behind it once that is let go', () => {
      const feet = (clip: string, seconds: number) => {
        let found = new THREE.Vector3();
        play(pictures(seconds), () => ({ player: at(0, 0, 0, { standing: false }), doing: { play: clip } }), (pose) => { posed(pose); found = metresOf(figure.feetAt()); });
        const hips = metresOf(meshOf(figure).skeleton.bones.find(({ name }) => name === 'hips')!.getWorldPosition(new THREE.Vector3()));
        return found.sub(hips);
      };
      for (const clip of ['fly laden', 'glide laden']) {
        const { x, y, z } = feet(clip, 1.5);
        expect(-y, clip).toBeGreaterThan(0.2);
        expect(Math.hypot(x, z), clip).toBeLessThan(0.15);
      }
      expect(feet('let go', 1).z).toBeGreaterThan(0.15);
    });
  });

  it('sits on a seat 0.46 m high, and on the floor when it is told that', () => {
    // The middle of its hips: a coat or a satchel hangs lower.
    const middle = (doing: Doing) => {
      let found = 0;
      play(60, () => ({ player: at(0, 0, 0), doing }), (pose, i) => { if (i === 59) found = corners(posed(pose), /^hips/).reduce((sum, { y }, _, all) => sum + y / all.length, 0); });
      return found;
    };
    expect(middle({ play: 'sit' }), 'on a seat').toBeGreaterThan(0.46);
    expect(middle({ play: 'sit' }) - middle({ play: 'sit', seat: 0 })).toBeCloseTo(0.46, 2);
  });

  describe('from one thing to the next', () => {
    /** A player's day: everything in turn, each cutting into the last. Seconds, and then what is so. */
    const DAY: readonly (readonly [number, Partial<Player>, Doing, (readonly [number, number, number])?])[] = [
      [0.8, {}, {}], [0.7, { vz: -0.7 }, {}], [0.9, { vz: -1.75 }, {}], [0.25, {}, {}], [0.4, { vx: 1.75 }, {}], [0.5, { vx: -1.75 }, {}],
      [0.5, { crouching: true }, {}], [0.5, { vz: -0.45, crouching: true }, {}], [0.15, {}, {}], [0.3, { standing: false, vy: 1.2 }, {}], [0.4, { standing: false, vy: -1.5 }, {}],
      [0.2, {}, {}], [0.2, { vz: -0.7 }, {}], [0.3, { standing: false, vy: 1.2 }, {}], [0.5, { standing: false }, WALL_AHEAD, [0, 0.35, 0]], [0.4, { standing: false }, WALL_AHEAD, [0.35, 0, 0]],
      [0.6, { standing: false }, CEILING, [0, 0, -0.3]], [0.5, { standing: false }, ROPE, [0, 0.6, 0]], [0.3, { standing: false }, { hold: { on: 'rope', up: [0.5, 0.7, -0.5], isPulled: true } }, [0, 2, 0]],
      [0.4, { standing: false, vy: -2 }, {}], [0.3, {}, {}], [0.8, {}, { isCarrying: true }], [0.4, { vz: -0.7 }, { isCarrying: true }], [0.02, {}, { threw: true }], [0.4, {}, {}],
      [0.6, {}, { aim: { yaw: 1.2, pitch: 0.3 } }], [0.02, {}, { aim: { yaw: 1.2, pitch: 0.3 }, shot: true }], [0.3, { vz: -0.7 }, { aim: { yaw: 1.2, pitch: -0.3 } }], [0.6, {}, { play: 'sit' }], [0.5, {}, { feels: 'afraid' }],
    ];

    /** The most any bone turns, and the hips move about their place, between two pictures of that day `tick` seconds apart. */
    function theMostOf(tick: number) {
      const turns = new Map<string, THREE.Quaternion>();
      let place = new THREE.Vector3(0, 1, 0);
      let [turn, move] = [{ by: 0, what: '' }, { by: 0, what: '' }];
      let last: THREE.Vector3 | undefined;
      const motion = createMotion(0, fox.habits);
      DAY.forEach(([seconds, state, doing, goes], step) => {
        const [x, y, z] = goes ?? [state.vx ?? 0, state.standing === false ? state.vy ?? 0 : 0, state.vz ?? 0];
        for (let i = 0; i < Math.round(seconds / tick); i++) {
          place = place.clone().add(new THREE.Vector3(x, y, z).multiplyScalar(tick));
          // What is done once is done in one picture, however short.
          const { threw, shot, ...going } = doing;
          motion.advance(at(place.x, place.y, place.z, state), tick, undefined, i === 0 ? doing : going);
          posed(motion.pose(), 0, 0, 0);
          const { bones } = meshOf(figure).skeleton;
          for (const bone of bones) {
            // What hangs turns against all it hangs from, so as to be seen to turn little: it is that which counts.
          const seen = model.hangs.includes(bone.name) ? bone.getWorldQuaternion(new THREE.Quaternion()) : bone.quaternion.clone();
          const by = turns.get(bone.name)?.angleTo(seen) ?? 0;
            if (by > turn.by) turn = { by, what: `${bone.name} in step ${step}` };
            turns.set(bone.name, seen);
          }
          const hips = bones.find(({ name }) => name === 'hips')!.getWorldPosition(new THREE.Vector3()).multiplyScalar(2);
          const by = last ? hips.distanceTo(last) : 0;
          if (by > move.by) move = { by, what: `step ${step}` };
          last = hips;
        }
      });
      return { turn, move };
    }

    it('no bone jumps, whatever cuts into what', () => {
      const { turn, move } = theMostOf(TICK);
      // Radians in a 60th of a second. The quickest it means to go is an arm thrown up in a jump; a shin in a run turns 0.57.
      expect(turn.by, turn.what).toBeLessThan(0.7);
      // Metres about its place.
      expect(move.by, move.what).toBeLessThan(0.08);
      // What is only quick goes an eighth as far in an eighth of the time; a jump goes as far as ever.
      const fine = theMostOf(TICK / 8);
      expect(fine.turn.by, fine.turn.what).toBeLessThan(0.7 / 6);
      expect(fine.move.by, fine.move.what).toBeLessThan(0.08 / 6);
    });

    it('comes up over a ledge from where it hung, though the player is put on top at once', () => {
      let before: THREE.Vector3 | undefined;
      let furthest = 0;
      // On a wall at 1.2 m a second... then 1.2 m higher and 0.7 m further on, in one picture.
      play(120, (i) => (i < 60 ? { player: at(0, i * 0.35 * TICK, 0, { standing: false }), doing: WALL_AHEAD } : { player: at(0, 59 * 0.35 * TICK + 0.6, -0.35) }), (pose, i, player) => {
        posed(pose, player.x, player.y, player.z);
        figure.object.updateMatrixWorld(true);
        const now = meshOf(figure).skeleton.bones[0].getWorldPosition(new THREE.Vector3()).multiplyScalar(2);
        if (before && i > 30) furthest = Math.max(furthest, now.distanceTo(before));
        before = now;
      });
      // The hips go 1.4 m in all, and never as much as a tenth of it in a picture.
      expect(furthest).toBeLessThan(0.14);
      expect(before!.y).toBeGreaterThan(1.2 + 0.69 + hipsAt - 0.19);
    });

    it('lets what hangs hang straight down, whatever holds it', () => {
    for (const name of model.hangs) for (const doing of [{}, CEILING]) {
      play(90, () => ({ player: at(0, 0, 0, { standing: doing !== CEILING }), doing }), (pose, i) => {
        if (i < 89) return;
        posed(pose, 0, 0, 0, 1).object.updateMatrixWorld(true);
        const bone = meshOf(figure).skeleton.bones.find((one) => one.name === name)!;
        expect(new THREE.Vector3(0, 1, 0).applyQuaternion(bone.getWorldQuaternion(new THREE.Quaternion())).y).toBeGreaterThan(0.95);
      });
    }
  });

  // Only the bat flies.
  if (who === 'bat') it('leans its whole body as it flies, about its own middle, and comes upright again when it lands', () => {
    const figure = createFigure(fox);
    const paws = () => (['handL', 'handR'] as const).map((side) => { figure.object.updateMatrixWorld(true); return figure.attach(side)!.getWorldPosition(new THREE.Vector3()); });
    const motion = createMotion(0, fox.habits);
    const go = (seconds: number, doing: Doing, more: Partial<Player> = {}) => {
      for (let i = 0; i < seconds * 60; i++) motion.advance(at(0, 5, 0, { standing: false, vy: -1, ...more }), TICK, 0, doing);
      figure.place(0, 5, 0, 0, 0);
      figure.apply(motion.pose());
      return paws();
    };
    // As he stands, one hand is on his hip and the other hangs.
    const stood = go(1, {}, { standing: true, vy: 0 });
    const level = go(1.4, { flies: { left: 0, up: 0 } });
    // Over to its left by 0.6: its left paw goes down and its right one up. It faces -z, so its left is -x.
    const [left, right] = go(1.4, { flies: { left: 0.6, up: 0 } });
    expect(left.x).toBeLessThan(right.x);
    expect(right.y - left.y - (level[1].y - level[0].y)).toBeGreaterThan(0.15);
    // Between its paws it is about where it was: a turn about its feet or a rope would take it 40 cm to the side.
    expect(left.clone().add(right).distanceTo(level[0].clone().add(level[1])) / 2).toBeLessThan(0.15);
    // Nose down, its head goes on ahead of where it was, and lower.
    const head = () => { figure.object.updateMatrixWorld(true); return figure.attach('head')!.getWorldPosition(new THREE.Vector3()); };
    go(1.4, { flies: { left: 0, up: 0 } });
    const before = head();
    go(1.4, { flies: { left: 0, up: -0.6 } });
    expect(head().z).toBeLessThan(before.z - 0.05);
    expect(head().y).toBeLessThan(before.y);
    const [l, r] = go(2.5, {}, { standing: true, vy: 0 });
    expect(Math.abs(l.y - r.y - (stood[0].y - stood[1].y))).toBeLessThan(0.06);
    figure.dispose();
  });

  it('follows joints given in place of its own, and only those', () => {
      const motion = play(60, () => ({ player: at(0, 0, 0) }), () => {});
      const turn = (name: string) => meshOf(figure).skeleton.bones.find((bone) => bone.name === name)!.quaternion.clone();
      posed(motion.pose());
      const [thigh, arm, tail] = ['thighL', 'armL', trails].map(turn);
      posed(motion.pose({ legs: [{ swing: 1.4, spread: 0.2, bend: 1.4 }, { swing: 1.4, spread: 0.2, bend: 1.4 }] }));
      expect(turn('thighL').angleTo(thigh)).toBeGreaterThan(0.8);
      expect(turn('armL').angleTo(arm)).toBeLessThan(0.002);
      expect(turn(trails).angleTo(tail)).toBeLessThan(0.002);
      // The thigh is ahead and level, as one that sits: the knee is before the hip.
      figure.object.updateMatrixWorld(true);
      const [hip, knee] = ['thighL', 'shinL'].map((name) => meshOf(figure).skeleton.bones.find((bone) => bone.name === name)!.getWorldPosition(new THREE.Vector3()));
      expect(knee.z).toBeLessThan(hip.z - 0.05);
    });
  });

  describe('its face', () => {
    const faceAfter = (moments: number, moment: (i: number) => Moment) => {
      let face: Readonly<Record<string, number>> = {};
      play(moments, moment, (pose) => { face = pose.performance!.face; });
      return face;
    };

    it('blinks every few seconds, and shuts and opens its eyes in under a quarter of a second', () => {
      let [blinks, shutFor, longest] = [0, 0, 0];
      play(20 * 60, () => ({ player: at(0, 0, 0) }), (pose) => {
        const isShut = pose.performance!.face.blink > 0.02;
        if (isShut && shutFor === 0) blinks++;
        shutFor = isShut ? shutFor + TICK : 0;
        longest = Math.max(longest, shutFor);
      });
      // Every 1.8 to 5.2 s, and now and then two together.
      expect(blinks).toBeGreaterThanOrEqual(4);
      expect(blinks).toBeLessThanOrEqual(16);
      expect(longest).toBeLessThan(0.25);
    });

    it('strains as it climbs and not as it only holds on, is afraid of a long fall, unless it can fly, and not of a jump, and is delighted with what it takes', () => {
      expect(faceAfter(90, (i) => ({ player: at(0, i * 0.35 * TICK, 0, { standing: false }), doing: WALL_AHEAD })).straining).toBeGreaterThan(0.9);
      expect(faceAfter(90, () => ({ player: at(0, 1, 0, { standing: false }), doing: WALL_AHEAD })).straining ?? 0).toBeLessThan(0.1);
      expect(faceAfter(75, (i) => ({ player: at(0, 20 - i * 0.05, 0, { standing: false, vy: -3 }) }))[falls]).toBeGreaterThan(0.9);
      expect(faceAfter(38, (i) => ({ player: at(0, 0.2, 0, { standing: false, vy: 1.5 - (i / 38) * 3 }) })).afraid ?? 0).toBeLessThan(0.1);
      expect(faceAfter(40, () => ({ player: at(0, 0, 0), doing: { isCarrying: true } })).delighted).toBeGreaterThan(0.9);
      expect(faceAfter(180, () => ({ player: at(0, 0, 0), doing: { isCarrying: true } })).delighted ?? 0).toBeLessThan(0.1);
    });

    it('is delighted when it takes something in a heist, and stoops for it if it stands', () => {
      const clips = new Set<string>();
      let face: Readonly<Record<string, number>> = {};
      play(100, (i) => ({ player: at(0, 0, 0), doing: { ...(i === 60 && { took: true }) } }), (pose) => {
        face = pose.performance!.face;
        for (const { clips: played, weight } of pose.performance!.layers) for (const { clip } of played) if (weight > 0.5) clips.add(clip);
      });
      expect(face.delighted).toBeGreaterThan(0.9);
      expect(clips).toContain('pick up');
    });

    it('shows what it is asked to, whatever else is going on', () => {
      for (const feels of ['alert', 'sly', 'afraid', 'delighted', 'straining'] as const) {
        const face = faceAfter(40, (i) => ({ player: at(0, i * 0.35 * TICK, 0, { standing: false }), doing: { ...WALL_AHEAD, feels } }));
        // But for a blink in passing, which closes wide eyes.
        expect(face[feels], feels).toBeGreaterThan(0.2);
        for (const other of ['alert', 'sly', 'afraid', 'delighted', 'straining']) if (other !== feels) expect(face[other] ?? 0).toBeLessThan(0.05);
      }
    });

    it('is alert to a guard near by that wonders, and afraid of one that is after it', () => {
      const here = { x: 0, y: 0, z: 0 };
      expect(feelingOfGuards([], here)).toBeUndefined();
      expect(feelingOfGuards([{ ...here, state: 'patrolling' }], here)).toBeUndefined();
      // 6 m off, and 20.
      expect(feelingOfGuards([{ x: 3, y: 0, z: 0, state: 'suspicious' }], here)).toBe('alert');
      expect(feelingOfGuards([{ x: 10, y: 0, z: 0, state: 'searching' }], here)).toBeUndefined();
      expect(feelingOfGuards([{ x: 3, y: 0, z: 0, state: 'suspicious' }, { x: 10, y: 0, z: 0, state: 'chasing' }], here)).toBe('afraid');
    });

    it('looks where the player looks, the eyes before the head, and nerves are quicker', () => {
      // What it glances at of itself helps or hinders: with the one seed it is to its left at first, and with the other to its right.
      const looks = (yaw: number) => {
        const [eyes, heads]: [number[], number[]] = [[], []];
        play(60, () => ({ player: at(0, 0, 0, { yaw }) }), (pose) => {
          eyes.push(pose.performance!.face['look left'] * Math.sign(yaw));
          heads.push(pose.performance!.look.left * Math.sign(yaw));
        }, createMotion(0, fox.habits, yaw > 0 ? 1 : 6));
        return { eyes, heads };
      };
      // To its left; but one whose eyes are there already as it stands takes them only a little further that way, and has all their way to the right.
      const most = fox.habits.temper?.eyesLeft;
      if (most !== undefined) expect(Math.max(...looks(0.9).eyes)).toBeLessThanOrEqual(most);
      const { eyes, heads } = looks(most === undefined ? 0.9 : -0.9);
      // Both of them go there; the eyes are most of the way within a tenth of a second, when the fox's head has barely begun and the mouse's is there.
      expect(eyes[6]).toBeGreaterThan(0.6);
      if (looksWith === 'its eyes') expect(heads[6]).toBeLessThan(0.35);
      else expect(heads[6]).toBeGreaterThan(0.4);
      expect(heads[59]).toBeCloseTo(0.63, 1);
    });
  });

  describe('what trails', () => {
    it('is thrown out by a turn, swings on past a stop, and comes to rest', () => {
      const performer = createPerformer(model.clips);
      const cue = { seconds: TICK, speed: 0, rise: 0, aside: 0, turning: 0, lookLeft: 0, lookUp: 0, standing: true, crouching: false, fallSpeed: 0, doing: {} };
      for (let i = 0; i < 20; i++) performer.advance({ ...cue, speed: 1.75, turning: 5 });
      // Turning left, the tail is left behind to its right, its root before its tip.
      const [root, , tip] = performer.performance.tail;
      expect(root.left).toBeLessThan(-0.2);
      expect(Math.abs(tip.left)).toBeLessThan(Math.abs(root.left));
      const after: number[] = [];
      for (let i = 0; i < 240; i++) {
        performer.advance(cue);
        after.push(performer.performance.tail[1].left);
      }
      expect(most(after)).toBeGreaterThan(0.02);
      expect(Math.abs(after.at(-1)!)).toBeLessThan(0.005);
    });
  });

  describe('its file\'s coming', () => {
    afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
    const coming = () => ({ ...fox, model: modelSource(`https://castle.test/${who}.glb`) });

    it('changes the plain one for it where it stands, with what it had on', async () => {
      vi.stubGlobal('fetch', async () => new Response(bytes()));
      const animal = coming();
      const drawn = createFigure(animal);
      const crown = new THREE.Object3D();
      drawn.attach('head').add(crown);
      drawn.place(1, 0, 2, 0);
      const plain = meshOf(drawn).geometry.getAttribute('position').count;
      await animal.model.load();
      await Promise.resolve();
      const now = meshOf(drawn);
      expect(now.geometry.getAttribute('position').count).not.toBe(plain);
      expect(now.geometry.morphAttributes.position!.length).toBe(9);
      expect(crown.parent).toBe(drawn.attach('head'));
      drawn.object.updateMatrixWorld(true);
      // On top of its head, over where it was put.
      expect(crown.getWorldPosition(new THREE.Vector3()).toArray().map((value) => Math.round(value * 20) / 20)).toEqual([1, crownAt, 2]);
    });

    it('goes on as the plain one if it cannot be had, and asks again for the next', async () => {
      const said = vi.spyOn(console, 'warn').mockImplementation(() => {});
      vi.stubGlobal('fetch', async () => new Response('', { status: 404 }));
      const animal = coming();
      const drawn = createFigure(animal);
      expect(await animal.model.load()).toBeUndefined();
      expect(meshOf(drawn).geometry.getAttribute('position').count).toBe(meshOf(createFigure(plainAnimalNamed(who))).geometry.getAttribute('position').count);
      expect(said).toHaveBeenCalled();
      vi.stubGlobal('fetch', async () => new Response(bytes()));
      expect((await animal.model.load())!.bones.length).toBe(model.bones.length);
    });
  });

  describe('its other outfits', () => {
    afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
    const OUTFITS = readdirSync(new URL('../src/crew/storybook/outfits', import.meta.url)).filter((name) => name.startsWith(who)).map((name) => Number(name.slice(who.length, -4)) as Outfit);
    const fileOf = (outfit: Outfit) => { const file = readFileSync(new URL(`../src/crew/storybook/outfits/${who}${outfit}.glb`, import.meta.url)); return file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer; };

    it.each(OUTFITS)('%i: the same bones and faces, with its own clips and no more to fetch than it has to', (outfit) => {
      const source = modelSource('own');
      const own = source.give(bytes());
      const worn = source.give(fileOf(outfit), outfit);
      expect(worn.bones).toEqual(own.bones);
      expect(worn.shapes.map(({ name }) => name)).toEqual(own.shapes.map(({ name }) => name));
      expect(worn.clips).toBe(own.clips);
      expect(worn.places.length).toBeGreaterThan(1000);
      expect([...worn.faces]).not.toEqual([...own.faces]);
      // The animal's own file is some 300 kB, most of it clips.
      expect(fileOf(outfit).byteLength).toBeLessThan(460_000);
      // Nothing of it is lower than its own clothes go, and it is no taller by more than a hat.
      const heights = (model: typeof own) => Array.from({ length: model.places.length / 3 }, (_, i) => model.places[i * 3 + 1]);
      expect(Math.min(...heights(worn))).toBeGreaterThan(Math.min(...heights(own)) - 0.005);
      expect(Math.max(...heights(worn)) - Math.max(...heights(own))).toBeLessThan(0.45);
    });

    it('is worn once both files are here, and its own if only the outfit\'s cannot be had', async () => {
      const [first] = OUTFITS;
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const served = new Map<string, () => Response>([['own', () => new Response(bytes())], ['worn', () => new Response('', { status: 404 })]]);
      vi.stubGlobal('fetch', async (url: string) => served.get(url)!());
      const source = modelSource('own', (outfit) => (outfit === first ? 'worn' : undefined));
      const own = await source.load();
      source.wear(first);
      expect(source.model, 'not its own while the outfit is on its way').toBeUndefined();
      expect(await source.load()).toBe(own);
      expect(source.model).toBe(own);
      served.set('worn', () => new Response(fileOf(first)));
      const worn = await source.load();
      expect(worn).not.toBe(own);
      expect(source.model).toBe(worn);
      // An outfit that is not made yet, and its own again.
      for (const outfit of [5, 2] as const) {
        source.wear(first === outfit ? 3 : outfit);
        expect(source.model).toBe(own);
      }
    });
  });

  describe('each picture', () => {
    it('is moved, blended and posed in well under a millisecond [timed]', () => {
      const motion = createMotion(0, fox.habits);
      const pictures = 3000;
      // It walks, runs, stands and creeps in turn, on foot, where most of its time is spent.
      const paces = [0.7, 1.75, 0, 0.45];
      let z = 0;
      // As for the camera and the plain fox (followCameraSpeed.test.ts): a phone is perhaps five times slower than the usual machine.
      expectWithin(`the storybook ${who}, a picture`, 0.5, () => {
        for (let i = 0; i < pictures; i++) {
          const pace = paces[Math.floor(i / 50) % 4];
          z -= pace * TICK;
          motion.advance(at(0, 0, z, { vz: -pace, crouching: pace === 0.45 }), TICK);
          posed(motion.pose(), 0, 0, z);
        }
      }, pictures);
    });
  });
});

describe('the storybook dachshund, which goes on all fours', () => {
  const file = readFileSync(new URL('../src/crew/storybook/dachshund.glb', import.meta.url));
  const dachshund = animalNamed('dachshund');
  dachshund.model!.give(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer);
  const figure = createFigure(dachshund);
  const metres = (v: number) => v * 2;
  /** After a second and a half of it: how high its head and its lower front paw are, in metres, and where it has what it carries. */
  function after(pace: number, more: Partial<Player>, doing: Doing) {
    const motion = createMotion(0, dachshund.habits);
    for (let i = 0; i < 90; i++) motion.advance({ ...placePlayer(0, 0, (-pace * i) / 60), standing: true, vz: -pace, ...more }, 1 / 60, undefined, doing);
    figure.place(0, 0, 0, 0);
    figure.apply(motion.pose());
    figure.object.updateMatrixWorld(true);
    const height = (at: 'head' | 'handL' | 'handR') => metres(figure.attach(at)!.getWorldPosition(new THREE.Vector3()).y);
    const { x, y, z } = figure.pawsAt();
    return { head: height('head'), paw: Math.min(height('handL'), height('handR')), holds: { x: metres(x), y: metres(y), z: metres(z) } };
  }

  it('is on two feet to stand and to walk, and on four to run, to hide and to creep', () => {
    for (const pace of [0, 0.7]) {
      const { head, paw } = after(pace, {}, {});
      expect(head).toBeGreaterThan(1.2);
      expect(paw).toBeGreaterThan(0.4);
    }
    for (const [pace, crouching] of [[1.75, false], [0, true], [0.45, true]] as const) {
      const { head, paw } = after(pace, { crouching }, {});
      expect(head).toBeLessThan(1.1);
      expect(paw).toBeLessThan(0.2);
    }
  });

  it('has what it carries in its paws on two, and in its mouth on four, clear of the floor', () => {
    const walking = after(0.7, {}, { isCarrying: true });
    expect(walking.holds.y).toBeGreaterThan(0.5);
    for (const [pace, crouching] of [[1.75, false], [0, true], [0.45, true]] as const) {
      const { holds, paw } = after(pace, { crouching }, { isCarrying: true });
      // Its paws are on their way over the floor still, and what it carries is well before it and over them.
      expect(paw).toBeLessThan(0.2);
      expect(holds.y).toBeGreaterThan(0.21);
      expect(holds.z).toBeLessThan(-0.3);
    }
  });

  it('gets up once when it stops, and does not go down again to do it', () => {
    const motion = createMotion(0, dachshund.habits);
    const heads: number[] = [];
    let z = 0;
    for (let i = 0; i < 150; i++) {
      // It runs for a second, and slows down to nothing in a fifth of one.
      const pace = 1.75 * Math.min(1, Math.max(0, (72 - i) / 12));
      z -= pace / 60;
      motion.advance({ ...placePlayer(0, 0, z), standing: true, vz: -pace }, 1 / 60);
      figure.place(0, 0, 0, 0);
      figure.apply(motion.pose());
      figure.object.updateMatrixWorld(true);
      if (i > 50) heads.push(metres(figure.attach('head')!.getWorldPosition(new THREE.Vector3()).y));
    }
    expect(heads[0]).toBeLessThan(1.1);
    expect(heads.at(-1)).toBeGreaterThan(1.25);
    const upAt = heads.findIndex((head) => head > 1.2);
    expect(Math.min(...heads.slice(upAt))).toBeGreaterThan(1.15);
  });

  it('gets up on two to aim, however it was going', () => {
    for (const [pace, crouching] of [[1.75, false], [0, true]] as const) {
      const { head, paw } = after(pace, { crouching }, { aim: { yaw: 0, pitch: 0 } });
      expect(head).toBeGreaterThan(1.2);
      expect(paw).toBeGreaterThan(0.5);
    }
  });
});

describe('what only one of them does', () => {
  const metresOf = (value: number) => value * 2;
  /** One of them doing something from its beginning: its lowest and highest corner, in metres, and any bone, at any second of it. */
  function doing(who: string, what: Doing, standing = true) {
    const file = readFileSync(new URL(`../src/crew/storybook/${who}.glb`, import.meta.url));
    const animal = animalNamed(who);
    const model = animal.model!.give(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer);
    const figure = createFigure(animal);
    const motion = createMotion(0, animal.habits);
    let mesh: THREE.SkinnedMesh;
    figure.object.traverse((one) => { if (one instanceof THREE.SkinnedMesh) mesh = one; });
    // It stands a while first.
    for (let i = 0; i < 30; i++) motion.advance({ ...placePlayer(0, 0, 0), standing }, 1 / 60);
    let time = 0;
    return {
      model,
      until(seconds: number) {
        while (time < seconds - 1e-6) { motion.advance({ ...placePlayer(0, 0, 0), standing }, 1 / 60, undefined, what); time += 1 / 60; }
        figure.place(0, 0, 0, 0);
        figure.apply(motion.pose());
        figure.object.updateMatrixWorld(true);
        mesh!.skeleton.update();
        const heights = Array.from({ length: mesh!.geometry.getAttribute('position').count }, (_, i) => metresOf(mesh!.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mesh!.matrixWorld).y));
        const bone = (name: string) => { const { x, y, z } = mesh!.skeleton.bones.find((one) => one.name === name)!.getWorldPosition(new THREE.Vector3()); return { x: metresOf(x), y: metresOf(y), z: metresOf(z) }; };
        return { low: heights.reduce((a, b) => Math.min(a, b)), high: heights.reduce((a, b) => Math.max(a, b)), bone };
      },
    };
  }

  it('the fox goes out over a sill 0.9 m up: on it, then outside by its paws with its face over the edge, then gone', () => {
    const out = doing('fox', { play: 'out over the sill' });
    const sat = out.until(1.15);
    // The sill is from 0.35 to 0.7 m before it.
    expect(-sat.bone('hips').z).toBeGreaterThan(0.35);
    expect(-sat.bone('hips').z).toBeLessThan(0.7);
    expect(sat.bone('hips').y).toBeGreaterThan(0.9);
    const hangs = out.until(1.75);
    expect(-hangs.bone('hips').z).toBeGreaterThan(0.75);
    expect(hangs.bone('hips').y).toBeLessThan(0.7);
    expect(hangs.bone('head').y).toBeGreaterThan(0.9);
    for (const paw of ['handL', 'handR']) {
      expect(Math.abs(hangs.bone(paw).y - 0.95)).toBeLessThan(0.05);
      expect(-hangs.bone(paw).z).toBeLessThan(0.75);
    }
    expect(out.until(2.6).high).toBeLessThan(0.9);
  });

  it('the fox gets on to a sill from hanging below it, and ends crouched on it', () => {
    const up = doing('fox', { play: 'on to the sill' });
    // It hangs there at once, and is not brought there from where it stood.
    const first = up.until(1 / 60);
    expect(first.low).toBeLessThan(-0.9);
    for (const paw of ['handL', 'handR']) expect(Math.abs(first.bone(paw).y - 0.05)).toBeLessThan(0.05);
    const last = up.until(1.4);
    expect(Math.abs(last.low)).toBeLessThan(0.015);
    expect(last.high).toBeLessThan(1.6);
  });

  it('the bat flies with its wings well over its shoulders and well under them at each beat', () => {
    const fly = doing('bat', { play: 'fly' }, false);
    const tips: number[] = [];
    // Its wrist, where its long fingers begin: the tips go further yet.
    for (let i = 60; i < 120; i++) { const { bone } = fly.until(i / 60); tips.push(bone('ray3L').y - bone('armL').y); }
    expect(Math.max(...tips)).toBeGreaterThan(0.15);
    expect(Math.min(...tips)).toBeLessThan(-0.05);
  });

  it('the bat banks by lowering the wing on the side it turns to, as much either way, and looking there', () => {
    const level = (banks: number) => { const { bone } = doing('bat', { play: 'glide', banks }, false).until(1.6); return bone('ray3L').y - bone('ray3R').y; };
    expect(Math.abs(level(0))).toBeLessThan(0.02);
    expect(level(1)).toBeLessThan(-0.08);
    expect(level(-1)).toBeCloseTo(-level(1), 1);
  });

  it('the dachshund comes up out of a hole: not seen, then a head, then on the ground on its feet', () => {
    const out = doing('dachshund', { play: 'out of the hole' });
    expect(out.until(1 / 60).high).toBeLessThan(0);
    const peeps = out.until(0.6);
    expect(peeps.high).toBeGreaterThan(0.3);
    expect(peeps.bone('chest').y).toBeLessThan(0);
    // The hole's middle is 0.6 m behind where it ends.
    expect(Math.abs(peeps.bone('chest').z - 0.6)).toBeLessThan(0.1);
    const stands = out.until(2.9);
    expect(Math.abs(stands.low)).toBeLessThan(0.015);
    expect(stands.high).toBeGreaterThan(1.25);
  });

  it('one that is asked for what it can\'t do goes on standing', () => {
    const { low, high } = doing('mouse', { play: 'fly' }).until(0.5);
    expect(Math.abs(low)).toBeLessThan(0.015);
    expect(high).toBeGreaterThan(1.15);
  });
});

describe('two of the storybook crew hugging', () => {
  const dressed = (name: string) => {
    const animal = animalNamed(name);
    const file = readFileSync(new URL(`../src/crew/storybook/${name}.glb`, import.meta.url));
    animal.model!.give(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer);
    return { animal, figure: createFigure(animal) };
  };
  const names = KNOWN.map(({ name }) => name);
  const pairs = names.flatMap((one, i) => names.slice(i).map((other) => [one, other] as const));
  it.each(names)('knows how high the shoulders of the %s are', (name) => {
    let up = 0;
    dressed(name).figure.object.updateMatrixWorld(true);
    dressed(name).figure.object.traverse((part) => { if (part.name === 'armL') up = part.getWorldPosition(new THREE.Vector3()).y * 2; });
    expect(Math.abs(up - SHOULDERS[name])).toBeLessThan(0.015);
  });
  it.each(pairs)('%s and %s are breast to breast, cheek by cheek, and as high as each other', (one, other) => {
    const both = [dressed(one), dressed(other)].map(({ animal, figure }, i) => {
      const [name, friend] = i === 0 ? [one, other] : [other, one];
      const motion = createMotion(0, animal.habits);
      const facing = i * Math.PI;
      const player = { ...placePlayer(0, 0, 0, facing), standing: true };
      for (let k = 0; k < 66; k++) motion.advance(player, 1 / 60, undefined, { play: 'hug', beside: tallerBy(name, friend) });
      figure.place(0, 0, ((i === 0 ? 1 : -1) * HUG_APART) / 4, facing);
      figure.apply(motion.pose());
      figure.object.updateMatrixWorld(true);
      const where = (bone: string) => { let found!: THREE.Vector3; figure.object.traverse((part) => { if (part instanceof THREE.Bone && part.name === bone) found = part.getWorldPosition(new THREE.Vector3()).multiplyScalar(2); }); return found; };
      return { chest: where('chest'), head: where('head'), shoulder: where('armL').lerp(where('armR'), 0.5) };
    });
    const [a, b] = both;
    expect(Math.hypot(a.chest.x - b.chest.x, a.chest.z - b.chest.z)).toBeLessThan(0.45);
    // Their necks pass one another.
    expect(Math.abs(a.head.x - b.head.x)).toBeGreaterThan(0.15);
    // Of up to 0.54 m between them, so much is left.
    expect(Math.abs(a.shoulder.y - b.shoulder.y)).toBeLessThan(0.2);
  });
});

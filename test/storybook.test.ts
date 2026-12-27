import { readFileSync } from 'node:fs';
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
import { modelSource } from '../src/crew/storybook/source';
import { placePlayer, type Player } from '../src/player/movement';

// In grid units, 2 m each, but where metres are said. The body is a cylinder 0.125 across its middle and 0.875 tall. The
// wall it climbs is 0.125 before its middle; the ceiling it hangs from is 0.925 over its feet.

/** What each was made to be, in metres: how tall to its ears, how high its hips are, and how far it goes in a stride, or for the mouse in a creep of two and a stop;
 * how wide its trunk is, the bat's short cape and all; and how many corners of its soles are seen on the ground, which are few on the bat's claws. */
const KNOWN = [
  { name: 'fox', tall: [1.8, 1.95], hips: 0.59, goes: { walk: 0.915, run: 1.733, creep: 0.804 }, holdsAt: 0.7, crownAt: 0.85, hasBow: true, looksWith: 'its eyes', hangsBy: /^(hand|fing)/, falls: 'afraid', trails: 'tail3', wide: 0.3, treads: 100 },
  { name: 'mouse', tall: [1.32, 1.4], hips: 0.325, goes: { walk: 0.52, run: 1.04, creep: 0.92 }, holdsAt: 0.4, crownAt: 0.6, hasBow: false, looksWith: 'its head', hangsBy: /^(hand|fing)/, falls: 'afraid', trails: 'tail3', wide: 0.3, treads: 100 },
  { name: 'bat', tall: [1.4, 1.5], hips: 0.33, goes: { walk: 0.76, run: 1.3, creep: 0.74 }, holdsAt: 0.45, crownAt: 0.65, hasBow: false, looksWith: 'its eyes', hangsBy: /^foot/, falls: 'delighted', trails: 'web0L', wide: 0.38, treads: 20 },
  { name: 'dachshund', tall: [1.55, 1.65], hips: 0.33, goes: { walk: 0.72, run: 1.56, creep: 0.52 }, holdsAt: 0.5, crownAt: 0.8, hasBow: false, looksWith: 'its eyes', hangsBy: /^(hand|fing)/, falls: 'afraid', trails: 'tail3', wide: 0.3, treads: 100 },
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
    it('is light enough for a phone: under 500 KB, 3,000 triangles and one draw besides its shadow', () => {
      const triangles = model.triangles.length / 3;
      console.log(`the ${who}: ${triangles} triangles, ${model.bones.length} bones, ${Object.keys(model.clips).length} clips, ${Math.round(bytes().byteLength / 1000)} KB`);
      expect(bytes().byteLength).toBeLessThan(500_000);
      expect(triangles).toBeLessThan(3000);
      const meshes: THREE.Mesh[] = [];
      figure.object.traverse((one) => { if (one instanceof THREE.Mesh) meshes.push(one); });
      expect(meshes.length).toBe(2);
      expect(meshOf(figure).geometry.getAttribute('position').count).toBe(triangles * 3);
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
      for (const doing of [WALL_AHEAD, CEILING, ROPE]) play(60, () => ({ player: at(0, 1, 0, { standing: false }), doing }), note);
      expect(Object.keys(model.clips).filter((clip) => !played.has(clip))).toEqual([]);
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
    expect(Math.abs(l.y - r.y)).toBeLessThan(0.06);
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
      const [eyes, heads]: [number[], number[]] = [[], []];
      play(60, () => ({ player: at(0, 0, 0, { yaw: 0.9 }) }), (pose) => {
        eyes.push(pose.performance!.face['look left']);
        heads.push(pose.performance!.look.left);
      });
      // To its left, both of them; the eyes are most of the way within a tenth of a second, when the fox's head has barely begun and the mouse's is there.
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

  describe('each picture', () => {
    it('is moved, blended and posed in well under a millisecond on this machine [timed]', () => {
      const motion = createMotion(0, fox.habits);
      const pictures = 3000;
      // It walks, runs, stands and creeps in turn, on foot, where most of its time is spent.
      const paces = [0.7, 1.75, 0, 0.45];
      let z = 0;
      const began = performance.now();
      for (let i = 0; i < pictures; i++) {
        const pace = paces[Math.floor(i / 50) % 4];
        z -= pace * TICK;
        motion.advance(at(0, 0, z, { vz: -pace, crouching: pace === 0.45 }), TICK);
        posed(motion.pose(), 0, 0, z);
      }
      const each = (performance.now() - began) / pictures;
      console.log(`the storybook ${who}: ${(each * 1000).toFixed(0)} µs a picture`);
      // As for the camera and the plain fox (followCameraSpeed.test.ts): a phone is perhaps five times slower than this machine.
      expect(each).toBeLessThan(0.5);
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
      expect(head).toBeGreaterThan(1.3);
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
    expect(heads.at(-1)).toBeGreaterThan(1.4);
    const upAt = heads.findIndex((head) => head > 1.3);
    expect(Math.min(...heads.slice(upAt))).toBeGreaterThan(1.25);
  });

  it('gets up on two to aim, however it was going', () => {
    for (const [pace, crouching] of [[1.75, false], [0, true]] as const) {
      const { head, paw } = after(pace, { crouching }, { aim: { yaw: 0, pitch: 0 } });
      expect(head).toBeGreaterThan(1.2);
      expect(paw).toBeGreaterThan(0.5);
    }
  });
});

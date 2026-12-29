// The house, asleep by day (docs/ASLEEP.md): the drawn curtains of a few bedchambers, and who is asleep behind them.
import * as THREE from 'three';
import { createGaoler, HOW_ASLEEP, loudnessOf, type Noise } from '../../guards/gaoler';
import { setAsleep } from '../../guards/live';
import { GUARD_MODELS } from '../../guards/storybook/houses';
import { createHouseGuard, inRed, type HouseGuard } from '../../guards/storybook/view';
import { houseOf, type HouseName } from '../../houses';
import { BEAR_SAYS, CURTAIN, GOOSE_SAYS, MOUSE_SAYS, SLEEPER } from '../../heist/lightSleeper';
import { underMachines } from '../../machines/cover';
import { BAR_LOWER, BAR_OUT } from '../../props/crookedHook';
import { hangingBar } from '../../props/hangingBar';
import { prizeVaultOf } from '../../floorplan/strongroom';
import { byHook, COUSINS_TABLE, crownHookIn, type CrownHook } from '../crownHook';
import { bellHookIn } from '../bellHook';
import { leavesOf } from '../doors';
import { feature } from '../feature';
import type { RoomLamp } from '../daylight';
import { frameOf } from '../halfWall';
import { FLOOR, HALF_WALL } from '../measures';
import { OUT } from '../../minigames/paw/measures';
import { metres, METRES_PER_UNIT } from '../../scale';
import { createSittingGoose } from '../sittingGoose';
import { airSeenFrom, lineOfSun, sunBetween } from '../sleepersInTheSun';
import { stayedBehind } from '../stayedBehind';
import { POT } from '../../potsFitting';
import { NIGHT_LIGHT } from '../../nightLightFitting';
import { curtainsOver, potBy, sleepersIn, SLEEPS, type Sleepers } from '../sleepers';

declare module '../feature' {
  interface Made { sleepers: Sleepers }
}

/** How lit they are, by what comes in between the curtains. */
const DIM = 0.3;
/** By the candle on a table, as the gaoler is. */
const BY_CANDLE = 0.75;
/** The cousin's brush is out beside his chair: behind it, seen from its end, it is only a large pale shape before the crown's hook. */
const BRUSH_ASIDE = -1.1;
/** And the light of a night light, and how lit whoever sleeps by it is. */
const BY_NIGHT = { strength: 0.6, reach: 2.2 };
const NIGHT_LIT = 0.6;
const SUPPER_CANDLE = { strength: 0.8, reach: 3 };
/** And in the light of the top room; and so high is the ceiling there, for the chains. */
const [IN_LIGHT, TOP] = [0.85, FLOOR * 2 - metres(0.4)] as const;

/** The day between two curtains that swing, one across and one high: as bright as it is in the middle, and fading over the cloths and to its ends. */
function dayBetween(colour: number): THREE.BufferGeometry {
  const plane = new THREE.PlaneGeometry(1, 1, 12, 8);
  const [at, day] = [plane.getAttribute('position'), new THREE.Color(colour)];
  const bright = Array.from({ length: at.count }, (_, i) => {
    const [across, up] = [1 - Math.abs(at.getX(i)) * 2, 1 - Math.abs(at.getY(i)) * 2];
    // A hard core a third as wide as all of it, for the gap itself.
    return (across > 0.66 ? 1 : 0.42 * (across / 0.66) ** 2) * Math.min(1, up * 5);
  });
  plane.setAttribute('color', new THREE.Float32BufferAttribute(bright.flatMap((share) => [day.r * share, day.g * share, day.b * share]), 3));
  return plane;
}

/** The cousin at his supper table, with his face to the wall and his back to the crown. */
function cousinAt(hook: CrownHook): Sleepers {
  const { room, at: [x, y], out: [ox, oy], base } = hook;
  const { wide, deep, high } = COUSINS_TABLE;
  const [sx, sy] = byHook(hook, OUT.guard);
  return {
    models: [{ kind: 'Gaoler table', width: wide, length: high, version: 0, furniture: { design: 'With supper', timber: 'oak', depth: deep } }],
    // He is in the way too, and his chair.
    pieces: [{ model: 0, room, at: [x, y, base], facing: Math.atan2(oy, ox), block: { width: wide, from: 0, to: OUT.hook, height: high } }],
    // His face is to the wall: a guard's model looks the other way from its `facing`.
    asleep: [{ room, at: [sx, sy, base], facing: Math.atan2(oy, ox), how: 'seated', isGuest: true }],
  };
}

export const sleepers = feature({
  name: 'sleepers',

  make({ storeys, plan, windows, chance, made: { furnishings, lamps, doors } }) {
    // One of the family in their own vault, with the crown behind him (crownHook.ts).
    const hook = crownHookIn(storeys);
    if (hook && prizeVaultOf(plan)) return cousinAt(hook);
    // The one who didn't go out on the lake with the rest.
    if (plan.recipe.household === 'on the lake') return stayedBehind({ storeys, furnishings, lamps, leavesIn: leavesOf(doors) });
    const how = plan.recipe.household === 'asleep until spring' ? 'inBed' : plan.recipe.household === 'asleep by day' ? SLEEPS[plan.recipe.house as HouseName] : plan.recipe.household === 'asleep by night' ? 'onBack' : undefined;
    if (!how) return { models: [], pieces: [], asleep: [] };
    const visited = new Set(plan.critical?.stops.flatMap((one) => (one.given ? [one.room] : [])) ?? []);
    const bedside = plan.critical?.stops.flatMap((one) => (one.given && 'purpose' in one.asked && one.asked.purpose === 'best bedchamber' ? [one.room] : []))[0];
    const asleep = sleepersIn({ storeys, windows, furnishings, lamps, leavesIn: leavesOf(doors), chance, visited, bedside, how });
    const rooms = new Set(asleep.map(({ room }) => room));
    // And one over the great bell, in the light, with his face to whoever comes (bellHook.ts).
    const bell = bellHookIn(storeys);
    const byBell = bell && { room: bell.room, at: [...byHook(bell, BAR_OUT), bell.base - BAR_LOWER] as const, facing: Math.atan2(-bell.out[1], -bell.out[0]), how: 'hanging' as const, isInLight: true as const, under: TOP + BAR_LOWER };
    const drawn = windows.filter(({ room }) => rooms.has(room));
    for (const window of drawn) window.isCurtained = true;
    const curtains = curtainsOver(drawn, storeys);
    const beside = curtains.models.length;
    // A mouse has a light to sleep by.
    if (how === 'onBack') {
      const spots = asleep.map((one) => potBy(one, furnishings));
      return {
        models: [...curtains.models, { kind: 'Night light', width: metres(NIGHT_LIGHT.wide), length: metres(NIGHT_LIGHT.flame), version: 0 }],
        pieces: [...curtains.pieces, ...asleep.map(({ room, facing }, i) => ({ model: beside, room, at: spots[i], facing, block: { width: metres(NIGHT_LIGHT.wide), from: -metres(NIGHT_LIGHT.wide / 2), to: metres(NIGHT_LIGHT.wide / 2), height: metres(NIGHT_LIGHT.stool) } }))],
        asleep: asleep.map((one, i) => ({ ...one, nightLight: [spots[i][0], spots[i][1], spots[i][2] + metres(NIGHT_LIGHT.flame)] as const })),
      };
    }
    if (how !== 'inBed') return { ...curtains, asleep: byBell ? [...asleep, byBell] : asleep };
    // And what each of them had last, by the bed.
    return {
      models: [...curtains.models, { kind: 'Honey pots', width: metres(POT.wide), length: metres(POT.high), version: 1, isEmpty: true }],
      pieces: [...curtains.pieces, ...asleep.map((one) => ({ model: beside, room: one.room, at: potBy(one, furnishings), facing: one.facing, block: null }))],
      asleep,
    };
  },
  props: (own) => own,
  // The candle on a guest's supper table, which is all the light by the crown; and a night light.
  lights: ({ asleep }) => asleep.flatMap(({ room, at: [x, y, z], isGuest, nightLight }): RoomLamp[] => (nightLight ? [{ room, light: nightLight, ...BY_NIGHT }] : isGuest ? [{ room, light: [x, y, z + metres(1.15)] as const, ...SUPPER_CANDLE }] : [])),

  view: () => ({ castle: { dressed }, sky }) => {
    const house = houseOf(dressed.plan.seed);
    const source = house && GUARD_MODELS[house];
    const { asleep } = dressed.sleepers;
    if (!source || !asleep.length) return {};
    const object = new THREE.Group();
    object.name = 'Asleep';
    const [blaze, dayMaterial] = [dayBetween(sky.direct.source === 'sun' ? 0xffedc4 : 0x5f7394), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide })];
    const all = asleep.map(({ room, at: [x, y, z], facing, how, isGuest = false, isInLight = false, under = FLOOR }) => {
      const at = { x, y: z, z: -y, yaw: facing + Math.PI / 2 };
      const own = createGaoler({ at, soundness: isGuest || how === 'onBack' ? 1 : SLEEPER.soundness, how: HOW_ASLEEP[how], isUnarmed: isGuest });
      let bar: THREE.Mesh | undefined;
      if (how === 'hanging') {
        bar = hangingBar(under * METRES_PER_UNIT);
        bar.position.set(at.x, at.y, at.z);
        bar.rotation.y = at.yaw;
        (bar.material as THREE.MeshLambertMaterial).color.setScalar(isInLight ? IN_LIGHT : DIM);
        object.add(bar);
      }
      // Each of the room's curtains, and the day behind it, which is seen as it swings.
      const isWokenByDay = dressed.plan.recipe.household === 'asleep by day';
      // Whoever is in bed is higher than that.
      const theirs = dressed.storeys.plan.rooms.find(({ id }) => id === room)!;
      const floor = (theirs.floor - 1) * FLOOR - dressed.storeys.dropOf(theirs);
      const curtains = !isWokenByDay ? [] : dressed.windows.filter((window) => window.isCurtained && window.room === room).map((window) => {
        const { cell, side: i, width, foot, top } = window;
        const side = dressed.storeys.cells.get(cell)!.sides[i];
        const { at: on, length } = frameOf(side.from, side.to, 0);
        const spot = (along: number, out: number) => { const [px, py] = on(length / 2 + along, HALF_WALL + out, 0); return { x: px, z: -py }; };
        const [from, to, middle, inside] = [spot(-width / 2, 0), spot(width / 2, 0), spot(0, metres(0.14)), spot(0, 1)];
        const glare = new THREE.Mesh(blaze, dayMaterial);
        glare.position.set(middle.x, (foot + top) / 2, middle.z);
        glare.rotation.y = Math.atan2(inside.x - middle.x, inside.z - middle.z);
        glare.scale.set(0, top - foot, 1);
        glare.visible = false;
        object.add(glare);
        const sun = sunBetween(window, dressed.storeys, sky.direct);
        const line = sun && new THREE.Group();
        const flickers = { now: 1 };
        if (line) {
          const { air, stripe } = lineOfSun(sun, floor);
          for (const [shape, isAir] of [[air, true], [stripe, false]] as const) {
            const one = new THREE.Mesh(shape, dayMaterial.clone());
            one.renderOrder = 1;
            one.onBeforeRender = (_, __, camera) => { one.material.opacity = flickers.now * (isAir ? airSeenFrom(sun, camera.position) : 1); };
            line.add(one);
          }
          object.add(line);
        }
        return { from, to, floor, swings: 0, sun, isIn: false, line, flickers, glare, width };
      });
      return { room, at, bar, own, how, isGuest, isInLight, curtains, guard: undefined as HouseGuard | undefined, isInEye: false, ...(how === 'curled' && { says: GOOSE_SAYS }), ...(how === 'onBack' && { says: MOUSE_SAYS }), ...(dressed.plan.recipe.household === 'asleep until spring' && { says: BEAR_SAYS }) };
    });
    setAsleep(dressed, all);
    // A crash near by disturbs them, as it does the gaoler.
    const hears = ({ detail }: Event & { detail?: Noise }) => { if (detail) for (const { own, at } of all) own.hears(loudnessOf(underMachines(dressed, detail), at)); };
    globalThis.window?.addEventListener('heist-noise', hears);
    let seen: ReadonlySet<string> = new Set();
    let last = 0;
    void source.load();
    const goose = all.find(({ how }) => how === 'curled') && createSittingGoose();
    if (goose) object.add(goose.object);
    return {
      object,
      showFor: ({ rooms }) => {
        seen = rooms;
        for (const { room, bar, curtains } of all) {
          if (bar) bar.visible = rooms.has(room);
          for (const { line } of curtains) if (line) line.visible = rooms.has(room);
        }
      },
      move(time) {
        const seconds = Math.min(0.1, Math.max(0, time - last));
        last = time;
        all.forEach((one, i) => {
          if (one.how === 'curled') {
            one.own.tick(seconds);
            goose!.show(one.own, seconds, seen.has(one.room));
            return;
          }
          // Not before the castle is shown, for whatever is in it by then is kept where it is.
          if (!one.guard && source.model) object.add((one.guard = createHouseGuard(one.isGuest ? inRed(source.model) : source.model, i)).object);
          one.own.tick(seconds);
          let day = 0;
          for (const { glare, swings, width, flickers, isIn } of one.curtains) {
            // It flickers as somebody goes through it.
            flickers.now = isIn ? 0.5 + 0.3 * Math.sin(time * 23) : 1;
            // Open in a moment, and slowly to again, with a swing in it.
            const share = Math.min(1, (CURTAIN.swings - swings) * 6 + 0.3) * Math.min(1, swings / 0.9) * (0.8 + 0.2 * Math.cos(swings * 9));
            glare.visible = swings > 0 && seen.has(one.room);
            glare.scale.x = Math.max(1e-3, share * width * 1.25);
            if (glare.visible) {
              // The castle's drawing holds still whatever was in it from the start (castleView.ts).
              glare.matrixWorldAutoUpdate = true;
              glare.updateMatrix();
              glare.updateMatrixWorld(true);
            }
            day = Math.max(day, swings > 0 ? share : 0);
          }
          one.guard?.show(one.isGuest ? { ...one.own.body, tailAside: BRUSH_ASIDE } : one.how === 'onBack' ? { ...one.own.body, hasNightcap: true } : one.own.body, seconds, one.isInLight ? IN_LIGHT : one.how === 'seated' ? BY_CANDLE : one.how === 'onBack' ? NIGHT_LIT : DIM + 0.6 * day, seen.has(one.room) && !one.isInEye);
        });
      },
      dispose() {
        globalThis.window?.removeEventListener('heist-noise', hears);
        setAsleep(dressed, undefined);
        for (const { guard, curtains } of all) {
          guard?.dispose();
          for (const { line } of curtains) line?.traverse((one) => { if (one instanceof THREE.Mesh) for (const own of [one.geometry, one.material]) own.dispose(); });
        }
        goose?.dispose();
        for (const one of [blaze, dayMaterial]) one.dispose();
      },
    };
  },
});

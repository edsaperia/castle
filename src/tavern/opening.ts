// The opening of a heist on the castle's page: the four at their table while the castle is made, what can be chosen there,
// and, at *Let's go*, one shot without a cut: down on to the plan, whose lines become the real castle's from above, round the
// castle, and in to the fox part of the way up its wall, whom the player then has (docs/TAVERN.md).
//
// The page tells it what is being made, asks it each picture whether the table has the page's time, and lets it have the
// camera and the paws until the fox is over the wall.
import type * as THREE from 'three';
import { blueprintOf, type Blueprint } from '../castle/blueprint';
import type { OpenCastle } from '../castle/createCastle';
import type { Doing } from '../crew/acts';
import type { FloorPlan } from '../floorplan/floorPlan';
import { HARDNESS, HARDNESSES, type HardnessChoice } from '../heist/hardness';
import type { Beat } from '../heist/plan';
import type { Grip } from '../play/climb';
import { startClock } from '../heist/clock';
import type { CueName } from '../music/game/cues';
import type { HeistToHear } from '../music/heistMusic';
import { createFollowCamera } from '../player/followCamera';
import { STAND_STILL, type Player, type Wish } from '../player/movement';
import { createWalk, type View, type Walk } from '../player/walk';
import type { PrototypeMode } from '../prototypes/mode';
import { TIMES_OF_DAY, WEATHERS, type SkySettings, type TimeOfDay, type Weather } from '../sky/settings';
import { flightTo, onPicture, overhead, type Flight } from './flight';
import { climbOn, findLanding, type Landing } from './landing';
import { createMenu, type Menu, type Setting } from './menu';
import { sheetScale } from './planSheet';
import { createTavern, DIVE, type Tavern } from './tavern';
import { createWaiting, type Waiting } from './waiting';

export interface OpeningPage {
  /** The heist's switch: the table is there only while it is on. */
  readonly mode: PrototypeMode;
  readonly hardness: HardnessChoice;
  /** What is asked of the sky by name, and how it is then for the castle being made. A change makes the same castle again under it. */
  readonly sky: { asked(): { time?: TimeOfDay; weather?: Weather }; now(): SkySettings; set(change: { time?: TimeOfDay; weather?: Weather }): void };
  /** Makes another castle; opens the form that says what kind; opens the page's own controls. */
  another(): void;
  choose(): void;
  controls(): void;
  /** Draws the castle from a place, to have it ready behind the table. */
  draw(view: View): void;
  /** Has something stand in the castle's scene, lit as the player is. */
  addFigure(object: THREE.Object3D, material: THREE.MeshLambertMaterial): void;
  /** Puts the player somewhere. */
  place(player: Player): void;
  /** A short sound that falls into the heist's music. */
  cue(name: CueName): void;
}

export interface Opening {
  /** What the page is making now: a castle of this seed; its floor plan; the castle itself; or nothing, and why. */
  making(seed: number): void;
  planned(plan: FloorPlan): void;
  ready(castle: OpenCastle): void;
  failed(words: string): void;
  /** Lets time pass. While it is true the table has the picture, and the page neither walks nor draws. */
  advance(seconds: number): boolean;
  /** Whether it has the camera, in the air. */
  readonly isFlying: boolean;
  /** The climb over the wall: moves the player for `seconds`, or says that it is over and they walk. */
  climb(walk: Walk, seconds: number, wish: Wish): boolean;
  /** What the paws do while it lasts. */
  readonly doing: Doing | undefined;
  /** The camera's place, given the page's own. */
  view<Own extends View>(own: Own): Own;
  /** Puts the player on the wall again, as at the start, if there is a heist and a wall to climb. */
  again(): void;
  /** For the music, until the heist has a plan: the walk up's, as if a band played it in the corner. */
  readonly toHear: HeistToHear;
  /** For the browser checks and the music: what it has got to. Each change is told to the window as `castle opening`. */
  readonly stage: Stage;
}

/** `table`: choosing. `waiting`: the start is pressed and the castle is not ready. `down`: on to the plan. `air`: round the castle. `wall`: climbing. `over`: none of it. */
export type Stage = 'table' | 'waiting' | 'down' | 'air' | 'wall' | 'over';

/** The most of a picture's time given to looking for the wall and the way to it, in milliseconds. */
const SEARCH_SHARE = 5;
/** When the candle goes out on the way down, and when the plan's lines are the only light, as shares of the way. */
const BLOWN_AT = 0.86;
/** Seconds in the air in which the plan's lines fade from the castle, from and to. */
const LINES_FADE = [0.7, 3.2] as const;
/** Over the last of the flight the camera goes over to the page's own, which follows the fox, in seconds. */
const HAND_OVER = 1.2;

const named = (word: string) => word[0].toUpperCase() + word.slice(1);
const mix = (a: number, b: number, share: number) => a + (b - a) * share;
const around = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

export function createOpening(page: OpeningPage, body: HTMLElement = document.body): Opening {
  let stage: Stage = 'over';
  let seed = 0;
  let blueprint: Blueprint | undefined;
  let floors: FloorPlan | undefined;
  let castle: OpenCastle | undefined;
  let tavern: Tavern | undefined;
  let menu: Menu | undefined;
  let whole: HTMLElement | undefined;
  let lines: HTMLCanvasElement | undefined;
  let skip: HTMLElement | undefined;
  /** Counts the times it is opened, so that a tavern that comes too late is let go. */
  let opened = 0;
  /** The search for the wall and the way to it, while it goes on, and what it found. */
  let search: Generator<void, void> | undefined;
  let landing: Landing | undefined;
  let flight: Flight | undefined;
  /** The other three, for as long as the flight lasts. */
  let waiting: Waiting | undefined;
  let grip: Grip | undefined;
  /** A castle made with no table over it: the fox goes on its wall as soon as that is found. */
  let isForWall = false;
  let isOut = false;
  /** `?tavern=no` is for whoever wants the road, such as the browser checks. */
  const isWanted = new URLSearchParams(location.search).get('tavern') !== 'no';
  /** Seconds into the stage, and pictures drawn behind the table to have the castle ready. */
  let [since, warmed] = [0, 0];

  function go(next: Stage) {
    [stage, since] = [next, 0];
    body.classList.toggle('at-table', next !== 'wall' && next !== 'over');
    window.dispatchEvent(new CustomEvent('castle opening', { detail: next }));
  }

  const settings: Setting[] = [
    {
      by: 'window', name: 'Hour and weather',
      now: () => {
        const { time } = page.sky.asked();
        const { weather } = page.sky.now();
        return `${time ? named(time) : 'By chance'}, ${weather}`;
      },
      groups: () => {
        const [asked, now] = [page.sky.asked(), page.sky.now()];
        return [
          { name: 'Hour', choices: TIMES_OF_DAY.map((time) => ({ label: named(time), isChosen: asked.time === time, choose: () => page.sky.set({ time }) })) },
          { name: 'Weather', choices: WEATHERS.map((weather) => ({ label: named(weather), isChosen: now.weather === weather, choose: () => page.sky.set({ weather }) })) },
        ];
      },
    },
    {
      by: 'plan', name: 'The castle', now: () => `Seed ${seed}`,
      groups: () => [{ name: 'The castle', choices: [
        { label: 'Another castle', note: 'Drawn afresh, by chance', choose: () => page.another() },
        { label: 'Choose a castle', note: 'Its floors, walls, site and more', choose: () => page.choose() },
      ] }],
    },
    {
      by: 'dice', name: 'How hard', now: () => HARDNESS[page.hardness.now].label,
      groups: () => [{ name: 'How hard', choices: HARDNESSES.map((one) => {
        const { label, times, blownAfter } = HARDNESS[one];
        const pace = times === 1 ? 'The plan’s own times' : `${Math.round(Math.abs(times - 1) * 100)}% ${times > 1 ? 'more' : 'less'} time`;
        return { label, note: `${pace}; blown at ${blownAfter} s behind`, isChosen: page.hardness.now === one, choose: () => page.hardness.set(one) };
      }) }],
    },
    { by: 'corner', name: 'Controls and music', now: () => 'View, look, move, sound', open: () => page.controls() },
  ];

  /** Sits everybody down. */
  async function open() {
    const own = ++opened;
    close();
    go('table');
    whole = document.createElement('div');
    whole.id = 'tavern';
    const picture = document.createElement('canvas');
    picture.className = 'tavern-picture';
    picture.setAttribute('aria-label', 'A smoky corner of a tavern at night. A fox, a mouse, a bat and a dachshund sit round a table with a castle’s plan on it, by the light of a candle.');
    lines = document.createElement('canvas');
    lines.setAttribute('aria-hidden', 'true');
    lines.hidden = true;
    whole.append(picture, lines);
    body.append(whole);
    try {
      const made = await createTavern(picture, 1);
      if (own !== opened) {
        made.dispose();
        return;
      }
      tavern = made;
      tavern.showPlan(blueprint);
      if (floors) tavern.showInWindow(floors);
      tavern.draw(0);
      menu = createMenu(whole, settings, (thing) => tavern!.spot(thing), start);
      whole.classList.add('is-lit');
    } catch (error) {
      if (own !== opened) return;
      // The heist can be played without its table.
      console.error(error);
      close();
      leave();
    }
  }

  /** Takes the table away and gives its memory back. */
  function close() {
    menu?.remove();
    tavern?.dispose();
    whole?.remove();
    skip?.remove();
    [menu, tavern, whole, lines, skip] = [undefined, undefined, undefined, undefined, undefined];
  }

  /** Straight to the wall. */
  function leave() {
    waiting?.dispose();
    waiting = undefined;
    if (castle && landing) {
      page.place(landing.player);
      grip = { on: 'wall', out: { ...landing.out, y: 0 } };
      go('wall');
    } else go('over');
  }

  function start() {
    if (stage !== 'table') return;
    menu?.wait(true);
    go('waiting');
  }

  /** Looks for the wall and the way in to it, a little at a time. */
  function* look(at: OpenCastle, drawn: Blueprint): Generator<void, void> {
    landing = yield* findLanding(at);
    // With no wall that can be climbed, the flight ends on the road, behind the fox.
    const player = landing?.player ?? at.start;
    const camera = createFollowCamera(at.level).follow(createWalk(at.level, player).view(), 0);
    flight = yield* flightTo(drawn, DIVE.tall / sheetScale(drawn), { camera, fox: { x: player.x, y: player.y + 0.6, z: player.z } }, at.level);
    yield;
    waiting?.dispose();
    waiting = flight && tavern && createWaiting(at, flight);
    waiting?.advance(0);
    for (const { object, material } of waiting?.figures ?? []) page.addFigure(object, material);
  }

  /** The plan's lines where the real walls are, glowing, as a view has them. */
  function drawLines(view: View, strength: number) {
    if (!lines || !blueprint) return;
    lines.hidden = strength <= 0;
    if (strength <= 0) return;
    const [wide, high, dense] = [lines.clientWidth, lines.clientHeight, Math.min(2, devicePixelRatio)];
    if (lines.width !== Math.round(wide * dense)) lines.width = Math.round(wide * dense);
    if (lines.height !== Math.round(high * dense)) lines.height = Math.round(high * dense);
    const pen = lines.getContext('2d')!;
    pen.setTransform(dense, 0, 0, dense, 0, 0);
    pen.clearRect(0, 0, wide, high);
    pen.lineCap = 'round';
    pen.globalAlpha = strength;
    const on = onPicture(view, wide, high);
    // A blueprint has its own way up: its u and v are the plan's axes turned by an eighth.
    const at = ([u, v]: readonly [number, number]) => on({ x: (u + v) * Math.SQRT1_2, y: 0, z: -(v - u) * Math.SQRT1_2 });
    const draw = (all: readonly (readonly (readonly [number, number])[])[], colour: string, width: number) => {
      pen.beginPath();
      for (const line of all) {
        let isDown = false;
        for (const point of line) {
          const place = at(point);
          if (place) pen[isDown ? 'lineTo' : 'moveTo'](place[0], place[1]);
          isDown = place !== undefined;
        }
      }
      pen.strokeStyle = colour;
      pen.lineWidth = width;
      pen.stroke();
    };
    draw(blueprint.floors[0], '#9fc4ea', 1.2);
    draw(blueprint.paths, '#ffd98a', 2);
    draw(blueprint.outline, '#dbe9f5', 3);
  }

  const above = () => overhead(blueprint!, DIVE.tall / sheetScale(blueprint!));
  /** A press while in the air goes straight to the end of it. */
  const press = () => { if (stage === 'air') since = flight?.seconds ?? 0; };
  window.addEventListener('pointerdown', press);
  window.addEventListener('keydown', press);
  window.addEventListener('resize', () => menu?.refresh());

  page.mode.listen((isOn) => {
    if (isOn && isWanted) {
      if (castle && blueprint) search = look(castle, blueprint);
      void open();
    }
    else if (stage !== 'over') {
      opened++;
      close();
      grip = undefined;
      go('over');
    }
  });

  if (page.mode.isOn() && isWanted) void open();

  return {
    toHear: { isOn: true, plan: { seed: 0, crew: ['fox'], beats: [{} as Beat] }, clock: startClock(), room: undefined },
    get stage() { return stage; },
    get isFlying() { return stage === 'air'; },
    get doing() { return stage === 'air' && landing || stage === 'wall' ? { hold: { on: 'wall' as const, out: [landing!.out.x, landing!.out.z] as const } } : undefined; },

    making(next) {
      [castle, search, landing, flight, warmed] = [undefined, undefined, undefined, undefined, 0];
      waiting?.dispose();
      waiting = undefined;
      menu?.tell('');
      if (next !== seed) {
        [seed, blueprint, floors] = [next, undefined, undefined];
        tavern?.showPlan(undefined);
      }
      menu?.refresh();
    },
    planned(plan) {
      const isSame = blueprint?.seed === plan.seed;
      [seed, floors] = [plan.seed, plan];
      tavern?.showInWindow(plan);
      if (!isSame) {
        blueprint = blueprintOf(plan);
        tavern?.showPlan(blueprint);
      }
      menu?.refresh();
    },
    ready(next) {
      castle = next;
      blueprint ??= blueprintOf(next.plan);
      if (stage === 'wall' || stage === 'air') {
        close();
        go('over');
      }
      if (!page.mode.isOn() || !isWanted) return;
      search = look(next, blueprint);
      isForWall = stage === 'over';
    },
    failed(words) {
      menu?.tell(words);
      menu?.wait(false);
      if (stage === 'waiting') go('table');
    },

    advance(seconds) {
      since += seconds;
      for (const until = performance.now() + SEARCH_SHARE; search && performance.now() < until;) if (search.next().done) search = undefined;
      if (isForWall && !search) {
        isForWall = false;
        leave();
      }
      if (stage === 'over' || stage === 'wall' || stage === 'air') return false;
      if (!tavern) return true;
      tavern.draw(seconds);
      if (!castle || search || !blueprint) return true;
      // The castle is drawn a few times behind the table, from along the way, for its first pictures take the longest.
      if (warmed < 4) {
        page.draw(warmed === 0 || !flight ? above() : flight.at((flight.seconds * warmed) / 4));
        warmed++;
        return true;
      }
      if (stage === 'waiting') {
        isOut = false;
        whole!.classList.add('is-diving');
        page.cue('iris');
        tavern.look('over the plan');
        go('down');
      } else if (stage === 'down') {
        const share = since / DIVE.seconds;
        if (share > BLOWN_AT && !isOut) {
          isOut = true;
          tavern.light(false);
          page.cue('straight cut');
        }
        drawLines(above(), Math.min(1, Math.max(0, (share - 0.9) / 0.1)));
        if (share < 1) return true;
        page.draw(above());
        whole!.classList.add('is-leaving');
        page.place((landing?.player ?? castle.start));
        if (landing) grip = { on: 'wall', out: { ...landing.out, y: 0 } };
        if (flight && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
          go('air');
          skip = document.createElement('p');
          skip.id = 'tavern-skip';
          skip.textContent = 'Press to skip';
          body.append(skip);
        } else {
          close();
          go(landing ? 'wall' : 'over');
        }
        return false;
      }
      return true;
    },

    climb(walk, seconds, wish) {
      if (stage !== 'air' && stage !== 'wall') return false;
      if (stage === 'wall' && !grip) {
        go('over');
        return false;
      }
      const isHeld = stage === 'air';
      walk.advance(seconds, STAND_STILL, (player) => {
        if (isHeld || !grip || !castle || !landing) return player;
        const next = climbOn(castle.level, player, grip, landing.player.y, wish);
        grip = next.grip;
        return { ...next.player, yaw: player.yaw, pitch: player.pitch };
      });
      return true;
    },

    view(own) {
      if (stage !== 'air' || !flight) return own;
      const left = flight.seconds - since;
      const now = flight.at(since);
      waiting?.advance(since);
      const fading = (since - LINES_FADE[0]) / (LINES_FADE[1] - LINES_FADE[0]);
      if (since < LINES_FADE[1]) drawLines(now, Math.min(1, 1 - fading));
      else if (tavern) {
        // Nothing of the table is seen any more: its memory goes back at once.
        const kept = skip;
        skip = undefined;
        close();
        skip = kept;
      }
      if (left <= 0) {
        close();
        waiting?.dispose();
        waiting = undefined;
        go(landing ? 'wall' : 'over');
        return own;
      }
      const k = Math.max(0, 1 - left / HAND_OVER);
      const share = k * k * (3 - 2 * k);
      return {
        ...own, x: mix(now.x, own.x, share), y: mix(now.y, own.y, share), z: mix(now.z, own.z, share),
        yaw: now.yaw + around(own.yaw - now.yaw) * share, pitch: mix(now.pitch, own.pitch, share), distance: 10, isFirstPerson: false,
      };
    },

    again() {
      if (page.mode.isOn() && isWanted && landing && (stage === 'wall' || stage === 'over')) leave();
    },
  };

}

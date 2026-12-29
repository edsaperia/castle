// The opening of a heist on the castle's page: the four at their table while the castle is made, what can be chosen there,
// and, at *Let's go*, one shot without a cut: down on to the plan, whose lines become the real castle's from above, round the
// castle, and in to the fox part of the way up its wall, whom the player then has (docs/TAVERN.md).
//
// The page tells it what is being made, asks it each picture whether the table has the page's time, and lets it have the
// camera and the paws until the fox is over the wall.
import { byHimself, isFoxAlone } from '../heist/alone';
import { our } from '../heist/crewNames';
import type { ThingKind } from '../play/carry';
import type * as THREE from 'three';
import { blueprintOf, type Blueprint } from '../castle/blueprint';
import type { OpenCastle } from '../castle/createCastle';
import type { Doing } from '../crew/acts';
import type { FloorPlan } from '../floorplan/floorPlan';
import { HARDNESS, HARDNESSES, type HardnessChoice } from '../heist/hardness';
import type { CrewName } from '../heist/ask';
import type { HeistPlay } from '../heist/play/heistPlay';
import { atTheBars } from '../heist/friend';
import { FACE } from '../heist/scenes/shots';
import { metres } from '../scale';
import { prizeHookIn } from '../castle/bellHook';
import { shotOfLake } from '../castle/geese';
import { LINE, WAY } from '../castle/blueprintView';
import { byHand, drawPencil, drawWay } from '../castle/drawnByHand';
import { faceOf } from '../castle/sleepers';
import { seenIn, shareSeen, shotOfHung, shotOfSleeper, shotOfThing, type LootShot, type Seen } from '../heist/scenes/lootShots';
import { toSee } from '../heist/scenes/lootWords';
import type { Climb } from '../minigames/climb/holds';
import { climbStart } from '../minigames/climb/onPage';
import type { Grip } from '../play/climb';
import type { OpeningMusic } from '../music/heistMusic';
import { createFollowCamera } from '../player/followCamera';
import { STAND_STILL, type Player, type Wish } from '../player/movement';
import { createWalk, type View, type Walk } from '../player/walk';
import type { PrototypeMode } from '../prototypes/mode';
import { TIMES_OF_DAY, WEATHERS, type SkySettings, type TimeOfDay, type Weather } from '../sky/settings';
import { FLIES_FOR, flightTo, onPicture, overhead, thenLookDown, type Flight } from './flight';
import { climbOn, climbView, findFoothold, type Foothold } from './foothold';
import { INSTEAD_OF_THAT } from '../heist/scenes/wentWrong';
import { itsMachines, outcomeOf, begins, whoDoesWhat, type Line } from './briefing';
import { createMenu, type Menu, type Setting } from './menu';
import { narrate, showOutcome, type Narration, type Outcome } from './narration';
import { sheetScale } from './planSheet';
import { createTavern, DIVE, type Tavern } from './tavern';
import { keepTable } from './files';
import { ANY_TABLE, homeAt, wordsFor, type Table } from './tables';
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
  /** Draws the castle from a place: to have it ready behind the table, or, with the seconds since the last picture, as film. `face`: where a little light is to be, for somebody at their bars to be seen by. */
  draw(view: View, seconds?: number, face?: { readonly x: number; readonly y: number; readonly z: number }): void;
  /** How large a thing is, and what stands about it, for a shot of it. */
  aboutThing?(kind: ThingKind, at: { readonly x: number; readonly y: number; readonly z: number }, turn?: number): Pick<Seen, 'size' | 'around'>;
  /** Whether its furniture is in it. */
  isFurnished(): boolean;
  /** The table is there to be seen, after a heist. */
  home(): void;
  /** Has something stand in the castle's scene, lit as the player is. */
  addFigure(object: THREE.Object3D, material: THREE.MeshLambertMaterial): void;
  /** Puts the player somewhere, as the fox. */
  place(player: Player): void;
  /** The fox is in. Whether the player goes on as the fox: else the heist is about to cut to whoever goes first. */
  arrive(late?: number): boolean;
  /** The minigame of the climb: laid on the wall and drawn, to stand still until `go`; `done` is told what its noises cost. Without `go`, it is as it was. */
  readonly climb: { lay(climb: Climb, done: (late: number) => void): void; go(): void };
  /** The band in the corner and what it plays for the flight. */
  readonly music: OpeningMusic;
  /** The narrator, who says each line of the briefing, and how it went. */
  /** Why the castle is empty, and until when, where there is a reason. */
  readonly why?: string;
  tell(line: string | undefined): void;
  readonly isSpeaking: boolean;
  /** Whose table it is, asked each time they sit down. Without it, it is the smoky corner, with all four. */
  table?(): Table;
  /** In the campaign: the castle chosen on the map. Its hour, weather and hardness are its own. */
  readonly campaign?: { readonly name: string; readonly castle: { readonly jobs: readonly string[]; readonly opensWithSet?: true }; toMap(): void; isWon(): boolean; isRetold(): boolean; wasBlown(): boolean; home(told: Outcome, another: () => void): { told: Outcome; choices: Parameters<typeof showOutcome>[2] } };
  /** The heist being played, or to be. */
  readonly heist: Pick<HeistPlay, 'openingClimb' | 'plan' | 'names' | 'clock' | 'taken' | 'reset' | 'cut' | 'isChanging' | 'isLastLooking' | 'story' | 'beginsInside'>;
}

export interface Opening {
  /** What the page is making now: a castle of this seed; its floor plan; the castle itself; or nothing, and why. */
  making(seed: number): void;
  planned(plan: FloorPlan): void;
  /** `inside` is where the heist has the fox start, for the wall to be climbed near there. */
  ready(castle: OpenCastle, inside?: { x: number; z: number }): void;
  failed(words: string): void;
  /** Lets time pass: for what is drawn, and `played` for the heist, which can be held still. While it is true the table has the picture, and the page neither walks nor draws. */
  advance(seconds: number, played?: number): boolean;
  /** Whether it has the player: in the air, or on the wall. */
  readonly hasPlayer: boolean;
  /** The climb over the wall: moves the player for `seconds`, or says that it is over and they walk. */
  climb(walk: Walk, seconds: number, wish: Wish): boolean;
  /** Whether a heist ends at the table. */
  readonly hasTable: boolean;
  /** What the paws do while it lasts. */
  readonly doing: Doing | undefined;
  /** The camera's place, given the page's own. */
  view<Own extends View>(own: Own): Own;
  /** Puts the player on the wall again, as at the start, if there is a heist and a wall to climb. */
  again(): void;
  /** For the browser checks and the music: what it has got to. Each change is told to the window as `castle opening`. */
  readonly stage: Stage;
  /** For the browser checks: each thing of the film, and the share of it that nothing hides. */
  readonly inSight: readonly { readonly kind?: ThingKind; readonly share: number }[];
}

/** `table`: choosing. `briefing`: the start is pressed, and the narrator tells the plan. `waiting`: that is over, and the castle may not be ready. `home`: back at the table, the heist over. `down`: on to the plan. `air`: round the castle. `wall`: climbing. `over`: none of it. */
export type Stage = 'table' | 'briefing' | 'home' | 'waiting' | 'down' | 'air' | 'wall' | 'over';

/** The most of a picture's time given to looking for the wall and the way to it, in milliseconds. */
const SEARCH_SHARE = 5;
/** When the candle goes out on the way down, and when the plan's lines are the only light, as shares of the way. */
const BLOWN_AT = 0.86;
/** Seconds in the air in which the plan's lines fade from the castle, from and to. */
const LINES_FADE = [0.7, 3.2] as const;
/** Over the last of a flight to the road, and once the fox is over the wall, the camera goes over to the page's own, in seconds. */
const HAND_OVER = 1.2;
/** Of the film of what there is to take: the least and the most that one of its lines stays, for its words, the least for each piece of a set, and for what is told at the table before it is ready; how long a shot's move is, for one whose line is long in the saying; and how long the crew wait for it, once they have nothing else to say, before it is told at the table instead. */
const FILM = { least: 2.5, most: 3.1, aWord: 0.24, aPiece: 1.3, reads: 3, aWordRead: 0.34, move: 5, waits: 6 } as const;
/** The share of a flight after which it comes in to the wall. */
const LAST_OF_FLIGHT = 0.76;
const BACK = 1.1;
/** Seconds from the end of a heist to the table: at least so long, for the music has its last bars, and the last line is read; so long after all of the crew are away; and at most so long. */
const HOME_AFTER = { end: 5, look: 0.2, most: 60 } as const;

/** Home from a plan that was blown, which nobody ever went with: seconds of silence before somebody coughs, and before Fox takes a new sheet and says so. */
const UNTRIED = { cough: 1.1, sheet: 2.6 } as const;

/** What is said on the wall, by whose beat is first: the fox's, but in a castle that had no room for it. */
export const overTheWall = (first: CrewName = 'fox') => `Over the wall. ${first === 'fox' ? 'The clock starts at the top' : `Then it is ${our(first)}’s turn`}.`;

const named = (word: string) => word[0].toUpperCase() + word.slice(1);
const mix = (a: number, b: number, share: number) => a + (b - a) * share;
const around = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** Not one of the lines of what there is to take: the last of the briefing. */
const WHERE_THEY_ARE = -1;
/** The shot of those whose castle it is: out on their lake, or one of them asleep, in bed or upside down. None where neither is to be seen. */
function whereTheyAre({ onLand: { geese }, dressed: { sleepers, storeys, furnishings }, level }: OpenCastle): LootShot | undefined {
  if (geese) return (share) => shotOfLake(geese, share);
  for (const one of sleepers.asleep) {
    const face = faceOf(one);
    const shot = (one.how === 'inBed' || one.how === 'onBack' || one.how === 'hanging') && shotOfSleeper(level, seenIn(storeys, face, one.room), face.yaw, one.how === 'hanging' ? 'hanging' : 'inBed');
    if (shot) return shot;
  }
  // They are all out, and it is what they got up from that is seen.
  const left = furnishings.pieces.find(({ model }) => furnishings.models[model].isLeft);
  if (left?.room) {
    const { at: [x, y, z], room, model } = left;
    return shotOfThing(level, { ...seenIn(storeys, { x, y: z + metres(0.7), z: -y }, room), size: { wide: metres(1.1), deep: Math.min(furnishings.models[model].length, metres(1.8)), high: metres(0.16), turn: left.facing } });
  }
  return undefined;
}
/** What the briefing is, trying again after a blown plan: one line, and the whole of it only if it is asked for. */
export const AGAIN = 'Again, then. We start where the climb ends, and go on from there.';

/** A shot of the film: over which of its lines, and where a little light is, before the face of one who is locked up. */
interface FilmShot { readonly line: number; readonly at: LootShot; readonly face?: { readonly x: number; readonly y: number; readonly z: number }; /** What it is of, and how much of that nothing hides, at the least. */ readonly thing?: { readonly kind?: ThingKind; share(): number } }

export function createOpening(page: OpeningPage, body: HTMLElement = document.body): Opening {
  let stage: Stage = 'over';
  let seed = 0;
  let blueprint: Blueprint | undefined;
  let floors: FloorPlan | undefined;
  let castle: OpenCastle | undefined;
  let inside: { x: number; z: number } | undefined;
  /** The castle being made is the last one under another sky, so its plan is on the table already. */
  let isSamePlan = false;
  let tavern: Tavern | undefined;
  let menu: Menu | undefined;
  /** The narrator's lines, while the briefing lasts, or how the heist went. */
  let briefing: ReturnType<typeof narrate> | undefined;
  let outcome: Narration | undefined;
  /** Who is at the table now. */
  let seated: Table['crew'] = [];
  /** At the table again with a plan that was not tried: for how long nobody has spoken, and what comes after. */
  let silence: { since: number; hasCoughed: boolean; over(): void } | undefined;
  /** Seconds since the heist was over, and since the last of the crew was away. */
  let [overFor, lookedFor] = [0, 0];
  /** The fox is over the wall, and the camera stays there until the change to somebody else has begun. */
  let isParting = false;
  let whole: HTMLElement | undefined;
  let lines: HTMLCanvasElement | undefined;
  let skip: HTMLElement | undefined;
  /** Beside the stick on the wall: how to climb. */
  let push: HTMLElement | undefined;
  /** The camera on the wall, and how much of the way back from it to the page's own is left once the fox is over. */
  let onWall: View | undefined;
  let back = 0;
  /** Counts the times it is opened, so that a tavern that comes too late is let go. */
  let opened = 0;
  /** The search for the wall and the way to it, while it goes on, and what it found. */
  let search: Generator<void, void> | undefined;
  let foothold: Foothold | undefined;
  /** The minigame's climb, if the castle has a wall for one: then the foothold is where it begins. */
  let game: Climb | undefined;
  let flight: Flight | undefined;
  /** The other three, for as long as the flight lasts. */
  let waiting: Waiting | undefined;
  let grip: Grip | undefined;
  /** A castle made with no table over it: the fox goes on its wall as soon as that is found. */
  let isForWall = false;
  let isOut = false;
  /** `?tavern=no` is for whoever wants the road, such as the browser checks; and a minigame that the address asks for begins by itself, or in a heist that begins at its beat (`?try=`). */
  const address = new URLSearchParams(location.search);
  const isWanted = address.get('tavern') !== 'no' && !address.has('minigame') && !address.has('bat') && !address.has('try');
  /** Where the climber is, and how long the last picture stood. */
  let standing: { x: number; y: number; z: number } = { x: 0, y: 0, z: 0 };
  let lasted = 0;
  /** The film's shots of what there is to take, once the plan is known: a shot for each, and how many have been drawn once behind the table, for the first picture of a room takes the longest. */
  let film: { readonly shots: FilmShot[]; /** Those still to be found, one in each picture. */ readonly left: (() => FilmShot | undefined)[]; drawn: number } | undefined;
  /** The shots of the line that is told, how long it stays, and since when. */
  let shot: { readonly all: readonly FilmShot[]; readonly stays: number; since: number } | undefined;
  const isFilmReady = () => film !== undefined && !film.left.length && film.drawn >= film.shots.length;
  /** Seconds into the stage, and pictures drawn behind the table to have the castle ready. */
  let [since, warmed] = [0, 0];
  /** Whether the next try follows one that was blown, here or, in the campaign, the last time at this castle: then it begins inside, and its briefing is one line (`goInside`). */
  let isTryingAgain = page.campaign?.wasBlown() ?? false;

  function go(next: Stage) {
    [stage, since, isParting] = [next, 0, false];
    body.classList.toggle('at-table', next !== 'wall' && next !== 'over');
    body.classList.toggle('on-wall', next === 'wall' && !game);
    push?.remove();
    push = undefined;
    if (next === 'wall' && game) page.climb.go();
    else if (next === 'wall') {
      push = document.createElement('p');
      push.id = 'tavern-push';
      push.textContent = matchMedia('(pointer: coarse)').matches ? 'Push up to climb' : 'Hold W to climb';
      body.append(push);
    }
    if (next === 'wall' || next === 'over') page.music.landed();
    window.dispatchEvent(new CustomEvent('castle opening', { detail: next }));
  }

  /** The same castle again, under another sky. */
  function under(sky: { time?: TimeOfDay; weather?: Weather }) {
    isSamePlan = blueprint !== undefined;
    page.sky.set(sky);
  }

  const ownControls: Setting = { by: 'corner', name: 'Controls and music', now: () => 'View, look, move, sound', open: () => page.controls() };
  const { campaign } = page;
  const settings: Setting[] = campaign ? [{ by: 'plan', name: campaign.name, now: () => 'Back to the map', isWayOut: true, open: () => campaign.toMap() }, ownControls] : [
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
          { name: 'Hour', choices: TIMES_OF_DAY.map((time) => ({ label: named(time), isChosen: asked.time === time, choose: () => under({ time }) })) },
          { name: 'Weather', choices: WEATHERS.map((weather) => ({ label: named(weather), isChosen: now.weather === weather, choose: () => under({ weather }) })) },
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
        const { label, times, inHand } = HARDNESS[one];
        const pace = times === 1 ? 'The plan’s own times' : `${Math.round(Math.abs(times - 1) * 100)}% ${times > 1 ? 'more' : 'less'} time`;
        return { label, note: `${pace}; ${inHand} s in hand to begin with`, isChosen: page.hardness.now === one, choose: () => page.hardness.set(one) };
      }) }],
    },
    ownControls,
  ];

  /** Sits everybody down: to plan, or `home` from a heist. */
  async function open(home = false) {
    const own = ++opened;
    close();
    go(home ? 'home' : 'table');
    page.music.tavern({ flight: FLIES_FOR });
    whole = document.createElement('div');
    whole.id = 'tavern';
    const table = page.table?.() ?? ANY_TABLE;
    const crew = seated = home ? homeAt(table, page.campaign?.isWon() ?? (page.heist.clock.state === 'done' && !page.heist.story?.isBlown)) : table.crew;
    const picture = document.createElement('canvas');
    picture.className = 'tavern-picture';
    picture.setAttribute('aria-label', wordsFor({ at: table.at, crew }));
    lines = document.createElement('canvas');
    lines.setAttribute('aria-hidden', 'true');
    lines.hidden = true;
    whole.append(picture, lines);
    body.append(whole);
    try {
      const made = await createTavern(picture, 1, { at: table.at, crew });
      if (own !== opened) {
        made.dispose();
        return;
      }
      tavern = made;
      keepTable(table);
      tavern.showPlan(blueprint, home);
      if (floors) tavern.showInWindow(floors);
      if (home) comeHome();
      else sitDown();
      tavern.draw(0);
      whole.classList.add('is-lit');
      if (home) page.home();
    } catch (error) {
      if (own !== opened) return;
      // The heist can be played without its table.
      console.error(error);
      close();
      leave();
    }
  }

  const sitDown = () => {
    menu = createMenu(whole!, settings, (thing) => tavern!.spot(thing), () => start(!isTryingAgain), () => start(true));
    menu.offerWhole(isTryingAgain);
  };

  /** The heist is over: what they brought is on the table, or nothing is, and how it went is beside them. */
  function comeHome() {
    const { plan, clock, names, taken, story } = page.heist;
    if (!plan || !names) return leave();
    const isUntried = story?.isBlown ?? false;
    const loot = clock.state === 'done' && !isUntried ? taken : [];
    if (isUntried) tavern!.stillThere();
    else tavern!.back(loot, loot.length > 0 || campaign?.isWon());
    const another = () => {
      isTryingAgain ||= isUntried;
      page.tell(undefined);
      outcome?.remove();
      outcome = undefined;
      // A friend who was freed is not there before they are, so the table is laid again without them.
      if (seated.length !== (page.table?.() ?? ANY_TABLE).crew.length) {
        void open();
        page.another();
        return;
      }
      tavern!.sitDown();
      go('table');
      page.another();
      sitDown();
    };
    const usual = outcomeOf(plan, clock, names, story);
    const free = isUntried ? [{ ...INSTEAD_OF_THAT, choose: another }, { label: 'Tell that one again', note: 'The same castle', choose: again }] : [{ label: 'Again', choose: again }, { label: 'Plan another', choose: another }];
    const at = campaign?.home(usual, another) ?? { told: usual, choices: free };
    // A plan that was not tried let nobody out, and he sits there by himself still.
    const tells = isFoxAlone(plan.crew) && (isUntried || !story?.freed) ? byHimself : (line: string) => line;
    const told = { ...at.told, words: tells(at.told.words), ...(at.told.deeds && { deeds: at.told.deeds.map(tells) }) };
    const choices = at.choices.map((one) => ({ ...one, label: tells(one.label) }));
    const show = () => {
      page.tell(told.words);
      outcome = showOutcome(whole!, told, choices);
    };
    if (!isUntried) return show();
    silence = { since: 0, hasCoughed: false, over() { tavern!.newSheet(); show(); } };
  }

  /** The same heist from its start, on the wall. */
  function again() {
    const wasBlown = page.heist.story?.isBlown ?? false;
    opened++;
    close();
    // Told again after it was blown, it begins inside, as another plan after a blown one does.
    if (wasBlown && game && castle) {
      page.heist.reset();
      goInside(game);
      return;
    }
    leave();
    page.heist.reset();
  }

  /**
   * After a try that was blown, the next begins inside, at the top of the climb, as if it had been done (#161: two minutes
   * of a briefing and a climb already seen, before each try, and a player would have stopped).
   */
  function goInside(climb: Climb) {
    isTryingAgain = false;
    page.heist.beginsInside();
    waiting?.dispose();
    waiting = undefined;
    close();
    const { arrival } = climb.top;
    page.place({ ...arrival, pitch: 0, vx: 0, vy: 0, vz: 0, standing: true });
    go('over');
    isParting = !page.arrive();
  }

  /** Takes the table away and gives its memory back. */
  function close() {
    menu?.remove();
    if (briefing || outcome) page.tell(undefined);
    briefing?.remove();
    outcome?.remove();
    [briefing, outcome, silence, shot] = [undefined, undefined, undefined, undefined];
    tavern?.dispose();
    whole?.remove();
    skip?.remove();
    [menu, tavern, whole, lines, skip] = [undefined, undefined, undefined, undefined, undefined];
  }

  /** The fox takes hold where the foothold is, or stands there with its minigame laid out before it. */
  function toHold() {
    if (!foothold) return;
    standing = foothold.player;
    if (!game) grip = { on: 'wall', out: { ...foothold.out, y: 0 } };
    else page.climb.lay(game, (late) => {
      go('over');
      isParting = !page.arrive(late);
    });
  }

  /** Straight to the wall. */
  function leave() {
    waiting?.dispose();
    waiting = undefined;
    if (castle && foothold) {
      page.place(foothold.player);
      toHold();
      go('wall');
    } else go('over');
  }

  /** `isWhole`: the whole briefing, or, trying again, only `AGAIN`. */
  function start(isWhole = true) {
    if (stage !== 'table' || !whole) return;
    go('briefing');
    whole.classList.add('is-briefing');
    menu?.offerWhole(false);
    const told: Line[] = isWhole ? [] : [{ words: isFoxAlone((page.table?.() ?? ANY_TABLE).crew) ? byHimself(AGAIN) : AGAIN, goesOn: FILM.reads }];
    /** What is still to be told: of what there is to take, and of the rest. */
    let left: { loot: Line[]; rest: Line[] } | undefined;
    let waits: number | undefined;
    const goesOn = (words: string) => Math.min(FILM.most, Math.max(FILM.least, words.split(' ').length * FILM.aWord));
    const next = (): Line | 'wait' | undefined => {
      if (!isWhole) return undefined;
      // What sort of job it is can be told as soon as the castle is planned, and the rest once the heist is.
      if (!floors) return 'wait';
      const first = begins(seed, floors, campaign?.castle.jobs, campaign?.isRetold() ? campaign.name : undefined)[told.length];
      if (first) return { words: first, goesOn: goesOn(first) };
      const { plan, names } = page.heist;
      if (!castle || !plan || !names) return 'wait';
      // Only whoever is at the table is spoken to.
      const isHere = ({ who }: Line) => !who || (page.table?.() ?? ANY_TABLE).crew.includes(who);
      // The time there is, which is the last, is told over a shot of those whose castle it is, where they are out and to be seen, or of one of them asleep till spring.
      const inSight = (lines: Line[]) => (whereTheyAre(castle!) ? lines.map((one, i) => (i === lines.length - 1 ? { ...one, film: WHERE_THEY_ARE } : one)) : lines);
      left ??= { loot: toSee(plan, names, campaign?.castle.opensWithSet).map(({ words, shown }, film) => ({ words, film, goesOn: Math.max(goesOn(words), shown.length * FILM.aPiece) })), rest: [...itsMachines(castle.dressed.machines), ...inSight(whoDoesWhat(plan, page.why).filter(isHere))] };
      if (!left.loot.length) return left.rest.shift();
      // The film is first. Until its rooms are drawn they talk on, and it comes as soon as they are; but the time there is, is last.
      if (isFilmReady()) return left.loot.shift();
      // Each long enough to be read, and then by itself, or the film would wait for a press that nobody knows of.
      if (left.rest.length > 1) { const one = left.rest.shift()!; return { ...one, goesOn: Math.max(FILM.reads, one.words.split(' ').length * FILM.aWordRead) }; }
      waits ??= performance.now();
      return performance.now() - waits < FILM.waits * 1000 ? 'wait' : left.loot.shift();
    };
    const line = (i: number): Line | 'wait' | undefined => {
      if (i < told.length) return told[i];
      const one = next();
      if (one && one !== 'wait') told.push(one);
      return one;
    };
    briefing = narrate(whole, line, (said) => {
      page.tell(said?.words);
      tavern?.address(said?.who);
      tavern?.look(!said ? 'all' : said.who ?? 'plan');
      shot = said?.film !== undefined && isFilmReady() ? { all: film!.shots.filter(({ line }) => line === said.film), stays: said.goesOn ?? FILM.least, since: 0 } : undefined;
      whole?.classList.toggle('is-filming', shot !== undefined);
    }, () => {
      briefing = undefined;
      whole?.classList.remove('is-briefing');
      menu?.wait(true);
      go('waiting');
    }, () => page.isSpeaking);
  }

  /** The film's shots, one found or drawn in each picture. False once there is nothing to do, or while the castle is not ready for it. */
  function makeFilm(): boolean {
    const { plan, names } = page.heist;
    if (!castle || !plan || !names || !page.isFurnished()) return false;
    if (!film) {
      const { level, dressed, dungeon } = castle;
      const things = toSee(plan, names, campaign?.castle.opensWithSet).flatMap(({ shown }, line) => shown.map((one) => ({ ...one, line })));
      film = { drawn: 0, shots: [], left: things.map(({ at, room, friend, isPrize, line, kind, turn }, i) => (): FilmShot => {
        const bars = friend && dungeon && atTheBars(dungeon, friend.cell, level);
        if (!friend || !bars) {
          const seen = { ...seenIn(dressed.storeys, at!, room), ...(kind && page.aboutThing?.(kind, at!, turn)) };
          const hook = isPrize && dressed.crown[3] ? prizeHookIn(dressed.storeys) : undefined;
          const shot = (hook && shotOfHung(level, seen, Math.atan2(-hook.out[0], hook.out[1]))) ?? shotOfThing(level, seen, i, isPrize);
          return { line, at: shot, thing: { kind, share: () => Math.min(...[0, 0.5, 1].map((share) => shareSeen(seen, shot(share)))) } };
        }
        const face = { x: bars.x - Math.sin(bars.yaw) * metres(0.75), y: bars.y + FACE[friend.who], z: bars.z - Math.cos(bars.yaw) * metres(0.75) };
        return { line, face, at: shotOfThing(level, { ...seenIn(dressed.storeys, bars, room), friend: { who: friend.who, facing: bars.yaw } }, i) };
      }) };
      const isShown = castle;
      // Found with the rest, and left out where there is none.
      film.left.push(() => { const at = whereTheyAre(isShown); return at && { line: WHERE_THEY_ARE, at }; });
      return true;
    }
    if (isFilmReady()) return false;
    const find = film.left.shift();
    if (find) {
      const found = find();
      if (found) film.shots.push(found);
      return true;
    }
    const { at, face } = film.shots[film.drawn++];
    page.draw(at(0.5), 0, face);
    return true;
  }

  /** Looks for the wall and the way in to it, a little at a time. */
  function* look(at: OpenCastle, drawn: Blueprint): Generator<void, void> {
    let found = page.heist.openingClimb;
    for (; found === 'looking'; found = page.heist.openingClimb) yield;
    game = found?.climb;
    const begins = game && climbStart(game);
    foothold = begins
      ? { player: { ...begins.body, pitch: 0, vx: 0, vy: 0, vz: 0, standing: true }, out: { x: Math.sin(begins.body.yaw), z: Math.cos(begins.body.yaw) } }
      : yield* findFoothold(at, inside);
    // With no wall that can be climbed, the flight ends on the road, behind the fox.
    const player = foothold?.player ?? at.start;
    const camera = begins ? begins.camera : foothold ? climbView(foothold, player) : createFollowCamera(at.level).follow(createWalk(at.level, player).view(), 0);
    const fox = { x: player.x, y: player.y + 0.6, z: player.z };
    const { above } = begins ?? {};
    const toAbove = above && (yield* flightTo(drawn, DIVE.tall / sheetScale(drawn), { camera: above, fox }, at.level));
    flight = toAbove ? thenLookDown(toAbove, camera) : yield* flightTo(drawn, DIVE.tall / sheetScale(drawn), { camera, fox }, at.level);
    yield;
    waiting?.dispose();
    waiting = flight && tavern && createWaiting(at, flight, (page.table?.() ?? ANY_TABLE).crew);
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
    pen.lineCap = pen.lineJoin = 'round';
    const on = onPicture(view, wide, high);
    // A blueprint has its own way up: its u and v are the plan's axes turned by an eighth.
    const at = ([u, v]: readonly [number, number]) => on({ x: (u + v) * Math.SQRT1_2, y: 0, z: -(v - u) * Math.SQRT1_2 });
    // The very strokes that are on the sheet, so that nothing jumps as the one goes over into the other.
    const own = byHand(blueprint);
    pen.strokeStyle = LINE;
    drawPencil(pen, at, own.floor(0), 1, 1.4, strength);
    drawPencil(pen, at, own.stairs, 1, 1.1, strength * 0.8);
    for (const way of own.paths) drawWay(pen, at, way, 1, WAY, 2.6, strength);
    pen.strokeStyle = LINE;
    drawPencil(pen, at, own.outline, 1, 3, strength);
    pen.globalAlpha = 1;
  }

  const above = () => overhead(blueprint!, DIVE.tall / sheetScale(blueprint!));
  /** A press while in the air goes on to the last of it, which shows where they are and where they are going; and another to its end. */
  const press = () => {
    if (stage !== 'air' || !flight) return;
    const last = flight.seconds * LAST_OF_FLIGHT;
    since = since < last ? last : flight.seconds;
  };
  window.addEventListener('pointerdown', press);
  window.addEventListener('keydown', press);
  window.addEventListener('resize', () => menu?.refresh());

  page.mode.listen((isOn) => {
    // The page makes another castle at each turn of the switch, for a heist's is built round it.
    if (isOn && isWanted) void open();
    else if (stage !== 'over') {
      opened++;
      close();
      grip = undefined;
      page.music.end();
      go('over');
    }
  });

  if (page.mode.isOn() && isWanted) void open();

  return {
    get stage() { return stage; },
    get inSight() { return (film?.shots ?? []).flatMap(({ thing }) => (thing ? [{ kind: thing.kind, share: thing.share() }] : [])); },
    get hasTable() { return isWanted; },
    get hasPlayer() { return stage === 'air' || stage === 'wall'; },
    get doing() { return !game && (stage === 'air' && foothold || stage === 'wall') ? { hold: { on: 'wall' as const, out: [foothold!.out.x, foothold!.out.z] as const } } : undefined; },

    making(next) {
      [castle, search, foothold, game, flight, warmed] = [undefined, undefined, undefined, undefined, undefined, 0];
      [film, shot] = [undefined, undefined];
      whole?.classList.remove('is-filming');
      waiting?.dispose();
      waiting = undefined;
      menu?.tell('');
      if (!isSamePlan) {
        [seed, blueprint, floors] = [next, undefined, undefined];
        tavern?.showPlan(undefined);
      }
      menu?.refresh();
    },
    planned(plan) {
      const isSame = isSamePlan && blueprint?.seed === plan.seed;
      isSamePlan = false;
      [seed, floors] = [plan.seed, plan];
      tavern?.showInWindow(plan);
      if (!isSame) {
        blueprint = blueprintOf(plan);
        tavern?.showPlan(blueprint);
      }
      menu?.refresh();
    },
    ready(next, start) {
      [castle, inside] = [next, start];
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
      if (briefing) page.tell(undefined);
      briefing?.remove();
      [briefing, shot] = [undefined, undefined];
      whole?.classList.remove('is-briefing', 'is-filming');
      tavern?.address(undefined);
      tavern?.look('all');
      menu?.tell(words);
      menu?.wait(false);
      if (stage === 'waiting' || stage === 'briefing') go('table');
    },

    advance(seconds, played = seconds) {
      since += seconds;
      lasted = seconds;
      for (const until = performance.now() + SEARCH_SHARE; search && performance.now() < until;) if (search.next().done) search = undefined;
      if (isForWall && !search) {
        isForWall = false;
        leave();
      }
      if (stage === 'over' && page.mode.isOn() && isWanted && castle) {
        const { state } = page.heist.clock;
        const isEnded = state === 'done' || state === 'blown';
        overFor = isEnded ? overFor + played : 0;
        lookedFor = isEnded && !page.heist.isLastLooking ? lookedFor + played : 0;
        if (overFor > HOME_AFTER.most || overFor > HOME_AFTER.end && lookedFor > HOME_AFTER.look) {
          [overFor, lookedFor] = [0, 0];
          void open(true);
        }
      }
      if (stage === 'over' || stage === 'wall' || stage === 'air') return false;
      briefing?.refresh();
      if (!tavern) return true;
      if (silence) {
        silence.since += seconds;
        if (!silence.hasCoughed && silence.since > UNTRIED.cough) {
          silence.hasCoughed = true;
          page.music.cough();
        }
        if (silence.since > UNTRIED.sheet) {
          const { over } = silence;
          silence = undefined;
          over();
        }
      }
      // In the castle, with only the line over it.
      if (shot && film) {
        shot.since += seconds;
        const isStill = matchMedia('(prefers-reduced-motion: reduce)').matches;
        // Of a set, some of its pieces one after another; the last for as long as the line stays.
        const each = shot.stays / shot.all.length;
        const which = Math.min(shot.all.length - 1, Math.floor(shot.since / each));
        const now = shot.all[which];
        page.draw(now.at(isStill ? 0.5 : (shot.since - which * each) / (shot.all.length > 1 ? each * 1.5 : FILM.move)), seconds, now.face);
        return true;
      }
      tavern.draw(seconds);
      if ((stage === 'table' || stage === 'briefing') && makeFilm()) return true;
      if (!castle || search || !blueprint) return true;
      // The castle is drawn a few times behind the table, from along the way, for its first pictures take the longest.
      if (warmed < 4) {
        page.draw(warmed === 0 || !flight ? above() : flight.at((flight.seconds * warmed) / 4));
        warmed++;
        return true;
      }
      if (stage === 'waiting' && isTryingAgain && game) {
        goInside(game);
        return false;
      }
      if (stage === 'waiting') {
        isOut = false;
        whole!.classList.add('is-diving');
        tavern.look('over the plan');
        go('down');
      } else if (stage === 'down') {
        const share = since / DIVE.seconds;
        if (share > BLOWN_AT && !isOut) {
          isOut = true;
          tavern.light(false);
          page.music.candleOut();
        }
        drawLines(above(), Math.min(1, Math.max(0, (share - 0.9) / 0.1)));
        if (share < 1) return true;
        page.draw(above());
        whole!.classList.add('is-leaving');
        page.place((foothold?.player ?? castle.start));
        toHold();
        if (flight && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
          go('air');
          page.music.flight(flight.seconds);
          skip = document.createElement('p');
          skip.id = 'tavern-skip';
          skip.textContent = 'Press to skip';
          body.append(skip);
        } else {
          close();
          go(foothold ? 'wall' : 'over');
          if (!foothold) page.arrive();
        }
        return false;
      }
      return true;
    },

    climb(walk, seconds, wish) {
      if (stage !== 'air' && (stage !== 'wall' || game)) return false;
      if (stage === 'wall' && !grip) {
        go('over');
        isParting = !page.arrive();
        back = isParting ? 0 : 1;
        return false;
      }
      const isHeld = stage === 'air';
      walk.advance(seconds, STAND_STILL, (player) => {
        if (isHeld || !grip || !castle || !foothold) return player;
        const next = climbOn(castle.level, player, grip, foothold.player.y, wish);
        standing = next.player;
        grip = next.grip;
        return { ...next.player, yaw: player.yaw, pitch: player.pitch };
      });
      return true;
    },

    view(own) {
      const between = (one: View, other: View, share: number) => ({
        ...own, x: mix(one.x, other.x, share), y: mix(one.y, other.y, share), z: mix(one.z, other.z, share),
        yaw: one.yaw + around(other.yaw - one.yaw) * share, pitch: mix(one.pitch, other.pitch, share), distance: 10, isFirstPerson: false,
      });
      if (stage === 'wall' && foothold && !game) {
        // The page's eye is over the feet, so the camera rises with the climber as smoothly as they do.
        onWall = climbView(foothold, { x: standing.x, y: standing.y, z: standing.z });
        return between(onWall, onWall, 0);
      }
      // Until the picture is copied for the cut, which closes on the fox where it is.
      if (isParting && (page.heist.cut?.isPlaying || page.heist.isChanging)) isParting = false;
      if (isParting && onWall) return between(onWall, onWall, 0);
      if (stage === 'over' && onWall && back > 0) {
        back = Math.max(0, back - lasted / BACK);
        const k = 1 - back;
        return between(onWall, own, k * k * (3 - 2 * k));
      }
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
        go(foothold ? 'wall' : 'over');
        if (!foothold) page.arrive();
        return own;
      }
      // On the road, where there is no wall to climb, the page's own camera follows on from it.
      const k = foothold ? 0 : Math.max(0, 1 - left / HAND_OVER);
      return between(now, own, k * k * (3 - 2 * k));
    },

    again() {
      if (page.mode.isOn() && isWanted && foothold && (stage === 'wall' || stage === 'over')) leave();
    },
  };

}

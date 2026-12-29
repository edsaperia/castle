import { createBlownWord } from './heist/blown';
import { HEIST_LIGHT, USUAL_LIGHT } from './castle/carriedLight';
import { labelOf } from './heist/crewNames';
import { ducksAt, setGreatDoorsInPlay } from './castle/greatDoors';
import { setStrongroomInPlay, strongroomEars } from './castle/strongroom';
import { createHoleEyes, holeEyesInPlay, holeSpots, peepFrom, setHoleEyesInPlay } from './castle/holeEyes';
import { readAddress, skyOver, wishAfter, writeAddress } from './castle/address';
import { blueprintOf, type Blueprint } from './castle/blueprint';
import { createBlueprintView } from './castle/blueprintView';
import { createChooser } from './castle/chooser';
import { createCastleMaterials } from './castle/castleMaterials';
import { createCastleView, type CastleView } from './castle/castleView';
import { openShape, openToWalk, type OpenCastle } from './castle/createCastle';
import { createModelStore, type ModelStore } from './castle/furnishingsView';
import { FEATURES, propsOf } from './castle/features';
import type { Model } from './castle/furnish';
import { crewFor, FOR_FURNISHINGS, LIBRARY_SEED, MATERIAL_SHARES } from './castle/tasks';
import { createCopyBox } from './castle/copyText';
import { createWalkRecord, hearErrors, reportText, showDiagnostic } from './castle/diagnostic';
import { settle } from './castle/wish';
import { createWorkshop } from './castle/workshop';
import type { Gaoler } from './guards/gaoler';
import { asleepIn, clearSleepers, gaolerOf, setGaolerInPlay, setGuardsInPlay, stirAll, wakeAll } from './guards/live';
import { houseOf, nameHouse } from './houses';
import { plantOf } from './materials/housePlants';
import { stoneOf } from './materials/houseStone';
import { keptPictures, type Pictures } from './castle/keptPictures';
import { BUILT_OF, createMaterialLibrary } from './materials/library';
import { keptVersions, rememberPageVersion } from './offline/keptVersions';
import { checkForUpdate, type Found } from './offline/updates';
import { setUpControls } from './player/controlsOnPage';
import { createFollowCamera, type FollowCamera, type FollowView } from './player/followCamera';
import { animalNamed, fetchCrew, wearOutfit } from './crew/crew';
import { clearLeaves } from './castle/seeThrough';
import { FLOOR } from './castle/measures';
import { steerRound, WINDING, type Going, type OffAt } from './player/winding';
import { tallOf } from './crew/tall';
import { drawnBeside } from './crew/crowding';
import { createPlayerFigure, type PlayerFigure } from './crew/figure';
import { createCutView } from './heist/cutView';
import { AHEAD, WORN, createScenes } from './heist/scenes/scenes';
import { createEscapeProps } from './heist/scenes/escapeProps';
import { findEscapes, type Escapes } from './heist/scenes/escapes';
import { escapesNow } from './heist/zipLine';
import { inTheAir, OPENING_GOAL } from './heist/scenes/goals';
import { aboutThing } from './castle/thingAbout';
import { createKeyLight } from './heist/scenes/keyLight';
import { outsideOf } from './heist/scenes/outside';
import { reachTo } from './crew/reach';
import { metres } from './scale';
import { createMotion, type Motion } from './crew/motion';
import { setUpPlayAs } from './crew/playAs';
import { feelingOfGuards } from './crew/storybook/ofGuards';
import { EYE_HEIGHT, FIELD_OF_VIEW } from './player/measures';
import { placePlayer, type Player } from './player/movement';
import type { Doing } from './crew/acts';
import { deviceStore, LIMITS, type ViewKind } from './player/settings';
import { setUpTurnedSliders } from './player/turnedSliders';
import { createWalk, type View, type Walk } from './player/walk';
import { doingOf, NOTHING_SEEN, type Watch } from './play/foxDoing';
import { setUpPrototypes } from './play/prototypes';
import { createPrototypeMode } from './prototypes/mode';
import { createHardness } from './heist/hardness';
import { createHeistMode, markHeist } from './heist/mode';
import { createHeistPlay, secondsToRead } from './heist/play';
import { createOpening, overTheWall } from './tavern/opening';
import { planTableOf } from './tavern/files';
import { tableAt } from './tavern/tables';
import { climbing } from './minigames/climb/onPage';
import { asksForCell, asksForCrown } from './minigames/names';
import { createClub } from './minigames/bonk/view';
import { createGlobes, globesInPlay, globesOf, setGlobesInPlay } from './clatter/globes';
import { createClatterPlay } from './clatter/play';
import type { Friend } from './minigames/minigame';
import { createMinigamePlay } from './minigames/play';
import { createHallsAtRest } from './minigames/atRest';
import { HEIST } from './heist/measures';
import { createHeistMusic } from './music/heistMusic';
import { createSpeaker, wakeOnTouch } from './sounds/speaker';
import { setUpSoundControls } from './sounds/soundSwitch';
import { createTavernAir } from './sounds/tavernAir';
import { createSmallSounds } from './sounds/smallSounds';
import { createWorldSounds } from './sounds/world';
import { GIVES, hasGiven, pushedAgainst, pushTick, type Pushing } from './castle/shutPush';
import { shutWaysIn } from './castle/shutWays';
import { setShutGive } from './castle/shutGive';
import type { CrewName } from './heist/ask';
import { aloud, beginning, WARNINGS } from './heist/spoken';
import { createNarrator, setUpNarratorControls } from './narrator/narrator';
import { speakerAt } from './narrator/crew';
import { createVoice } from './narrator/voice';
import narratorsFirst from './narrator/recordings.pack?url';
import narratorsLater from './narrator/later.pack?url';
import narratorsRest from './narrator/seldom.pack?url';
import { geeseInPlay } from './castle/geese';
import { toHear } from './castle/toHear';
import { carryKeys, type Holder } from './heist/carriedKeys';
import { CLOCK_BELLS, clockAmong } from './machines/clock';
import { createMachineEars } from './machines/ears';
import { carriersIn, moveCarriers } from './castle/machines/lift';
import { createRideShot, type RideShot } from './castle/rideShot';
import { machinesInPlay, setMachinesPace } from './machines/live';
import { underfootIn, type Underfoot } from './castle/underfoot';
import { hits } from './play/hits';
import { createMusicPlayer } from './music/player';
import { createSky, timeOfDayAt } from './sky/sky';
import { createGuardsPlay } from './guards/play';
import { createGuardEars } from './guards/sounds';
import { SITE } from './site/site';
import { atHomeIn, FAR_OFF } from './campaign/atHome';
import { asksFirst, PANEL_CLOSED } from './campaign/leaveAsk';
import { campaignHeist, offerMap } from './campaign/onCastlePage';

/** Every error from here on, for a report. */
const errors = hearErrors();
const walkRecord = createWalkRecord();
const pageVersion = rememberPageVersion(import.meta.url);

const element = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const canvas = element<HTMLCanvasElement>('#view');
const fullScreen = element<HTMLButtonElement>('#full-screen');
const making = element('#making');
const link = element<HTMLAnchorElement>('#this-castle');

const { controls, page, settings, set } = setUpControls(canvas);
const asked = readAddress(location.search);
const workshop = createWorkshop();
/** The trial gameplay, off unless `?play` or the player turns it on (src/prototypes/). */
const prototypes = createPrototypeMode(location.search, (() => { try { return localStorage; } catch { return undefined; } })());
const abilities = setUpPrototypes(canvas, prototypes, element('#controls'), element('#copy-debug'), {
  aim: () => aimFromBody(),
  body: () => (fox.object.visible ? bodyEye : undefined),
  paws: () => (fox.object.visible ? fox.pawsAt() : undefined),
  head: () => (fox.object.visible ? fox.attach('head') : undefined),
});
/** The minigames (src/minigames/): one is under way only if the address or the heist begins it. */
const minigames = createMinigamePlay(canvas, page);
const atRest = createHallsAtRest();
// The jump button is also the grab while the prototypes are on (Ed: "jump is also climb").
controls.gateJump(() => minigames.isPlaying || abilities.jump());
/** What the prototypes have the fox doing, and what was seen of them at the last picture. */
let seenDoing: Watch = NOTHING_SEEN;
/** The heist: a plan and its clock (src/heist/), off unless `?heist` or its switch in the cog turns it on. Guards keep away. */
const heistMode = createHeistMode(location.search, (() => { try { return localStorage; } catch { return undefined; } })(), SITE);
const guardsPlay = createGuardsPlay(prototypes, document.body, heistMode);
/** A castle of the campaign, which the map leads to by `?castle=` (src/campaign/). */
const underWay = { isRunning: () => heistPlay.isOn && heistPlay.clock.state === 'running', stay: () => openPanel(false) };
const campaign = campaignHeist(location.search, deviceStore, { panel: element('#controls'), heist: () => heistPlay, underWay });
if (!campaign) offerMap(element('#controls'), underWay);
/** The tavern near it, who is there and what the crew wear. */
/** Why this castle is empty, and until when. */
const atHome = atHomeIn(campaign?.castle.id, { ...campaign?.castle.sky, ...readAddress(location.search).sky });
const table = tableAt(campaign?.castle.id);
wearOutfit(table.outfit);
const hardness = campaign?.hardness ?? createHardness(deviceStore);
const heistPlay = createHeistPlay(heistMode, element('#controls'), element('#copy-debug'), () => startAgain(), (who, spot) => {
  // Whoever's beat it is, where they are; without a heist, the one the player chose.
  // On the way in, over the wall, the opening has the player, as the fox, whoever's beat is first.
  const next = animalNamed(who && opening.hasPlayer ? 'fox' : who ?? settings.playAs);
  // Whoever is next is on their feet, whoever crept before them: a stranger did not know why Bat was so slow (#161).
  if (next.name !== fox.animal.name) controls.stand();
  fox.become(next);
  if (spot && !opening.hasPlayer) startWalk(placePlayer(spot.x, spot.y + 0.02, spot.z, spot.yaw));
}, hardness, minigames);
/** What the jump button is called while somebody walks: Bat leaps with it, and held on it opens his wings. */
const jumpButton = element('#jump');
function nameJump(words: string) {
  if (jumpButton.dataset.walks === words) return;
  jumpButton.dataset.walks = words;
  jumpButton.setAttribute('aria-label', words);
  if (!minigames.isPlaying) jumpButton.textContent = words;
}
/** What can be knocked over on the ways of a heist (src/clatter/). */
const clatter = createClatterPlay(document.body);
clatter.onCrash(({ at, carries }) => {
  heistPlay.noise();
  // Whoever may be near enough to hear it, such as the guards of a scene.
  window.dispatchEvent(new CustomEvent('heist-noise', { detail: { at, carries } }));
  if (heistPlay.isOn) narrator.own(fox.animal.name as CrewName, 'oh no');
});
heistPlay.tellAtHome(() => clatter.told);
// On the heist's own site there is nothing to turn off.
if (SITE.isHeist) element('#heist-switch').closest('label')!.remove();
// The heist comes first and its castle is built round it, so with it and without it a seed's castles differ.
heistMode.listen(() => void build(seedNow));
/** The heist's music (src/music/). An iPhone lets no sound out before the first tap. */
const speaker = createSpeaker();
const tavernAir = createTavernAir(speaker);
const heistMusic = createHeistMusic(deviceStore, createMusicPlayer({ speaker }), tavernAir);
/** The sounds of the world (src/sounds/): the player's own, fires and torches, the wind and the birds. */
const sounds = createWorldSounds(deviceStore, speaker);
sounds.onVolume((volume) => tavernAir.setVolume(volume));
hits.onHit((struck, point) => sounds.at(struck === 'stone' ? 'bolt on stone' : 'bolt in a target', point));
let underfoot: ((x: number, y: number, z: number) => Underfoot) | undefined;
let [guardEars, gaolerEars, sleeperEars]: (ReturnType<typeof createGuardEars> | undefined)[] = [];
/** How near the gaoler has to be for his snoring to be listened to, in grid units. */
const GAOLER_HEARD = 12;
/** The narrator (src/narrator/): the heist's lines said aloud, with the music and the sounds going down under them. */
const narrator = createNarrator(deviceStore, createVoice({
  speaker,
  fetchPacks: [narratorsFirst, narratorsLater, narratorsRest].map((file) => async () => {
    const answer = await fetch(file);
    if (!answer.ok) throw new Error(`The narrator’s recordings: ${answer.status}`);
    return answer.arrayBuffer();
  }),
}), (isDown) => {
  heistMusic.duck(isDown);
  sounds.duck(isDown);
});
wakeOnTouch(speaker, () => (narrator.telling.voice && heistPlay.isOn) || sounds.settings.isOn || (heistMusic.settings.isOn && (heistPlay.isOn || heistMusic.opening.isOn)));
// The guide's moments, as the music's short sounds: a step done the right way, and a wrong turn. A beat's place reached
// the music hears for itself, from the clock.
addEventListener('heist-cue', (event) => {
  const kind = (event as CustomEvent<string>).detail;
  if (kind === 'right') heistMusic.cue('stage done');
  else if (kind === 'wrong') heistMusic.cue('wrong way');
});
// And each cut's own: a wipe and an iris are heard as they begin, a straight cut on the instant the picture changes.
// The countdown: a scene's time added, and its warnings at half a minute and ten seconds left, heard in the music and said by Fox.
addEventListener('heist-countdown', (event) => {
  const { added, warning, share } = (event as CustomEvent<{ added?: number; warning?: 30 | 10; share?: 'half' | 'quarter' }>).detail;
  if (added) heistMusic.cue('time added');
  else if (warning) {
    heistMusic.cue(warning === 30 ? 'half a minute' : 'ten seconds');
    narrator.warn(WARNINGS[warning]);
    // What ends it is on its way.
    if (atHome) theyComeHome(FAR_OFF[warning]);
    if (castle) stirAll(castle.dressed);
    // Shown and not said: he is saying how long there is. In a minigame there is no room for it.
    if (warning === 30 && atHome?.soon && !scenes.isPlaying && !minigames.isPlaying) scenes.tell(atHome.soon, fox.animal.name as CrewName, 4, false);
  } else if (share && atHome) theyComeHome(FAR_OFF[share]); // Far off still: nobody stirs, and nothing is said.
});
/** What ends the time here is heard, over the player: the horns, the geese, or else the bell. */
function theyComeHome(loud: number) {
  if (!walk) return;
  const { x, y, z } = walk.player;
  const { name, pitch } = atHome?.heard ?? { name: 'bell rings' as const, pitch: 0.62 };
  sounds.hear([{ name, loud, pitch, at: { x: x + 1, y: y + 4, z } }]);
}
addEventListener('heist-cut', (event) => {
  const { kind, phase } = (event as CustomEvent<{ kind: 'wipe' | 'iris' | 'straight'; phase: string }>).detail;
  if (kind === 'straight' ? phase === 'switch' : phase === 'start') heistMusic.cue(kind === 'straight' ? 'straight cut' : kind);
});

const anySeed = () => Math.floor(Math.random() * 1_000_000);

let view: CastleView | undefined;
let castle: OpenCastle | undefined;
let walk: Walk | undefined;
/** The fox, or whichever of the crew the player plays as, which follows the walk, and the camera behind it. */
const fox = createPlayerFigure(animalNamed(settings.playAs));
setUpPlayAs(element('#play-as'), settings, set, fox);
let motion: Motion | undefined;
let follow: FollowCamera | undefined;
/** Where the heist's way leaves the spiral stair that the player is on. */
function offAt(): OffAt | undefined {
  const { guiding, clock } = heistPlay;
  const segment = clock.state === 'running' || clock.state === 'waiting' ? guiding?.segments[guiding.at] : undefined;
  return segment?.door && !guiding!.isWrong ? { y: (segment.out - 1) * FLOOR, door: [segment.door.x, -segment.door.y] } : undefined;
}
/** The doorway that the heist's way goes through next, and is told of. */
function ourDoor(): { x: number; y: number; z: number } | undefined {
  const off = offAt();
  return off && { x: off.door[0], y: off.y, z: off.door[1] };
}
/** Seconds until the walk turns with a spiral stair's steps again, after a turn by hand. */
let windsFrom = 0;
/** Which way round they are going on it, while the stick is held. */
let going: Going | undefined;
/** Whoever is played pushing at something shut, and for how long (castle/shutPush.ts). */
let pushing: Pushing = { since: 0 };
let rideShot: RideShot | undefined;
/** The cuts between the crew in a heist, over the picture; and whether the last copy of the picture had anything in it. */
const cutView = createCutView(canvas);
let cutCopied: boolean | undefined;
/** Where a crown sits on the head of whoever is played, as drawn. */
function crownOnHead() {
  const at = fox.attach('head');
  at.updateWorldMatrix(true, false);
  const m = at.matrixWorld.elements;
  // Down on to the head from the highest of it; the dachshund's is the candle on the front of its cap, and the crown goes behind that.
  const [down, back] = (fox.animal.name === 'dachshund' ? [0.19, 0.05] : [0.03, 0]).map(metres);
  return { x: m[12] - m[4] * down + m[8] * back, y: m[13] - m[5] * down + m[9] * back, z: m[14] - m[6] * down + m[10] * back, turn: motion!.facing };
}
/** The change from one scene of the heist to the next (src/heist/scenes/). */
/** A guard of a house that was asleep a moment ago: with no helmet, and nothing in his hands but the lantern. */
const JUST_UP = { isBareheaded: true, isUnarmed: true } as const;
const scenes = createScenes({
  table: planTableOf(table.at),
  level: () => castle?.level,
  blueprint: () => blueprint,
  aboutThing: (kind, at, turn) => aboutThing(view, kind, at, turn),
  paws: () => fox.pawsAt(),
  reach(player, facing, at, lean) {
    fox.place(player.x, player.y, player.z, facing);
    const own = motion!.pose();
    const pose = { ...own, lean: own.lean + lean };
    const beside = metres(0.05);
    // The left paw on its left side, and the right on its right.
    return [reachTo(fox, pose, 0, [at.x - Math.cos(facing) * beside, at.y, at.z + Math.sin(facing) * beside]), reachTo(fox, pose, 1, [at.x + Math.cos(facing) * beside, at.y, at.z - Math.sin(facing) * beside])];
  },
  can: (movement) => fox.animal.habits.clips?.()?.[movement] !== undefined,
  head: () => crownOnHead(),
  // Down the long shot's rope, for those whose way out it is after a hit.
  escapes: () => escapesNow(escapes, heistPlay.plan, castle),
  become(who, { x, y, z, yaw }) {
    fox.become(animalNamed(who));
    startWalk({ ...placePlayer(x, y, z, yaw), standing: true });
  },
  prop: (kind, at) => escapeProps.show(kind, at),
  strikes: () => { if (castle) clockAmong(machinesInPlay(castle.dressed))?.ring(CLOCK_BELLS.hour); },
  guard: (body) => { if (castle) setGuardsInPlay(body && { dressed: castle.dressed, bodies: () => [{ ...body, ...(castle!.plan.recipe.household.startsWith('asleep') && JUST_UP) }], lightOf: () => 1 }); },
  stops() {
    heistMusic.stopDead();
    sounds.quiet();
  },
  goOn: () => heistPlay.goOn(),
  isPlacing: () => heistPlay.isPlacing,
  answer: (way) => heistPlay.answer(way),
  opens: () => heistPlay.opens(),
  over(isEnd) {
    heistPlay.changed();
    // The finished plan stays on the picture until the table is under it.
    if (isEnd && !opening.hasTable) scenes.stop();
  },
}, canvas);
const blownWord = createBlownWord(document.body, atHome?.word);
/** How each of the crew gets away in this castle, looked for a little in each picture once its heist is planned (src/heist/scenes/). */
let escapes: Escapes | undefined;
let escapesLooked: Generator<void, Escapes> | undefined;
const escapeProps = createEscapeProps((object, material) => view?.addFigure(object, material));
/** The most of a picture's time given to it, in milliseconds. */
const ESCAPES_SHARE = 2;
function lookForEscapes() {
  if (escapes || !castle || !blueprint || !heistPlay.plan) return;
  escapesLooked ??= findEscapes(outsideOf(castle, blueprint, typeof heistPlay.openingClimb === 'object' ? heistPlay.openingClimb.climb : undefined));
  for (const until = performance.now() + ESCAPES_SHARE; performance.now() < until;) {
    const next = escapesLooked.next();
    if (!next.done) continue;
    [escapes, escapesLooked] = [next.value, undefined];
    return;
  }
}
let blueprint: Blueprint | undefined;
const keyLight = createKeyLight();
/** The share of it that is left near a wall or a pillar, which it would burn white. */
const clearOf = ({ x, y, z }: { x: number; y: number; z: number }) => Math.min(1, Math.max(0.06, (castle?.level.nearest(x, z, y - 0.4, y + 0.4, 0.9)?.distance ?? 0.9) / 0.9) ** 1.5);
/** How strong it is in a shot: more under the open sky, where nothing gives it back. */
const KEY = { inside: 1.1, outside: 1.5, bars: 0.16 } as const;
/** What whoever does the bonk swings. */
const club = createClub();
/** The heist's crew who are not being played, drawn where they wait or where they stopped. */
const waiting = new Map<string, { figure: PlayerFigure; motion: Motion; drawn?: number }>();
/** `seen` is the picture, where whoever only waits is not to stand before it; undefined in a shot, which has them where it wants them. */
function drawOthers(seconds: number, isNobodyIn: boolean, seen?: View) {
  // Never the one the player is: the fox climbs in though the first beat is somebody else's, and is not at the top yet.
  // A minigame has those of them in it that it needs, where it needs them, and until the picture has cut away from it. By itself, with the player as the one it needs, that is Fox.
  const { playing } = minigames;
  const isSeen = minigames.isPlaying || (playing?.result !== undefined && (!heistPlay.isOn || heistPlay.isCutting));
  const friends = isSeen ? (playing?.friends ?? []).map((one): Friend => (!heistPlay.isOn && one.who === fox.animal.name ? { ...one, who: 'fox' } : one)) : [];
  const others: readonly (Pick<Friend, 'who' | 'at'> & Partial<Friend>)[] = [...friends, ...(heistPlay.isOn && !isNobodyIn ? heistPlay.others() : [])].filter(({ who }, i, all) => who !== fox.animal.name && all.findIndex((one) => one.who === who) === i);
  for (const [who, one] of waiting) {
    one.figure.object.visible = others.some((other) => other.who === who);
    if (!one.figure.object.visible) one.drawn = undefined;
  }
  for (const { who, at: own, doing: does } of others) {
    // In a scene that they are in themselves, they are where that has them.
    const cast = scenes.cast?.who === who ? scenes.cast : undefined;
    const at = cast?.at ?? own;
    let one = waiting.get(who);
    if (!one) {
      const animal = animalNamed(who);
      const figure = createPlayerFigure(animal);
      view?.addFigure(figure.object, figure.material);
      one = { figure, motion: createMotion(at.yaw, () => animal.habits) };
      waiting.set(who, one);
    }
    const standing = { ...placePlayer(at.x, at.y, at.z, at.yaw), standing: true, vx: cast?.vx ?? 0, vz: cast?.vz ?? 0 };
    one.motion.advance(standing, seconds, at.yaw, cast?.doing ?? does);
    one.figure.place(at.x, at.y, at.z, one.motion.facing, at.y);
    one.figure.apply(one.motion.pose());
    one.drawn = seen ? drawnBeside(seen, at, (FIELD_OF_VIEW * Math.PI) / 360, canvas.clientWidth / Math.max(1, canvas.clientHeight), does === undefined, walk!.player, one.drawn, seconds) : undefined;
    one.figure.thin(one.drawn ?? 1);
    one.figure.object.visible = (one.drawn ?? 1) > 0.02;
  }
}
/** How much nearer things look aiming down the sights, and how much they look so now. */
const AIM_ZOOM = 1.35;
let zoom = 1;
/** Nearer the head than this, the camera would be inside the fox, which is not drawn. */
const INSIDE_FOX = 0.3;
/** Where the camera was at the last picture, and the fox's own eye, turned the way it faces. */
let seenFrom: FollowView | undefined;
let bodyEye: View | undefined;
/** Further than this, 400 m, the crosshair is on nothing. */
const FURTHEST_AIM = 200;

/**
 * In third person the crosshair is the camera's: what it is on is found along the camera's look, and the fox's own eye is
 * turned to look at that, so that what the player aims at is what a bolt or a hook goes to.
 */
function aimFromBody(): View | undefined {
  if (!walk || !castle || !seenFrom || seenFrom.isFirstPerson) return undefined;
  const own = walk.view();
  const { x, y, z, yaw, pitch } = seenFrom;
  const way = [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
  const far = castle.level.cast?.(x, y, z, way[0], way[1], way[2], FURTHEST_AIM)?.distance ?? FURTHEST_AIM;
  const [dx, dy, dz] = [x + way[0] * far - own.x, y + way[1] * far - own.y, z + way[2] * far - own.z];
  return { ...own, yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
}
let store: ModelStore | undefined;
/** What is asked for of this castle, and of the next. */
// A campaign castle is as the campaign has it, but for crossings asked for by the address (`&crossings=1`), which give Dog's
// push its room (#94, #234) until the campaign turns them on itself.
const crossingsAsked = Number(new URLSearchParams(location.search).get('crossings')) || 0;
const wetAsked = Number(new URLSearchParams(location.search).get('wet')) || 0;
let wanted = campaign ? { ...campaign.castle.recipe, ...(crossingsAsked > 0 && { crossings: crossingsAsked }), ...(wetAsked > 0 && { wetCellar: wetAsked }) } : asked.recipe;
/** Counts the castles asked for, so that one asked for earlier never takes the place of a later one. */
let latest = 0;
/** What the player was last told of a picture that failed, which is told once for each castle. */
let lastFailure = '';
/** For the browser checks: somewhere else to draw from. */
let eye: View | undefined;

// The first castle's panes of glass come before the walls on their thread, for they are sooner needed.
const seedAsked = asked.seed ?? campaign?.seedFor(anySeed()) ?? anySeed();
/** The seed of the castle being made, or, once it is made, its own. */
let seedNow = seedAsked;
nameHouse(seedAsked, wanted.house);
void workshop.make('glass', { seed: seedAsked, tiles: [] });
/** A house's walls, kept on the device once painted, for this version of the game (#267). A local build keeps none. */
const keptWalls = keptPictures(import.meta.env.VITE_COMMIT && import.meta.env.VITE_COMMIT !== 'not deployed' ? String(import.meta.env.VITE_COMMIT) : undefined);
const wallsOf = wanted.house ?? 'none';
/** Walls painted on this page, to be kept once the first castle is made, so that keeping them does not slow it. */
let toBeKept: Pictures | undefined;
/** Every castle's walls: their pictures, kept or painted, and the drawing, which is made ready while the first castle's stone is not. */
const painted: Promise<Pictures> = keptWalls.get(wallsOf).then((kept) => (kept ? lendFirst(kept) : Promise.all(MATERIAL_SHARES.map((names, k) => workshop.make('materials', { names, house: wanted.house }, { thread: k + 1 })))
  .then((shares) => (toBeKept = new Map(shares.flatMap((share) => [...share]))))));
/**
 * Kept walls are not painted, and so the first crew of furnishers, which paints what they are made with as it paints the
 * walls, is lent those at once: which starts its thread now, as the painting did, and not when the furnishing begins.
 */
function lendFirst(kept: Pictures): Pictures {
  workshop.make('lend', new Map(FOR_FURNISHINGS.map((name) => [name, kept.get(name)!])), { thread: 1 }).catch(() => {});
  return kept;
}
const materials = Promise.all([painted, workshop.make('plants', null), workshop.make('flowers', null), workshop.make('climbers', { house: wanted.house })])
  .then(([pictures, plants, flowers, climbers]) => createCastleMaterials(createMaterialLibrary(LIBRARY_SEED, pictures), plants, flowers, climbers));
/** What the castle that is shown is built of. */
let builtOf = stoneOf(wanted.house);
/** The plant on its walls. */
let grownWith = plantOf(wanted.house);
const drawing = materials.then((ready) => {
  view = createCastleView(canvas, ready);
  view.addFigure(fox.object, fox.material);
  view.addFigure(keyLight.object, keyLight.material);
  return view;
});
// Whoever waits for it is told why it failed.
drawing.catch(() => {});

const sheet = createBlueprintView(element('#blueprint'), element<HTMLCanvasElement>('#sheet'), (words) => { making.textContent = words; });
/** A heist opens at a table in a tavern, while its castle is made, and flies from there to the fox on the wall (src/tavern/). */
if (campaign) asked.sky = { ...campaign.castle.sky, ...asked.sky };
if (heistMode.isOn()) asked.sky.time ??= 'night';
/** At night a castle's great doors are shut, and one goes in by the small door in them. */
function shutForTheNight() {
  if (!castle) return;
  const { hour, season } = skyOver(castle.plan.seed, asked.sky);
  castle.greatDoors.put(timeOfDayAt(hour, season) === 'night');
}

/** When Fox began to say at home how it went, on the page's clock. */
let toldAtHome: number | undefined;
const opening = createOpening({
  mode: heistMode, hardness, campaign,
  sky: {
    asked: () => asked.sky,
    now: () => skyOver(seedNow, asked.sky),
    set(change) {
      Object.assign(asked.sky, change);
      void build(seedNow);
    },
  },
  another: () => void build(campaign?.seedFor(anySeed()) ?? anySeed()),
  choose: () => chooser.open(wanted),
  controls: () => openPanel(true),
  draw(from, seconds = 0, face) {
    view?.hold(HEIST_LIGHT);
    // Whoever is locked up is there, at their bars, and nobody else of ours: they are all still at the table.
    if (castle && heistPlay.plan) drawOthers(seconds, !face);
    // Nobody walks yet, and those out on the lake swim on.
    if (castle && seconds) geeseInPlay(castle.dressed)?.advance(seconds, false);
    keyLight.shine(face ?? from, face ? KEY.bars : 0);
    view?.draw(from, seconds);
  },
  aboutThing: (kind, at, turn) => aboutThing(view, kind, at, turn),
  isFurnished: () => castle !== undefined && canvas.dataset.furnished === String(castle.plan.seed) && stage.name === 'done',
  home: () => scenes.stop(),
  addFigure: (object, material) => view?.addFigure(object, material),
  place(player) {
    minigames.stop();
    startWalk(player);
    fox.become(animalNamed('fox'));
  },
  arrive: (late) => heistPlay.arrive('fox', walk!.player, late),
  climb: {
    lay: (climb, done) => minigames.hold((own) => climbing(own, climb), ({ noises }) => done(noises * HEIST.hush)),
    go() { minigames.isHeld = false; },
  },
  music: heistMusic.opening,
  table: () => table,
  heist: heistPlay,
  why: atHome?.why,
  get isSpeaking() { return narrator.voice.isSpeaking; },
  tell(line) {
    toldAtHome = line && opening.stage === 'home' ? performance.now() : undefined;
    narrator.tell(line && aloud(line));
  },
});
// The lines of the plan between scenes (src/heist/scenes/), which the plan waits for; then the way again.
addEventListener('heist-says', (event) => {
  const { words, hold } = (event as CustomEvent<{ words: string; hold(seconds: number): void }>).detail;
  // The last of the plan's lines is taken away after Fox has begun to say, at home, how it went.
  if (words || toldAtHome === undefined) narrator.tell(aloud(words), hold);
});
// In the air, that the tavern's night is over, where it is day here; and what the first of them is to do, where there is a wall for it.
addEventListener('castle opening', (event) => {
  if ((event as CustomEvent<string>).detail !== 'air') return;
  const words = inTheAir(isDayNow(), typeof heistPlay.openingClimb === 'object');
  if (words) scenes.tell(words, OPENING_GOAL.who, 4.5);
});
/** Whether it is day outside, dawn and dusk not counted. */
const isDayNow = () => {
  const { hour, season } = skyOver(seedNow, asked.sky);
  return ['morning', 'noon', 'afternoon'].includes(timeOfDayAt(hour, season));
};
// A guard has one of the crew (src/heist/capture.ts).
addEventListener('heist-capture', (event) => {
  const { who, phase } = (event as CustomEvent<{ who: CrewName; phase: string } | undefined>).detail ?? {};
  if (who && phase === 'led off') narrator.own(who, 'caught', isDayNow());
  if (who && phase === 'freed on the way') narrator.own(who, 'rescued');
});
// At the table nothing of the castle is heard.
addEventListener('castle opening', (event) => { if (['table', 'home'].includes((event as CustomEvent<string>).detail)) sounds.quiet(); });
const isDrawing = () => document.body.classList.contains('drawing');

/** What the making has got to, since when. */
let stage = { name: 'starting', since: performance.now() };
/** The stages of this castle so far, and how long each took. */
let stages: { name: string; seconds: number }[] = [];
/** Where in the list of all tasks this castle's begin. */
let firstTask = 0;
const reach = (name: string) => {
  stages.push({ name: stage.name, seconds: (performance.now() - stage.since) / 1000 });
  stage = { name, since: performance.now() };
};
/** A castle that takes longer than this, in milliseconds, is said to: it takes a phone some seconds. */
const LONG = 30_000;

/** Tells the player, over the view, of something that went wrong after the castle was made. */
function tell(words: string) {
  making.textContent = words;
  document.body.classList.add('making');
}
/** Takes a notice away, if nothing has taken its place. */
function untell(words: string) {
  if (making.textContent === words) document.body.classList.remove('making');
}

/** Puts the player at the castle's start, or anywhere in it, with the fox facing the way the player looks. */
function startWalk(start = castle?.start) {
  if (!castle || !start) return;
  walk = createWalk(castle.level, start);
  clatter.meet(walk);
  motion = createMotion(start.yaw, () => fox.animal.habits);
  follow = createFollowCamera(castle.level);
  rideShot = createRideShot(castle.level, carriersIn(castle.dressed), () => heistPlay.onLanding);
}

/** Makes a castle on the other threads, and shows its blueprint until it is ready. */
async function build(seed: number) {
  // What is not asked for is left to the seed.
  const recipe = settle(wanted, seed);
  const isHeist = heistMode.isOn();
  const isRoundHeist = isHeist || asksForCell(location.search) || asksForCrown(location.search, recipe);
  const own = ++latest;
  seedNow = seed;
  const began = performance.now();
  opening.making(seed);
  sheet.begin();
  sounds.close();
  lastFailure = '';
  reach('making the stone');
  [stages, firstTask] = [[], latest === 1 ? 0 : workshop.took.length];
  setTimeout(() => {
    if (own === latest && isDrawing()) making.textContent = `This is taking longer than usual. Still ${stage.name}.`;
  }, LONG);
  document.body.classList.add('making', 'drawing');
  nameHouse(seed, recipe.house);
  // The panes of glass depend on the seed alone, so they can be painted while the castle is planned.
  if (own > 1) void workshop.make('glass', { seed, tiles: [] });
  const stoneAsked = stoneOf(recipe.house);
  // A castle of another house, or of none, is of other stone. Its pictures take the last one's place.
  const rebuilt = stoneAsked === builtOf ? undefined : Promise.all(MATERIAL_SHARES.map((names, k) => workshop.make('materials', { names: names.filter((name) => (BUILT_OF as readonly string[]).includes(name)), house: recipe.house }, { thread: k + 1 })));
  rebuilt?.catch(() => {});
  const plantAsked = plantOf(recipe.house);
  const replanted = plantAsked === grownWith ? undefined : workshop.make('climbers', { house: recipe.house });
  replanted?.catch(() => {});
  try {
    // Planning is quick, and the stone is made from the same plan. A recipe that is refused is refused by the stone too.
    const planned = workshop.make('plan', { recipe, seed, isHeist: isRoundHeist }).then((plan) => {
      // The plan may be of a seed after the one asked for.
      nameHouse(plan.seed, recipe.house);
      return plan;
    });
    planned.then((plan) => {
      if (own !== latest) return;
      sheet.draw(blueprint = blueprintOf(plan));
      opening.planned(plan);
    }, () => {});
    void workshop.make('terrain', { recipe, seed }).catch(() => {});
    // The flags first, which are soon painted, for the land takes until the stone is ready.
    const features = new Map(FEATURES.filter(({ paint }) => paint).map(({ name }) => [name, planned.then((plan) => workshop.make('paint', { feature: name, seed: plan.seed }))]));
    const land = planned.then((plan) => workshop.make('land', { recipe, plan }));
    for (const work of [land, ...features.values()]) work.catch(() => {});
    const { solids, ...stone } = await workshop.make('stone', { recipe, seed, isHeist: isRoundHeist });
    if (own !== latest) return;
    // Its thread has all that the castle was thought out with, and no more to do while the rest wants the phone's memory (#267).
    workshop.letGo([0]);
    // All that the stone decides, at once, each on a thread of its own.
    const level = workshop.make('level', solids, { isGiven: true });
    const glass = workshop.make('glass', { seed: stone.plan.seed, tiles: stone.dressed.glass });
    for (const work of [level, glass]) work.catch(() => {});
    reach('laying the land');
    const outdoors = await land;
    if (own !== latest) return;
    reach('painting the walls');
    const shownIn = await drawing;
    if (own !== latest) return;
    if (replanted) {
      const [sheet, { replant }] = await Promise.all([replanted, materials]);
      if (own !== latest) return;
      replant(sheet);
      grownWith = plantAsked;
    }
    if (rebuilt) {
      const [shares, { rebuild }] = await Promise.all([rebuilt, materials]);
      if (own !== latest) return;
      rebuild(new Map(shares.flatMap((share) => [...share])));
      builtOf = stoneAsked;
    }
    reach('putting it together');
    sheet.finish();
    const shape = openShape(stone, outdoors);
    const sky = createSky(skyOver(shape.plan.seed, asked.sky));
    await shownIn.show(shape, { glass, features }, sky, () => own === latest);
    if (own !== latest) return;
    const next = openToWalk(shape, await level, outdoors.level);
    if (own !== latest) return;
    castle = next;
    seedNow = castle.plan.seed;
    startWalk();
    abilities.enter(castle);
    guardsPlay.open(castle, sky);
    setGreatDoorsInPlay(castle.dressed, castle.greatDoors);
    setStrongroomInPlay(castle.dressed, castle.strongroom);
    vaultEars = undefined;
    shutForTheNight();
    // A heist is played as each of them in turn.
    if (isHeist) fetchCrew();
    clatter.open(castle);
    setGlobesInPlay(castle.dressed, createGlobes(globesOf(castle.dressed)));
    setHoleEyesInPlay(castle.dressed, createHoleEyes(holeSpots(castle.dressed.mouseholes.holes)));
    [escapes, escapesLooked] = [undefined, undefined];
    scenes.stop();
    heistPlay.open(castle);
    minigames.open(castle, sky);
    // With nothing to be played, what is played with is there to be walked by.
    atRest.open(isHeist || new URLSearchParams(location.search).has('minigame') ? undefined : castle);
    underfoot = underfootIn(castle);
    [guardEars, gaolerEars, sleeperEars] = [castle.plan.seed, castle.plan.seed + 1, castle.plan.seed + 2].map((seed) => createGuardEars(underfoot!, seed, houseOf(castle!.plan.seed)));
    const machines = machinesInPlay(castle.dressed);
    sounds.open({ ...toHear(castle, skyOver(castle.plan.seed, asked.sky), machines), ...(atHome && { needs: [atHome.heard.name] }) });
    // Its clock tells the hour that its sky does.
    for (const run of machines) if (run.machine.parts.some(({ kind }) => kind === 'hands')) run.put('hands', skyOver(castle.plan.seed, asked.sky).hour);
    machineEars = machines.length ? createMachineEars(machines) : undefined;
    vaultEars = castle?.strongroom && strongroomEars(castle.strongroom, castle.plan.recipe.strongroom === 'clock' ? machines.find(({ machine }) => machine.name === 'star clock') : undefined);
    opening.ready(castle, heistPlay.spotOf('fox'));
    // Fox's recordings are fetched only now that the castle can be walked in, so as not to keep anybody from it.
    if (heistPlay.isOn && narrator.telling.voice) narrator.voice.prepare();
  } catch (error) {
    if (own !== latest) return;
    sheet.end();
    document.body.classList.remove('drawing');
    reach(`failed while ${stage.name}`);
    console.error(error);
    making.textContent = `This castle cannot be made. ${(error as Error).message}`;
    opening.failed(making.textContent);
    return;
  }
  canvas.dataset.made = String(Math.round(performance.now() - began));
  link.href = `?${markHeist(new URLSearchParams(writeAddress(location.search, recipe, castle.plan.seed)), isHeist, SITE)}`;
  link.textContent = `Seed ${castle.plan.seed}`;
  sheet.end();
  document.body.classList.remove('making', 'drawing');
  if (areGraphicsLost) tell(GRAPHICS_LOST);
  reach('furnishing');
  try {
    // Not sooner, or a phone would share out its few cores and the castle itself would be later.
    await makeFurnishings(propsOf(castle.dressed).flatMap(({ props }) => props.models));
    if (own !== latest) return;
    await view!.furnish(castle, store!);
    canvas.dataset.furnished = castle.plan.seed.toString();
    if (own === latest) reach('done');
    if (toBeKept) void keptWalls.keep(wallsOf, toBeKept);
    toBeKept = undefined;
  } catch (error) {
    console.error(error);
    if (own !== latest) return;
    reach('failed while furnishing');
    // The castle can be walked in without them, so this does not stay in the way.
    const words = `The furnishings cannot be made. ${(error as Error).message}`;
    tell(words);
    setTimeout(() => untell(words), 10_000);
  }
  // The threads hold much of what they made with, and a phone that is short of memory closes the page (#267). Most
  // pages make one castle; for another they begin again, and the first crew too is lent its pictures.
  workshop.letGo();
  supplied.clear();
}

/** The crews whose threads have the pictures they need, or soon will: the first paints them itself. */
const supplied = new Set([0]);

/**
 * Makes those of a castle's furnishings that no castle before it had, on every thread but the stone's. They come a little
 * after the castle: they are inside, and the player starts outside.
 */
async function makeFurnishings(models: readonly Model[]) {
  const into = store ??= createModelStore(await materials);
  const pictures = await painted;
  const crews = new Map<number, Model[]>();
  for (const model of into.missing(models)) crews.set(crewFor(model), [...(crews.get(crewFor(model)) ?? []), model]);
  await Promise.all([...crews].map(async ([crew, own]) => {
    // Not waited for: a thread takes its orders in turn, and the page may be too busy to hear of this one for a while.
    if (!supplied.has(crew)) {
      supplied.add(crew);
      workshop.make('lend', new Map(FOR_FURNISHINGS.map((name) => [name, pictures.get(name)!])), { thread: crew + 1 }).catch(() => supplied.delete(crew));
    }
    into.add(own, await workshop.make('furnishings', own, { thread: crew + 1 }), String(crew));
  }));
}

// The cog's panel closes by the cog, by a press anywhere else, by Esc, and when something in it has been chosen.
const [cog, panel] = [element<HTMLButtonElement>('#cog'), element('#controls')];
function openPanel(isOpen: boolean) {
  panel.hidden = !isOpen;
  if (!isOpen) panel.dispatchEvent(new Event(PANEL_CLOSED));
  cog.setAttribute('aria-expanded', String(isOpen));
}
cog.addEventListener('click', () => {
  openPanel(panel.hidden !== false);
  cog.blur();
});
document.addEventListener('pointerdown', ({ target }) => { if (!element('#options').contains(target as Node)) openPanel(false); }, { capture: true });
window.addEventListener('keydown', ({ key }) => { if (key === 'Escape') openPanel(false); });

/** Buttons give the keyboard back to the walk, or the space bar and Enter would press them again. */
const onPress = (button: HTMLButtonElement, act: () => void) => button.addEventListener('click', () => {
  button.blur();
  openPanel(false);
  act();
});
/** Back to where the player began: the road, or in a heist the wall. */
function startAgain() {
  minigames.stop();
  startWalk();
  opening.again();
}
onPress(element('#start-again'), () => {
  startAgain();
  guardsPlay.reset();
  heistPlay.reset();
});
asksFirst(panel, element('#new-castle'), underWay, () => {
  // What the form chose is kept.
  if (wanted === asked.recipe) wanted = wishAfter(asked);
  void build(anySeed());
});
const chooser = createChooser(element<HTMLDialogElement>('#chooser'), (chosen) => {
  wanted = chosen;
  void build(anySeed());
});
onPress(element('#choose'), () => chooser.open(wanted));

// The sensitivities. A slider moves by hundredths, as it says.
for (const name of ['look', 'move'] as const) {
  const [slider, says] = [element<HTMLInputElement>(`#${name}-sensitivity`), element(`#${name}-percent`)];
  [slider.min, slider.max] = LIMITS[name].map((share) => String(Math.round(share * 100)));
  const show = () => { says.textContent = `${Math.round(settings[name] * 100)}%`; };
  slider.valueAsNumber = Math.round(settings[name] * 100);
  show();
  slider.addEventListener('input', () => {
    set({ [name]: slider.valueAsNumber / 100 });
    show();
  });
}
setUpTurnedSliders(element('#sensitivities'), page);
setUpSoundControls(element('#music-kind'), 'music', heistMusic);
setUpSoundControls(element('#music-kind'), 'sounds', sounds);
setUpNarratorControls(element('#music-kind'), narrator);
element('#heist').addEventListener('click', ({ target }) => { if (!(target as Element).closest('button')) narrator.again(); });
setUpTurnedSliders(element('#music-kind'), page);
const invertUp = element<HTMLInputElement>('#invert-up');
invertUp.checked = settings.isUpInverted;
invertUp.addEventListener('change', () => set({ isUpInverted: invertUp.checked }));
// First person or third, as kept on the device.
for (const choice of document.querySelectorAll<HTMLInputElement>('#view-kind input')) {
  choice.checked = choice.value === settings.view;
  choice.addEventListener('change', () => {
    if (!choice.checked) return;
    set({ view: choice.value as ViewKind });
    choice.blur();
  });
}
// The keys walk again once a slider has been let go.
for (const input of document.querySelectorAll<HTMLInputElement>('#sensitivities input')) input.addEventListener('change', () => input.blur());

// iPhones have no full screen for a page, so there the button stays hidden.
fullScreen.hidden = !document.fullscreenEnabled;
// There a page on the home screen has it instead. Only Safari has `standalone`, which is false in the browser itself.
const HINT_READ = 'castle full-screen hint read';
/** A browser that keeps nothing (a private window, say) shows the hint at each visit. */
const hintIsRead = () => { try { return localStorage.getItem(HINT_READ) !== null; } catch { return false; } };
const hint = element('#full-screen-hint');
hint.hidden = document.fullscreenEnabled || (navigator as { standalone?: boolean }).standalone !== false || hintIsRead();
element('#hint-read').addEventListener('click', () => {
  hint.hidden = true;
  try { localStorage.setItem(HINT_READ, ''); } catch { /* It is hidden for this visit. */ }
});
onPress(fullScreen, async () => {
  if (document.fullscreenElement) {
    await document.exitFullscreen();
    return;
  }
  await document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
  // Where the browser allows it, hold the page sideways. TypeScript's own list leaves `lock` out.
  await (screen.orientation as { lock?: (way: string) => Promise<void> } | undefined)?.lock?.('landscape').catch(() => {});
});
document.addEventListener('fullscreenchange', () => {
  fullScreen.textContent = document.fullscreenElement ? 'Leave full screen' : 'Full screen';
});
document.addEventListener('pointerlockchange', () => {
  document.body.classList.toggle('looking', document.pointerLockElement === canvas);
});

// A phone short of memory takes the graphics away from a page, and may or may not give them back.
const GRAPHICS_LOST = 'The browser stopped the graphics. If they do not come back, refresh the page.';
let areGraphicsLost = false;
canvas.addEventListener('webglcontextlost', () => {
  areGraphicsLost = true;
  // Under the blueprint it is told once the castle is made.
  if (!isDrawing()) tell(GRAPHICS_LOST);
});
canvas.addEventListener('webglcontextrestored', () => {
  areGraphicsLost = false;
  untell(GRAPHICS_LOST);
});

let before = performance.now();
/** A cut into or out of the plan, or from one escape to the next, told to the window as the heist's own are, for its sound. */
let sceneCutOn: { kind: string; from: string; to: string } | undefined;
const tellCut = (phase: string) => window.dispatchEvent(new CustomEvent('heist-cut', { detail: { ...sceneCutOn, phase } }));
/** At its end, or where a press has gone on to the next before that. */
function endSceneCut() {
  if (sceneCutOn) tellCut('end');
  sceneCutOn = undefined;
}
let pictures = 0;
/** For the playtests (test/browser/heistPlaytest.ts): while held, the castle is drawn but nothing walks and no clock runs. */
let isHeld = false;
/** A menu is a pause (#333): while the cog's panel is open in a heist that is under way, nothing walks and no clock runs. */
const isPaused = () => !panel.hidden && opening.stage === 'over' && underWay.isRunning();
function frame(now: number) {
  // Asked for first, so that one picture that fails is not the last.
  requestAnimationFrame(frame);
  try {
    walkAndDraw(now);
  } catch (error) {
    const words = `The castle cannot be drawn. ${(error as Error).message}`;
    if (words === lastFailure) return;
    lastFailure = words;
    console.error(error);
    tell(words);
  }
}
/** Listens to the castle's machines, if it has any. */
let vaultEars: ReturnType<typeof strongroomEars> | undefined;
let machineEars: ReturnType<typeof createMachineEars> | undefined;
/** A grunt or a gasp of whoever is played, now and then. */
const smallSounds = createSmallSounds();
/** Everything of this picture that can be heard, from where the player is and the way they look. */
function hear({ x, y, z, vx, vy, vz, standing, crouching = false }: Player, seconds: number, doing: Doing, yaw: number, isInMinigame: boolean) {
  if (!underfoot) return;
  const guards = [...guardsPlay.bodies(), ...heistPlay.asleep];
  // The gaoler's snoring is heard about the dungeon, and all but nothing else of him.
  const gaoler = castle && gaolerOf(castle.dressed)?.body;
  const isNear = (one: { x: number; y: number; z: number }) => Math.hypot(one.x - x, one.y - y, one.z - z) < GAOLER_HEARD;
  const isNearGaoler = gaoler !== undefined && isNear(gaoler);
  // And so are the others who are asleep: all of them, if any is near, for each is known by its place among them.
  const sleepers = castle ? asleepIn(castle.dressed).map(({ own }) => own.body) : [];
  const isNearSleeper = sleepers.some(isNear);
  sounds.advance({
    seconds, at: { x, y, z }, listener: { x, y: y + EYE_HEIGHT, z, yaw }, ...underfoot(x, y, z), animal: fox.animal.name,
    steps: motion!.steps, speed: Math.hypot(vx, vz), vy, standing, crouching, doing, taken: heistPlay.taken.length, isInMinigame, hasGuards: guards.length > 0 || isNearGaoler || isNearSleeper, hasMachines: machineEars !== undefined, guardsOf: castle && houseOf(castle.plan.seed), hasClatter: clatter.clatter !== undefined || isInMinigame,
  });
  if (machineEars) sounds.hear(machineEars());
  if (vaultEars) sounds.hear(vaultEars());
  if (guardEars) sounds.hear(guardEars(seconds, guards, { x, y, z }));
  if (gaolerEars && isNearGaoler) sounds.hear(gaolerEars(seconds, [gaoler], { x, y, z }));
  if (sleeperEars && isNearSleeper) sounds.hear(sleeperEars(seconds, sleepers, { x, y, z }));
  if (isInMinigame) {
    const heard = minigames.heard(fox.animal.name);
    sounds.hear([...heard, ...smallSounds({ seconds, animal: fox.animal.name, at: { x, y, z }, vy, standing, heard })]);
  } else sounds.hear(smallSounds({ seconds, animal: fox.animal.name, at: { x, y, z }, vy, standing, heard: [] }));
}
/** Who has had a word of their own as they were first played in this heist, and as they sat down; and how often the table has been sat down at. */
const greeted = new Set<string>();
let tables = 0;
/** What the crew say for themselves (src/narrator/crew.ts) at the table, and as each is first played. */
function sayTheirOwn() {
  if (!heistPlay.isOn) return;
  const { stage } = opening;
  if (stage === 'table' || stage === 'home') {
    const { clock, plan, taken } = heistPlay;
    // Nobody has a word to say of what never happened.
    if (stage === 'home' && heistPlay.end?.kind === 'blown') return;
    const moment = stage === 'table' ? 'table' : clock.state === 'done' && taken.length ? 'home' : 'nothing';
    // Once Fox has said how it went.
    if (greeted.has(stage) || (stage === 'home' && (toldAtHome === undefined || performance.now() - toldAtHome < 1000 || narrator.voice.isSpeaking))) return;
    const who = speakerAt(stage === 'home' && plan ? plan.crew : table.crew, moment, tables);
    if (!who || !narrator.own(who, moment)) return;
    greeted.add(stage);
    tables++;
  } else if (heistPlay.clock.state === 'waiting') greeted.clear();
  else if (stage === 'over' && heistPlay.clock.state === 'running' && !heistPlay.isChanging && !minigames.isPlaying) {
    const who = fox.animal.name as CrewName;
    // Not as they come out of a cell: "In I go" is of a way in.
    if (heistPlay.capture?.who === who) greeted.add(who);
    if (!greeted.has(who) && narrator.own(who, 'first', isDayNow())) greeted.add(who);
  }
}
addEventListener('castle opening', ({ detail }: CustomEventInit<string>) => { if (detail === 'table' || detail === 'home') greeted.clear(); });
/** The minigame that had the player in the picture before: a guard's captive is led off in the same picture that the scene past him ends in. */
let lastGame: typeof minigames.playing;
function walkAndDraw(now: number) {
  // Held, the fox still turns to where it faces and the camera comes round behind it: only the walk and the clocks stop.
  // A phone that was locked, or a page out of sight, comes back with one picture long after the last: only a second of that is played.
  const shown = Math.min(1, Math.max(0, now - before) / 1000);
  const isPause = isPaused();
  const seconds = isHeld || isPause ? 0 : shown;
  // The scenes go by the picture's time, which only a pause stops.
  const told = isPause ? 0 : shown;
  before = now;
  setMachinesPace(isHeld || isPause ? 0 : minigames.isPlaying ? minigames.pace : 1);
  sayTheirOwn();
  if (opening.advance(shown, seconds)) {
    // The heist's plan is made while the crew talk, with more of each picture, for nothing can be played (#267).
    if (walk) heistPlay.advance(0, walk.player, '', 0, true);
    return;
  }
  // The picture has stopped, with a paw on somebody's collar: it stays as it is, and nothing goes on but Fox's voice.
  if (scenes.isStopped) return scenes.advance(told, () => walk!);
  // Under the blueprint nothing is drawn or walked, which leaves the time to the making.
  if (walk && view && !isDrawing()) {
    const { left, up } = controls.takeLook();
    // While the picture cuts to another of the crew, the controls are let go: nobody walks into a wall in the dark.
    const isCutting = heistPlay.isCutting;
    // A swipe goes on from what is seen, where the camera looks aside.
    if (!isCutting && left !== 0 && settings.view === 'third' && !minigames.isPlaying && !scenes.isPlaying) walk.look(follow?.takeAside() ?? 0, 0);
    if (!isCutting) walk.look(left, up);
    const hasWings = fox.animal.name === 'bat';
    nameJump(hasWings ? 'Glide' : 'Jump');
    const asked = { ...controls.wish(), jump: controls.takeJump(), ...(hasWings && controls.isJumpHeld && { wings: true }) };
    const [{ x: fromX, z: fromZ }, wish] = [walk.player, isCutting || isPause ? { ...asked, right: 0, forward: 0, jump: false } : asked];
    // The opening's climb, a minigame or the walk: one of them has the player.
    const isClimbing = opening.climb(walk, seconds, wish);
    // One that begins under the plan, held, waits there for it.
    const isInMinigame = !isClimbing && !scenes.isPlaying && minigames.isPlaying;
    const flier = isInMinigame ? minigames.playing?.who : undefined;
    if (flier && fox.animal.name !== flier) fox.become(animalNamed(flier));
    if (castle) moveCarriers(castle.dressed, walk.player, seconds);
    if (isInMinigame) minigames.advance(walk, seconds, wish, wish.jump, { left, up });
    else if (scenes.isPlaying) scenes.advance(told, () => walk!);
    else if (!isClimbing) {
      // Round a spiral stair the walk turns with the steps, but not against a thumb that turns it.
      windsFrom = left === 0 ? windsFrom - seconds : WINDING.waits;
      const off = offAt();
      if (follow) follow.on = off && Math.abs(off.y - walk.player.y) > WINDING.landing ? (off.y > walk.player.y ? 1 : -1) : undefined;
      const round = castle && windsFrom <= 0 ? steerRound(castle.level, walk.player, wish, seconds, settings.view === 'third' ? follow?.turned ?? 0 : 0, off, going) : undefined;
      going = round?.going;
      if (round) walk.look(round.turn, 0);
      // Where the camera looks aside for want of room, a push goes the way the picture looks.
      if (settings.view === 'third' && Math.hypot(wish.right, wish.forward) > 0.2) walk.look(follow?.takeAside() ?? 0, 0);
      abilities.advance(walk, seconds, round?.wish ?? wish);
    }
    // Pushing at something shut: it gives a little, with dust and a rattle, and it is said what it wants. One rule for all.
    const isTrying = !isInMinigame && !isClimbing && !scenes.isPlaying && Math.hypot(wish.right, wish.forward) > 0.2;
    const goes = { ...walk.player, yaw: walk.player.yaw - Math.atan2(wish.right, wish.forward) };
    pushing = pushTick(pushing, castle && isTrying ? pushedAgainst(shutWaysIn(castle.level), goes) : undefined, isTrying, seconds);
    if (castle && pushing.gives) {
      const { way, at } = pushing.gives;
      const side = Math.sign((walk.player.x - way.at[0]) * way.out[0] + (-walk.player.z - way.at[1]) * way.out[1]) || 1;
      setShutGive({ dressed: castle.dressed, at, toward: { x: way.out[0] * side, z: -way.out[1] * side }, top: way.at[2] + way.high });
      sounds.hear([{ ...GIVES[way.stuff ?? 'wood'], at }]);
    }
    // Said from its first give, and for as long as they go on pushing, and a little after.
    if (pushing.way && hasGiven(pushing)) heistPlay.pushedAt(pushing.way, walk.player);
    // Caught by a guard: back to the start.
    if (!isInMinigame && !isClimbing && castle && guardsPlay.advance(seconds, walk.player)) startWalk();
    const hadTaken = heistPlay.taken.length;
    const isKeyInPaws = heistPlay.keys.some(({ toBelt }) => toBelt !== undefined);
    // Said once they are on the wall: said in the air, where it is not seen, it would have faded by then.
    atRest.look();
    heistPlay.advance(seconds, walk.player, !opening.hasPlayer ? undefined : isClimbing && opening.stage === 'wall' ? overTheWall(heistPlay.plan?.beats[0]?.who) : '', settings.view === 'third' && !isInMinigame ? follow?.looksAside : 0, opening.stage === 'air');
    const tookThing = heistPlay.taken.length > hadTaken;
    const took = tookThing || (!isKeyInPaws && heistPlay.keys.some(({ toBelt }) => toBelt !== undefined));
    if (tookThing) narrator.own(fox.animal.name as CrewName, 'taken');
    castle?.greatDoors.tick(seconds);
    castle?.strongroom?.tick(seconds, walk.player);
    sounds.hear(heistPlay.jingled(isTrying ? goes.yaw : undefined));
    sounds.hear(clatter.advance(seconds, heistPlay, fox.animal.name, hardness.now));
    blownWord.show(heistPlay.scramble);
    // The castle's own great bell, if it has one.
    const clock = heistPlay.tolls && castle && (atHome?.heard.name ?? 'bell rings') === 'bell rings' ? clockAmong(machinesInPlay(castle.dressed)) : undefined;
    if (clock) clock.ring(CLOCK_BELLS.hour);
    else if (heistPlay.tolls && (heistPlay.tolls - 1) % (atHome?.heard.every ?? 1) === 0) theyComeHome(1);
    // Whoever is asleep in the castle is up as the plan is blown.
    if (castle && heistPlay.scramble !== undefined) wakeAll(castle.dressed);
    // Those who are out on the lake come home when the plan is blown, and are home until the next begins.
    const flock = castle && geeseInPlay(castle.dressed);
    if (flock) sounds.hear(flock.advance(seconds, heistPlay.scramble !== undefined || (flock.isComing && heistPlay.clock.state !== 'waiting')));
    if (flock?.isAtGate) castle?.greatDoors.open();
    if (castle && !isInMinigame) sounds.hear(globesInPlay(castle.dressed)?.advance(seconds, walk.player) ?? []);
    const holes = castle && !isInMinigame && !scenes.isPlaying ? holeEyesInPlay(castle.dressed) : undefined;
    if (holes) {
      sounds.hear(holes.advance(seconds, walk.player, fox.animal.name, heistPlay.isOn ? heistPlay.isHoleTheWay : undefined));
      const tried = holes.takeTried();
      if (tried && heistPlay.isOn) heistPlay.triesHole(tried);
    }
    const line = heistPlay.takeLine();
    if (line) scenes.tell(line.words, line.who, secondsToRead(line.words));
    lookForEscapes();
    // Started again, or switched off, in the middle of a change.
    if (scenes.isPlaying && !heistPlay.isChanging) scenes.stop();
    // One scene is done and the next is somebody else's. The one who took the thing is seen to: no sooner is it said to be taken.
    if (heistPlay.isChanging && !scenes.isPlaying && blueprint && seenFrom) {
      const change = heistPlay.changeWith(blueprint.extent);
      if (change) scenes.begin(change, seenFrom, walk.player, motion!.facing);
    }
    heistMusic.follow(heistPlay, fox.animal.name);
    narrator.follow(seconds, isInMinigame || opening.hasPlayer ? undefined : heistPlay.toSay);
    // One line as each minigame begins, but for the opening's climb; and one as it ends, of what came of it (#161: a game
    // that began and ended with no word of how it went), which its page shows the while.
    if (isInMinigame && minigames.playing !== lastGame && heistPlay.isOn && !opening.hasPlayer) narrator.begin(beginning(minigames.playing?.told ?? minigames.playing?.intro));
    if (!isInMinigame && lastGame?.verdict && heistPlay.isOn && !opening.hasPlayer) narrator.begin(lastGame.verdict);
    // Back from one that another of them was needed for, to whoever's scene it is: a cut, as that one was.
    if (!isInMinigame && lastGame?.who && heistPlay.isOn && !opening.hasPlayer && heistPlay.playing && heistPlay.playing !== fox.animal.name) {
      fox.become(animalNamed(heistPlay.playing));
      minigames.cutAway();
    }
    lastGame = isInMinigame ? minigames.playing : undefined;
    walkRecord.add(now / 1000, wish.right !== 0 || wish.forward !== 0, Math.hypot(walk.player.x - fromX, walk.player.z - fromZ));
    const own = walk.view();
    const isThird = settings.view === 'third' || isInMinigame || isClimbing || scenes.isPlaying;
    // Aiming down the sights: where the crosshair is, as the fox's own eye sees it.
    const isAiming = abilities.isOn && abilities.isAiming && !isInMinigame;
    const aimed = isAiming ? (isThird ? aimFromBody() : undefined) ?? own : undefined;
    const acts = isInMinigame ? { doing: minigames.doing, seen: NOTHING_SEEN } : doingOf(abilities.isOn ? abilities.abilities : undefined, walk.player, aimed && { yaw: aimed.yaw, pitch: aimed.pitch }, seenDoing);
    seenDoing = acts.seen;
    // A guard that wonders or gives chase shows in its face.
    const feels = feelingOfGuards(guardsPlay.bodies(), walk.player);
    // In first person the fox faces where the player looks; in third it turns to the way it goes, or what it does.
    const doing = (isClimbing ? opening.doing : scenes.isPlaying ? scenes.doing : undefined) ?? (asked.wings && !isInMinigame && !walk.player.standing && walk.player.vy < 0 ? { ...acts.doing, play: 'glide' } : heistPlay.isCarryingOut === 'Jewelled bell' && !isInMinigame ? { ...acts.doing, isCarrying: true } : acts.doing);
    // Under the small door in the great ones, or to look in at a mousehole.
    const ducks = !isInMinigame && castle !== undefined && (ducksAt(castle.greatDoors, fox.animal.name, walk.player) || (!scenes.isPlaying && holeEyesInPlay(castle.dressed)?.stoopsTo !== undefined));
    motion!.advance({ ...walk.player, x: own.x, z: own.z, ...(ducks && { crouching: true }) }, shown, isInMinigame ? minigames.facing : isThird ? (scenes.isPlaying ? scenes.facing : undefined) : walk.player.yaw, { ...doing, ...(feels && !isInMinigame && { feels }), ...(clatter.feels && !isInMinigame && !scenes.isPlaying && { feels: clatter.feels }), ...(took && !scenes.isPlaying && { took }) });
    if (follow) follow.tall = tallOf(fox.animal.name);
    const behind = isThird ? follow!.follow(own, shown, doing.aim !== undefined, !isInMinigame && !scenes.isPlaying && (clatter.isBefore(walk.player) || heistPlay.isBeforePrize(walk.player))) : { ...own, distance: 0, isFirstPerson: true };
    // A lift that takes them is seen from beside its way, and Mouse at a mousehole from beside that.
    const peeps = castle && holeEyesInPlay(castle.dressed)?.stoopsTo;
    const ownView = opening.view(isThird && !isAiming && !isInMinigame && !isClimbing && !scenes.isPlaying ? rideShot!.view(behind, walk.player, shown, peeps && peepFrom(castle!.level, peeps)) : behind);
    // Into the bat's flight the picture goes from over the castle, where the change has left it, and not from the room before.
    const inCut = !isClimbing && !scenes.isPlaying && heistPlay.cut && !heistPlay.cut.isPlaying ? scenes.over : undefined;
    // Or the picture after the scenes would begin to come back from a minigame that ended before them.
    if (scenes.isPlaying) minigames.cutAway();
    const seen = isClimbing ? ownView : scenes.isPlaying ? scenes.view(ownView) : inCut || minigames.view(ownView, seconds);
    seenFrom = seen;
    bodyEye = { ...own, yaw: motion!.facing, pitch: 0 };
    const feet = own.y + (own.lowered ?? 0) - EYE_HEIGHT;
    hear(walk.player, seconds, doing, seen.yaw, isInMinigame);
    // Close in, the camera thins the animal out, so that it never hides what is ahead (#201), here and in a minigame walked
    // behind the shoulder, as past the guards is; the scenes' shots draw it whole.
    const isOwnOrGame = seen === ownView || (!isClimbing && !scenes.isPlaying && !inCut);
    const body = (isOwnOrGame ? seen.body : undefined) ?? (seen.distance > INSIDE_FOX ? 1 : 0);
    fox.object.visible = !eye && !seen.isFirstPerson && body > 0.02;
    fox.thin(body);
    if (fox.object.visible) {
      const ground = walk.player.standing ? feet : castle?.level.surfaceBelow(own.x, own.z, feet + 0.1, feet - 20);
      fox.place(own.x, feet, own.z, motion!.facing, ground ?? feet - 20);
      const pose = motion!.pose();
      fox.apply(scenes.isPlaying ? motion!.pose(scenes.pose(pose)) : pose);
      scenes.posed();
      // The bell between the paws, or the crown on the head, all the way out (src/heist/carryOut.ts).
      if (heistPlay.isCarryingOut && !isInMinigame && (!scenes.isPlaying || scenes.part === 'closing')) {
        const [paws, far, way] = [fox.pawsAt(), AHEAD[fox.animal.name as CrewName], motion!.facing];
        heistPlay.carries(heistPlay.isCarryingOut === 'Crown' ? { ...crownOnHead(), size: WORN } : { x: paws.x - Math.sin(way) * far, y: paws.y - metres(0.04), z: paws.z - Math.cos(way) * far, turn: way, size: 1 });
      }
      minigames.draw(seconds, fox.pawsAt());
      club.hold(isInMinigame ? minigames.playing?.club : undefined, () => fox.attach('grip'));
    } else if (isInMinigame) minigames.draw(seconds, { x: own.x, y: own.y, z: own.z });
    if (!fox.object.visible && heistPlay.isCarryingOut) heistPlay.carries(undefined);
    // The light is held in the fox's hand, a little ahead of it, whichever way the camera looks.
    // Aiming, the view closes in a little, as down a sight.
    zoom += ((acts.doing.aim ? AIM_ZOOM : 1) - zoom) * (1 - Math.exp(-10 * seconds));
    // While the fox is on the wall, its place inside is empty, and the others are where the flight passes them.
    drawOthers(shown, isClimbing, scenes.isPlaying || inCut || isClimbing || eye ? undefined : seen);
    // The key that somebody has, in their paws or at their belt; and none before the camera of one who is thinned out for it.
    carryKeys(heistPlay.keys, heistPlay.keysHeld, (who): Holder | undefined => {
      const isPlayed = who === fox.animal.name;
      const other = waiting.get(who);
      const own = isPlayed ? (fox.object.visible && body > 0.5 ? { figure: fox, motion: motion! } : undefined) : other?.figure.object.visible && (other.drawn ?? 1) > 0.5 ? other : undefined;
      return own && { paws: () => own.figure.pawsAt(), belt: () => own.figure.beltAt(), yaw: own.motion.facing };
    });
    // A cut to another of the crew: the picture copied in the very picture it is drawn in, then the transition over the next.
    const cut = heistPlay.cut;
    const lit = scenes.isPlaying ? scenes.light(seen, bodyEye) : undefined;
    const shines = isInMinigame ? minigames.playing?.shines : undefined;
    const { atBars } = heistPlay;
    if (shines) keyLight.shine(shines, shines.strength ?? KEY.outside);
    else if (!lit && atBars) keyLight.shine(atBars, KEY.bars);
    else keyLight.shine(lit ?? bodyEye, lit && lit !== bodyEye ? KEY[scenes.part === 'escape' ? 'outside' : 'inside'] * clearOf(lit) : 0);
    const isLeaving = cut !== undefined && !cut.isPlaying;
    const sceneCut = scenes.takeCut();
    if (isLeaving || sceneCut) view.redrawNext();
    // The dark is to be seen into while a heist is played; the scenes between have a light of their own.
    view.hold(heistPlay.isOn && !scenes.isPlaying ? HEIST_LIGHT : USUAL_LIGHT);
    if (castle) clearSleepers(castle.dressed, eye ?? seen);
    clearLeaves(castle?.level, eye ?? seen, !eye && fox.object.visible && !scenes.isPlaying ? own : undefined, shown, ourDoor());
    view.draw(eye ?? seen, seconds, isThird && !eye ? bodyEye : undefined, zoom);
    if (cut && !cut.isPlaying) {
      cutCopied = cutView.capture(canvas);
      endSceneCut();
      heistPlay.beginCut();
      cutView.play(cut.kind, labelOf(cut.to), cut.side);
    } else if (sceneCut) {
      cutCopied = cutView.capture(canvas);
      cutView.play(sceneCut.kind, sceneCut.name, sceneCut.side);
      endSceneCut();
      sceneCutOn = { kind: sceneCut.kind, from: fox.animal.name, to: sceneCut.name };
      tellCut('start');
    } else if (cutView.isPlaying) {
      // By the walk's time, which only a playtest or a check holds still, to look at a transition half way.
      const phase = cutView.advance(seconds);
      if (phase && sceneCutOn) {
        if (phase === 'end') endSceneCut();
        else tellCut(phase);
      } else if (phase) heistPlay.cutPhase(phase);
    }
    canvas.dataset.camera = `${settings.view} ${seen.isFirstPerson ? 'at the eye' : 'behind'} ${[seen.x, seen.y, seen.z, seen.distance].map((value) => value.toFixed(3)).join(' ')}`;
    // Where the player is and what the picture took, for the browser checks.
    const { x, y, z, yaw } = walk.player;
    canvas.dataset.player = [x, y, z, yaw].map((value) => value.toFixed(3)).join(' ');
    canvas.dataset.effort = JSON.stringify(view.effort);
    pictures++;
  }
}
requestAnimationFrame(frame);

let chip = '';
/** The page's own drawing, asked for only once it is there, or this would make another in its place. */
const graphics = () => {
  const gl = view && canvas.getContext('webgl2');
  if (!gl) return 'not started';
  if (gl.isContextLost()) return `${chip} (stopped by the browser)`;
  return chip ||= String(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER));
};
const condition = () => ({
  stage: stage.name, seconds: (performance.now() - stage.since) / 1000, errors: errors.errors,
  stages, tasks: workshop.took.slice(firstTask).map(({ task, seconds }) => ({ name: task, seconds })),
  hasWalk: walk !== undefined, isDrawing: isDrawing(), isMaking: document.body.classList.contains('making'), pictures,
  player: walk?.player, stick: controls.moveStick, wish: controls.wish(),
  graphics: graphics(), code: new URL(import.meta.url).pathname.split('/').at(-1)!, userAgent: navigator.userAgent,
});
if (new URLSearchParams(location.search).has('debug')) showDiagnostic(condition);

// The text is ready before the button is pressed, for an iPhone copies only at once. This part of it takes a moment.
let offline = 'not known yet';
/** The commit it was built from. A build by hand may have none. */
const commit = String(import.meta.env.VITE_COMMIT ?? 'not deployed');
const buildName = commit.slice(0, commit === 'not deployed' ? undefined : 7);
async function askOffline() {
  try {
    const version = await pageVersion();
    element('#version').textContent = `Version ${version ?? 'not kept yet'}, build ${buildName}`;
    offline = await keptVersions(version);
  } catch (error) {
    element('#version').textContent = `Build ${buildName}`;
    offline = `could not be read: ${(error as Error).message}`;
  }
}
void askOffline();
cog.addEventListener('click', () => void askOffline());
function report(): string {
  const now = performance.now();
  const sky = castle && skyOver(castle.plan.seed, asked.sky);
  const isOnHomeScreen = (navigator as { standalone?: boolean }).standalone === true || matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
  return reportText({
    ...condition(), told: errors.told, offline,
    when: new Date().toISOString(), commit,
    address: location.href,
    castle: castle ? `seed ${castle.plan.seed}, ${new URL(link.href).search}` : `none yet; asked for seed ${seedAsked}`,
    sky: sky ? `${sky.season}, ${sky.weather}, ${sky.hour.toFixed(1)} h` : 'none yet',
    pitch: walk?.player.pitch ?? 0, lookTouch: controls.lookPad.touch, settings, lastWalk: walkRecord.read(now / 1000),
    touches: controls.touches.map(({ words, at }) => ({ words, ago: (now - at) / 1000 })),
    screen: `${screen.width} by ${screen.height} at ${devicePixelRatio}, page ${innerWidth} by ${innerHeight}${page.isTurned ? ' drawn sideways' : ''}, ${screen.orientation?.type ?? 'way up not known'}, ${isOnHomeScreen ? 'home-screen app' : 'in the browser'}`,
  });
}
const copyBox = createCopyBox(element('#copy-by-hand'));
const copyButton = element<HTMLButtonElement>('#copy-debug');
copyButton.addEventListener('click', async () => {
  copyButton.blur();
  if (!await copyBox.copy(report())) {
    openPanel(false);
    return;
  }
  const words = copyButton.textContent;
  copyButton.textContent = 'Copied';
  copyButton.disabled = true;
  setTimeout(() => {
    copyButton.textContent = words;
    copyButton.disabled = false;
  }, 2000);
});

const FOUND: Record<Found, string> = {
  ready: 'A new version is ready.',
  'up to date': 'Up to date.',
  offline: 'Offline: can’t check.',
  'not fetched': 'There is a new version, but it could not all be fetched. Try again.',
  'not kept': 'Can’t check here. Refresh the page for the newest version.',
};
const [updateButton, updateSays] = [element<HTMLButtonElement>('#update'), element('#update-says')];
function sayOfUpdate(words: string) {
  updateSays.textContent = words;
  // On a phone the panel is taller than the screen, and the words would be below its edge.
  updateSays.scrollIntoView({ block: 'nearest' });
}
let isReady = false;
updateButton.addEventListener('click', async () => {
  updateButton.blur();
  // Only ever on to a version that is all on the device.
  if (isReady) {
    location.reload();
    return;
  }
  updateButton.disabled = true;
  sayOfUpdate('Checking…');
  try {
    const found = await checkForUpdate(`${import.meta.env.BASE_URL}service-worker.js`, pageVersion, () => sayOfUpdate('Fetching the new version…'));
    sayOfUpdate(FOUND[found]);
    isReady = found === 'ready';
    if (isReady) updateButton.textContent = 'Update now';
  } catch (error) {
    console.error(error);
    sayOfUpdate(`Can’t check. ${(error as Error).message}`);
  }
  updateButton.disabled = false;
  void askOffline();
});

build(seedAsked);

/** For the browser checks: looks from any place in the plan, x and y on the ground and z up. */
Object.assign(window, {
  castleChecks: {
    castle: () => castle,
    /** Who else of the crew is drawn, for a check that nobody is there twice. */
    drawnOthers: () => [...waiting].filter(([, { figure }]) => figure.object.visible).map(([who]) => who),
    lookFrom(x: number, y: number, z: number, yaw: number, pitch: number) { eye = { x, y: z, z: -y, yaw, pitch }; },
    /** Puts the player anywhere, in the drawing's coordinates (y up), and lets the view follow it again. */
    placePlayer(x: number, y: number, z: number, yaw = 0) {
      eye = undefined;
      startWalk(placePlayer(x, y, z, yaw));
    },
    fox: () => motion && { animal: fox.animal.name, facing: motion.facing, isDrawn: fox.object.visible, pose: motion.pose(), crouching: walk?.player.crouching === true },
    /** Turns the player to look along a yaw, so that a check can steer it. */
    face(yaw: number) { walk?.look(yaw - walk.player.yaw, 0); },
    guards: guardsPlay,
    /** Has the gaoler do as a check says, by whatever has a guard's body. */
    playGaoler: (one: Gaoler | undefined) => { if (castle) setGaolerInPlay(castle.dressed, one); },
    /** The geese out on the lake, for a check to call home. */
    geese: () => castle && geeseInPlay(castle.dressed),
    /** Whoever else is asleep there, and their curtains. */
    sleepers: () => (castle ? asleepIn(castle.dressed) : []),
    /** The castle's machines as they go, for a check to stop one. */
    machines: () => (castle ? machinesInPlay(castle.dressed) : []),
    clatter,
    heist: heistPlay,
    opening,
    /** The last cut's copy of the picture: whether it had anything in it, and the copy itself. */
    cut: () => ({ copied: cutCopied, copy: cutView.copy, isPlaying: cutView.isPlaying, progress: cutView.progress }),
    /** Who of the crew is drawn besides the player. */
    drawn: () => [...waiting].filter(([, { figure }]) => figure.object.visible).map(([who]) => who),
    /** Puts the cut playing part of its way, to look at it: with the castle held, it stays there. */
    seekCut(t: number) { cutView.seek(t); },
    minigames,
    scenes,
    get escapes() { return escapes; },
    music: heistMusic,
    narrator,
    /** Holds the walk and the clocks still, or lets them go on, for a playtest's turns. */
    hold(on: boolean) { isHeld = on; },
    /** Where the player is and which way it faces, for a playtest to turn it by. */
    player: () => walk && { x: walk.player.x, y: walk.player.y, z: walk.player.z, yaw: walk.player.yaw },
    sounds,
  },
});

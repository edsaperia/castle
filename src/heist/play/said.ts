// What is said in a heist, in play, and when: in a picture of play, once all else in it is done, the line for the beat
// whoever is played is on, or what is near to be done instead, as it is read on the screen and heard.
// `createHeistPlay` gives it the heist as it is now.
import type { NavGraph } from '../../guards/navigation';
import type { Part } from '../../machines/machine';
import type { Player } from '../../player/movement';
import { kindOf } from '../beats';
import { LEVER_LINE } from '../dinnerWords';
import { onwardFrom } from '../goingOn';
import { DOOR_LINES } from '../links';
import { cue, guideOn, sideFrom, type Guiding } from '../guide';
import { isShutStill } from './shut';
import type { HeistHud } from '../hud';
import { createLeverLooks, leverBefore, LEVER_SAID, leverSays } from '../leverWords';
import { lineAtClock, lineAtLift } from '../liftLink';
import { KEYS, LINK_KINDS, type LinksNow } from './links';
import type { Beat, Plan } from '../plan';
import type { HeistNow } from './now';
import { RUN } from '../scenes/wentWrong';
import { forTheEye, guided, heardAt, READS, meanwhile } from '../spoken';
import { WAITER_WORDS } from '../waiterScene';
import { our, the } from '../crewNames';
import { called, whereIs } from '../places';

/** What telling needs of the rest of the heist's play, besides the heist itself. */
export interface SaidTools {
  roomOf(player: Player): string | undefined;
  hud: HeistHud;
  showCountdown(): void;
  doorFrom(beat: Beat, player: Player): string | undefined;
  isGameToCome(beat: Beat, room: string | undefined): boolean;
  isToGoUp(): boolean;
  leverLeft(): Part | undefined;
  waysFor(beat: number): NavGraph;
  linksNow(): LinksNow;
  /** What is said by a door that is only shut (`play/latched.ts`). */
  latchedSays(player: Player): string | undefined;
  ending(): string | undefined;
  isGliding(): boolean;
}

export function createSaid(heist: HeistNow, { roomOf, hud, showCountdown, doorFrom, isGameToCome, isToGoUp, leverLeft, waysFor, linksNow, latchedSays, ending, isGliding }: SaidTools) {
  const leverLooks = createLeverLooks();
  /** The first line, told before they set out: it stays so while they look round, and as they go. It is of the way, and not of the plan, which is a new one as its minigames are placed. */
  let waiting: { of: Plan['beats'][number]['route']; state: Guiding } | undefined;
  function read({ words: whole, way, at, mood }: Guiding, seconds: number): string {
    // The whole of it, moving or not: it flickered between a short one and a long one as two players turned (#477). But on a
    // stair one line for each floor, for there it would change with every turn of the steps.
    // Its way alone, word for word, for its side is under it.
    const now = mood === 'climb' ? forTheEye(whole) : way ?? whole;
    // Another room, or a wrong turn: at once.
    const of = `${heist.clock.beat} ${at} ${mood}`;
    const ago = (heist.reading?.ago ?? 0) + seconds;
    if (!heist.reading || heist.reading.of !== of || (now !== heist.reading.words && ago >= READS.stays)) heist.reading = { words: now, of, ago: 0 };
    else heist.reading = { ...heist.reading, ago };
    return heist.reading.words;
  }

  /** The key of a scene that is sent for it, where it hangs in another room than the one it is to be brought to. */
  function keyOf(beat: Beat) {
    const own = beat.kind === 'key' ? heist.keys.find(({ key }) => heist.plan!.beats[key.hands[0].beat] === beat) : undefined;
    const place = own && own.key.room !== beat.where.room ? heist.names!.get(own.key.room) : undefined;
    return own && place ? { own, place } : undefined;
  }
  /** Until it is in their paws, it is that room that they are on their way to: a stranger, told of the hall that they had set out from, looked for the key there. */
  function keyFirst(): { readonly goal: string; readonly room: string; /** Which place of the beat's way is by it. */ readonly at: number } | undefined {
    const beat = heist.clock.state === 'running' ? heist.plan!.beats[heist.clock.beat] : undefined;
    const key = beat && keyOf(beat);
    if (!key || key.own.handed > 0) return undefined;
    const { room, at } = key.own.key;
    const far = beat!.route.path.map((node) => (heist.graph!.room[node] === room ? Math.hypot(heist.graph!.x[node] - at.x, heist.graph!.y[node] + at.z) : Infinity));
    return { goal: `To ${whereIs(key.place, key.place.floor)}, for the key`, room, at: far.indexOf(Math.min(...far)) };
  }
  /** What there is to do where a beat ends. */
  function actIn(beat: Beat, player: Player): string {
    const key = keyOf(beat);
    if (key) return key.own.handed === 0 ? `the key first, from ${called(key.place)}` : `the key goes to ${our(key.own.key.hands[1].who)}`;
    return kindOf(beat.kind).act(heist.names!.get(beat.where.room)!, beat.item, beat.friend, doorFrom(beat, player));
  }

  /**
   * What is said in a picture of play, once all else is done: blown, only to run; else the line for the beat, or what is
   * near to be done, and the guide's words on the screen.
   */
  function tell(player: Player, room: string | undefined, seconds: number, before: string | undefined): void {
    // advance() has returned already, if there is no castle or no plan.
    if (!heist.plan || !heist.castle) return;
    // Blown, there is no way that lets anybody out, so none is told: only to run.
    if (heist.leaving?.isBlown && heist.clock.state === 'running') {
      heist.guiding = undefined;
      heist.toSay = { words: RUN, step: 'blown' };
      hud.show(heist.plan, heist.clock, { words: RUN, mood: 'go', isRun: true });
      return showCountdown();
    }
    // Before they set out, the first line, as the player first stands and faces there.
    let setting: Guiding | undefined;
    if (heist.clock.state === 'running' || (heist.clock.state === 'waiting' && heist.playing && before === undefined)) {
      const beat = heist.plan.beats[heist.clock.beat];
      const act = actIn(beat, player);
      const first = keyFirst();
      const floor = Math.floor(player.y / 2 + 0.2) + 1;
      const ways = waysFor(heist.clock.beat);
      // In the air it stays as it was told at the edge.
      const told = isGliding() && heist.guiding ? { state: heist.guiding, cues: [] } : guideOn({ graph: ways, storeys: heist.castle.dressed.storeys, names: heist.names!, marks: heist.marks, cameIn: heist.cameIn, onward: (from, by = ways) => onwardFrom(by, beat, from, isGameToCome(beat, room), first?.at), ...(first && { first: first.room }) }, heist.guiding ?? (waiting?.of === beat.route ? waiting.state : undefined), heist.clock.beat, beat.route, act, { room, floor, x: player.x, y: -player.z, yaw: player.yaw + heist.looksAside, height: player.y }, seconds);
      if (heist.clock.state === 'running') [heist.guiding, waiting] = [told.state, undefined];
      else {
        setting = told.state;
        waiting = { of: beat.route, state: setting };
      }
      if (heist.guiding?.room && heist.guiding.from.door) heist.cameIn = { room: heist.guiding.room, door: heist.guiding.from.door };
      // A beat's place reached ends a walk at once: its own cue is the beat's.
      if (heist.clock.state === 'running') for (const one of told.cues) if (one !== 'arrived') cue(one);
    }
    showCountdown();
    // What is said near a link, in place of the way's line: the first kind of them that has a line (play/links.ts).
    const atLinks = new Map(LINK_KINDS.map((kind) => [kind, kind.near?.(heist, linksNow(), player, room)]));
    const atLink = [...atLinks.values()].find((one) => one !== undefined);
    const first = latchedSays(player) ?? LINK_KINDS.map((kind) => kind.first?.(heist, linksNow(), player, room)).find((one) => one !== undefined);
    const after = (words: string) => (first ? `${first} ${words}` : words);
    // And in the kitchen of a dinner that somebody waits for, the lever is told of until it is pulled.
    const toPull = room !== undefined && room === heist.plan.beats[heist.clock.beat]?.where.room ? leverLeft() : undefined;
    // On which side, as they look.
    const pullSide = toPull && sideFrom({ x: player.x, y: -player.z, facing: player.yaw + heist.looksAside }, { x: toPull.at.x, y: -toPull.at.z });
    const atLift = !heist.leaving && heist.clock.state === 'running' && heist.plan.beats[heist.clock.beat] ? lineAtLift(heist.plan.beats[heist.clock.beat], heist.castle.dressed, room, player) : undefined;
    const atClock = !heist.leaving && heist.clock.state === 'running' && heist.plan.beats[heist.clock.beat] ? lineAtClock(heist.plan.beats[heist.clock.beat], room, player, heist.guiding?.room === room ? heist.guiding?.from : undefined) : undefined;
    // The key's own is kept, for the page.
    heist.keyLineNow = atLinks.get(KEYS);
    // Something shut that was just pushed at: what it wants, said for a little while (castle/shutPush.ts).
    // And no longer once it opens: "Locked. It wants a key." stood there with the door open (#429).
    if (heist.shutSaid?.way && !isShutStill(heist, heist.shutSaid.way)) heist.shutSaid = undefined;
    if (heist.shutSaid) heist.shutSaid = heist.shutSaid.left > seconds ? { ...heist.shutSaid, left: heist.shutSaid.left - seconds } : undefined;
    // And a lever that they stop before, which is none of this scene's: what it is for.
    const lever = heist.clock.state === 'running' && !heist.leaving ? leverLooks.look(leverBefore(heist.castle.dressed, player), seconds) : undefined;
    if (lever) heist.shutSaid = { words: leverSays(heist.plan, heist.clock.beat, lever), left: LEVER_SAID };
    const near = atLink ?? heist.shutSaid?.words ?? (toPull ? LEVER_LINE : isToGoUp() ? WAITER_WORDS.near : undefined) ?? atClock ?? atLift;
    const side = near === LEVER_LINE && pullSide ? `${pullSide[0].toUpperCase()}${pullSide.slice(1)}.` : near === undefined || near === DOOR_LINES.mouses ? heist.guiding?.side : undefined;
    const words = heist.guiding && (near ?? after(read(heist.guiding, seconds)));
    const shown = setting ?? (heist.clock.state === 'running' ? heist.guiding : undefined);
    if (shown) heist.toSay = guided(shown, near === undefined ? after(shown.words) : heardAt(near), player.y);
    hud.show(heist.plan, heist.clock, (setting && { words: setting.way ?? setting.words, mood: setting.mood, side: setting.side }) ?? (heist.guiding && { words: words!, mood: heist.guiding.mood, side, ticked: heist.guiding.ticked?.words, arrived: heist.arrived?.words, pieces: heist.arrived?.pieces, isThere: heist.clock.state === 'running' && heist.here === heist.plan.beats[heist.clock.beat].where.room, goal: keyFirst()?.goal }), before, ending());
  }

  /** While the plan is on the screen between two scenes: nothing, but for the first of the way once the picture opens on whoever goes on. */
  function tellChange(player: Player, seconds: number): void {
    if (!heist.plan || !heist.castle || !heist.changing) return;
    const beat = heist.plan.beats[heist.clock.beat];
    if (heist.changing.isOpening && beat && heist.clock.state === 'running') {
      const floor = Math.floor(player.y / 2 + 0.2) + 1;
      const act = actIn(beat, player);
      heist.guiding = guideOn({ graph: heist.graph!, storeys: heist.castle.dressed.storeys, names: heist.names!, marks: heist.marks, cameIn: heist.cameIn }, heist.guiding, heist.clock.beat, beat.route, act, { room: roomOf(player), floor, x: player.x, y: -player.z, yaw: player.yaw + heist.looksAside, height: player.y }, seconds).state;
      heist.toSay = guided(heist.guiding, heist.guiding.words, player.y);
      hud.show(heist.plan, heist.clock, { words: heist.guiding.words, mood: heist.guiding.mood });
      return showCountdown();
    }
    hud.show(heist.plan, heist.clock, undefined, heist.changing.end?.isOver ? undefined : '', heist.changing.end?.isOver ? ending() : undefined);
    showCountdown();
  }

  /** While a cut waits or plays: whom it goes to. */
  function tellCut(before: string | undefined): void {
    if (!heist.plan || !heist.cut) return;
    const isBack = heist.cut.to === heist.taken?.caught && heist.playing !== undefined;
    if (!heist.cut.isTry && !isBack && heist.clock.state !== 'done') heist.toSay = meanwhile(heist.cut.to);
    hud.show(heist.plan, heist.clock, heist.clock.state === 'running' && !heist.cut.isTry ? { words: isBack ? (heist.cut.to === 'fox' ? 'Back to me…' : `Back to ${the(heist.cut.to)}…`) : `Meanwhile, ${the(heist.cut.to)}…`, mood: 'go', arrived: heist.arrived?.words } : heist.guiding && { words: heist.guiding.words, mood: heist.guiding.mood }, heist.clock.state === 'waiting' && !heist.cut.isTry ? `Meanwhile, ${the(heist.cut.to)}…` : before, ending());
  }

  return { tell, tellChange, tellCut };
}

export type Said = ReturnType<typeof createSaid>;

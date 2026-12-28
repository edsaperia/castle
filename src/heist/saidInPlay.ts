// What is said in a heist, in play, and when: in a picture of play, once all else in it is done, the line for the beat
// whoever is played is on, or what is near to be done instead, as it is read on the screen and heard (#386: moved out
// of play.ts as it was). `createHeistPlay` gives it the heist as it is now.
import type { NavGraph } from '../guards/navigation';
import { machinesInPlay } from '../machines/live';
import type { Player } from '../player/movement';
import { kindOf } from './beats';
import { cooksNow, isDinnerUp } from './dinner';
import { LEVER_LINE } from './dinnerWords';
import { onwardFrom } from './goingOn';
import { cue, guideOn, type Guiding } from './guide';
import type { HeistHud } from './hud';
import { lineAtClock, lineAtLift } from './liftLink';
import { DOOR_LINES, doorLine, WINDOW_LINES } from './links';
import { beenHere, keyLine, type LinksNow } from './linksInPlay';
import type { Beat } from './plan';
import type { HeistNow } from './play';
import { RUN } from './scenes/wentWrong';
import { forTheEye, guided, READS } from './spoken';
import { WAITER_WORDS } from './waiterScene';

/** What telling needs of the rest of the heist's play, besides the heist itself. */
export interface SaidTools {
  hud: HeistHud;
  showCountdown(): void;
  doorFrom(beat: Beat, player: Player): string | undefined;
  isGameToCome(beat: Beat, room: string | undefined): boolean;
  isToGoUp(): boolean;
  waysFor(beat: number): NavGraph;
  linksNow(): LinksNow;
  ending(): string | undefined;
}

export function createSaid(heist: HeistNow, { hud, showCountdown, doorFrom, isGameToCome, isToGoUp, waysFor, linksNow, ending }: SaidTools) {
  function read({ words, still, at, mood }: Guiding, seconds: number): string {
    const whole = still >= READS.after;
    const now = whole ? words : forTheEye(words);
    // Another room, a wrong turn or a stop to read: at once.
    const of = `${heist.clock.beat} ${at} ${mood} ${whole}`;
    const ago = (heist.reading?.ago ?? 0) + seconds;
    if (!heist.reading || heist.reading.of !== of || (now !== heist.reading.words && ago >= READS.stays)) heist.reading = { words: now, of, ago: 0 };
    else heist.reading = { ...heist.reading, ago };
    return heist.reading.words;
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
    // Before they set out, the first line, as the player stands and faces there: told anew each picture, for nothing is done yet.
    let setting: Guiding | undefined;
    if (heist.clock.state === 'running' || (heist.clock.state === 'waiting' && heist.playing && before === undefined)) {
      const beat = heist.plan.beats[heist.clock.beat];
      const act = kindOf(beat.kind).act(heist.names!.get(beat.where.room)!, beat.item, beat.friend, doorFrom(beat, player));
      const floor = Math.floor(player.y / 2 + 0.2) + 1;
      const ways = waysFor(heist.clock.beat);
      const told = guideOn({ graph: ways, storeys: heist.castle.dressed.storeys, names: heist.names!, marks: heist.marks, onward: (from) => onwardFrom(ways, beat, from, isGameToCome(beat, room)) }, heist.clock.state === 'running' ? heist.guiding : undefined, heist.clock.beat, beat.route, act, { room, floor, x: player.x, y: -player.z, yaw: player.yaw, height: player.y }, seconds);
      if (heist.clock.state === 'running') heist.guiding = told.state;
      else setting = told.state;
      // A beat's place reached ends a walk at once: its own cue is the beat's.
      if (heist.clock.state === 'running') for (const one of told.cues) if (one !== 'arrived') cue(one);
    }
    showCountdown();
    // In the room of a door to unbar, the line is that and no more: the door is there to be seen.
    // So for whoever opens one, sent for it or passing it anyway, while they are in the room it is barred from.
    const lineAtDoor = heist.clock.state !== 'running' || heist.leaving?.isBlown ? undefined : heist.doors.flatMap(({ door, share }) => {
      if (door.by !== heist.clock.beat || share > 0 || (door.lock !== undefined && door.lock !== 'bar')) return [];
      return door.isMouses && heist.playing === 'mouse' && room === door.other ? [DOOR_LINES.mouses] : room === door.room ? [doorLine(heist.names?.get(door.other))] : [];
    })[0] ?? (heist.clock.state === 'running' && !heist.leaving?.isBlown && heist.windows.some(({ window, share }) => window.by === heist.clock.beat && share === 0 && room === window.room) ? WINDOW_LINES.near : undefined);
    // Whoever comes after her sees whose work the way is, and still which way to go.
    const broken = heist.clock.state === 'running' && !heist.leaving?.isBlown ? beenHere(linksNow(), player, room) : undefined;
    // And in the kitchen of a dinner that somebody waits for, the lever is told of until it is pulled.
    const cooks = cooksNow(heist.plan, heist.clock);
    const isToPull = !heist.leaving && cooks !== undefined && room === cooks.where.room && !isDinnerUp(machinesInPlay(heist.castle.dressed));
    const atLift = !heist.leaving && heist.clock.state === 'running' && heist.plan.beats[heist.clock.beat] ? lineAtLift(heist.plan.beats[heist.clock.beat], heist.castle.dressed, room, player) : undefined;
    const atClock = !heist.leaving && heist.clock.state === 'running' && heist.plan.beats[heist.clock.beat] ? lineAtClock(heist.plan.beats[heist.clock.beat], room, player) : undefined;
    // And near a link's key, what is done with it.
    const keyWords = heist.clock.state === 'running' && !heist.leaving ? keyLine(linksNow(), player, room) : undefined;
    heist.keyLineNow = keyWords;
    const near = keyWords ?? lineAtDoor ?? (isToPull ? LEVER_LINE : isToGoUp() ? WAITER_WORDS.near : undefined) ?? atClock ?? atLift;
    const after = (words: string) => (broken && near === undefined ? `${broken} ${words}` : words);
    const words = heist.guiding && (near ?? after(read(heist.guiding, seconds)));
    const shown = setting ?? (heist.clock.state === 'running' ? heist.guiding : undefined);
    if (shown) heist.toSay = guided(shown, near ?? after(shown.words), player.y);
    hud.show(heist.plan, heist.clock, (setting && { words: setting.words, mood: setting.mood }) ?? (heist.guiding && { words: words!, mood: heist.guiding.mood, ticked: heist.guiding.ticked?.words, arrived: heist.arrived?.words, floors: heist.clock.state === 'running' ? heist.plan.beats[heist.clock.beat].where.floor - (Math.floor(player.y / 2 + 0.2) + 1) : 0 }), before, ending());
  }

  return { tell };
}

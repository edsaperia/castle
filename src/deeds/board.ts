// The buttons of all that can be done now (docs/DEEDS.md): which of the deeds offered are there to be pressed, where each
// stands on the page, whose press it is, and what the gesture has come to. Plain data with a clock: the page tells it of
// thumbs, keys and pictures (`onPage.ts`), and draws what it gives.
import { NOTHING_DONE, SLACK, type Deed, type Deeds, type OnPage, type Place, type Way } from './deed';
import { inPicture, type Picture } from './inPicture';
import { APART, RADIUS, settle, type Box, type Wanted } from './settle';

/** A press as near as this to the middle of a button is on it: its rim, and the width of a thumb's doubt. */
const ON_IT = RADIUS + 6;
/** Near a button that stands alone, and near the nearest of several, a press counts as one on it. */
const NEAR = { alone: 96, several: 62 } as const;
/** What lands beside a button may be a swipe to look round: it is one once it has gone so far, in pixels; it is a press if it is let go before that, and soon; and for one that is held, if it has stayed so long. In seconds. */
const BESIDE = { swipes: 10, taps: 0.5, holds: 0.15 } as const;
/** A thing that was in the picture is out of it only so far past its edge; and one that stone comes before, after so long. */
const EDGE = 24;
/** But what is just before one's paws is below the picture for whoever looks straight on over it, through their own eyes: down to so many heights of the picture it counts, and its button is at the foot of the page. */
const AT_FEET = 2;
const HIDDEN = 0.25;
/** The line of one that is dragged is so long on the page, at the least and at the most; where it runs straight away from the eye, it goes down. */
const LINE = { least: 70, most: 150, none: 14 } as const;
/** So near its end it is dragged all the way. By a key it takes so long; and let go half way, it goes back in so long. In seconds. */
const DRAG = { all: 0.96, byKey: 0.5, back: 0.25 } as const;
/** Down and up again within so long is a tap. */
const TAP = 0.25;
/** Under a thumb, from the corner of the page: the first, and how far on is the next. */
const CORNER = { x: 52, y: 52, next: RADIUS * 2 + APART + 4 } as const;
/** How soon a button is where it has to make way to: this share of the way is left after a second, as a power. */
const MAKES_WAY = 14;

/** What there is in a picture, for the buttons. */
export interface Frame extends Picture {
  /** Where on the page they may be, and what they are to be clear of. */
  readonly page: Box;
  readonly boxes: readonly Box[];
  /** Whether nothing of the castle is between the eye and a place. */
  isClear(place: Place): boolean;
}

/** A button as it is to be drawn: its middle on the page, and what is on it. */
export interface Button extends OnPage {
  readonly deed: Deed;
  readonly isHeld: boolean;
  /** The rim: how full, and whether it is something that runs out. */
  readonly ring?: { readonly share: number; readonly is: 'fills' | 'runs out' };
  /** How far the second ring is still off the rim, from 1 to 0. */
  readonly closes?: number;
  /** Which way an arrow points, in radians to the right of up. */
  readonly turned?: number;
  /** For one that is dragged, where its line ends from its middle; and the key, where it is this one's. */
  readonly line?: OnPage;
  readonly key?: string;
}

export interface Board extends Deeds {
  /** Something goes down on the page: a thumb, by its number. Whether the press is a button's, and nobody else's; or `maybe`, beside one, which may be a swipe yet. `onto` is the button that the page itself found under it. */
  press(by: string, at: OnPage, onto?: string): 'its own' | 'maybe' | undefined;
  move(by: string, at: OnPage): void;
  /** Let go; `isLost` where the page took it away, and it is no tap. */
  letGo(by: string, isLost?: boolean): void;
  /** No thumb is on the page any more, whatever was heard of them. */
  liftAll(): void;
  /** Whoever pressed beside a button was after something else. */
  forget(by: string): void;
  /** A key goes down, or up. Whether it is one of theirs now. */
  key(code: string, isDown: boolean): boolean;
  /** A press with no place, as of a mouse that is caught: on the one nearest the middle of the picture. */
  pressMiddle(by: string): boolean;
  /** A picture later: the buttons of what was offered in it. */
  picture(frame: Frame, seconds: number): readonly Button[];
  /** None of them, and nothing is held. */
  clear(): void;
  /** Whose thumb took a button that it had landed beside, since this was last asked: the look has to let go of it. */
  taken(): string[];
  /** For the checks: all that is offered, and whether it is shown and where. */
  readonly offered: readonly { readonly deed: Deed; readonly isShown: boolean; readonly at: OnPage | undefined }[];
}

interface Thumb { readonly by: string; readonly isKey: boolean; readonly from: OnPage; at: OnPage; /** Not on it, but beside it. */ isMaybe: boolean; for: number }

interface Own {
  deed: Deed;
  /** Offered since the last picture. */
  isOffered: boolean;
  isShown: boolean;
  hiddenFor: number;
  /** Where it was last wanted on the page, where it stands, and how far aside of the one that is. */
  at: OnPage;
  aside: OnPage;
  /** Where it is drawn: there, or so far along its line. */
  drawn: OnPage;
  line: OnPage | undefined;
  /** Its place under a thumb, counted from the corner. */
  place: number | undefined;
  thumb: Thumb | undefined;
  share: number;
  /** It has come to its end with this press: what is done more is of the next. */
  isSpent: boolean;
  /** What there is to tell of it at the next offer. */
  said: { isPressed: boolean; isLetGo: boolean; isTap: boolean; isDone: boolean; heldFor: number; early?: number };
}

const HERE: OnPage = { x: 0, y: 0 };
const NOTHING_SAID = { isPressed: false, isLetGo: false, isTap: false, isDone: false, heldFor: 0 } as const;
const WAYS: Readonly<Record<Exclude<Way, Place>, OnPage>> = { left: { x: -1, y: 0 }, right: { x: 1, y: 0 }, up: { x: 0, y: -1 }, down: { x: 0, y: 1 } };
const apart = (a: OnPage, b: OnPage) => Math.hypot(a.x - b.x, a.y - b.y);
const isPlace = (at: Deed['at']): at is Place => typeof at === 'object';

export function createBoard(): Board {
  const all = new Map<string, Own>();
  let frame: Frame | undefined;
  let taken: string[] = [];
  const shown = () => [...all.values()].filter(({ isShown }) => isShown);
  const heldBy = (by: string) => [...all.values()].find(({ thumb }) => thumb?.by === by);

  /** What a press on one does at once. */
  function goesDown(own: Own) {
    own.said.isPressed = true;
    own.isSpent = false;
    const { gesture } = own.deed;
    if (gesture.kind === 'press') own.said.isDone = true;
    if (gesture.kind === 'timed') [own.said.early, own.said.isDone] = [gesture.in, true];
    if (gesture.kind === 'rapid') {
      own.share = Math.min(1, own.share + 1 / gesture.presses);
      // A sum of so many shares falls a hair short of one.
      if (own.share > 1 - 1e-6) comesToEnd(own);
    }
  }
  function comesToEnd(own: Own) {
    if (own.isSpent) return;
    [own.isSpent, own.said.isDone, own.share] = [true, true, 1];
  }
  function take(own: Own, by: string, at: OnPage, isMaybe: boolean, isKey = false) {
    own.thumb = { by, isKey, from: at, at, isMaybe, for: 0 };
    if (!isMaybe) goesDown(own);
  }
  function goesUp(own: Own, isLost: boolean) {
    const { thumb } = own;
    if (!thumb) return;
    own.thumb = undefined;
    if (thumb.isMaybe) {
      if (isLost || thumb.for > BESIDE.taps) return;
      goesDown(own);
    }
    own.said.isLetGo = true;
    own.said.heldFor = thumb.for;
    own.said.isTap = !isLost && !thumb.isKey && thumb.for <= TAP && apart(thumb.from, thumb.at) < BESIDE.swipes;
  }

  /** Which one a press at a place is for: one that it is on, or that is near enough. */
  function whose(at: OnPage): { own: Own; isOn: boolean } | undefined {
    const free = shown().filter(({ thumb }) => !thumb).sort((a, b) => apart(a.drawn, at) - apart(b.drawn, at));
    const [nearest] = free;
    if (nearest && apart(nearest.drawn, at) <= ON_IT) return { own: nearest, isOn: true };
    const half = (frame?.wide ?? 0) / 2;
    const anywhere = free.find(({ deed }) => deed.isAnywhere && (deed.at === 'right thumb' ? at.x >= half : deed.at === 'left thumb' && at.x < half));
    if (anywhere) return { own: anywhere, isOn: true };
    if (!nearest || apart(nearest.drawn, at) > (free.length === 1 ? NEAR.alone : NEAR.several)) return undefined;
    const { kind } = nearest.deed.gesture;
    // What has a line, or is steered, is taken hold of where it is.
    if (kind === 'drag' || kind === 'steer') return undefined;
    // Pressed in a hurry, nobody is looking round.
    return { own: nearest, isOn: kind === 'rapid' || kind === 'timed' };
  }

  /** Where a place is wanted on the page, if it is in the picture: for one that is there already, a little past its edge too. */
  function seenAt(own: Own, now: Frame, seconds: number): OnPage | undefined {
    const { deed: { at, isBeside }, isShown } = own;
    if (!isPlace(at)) return undefined;
    const on = inPicture(now, at);
    const past = isShown ? EDGE : 0;
    if (!on || on.x < -past || on.y < -past || on.x > now.wide + past || on.y > now.high * AT_FEET) return undefined;
    own.hiddenFor = now.isClear(at) ? 0 : own.hiddenFor + seconds;
    if (own.hiddenFor > (isShown ? HIDDEN : 0)) return undefined;
    return isBeside ? { x: on.x + RADIUS + 14, y: on.y - RADIUS / 2 } : on;
  }

  /** A way in the picture from a deed's own place: of length 1, or as long as it is on the page for one to a place. */
  function wayFrom(now: Frame, { at }: Deed, to: Way): OnPage {
    if (typeof to === 'string') return WAYS[to];
    const [from, end] = [isPlace(at) ? inPicture(now, at) : undefined, inPicture(now, to)];
    return from && end ? { x: end.x - from.x, y: end.y - from.y } : HERE;
  }
  function lineOf(now: Frame, deed: Deed): OnPage | undefined {
    if (deed.gesture.kind !== 'drag') return undefined;
    const way = wayFrom(now, deed, deed.gesture.to);
    const isGiven = typeof deed.gesture.to === 'string';
    const long = Math.hypot(way.x, way.y);
    const [x, y] = long < (isGiven ? 0 : LINE.none) ? [0, 1] : [way.x / long, way.y / long];
    const by = isGiven ? (LINE.least + LINE.most) / 2 : Math.min(LINE.most, Math.max(LINE.least, long));
    return { x: x * by, y: y * by };
  }

  /** Under a thumb, in its corner: where nobody else is. */
  function cornerOf(own: Own, now: Frame): OnPage {
    const { at } = own.deed;
    if (own.place === undefined) {
      const gone = new Set([...all.values()].filter((one) => one !== own && one.deed.at === at).map(({ place }) => place));
      own.place = 0;
      while (gone.has(own.place)) own.place++;
    }
    const aside = CORNER.x + own.place * CORNER.next;
    return { x: at === 'right thumb' ? now.page.right - aside : now.page.left + aside, y: now.page.bottom - CORNER.y };
  }

  /** What has been done of it in so many seconds more. */
  function goOn(own: Own, seconds: number) {
    const { deed: { gesture }, thumb, line } = own;
    if (thumb) thumb.for += seconds;
    if (thumb?.isMaybe) {
      if (gesture.kind !== 'hold' || thumb.for < BESIDE.holds) return;
      thumb.isMaybe = false;
      taken.push(thumb.by);
      goesDown(own);
    }
    if (gesture.kind === 'hold' && gesture.seconds !== undefined) {
      if (thumb && !own.isSpent) {
        own.share = Math.min(1, own.share + seconds / gesture.seconds);
        if (own.share > 1 - 1e-6) comesToEnd(own);
      } else if (!thumb) own.share = own.isSpent ? 0 : Math.max(0, own.share - (gesture.sinks ? seconds / gesture.sinks : 0));
    }
    if (gesture.kind === 'rapid') own.share = own.isSpent && !thumb ? 0 : own.isSpent ? 1 : Math.max(0, own.share - (gesture.sinks ? seconds / gesture.sinks : 0));
    if (gesture.kind === 'drag' && line) {
      const from = gesture.from ?? 0;
      if (!thumb) {
        const back = seconds / DRAG.back;
        own.share = own.isSpent ? from : own.share + Math.max(-back, Math.min(back, from - own.share));
      } else if (!own.isSpent) {
        const long = Math.hypot(line.x, line.y);
        const gone = ((thumb.at.x - thumb.from.x) * line.x + (thumb.at.y - thumb.from.y) * line.y) / long ** 2;
        own.share = thumb.isKey ? Math.min(1, own.share + seconds / DRAG.byKey) : Math.min(1, Math.max(0, from + gone));
        if (own.share >= DRAG.all) comesToEnd(own);
      }
    }
  }

  return {
    offer(deed) {
      const own = all.get(deed.id);
      if (!own) {
        const from = deed.gesture.kind === 'drag' ? deed.gesture.from ?? 0 : 0;
        all.set(deed.id, { deed, isOffered: true, isShown: false, hiddenFor: 0, at: HERE, aside: HERE, drawn: HERE, line: undefined, place: undefined, thumb: undefined, share: from, isSpent: false, said: { ...NOTHING_SAID } });
        return { ...NOTHING_DONE, share: from };
      }
      [own.deed, own.isOffered] = [deed, true];
      const { thumb, said, share, isShown } = own;
      own.said = { ...NOTHING_SAID };
      const isHeld = thumb !== undefined && !thumb.isMaybe;
      const half = (frame?.high ?? 0) / 2;
      return {
        isShown, isHeld, share, ...said, heldFor: isHeld ? thumb.for : said.heldFor,
        ...(isHeld && !thumb.isKey && half > 0 && { thumb: { x: (thumb.at.x - frame!.wide / 2) / half, y: (half - thumb.at.y) / half, right: (thumb.at.x - thumb.from.x) / half, up: (thumb.from.y - thumb.at.y) / half } }),
      };
    },
    press(by, at, onto) {
      const found = onto !== undefined ? all.get(onto) : undefined;
      const is = found?.isShown && !found.thumb ? { own: found, isOn: true } : whose(at);
      if (!is) return undefined;
      take(is.own, by, at, !is.isOn);
      return is.isOn ? 'its own' : 'maybe';
    },
    move(by, at) {
      const own = heldBy(by);
      if (!own?.thumb) return;
      own.thumb.at = at;
      if (own.thumb.isMaybe && apart(at, own.thumb.from) > BESIDE.swipes) own.thumb = undefined;
    },
    letGo(by, isLost = false) {
      const own = heldBy(by);
      if (own) goesUp(own, isLost);
    },
    liftAll() { for (const own of all.values()) if (own.thumb && !own.thumb.isKey) goesUp(own, true); },
    forget(by) {
      const own = heldBy(by);
      if (own?.thumb?.isMaybe) own.thumb = undefined;
    },
    key(code, isDown) {
      if (!isDown) {
        const own = heldBy(code);
        if (own) goesUp(own, false);
        return own !== undefined;
      }
      const own = shown().filter(({ deed, thumb }) => deed.key === code && !thumb).sort((a, b) => (a.deed.far ?? 0) - (b.deed.far ?? 0))[0];
      if (!own) return false;
      take(own, code, own.at, false, true);
      return true;
    },
    pressMiddle(by) {
      const middle = { x: (frame?.wide ?? 0) / 2, y: (frame?.high ?? 0) / 2 };
      const own = shown().filter(({ thumb }) => !thumb).sort((a, b) => apart(a.drawn, middle) - apart(b.drawn, middle))[0];
      if (!own) return false;
      // With no pointer to drag it by, it goes as by its key.
      take(own, by, own.at, false, true);
      return true;
    },
    picture(now, seconds) {
      frame = now;
      const wanted: { own: Own; at: OnPage }[] = [];
      for (const [id, own] of all) {
        if (!own.isOffered) {
          all.delete(id);
          continue;
        }
        own.isOffered = false;
        // Whoever holds it has it wherever it is now: it stays under their thumb.
        const isHeld = own.thumb !== undefined && !own.thumb.isMaybe;
        const isNear = (own.deed.far ?? 0) <= (own.isShown ? SLACK : 1);
        const at = isHeld ? own.at : !isNear ? undefined : isPlace(own.deed.at) ? seenAt(own, now, seconds) : cornerOf(own, now);
        if (!at) {
          [own.isShown, own.thumb, own.place] = [false, undefined, undefined];
          if (!own.isSpent) own.share = own.deed.gesture.kind === 'drag' ? own.deed.gesture.from ?? 0 : 0;
          continue;
        }
        if (!isHeld) own.line = lineOf(now, own.deed);
        wanted.push({ own, at });
      }
      const places = settle(wanted.map(({ own, at }): Wanted => ({ ...at, ...(own.line && { runs: own.line }), ...((own.thumb && !own.thumb.isMaybe) || !isPlace(own.deed.at) ? { isFixed: true } : {}) })), now.page, now.boxes);
      return wanted.map(({ own, at }, i): Button => {
        const isHeld = own.thumb !== undefined && !own.thumb.isMaybe;
        // It goes with its thing at once, and makes way for the others little by little.
        const aside = { x: places[i].x - at.x, y: places[i].y - at.y };
        const k = own.isShown ? 1 - Math.exp(-MAKES_WAY * seconds) : 1;
        if (!isHeld) {
          own.aside = { x: own.aside.x + (aside.x - own.aside.x) * k, y: own.aside.y + (aside.y - own.aside.y) * k };
          own.at = { x: at.x + own.aside.x, y: at.y + own.aside.y };
        }
        own.isShown = true;
        goOn(own, seconds);
        const { deed, line, share } = own;
        const { gesture, shape } = deed;
        const pointed = shape?.kind === 'arrow' ? wayFrom(now, deed, shape.way) : undefined;
        const gone = gesture.kind === 'drag' && line ? share : 0;
        const steered = gesture.kind === 'steer' && own.thumb ? own.thumb.at : undefined;
        const isMeasured = (gesture.kind === 'hold' && gesture.seconds !== undefined) || gesture.kind === 'rapid';
        const ring = deed.ring ?? (isMeasured ? { share, is: 'fills' as const } : undefined);
        const isFirst = deed.key !== undefined && !wanted.some(({ own: other }) => other !== own && other.deed.key === deed.key && ((other.deed.far ?? 0) < (deed.far ?? 0) || ((other.deed.far ?? 0) === (deed.far ?? 0) && other.deed.id < deed.id)));
        own.drawn = steered ?? { x: own.at.x + (line?.x ?? 0) * gone, y: own.at.y + (line?.y ?? 0) * gone };
        return {
          ...own.drawn, deed, isHeld: own.thumb !== undefined && !own.thumb.isMaybe,
          ...(ring && { ring }),
          ...(gesture.kind === 'timed' && { closes: Math.min(1, Math.max(0, gesture.in)) }),
          ...(pointed && { turned: Math.atan2(pointed.x, -pointed.y) }),
          ...(line && { line: { x: line.x * (1 - gone), y: line.y * (1 - gone) } }),
          ...(isFirst && { key: deed.key }),
        };
      });
    },
    clear() {
      all.clear();
      taken = [];
    },
    taken() {
      const was = taken;
      taken = [];
      return was;
    },
    get offered() { return [...all.values()].map(({ deed, isShown, drawn }) => ({ deed, isShown, at: isShown ? drawn : undefined })); },
  };
}

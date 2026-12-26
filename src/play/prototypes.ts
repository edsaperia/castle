// The prototypes in the castle's page (docs/PROTOTYPES.md). Off, they leave the walk as it is and draw nothing.
import type { OpenCastle } from '../castle/createCastle';
import { STAND_STILL, type Wish } from '../player/movement';
import { deviceStore } from '../player/settings';
import type { Walk } from '../player/walk';
import { createAbilities, type Abilities } from './abilities';
import { hits } from './hits';
import { readPlayMode, savePlayMode } from './mode';
import { createPlayControls, type Action } from './playControls';
import { createPlayView, type PlayView } from './playView';
import { playStage, type PlayStage } from './stage';
import { layThings } from './startingThings';
import './play.css';

export interface Prototypes {
  readonly isOn: boolean;
  /** A new castle to try them in. */
  enter(castle: OpenCastle): void;
  /** Lets time pass in the walk, with the abilities moving the player while they are on. */
  advance(walk: Walk, seconds: number, wish: Wish): void;
  /** For the browser checks and the debug report. */
  readonly abilities: Abilities | undefined;
}

/** `surface` is the view. The cog's panel `panel` gets the switch, before `before`. */
export function setUpPrototypes(surface: HTMLElement, panel: HTMLElement, before: Element | null): Prototypes {
  let isOn = readPlayMode(location.search, deviceStore);
  let castle: OpenCastle | undefined;
  let abilities: Abilities | undefined;
  let walk: Walk | undefined;
  let view: { stage: PlayStage; drawing: PlayView } | undefined;

  /** The abilities for the castle shown, made when first wanted. */
  function ensure(): Abilities | undefined {
    if (!abilities && castle) {
      abilities = createAbilities(castle.level, hits);
      layThings(abilities.things, castle, castle.level);
    }
    return abilities;
  }

  const controls = createPlayControls(surface, panel, before, {
    act(action: Action) {
      const own = ensure();
      if (!own || !walk) return;
      const eye = walk.view();
      if (action === 'fire') own.fire(eye);
      if (action === 'grapple') own.grapple(eye, walk.player);
      if (action === 'use') own.use(eye);
    },
    grab: (isHeld) => ensure()?.grab(isHeld),
    turn(on) {
      isOn = on;
      savePlayMode(deviceStore, on);
      controls.setOn(on);
      if (!on) abilities?.letGo();
    },
  });
  controls.setOn(isOn);
  // For the browser checks: turns the head to a yaw and pitch, and puts the feet somewhere.
  Object.assign(window, {
    playChecks: {
      abilities: () => abilities,
      look(yaw: number, pitch: number) { walk?.look(yaw - walk.player.yaw, pitch - walk.player.pitch); },
      put(x: number, y: number, z: number) { walk?.advance(1 / 60, STAND_STILL, (player) => ({ ...player, x, y, z, vx: 0, vy: 0, vz: 0, standing: false })); },
    },
  });

  playStage.paintWith((stage, seconds) => {
    stage.group.visible = isOn;
    if (!isOn || !walk || !abilities) return;
    if (view?.stage !== stage) {
      view?.drawing.dispose();
      view = { stage, drawing: createPlayView(stage) };
    }
    view.drawing.draw(abilities, walk.view(), seconds);
  });

  return {
    get isOn() { return isOn; },
    get abilities() { return abilities; },
    enter(next) {
      castle = next;
      abilities = undefined;
      if (isOn) ensure();
    },
    advance(now, seconds, wish) {
      if (now !== walk) {
        // A new walk: in a new castle, or starting again.
        abilities?.letGo();
        walk = now;
      }
      if (!isOn) {
        now.advance(seconds, wish);
        return;
      }
      const own = ensure();
      now.advance(seconds, wish, own?.ownTick(wish));
      own?.pass(seconds, now.player);
      controls.show(own);
      surface.dataset.play = JSON.stringify(own && {
        quiver: own.quiver, bolts: own.quarrels.bolts.map(({ state }) => state), rope: own.rope?.phase ?? null,
        grip: own.grip?.on ?? null, held: own.things.held?.kind ?? null, things: own.things.all.length, sign: own.sign?.words ?? null,
      });
    },
  };
}

// Every number of Bat's kit, in one place for tuning: how he runs, leaps, climbs, swings and glides. Lengths are in grid
// units (`metres` makes them), times in seconds, angles in radians. Ed has ruled none of them.
import { metres as m } from '../../scale';

export const KIT = {
  /** On his feet. */
  run: { speed: m(5.6), starts: m(18), turns: 9 },
  /** Up from the ground, or from a wall: so fast upwards. He falls more slowly than a stone, and has some say in the air. */
  leap: { up: m(5.3), falls: m(11.5), steers: m(7), fastest: m(16) },
  /** Something he runs at that is no higher than this he goes over, in so long, if it is no thicker than that; else up on to it. */
  vault: { high: m(1.2), thick: m(0.75), takes: 0.36 },
  /** Along a wall: taken from so near, and going along it so fast at least. Up a little and then down. */
  wall: { near: m(0.45), least: m(2.4), speed: m(5.8), up: m(2.6), falls: m(4.6), takes: 1.35, off: m(3.6), leaps: m(4.8) },
  /** Up a wall he faces, while the button is held. */
  climb: { up: m(2.7), aside: m(1.6), down: m(3.4), over: m(1), off: m(3.4) },
  /** The hook on its rope. */
  hook: { least: m(2.5), most: m(18), under: m(0.8), top: m(1.6), falls: m(9.8), push: m(4.5), bends: 0.04, slack: 0.92, clear: m(1.1), flies: 0.22, off: 1.1, lift: m(1.2), climbs: m(2.4), over: m(0.5), looks: 0.12 },
  /** Down the rope from an edge: so fast while the button is held, and so far out from the stone. One that hangs there is taken from so near. */
  down: { speed: m(4.6), out: m(0.42), drop: m(2.6), reach: m(2.4), near: m(1.1) },
  /** A rope across a drop: where he looks for a place for it, how fast he turns as he aims, how long the hook flies, and how long he takes to draw it in where it came too short. Pulled so tight it holds, and the hook slips if it is pulled past that. */
  across: { looks: [0, 0.2, -0.2, 0.4, -0.4, 0.6, -0.6], moved: m(0.5), apart: m(2), finds: 0.1, turns: 0.9, flies: 0.5, draws: 1.1, pulls: 0.55, eases: 0.3, tight: 0.82, slips: 1.6 },
  /** Where he is sent to throw to one place he turns so much more slowly within so far of it, in radians, and never further from it than that. */
  sent: { slows: 0.3, within: 0.22, most: 0.7 },
  /** Whirled on its rope while the button is held, the hook has reach for so much of the way, from the least to the most and back in so long, and catches from `catches` on. */
  whirl: { least: 0.35, most: 1.1, takes: 1.8, catches: 0.95, /** Let go of so soon after, it catches still; and no press counts so soon after he is there. */ late: 0.25, settles: 0.4 },
  /** On his wings. */
  glide: { speed: m(8.2), slowest: m(5.5), fastest: m(14), sinks: 0.19, dives: 0.85, flares: 0.42, turns: 1.75, leans: 0.75, answers: 3.5, drag: 0.55 },
  /** Falling faster than this with the ground so near, his wings catch him: no height hurts him. */
  caught: { faster: m(8), near: m(3.5), to: m(4.2) },
  /** From the feet to the chest, where the rope is held from. */
  chest: m(1.15),
} as const;

/** The eye: behind him and over his chest, how it follows, how far aside and above it goes for a rope across to be seen past him, and how it turns to the way he goes when nobody turns it. */
export const EYE = { back: m(4.6), over: m(1.15), follows: 9, turns: 1.5, waits: 0.9, off: m(0.25), aside: m(1.5), above: m(0.3), pitch: -0.16, lowest: -1.1, highest: 0.7 } as const;

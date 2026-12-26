import * as THREE from 'three';
import {
  GREAT, GREAT_PITCH, greatWindowSpring, HEAD, LANCET, PANEL_TALL, type GreatWindowFit, type LancetRowFit, type RoseWindowFit,
} from '../fitting';

/** A hole in a window's stone, filled with glass. */
export interface Opening {
  /** Its edge, anticlockwise from the front, drawn in by `inset` (or out, if that is negative), always with as many points. */
  outline(inset: number): THREE.Vector2[];
  /**
   * How the glazing lies in it. A light is glazed with whole panels `width` wide, one above another from `foot`. Any
   * other opening shows the heart of one panel, its middle at `heart` and its edge `radius` from there, turned by `turn`.
   */
  glazing: { foot: THREE.Vector2; width: number } | { heart: THREE.Vector2; radius: number; turn: number };
}

/** A window's shape: everything about it but its glass. It stands on height 0, its middle at 0. */
export interface WindowPlan {
  name: string;
  /** The whole window's edge, to cut its hole in the wall by. Drawn in by `inset`. */
  outline(inset: number): THREE.Vector2[];
  /** How wide the stone round the openings is. */
  surround: number;
  openings: Opening[];
}

const v = (x: number, y: number) => new THREE.Vector2(x, y);
/** Points round part of a circle, from one angle to another. */
const arc = (x: number, y: number, radius: number, from: number, to: number, steps: number): THREE.Vector2[] =>
  Array.from({ length: steps + 1 }, (_, k) => {
    const angle = from + ((to - from) * k) / steps;
    return v(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
  });

/** A pointed opening whose sides rise straight to `spring` and then curve, each about the foot of the other. Its inset is even all round. */
function pointedOutline(x: number, foot: number, spring: number, width: number, inset: number, steps: number): THREE.Vector2[] {
  const radius = width - inset;
  const apex = Math.acos(width / 2 / radius);
  return [
    v(x - width / 2 + inset, foot + inset), v(x + width / 2 - inset, foot + inset),
    ...arc(x - width / 2, spring, radius, 0, apex, steps),
    ...arc(x + width / 2, spring, radius, Math.PI - apex, Math.PI, steps).slice(1),
  ];
}

const light = (x: number, foot: number, width: number, panels: number, steps: number): Opening => {
  const spring = foot + (panels * PANEL_TALL - HEAD) * width;
  return { outline: (inset) => pointedOutline(x, foot, spring, width, inset, steps), glazing: { foot: v(x, foot), width } };
};

export function lancetRowPlan({ lights, panels, width, height }: LancetRowFit): WindowPlan {
  const { frame, mullion } = LANCET;
  return {
    name: 'Lancet row',
    outline: (inset) => [v(-width / 2 + inset, inset), v(width / 2 - inset, inset), v(width / 2 - inset, height - inset), v(-width / 2 + inset, height - inset)],
    surround: frame / 2,
    openings: Array.from({ length: lights }, (_, k) => light((k - (lights - 1) / 2) * (LANCET.light + mullion), frame, LANCET.light, panels, 6)),
  };
}

/** A round opening with `foils` round lobes, or a plain circle with none. */
export function foiled(x: number, y: number, radius: number, foils: number, turn: number, points = 32): Opening {
  // Lobes of radius q, their middles d from the opening's own.
  const d = radius * ({ 0: 0, 3: 0.48, 4: 0.52, 5: 0.58, 6: 0.63 }[foils] ?? 0.63);
  return {
    outline: (inset) => Array.from({ length: points }, (_, k) => {
      const angle = (k / points) * 2 * Math.PI;
      const step = foils ? (2 * Math.PI) / foils : 1;
      const from = foils ? angle - Math.round(angle / step) * step : 0;
      const q = radius - d - inset;
      const r = d * Math.cos(from) + Math.sqrt(Math.max(0, q * q - (d * Math.sin(from)) ** 2));
      return v(x + Math.cos(angle + turn) * r, y + Math.sin(angle + turn) * r);
    }),
    glazing: { heart: v(x, y), radius, turn: 0 },
  };
}

/** A circle that something else must keep clear of, or the point it must keep clear of. */
interface Taken { x: number; y: number; radius: number }

/**
 * Fills the stone left over with small round openings, the largest first, in pairs that mirror each other.
 * `roomAt` is how far a point is from the nearest edge or opening.
 */
function eyelets(roomAt: (x: number, y: number) => number, width: number, from: number, to: number, smallest: number, largest: number, bar: number): Opening[] {
  const step = smallest * 0.6;
  const places: Taken[] = [];
  for (let y = from; y < to; y += step) for (let x = 0; x < width / 2; x += step) places.push({ x, y, radius: Math.min(largest, roomAt(x, y) - bar) });
  const made: Taken[] = [];
  for (;;) {
    let best: Taken | undefined;
    for (const place of places) {
      // On the middle line there is one, which must be exactly there; beside it there are two, which must clear each other.
      if (place.x > 0) place.radius = Math.min(place.radius, place.x - bar / 2);
      if (place.radius >= smallest && place.radius > (best?.radius ?? 0) + 1e-9) best = place;
    }
    if (!best) break;
    const { x, y, radius } = best;
    for (const side of x > 0 ? [-1, 1] : [1]) made.push({ x: side * x, y, radius });
    for (const place of places) place.radius = Math.min(place.radius, Math.hypot(place.x - x, place.y - y) - radius - bar);
  }
  return made.map(({ x, y, radius }) => foiled(x, y, radius, radius > 0.09 ? 3 : 0, Math.PI / 2, radius > 0.09 ? 18 : 12));
}

export const TRACERIES = ['Quatrefoils', 'Circles', 'Branching bars'] as const;
export type Tracery = (typeof TRACERIES)[number];

/** Rows of round openings in the arch's head, each resting in the dips of the row below, over pointed lights. */
function roundTracery(lights: number, panels: number, foilsAt: (row: number) => number): Opening[] {
  const { bar } = GREAT;
  const inside = lights * GREAT_PITCH;
  const spring = greatWindowSpring(panels);
  const radius = GREAT.light / 2;
  const middles = Array.from({ length: lights }, (_, k) => (k - (lights - 1) / 2) * GREAT_PITCH);
  const openings = middles.map((x) => light(x, GREAT.surround, GREAT.light, panels, lights > 8 ? 5 : 7));
  /** How far inside the great arch a point is. */
  const underArch = (x: number, y: number) => inside - Math.hypot(Math.abs(x) + inside / 2, y - spring);
  const taken: Taken[] = [];
  // The first row rests on the heads of the lights: a circle that clears both arcs beside it by a bar.
  const first = Math.sqrt((GREAT.light + bar + radius) ** 2 - (GREAT.light + bar / 2) ** 2);
  for (let row = 0; ; row++) {
    const y = spring + first + row * GREAT_PITCH * HEAD;
    // Above the middle of a light and above a mullion by turns.
    const shift = (lights + row) % 2 ? GREAT_PITCH / 2 : 0;
    const across = Array.from({ length: lights + 1 }, (_, k) => (k - Math.floor(lights / 2)) * GREAT_PITCH + shift).filter((x) => underArch(x, y) >= radius + bar * 0.75);
    if (!across.length) break;
    const foils = foilsAt(row);
    for (const x of across) {
      taken.push({ x, y, radius });
      openings.push(foiled(x, y, radius, foils, foils === 4 ? 0 : Math.PI / 2, lights > 8 ? 24 : 32));
    }
  }
  const roomAt = (x: number, y: number) => {
    let room = underArch(x, y);
    for (const circle of taken) room = Math.min(room, Math.hypot(x - circle.x, y - circle.y) - circle.radius);
    // Above the springing, a light's head is where both its arcs reach.
    for (const middle of middles) room = Math.min(room, Math.hypot(Math.abs(x - middle) + GREAT.light / 2, y - spring) - GREAT.light);
    return room;
  };
  return [...openings, ...eyelets(roomAt, inside, spring, spring + inside * HEAD, 0.035, 0.2, bar * 0.6)];
}

/** Every bar splits in two at the springing, each half curving as the great arch does, so that they cross in its head, as at Holyrood. */
function branchingTracery(lights: number, panels: number): Opening[] {
  const inside = lights * GREAT_PITCH;
  const spring = greatWindowSpring(panels);
  const half = GREAT.bar / 2;
  const barAt = (k: number) => (k - lights / 2) * GREAT_PITCH;
  /** Where a bar that leans right from `a` crosses one that leans left from `b`, on the sides `da` and `db` away from their middles. */
  const crossing = (a: number, da: number, b: number, db: number) => {
    const [left, right] = [barAt(b) - inside, barAt(a) + inside];
    const [ra, rb] = [inside - da, inside - db];
    const x = (rb * rb - ra * ra + right * right - left * left) / (2 * (right - left));
    return v(x, spring + Math.sqrt(Math.max(0, ra * ra - (x - right) ** 2)));
  };
  const steps = 5;
  /** Along a bar that leans right from `a` (or left), between two points on it. */
  const along = (k: number, leans: 'right' | 'left', from: THREE.Vector2, to: THREE.Vector2) => {
    const x = barAt(k) + (leans === 'right' ? inside : -inside);
    const angle = (p: THREE.Vector2) => Math.atan2(p.y - spring, p.x - x);
    return arc(x, spring, from.distanceTo(v(x, spring)), angle(from), angle(to), steps).slice(0, -1);
  };
  const openings: Opening[] = [];
  for (let i = 0; i < lights; i++) {
    openings.push({
      outline(inset) {
        const edge = half + inset;
        const [left, right] = [barAt(i) + edge, barAt(i + 1) - edge];
        const apex = crossing(i, edge, i + 1, edge);
        return [
          v(left, GREAT.surround + inset), v(right, GREAT.surround + inset),
          ...along(i + 1, 'left', v(right, spring), apex), ...along(i, 'right', apex, v(left, spring)), v(left, spring),
        ];
      },
      glazing: { foot: v((barAt(i) + barAt(i + 1)) / 2, GREAT.surround), width: GREAT.light },
    });
    for (let j = i + 1; j < lights; j++) {
      const corners = (inset: number) => {
        const edge = half + inset;
        // The foot, the right corner, the top and the left corner of a curved lozenge.
        return [crossing(i + 1, -edge, j, -edge), crossing(i + 1, -edge, j + 1, edge), crossing(i, edge, j + 1, edge), crossing(i, edge, j, -edge)];
      };
      const [foot, right, top, left] = corners(0);
      openings.push({
        outline(inset) {
          const [a, b, c, d] = corners(inset);
          return [...along(i + 1, 'right', a, b), ...along(j + 1, 'left', b, c), ...along(i, 'right', c, d), ...along(j, 'left', d, a)];
        },
        glazing: { heart: v((left.x + right.x) / 2, (left.y + right.y) / 2), radius: Math.min(right.x - left.x, top.y - foot.y) / 2, turn: 0 },
      });
    }
  }
  return openings;
}

export function greatWindowPlan({ lights, panels }: GreatWindowFit, tracery: Tracery): WindowPlan {
  const inside = lights * GREAT_PITCH;
  const { surround } = GREAT;
  const openings = tracery === 'Branching bars' ? branchingTracery(lights, panels)
    // Circles take five lobes and six by turns.
    : roundTracery(lights, panels, tracery === 'Quatrefoils' ? () => 4 : (row) => (row % 2 ? 5 : 6));
  return {
    name: 'Great window',
    // Measured from the inside of the arch, so that the stone is as wide all the way round.
    outline(inset) {
      const [left, right, ...arch] = pointedOutline(0, 0, greatWindowSpring(panels), inside, inset - surround, 24);
      // The stone inside the surround is half a bar wide below the lights, as it is beside them.
      const sill = inset * (1 - GREAT.bar / 2 / surround);
      return [v(left.x, sill), v(right.x, sill), ...arch];
    },
    surround,
    openings,
  };
}

/** Rings of petals round an eye, each ring with twice as many as the one inside it, and small round lights between their ends. */
export function roseWindowPlan({ petals, rings, width: diameter }: RoseWindowFit): WindowPlan {
  const outer = diameter / 2;
  const surround = Math.min(0.12, diameter * 0.07);
  const rim = outer - surround;
  const bar = Math.min(GREAT.bar, Math.max(0.035, diameter * 0.04));
  const eye = rim * [0.2, 0.17, 0.13][rings - 1];
  const innermost = petals / 2 ** (rings - 1);
  const openings = [foiled(0, outer, eye, rings === 1 ? 4 : 6, Math.PI / 2)];
  // The outer rings are deeper, so that every petal has much the same shape.
  const shares = Array.from({ length: rings }, (_, ring) => 1 + ring * 0.25);
  const total = shares.reduce((a, b) => a + b);
  // The outermost petals stop short of the rim, to leave room for the round lights.
  const last = 2 * Math.PI / petals;
  const reach = rim - bar - Math.min(0.12, rim * last * 0.2);
  let from = eye + bar;
  const taken: Taken[] = [{ x: 0, y: 0, radius: eye }];
  const petalsAt: { from: number; middle: number }[] = [];
  for (let ring = 0; ring < rings; ring++) {
    const to = from + ((reach - eye - bar) * shares[ring]) / total;
    const count = innermost * 2 ** ring;
    const half = Math.PI / count;
    const start = from + (ring ? bar : 0);
    // A round end that touches both sides.
    const middle = (to + bar / 2) / (1 + Math.sin(half));
    const cap = to - middle;
    petalsAt.push({ from: start, middle });
    for (let k = 0; k < count; k++) {
      const turn = Math.PI / 2 + (k + (ring ? 0.5 : 0)) * 2 * half;
      const place = (x: number, y: number) => v(x * Math.cos(turn) - y * Math.sin(turn), outer + x * Math.sin(turn) + y * Math.cos(turn));
      openings.push({
        outline(inset) {
          const foot = Math.max(start + inset, (bar / 2 + inset) / Math.sin(half) * 1.02);
          const beside = foot * Math.tan(half) - (bar / 2 + inset) / Math.cos(half);
          const end = arc(middle, 0, cap - inset, -(Math.PI / 2 + half), Math.PI / 2 + half, 10);
          return [v(foot, beside), v(foot, -beside), ...end].map((p) => place(p.x, p.y));
        },
        glazing: { heart: place(middle, 0), radius: cap, turn: turn - Math.PI / 2 },
      });
      taken.push({ x: middle * Math.cos(turn), y: middle * Math.sin(turn), radius: cap });
    }
    from = to;
  }
  // Round lights in the gaps between the ends of the petals, worked out for one gap in each ring and repeated round it.
  for (let ring = 0; ring < rings; ring++) {
    const count = innermost * 2 ** ring;
    const isLast = ring === rings - 1;
    // Between two petals, and so, in all but the last ring, below the foot of a petal of the next.
    const limit = isLast ? rim : petalsAt[ring + 1].from;
    const angle = Math.PI / 2 + ((ring ? 0.5 : 0) + 0.5) * ((2 * Math.PI) / count);
    let best = { at: 0, radius: 0 };
    for (let at = petalsAt[ring].middle; at < limit; at += rim * 0.004) {
      const [x, y] = [Math.cos(angle) * at, Math.sin(angle) * at];
      let radius = limit - bar * (isLast ? 0.7 : 1) - at;
      for (const circle of taken) radius = Math.min(radius, Math.hypot(x - circle.x, y - circle.y) - circle.radius - bar * 0.7);
      if (radius > best.radius) best = { at, radius };
    }
    if (best.radius < 0.025) continue;
    for (let k = 0; k < count; k++) {
      const turn = angle + (k * 2 * Math.PI) / count;
      openings.push(foiled(Math.cos(turn) * best.at, outer + Math.sin(turn) * best.at, best.radius, best.radius > 0.08 ? 4 : 0, turn, best.radius > 0.08 ? 24 : 12));
    }
  }
  return { name: 'Rose window', outline: (inset) => arc(0, outer, outer - inset, 0, 2 * Math.PI, 64).slice(0, -1), surround, openings };
}

// The stone of the walkways at height (docs/WALKWAYS.md): decks on brackets along walls, stairs up them, and where the
// balustrades at their edges stand. The balustrades themselves are props, so that many are drawn at once.
import { direction, leftOf } from '../architecture/plan';
import type { Walkway } from '../floorplan/floorPlan';
import { stairDeck, WALKWAY_REACH, type DeckPiece } from '../floorplan/walkways';
import type { Point } from '../grid/grid';
import { modelKey, type Furnishing, type Furnishings, type Model } from './furnish';
import { frameOf } from './halfWall';
import { FLOOR, HALF_WALL, PARAPET } from './measures';
import type { MeshMaker, Place } from './meshData';
import type { Storeys } from './storeys';

/** The stone of a deck, and the moulding at its edge. */
const DEEP = 0.14;
const LIP = 0.03;
/** Brackets under a deck: how thick, how far down the wall and how far out they go. */
const BRACKET = { thick: 0.15, down: 0.36, out: 0.52 };
/** No step is higher than this: 20 cm. */
const RISER = 0.1;
/** The middle of a balustrade, in from its deck's edge. */
const RAIL_IN = 0.08;
const POST_HALF = 0.065;
/** How far a stair's stone goes into the ground. */
const FOOTING = 0.6;

/** A stretch of balustrade between two places at its foot, and the room it is in, or `OUTDOORS`. */
export interface RailBay { room: string; from: Place; to: Place }
export interface RailPost { room: string; at: Place; facing: number }
/** All the balustrades of a castle, as they are found. */
export interface Rails { bays: RailBay[]; posts: RailPost[] }

/** Two posts nearer than this are one. */
const SAME_POST = 0.12;

function addPost({ posts }: Rails, room: string, at: Place, facing: number) {
  if (!posts.some((post) => post.room === room && Math.hypot(post.at[0] - at[0], post.at[1] - at[1], post.at[2] - at[2]) < SAME_POST)) posts.push({ room, at, facing });
}

/** A bay between two places, with a post at each. */
export function guardBay(rails: Rails, room: string, from: Place, to: Place) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const n = leftOf(direction([from[0], from[1]], [to[0], to[1]]));
  for (const at of [from, to]) addPost(rails, room, at, Math.atan2(n[1], n[0]));
  const at = (share: number) => [0, 1, 2].map((k) => from[k] + (to[k] - from[k]) * share) as [number, number, number];
  rails.bays.push({ room, from: at(POST_HALF / length), to: at(1 - POST_HALF / length) });
}

/** Whether a wall stands across the end of a walkway, for its balustrade to end at. */
function isClosed(storeys: Storeys, { floor, sides, isRing }: Walkway, atEnd: boolean): boolean {
  if (isRing) return false;
  const { cell, edge: [from, to] } = sides[atEnd ? sides.length - 1 : 0];
  const at = atEnd ? to : from;
  const isAt = ([x, y]: Point) => Math.hypot(x - at[0], y - at[1]) < 1e-6;
  const next = storeys.cells.get(cell)!.sides.find((side) => isAt(atEnd ? side.from : side.to))!;
  return storeys.standing(floor, cell, next).kind === 'wall';
}

/** How its deck lies: one level piece along each side, or a stair's. */
export const deckOf = (walkway: Walkway): DeckPiece[] => (walkway.kind === 'outsideStair' ? stairDeck(walkway).pieces
  : walkway.sides.map(({ edge: [[px, py], [qx, qy]] }, side) => ({ side, from: 0, to: Math.hypot(qx - px, qy - py), low: (walkway.floor - 1) * FLOOR, high: (walkway.floor - 1) * FLOOR })));

export function buildWalkway(maker: MeshMaker, rails: Rails, room: string, storeys: Storeys, walkway: Walkway) {
  const { sides, isRing, kind, floor } = walkway;
  const isStair = kind === 'outsideStair';
  const count = sides.length;
  const frames = sides.map(({ edge: [p, q] }) => frameOf(p, q, 0));
  const lengths = frames.map(({ length }) => length);
  const slant = (i: number, j: number) => {
    const [[ax, ay], [bx, by]] = [i, j].map((k) => direction(...sides[(k + count) % count].edge));
    return Math.tan(Math.atan2(ax * by - ay * bx, ax * bx + ay * by) / 2);
  };
  /** How much shorter a side is at its start and its end, for each unit out from the wall, where it meets the next. */
  const mitres = sides.map((_, i) => [i > 0 || isRing ? slant(i - 1, i) : 0, i < count - 1 || isRing ? slant(i, i + 1) : 0] as const);
  /** Where a place along a side comes to, so far out: at a corner it moves along to where the next side meets it. */
  const within = (i: number, along: number, out: number) => {
    const [start, end] = [out * mitres[i][0], lengths[i] - out * mitres[i][1]];
    return along < 1e-6 ? start : along > lengths[i] - 1e-6 ? end : Math.min(end, Math.max(start, along));
  };
  const pieces = deckOf(walkway);

  for (const { side: i, from, to, low, high } of pieces) {
    const { at } = frames[i];
    const w = WALKWAY_REACH;
    const place = (along: number, out: number, z: number) => at(within(i, along, out), out, z);
    /** A level stretch of the deck, and the stone under its edge down to some height. */
    const tread = (a: number, b: number, z: number, foot: number) => {
      maker.face(isStair ? 'Carved stone' : 'Flagstone floor', [place(a, 0, z), place(b, 0, z), place(b, w, z), place(a, w, z)]);
      if (isStair) {
        maker.face('Ashlar wall', [place(b, w, foot), place(a, w, foot), place(a, w, z), place(b, w, z)]);
        return;
      }
      // A moulded edge, a little proud, and the plain underside.
      maker.face('Carved stone', [place(b, w + LIP, z - 0.07), place(a, w + LIP, z - 0.07), place(a, w + LIP, z), place(b, w + LIP, z)]);
      maker.face('Carved stone', [place(a, w, z), place(b, w, z), place(b, w + LIP, z), place(a, w + LIP, z)]);
      maker.face('Carved stone', [place(b, w - LIP, z - DEEP), place(a, w - LIP, z - DEEP), place(a, w + LIP, z - 0.07), place(b, w + LIP, z - 0.07)]);
      maker.face('Carved stone', [place(b, 0, z - DEEP), place(a, 0, z - DEEP), place(a, w - LIP, z - DEEP), place(b, w - LIP, z - DEEP)]);
    };
    if (Math.abs(high - low) < 1e-6) tread(from, to, low, -FOOTING);
    else {
      const steps = Math.round(Math.abs(high - low) / RISER);
      const [up, deep] = [(high - low) / steps, (to - from) / steps];
      for (let k = 0; k < steps; k++) {
        const [a, b] = [from + k * deep, from + (k + 1) * deep];
        // Each step is as high as its upper end.
        const top = up > 0 ? low + (k + 1) * up : low + k * up;
        tread(a, b, top, -FOOTING);
        const [nose, below] = up > 0 ? [a, top - up] : [b, top + up];
        const riser = [at(nose, 0, below), at(nose, w, below), at(nose, w, top), at(nose, 0, top)];
        maker.face('Carved stone', up > 0 ? riser.reverse() : riser);
      }
    }
  }

  // The ends that are not against a wall.
  const [startClosed, endClosed] = [isClosed(storeys, walkway, false), isClosed(storeys, walkway, true)];
  const heightAt = (i: number, along: number) => {
    const on = pieces.filter(({ side, from, to }) => side === i && along > from - 1e-6 && along < to + 1e-6);
    return on.length === 0 ? undefined : Math.max(...on.map(({ from, to, low, high }) => low + ((high - low) * Math.min(1, Math.max(0, (along - from) / (to - from))))));
  };
  if (!isRing) {
    for (const [i, along, atEnd] of [[0, 0, false], [count - 1, lengths[count - 1], true]] as const) {
      const z = heightAt(i, along);
      if (z === undefined || z < 1e-6 || (atEnd ? endClosed : startClosed)) continue;
      const { at } = frames[i];
      const foot = isStair ? -FOOTING : z - DEEP;
      const face = [at(along, 0, foot), at(along, WALKWAY_REACH, foot), at(along, WALKWAY_REACH, z), at(along, 0, z)];
      maker.face(isStair ? 'Ashlar wall' : 'Carved stone', atEnd ? face : face.reverse());
    }
  }

  if (!isStair) {
    for (const [i, length] of lengths.entries()) {
      const { at } = frames[i];
      const z = (floor - 1) * FLOOR;
      const [first, last] = [Math.max(0, mitres[i][0]) * BRACKET.out + 0.27, length - Math.max(0, mitres[i][1]) * BRACKET.out - 0.27];
      for (const s of last - first > 0.7 ? [first, last] : [(first + last) / 2]) {
        const [a, b] = [s - BRACKET.thick / 2, s + BRACKET.thick / 2];
        const top = z - DEEP;
        // From its foot on the wall, out and up in a hollow curve.
        const line = [[HALF_WALL, top - BRACKET.down], [HALF_WALL + 0.09, top - BRACKET.down + 0.03], [HALF_WALL + 0.16, top - 0.2], [HALF_WALL + 0.27, top - 0.11], [BRACKET.out, top - 0.08], [BRACKET.out, top]] as const;
        line.slice(1).forEach(([out, up], k) => {
          const [r, y] = line[k];
          maker.face('Carved stone', [at(b, r, y), at(a, r, y), at(a, out, up), at(b, out, up)]);
          // Its two cheeks, as strips up to the deck.
          if (out - r < 1e-6) return;
          maker.face('Carved stone', [at(a, out, up), at(a, r, y), at(a, r, top), at(a, out, top)]);
          maker.face('Carved stone', [at(b, r, y), at(b, out, up), at(b, out, top), at(b, r, top)]);
        });
      }
    }
  }

  // Balustrades, bay by bay between posts.
  const rail = WALKWAY_REACH - RAIL_IN;
  const spots: { i: number; along: number }[][] = sides.map((_, i) => {
    const [start, end] = [mitres[i][0] * rail, lengths[i] - mitres[i][1] * rail];
    const stops = [i === 0 && !isRing ? (startClosed ? HALF_WALL : RAIL_IN) : start, i === count - 1 && !isRing ? lengths[i] - (endClosed ? HALF_WALL : RAIL_IN) : end];
    // And wherever a stair starts or stops climbing.
    for (const { side, from, to } of isStair ? pieces : []) if (side === i) for (const along of [from, to]) if (along > stops[0] + 0.3 && along < stops[1] - 0.3 && !stops.some((one) => Math.abs(one - along) < 0.05)) stops.push(along);
    return stops.sort((a, b) => a - b).map((along) => ({ i, along }));
  });
  const stand = (i: number, along: number, out: number, z: number) => {
    const n = leftOf(direction(...sides[i].edge));
    addPost(rails, room, frames[i].at(along, out, z), Math.atan2(n[1], n[0]));
  };
  spots.forEach((stops, i) => {
    stops.slice(1).forEach(({ along: b }, k) => {
      const a = stops[k].along;
      const middle = heightAt(i, (a + b) / 2);
      // Not beside the ground before a stair's foot.
      if (middle === undefined || middle < 1e-6) return;
      const [low, high] = [a, b].map((along) => {
        const inner = along + (along === a ? 0.02 : -0.02);
        return heightAt(i, inner) ?? middle;
      });
      const isWall = [k === 0 && i === 0 && startClosed, k === stops.length - 2 && i === count - 1 && endClosed];
      if (!isWall[0]) stand(i, a, rail, low);
      if (!isWall[1]) stand(i, b, rail, high);
      const [from, to] = [a + (isWall[0] ? 0 : POST_HALF), b - (isWall[1] ? 0 : POST_HALF)];
      const at = (along: number) => low + ((high - low) * (along - a)) / (b - a);
      if (to - from > 0.1) rails.bays.push({ room, from: frames[i].at(from, rail, at(from)), to: frames[i].at(to, rail, at(to)) });
    });
  });
  if (!isRing) {
    for (const [i, along, closed] of [[0, RAIL_IN, startClosed], [count - 1, lengths[count - 1] - RAIL_IN, endClosed]] as const) {
      const z = heightAt(i, along);
      const isFoot = isStair && (i === 0) === walkway.footFirst && (count > 1 || (along === RAIL_IN) === walkway.footFirst);
      if (closed || z === undefined || z < 1e-6 || isFoot) continue;
      rails.bays.push({ room, from: frames[i].at(along, HALF_WALL, z), to: frames[i].at(along, rail - POST_HALF, z) });
    }
  }
}

/** Adds the balustrades to what stands free in a castle. */
export function standBalustrades<T extends Furnishings>(into: T, { bays, posts }: Rails): T {
  const [models, pieces] = [into.models.slice(), into.pieces.slice()];
  const numbers = new Map(models.map((model, i) => [modelKey(model), i]));
  const add = (model: Model, room: string, at: Place, facing: number, block: Furnishing['block']) => {
    const key = modelKey(model);
    if (!numbers.has(key)) {
      numbers.set(key, models.length);
      models.push(model);
    }
    pieces.push({ model: numbers.get(key)!, room, at, facing, block });
  };
  const near = (value: number) => Math.round(value * 100) / 100;
  for (const { room, from, to } of bays) {
    const run = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const n = leftOf(direction([from[0], from[1]], [to[0], to[1]]));
    // To the nearest 2 cm, so that bays that are nearly alike are drawn as one. What is lost is inside the posts.
    const [width, rise] = [near(run), near(from[2] - to[2])];
    add({ kind: 'Balustrade', width, length: PARAPET, version: 0, railing: { kind: 'balustrade', hasBase: false, way: null, rise } }, room,
      [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2], Math.atan2(n[1], n[0]), { width, from: -0.05, to: 0.05, height: PARAPET, rise });
  }
  for (const { room, at, facing } of posts) {
    const width = POST_HALF * 2;
    add({ kind: 'Baluster post', width, length: PARAPET + 0.07, version: 0, railing: { kind: 'baluster post', hasBase: false, way: null } }, room, at, facing, { width, from: -POST_HALF, to: POST_HALF, height: PARAPET + 0.07 });
  }
  return { ...into, models, pieces };
}

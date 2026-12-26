import type { PlaceKind, Topology } from '../topology/topology';
import { layOut, type PlacedCircle, type PlacedLine, type Spot } from './layout';

type Attributes = Record<string, string | number>;

function svg(name: string, attributes: Attributes, ...children: (SVGElement | string)[]): SVGElement {
  const element = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  element.append(...children);
  return element;
}

const text = (x: number, y: number, name: string, words: string) => svg('text', { x, y, class: name }, words);

const KIND_NAMES: Record<PlaceKind, string> = {
  entrance: 'Entrance',
  topRoom: 'Top room',
  destinationRoom: 'Destination room',
  junction: 'Junction',
  waypoint: 'Waypoint',
};

function lineClass({ kind, path }: Pick<PlacedLine, 'kind' | 'path'>): string {
  return `${kind} ${path === null ? 'link' : `path-${path + 1}`}`;
}

const drawLine = (points: Spot[], name: string) =>
  svg('polyline', { points: points.map(({ x, y }) => `${x},${y}`).join(' '), class: name });

function drawCircle({ place, x, y, radius }: PlacedCircle): SVGElement {
  const number = place.kind === 'destinationRoom' ? place.id.replace('room-', '') : '';
  const words = [svg('title', {}, `${KIND_NAMES[place.kind]}${number && ` ${number}`}, floor ${place.floor}`)];
  if (number) words.push(text(x, y, 'room-number', number));
  if (place.kind === 'entrance') words.push(text(x, y + radius + 13, 'name', KIND_NAMES.entrance));
  if (place.kind === 'topRoom') words.push(text(x, y - radius - 6, 'name', KIND_NAMES.topRoom));
  return svg('g', {}, svg('circle', { cx: x, cy: y, r: radius, class: place.kind }), ...words);
}

/** Draws a topology as an SVG: floors as bands, places as circles, connections as lines. */
export function drawTopology(topology: Topology): SVGElement {
  const { width, height, bands, circles, lines, pathNumbers } = layOut(topology);
  const picture = svg('svg', { viewBox: `0 0 ${width} ${height}`, width, height, role: 'img', 'aria-label': 'The castle’s rooms and paths, floor by floor' });
  for (const { floor, top, bottom } of bands) {
    picture.append(
      svg('rect', { x: 0, y: top, width, height: bottom - top, class: floor % 2 ? 'band' : 'band other' }),
      text(6, top + 12, 'floor', `Floor ${floor}`),
    );
  }
  if (topology.mirror) {
    // From the entrance to the top room, so that it does not run through their names.
    const ends = circles.filter(({ place }) => place.kind === 'entrance' || place.kind === 'topRoom');
    picture.append(drawLine(ends, 'mirror-line'));
  }
  picture.append(...lines.map((line) => drawLine(line.points, lineClass(line))));
  picture.append(...pathNumbers.map(({ x, y }, i) => text(x + 10, y - 4, 'path-number', String(i + 1))));
  picture.append(...circles.map(drawCircle));
  return picture;
}

/** The legend's rows: a sample drawn as in the diagram, and what it means. */
export function legendRows(mirrored: boolean): HTMLLIElement[] {
  const sample = (...marks: SVGElement[]) => svg('svg', { viewBox: '0 0 36 24', width: 36, height: 24, 'aria-hidden': 'true' }, ...marks);
  const circle = (kind: PlaceKind, r: number, ...inside: SVGElement[]) => sample(svg('circle', { cx: 18, cy: 12, r, class: kind }), ...inside);
  const line = (name: string) => sample(drawLine([{ x: 2, y: 12 }, { x: 34, y: 12 }], name));
  const rows: [SVGElement, string][] = [
    [circle('destinationRoom', 11, text(18, 12, 'room-number', '1')), 'Destination room'],
    [circle('junction', 6), 'Junction: paths meet or split'],
    [circle('waypoint', 4), 'Waypoint: the path goes straight on'],
    [line('level path-1'), 'Way along one floor (each path has its own colour)'],
    [line('climb path-1'), 'Stair up to the next floor'],
    [line('level link'), 'Way between paths, or to a side room'],
  ];
  if (mirrored) rows.push([sample(drawLine([{ x: 18, y: 1 }, { x: 18, y: 23 }], 'mirror-line')), 'Mirror line']);
  return rows.map(([picture, words]) => {
    const row = document.createElement('li');
    row.append(picture, words);
    return row;
  });
}

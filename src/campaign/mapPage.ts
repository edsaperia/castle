// The page of the campaign's map. It loads nothing of the castle's, so that it is there at once.
import { ourFirst } from '../heist/crewNames';
import { deviceStore } from '../player/settings';
import { SITE } from '../site/site';
import { CASTLES, castleNamed, crewOf } from './castles';
import { drawMap, pawnSpots, spotOf } from './drawMap';
import { freePlay, onlyWalk, tavernOf } from './links';
import { createRecord } from './record';

/** Seconds the crew take from one castle to the next, and how long after the first each of the others sets out. */
const [WALK, AFTER] = [3.2, 0.28];

const element = <T extends Element>(selector: string) => document.querySelector<T>(selector)!;
const record = createRecord(deviceStore);
const show = () => { element('#map').innerHTML = drawMap({ record, link: (castle) => tavernOf(castle, SITE) }); };
show();
element<HTMLAnchorElement>('#free').href = freePlay(SITE);
const walk = element<HTMLAnchorElement>('#walk');
const walkIn = onlyWalk(SITE);
if (walkIn) walk.href = walkIn;
else walk.remove();

/** The castle just won, if it opened the one they stand at now: they walk there from it. */
const from = castleNamed(new URLSearchParams(location.search).get('from'));
const to = record.furthest;
if (from && CASTLES.indexOf(from) === CASTLES.indexOf(to) - 1 && record.starsOf(from.id)) {
  // Not again at a refresh.
  history.replaceState(null, '', location.pathname);
  element('#told').textContent = `${from.frees ? `${ourFirst(from.frees)} joins the crew. ` : ''}The road goes on to ${to.name}.`;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) walkOn(from, to);
}

function walkOn(before: typeof to, now: typeof to) {
  const road = element<SVGPathElement>(`#road-${CASTLES.indexOf(now)}`);
  const long = road.getTotalLength();
  const [was, is] = [pawnSpots(before), pawnSpots(now)];
  const stands = crewOf(now).map((who, i) => ({ stand: element<SVGGElement>(`[data-stand="${who}"]`), body: element<SVGGElement>(`[data-who="${who}"]`), was: was[i] ?? spotOf(before), is: is[i], late: i * AFTER }));
  let began: number | undefined;
  const step = (time: number) => {
    began ??= time;
    const seconds = (time - began) / 1000;
    let isWalking = false;
    for (const { stand, body, was: a, is: b, late } of stands) {
      const k = Math.min(1, Math.max(0, (seconds - late) / WALK));
      isWalking ||= k < 1;
      const eased = k * k * (3 - 2 * k);
      // From where it stood on to the road, and off it at the end.
      const { x, y } = road.getPointAtLength(long * eased);
      const [out, back] = [Math.max(0, 1 - eased * 5), Math.max(0, eased * 5 - 4)];
      const [start, end] = [road.getPointAtLength(0), road.getPointAtLength(long)];
      stand.setAttribute('transform', `translate(${x + (a[0] - start.x) * out + (b[0] - end.x) * back} ${y + (a[1] - start.y) * out + (b[1] - end.y) * back})`);
      const hop = k < 1 ? Math.abs(Math.sin(seconds * 9 + late * 5)) * 7 * Math.sin(Math.PI * k) : 0;
      body.setAttribute('transform', `translate(0 ${-hop})`);
    }
    if (isWalking) requestAnimationFrame(step);
  };
  step(performance.now());
}

// A page kept by the browser as it was left is shown again as it was, though a castle has been won since.
addEventListener('pageshow', ({ persisted }) => { if (persisted) show(); });

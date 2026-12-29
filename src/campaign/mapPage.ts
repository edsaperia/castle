// The page of the campaign's map. It loads nothing of the castle's, so that it is there at once.
import { ourFirst } from '../heist/crewNames';
import { deviceStore } from '../player/settings';
import { SITE } from '../site/site';
import { CASTLES, castleNamed, crewOf } from './castles';
import { drawMap, farWords, pawnSpots, spotOf } from './drawMap';
import { seaEdge } from './land';
import { freePlay, onlyWalk, tavernOf } from './links';
import { createRecord } from './record';
import { NEXT_STAR } from './verdict';

/** Seconds the crew take from one castle to the next, and how long after the first each of the others sets out. */
const [WALK, AFTER] = [2.6, 0.2];

const element = <T extends Element>(selector: string) => document.querySelector<T>(selector)!;
const record = createRecord(deviceStore);
const show = (isArriving = false) => { element('#map').innerHTML = drawMap({ record, link: (castle) => tavernOf(castle, SITE), isArriving }); };

/** The castle just won, and the stars it had before: its new ones arrive, and if it opened the one they stand at now, they walk there from it, and the colour goes with them. */
const came = new URLSearchParams(location.search);
const from = castleNamed(came.get('from'));
const had = Math.max(0, Math.floor(Number(came.get('had')) || 0));
const to = record.furthest;
const hasOpened = from !== undefined && !had && CASTLES.indexOf(from) === CASTLES.indexOf(to) - 1 && record.starsOf(from.id) > 0;
const isWalkSeen = hasOpened && !matchMedia('(prefers-reduced-motion: reduce)').matches;
show(isWalkSeen);
element<HTMLAnchorElement>('#free').href = freePlay(SITE);
const walk = element<HTMLAnchorElement>('#walk');
const walkIn = onlyWalk(SITE);
if (walkIn) walk.href = walkIn;
else walk.remove();

/**
 * A castle that has been won is there to be won better: pressed, it says what it has and what the next star would take,
 * and the way to its tavern is a second press. One that has not been goes straight there.
 */
const card = element<HTMLElement>('#card');
// While it lies there, a press beside it only takes it away: with one open, a player pressed the pawns to see who they were, and was at a tavern without knowing where for (#429).
addEventListener('click', (event) => {
  if (card.hidden || (event.target instanceof Node && card.contains(event.target))) return;
  event.preventDefault();
  event.stopPropagation();
  card.hidden = true;
}, { capture: true });
element('#map').addEventListener('click', (event) => {
  const pressed = event.target instanceof Element ? event.target.closest<SVGAElement>('.castle[data-castle]') : null;
  const castle = castleNamed(pressed?.dataset.castle ?? null);
  // One that is not open yet goes nowhere, and says so: two strangers had pressed it, and nothing came of it (#462).
  const far = castleNamed((event.target instanceof Element ? event.target.closest<SVGGElement>('[data-far]') : null)?.dataset.far ?? null);
  element('#told').textContent = far ? farWords(far, record.furthest) : '';
  const stars = castle ? record.starsOf(castle.id) : 0;
  if (!castle || !stars) return;
  // To a tab of its own it goes as any link does.
  if (event instanceof MouseEvent && (event.ctrlKey || event.metaKey || event.shiftKey)) return;
  event.preventDefault();
  element('#card h2').textContent = castle.name;
  element('#card-stars').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
  element('#card-stars').setAttribute('aria-label', `${stars} of 3 stars`);
  element('#card-next').textContent = NEXT_STAR[stars];
  element<HTMLAnchorElement>('#card a').href = tavernOf(castle, SITE);
  card.removeAttribute('hidden');
  element<HTMLElement>('#card a').focus({ preventScroll: true });
});
element('#card button').addEventListener('click', () => card.setAttribute('hidden', ''));
addEventListener('keydown', ({ key }) => { if (key === 'Escape') card.setAttribute('hidden', ''); });

// Not again at a refresh.
if (from) history.replaceState(null, '', location.pathname);
if (from) document.querySelectorAll(`[data-castle="${from.id}"] .star.is-won`).forEach((star, i) => { if (i >= had) star.classList.add('is-new'); });
if (from && hasOpened) {
  element('#told').textContent = `${from.frees ? `${ourFirst(from.frees)} joins the crew. ` : ''}The road goes on to ${to.name}.`;
  if (isWalkSeen) walkOn(from, to);
}

function walkOn(before: typeof to, now: typeof to) {
  const map = element<HTMLElement>('#map');
  const road = element<SVGPathElement>(`#road-${CASTLES.indexOf(now)}`);
  const long = road.getTotalLength();
  const [start, end] = [road.getPointAtLength(0), road.getPointAtLength(long)];
  const [was, is] = [pawnSpots(before), pawnSpots(now)];
  const stands = crewOf(now).map((who, i) => ({ stand: element<SVGGElement>(`[data-stand="${who}"]`), body: element<SVGGElement>(`[data-who="${who}"]`), was: was[i] ?? spotOf(before), is: is[i], late: i * AFTER }));
  const walked = element<SVGPathElement>('#walked-road');
  walked.style.strokeDasharray = `${long} ${long}`;
  const sea = document.querySelector<SVGLinearGradientElement>('#sea-edge');
  /** What is still in plain ink, the first to have its colour last. */
  const plain = [...map.querySelectorAll<SVGElement>('[data-at]')].map((thing) => ({ thing, at: Number(thing.dataset.at) })).sort((a, b) => b.at - a.at);
  map.classList.add('is-coming');

  /** The map as it is so many seconds after they set out. Whether anybody is still on the way. */
  const drawAt = (seconds: number): boolean => {
    let isWalking = false;
    for (const [i, { stand, body, was: a, is: b, late }] of stands.entries()) {
      const k = Math.min(1, Math.max(0, (seconds - late) / WALK));
      isWalking ||= k < 1;
      const eased = k * k * (3 - 2 * k);
      // The colour goes with the fox, who is first.
      if (i === 0) {
        walked.style.strokeDashoffset = String(long * (1 - eased));
        while (plain.length && plain[plain.length - 1].at <= eased) plain.pop()!.thing.classList.remove('is-plain');
        if (sea) seaEdge(Number(sea.dataset.from) + (Number(sea.dataset.to) - Number(sea.dataset.from)) * eased).forEach((x, n) => sea.setAttribute(`x${n + 1}`, String(x)));
      }
      // From where it stood on to the road, and off it at the end.
      const { x, y } = road.getPointAtLength(long * eased);
      const [out, back] = [Math.max(0, 1 - eased * 5), Math.max(0, eased * 5 - 4)];
      stand.setAttribute('transform', `translate(${x + (a[0] - start.x) * out + (b[0] - end.x) * back} ${y + (a[1] - start.y) * out + (b[1] - end.y) * back})`);
      const hop = k < 1 ? Math.abs(Math.sin(seconds * 9 + late * 5)) * 7 * Math.sin(Math.PI * k) : 0;
      body.setAttribute('transform', `translate(0 ${-hop})`);
    }
    return isWalking;
  };

  let isOver = false;
  const finish = () => {
    if (isOver) return;
    isOver = true;
    drawAt(Infinity);
    road.removeAttribute('mask');
    removeEventListener('click', skip, { capture: true });
  };
  /** A press on the map has them there at once, and does nothing else. */
  const skip = (event: Event) => {
    if (!(event.target instanceof Node && element('#map').contains(event.target))) return;
    event.preventDefault();
    event.stopPropagation();
    map.classList.remove('is-coming');
    finish();
  };
  addEventListener('click', skip, { capture: true });

  let began: number | undefined;
  const step = (time: number) => {
    if (isOver) return;
    began ??= time;
    if (drawAt((time - began) / 1000)) requestAnimationFrame(step);
    else finish();
  };
  drawAt(0);
  requestAnimationFrame(step);
}

// A page kept by the browser as it was left is shown again as it was, though a castle has been won since.
addEventListener('pageshow', ({ persisted }) => { if (persisted) {
  card.setAttribute('hidden', '');
  show();
} });

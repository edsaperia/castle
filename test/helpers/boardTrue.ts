// Whether what is drawn of a plan's scenes (src/heist/telling/board.ts) is so, for every scene of a real castle's heist: a list
// of what is wrong. The words are held against the plan in toldTrue.ts.
import type { NavGraph } from '../../src/guards/navigation';
import type { Pages } from '../../src/castle/pages';
import type { NamedRoom } from '../../src/heist/places';
import type { Plan } from '../../src/heist/plan';
import { layOut, framed, onPage, onSide, PAGE, sideLines } from '../../src/heist/scenes/paper';
import { boardOf } from '../../src/heist/telling/board';
import { crossing, heightOfFloor } from '../../src/heist/telling/strokes';
import { tellingOf } from '../../src/heist/telling/telling';

/** A few strokes: no more than so many on a page. */
const FEW = 12;

export function wrongOnBoard(plan: Plan, names: ReadonlyMap<string, NamedRoom>, graph: Pick<NavGraph, 'x' | 'y' | 'height' | 'floor' | 'room'>, pages: Pages): string[] {
  const wrong: string[] = [];
  const { scale } = sideLines(pages);
  const side = layOut(scale, 1);
  for (let i = 0; i < plan.beats.length;) {
    const telling = tellingOf(plan, i, names, graph);
    const { steps, lies } = boardOf(plan, i, telling, names, graph, pages);
    const say = (what: string) => wrong.push(`${i}: ${what}`);
    if (steps.length !== telling.phrases.length) say('not a step for each phrase');
    if (!steps[0].page) say('no page is turned to');
    const seen = new Set(lies.map(({ id }) => id));
    for (const { page, line, isAir, side: strokes, tokens, ring } of steps) {
      if (page && page.floor !== 'roofs' && !pages.floors.has(page.floor)) say(`there is no page of floor ${page.floor}`);
      if (page?.room !== undefined && !pages.rooms.has(page.room)) say(`there is no ${page.room} on it`);
      // Never a knot, and few strokes.
      if (line.length > FEW) say(`${line.length} strokes on a page`);
      if (!isAir) for (let a = 0; a < line.length - 1; a++) for (let b = a + 2; b < line.length - 1; b++) if (crossing(line[a], line[a + 1], line[b], line[b + 1])) say('a line crosses itself');
      // Level strokes are drawn, and what goes from floor to floor is dotted; each goes on where the last ended.
      strokes.forEach((one, k) => {
        if (one.from[1] !== one.to[1] && !one.isDotted) say('a stair is no dotted line');
        if (!isAir && k && Math.hypot(one.from[0] - strokes[k - 1].to[0], one.from[1] - strokes[k - 1].to[1]) > 1e-6) say('a line on the side view is broken off');
        for (const [u, high] of isAir ? [one.to] : [one.from, one.to]) {
          const [x, y] = onSide(side, [u, high * scale.steep]);
          if (x < -0.46 || x > 0 || y < -0.18 || y > 0.3) say('a stroke is off the side view');
        }
      });
      // What is used was set up, and lay there.
      for (const { id, state, token } of tokens) {
        if (state === 'used' && !seen.has(id) && token !== 'vault') say(`${id} is used, and never lay there`);
        seen.add(id);
      }
      for (const one of [...tokens, ...(ring ? [ring] : [])]) if (one.floor < pages.side.lowest || one.floor > pages.side.highest + 1) say(`something is on floor ${one.floor}`);
    }
    // The way and the room are on the page.
    const last = steps.map((step) => step.page !== undefined).lastIndexOf(true);
    const it = steps[last];
    if (it?.page && it.page.floor !== 'roofs') {
      const frame = framed(pages, it, steps.slice(last));
      for (const place of steps.slice(last).flatMap(({ line }) => line)) {
        const [x, y] = onPage(frame, place, 0);
        if (Math.abs(x - PAGE.at[0]) > PAGE.wide / 2 || Math.abs(y - PAGE.at[1]) > PAGE.high / 2) say('the way goes off the page');
      }
    }
    if (steps.some(({ side: strokes }) => strokes.some(({ to }) => to[1] > heightOfFloor(pages.side.highest + 1) + 1))) say('a stroke is over the roofs');
    i = telling.beats.at(-1)! + 1;
  }
  return [...new Set(wrong)];
}

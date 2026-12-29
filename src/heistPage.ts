// A heist's plan for any castle, as a timeline, to check plans at a glance: each beat's kind, place, target, the length
// of its way and its words, and anything the plan's check finds wrong. The castle comes from the address, as the castle
// page's does (`?seed=12&floors=5…`); it is made here, on flat ground, which changes nothing inside its walls.
import { labelOf } from './heist/crewNames';
import * as THREE from 'three';
import { readAddress, skyForHeist, skyOver, writeAddress } from './castle/address';
import { castleSolids, planFor } from './castle/createCastle';
import { dressCastle } from './castle/dressCastle';
import { settle } from './castle/wish';
import { setSky } from './guards/howLit';
import { buildNavGraph, clearJoins } from './guards/navigation';
import { checkPlan } from './heist/checkPlan';
import { triedOn } from './heist/tried';
import { wholePlan } from './heist/wholePlan';
import { markHeist } from './heist/mode';
import { called, floorName, marksOf } from './heist/places';
import { linesAlong } from './heist/guide';
import { kindOf } from './heist/beats';
import { totalTarget } from './heist/plan';
import { createMeshLevel } from './player/meshLevel';
import { METRES_PER_UNIT } from './scale';
import { SITE } from './site/site';
import { createSky } from './sky/sky';

const find = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const [crewList, seedInput, status, timeline, list, problemsList, play] = [find('#crew'), find<HTMLInputElement>('#seed'), find('#status'), find('#timeline'), find('#beats'), find('#problems'), find<HTMLAnchorElement>('#play')];
const asked = readAddress(location.search);

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, '0')}`;
const hour = (decimal: number) => `${String(Math.floor(decimal) % 24).padStart(2, '0')}:${String(Math.floor((decimal % 1) * 60)).padStart(2, '0')}`;

function show(seed: number) {
  status.textContent = `Making castle ${seed}…`;
  [timeline, list, problemsList, crewList].forEach((element) => element.replaceChildren());
  // Drawn first, so the words show before the castle takes its seconds.
  setTimeout(() => {
    const began = performance.now();
    const recipe = settle(asked.recipe, seed);
    const planned = planFor(recipe, seed, true);
    const dressed = planned.dressed ?? dressCastle(planned.plan);
    const ground = new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0);
    // As light as the castle page has it: the guards see further by day, and the ways past them are found by that.
    setSky(dressed, createSky(skyOver(dressed.plan.seed, skyForHeist(asked.sky))));
    const level = createMeshLevel([ground, ...castleSolids(dressed)]);
    const graph = buildNavGraph(dressed.storeys);
    while (!clearJoins(graph, level)(1000));
    // With the minigames that this device has seen the least of, as the castle page has them.
    const tried = triedOn(location.search);
    const { plan, names, dropped, unkept } = wholePlan(dressed, level, graph, { seen: tried.seen(), wants: tried.wants })!;
    const marks = marksOf(dressed, plan.signs);
    let guessed = 0;
    const total = totalTarget(plan);
    const params = new URLSearchParams(writeAddress(location.search, recipe, dressed.plan.seed));
    play.href = `./?${markHeist(params, true, SITE).toString().replace('heist=', 'heist')}`;
    status.textContent = `Castle ${dressed.plan.seed}${dressed.plan.seed !== seed ? ` (the first with a plan from ${seed})` : ''}: ${plan.beats.length} beats, ${clock(total)} in all. Made in ${((performance.now() - began) / 1000).toFixed(1)} s.`;
    plan.beats.forEach((beat, i) => {
      const place = names.get(beat.where.room)!;
      const bar = document.createElement('div');
      bar.className = beat.kind.replace(' ', '-');
      bar.style.flex = `${beat.target} 0 0`;
      bar.title = beat.words;
      bar.textContent = `${i + 1} ${beat.who}: ${beat.comesIn ? `${beat.comesIn.name} + ` : ''}${beat.kind}${beat.game ? ` + ${beat.game.name}` : ''}\n${clock(beat.target)}`;
      bar.style.whiteSpace = 'pre';
      timeline.append(bar);

      const item = document.createElement('li');
      const words = document.createElement('div');
      words.className = 'words';
      words.textContent = beat.words;
      const facts = document.createElement('div');
      facts.className = 'facts';
      facts.textContent = `round ${beat.round} · ${labelOf(beat.who)} · ${beat.kind} · ${called(place)} (${beat.where.room}) · ${hour(beat.hour)} · target ${clock(beat.target)} · way ${Math.round(beat.route.length * METRES_PER_UNIT)} m through ${beat.route.through.length} room${beat.route.through.length === 1 ? "" : "s"}${beat.item ? ` · the ${beat.item.kind.toLowerCase()} on ${beat.item.on}` : ''}`;
      const stages = document.createElement('div');
      stages.className = 'stages';
      // As a player who follows the lines is told them, room by room, coming into each the way they walk.
      const guesses = linesAlong({ graph, storeys: dressed.storeys, names, marks }, beat.route, kindOf(beat.kind).act(place, beat.item)).filter(({ isOne }) => !isOne).length;
      guessed += guesses;
      stages.textContent = `As it is told: ${beat.stages.map(({ words: own }) => own).join(' → ')}${guesses ? ` · a walker who knows only these words guesses ${guesses} time${guesses === 1 ? '' : 's'}` : ' · a walker who knows only these words never guesses'}`;
      item.append(words, stages, facts);
      list.append(item);
    });
    status.textContent += ` A walker who knows only the words guesses ${guessed} time${guessed === 1 ? '' : 's'} in all.`;
    const passed = ({ through }: { through: string[] }) => `${through.length} room${through.length === 1 ? '' : 's'}`;
    const say = (words: string) => {
      const item = document.createElement('li');
      item.textContent = words;
      crewList.append(item);
    };
    for (const { who, by, where } of plan.starts!) say(`${labelOf(who)} starts ${by}, in ${called(names.get(where.room)!, true)} on the ${floorName(where.floor)}.`);
    for (const round of new Set(plan.beats.map((beat) => beat.round))) {
      say(`Out after round ${round}: ${plan.waysOut!.filter((one) => one.round === round).map(({ who, by, route, target }) => `${labelOf(who)} ${by === 'gate' ? 'by the gate' : by}, ${passed(route)}, ${clock(target)}`).join('; ')}.`);
    }
    for (const one of dropped) say(`Not given: ${one}`);
    for (const one of unkept) say(`Not as asked: ${one}`);
    for (const problem of checkPlan(plan, dressed, graph, level)) {
      const item = document.createElement('li');
      item.textContent = problem;
      problemsList.append(item);
    }
  }, 30);
}

const seed = asked.seed ?? 1;
seedInput.valueAsNumber = seed;
const go = (next: number) => {
  seedInput.valueAsNumber = next;
  const params = new URLSearchParams(location.search);
  params.set('seed', String(next));
  history.replaceState(null, '', `?${params}`);
  show(next);
};
find('#choose').addEventListener('submit', (event) => {
  event.preventDefault();
  go(seedInput.valueAsNumber || 1);
});
find('#before').addEventListener('click', () => go(Math.max(1, (seedInput.valueAsNumber || 1) - 1)));
find('#after').addEventListener('click', () => go((seedInput.valueAsNumber || 0) + 1));
show(seed);

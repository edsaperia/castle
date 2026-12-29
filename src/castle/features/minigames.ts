// Where the minigames draw their holds, ropes and targets (docs/minigames/shared.md): it makes nothing, and draws nothing of its own
// until one is played. And what a heist has standing in the castle to be played with (src/minigames/standing.ts), drawn
// whenever it is in sight.
import * as THREE from 'three';
import { minigameStage, type MinigameStage } from '../../minigames/stage';
import { standingIn, type Standing, type StandingView } from '../../minigames/standing';
import { lightAsAt } from '../castleLight';
import { feature, type InSight } from '../feature';
import { looseLeaf } from '../looseLeaf';
import { lightAt } from './clatter';

export const minigames = feature({
  name: 'minigames',

  view: ({ materials }) => ({ castle: { dressed } }) => {
    const object = new THREE.Group();
    const stage: MinigameStage = {
      group: new THREE.Group(), castle: dressed, armsOf: dressed.plan.seed, carried: materials.light.uniforms, library: materials.library, leaf: (door, room) => looseLeaf(materials, dressed, door, room),
      litAt: (material, room, at) => lightAsAt(material, materials.light, lightAt(dressed, room, at)),
    };
    stage.group.name = 'Minigame';
    object.add(stage.group);
    minigameStage.set(stage);

    let drawn: { of: readonly Standing[]; each: { own: Standing; group: THREE.Group; ball: THREE.Sphere; view: StandingView; version: number }[] } | undefined;
    let inSight: InSight | undefined;
    const clear = () => {
      for (const { view, group } of drawn?.each ?? []) {
        view.dispose();
        group.removeFromParent();
      }
      drawn = undefined;
    };
    return {
      object,
      showFor(seen) { inSight = { ...seen }; },
      move() {
        const all = standingIn(dressed);
        if (all !== (drawn?.of ?? all) || (!drawn && all.length)) {
          clear();
          if (all.length) drawn = { of: all, each: all.map((own) => {
            const group = new THREE.Group();
            group.name = 'Stands to be played with';
            object.add(group);
            const { x, y, z, radius } = own.around;
            return { own, group, ball: new THREE.Sphere(new THREE.Vector3(x, y, z), radius), view: own.show({ ...stage, group }), version: -1 };
          }) };
        }
        for (const one of drawn?.each ?? []) {
          one.group.visible = one.own.isPlayed || !inSight || one.own.rooms.some((room) => inSight!.sees(room, one.ball));
          if (one.own.isPlayed || one.version === one.own.version) continue;
          one.version = one.own.version;
          one.view.idle();
        }
      },
      dispose() {
        clear();
        if (minigameStage.latest === stage) minigameStage.set(undefined);
      },
    };
  },
});

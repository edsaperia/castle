// Where the minigames draw their holds, ropes and targets (docs/MINIGAMES.md). It makes nothing, and draws nothing until
// one is played.
import * as THREE from 'three';
import { minigameStage, type MinigameStage } from '../../minigames/stage';
import { feature } from '../feature';
import { looseLeaf } from '../looseLeaf';

export const minigames = feature({
  name: 'minigames',

  view: ({ materials }) => ({ castle: { dressed } }) => {
    const stage: MinigameStage = { group: new THREE.Group(), carried: materials.light.uniforms, library: materials.library, leaf: (door, room) => looseLeaf(materials, dressed, door, room) };
    stage.group.name = 'Minigame';
    minigameStage.set(stage);
    return { object: stage.group, dispose: () => { if (minigameStage.latest === stage) minigameStage.set(undefined); } };
  },
});

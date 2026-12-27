// Where the minigames draw their holds, ropes and targets (docs/MINIGAMES.md). It makes nothing, and draws nothing until
// one is played.
import * as THREE from 'three';
import { minigameStage, type MinigameStage } from '../../minigames/stage';
import { feature } from '../feature';

export const minigames = feature({
  name: 'minigames',

  view: ({ materials: { light, library } }) => () => {
    const stage: MinigameStage = { group: new THREE.Group(), carried: light.uniforms, library };
    stage.group.name = 'Minigame';
    minigameStage.set(stage);
    return { object: stage.group, dispose: () => { if (minigameStage.latest === stage) minigameStage.set(undefined); } };
  },
});

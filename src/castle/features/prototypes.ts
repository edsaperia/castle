// Where the prototypes of the player's abilities draw their bolts, ropes and the things carried (docs/PROTOTYPES.md). It
// makes nothing, and draws nothing until the prototypes are turned on.
import * as THREE from 'three';
import { playStage, type PlayStage } from '../../play/stage';
import { feature } from '../feature';

export const prototypes = feature({
  name: 'prototypes',

  view: ({ materials: { library, light } }) => () => {
    const stage: PlayStage = { group: new THREE.Group(), library, carried: light.uniforms };
    playStage.set(stage);
    return {
      object: stage.group,
      move: (seconds) => playStage.paint(stage, seconds),
      dispose: () => { if (playStage.latest === stage) playStage.set(undefined); },
    };
  },
});

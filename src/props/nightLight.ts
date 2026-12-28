// A night light for somebody who does not care for the dark: a stub of candle in a saucer, on a small round stool. In metres.
import * as THREE from 'three';
import type { MaterialLibrary } from '../materials/library';
import { NIGHT_LIGHT } from '../nightLightFitting';
import { metres } from '../scale';
import { addCandle, CANDLE, flame } from './candles';
import { box, Parts, turned } from './parts';

export function nightLight(library: MaterialLibrary): THREE.Group {
  const parts = new Parts(library);
  const top = metres(NIGHT_LIGHT.stool);
  const r = metres(NIGHT_LIGHT.wide / 2);
  parts.add('Rough timber', turned([[0, top - metres(0.03)], [r * 0.96, top - metres(0.03)], [r, top - metres(0.015)], [r * 0.96, top], [0, top]], 0, 0, 0, 14));
  for (let k = 0; k < 3; k++) {
    const angle = (k / 3) * 2 * Math.PI;
    parts.add('Rough timber', box(metres(0.025), top - metres(0.02), metres(0.025), Math.cos(angle) * r * 0.7, (top - metres(0.02)) / 2, Math.sin(angle) * r * 0.7));
  }
  const at = addCandle(parts, 'Wrought iron', 0, top, 0, 1.6, metres(0.035));
  const group = parts.build('Night light');
  group.add(flame(CANDLE.flame, at));
  return group;
}

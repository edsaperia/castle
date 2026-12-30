import { createMaterialLibrary } from './materials/library';
import { createVrHall } from './vr/vrHall';

const view = createVrHall(document.querySelector<HTMLCanvasElement>('#view')!, createMaterialLibrary(1));
document.body.append(view.button);
// For checking, from the browser's console or a script.
Object.assign(window, { vrHall: view });

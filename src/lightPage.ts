import { createHallView } from './lighting/hallView';
import { createMaterialLibrary } from './materials/library';
import { createSkyControls } from './skyControls';

const controls = document.querySelector<HTMLElement>('#controls')!;
const canvas = document.querySelector<HTMLCanvasElement>('#view')!;
const view = createHallView(canvas, createMaterialLibrary(1), () => window.innerHeight - controls.getBoundingClientRect().top);
createSkyControls({ hour: 14.5, season: 'autumn', weather: 'clear' }, (sky) => view.show(sky));
// For measuring, from the browser's console or a script.
Object.assign(window, { hallView: view });

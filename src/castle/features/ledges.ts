// The ledges outside that a heist's way goes along, in stone (docs/WAYS.md). Their windows are the dressing's own, which stand
// open (`openWindow.ts`), and `src/minigames/balance/` is how they are gone along.
import { feature } from '../feature';
import { carveLedge, wallAt } from '../ledges';

export const ledges = feature({
  name: 'ledges',
  make({ ledges: own, outsideAt, takeWall }) {
    for (const ledge of own) {
      const [{ at: [ax, ay] }, { at: [bx, by] }] = ledge.ends;
      carveLedge(outsideAt([(ax + bx) / 2, (ay + by) / 2]), ledge);
      takeWall(wallAt(ledge));
    }
  },
});

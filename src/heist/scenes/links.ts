// What is drawn by hand round somebody on the plan: a ring, and the bars of a cell. In the page's pixels.
import type { OnPicture } from './table';

/** A ring by hand: it goes a little more than all the way round. `isFlat`: it lies on the table, and is seen aslant. */
export function drawRing(pen: CanvasRenderingContext2D, [x, y]: OnPicture, radius: number, ink: string, thick: number, share: number, flat = 0.8) {
  if (share <= 0) return;
  pen.beginPath();
  for (let k = 0; k <= Math.max(2, Math.round(34 * share)); k++) {
    const [a, r] = [-1.2 + (k / 30) * 2 * Math.PI, radius * (1 + 0.004 * k)];
    pen[k ? 'lineTo' : 'moveTo'](x + r * Math.cos(a), y + r * Math.sin(a) * flat);
  }
  for (const [colour, wide] of [['#10233f', 2.2], [ink, 1]] as const) {
    [pen.strokeStyle, pen.lineWidth, pen.globalAlpha] = [colour, thick * wide, colour === ink ? 1 : 0.55];
    pen.stroke();
  }
}

/** Bars before whoever is in a cell, one after another: `size` is how high they stand. */
export function drawBars(pen: CanvasRenderingContext2D, [x, y]: OnPicture, size: number, share: number) {
  const bars = 4;
  for (const [colour, wide] of [['#0c1a30', 0.09], ['#dbe9f5', 0.045]] as const) {
    [pen.strokeStyle, pen.lineWidth, pen.globalAlpha] = [colour, size * wide, 1];
    for (let i = 0; i < bars + 2; i++) {
      const part = Math.min(1, share * (bars + 2) - i);
      if (part <= 0) break;
      const [left, top, foot] = [x - size * 0.4, y - size * 0.92, y + size * 0.16];
      pen.beginPath();
      if (i < bars) {
        const own = left + (size * 0.8 * i) / (bars - 1);
        pen.moveTo(own, top + size * 0.02 * Math.sin(i * 3)); pen.lineTo(own, top + (foot - top) * part);
      } else {
        const own = i === bars ? top + size * 0.1 : foot - size * 0.1;
        pen.moveTo(left - size * 0.05, own); pen.lineTo(left - size * 0.05 + size * 0.9 * part, own);
      }
      pen.stroke();
    }
  }
}

/** A colour as 0xrrggbb (sRGB, as in CSS). */
export type Colour = number;

/** `a` when t is 0, `b` when t is 1. */
export function mixColours(a: Colour, b: Colour, t: number): Colour {
  const channel = (shift: number) => {
    const [from, to] = [(a >> shift) & 255, (b >> shift) & 255];
    return Math.round(from + (to - from) * t) << shift;
  };
  return channel(16) | channel(8) | channel(0);
}

/** 0 up to `from`, 1 beyond `to`, and an even curve between. */
export function smoothStep(from: number, to: number, value: number): number {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

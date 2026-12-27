// What is heard of a thing that rocks or falls, piece by piece, with sounds that there are already until it has its own.
import type { HeardAt } from '../sounds/ears';
import type { ClatterEvent } from './clatter';
import type { FallKind } from './kinds';

export function heardOf({ kind, at, shape, hard = 0 }: ClatterEvent, of: FallKind): HeardAt[] {
  const one = (name: HeardAt['name'], loud: number, pitch: number): HeardAt => ({ name, loud, pitch, at, near: 5 });
  if (kind === 'rocks') return [one('hook bites', 0.25 + 0.3 * hard, of === 'vase' ? 1.6 : 1.1)];
  if (kind !== 'lands') return [];
  const loud = 0.4 + hard;
  if (shape === 'vase') return [one('hook bites', 1.6, 1.9), one('bolt on stone', 1.5, 1.5)];
  if (shape === 'shard' || shape === 'candle') return [one('claws', loud, 1.6)];
  if (shape === 'pedestal' || shape === 'stool') return [one('bolt in a target', loud * 1.4, 0.7)];
  return [one('hook bites', loud * 1.5, shape === 'lid' || shape === 'pan' ? 1.3 : shape === 'helmet' ? 0.8 : 0.95)];
}

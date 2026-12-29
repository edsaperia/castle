// What is heard of a thing that rocks or falls, piece by piece.
import type { HeardAt } from '../sounds/ears';
import type { ClatterEvent } from './clatter';
import type { FallKind } from './kinds';

/** Heard as loud as this for so far round, 10 m. */
const NEAR = 5;

export function heardOf({ kind, at, shape, hard = 0 }: ClatterEvent, of: FallKind): HeardAt[] {
  const one = (name: HeardAt['name'], loud: number, pitch = 1): HeardAt => ({ name, loud, pitch, at, near: NEAR });
  if (kind === 'rocks') return [one(of === 'vase' || of === 'flowers' || of === 'statue' || of === 'beast' ? 'vase chinks' : 'armour clinks', 0.5 + 0.5 * hard, of === 'armour' ? 0.9 : of === 'churn' ? 0.55 : of === 'pails' ? 1.5 : of === 'flowers' ? 0.75 : of === 'statue' || of === 'beast' ? 0.55 : 1.15)];
  if (kind !== 'lands') return [];
  const loud = 0.35 + 0.65 * hard;
  switch (shape) {
    case 'vase': return [one('vase breaks', 1)];
    case 'flower pot': return [one('vase breaks', 1, 0.75)];
    case 'pot shard': return hard > 0.25 ? [one('vase chinks', 0.6 * loud, 0.85)] : [];
    case 'petal': case 'plant': case 'earth': return [];
    case 'shard': return hard > 0.25 ? [one('vase chinks', 0.6 * loud, 1.2)] : [];
    case 'candle': return [one('claws', loud, 0.8)];
    case 'statue': case 'beast': return [one('bolt in a target', loud, 0.5)];
    case 'statue head': case 'beast head': return [one('bolt in a target', loud, 0.65)];
    case 'pedestal': case 'stool': return [one('bolt in a target', loud, 0.7)];
    case 'churn': return [one('churn lands', loud)];
    case 'churn lid': return [one('lid rings', loud, 0.7)];
    case 'pail': return [one('pail lands', loud)];
    case 'dasher': case 'broom': return [one('bolt in a target', loud * 0.6, 1.5)];
    case 'lid': case 'shield': return [one('lid rings', loud, shape === 'lid' ? 1.15 : 0.85)];
    case 'pan': return [one(hard > 0.5 ? 'armour lands' : 'lid rings', loud, 1.2)];
    default: return [one('armour lands', loud, shape === 'helmet' ? 1.1 : shape === 'breastplate' ? 0.8 : shape === 'tall candlestick' ? 1.35 : 1)];
  }
}

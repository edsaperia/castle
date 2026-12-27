/** Makes samples as loud as asked, in decibels, by their highest point or by their average. */
export function levelled(samples: Float32Array, level: number, by: 'peak' | 'average'): Float32Array {
  let size = 0;
  for (const x of samples) size = by === 'peak' ? Math.max(size, Math.abs(x)) : size + x * x;
  if (by === 'average') size = Math.sqrt(size / samples.length);
  const scale = size ? 10 ** (level / 20) / size : 0;
  return samples.map((x) => x * scale);
}

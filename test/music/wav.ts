/** Samples as a 16-bit WAV file. */
export function wav(channels: readonly Float32Array[], rate: number): Buffer {
  const [count, length] = [channels.length, channels[0].length];
  const out = Buffer.alloc(44 + length * count * 2);
  out.write('RIFF', 0); out.writeUInt32LE(out.length - 8, 4); out.write('WAVEfmt ', 8); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20);
  out.writeUInt16LE(count, 22); out.writeUInt32LE(rate, 24); out.writeUInt32LE(rate * count * 2, 28); out.writeUInt16LE(count * 2, 32); out.writeUInt16LE(16, 34);
  out.write('data', 36); out.writeUInt32LE(length * count * 2, 40);
  for (let k = 0; k < length; k++) channels.forEach((samples, c) => out.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[k])) * 32767), 44 + (k * count + c) * 2));
  return out;
}

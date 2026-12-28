// The painted cloth of an animal's file, read by the browser before anybody is drawn in it: until it is, a hood would be white.
const read = new WeakMap<Uint8Array, ImageBitmap | Promise<ImageBitmap | undefined>>();

/** Reads one, once. Undefined where there is nothing to read it with, as in a test, or it cannot be read. */
export async function readPainted(picture: Uint8Array): Promise<ImageBitmap | undefined> {
  if (typeof createImageBitmap !== 'function') return undefined;
  if (!read.has(picture)) {
    read.set(picture, createImageBitmap(new Blob([picture as BlobPart], { type: 'image/png' })).then((image) => {
      read.set(picture, image);
      return image;
    }, () => undefined));
  }
  return read.get(picture)!;
}

/** It, if it has been read already. */
export function paintedNow(picture: Uint8Array): ImageBitmap | undefined {
  const known = read.get(picture);
  return known instanceof Promise ? undefined : known;
}

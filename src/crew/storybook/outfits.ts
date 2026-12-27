// What the storybook crew wear, from threadbare to finery: five outfits on the same bodies and bones, made by
// art/storybook/outfits.py. The second is in an animal's own file, with its clips. Each of the others is a file with no clips,
// fetched only when it is worn, which takes them from the first (docs/CREW.md, *Outfits*).
import { readModel, type Model } from './readModel';

export type Outfit = 1 | 2 | 3 | 4 | 5;
/** The one in the animal's own file. */
export const OWN_OUTFIT: Outfit = 2;

const FILES = import.meta.glob<string>('./outfits/*.glb', { eager: true, import: 'default', query: '?url' });

/** Where an animal's outfit is, or undefined for its own, and for one that is not made yet. */
export const outfitFile = (who: string, outfit: Outfit): string | undefined => FILES[`./outfits/${who}${outfit}.glb`];

/** An animal in another outfit, moving as it does in its own. */
export function dressed(own: Model, file: ArrayBuffer): Model {
  const other = readModel(file);
  // It may have bones more, after the animal's own, such as a hat's: no clip moves them.
  if (own.bones.some(({ name }, i) => other.bones[i]?.name !== name)) throw new Error('The outfit is for other bones.');
  return { ...other, clips: own.clips };
}

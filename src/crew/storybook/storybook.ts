// The storybook crew (Ed's crew, issue #107): their shapes and clips are made by the scripts of art/storybook/, with faces that act.
// Each is its plain animal with a model file. Until the file is here, and if it never comes, the plain one is drawn in its
// place, with the same name and bones for whoever poses it.
import type { Animal } from '../animal';
import { BAT } from '../bat';
import { DACHSHUND } from '../dachshund';
import { FOX } from '../fox';
import { MOUSE } from '../mouse';
import { outfitFile } from './outfits';
import { GRAND, NERVOUS, VAIN, WEARY, type Temper } from './performer';
import { modelSource } from './source';

function storybook(plain: Animal, url: URL, temper: Temper): Animal {
  const model = modelSource(url.href, (outfit) => outfitFile(plain.name, outfit));
  return { ...plain, model, habits: { ...plain.habits, temper, clips: () => model.model?.clips } };
}

export const STORYBOOK_FOX = storybook(FOX, new URL('./fox.glb', import.meta.url), VAIN);
export const STORYBOOK_MOUSE = storybook(MOUSE, new URL('./mouse.glb', import.meta.url), NERVOUS);
export const STORYBOOK_BAT = storybook(BAT, new URL('./bat.glb', import.meta.url), GRAND);
export const STORYBOOK_DACHSHUND = storybook(DACHSHUND, new URL('./dachshund.glb', import.meta.url), WEARY);

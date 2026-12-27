// The storybook fox (Ed's crew, issue #107): its shape and clips made by the scripts of art/storybook/, with a face that acts. Until its file
// is here, and if it never comes, the fox of `fox.ts` is drawn in its place, with the same name and bones for whoever poses it.
import type { Animal } from '../animal';
import { FOX } from '../fox';
import { modelSource } from './source';

const model = modelSource(new URL('./fox.glb', import.meta.url).href);

export const STORYBOOK_FOX: Animal = { ...FOX, model, habits: { ...FOX.habits, clips: () => model.model?.clips } };

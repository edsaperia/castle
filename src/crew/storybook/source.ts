// An animal's file, fetched once when it is first wanted and kept for everyone who draws it, and its outfits' files likewise.
import { dressed, OWN_OUTFIT, type Outfit } from './outfits';
import { readModel, type Model } from './readModel';

export interface ModelSource {
  /** It in what it wears, once that is here. */
  readonly model: Model | undefined;
  /** Fetches it, the first time. Undefined if it cannot be had: whoever asks goes on with what they have. With only its outfit missing, it comes in its own. */
  load(): Promise<Model | undefined>;
  /** Gives it its file, or an outfit's, where there is nowhere to fetch it from, as in a test. */
  give(file: ArrayBuffer, outfit?: Outfit): Model;
  /** What it wears from now on: whoever is drawn already stays as they are. */
  wear(outfit: Outfit): void;
}

export function modelSource(url: string, outfitAt: (outfit: Outfit) => string | undefined = () => undefined): ModelSource {
  const files = new Map<string, Promise<ArrayBuffer | undefined>>();
  const models = new Map<Outfit, Model>();
  /** Those whose files could not be had, for which its own is drawn. */
  const missing = new Set<Outfit>();
  let worn: Outfit = OWN_OUTFIT;

  const fetched = (from: string, instead: string) => {
    if (!files.has(from)) files.set(from, fetch(from).then((answer) => {
      if (!answer.ok) throw new Error(`${answer.status}`);
      return answer.arrayBuffer();
    }).catch((error: unknown) => {
      // The next to ask tries again.
      files.delete(from);
      console.warn(`The model ${from} cannot be fetched, so ${instead} is drawn. ${(error as Error).message}`);
      return undefined;
    }));
    return files.get(from)!;
  };
  async function own() {
    if (!models.has(OWN_OUTFIT)) {
      const file = await fetched(url, 'its plain figure');
      if (file && !models.has(OWN_OUTFIT)) models.set(OWN_OUTFIT, readModel(file));
      files.delete(url);
    }
    return models.get(OWN_OUTFIT);
  }

  const now = (outfit: Outfit) => models.get(outfit) ?? (missing.has(outfit) ? models.get(OWN_OUTFIT) : undefined);
  return {
    get model() { return now(worn); },
    give(file, outfit = OWN_OUTFIT) {
      const model = outfit === OWN_OUTFIT ? readModel(file) : dressed(models.get(OWN_OUTFIT)!, file);
      models.set(outfit, model);
      return model;
    },
    wear(outfit) { worn = outfitAt(outfit) ? outfit : OWN_OUTFIT; },
    async load() {
      const outfit = worn;
      if (models.has(outfit)) return models.get(outfit);
      const from = outfitAt(outfit);
      const [first, file] = await Promise.all([own(), from ? fetched(from, 'the animal in its own clothes') : undefined]);
      if (!first || !from || models.has(outfit)) return models.get(outfit);
      if (file) {
        models.set(outfit, dressed(first, file));
        missing.delete(outfit);
      } else missing.add(outfit);
      files.delete(from);
      return now(outfit);
    },
  };
}

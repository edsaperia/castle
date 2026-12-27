// An animal's file, fetched once when it is first wanted and kept for everyone who draws it.
import { readModel, type Model } from './readModel';

export interface ModelSource {
  /** Once it is here. */
  readonly model: Model | undefined;
  /** Fetches it, the first time. Undefined if it cannot be had: whoever asks goes on with what they have. */
  load(): Promise<Model | undefined>;
  /** Gives it its file, where there is nowhere to fetch it from, as in a test. */
  give(file: ArrayBuffer): Model;
}

export function modelSource(url: string): ModelSource {
  let model: Model | undefined;
  let coming: Promise<Model | undefined> | undefined;
  return {
    get model() { return model; },
    give: (file) => (model = readModel(file)),
    load() {
      if (model) return Promise.resolve(model);
      return coming ??= fetch(url).then(async (answer) => {
        if (!answer.ok) throw new Error(`${answer.status}`);
        return model ??= readModel(await answer.arrayBuffer());
      }).catch((error: unknown) => {
        // The next to ask tries again.
        coming = undefined;
        if (!model) console.warn(`The model ${url} cannot be fetched, so its plain figure is drawn. ${(error as Error).message}`);
        return model;
      });
    },
  };
}

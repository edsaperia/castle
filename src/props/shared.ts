import type { MaterialLibrary } from '../materials/library';

const kept = new WeakMap<MaterialLibrary, Map<string, unknown>>();

/**
 * Something dear to make, such as a sheet of glazing, made once for each library and then shared by every prop that
 * asks for it by the same name.
 */
export function shared<T>(library: MaterialLibrary, name: string, make: () => T): T {
  let own = kept.get(library);
  if (!own) kept.set(library, own = new Map());
  if (!own.has(name)) own.set(name, make());
  return own.get(name) as T;
}

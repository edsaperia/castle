// The look the textures are painted in, and the page's choice of it (Ed, 2026-12-26: "Try a much more painterly
// texture style on everything"). It is a trial, so it can be switched: in the castle's cog, or by `?style=painterly`.
// What a thread paints follows `paintStyle()`, which each thread is told before it paints (docs/STYLE.md).

export const STYLES = ['painterly', 'before'] as const;
export type Style = (typeof STYLES)[number];

/** What a device that has chosen nothing, and an address that says nothing, gets. Ed chooses it. */
export const DEFAULT_STYLE: Style = 'before';

/** The words for each, in the cog. */
export const STYLE_NAMES: Record<Style, string> = { painterly: 'Painterly', before: 'As before' };

/** Where the device remembers its choice. */
export const STYLE_KEPT = 'castle style';

const isStyle = (value: unknown): value is Style => STYLES.includes(value as Style);

let current: Style = DEFAULT_STYLE;

/** The style this thread paints in. */
export const paintStyle = (): Style => current;

/** Sets the style this thread paints in, from here on. */
export function setPaintStyle(style: Style): void {
  if (!isStyle(style)) throw new Error(`There is no style called “${String(style)}”.`);
  current = style;
}

/** What a page's address asks for, if it names a style it knows. */
export function styleInAddress(search: string): Style | undefined {
  const asked = new URLSearchParams(search).get('style');
  return isStyle(asked) ? asked : undefined;
}

/** Somewhere a choice is kept: `localStorage`, or nothing in a browser that keeps nothing. */
export type Keeper = Pick<Storage, 'getItem' | 'setItem'> | undefined;

/** The style to paint in: the address's first, then the device's own choice, then the default. */
export function chooseStyle(search: string, kept: Keeper): Style {
  const inAddress = styleInAddress(search);
  if (inAddress) return inAddress;
  try {
    const own = kept?.getItem(STYLE_KEPT);
    return isStyle(own) ? own : DEFAULT_STYLE;
  } catch {
    return DEFAULT_STYLE;
  }
}

/** Remembers a choice on the device. A browser that keeps nothing forgets it at the end of the visit. */
export function keepStyle(style: Style, kept: Keeper): void {
  try { kept?.setItem(STYLE_KEPT, style); } catch { /* It lasts for this visit. */ }
}

/** The address without a style, for once the device has chosen one: the address would otherwise outrank the choice. */
export function addressWithoutStyle(search: string): string {
  const address = new URLSearchParams(search);
  address.delete('style');
  const words = address.toString();
  return words ? `?${words}` : '';
}

/** The local storage of the page, if it has one it may use. */
export function pageKeeper(): Keeper {
  try { return typeof localStorage === 'undefined' ? undefined : localStorage; } catch { return undefined; }
}

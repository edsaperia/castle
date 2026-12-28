// Something shut giving a little as it is pushed at (shutPush.ts), for its drawing to find: the page sets it and the
// `shutGive` feature puffs dust there, each knowing nothing else of the other. Plain data.

export interface ShutGive {
  readonly dressed: object;
  /** On its face before whoever pushed, at chest height; the way it faces them, in the drawing's x and z; and the top of it. */
  readonly at: { readonly x: number; readonly y: number; readonly z: number };
  readonly toward: { readonly x: number; readonly z: number };
  readonly top: number;
  /** One more for each give, so that each is seen once. */
  readonly count: number;
}
let current: ShutGive | undefined;
export const setShutGive = (give: Omit<ShutGive, 'count'>): void => { current = { ...give, count: (current?.count ?? 0) + 1 }; };
export const shutGiveIn = (dressed: object): ShutGive | undefined => (current?.dressed === dressed ? current : undefined);

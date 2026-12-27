/** What the whole mix is turned up or down by, so that all the themes come out about as loud as each other, with room above. */
export const MASTER = 0.7;

export const fromDecibels = (db: number): number => 10 ** (db / 20);

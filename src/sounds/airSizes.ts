// How the tavern's air is made: what `airWorker.ts` makes and `tavernAir.ts` plays.

export interface AirMade { readonly fire: Float32Array<ArrayBuffer>; readonly voices: Float32Array<ArrayBuffer>; readonly puff: Float32Array<ArrayBuffer>; readonly cough: Float32Array<ArrayBuffer> }
/** Each at the least sampling rate that holds all it has. */
export const AIR_RATES = { fire: 24000, voices: 12000, puff: 24000, cough: 16000 } as const;
/** How long each goes before it comes round, in seconds. They differ, so that together they never do. */
export const AIR_SECONDS = { fire: 17, voices: 23 } as const;

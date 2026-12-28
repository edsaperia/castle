// Sizes of a mill's wheel that more than its drawing goes by, in grid units.
/** How broad the wheel is across its rims, where its outer bearing is, and how far its axle goes in through the wall. */
export const WHEEL = { broad: 0.55, bearing: 0.55, inwards: 1.4, paddles: 18 } as const;
/** Its paddles: how far their middles are from the axle, and how long they are, as shares of its radius, and how much broader than the rims. */
export const PADDLES = { middle: 0.865, long: 0.27, wider: 0.1 } as const;

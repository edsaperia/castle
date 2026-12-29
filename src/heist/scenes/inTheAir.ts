// What Fox says on the way from the tavern's table to the castle's wall, in the air.

/** On the way from the tavern, where it is always night, to a castle that is robbed by day. */
export const NEXT_DAY = 'Tomorrow, then, by daylight.';
/** What is first, where there is a wall to climb: Ed's own. */
export const OVER_THE_WALL_FIRST = 'First, I’ll scale the wall.';
/** That it is another day, and what is first. */
export const inTheAir = (isDay: boolean, hasWall: boolean): string => [...(isDay ? [NEXT_DAY] : []), ...(hasWall ? [OVER_THE_WALL_FIRST] : [])].join(' ');

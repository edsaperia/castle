import type { Plan, PlanLink } from './plan';

/**
 * What a plan has besides its beats that tells of a beat by its number, once a beat has been put in and `moved` says where
 * each is now: its links' doors, keys, dark rooms and windows, the rope that is left, and the places that two of them come to. Whoever adds
 * another such number adds it here.
 */
export function renumbered(plan: Plan, moved: (beat: number) => number): Partial<Pick<Plan, 'doors' | 'keys' | 'darks' | 'windows' | 'rope' | 'places'>> {
  const own = <T extends { by: number; for: number }>(one: T): T => ({ ...one, by: moved(one.by), for: moved(one.for) });
  return {
    ...(plan.doors && { doors: plan.doors.map(own) }),
    ...(plan.keys && { keys: plan.keys.map((key) => ({ ...key, hands: key.hands.map((one) => ({ ...one, beat: moved(one.beat) })) })) }),
    ...(plan.darks && { darks: plan.darks.map(own) }),
    ...(plan.windows && { windows: plan.windows.map(own) }),
    ...(plan.rope && { rope: own(plan.rope) }),
    ...(plan.places && { places: plan.places.map((place) => ({ ...place, by: place.by.map((one) => ({ ...one, beat: moved(one.beat) })), ...(place.overlooked && { overlooked: { ...place.overlooked, beat: moved(place.overlooked.beat) } }) })) }),
  };
}

/** A beat's links, each to the beat it was to. */
export const relinked = (links: readonly PlanLink[], moved: (beat: number) => number): PlanLink[] => links.map((link) => ({ ...link, beat: moved(link.beat) }));

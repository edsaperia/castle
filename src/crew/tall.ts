// How tall each of the crew stands, ears and all, for whoever has to look at them. Plain numbers.
import { metres } from '../scale';

/** As their model files have them (`art/storybook/`). */
export const TALL = { fox: metres(1.86), bat: metres(1.67), dachshund: metres(1.34), mouse: metres(1.23) } as const;

/** By an animal's name; one that is not known is as tall as the fox. */
export const tallOf = (name: string): number => (TALL as Readonly<Record<string, number>>)[name] ?? TALL.fox;

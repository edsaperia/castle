// Which site this page belongs to: the build gives it that one alone, as text (vite.config.ts).
import type { Site } from './sites';

export const SITE = JSON.parse(import.meta.env.VITE_SITE) as Site;

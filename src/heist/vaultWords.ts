// What is said of a castle's vault, by what opens it: at the table, as its scene begins (vault.ts), at the great door while it
// is shut and once it opens, and to whoever has missed it.
import type { StrongroomOpener } from '../recipe/recipe';

export interface VaultLines { readonly table: string; readonly told: string; readonly waits: string; readonly open: string; readonly missed: string }

export const VAULT_LINES: Readonly<Record<StrongroomOpener, VaultLines>> = {
  clock: {
    table: 'The vault is last. It will open when the clock strikes twelve, and shut when it stops.',
    told: 'The vault opens when the clock strikes twelve. We’ll be there.',
    waits: 'Any moment now. It opens as the clock strikes.',
    open: 'That’s twelve. In, before it stops.',
    missed: 'It’s shut again. It opens at the next quarter.',
  },
};
/** Every line of it that can be said, for whoever records them. */
export const everyVaultLine = (): string[] => Object.values(VAULT_LINES).flatMap((own) => Object.values(own));

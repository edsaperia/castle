// What is said of a castle's vault, by what opens it: at the table, as its scene begins (vault.ts), at the great door while it
// is shut and once it opens, and to whoever has missed it.
import type { VaultInHeists } from '../recipe/recipe';

export interface VaultLines { readonly table: string; readonly told: string; readonly waits: string; readonly open: string; /** Where it shuts again. */ readonly missed?: string }

export const VAULT_LINES: Readonly<Record<VaultInHeists, VaultLines>> = {
  clock: {
    table: 'The vault is last. It will open when the clock strikes twelve, and shut when it stops.',
    told: 'The vault opens when the clock strikes twelve. We’ll be there.',
    waits: 'Any moment now. It opens as the clock strikes.',
    open: 'That’s twelve. In, before it stops.',
    missed: 'It’s shut again. It opens at the next quarter.',
  },
  mill: {
    table: 'The vault is last. The river stands before it, until the mill is stopped.',
    told: 'The mill is stopped, and the river has run off. Down to the vault.',
    waits: 'The last of the river is running off. Then it opens.',
    open: 'It’s open. And we’re not even wet.',
  },
};
/** Every line of it that can be said, for whoever records them. */
export const everyVaultLine = (): string[] => Object.values(VAULT_LINES).flatMap((own) => Object.values(own) as string[]);

// What is said of a castle's vault in its last scene (vault.ts): as it begins, at the great door while it is shut and once
// it opens, and to whoever has missed it.
export const VAULT_LINES = {
  told: 'The vault opens when the clock strikes twelve. We’ll be there.',
  waits: 'Any moment now. It opens as the clock strikes.',
  open: 'That’s twelve. In, before it stops.',
  missed: 'It’s shut again. It opens at the next quarter.',
} as const;
/** Every line of it that can be said, for whoever records them. */
export const everyVaultLine = (): string[] => Object.values(VAULT_LINES);

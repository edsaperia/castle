// Copies text to the clipboard, or shows it to be copied by hand where the browser will not.

export interface CopyBox {
  /** To be called at once when something is pressed: an iPhone copies only then. Says whether it was copied. */
  copy(text: string): Promise<boolean>;
}

/** `box` is hidden, and holds a text area for the text and a button that closes it. */
export function createCopyBox(box: HTMLElement): CopyBox {
  const [area, close] = [box.querySelector('textarea')!, box.querySelector('button')!];
  close.addEventListener('click', () => { box.hidden = true; });
  return {
    async copy(text) {
      try {
        // Not there at all on a page without https.
        await navigator.clipboard.writeText(text);
        box.hidden = true;
        return true;
      } catch {
        box.hidden = false;
        area.value = text;
        area.focus();
        area.select();
        // An iPhone selects only this way.
        area.setSelectionRange(0, text.length);
        const isCopied = document.execCommand('copy');
        if (isCopied) box.hidden = true;
        return isCopied;
      }
    },
  };
}

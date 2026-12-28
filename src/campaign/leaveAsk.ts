// The question before a heist under way is left, in the cog's panel: for the map, and for a new castle (#397).

/** What is lost by leaving now, if anything, and the way back to it. */
export interface UnderWay {
  isRunning(): boolean;
  /** Closes the panel. */
  stay(): void;
}

/** Told to the cog's panel as it closes: a question asked there is put away. */
export const PANEL_CLOSED = 'panel closed';

/** Has a button of the panel ask first while a heist is under way, in its own place, for nothing of the heist is kept. With none, it acts at once. */
export function asksFirst(panel: HTMLElement, button: HTMLButtonElement, { isRunning, stay }: UnderWay, leave: () => void): void {
  const [ask, says] = [document.createElement('div'), document.createElement('p')];
  ask.className = 'leave-ask';
  ask.dataset.for = button.id;
  says.textContent = 'The heist is not over. Leave now, and nothing is kept of it.';
  const answer = (words: string, act: () => void) => {
    const one = document.createElement('button');
    one.type = 'button';
    one.textContent = words;
    // The keyboard goes back to the walk.
    one.addEventListener('click', () => { one.blur(); stay(); act(); });
    return one;
  };
  const back = answer('Stay', () => {});
  ask.append(says, back, answer('Leave the heist', leave));
  const show = (isAsked: boolean) => { [button.hidden, ask.hidden] = [isAsked, !isAsked]; };
  show(false);
  button.addEventListener('click', () => {
    button.blur();
    if (!isRunning()) {
      stay();
      return leave();
    }
    // One question at a time.
    panel.dispatchEvent(new Event(PANEL_CLOSED));
    show(true);
    back.focus();
  });
  panel.addEventListener(PANEL_CLOSED, () => show(false));
  button.after(ask);
}

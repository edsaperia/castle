// For the browser checks: whoever is played does what there is to do where they stand, as a player does (docs/DEEDS.md). A
// deed is offered to them by the page; they turn to its thing, and once its button is there, press it, hold it or drag it
// where it is, with a pointer's own events on whatever is drawn at that place. A button that is not there, or that something
// covers, is not pressed; and there is no other way past.
type Page = any;

/** Before the page is opened: from then on, on every page that it goes to. Not in a minigame, which has players of its own; nor a jump, a crouch or Bat's wings, which a check asks for itself. */
export const pressDeeds = (page: Page): Promise<void> => page.addInitScript(() => {
  let [id, waits, turned] = ['', 0, 0];
  let act: (() => boolean) | undefined;
  const point = (type: string, on: Element, x: number, y: number) => on.dispatchEvent(new PointerEvent(type, { pointerId: 77, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, button: type === 'pointermove' ? -1 : 0, buttons: type === 'pointerup' ? 0 : 1 }));
  /** Down on it, and what follows in the next pictures: along its line for one that is dragged; and let go. Whether that is all. */
  function press(button: HTMLElement): (() => boolean) | undefined {
    const box = button.getBoundingClientRect();
    const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
    if (document.elementFromPoint(x, y)?.closest('.deed') !== button) return undefined;
    const [long, way] = ['--long', '--goes'].map((name) => parseFloat(button.style.getPropertyValue(name)) || 0);
    const isDragged = button.classList.contains('has-line');
    // The page of an upright phone is turned a quarter.
    const turn = matchMedia('(pointer: coarse) and (orientation: portrait)').matches ? Math.PI / 2 : 0;
    point('pointerdown', button, x, y);
    let step = 0;
    return () => {
      step++;
      const far = isDragged ? long * Math.min(1, step / 5) : 0;
      const at = [x + Math.cos(way + turn) * far, y + Math.sin(way + turn) * far] as const;
      const on = document.elementFromPoint(...at) ?? document.body;
      const isOver = step > (isDragged ? 7 : 2);
      point(isOver ? 'pointerup' : 'pointermove', on, ...at);
      return isOver;
    };
  }
  const look = () => {
    requestAnimationFrame(look);
    const checks = (window as any).castleChecks;
    if (!checks?.deeds) return;
    if (act) {
      if (act()) act = undefined;
      return;
    }
    if (checks.minigames.isPlaying || checks.scenes.isPlaying) return;
    // What is done with the paws.
    const one = checks.deeds().find(({ deed }: any) => deed.key === 'KeyE' && typeof deed.at === 'object' && (deed.far ?? 0) <= 1);
    if (!one) return void (id = '');
    if (one.deed.id !== id) [id, waits, turned] = [one.deed.id, 0, 0];
    // It comes up small, and is there in a moment.
    const button = one.isShown ? [...document.querySelectorAll<HTMLElement>('.deed.is-there')].find(({ dataset }) => dataset.deed === id) : undefined;
    if (button) return void (act = press(button));
    // Turned to it, and then, if it is not to be seen from there, a little to either side.
    if (waits++ % 12 > 0) return;
    const { x, y, z } = checks.player();
    const yaw = Math.atan2(x - one.deed.at.x, z - one.deed.at.z) + [0, 0.5, -0.5, 1, -1][turned++ % 5];
    checks.placePlayer(x, y + 0.02, z, yaw);
  };
  requestAnimationFrame(look);
});

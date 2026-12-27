// Plays the shot that is under way in the castle's page to its end, well, through what the stick and the button ask for:
// for the browser checks. It turns the bow to each mark, over it by the bolt's fall, and lets go when it would hit.
interface Page { evaluate(act: () => void): Promise<void> }

export const playShotOut = (page: Page): Promise<void> => page.evaluate(() => {
  const { playing } = (window as any).castleChecks.minigames;
  const { run } = playing;
  const tick = playing.tick;
  let heldFor = 0;
  playing.tick = (seconds: number) => {
    const mark = run.hitAt.findIndex((at: number | undefined) => at === undefined);
    const asked = { right: 0, up: 0, press: false, isHeld: false };
    if (mark >= 0) {
      const [at, from] = [run.middle(mark), run.camera];
      const [dx, dz] = [at.x - from.x, at.z - from.z];
      // 55 m/s, in grid units of 2 m, and what falls falls 4.9 m in its first second.
      const flight = Math.hypot(dx, dz) / 27.5;
      const dy = at.y + 2.45 * flight * flight - from.y;
      const side = Math.atan2(Math.sin(Math.atan2(-dx, -dz) - run.yaw), Math.cos(Math.atan2(-dx, -dz) - run.yaw));
      const up = Math.atan2(dy, Math.hypot(dx, dz)) - run.pitch;
      const gap = Math.hypot(side, up) || 1;
      const push = Math.min(1, gap / 0.04);
      const isThere = run.range.round <= 3 ? run.isOn : gap < 0.008;
      heldFor = run.winding === 0 && gap < 0.1 && !(heldFor > 0.5 && isThere) ? heldFor + seconds : 0;
      Object.assign(asked, { right: (-side / gap) * push, up: (up / gap) * push, isHeld: heldFor > 0 });
    }
    tick.call(playing, seconds, asked);
  };
});

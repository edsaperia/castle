// Plays the drop on the page by a script, through the same stick and button as a thumb's, which is on whom it is for, for the browser checks: it steers
// in the picture towards whoever the thing is for, and lets go when the mark is green.
export const playDropOut = (page: { evaluate(script: () => void): Promise<void> }): Promise<void> => page.evaluate(() => {
  const { playing } = (window as any).castleChecks.minigames;
  const { run } = playing;
  const tick = playing.tick;
  let green = 0;
  playing.tick = (seconds: number) => {
    const { mark, held, drop, guards } = run;
    let [right, up] = [0, 0];
    if (mark) {
      const all = held.for === 'friend' ? [drop.friend] : guards.filter((one: any) => one.downAt === undefined).map((one: any) => one.will);
      const [dx, dz] = all.map((at: any) => [at.x - mark.x, at.z - mark.z]).sort((a: number[], b: number[]) => Math.hypot(...a) - Math.hypot(...b))[0];
      const { yaw } = drop.seat;
      if (Math.hypot(dx, dz) < 4) [right, up] = [dx * Math.cos(yaw) - dz * Math.sin(yaw), -dx * Math.sin(yaw) - dz * Math.cos(yaw)].map((one) => Math.max(-1, Math.min(1, one * 1.5)));
    }
    green = mark?.isOn ? green + seconds : 0;
    tick.call(playing, seconds, { right, up, press: false, isHeld: false, ...(green > 0.12 && run.deeds.length && { deeds: new Map([[run.deeds[0].id, { isPressed: true }]]) }) });
  };
});

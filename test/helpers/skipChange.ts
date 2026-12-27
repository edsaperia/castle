// For the browser checks: past whatever is shown between two scenes of a heist, or at its end (src/heist/scenes/), a shot at a time.

export const skipChange = (page: any): Promise<unknown> => page.waitForFunction(() => {
  const { scenes, heist, opening } = (window as any).castleChecks;
  // The end's plan is held until the table is there.
  if (opening.stage === 'home') return true;
  if (scenes.isPlaying) scenes.skip();
  return !scenes.isPlaying && !heist.isCutting;
}, null, { timeout: 90_000, polling: 300 });

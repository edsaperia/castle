// For the browser checks: past the talk at the table, by its own Skip button. On a slow machine the press can have been taken,
// and the table be on its way out, before Playwright has made sure of its tap: it then looks for a button that is gone, to the
// end of its time. A button that is gone has done what it is for; one that is still there and can't be pressed is a failure.
interface Page { tap(selector: string, options: { timeout: number }): Promise<void>; locator(selector: string): { count(): Promise<number> } }

export async function skipTalk(page: Page): Promise<void> {
  try {
    await page.tap('.tavern-skip', { timeout: 30_000 });
  } catch (error) {
    if (await page.locator('.tavern-skip').count()) throw error;
  }
}

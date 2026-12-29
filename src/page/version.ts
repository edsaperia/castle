// Which version of the game the page is, what of it is kept on the device, and the button in the cog's panel that looks for a newer one.
import { keptVersions, type rememberPageVersion } from '../offline/keptVersions';
import { checkForUpdate, type Found } from '../offline/updates';
import { element } from './element';

/** What it needs of the page. */
export interface VersionTools {
  pageVersion: ReturnType<typeof rememberPageVersion>;
  /** What of it is kept is asked again whenever the panel is opened. */
  cog: HTMLButtonElement;
}

export function createVersion({ pageVersion, cog }: VersionTools) {
  let offline = 'not known yet';
  /** The commit it was built from. A build by hand may have none. */
  const commit = String(import.meta.env.VITE_COMMIT ?? 'not deployed');
  const buildName = commit.slice(0, commit === 'not deployed' ? undefined : 7);
  async function askOffline() {
    try {
      const version = await pageVersion();
      element('#version').textContent = `Version ${version ?? 'not kept yet'}, build ${buildName}`;
      offline = await keptVersions(version);
    } catch (error) {
      element('#version').textContent = `Build ${buildName}`;
      offline = `could not be read: ${(error as Error).message}`;
    }
  }
  void askOffline();
  cog.addEventListener('click', () => void askOffline());

  const FOUND: Record<Found, string> = {
    ready: 'A new version is ready.',
    'up to date': 'Up to date.',
    offline: 'Offline: can’t check.',
    'not fetched': 'There is a new version, but it could not all be fetched. Try again.',
    'not kept': 'Can’t check here. Refresh the page for the newest version.',
  };
  const [updateButton, updateSays] = [element<HTMLButtonElement>('#update'), element('#update-says')];
  function sayOfUpdate(words: string) {
    updateSays.textContent = words;
    // On a phone the panel is taller than the screen, and the words would be below its edge.
    updateSays.scrollIntoView({ block: 'nearest' });
  }
  let isReady = false;
  updateButton.addEventListener('click', async () => {
    updateButton.blur();
    // Only ever on to a version that is all on the device.
    if (isReady) {
      location.reload();
      return;
    }
    updateButton.disabled = true;
    sayOfUpdate('Checking…');
    try {
      const found = await checkForUpdate(`${import.meta.env.BASE_URL}service-worker.js`, pageVersion, () => sayOfUpdate('Fetching the new version…'));
      sayOfUpdate(FOUND[found]);
      isReady = found === 'ready';
      if (isReady) updateButton.textContent = 'Update now';
    } catch (error) {
      console.error(error);
      sayOfUpdate(`Can’t check. ${(error as Error).message}`);
    }
    updateButton.disabled = false;
    void askOffline();
  });

  return { commit, /** What is kept of the game on this device, in words, for a report. */ get offline() { return offline; } };
}

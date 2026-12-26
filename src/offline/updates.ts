// Checks for a newer version of the site when it is asked to, and says when all of it is on the device. A page on a
// phone's home screen can stay open for days without a visit that would look for one.

/** How long a worker is given to say its version. One from before this could be asked says nothing. */
const ANSWERED_IN = 3000;

/** The version of the site that a service worker belongs to. */
export function versionOf(worker: Pick<ServiceWorker, 'postMessage'>): Promise<string | undefined> {
  const { port1, port2 } = new MessageChannel();
  return new Promise((resolve) => {
    const end = (version?: string) => {
      clearTimeout(timer);
      port1.close();
      resolve(version);
    };
    const timer = setTimeout(end, ANSWERED_IN);
    port1.onmessage = ({ data }) => end(data as string);
    worker.postMessage('version', [port2]);
  });
}

export type Found =
  /** All of a newer version is kept: a reload opens it. */
  | 'ready'
  | 'up to date'
  | 'offline'
  /** There is a newer one, but not all of it could be fetched. The one before stays. */
  | 'not fetched'
  /** The site is not kept here, or has no service worker any more. */
  | 'not kept';

/** The version that the site itself has now. Undefined if it no longer has a service worker. Fails with no connection. */
async function versionOnSite(address: string): Promise<string | undefined> {
  const served = await fetch(address, { cache: 'no-store' });
  // Anything else than a service worker, such as a hotel's sign-in page, says nothing.
  return served.ok ? /^const SITE = {"version":"(\w+)"/m.exec(await served.text())?.[1] : undefined;
}

/** Waits for a worker to have kept all its files and taken over, or to have given up: it keeps all or nothing. */
const settled = (worker: ServiceWorker) => new Promise<void>((resolve) => {
  const look = () => {
    if (worker.state !== 'activated' && worker.state !== 'redundant') return;
    worker.removeEventListener('statechange', look);
    resolve();
  };
  worker.addEventListener('statechange', look);
  look();
});

/**
 * Looks for a newer version than the page's own, and waits until all of it is on the device. `address` is the service
 * worker's, `pageVersion` says the page's version, and `onFetching` is told when there is something to wait for.
 */
export async function checkForUpdate(address: string, pageVersion: () => Promise<string | undefined>, onFetching: () => void = () => {}): Promise<Found> {
  const registration = await navigator.serviceWorker?.getRegistration();
  if (!registration) return 'not kept';
  let newest: string | undefined;
  try {
    newest = await versionOnSite(address);
  } catch {
    return 'offline';
  }
  if (!newest) return 'not kept';
  if (await pageVersion() === newest) return 'up to date';
  const isKept = async () => registration.active !== null && await versionOf(registration.active) === newest;
  if (!await isKept()) {
    onFetching();
    try {
      await registration.update();
    } catch {
      return 'not fetched';
    }
    const coming = registration.installing ?? registration.waiting;
    if (coming) await settled(coming);
    if (!await isKept()) return 'not fetched';
  }
  // On a first visit the page came from the site, and only now is it known which version that was.
  return await pageVersion() === newest ? 'up to date' : 'ready';
}

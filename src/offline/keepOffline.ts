// Every page of the built site runs this: `offlineSite.ts` puts it there.

/** Asks the browser to keep the site on the device, and to look for a newer version at each visit. */
function keepOffline() {
  const workers = navigator.serviceWorker;
  const look = async () => {
    // A page that came from a service worker does not ask for one again, or one that is removing itself would stay.
    if (!workers.controller) await workers.register(`${import.meta.env.BASE_URL}service-worker.js`);
    // Chrome looks by itself too, but it puts that off while a page is busy, as the castle's is: too long for a short visit.
    else await (await workers.getRegistration())?.update();
  };
  // With no connection there is nothing to find, and that is no error.
  const tryToLook = () => void look().catch(() => {});
  // After the page's own files, so as not to slow the visit.
  if (document.readyState === 'complete') tryToLook();
  else addEventListener('load', tryToLook);
  // Opened from the home screen, a page can stay open for weeks without another visit.
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') tryToLook(); });
  // On the home screen, ask that the copy is not thrown away when the device runs short of room.
  if (matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches) void navigator.storage?.persist?.();
}

if ('serviceWorker' in navigator) keepOffline();

# Offline, and on a phone's home screen

After one visit online, every page of the site opens with no connection, and *New castle* works as usual: castles, textures and light are all made on the device. The site can also be put on a phone's home screen, where it opens on the castle, full-screen and, on Android, sideways.

All of it is added when the site is built, by the Vite plugin in `src/offline/offlineSite.ts`. The pages' own files say nothing about it, a new page gets it without an edit, and `npm run dev` has none of it. To try it, use `npm run build` and `npm run preview`.

| File | What it does |
|---|---|
| `offlineSite.ts` | Gives each page its head, and writes the web app manifest, the icons and `service-worker.js` |
| `serviceWorker.ts` | Keeps the site on the device and answers for it |
| `keepOffline.ts` | Runs on every page: starts the service worker, and asks for a newer version at each visit |
| `keptVersions.ts` | Says which versions are kept, and which one a page is |
| `updates.ts` | Looks for a newer version when asked to, and says when all of it is on the device |
| `homeScreenIcon.ts` | Draws the icon, as a PNG |

The service worker is our own, not `vite-plugin-pwa`'s. It is short, it needs nothing downloaded, and it does two things that Workbox does not do by itself: it checks every file against its hash, and it removes itself when it is stuck.

## Versions

- **What a version is:** the service worker holds a list of every file in the built folder, each with its SHA-256. The version is the first 12 characters of the hash of that list and of the worker's own code. So it changes when any file does, and only then.
- **How a new one arrives:** each visit opens at once with the version on the device. Behind it, the browser fetches the new one, only the files that changed. The next visit or refresh opens it.
- **All or nothing:** a file that is missing, or is not the one its hash says, stops the new version from being kept. The old one stays, and the browser tries again at the next visit. So a visit in the middle of a deploy cannot leave a mixture.
- **The version before** is kept too, for a page that was already open and still asks for its files. Older ones are deleted.

## Check for updates

An app on the home screen can stay open for days without a visit that would look for a newer version. So the castle's cog shows the version, and holds a button that looks at once.

- **Version** is the kept site's, and **build** the first 7 characters of the commit it was built from. The page asks its service worker for the version as it starts, for a newer worker may take over while it is open.
- **The button** reads the site's own `service-worker.js` for its version. If that is not the page's, it asks the browser to update, and waits until the new worker has kept every file and taken over. Only then does the button turn into *Update now*, which reloads the page.
- **All or nothing** holds here too: a version that cannot all be fetched is never offered, and the old one stays.
- **Update now** starts the page afresh. Unless its address has a seed, that makes another castle.

## Nobody is left behind

The browser always fetches `service-worker.js` from the site itself, so **a faulty worker is put right by deploying a better one**. There are two ways out besides:

- **Taking offline mode out:** remove `offlineSite()` from `vite.config.ts`, or revert its pull request, and deploy. At each visit the worker looks for `service-worker.js` on the site, and if it is gone (a 404) it removes itself. The visit after that comes from the site.
- **A worker that cannot update**, on a full device for example, removes itself at the first visit more than 3 days after it first saw a newer version.

If what is kept cannot be read, the worker asks the site instead.

## Checks

- `test/offline.test.ts` builds the real site, compares the list with the built folder, and runs the built service worker against a stand-in for the browser's caches and network. It is part of `npm test`.
- `node test/browser/offline.ts [folder for screenshots]` does it in a real Chromium at the size of a phone held sideways: offline, updating, taking offline mode out, and *Check for updates* (only that with `- button` after it). It takes some two minutes, so CI does not run it. Run it after any change to `src/offline/`.

## Full screen on an iPhone

Safari on an iPhone gives a page no full screen; the home-screen app is the way to it. So there the castle's cog holds a hint in place of the *Full screen* button, until *Got it* is pressed. iPhones show the manifest's `fullscreen` as their own `standalone`, which has no browser bars.

## Known limits

- An iPhone may keep a home-screen app's files apart from Safari's. So after putting the castle on the home screen, open it from there once while online.
- An iPhone does not let a site choose which way up it opens.
- Safari may delete a site's files if it is not visited for some weeks, but not those of an app on the home screen.
- With no connection, the address must end in `/castle/`. Without the last slash, it is GitHub that sends the browser on.

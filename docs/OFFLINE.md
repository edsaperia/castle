# Offline, and on a phone's home screen

After one visit online, every page of the site opens with no connection (a campaign's tavern once it has been seen, below), and *New castle* works as usual: castles, textures and light are all made on the device. The site can also be put on a phone's home screen, where it opens on the castle, full-screen and, on Android, sideways.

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

## What is kept only once it is wanted

A campaign's taverns and the crew's outfits are half a megabyte each, and few are wanted at one time. So the service worker lists them apart (`later`, chosen by where they are in the sources: `LATER` in `offlineSite.ts`). It does not fetch them at the first visit. When a page asks for one it is fetched, checked against its hash, and kept: from then on it opens with no connection too. On a first visit the page has it before the worker is there, so a page that has shown one also asks for it to be kept (`keepTable` in `src/tavern/files.ts`). A new version takes over what was kept, if it has not changed; what has changed is fetched when it is next asked for.

## A house's walls, kept once painted

Every castle's walls are pictures painted on the threads from its house's stone: 14 of them, about 21.5 MB, taking 2.3 to 3 s of a thread's time, which they did beside the stone that everything waits for (#267). Once a page has painted them and its first castle is made, they are kept in IndexedDB (`src/castle/keptPictures.ts`). The next page with a castle of that house takes them from there and paints none: a second visit to a castle, and any castle after the first of its house. The first crew of furnishers, which used to paint what the furniture is made with as it painted the walls, is lent those at once instead.

- **What it saves,** measured on the seven campaign castles at two seeds, a second visit against the first: the castle is built 1.4 s sooner (12.4 → 11.0 s, Chromium on 4 cores). With the main thread throttled 4×, 1.1 s sooner (17.5 → 16.4 s). That throttle slows only the main thread (Chromium will not throttle workers), and the saving is the threads', so a phone, whose threads are slower too, should save more. Reading them back takes about 50 ms (200 ms throttled).
- **The rules:**
  - Kept by version: the commit the game was built from. A local build, which has none, keeps none.
  - At most 64 MB, about three houses. The house least lately used is dropped first, and another version's at once.
  - The browser may clear them. Then they are painted again, and nothing else is lost; so if anything fails.
- **The glass is not kept:** its designs come from the castle's seed, which is new at every play.

## Two sites from one repository

The same code is built for two addresses (Ed, 2026-12-27: "Can you put the game at edsaperia.github.io/heist"):

| | The castle | The heist |
|---|---|---|
| Built by | `npm run build` | `SITE=heist npm run build` |
| Address | https://edsaperia.github.io/castle/ | https://edsaperia.github.io/heist/ |
| Front page | the campaign's map ([CAMPAIGN.md](CAMPAIGN.md)); with anything after the address, the castle to walk in, and a heist by `?heist` or the cog's switch | the same map; with anything after the address, always the heist, at the tavern's table, and no switch |
| Pages | all | `index.html`, `map.html`, `heist.html`, `minigames.html` |
| Name and icon | Castle, a castle | Heist, a crown |
| Its caches begin with | `castle ` | `heist ` |
| Published by | this repository, at each push to `main` | `edsaperia/heist`, whose files are written here, in `sites/heist/` |

- **What differs** is in `src/site/sites.ts`, and nowhere else. The page knows its own site as `SITE` (`src/site/site.ts`). `SITE=heist npm run dev` works too.
- **The bare address of either** is sent on to `map.html` by one line of script at the head of `index.html` (`src/site/frontPage.ts`), before anything else is fetched (Ed, 2026-12-27: "Put the game at /castle"). `?free` asks for a castle by chance: with a heist on the heist's site, only to walk in on the castle's.
- **Everything after `?heist`** works after the heist's address: `?seed=12`, `?tavern=no` and the rest. A minigame that the address asks for is played by itself, as at the castle.
- **The commit** that *Version* and *Copy debug info* tell is this repository's, also when the other builds it: its workflow gives it as `SOURCE_COMMIT`. The heist's site also says it in `commit.txt`, by which its workflow knows whether there is anything new.
- **What they share.** Both are at `edsaperia.github.io`, so a browser keeps their things together. Each deletes, reads and answers from only the caches with its own prefix, and a prefix must never begin another. What a player has set is shared, on purpose: the controls and *Play as*, music and sounds, how hard, the campaign's stars, the cuts, the prototypes' switch, the hints read, and the minigame last chosen. The castle's own heist switch is not read or changed by the heist's site. On an iPhone, apps on the home screen may each keep their own.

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
- `test/heistSite.test.ts` builds both sites, looks for anything in the heist's that points to `/castle/`, runs both service workers over the same caches, and runs the first step of the heist's workflow. It is part of `npm test`.
- `node test/browser/heistSite.ts [folder for pictures]` serves both at one address in a real Chromium: the heist's front page and everything that must stay in it, and each site offline and updated beside the other. Two to three minutes; run it after any change to `src/offline/` or `src/site/`.
- `node test/browser/offline.ts [folder for screenshots]` does it in a real Chromium at the size of a phone held sideways: offline, updating, taking offline mode out, and *Check for updates* (only that with `- button` after it). It takes some two minutes, so Run it after any change to `src/offline/`.

## Full screen on an iPhone

Safari on an iPhone gives a page no full screen; the home-screen app is the way to it. So there the castle's cog holds a hint in place of the *Full screen* button, until *Got it* is pressed. iPhones show the manifest's `fullscreen` as their own `standalone`, which has no browser bars.

## Known limits

- An iPhone may keep a home-screen app's files apart from Safari's. So after putting the castle on the home screen, open it from there once while online.
- An iPhone does not let a site choose which way up it opens.
- Safari may delete a site's files if it is not visited for some weeks, but not those of an app on the home screen.
- With no connection, the address must end in `/castle/` or `/heist/`. Without the last slash, it is GitHub that sends the browser on.

# Castle Game

A browser game of Ed's: **a heist, told as a plan**, in procedurally generated 3D castles, by a crew of four animals, over a campaign of seven castles. Ed tells the coordinator in its session what the game is; the coordinator records it on GitHub and here.

When this file or a document describes the code differently from how it is, follow the code, say so, and fix it in the same pull request; when it is hard to tell which is right, ask Ed (a builder through its coordinator). Rules about how we work still win: see dev-ops AGENTS.md.

## Where to look

Look up what you need; nobody needs to read it all.

- [docs/MAP.md](docs/MAP.md): the code, one line per part, and the pages that `npm run dev` serves. Search it for the part you are at. A new part gets one line there.
- [docs/RULINGS.md](docs/RULINGS.md): what the game is, by Ed's rulings. Read it before changing what a player does, sees or hears.
- [docs/GLOSSARY.md](docs/GLOSSARY.md): the game's names for things. Use them, and add a new one there.
- `docs/<PART>.md`: a part in full. A document tells how the part is now and why, not its history.

## The project

- **Owner:** Ed (`edsaperia`). **This repository is public:** no keys, tokens or private material are committed here, nor Ed's reference pictures.
- **Stack** (Ed, 2026-12-25): TypeScript, Three.js, Vite and vitest. Each castle comes from a recipe and a seed number, and the generator (plain data) is kept apart from the drawing: what a part does is worked out without Three.js, so that it can be tested, and the drawing reads it, never the other way.
- **Two sites from this code:** https://edsaperia.github.io/castle/ (its bare address opens on the campaign's map; `?free` is the castle only to walk in), and https://edsaperia.github.io/heist/, built by `SITE=heist npm run build` ([docs/OFFLINE.md](docs/OFFLINE.md), *Two sites from one repository*).
- **Scale:** one grid unit is **2 m**, and a floor is 2 units high.
- **Phones first:** Ed plays on an iPhone, held sideways.
- **Offline** (Ed, 2026-12-26): the built site works with no connection once it has been opened ([docs/OFFLINE.md](docs/OFFLINE.md)).

## Tests

- `npm run typecheck`, `npm run build`, and `npx vitest run test/<file>` for what you changed. `npm test` is all of it, some ten minutes; `npm run test:recorded` says which lines Fox has still to record, and holds nothing back.
- A speed test's name ends `[timed]`: those run after the rest, one file at a time.
- **vitest's limits are not raised** (5 s for a test, 10 s for a hook). A test that needs a whole castle has it made in hooks, a step in each (`castleInHooks`, `test/helpers/castleInHooks.ts`), and a slow one is split into a test for each castle.
- **A test of a rule never names a castle by its number:** it looks for the first that has the thing (`firstCastleInHooks`, `test/helpers/firstCastle.ts`). `npm run othercastles -- test/yours.test.ts` runs yours with another castle behind every seed.
- The checks that play the built page are `test/browser/`, a line each in `tools/browserChecks/list.ts` ([docs/CHECKS.md](docs/CHECKS.md)). After a change to the touch controls, the page's failure messages or *Copy debug info*, run `node test/browser/iphone.ts` whole; after one to `src/offline/`, `offline.ts` and `heistSite.ts`.

## How we work

Shared rules: `edsaperia/dev-ops` (AGENTS.md, owner/PROFILE.md, CONVENTIONS.md). Here besides (Ed, 2026-12-29: "Make sure our processes are efficient and proportionate"):

- **A batch is small.** Builders' pull requests are joined on one batch branch, whose pull request into `main` stays a **draft**, and a draft gets the quick checks only. It closes after some fifteen pull requests or six hours, whichever comes first: then nothing new goes in, Fox records its new lines, it is marked *ready for review*, and that starts the full run, once. What is not done by then goes in the next.
- **The full run is GitHub's work.** A builder runs the typecheck and the tests nearest to the change. The whole suite is for a change to what many parts stand on: the floor plan, the critical route, the plan and its guide, the player's movement.
- **A red check is mended openly,** never taken off the list, skipped, or given more time. When only a check was wrong, say so.
- **A report fits the change.** A `FINAL:` says what is different for a player, what was run, what was not, and what is rough: ten lines for a small change, thirty at most. One picture, if it can be seen.
- **Small calls are made, and not asked.** A builder decides what is easily changed again and says so in a line. The coordinator asks Ed, in its session and one at a time, only what a player would notice and he would mind; and records the answer on the discussion's issue. There is no page of choices any more.
- **Virtual players find faults, and do not judge.** Ed, 2026-12-29: "This is where real players differ from virtual Ones; walking is fun." Two who have not seen a thing try it, to find where it breaks, misleads or can't be read; that is mended if it stopped somebody. How fun, how long, how hard or how dull a thing is, Ed and real people say: such words of virtual players' change nothing by themselves.
- **At most five builders at once,** each with a part that no other is at.
- **A new piece of work gets a fresh builder,** with a short brief and the documents to look up. One that has gone on for days carries all of it into every step, which costs far more than reading this file again. The old one is archived when its last pull request has landed.
- **The coordinator merges to `main` once the batch's full run is green,** without asking (Ed, 2026-12-29: "The game is still in alpha, nobody is playing, publish to it freely"), and tells Ed what went live. Nobody else merges there. Every push to `main` deploys. A documents-only change rides with the next batch.
- **Pictures never go on `main`:** they go on the orphan branch `frames-store`, under `frames/pr<number>/`, and a pull request shows them by raw URL.
- **After a batch lands,** its pull requests are closed with a line that says so.
- **Deferred work** is in the register, [issue #12](https://github.com/edsaperia/castle/issues/12): item, why, the condition to act, where. The coordinator re-reads it as a batch closes.
- **To Ed:** a builder is mentioned with the link to its session.

Open questions to Ed are on [issue #61](https://github.com/edsaperia/castle/issues/61), or on the issue of their discussion.

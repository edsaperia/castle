# Heist

A browser game: a fox, a mouse, a bat and a dachshund steal a crown from a castle that is new each time. Play it at **https://edsaperia.github.io/heist/**.

**There is no game code here.** All of it is in [edsaperia/castle](https://github.com/edsaperia/castle), which also has the castle to walk in, at https://edsaperia.github.io/castle/. This repository holds one workflow, which builds that code for this address and publishes it. Report a fault or suggest a change there.

## How it is published

`.github/workflows/deploy.yml` builds the newest commit on the castle's `main` with `SITE=heist npm run build`, checks its types, and publishes it with GitHub Pages.

- **By hand:** Actions, *Deploy to GitHub Pages*, *Run workflow*. This is done after each merge in the castle's repository.
- **By the clock:** every six hours, as a backstop. GitHub stops the clock of a public repository that has had no commit for 60 days, and says so by e-mail; it is started again on the workflow's page.
- **Nothing is done if nothing has changed.** The site says which commit it is from, in [`commit.txt`](https://edsaperia.github.io/heist/commit.txt). If that is still the newest, the run ends there, unless *force* is ticked.
- A deploy that has begun is never cancelled.
- It does not run the castle's tests: they run on every pull request there, and again when it deploys.

## Setting it up, once

1. Settings, Pages, Source: **GitHub Actions**.
2. Run the workflow by hand.

It needs no keys or tokens. The files here are written in `sites/heist/` in the castle's repository: change them there, and copy them here.

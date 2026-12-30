# The checks on GitHub

`.github/workflows/checks.yml` runs on every pull request into `main`. **A draft gets the quick part:** the typecheck, the build,
and what Fox has still to record. **Marked ready for review, it gets all of it,** the tests in parts and the browser checks too, on
some 25 machines for about 25 minutes; its last job, `checks`, needs all of them, and there is none for a draft. So a batch is a
draft while it grows, and is marked ready once, when it closes. A push to one that is ready starts the full run again.

**A change to the VR page alone gets the quick part, ready or not** (Ed, 2026-12-30): the typecheck, the build and
`npm run test:vr`, a few minutes in all, and `checks` is green on those. `tools/tests/onlyVr.ts` says which files are the page's;
one other file in the pull request, and it gets all of it. `test/vrOnly.test.ts` holds the game to having no part of that page.

**A deploy does not test the same files twice** (`deploy.yml`, `tested`): where a merge to `main` is the same tree, to the byte, as
the pull request's head, and that has a green `checks`, only the build is made again. Anything else is tested whole first.

**A test that only ran out of time gets a second try** (`tools/tests/`): some of GitHub's machines are half as quick as others,
and a hook that takes five seconds on one takes eleven on another. Where that is all that went wrong in a part of the tests, in
four files at the most, those files are run once more by themselves; if they pass, so does the part, and its summary and a
warning on the run name them, as a thing to split. Anything that is wrong for another reason fails at once, and no limit is
raised.

## The browser checks

Each is a script of `test/browser/` that plays the built page as somebody would, in a real Chromium with no graphics card.
They run side by side on sixteen machines, one after another on each, within some twenty-five minutes (#386).

**A new one is a line** in `tools/browserChecks/list.ts`: how it is run, and how many minutes it takes on GitHub. They are
shared out over the machines by those minutes, the longest first, so a line with the wrong minutes only makes a machine late.

**One that fails is run once more** by itself, after the others on its machine. If it passes then, the run passes and its
summary names it, as does a warning on the run: that is a thing to mend and not to forget. If it fails again, so does the run.

**What is kept of a failure:** its words, and of every page that was open a picture, its console, and where its heist was, in
the run's `browser-checks-<part>` for seven days. The words are in the machine's log too.

    npm run browser                                     all of them, one after another: about two and a half hours
    npm run browser -- --only=tried                     those whose line has that in it
    npm run browser -- --part=2/16                      as GitHub's second machine does
    BROWSER=<file> npm run browser -- --only=clatter    in another browser
    SHARP=1 npm run browser -- --only=heist             drawn as sharply as on a phone

- `tools/browserChecks/before.ts` goes before each check: it has the castle drawn at 0.4 of its sharpness, which is three times
  as fast with no graphics card and changes only how coarse the pictures are, and it keeps what a failure leaves. The checks
  know nothing of it, and run without it as `node test/browser/<name>.ts`.
- A check is stopped after four times its minutes, and after six at least.
- The browser is the whole Chrome, of the version in `.github/workflows/browser.yml`, which is the one that the builders'
  machines have. With the smaller headless ones, `clatter` and `minigames` failed on GitHub and nowhere else. When the
  builders' version changes, so should this.

**What makes one hold on another machine:**

- It waits for what it looks at, and not for a time: a picture can come four times as slowly there, or faster.
- It asks the page or the plan for what it needs, a door, a guard, a scene, and not for the third door of a castle by name,
  for a castle changes whenever a piece rule does. `?heist&try=<name>` looks on through the next seeds for a castle that has it;
  but making two castles may not fit in a check's minutes, so a check that asks for one names a seed that has it at once.
  If the page is sent on (its address then has `looked=`), the check fails at once and names the castle it came to
  (`test/helpers/sentOn.ts`), and `test/triedSeeds1.test.ts` and `2` hold every `tried` line's seed to a plan that has its game.
- Said by a scene that may be cut short, a line is kept as it is said (`heist-says`), and looked for afterwards.

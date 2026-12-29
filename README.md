# tempMonkeyScript

**The project, as Claude sees it.** This is a carefully built productivity
layer for one specific annotation tool. Its whole job is to let a reviewer
score, label, remark on and reconcile translations without leaving the
keyboard. The engineering is noticeably more disciplined than a userscript
usually gets: a single rule for "needs a remark", a single label picker shared
by both pages, and the original remarks kept so Z and V can always be undone.
It also runs a real test suite against reduced copies of the page, with a
coverage floor and checks of its page-structure assumptions. Its main risk is
outside the code: NOVA can change its page at any time, and the safeguards for
that are the page-structure tests and the manual live checklist.

> **Current version: `v1.6.0`.** It runs on both NOVA addresses,
> `https://nova-ae.rednote.com` and `https://nova.xiaohongshu.com`. Copies
> installed before `v1.6.0` must paste the entry file again to work on the new
> address (see "Install"). It is covered by an automated
> Playwright suite (`npm test`) but not yet verified on the live NOVA page.
> Installed Tampermonkey copies fetch from GitHub `main`, so they pick it up
> the next time Tampermonkey refreshes the `@require`d files. Submit Check
> mode in particular has only been checked against a *model* of the page — see
> "Known unverified" below before relying on it. The design, plan, and
> per-task reports are in `PLANNING/`; to refresh the tests from a new page
> screenshot and outerHTML dump, see `captures/README.md`.

A Tampermonkey userscript that adds a productivity layer on top of a
human-in-the-loop translation annotation workbench (NOVA): annotators are shown a
source post and up to 7 machine translations of it ("Trans1"–"Trans7"), and
score/label each one through a chain of cascading dropdowns.

The script never changes what gets submitted — it only automates the mouse
clicks a human would otherwise make by hand, and shows its work clearly
enough that the annotator can see and override anything before submitting.

One deliberate exception, added in `v1.3.2` (moved onto a different key in
`v1.3.3`, made a 3-way cycle in `v1.3.4`, moved from Scoring Shortcuts into
Remark Composer in `v1.4.0`): the submit blocker *prevents* an action rather
than performing one. In its default Label Check mode it only suppresses the
Enter keystroke — it never finds or clicks the submit button — so pressing
Space, or clicking Submit with the mouse, always works. Submit Check mode is
the one deliberate case where the script *does* submit for you (by
synthesizing that same Space press) rather than just blocking, and `Z`
cycles through Label Check / Submit Check / Check Off.

As of `v1.4.0` this is a multi-file install: one small entry-point
`.user.js` file that `@require`s the module files under `src/` straight from
this GitHub repo. There's still no build step or bundler — it's plain files
loaded in sequence — and `@grant none` stays: the script never gains any
Tampermonkey API access beyond the normal browser DOM, by design. See
"Install" and "Code layout" below.

## What it does

Three independent features, each solving a distinct pain point on the same
page:

1. **Scoring Shortcuts** — keyboard-driven scoring, so annotators don't have
   to mouse into a dropdown for every one of the ~7 translations on every
   row.
2. **Remark Composer** — a fast way to build structured, consistent
   free-text remarks by quoting excerpts of a translation, the Note or
   Context-EN (select, then `Q`) and
   clicking pre-written category chips instead of typing full sentences by
   hand. As of `v1.5.0` every translation has its own Remarks box on the page,
   so the composer writes into whichever translation's box is highlighted, and
   shows which translations (scored 2 Points, or Confusing scored `Other / open feedback`) probably need one.
3. **QC Compare** — for the separate quality-check pass: shows both
   annotators' scores/text side by side (the platform only shows one at a
   time) and lets a reviewer swap to the other annotator's value, or relabel
   from scratch, by keyboard or with one click.

It also holds back Enter-to-submit while a populated translation is still
missing a complete label, or has a label that needs a remark (any 2 Points label, or Confusing's `Other / open feedback`) with an empty Remarks box.

## Install

1. Open Tampermonkey → create a new script.
2. Paste the full contents of `annotation-scoring-shortcuts.user.js`.
3. Save. Tampermonkey fetches the `@require`d files under `src/` from this
   repo's `main` branch automatically — nothing else to paste.
4. The on-page panel's version badge should match the `@version` in the file
   header.

The script runs on these pages, annotation and QC Compare (`/quality_…`) alike:

- `https://nova-ae.rednote.com/model-studio/workspace/*` (NOVA's new address, since `v1.6.0`)
- `https://nova.xiaohongshu.com/model-studio/workspace/*`

**Updating from `v1.5.8` or earlier:** repeat steps 2 and 3 on the existing
script. Tampermonkey refreshes the `src/` files by itself, but the list of
addresses (`@match`) is in the pasted file, so an old copy never starts on
`nova-ae.rednote.com`. The version badge comes from the pasted file too, so it
reads `v1.6.0` once this is done.

Browsers keep saved settings separately for each address. Custom chips, window
positions and the submit check mode start from their defaults on the new
address and have to be set once there; the ones on the old address are untouched.

Requires this repo to stay **public** — `@require` fetches over plain HTTPS
with no authentication, so a private repo would break every installed copy.

## Code layout

```
annotation-scoring-shortcuts.user.js   entry point: @require list + boot sequence only
src/utils.js                           shared DOM helpers + the toast/keycap UI
src/trans-cursor.js                    shared active-translation cursor (Scoring Shortcuts + QC Compare)
src/scoring-shortcuts.js               Module 1
src/remark-composer.js                 Module 2 (also owns the submit-check system, see below)
src/qc-compare.js                      Module 3
tests/                                 Playwright suite + a reduced copy of the annotation page (not shipped)
captures/                              offline page captures (screenshot + outerHTML); see captures/README.md
scripts/capture-ingest.js              turns a pasted outerHTML .txt into a capture and checks the selector contract
PLANNING/                              design specs, implementation plans, per-task reports
```

### Running the tests

The shipped script stays plain files with no build step; the tests are
development-only and are never loaded by Tampermonkey.

```
npm install
npx playwright install chromium   # first time only
npm test
```

The suite loads the real `src/*.js` files against `tests/fixtures/
annotation.html`, a reduced copy of the annotation page (seven translations,
a simulated cascader, and a Space-to-submit counter). Trans4–7 carry lorem
ipsum filler so the right-hand column is exercised; Trans3 is empty on
purpose, to cover skipping empty translations. See `tests/fixtures/README.md`
for provenance and the modelled-platform assumptions. QC Compare is covered
by `tests/fixtures/quality_compare.html`, a reduced QC page with a two-tab
simulator (its file name must start with `quality_` so the module starts).

The specs are grouped by purpose (`scoring`, `submit-check`,
`remark-target-selection`, `remark-writes`, `remark-mouse`, `remark-window`, `qc-navigation`,
`qc-swap`, `qc-combine`, `qc-shortcuts`, `release-smoke`, `shared`, `harness`, `perf`,
`capture-contract` — 15 files, 313 tests as of `v1.6.0`) and tagged `@logic`
(behavior), `@contract` (selector and fixture contracts), `@layout` (viewport
and legend) or `@perf` (mutation and render counts). `npx playwright test
--grep @logic` runs just the behavior tests. `PLANNING/reports/v1.5.3/
test-behavior-map.md` maps every tested behavior to the tests that cover it
and lists the behaviors that have none.

`npm run coverage` prints a per-file line and function coverage report and
fails if total line coverage falls below `tests/coverage-baseline.json` (a
ratchet that is only ever raised). Left uncovered on purpose: the `catch` and
`.catch(() => {})` callbacks that run only when NOVA's own dropdown fails or
times out (QC Compare's `writeCascade`, `clearCascade`, `relabel` and `erase`;
Scoring Shortcuts' `setScore` throw), and the QC start-up 8s ready-timeout
log. Testing them would need fault injection and real waits, and would only
prove an error path stays quiet. See `PLANNING/reports/v1.5.5/ledger.md`.

`@require` has no code-splitting — every file above downloads and executes
on every matching page load, regardless of URL. Which module is actually
*active* on a given page is still decided at runtime, the same way it always
was: each module's own `start()` checks `location.href` and bails out if it
doesn't apply. Editing a module means editing its `src/*.js` file and
pushing to `main` — Tampermonkey picks up the change the next time it
re-checks the `@require`d URL (see its own update-check settings; this repo
pins `@require` to the `main` branch rather than a specific commit, so there
is no per-release URL to bump, at the cost of that fetch being on
Tampermonkey's own schedule rather than instant).

## Testing guide, key modules and coverage

Snapshot as of `v1.6.0` (313 tests; coverage measured 2026-12-29).

### Day to day

| Command | What it does |
|---|---|
| `npm test` | Runs all 313 tests. All pass, in about 1.2–2 minutes. |
| `npm run coverage` | Runs the same tests, then prints the coverage table. It fails if line coverage drops more than 0.5 points below the 98.1% baseline. |

### Running part of the suite

| Command | What it does |
|---|---|
| `npx playwright test qc-combine` | Runs one file (any part of a filename works). |
| `npx playwright test -g "V combines"` | Runs only tests whose name contains that text. |
| `npx playwright test --grep @layout` | Runs one tag: `@logic` (behaviour), `@layout` (sizes and positions), `@contract` (assumptions about the page's structure) or `@perf` (how much the page redraws). |
| `npx playwright test qc-combine --headed` | Opens a visible browser so you can watch the keys being pressed. |
| `npx playwright test --ui` | Opens Playwright's interactive runner: you pick tests, re-run them and step through each one. |

**What the tests can't check:** the real NOVA page. Before a release, walk
through `PLANNING/reports/v1.6.0/live-checklist.md` by hand on the live site.
When NOVA changes its page, paste a fresh capture and run `npm run capture` to
see which page-structure assumptions broke.

### Key modules

The script has no classes. Each module is a function that builds and returns
an object, and they're wired together in this order:

```
annotation-scoring-shortcuts.user.js   (entry: sets TL.SCRIPT_VERSION, starts everything)
 ├─ Utils              (src/utils.js)              shared helpers, no state
 ├─ TransCursor        (src/trans-cursor.js)       ↑↓←→ / WASD movement between translations
 ├─ ScoringShortcuts   (src/scoring-shortcuts.js)  annotation-page scoring keys
 ├─ RemarkComposer     (src/remark-composer.js)    Remark Options window + Submit Check
 └─ QCCompare          (src/qc-compare.js)         the /quality_ comparison page
```

| Module | Size | What it does | Most important pieces |
|---|---|---|---|
| `Utils` | 626 lines | Shared toolbox used by everything | `pickCascaderItem` picks a label from NOVA's menus on both pages. `needsRemark` is the one rule for when a label needs a remark. `runSubmitGate` decides whether Enter may submit. Also `setNativeValue`, `observeSettled`, `rowSig`, `makeDraggable`, `showToast` |
| `TransCursor` | 126 lines | Moves between translations by number (Trans1–7). Steps up and down, switches columns, remembers your place in each column, skips the empty Trans3 | `set`, `step`, `toggleColumn`, `nextIn` |
| `ScoringShortcuts` | 900 lines | Annotation page keys: 3, 2 or C then a digit, X, Esc, P | Runs score writes one at a time through a queue (`enqueueScore`, `pump`, `applyOne`). Label picking goes through `pickLabelByNumber` and `commitLabelAndAdvance`. Shares only `checkCompleteness()` with other modules |
| `RemarkComposer` | 1,204 lines | The Remark Options window: target box, chips, Q quoting, Settings. Also owns Label Check and Submit Check | Choosing the target: `initialTarget` (first flagged blank remark, `v1.5.8`), `moveTarget`. Quoting: `tryQuoteSelection`, `isSingleSourceSelection`. Checks: `submitBlocker`, `performCheck`, `cycleCheckMode` |
| `QCCompare` | 1,123 lines | Reads both annotators' tabs and shows how they differ. Z swaps, V combines, both reversible | `scrapeBoth` reads both tabs. `pairs` keeps both annotators' original score and remark so nothing is lost. `flip` and `flipTarget` do the Z swap, `combineRemarks` does V, `renderBadges` draws the differences |

### Coverage report

| File | Lines | Functions |
|---|---|---|
| `qc-compare.js` | 98.4% | 91.3% |
| `remark-composer.js` | 98.8% | 95.3% |
| `scoring-shortcuts.js` | 95.2% | 92.4% |
| `trans-cursor.js` | 100% | 100% |
| `utils.js` | 100% | 93.2% |
| **Total** | **98.1% (2,215 / 2,258)** | **93.5%** |

How the tests are spread:

| Area | Tests |
|---|---|
| Annotation page | 192 |
| QC Compare | 87 |
| Shared checks (version, supported addresses, layout, speed, page-structure assumptions) | 34 |

What isn't covered (the 43 uncovered lines):

1. **What happens when NOVA rejects a write.** On QC Compare, a failed
   relabel, erase or swap shows a "could not…" message, and none of these are
   tested (`qc-compare.js` 330, 434, 459). On the annotation page, the same
   goes for a score that won't clear or set (`scoring-shortcuts.js` 378–413).
   These were left uncovered on purpose in `v1.5.5` (see "Running the tests"
   above). The fixture already has a switch for faking one failed leaf click
   (`failNextLeaf`), so some of them would be cheap to add if that decision
   changes.
2. **Settings editor clicks:** add group, change colour, add or delete a chip
   (`remark-composer.js` 682–760). Low risk.
3. **The P key** that hides the scoring panel, and restoring the panel's saved
   position (`scoring-shortcuts.js` 620–625 and 818–822).

The doc *NOVA Userscript Test Suite Outline* (a private Claude artifact) has
the full list of test files and groups.

## Not yet built

**Module 4 — Single-model Reference** (internally referred to in planning as
"Histo_DB"). On single-model batches the platform shows only one translation
per item, with no other models' phrasing to compare against. The plan is a
strictly read-only lookup panel — never touching scoring, labels, or the
submit button — driven by an offline-built `ref.json` file. Not started;
there's no code for it anywhere in this repo yet. Deferred to a later
release; it was moved out of `v1.5` for the annotation-UI adaptation, and
`v1.6.0` went to NOVA's change of address.

## Shortcuts (current)

Keyboard shortcuts are scoped per page: Module 1 and Module 2 share the
score page and bail out entirely on `/quality_` URLs; Module 3 owns the
`/quality_` page and is unclaimed everywhere else. None of the three fire
while a text field has focus.

As of `v1.4.0`, Module 1 owns only the scoring keyboard; the submit-check
system (`Z` / `Enter`) that used to live in Module 1 moved into Module 2
wholesale, and `Alt` (a second, additive check trigger) was dropped
entirely rather than carried along. See `src/scoring-shortcuts.js` and
`src/remark-composer.js`'s header comments for the full reasoning.

**Module 1 — Scoring Shortcuts** (score page; `src/scoring-shortcuts.js`)

| Key | Effect |
|---|---|
| `3` | Score the active translation "3 Points", then auto-advance |
| `C` | Score it "Confusing", stay put — leaves the label menu open |
| `2` | Score it "2 Points", stay put — leaves the label menu open |
| `1`–`9`, `0` | While a label menu is open: pick the Nth item (`0` = the 10th). The pick only advances once the displayed value has actually changed to a completed label; if the click didn't take, it stays put and says so |
| `X` | Clear the active translation's score, then auto-advance (stays put if it was already empty) |
| `↑` / `↓` (or `W` / `S`) | Move the active translation |
| `←` / `→` (or `A` / `D`) | Swap columns (Trans1–3 / Trans4–7) — either key toggles |
| `P` | Show/hide the shortcuts panel — works even while shortcuts are OFF |
| `Esc` (or `X`) | Cancel an in-progress label pick. `X` here only cancels; press it again to clear the score |

**Module 2 — Remark Options** (score page; `src/remark-composer.js`,
internal module name is still `RemarkComposer`. Module 1 yields the keyboard
to it entirely while its popover is open, by checking for `body.rmd-active`
— but `Z`/`Enter` below work regardless of whether the popover is open,
since the submit check is a page-level guard, not a composer-UI feature)

| Key | Effect |
|---|---|
| `O` | Open/close the Remark Options window. On open (and on `Q` while it is closed), the target is the first translation "Likely need remarks" flags whose Remarks box is blank (whitespace counts as blank), so each open moves on to the next one still to write. If every flagged translation has a remark, or none is flagged, the target is Trans1 and the hint line says why (`v1.5.8`) |
| `↑` / `↓` / `←` / `→` (or `W` / `S` / `A` / `D`) | While the window is open **and focus is outside any text box**: choose which translation's Remarks box is written to. `↑`/`↓` step, `←`/`→` swap columns (Trans1–3 / Trans4–7). The first `↑` jumps to Trans1 unless an arrow, Remarks click, or direct Remarks edit has already consumed that shortcut |
| `Z` | Cycle the submit check: Label Check → Submit Check → Check Off |
| `Enter` | Run the check now, safely — blocks on an incomplete label, or on a fully labelled translation that needs a remark (any 2 Points label, or `Confusing / Other / open feedback`; 3 Points and the other Confusing sub-labels do not) whose own Remarks box is empty or only whitespace, per the current check mode (Label Check and Submit Check; Check Off never blocks). The blocked toast names each translation and whether its label or its remark is missing. In Submit Check mode, a clean pass also submits (synthesizes Space) |
| `Q` | Quote the current selection into the highlighted Remarks box as `"…"` (no `Trans N`, `Note` or `Context-EN` prefix). Quotable sources are a translation's text and, in the left column, the Note (heading and body) and Context-EN (`v1.6.0`); the whole selection must lie inside one of them, so select-all, a selection across two translations, Note plus Context-EN, either plus a translation, or a title plus its text is refused and writes nothing. If the window is closed, it opens first at the initial target above. With nothing selected it opens if needed and puts the cursor in the composer's edit box |
| `Esc` | While a Remarks box (the popover's edit box or a translation's own) has focus: take focus off it, leaving its text, the target, and the window as they are. Otherwise close the window, or close its Settings panel if that's open |

Practical consequence of the focus rule: clicking a chip or pressing `Q`
moves the cursor into the Remark Options edit box, where arrows move the caret
as usual — click outside the box before using the arrows to change target.

Alternatively, while Remark Options is open, click an eligible Remarks area
to select it and immediately load its text into the popover. Clicking the
textarea leaves focus there: type directly and the popover mirrors each
input. Popover edits, chips, and Clear update only that selected field.
Both selection methods skip empty translations while others have text;
when all are empty, all discovered Remarks fields are available. Clicks and
edits while the popover is closed do not change its next initial target.

Joining: a chip (or any phrase) added after existing text is joined with
`", "` — including right after a quote, where the old `": "` is gone. A quote
added after existing text is joined with two spaces. `Q` pressed twice on the
same selection writes the quote once.

Under the edit box a "Likely need remarks" line lists translations scored
`2 Points` (bare or fully labelled) or Confusing's `Other / open feedback` leaf
specifically; every other Confusing sub-label is self-explanatory and is left
out, as are `3 Points` and unscored ones. Submit Check's remark gate uses the
same rule (`Utils.needsRemark`), which reads a score the same whether the page
shows its levels as `Confusing / …`, `Confusing/…` or `Confusing>>…`. The line is informational only — it never changes the target or
blocks a write. While the window is open, Scoring Shortcuts' own active-score
highlight is hidden so only the Remarks target is outlined. These keys are
listed in the Scoring Shortcuts legend (`Q`, `O`, `Z`, `Enter`, `Esc`).

Clicking a translation's title no longer inserts a `Trans N` reference (removed
in `v1.5.0`; `Q` is the only way to quote), and the live "Trans N" highlight in
the edit box is gone with it.

The window's position and size now persist across reloads, the same way
Module 1's panel always has (see "Storage keys" below) — previously this
window reset to a fixed size every time it was reopened.

**Module 3 — QC Compare** (`/quality_` page; `src/qc-compare.js`)

| Key | Effect |
|---|---|
| `3` / `2` / `C` | Relabel the active translation directly to 3 Points / (open) 2 Points / (open) Confusing |
| `1`–`9`, `0` | While a label menu is open: pick the Nth item |
| `X` | Clear the active translation's score, then move to the next translation (like `Z`; a refused clear stays put) |
| `Enter` | Submit the row (sends the platform's own `Space` submit). Ignored while typing a remark or while a label menu is open. Goes through the same `Utils.runSubmitGate` as Module 2's Submit Check; QC has no checks yet (`submitBlocker()` in `qc-compare.js` is where they go) |
| `V` | Combine both annotators' remarks (`A; B`) into Annotator 1's Remarks box, keeping the score currently selected, then move on. `Z` (or `X`, then `Z`) restores Annotator 1's original; Annotator 2's value is never touched |
| `Z` | Flip the active translation's Score **and** Remark between Annotator 1's and Annotator 2's original values (press again on it to flip back). Both originals are kept for the row, so if you clear or edit either side, `Z` restores from them instead of stopping. A hand-edited unit is noted in the badge before it is overwritten. Every `Z` that writes moves on to the next translation (to flip one back, step up and press `Z`); a refused `Z` stays put (Annotator 2's tab is showing, nothing differs, or Annotator 2 has no score) |
| `↑` / `↓` (or `W` / `S`) | Move the active translation. Its Score and its Remarks box are outlined together; the Swap/Undo badge stays between them |
| `←` / `→` (or `A` / `D`) | Swap columns (Trans1–3 / Trans4–7) |
| `O` | Show/hide the help/legend panel — same toggle as its own `▸`/`▾` triangle (moved from `P` in `v1.4.0`, to match Module 2's open/close key — the two modules are URL-exclusive so there's no clash) |
| `Esc` | Cancel an in-progress label pick |

Module 3 also auto-selects each annotator's verdict as soon as it scrapes a
row — Annotator 1 → "1", Annotator 2 → "3" — via `ensureVerdict()`; this is
pre-existing behavior, unchanged by the `v1.4.0` split.

## Storage keys

All of these live in the browser's `localStorage`, which is separate for each
address: `nova-ae.rednote.com` and `nova.xiaohongshu.com` do not share them.

Each module persists its own state under a `trans-tool:` prefix — nothing is
shared across modules, matching the "modules stay behaviorally isolated"
rule below.

- **Module 1:** `trans-tool:nova-score-pos-v3` (panel position),
  `trans-tool:nova-score-min-v1` (minimized state),
  `trans-tool:nova-score-size-v2` (panel width).
- **Module 2:** `trans-tool:nova-remark-chips` (chip configuration; falls
  back to 30 built-in defaults if absent or invalid),
  `trans-tool:nova-score-check-v1` (submit check mode — added `v1.3.5`,
  kept under its original `nova-score-*` name in `v1.4.0` even though the
  check system moved to this module, since it's a stored user preference
  and renaming it would silently reset existing installs' saved mode),
  `trans-tool:nova-remark-pos-v1` / `trans-tool:nova-remark-size-v1` (the
  Remark Options window's position/size — new in `v1.4.0`; previously this
  window reset to a fixed size on every open and never persisted position).
- **Module 3:** `trans-tool:nova-qc-pos-v1` (panel position only — the
  help/legend expanded state is not persisted, and resets open on every
  reload).

Versioning convention: the `-vN` suffix only bumps when a key's *stored
shape* changes incompatibly with what's already saved (e.g. `nova-score-
size-v1` → `v2` when the size shape changed) — never just because the code
that reads/writes it moved files or got refactored. A refactor that keeps
the same shape keeps the same key, so existing installs' saved
positions/sizes/preferences survive it untouched (see `v1.4.3`'s Utils
extraction below, which touched every one of these keys' code path without
renaming any of them).

## Ground rules

Invariants the script is expected to keep, regardless of what else changes:

- **`@grant none` stays.** The script never gains Tampermonkey API access
  beyond the normal browser DOM — a deliberate trust boundary, and part of
  why annotators can trust it isn't doing anything hidden.
- **Multi-file, loaded via `@require` — no build step, no bundler.** Until
  `v1.4.0` this was a single pasteable `.user.js` file; it's now one small
  entry point plus the module files under `src/`, each fetched straight from
  this GitHub repo (see "Code layout" above). Still plain files with no
  build step or bundler — editing a module means editing its `src/*.js`
  file and pushing to `main`, not running a build.
- **DOM selectors are functional contracts, not prose to translate.**
  Several selectors match literal Chinese text the live site renders (e.g.
  `[data-module-name="笔记外文翻译"]`). These are not comments — they're how
  the script finds elements. Only comments and log tags get the English
  rewrite treatment; selector strings never do.
- **Modules stay behaviorally isolated.** The three modules don't share
  mutable state. Three things are the sanctioned exceptions:
  - shared utility functions (`Utils`: click simulation, the
    poll-until-condition helper, the native-controlled-input value setter,
    the shared toast/keycap UI);
  - the cross-module `TransCursor` that gives Module 1 and Module 3
    identical arrow-key semantics (added `v1.3.2`);
  - Module 1's `checkCompleteness()` (added `v1.4.0`) — a one-way, read-only
    query Module 2 calls to ask about label completeness, so its relocated
    submit-check system doesn't have to duplicate or reach into Module 1's
    own DOM-reading logic. Module 1 has no reciprocal dependency on Module 2
    and no state crosses the boundary, which is what keeps this narrower
    than genuinely shared state.

  Beyond those three, no module reads another module's internal state
  directly. One small coupling is by CSS class name only, no state: while
  the composer is open (`body.rmd-active`), its stylesheet hides Scoring
  Shortcuts' `.tl-active-score` highlight. Rename that class and the two
  highlights would show at once.
- **Comment convention:** English first; original Chinese kept in
  parentheses immediately after, for any comment carrying real design
  rationale (not for every line) — e.g. `// Collapse other cascaders first,
  or a stale one pops open alongside this one (先收掉其它级联,否则残留的会一起弹出).`
  Console log tags follow the same pattern:
  `[Scoring Shortcuts / 打分快捷键]`.
- **Version bump convention:** the on-page badge and `@version` header move
  together — every module's badge reads from one shared version value rather
  than keeping its own, fixing a real drift bug from early in the project
  (the `@version` header once said `1.2.4` while Module 1's own badge
  constant still said `v1.2.1`). As of `v1.4.0` that value is
  `TL.SCRIPT_VERSION`, set once in the entry point before any module is
  instantiated (previously a single `SCRIPT_VERSION` constant, closed over
  by all three modules when they were nested in one file — same guarantee,
  different mechanism now that they're separate files).

## How it stays careful — mechanism notes

Non-obvious behavior that's easy to trip over if you're changing the code
around it:

- **`canonPath` (Module 3).** The platform's cascader menu items carry their
  full hierarchy path in a `data-path-key` attribute joined with a private
  delimiter, while the *displayed* value text uses `" / "` — and some label
  text itself legitimately contains a literal `/` (e.g. "Unauthentic
  Vocabulary / Collocations"), so the two can't be compared by naively
  splitting on `/`. `canonPath` normalizes both sides to the same bare-`/`
  convention before ever comparing them.
- **Adjacency-gated popup matching (Modules 1 and 3).** Before trusting a
  menu popup, the script checks it rendered within ~100px of the exact
  selector it just clicked — so a leftover popup from a different
  translation can never get clicked into by mistake.
- **Collapse-others-then-blur before reopening a dropdown.** If a previous
  cascader is still focused (even if visually closed), the platform
  re-opens it alongside the new one, which looks like a random extra
  dropdown flashing open.
- **Read back and verify, never guess forward.** Every score/label click is
  followed by reading the displayed value back and confirming it matches
  what was requested; a mismatch stops and surfaces rather than silently
  applying the wrong score.
- **One Remarks box per translation (Module 2, `v1.5.0`).** Remarks fields are
  found by module name — `TransN Remarks`, parsed with
  `Utils.transNumFromModuleName(mod, ' Remarks')` — and the platform spells
  Trans2's as `Trans 2 Remarks` (with a space), so the parser accepts one
  optional space between `Trans` and the number. The same name is rendered
  more than once (nested wrappers), so the first match per number wins. Every
  write goes through `Utils.setNativeValue` to the textarea *re-queried by
  Trans number at write time*, never a stored node, because React may replace
  the element between renders. Switching target only reloads the edit box; it
  never writes to the box you left.
- **Submit Check's Space goes to `document.body` when an input has focus
  (`v1.5.0`).** `Utils.dispatchNativeSpace` still sends exactly one keydown +
  keyup pair, but if the focused element is an input, textarea, select, or
  contenteditable (e.g. the cascader's readonly search box, which keeps focus
  after a mouse pick) it targets `document.body` instead, since page hotkey
  handlers commonly ignore keys aimed at inputs. This rests on an assumption
  about NOVA — see "Known unverified".
- **Empty-row auto-advance.** In Submit Check mode, after a row change to a row
  with nothing to score, a 1-second timer dispatches Enter through the same
  check. It is cleared on every row change and when `Z` leaves the mode. This
  is the one case where Submit Check acts without a keypress from you.
- **Preserved pair and flip-flop (Module 3, `v1.5.3`).** When a row is scraped,
  each translation keeps both annotators' original score and remark. `Z`
  flips Annotator 1's live score-and-remark between those two originals; it
  never reads the live Annotator 2 tab, so clearing either side (or hand-
  editing a remark) cannot stop it. If the live value matches neither
  original, `Z` writes Annotator 2's first (a non-empty hand edit is kept and
  shown in the badge). It refuses rather than write an empty Annotator 2
  score, and the pairs are discarded on a row change.
- **Lazy-load self-correction (Module 3).** The platform sometimes finishes
  switching QC tabs before the current row's remark text has actually loaded,
  so the first read can capture empty or the *previous* row's leftover text.
  For about 2.5s after a scrape a short poller compares Annotator 1's live
  remarks with the snapshot and re-scrapes (at most twice). It stops the
  moment you type, flip, or relabel, so it can only ever correct a pair you
  have not touched. It cannot see late text on Annotator 2's tab.
- **Verdict = "1" / "3" (Module 3).** Driven onto the platform's real
  `.right-btn` (Annotator 1 → "1") / `.wrong-btn` (Annotator 2 → "3") inside
  `.quality-container` — same control as the platform's own "correct/wrong"
  wording, just relabeled to the reviewer's actual convention.
- **Checked, so nobody chases it again:** the original pre-rewrite script's
  own QC module header claimed arrow keys jumped between disagreements and
  highlighted them. That was never actually implemented — its QC module
  registered no `keydown` handler at all. Nothing was dropped from the
  original; the header comment was simply stale. (Module 3 only gained real
  arrow-key navigation later, in `v1.3.2`.)

## Known unverified (as of `v1.6.0`)

Things the automated suite cannot prove, because the fixture is a *model* of
the page and the captured HTML contains no event listeners. Check these on a
real annotation row (`PLANNING/reports/v1.6.0/live-checklist.md` has the
step-by-step for this release, `PLANNING/reports/v1.5.8/live-checklist.md` for
the last). Items marked `v1.6.0` are new in this release; the rest were
listed under earlier versions and are still unchecked on live NOVA:

- **`v1.6.0` new address.** Both page types start on both addresses in the
  tests, but against the reduced pages. The new address has only been seen in a
  screenshot of an annotation row: its layout and module titles match, its
  markup was not available, and its QC page has not been seen at all.
- **`v1.6.0` quoting on the new address.** Note and Context-EN quote correctly
  on the three full pages captured from the old address in October 2026.
- **`v1.6.0` `>>` scores.** The screenshot shows `2 Points>>Authenticity`.
  That Confusing labels read the same way (`Confusing>>Task input issue`) is
  inferred from it.
- **`v1.5.8` opening target.** That `O` lands on the next flagged translation with a blank remark, and shows the Trans1 fallback hint, has only been checked on the fixture (`PLANNING/reports/v1.5.8/live-checklist.md`).
- **`v1.5.7` Confusing remark gate and `V`.** That every Confusing sub-label
  except `Other / open feedback` really needs no remark on the platform, and
  that the `; ` join reads well and saves correctly in a QC remark, were only
  checked against the model of the page.
- **`v1.5.6` Confusing sub-labels.** The fixture's Confusing tree copies the
  labels and shape from screenshots, and every path (C-1-1 … C-4) is tested
  on both pages. That live NOVA displays the remark-needing leaf as exactly
  `Confusing / Other / open feedback` (the hint matches that string exactly)
  was not checked against the live DOM.
- **`v1.5.6` Enter on QC Compare.** That the platform's submit hotkey on the
  QC page is the same native Space the annotation page uses.

- **`v1.5.5` Remark Options header.** The pinned header, its three buttons
  staying in the corner while resizing from widest to narrowest, and extra
  height going to the edit box, were checked against the fixture only. At the
  default 380px width the title already shortens to "Remark Optio…" and the
  palette's 5th column clips; whether that reads acceptably live is a
  judgment call.
- **`v1.5.5` Observer filtering under live re-renders.** The script now
  ignores mutations inside its own UI. That it still notices NOVA's real
  re-renders (a scored row's highlight returning, a row change on both
  pages) is proven against the fixture's imitation of a re-render, not
  against NOVA's.
- **`v1.5.5` QC Compare panel-fit.** Pulling the panel back on-screen after a
  resize or a position saved on a wider monitor. The panel is also taller
  than a short screen and its bottom can still be cut off (known,
  pre-existing; height is not clamped).
- **`v1.5.5` W/A/S/D as arrows** on live NOVA: that the page does not use
  those keys itself, and that typing `w`/`a`/`s`/`d` in a Remarks box still
  just types.

- **Submit Check → Space.** The page's real Space listener is not in the
  capture. The `v1.5.0` fix assumes NOVA ignores Space aimed at an input and
  accepts one aimed at `body`. If NOVA also requires a *trusted* keypress, no
  synthetic Space can work and the approach needs rethinking. Until checked,
  Label Check (which never presses Space) is the safe mode.
- **Remark target highlight.** It is a class on the outer `TransN Remarks`
  wrapper; whether it is visible depends on the page's CSS, and a React
  rewrite of that wrapper's `class` would drop it until the next DOM change.
- **Arrow targets and `Q`** on the real per-translation Remarks boxes.
- **Re-picking the label already shown.** A label pick advances only if the
  displayed value changed, so re-choosing the same label reads as "not
  applied"; whether the real cascader resets to a bare `2 Points` first
  (which avoids this) is untested.
- **Dropdown popups.** The fixture renders them inside the control; the real
  page may attach them to `body`. Scoring matches popups by distance to the
  clicked selector, so this should work but is unconfirmed.
- **Live-updating text** in the first 80 characters of the source/Trans1 block
  would be read as a row change and snap the Remark target back.
- **`v1.5.3` quoting.** That the Note body really sits inside
  `[data-module-key="NoteTrans"] .ant-spin-container` on the live page, and
  that no stray control text (an expand/collapse link) is selectable inside
  it; and that `Q` accepts a triple-click on a whole translation.
- **`v1.5.3` remark gate.** That a remark written by the composer survives
  NOVA's re-render, and that Escape during IME composition does not blur.
- **`v1.5.3` QC.** That a remark written by `Z` persists after NOVA saves,
  that QC now re-scrapes on each row change (it never did before, because it
  read a module that no longer exists), that late-loading remark text on
  Annotator 2's tab is not recorded empty, and how the Score-and-Remarks
  outline looks against the live layout.

## Version history

### `v1.6.0` — NOVA's new address, quoting from Context-EN

- **Runs on `nova-ae.rednote.com` as well as `nova.xiaohongshu.com`**, on the
  annotation and QC Compare pages. Only the entry file's `@match` list named an
  address, so installed copies need that file pasted again once (see
  "Install"). Saved settings do not carry over between addresses.
- **`Q` quotes from Context-EN.** It is a source of its own, like a translation
  or the Note, which has been quotable since `v1.5.3`. A selection across Note
  and Context-EN is refused, and the quote still names no source.
- **Scores shown with `>>` follow the same remark rule.** The new address shows
  `2 Points>>Authenticity`. `Utils.needsRemark` only knew `Confusing / …`, so a
  self-explanatory label such as `Confusing>>Task input issue` would have been
  flagged and blocked by Submit Check. It now accepts ` / `, `/` and `>>`.
- 7 new tests: the address list, both page types on both addresses, and two
  Context-EN quotes. "Context-EN only" moved from the refused list to the
  accepted one.

### `v1.5.8` — O opens on the next flagged translation with a blank remark

- **Opening Remark Options moves on by itself.** `O` (and `Q` with the
  window closed) now targets the first translation the "Likely need remarks"
  line flags whose Remarks box is blank, using the same `Utils.needsRemark`
  rule, so after quoting into one flagged translation the next open lands on
  the next. Unscored translations, bare `Confusing` and the self-explanatory
  Confusing labels are no longer opening targets.
- **Fallback is explicit.** With no flagged blank translation the target is
  Trans1, and the hint line stays on "Current: Trans1 — every flagged
  translation already has a remark" (or "— no translation is flagged as
  needing a remark") until the next hint replaces it, the target moves to
  another translation, or a rescore makes it untrue.
- While the window is open nothing re-picks the target; typing, chips and `Q`
  go to the selected translation. A row change still re-picks, with the new rule.
- 18 new tests; tests that relied on the old opening rule were migrated by
  setup only, except five that test the opening rule itself (listed in the
  commit message).

### `v1.5.7` — Confusing remark gate, QC `V` combine

- **Submit Check no longer asks for a remark on self-explanatory Confusing
  labels.** Only any 2 Points label and `Confusing / Other / open feedback`
  need one; 3 Points and every other Confusing sub-label pass, so Submit
  Check submits them straight away. The gate and "Likely need remarks" now
  share one rule (`Utils.needsRemark`), so they can no longer disagree; a
  label NOVA adds later still blocks until it is exempted there.
- **QC Compare `V` combines remarks.** It writes Annotator 1's and Annotator
  2's original remarks together (`A; B`, empties and duplicates dropped) into
  Annotator 1's box and keeps the score currently selected. `Z`, or `X` then
  `Z`, puts Annotator 1's original back; the preserved pair is never changed.
  A combined translation counts as reconciled in the summary.

### `v1.5.6` — Confusing sub-labels, X clears, Enter on QC Compare

- **`C` opens a Confusing label pick**, the same way `2` does for 2 Points,
  on both the annotation page and QC Compare. NOVA's Confusing option now has
  sub-labels at two depths; the translation only advances (or QC shows ✓)
  once a true leaf is picked, never on a category.
- **"Likely need remarks" flags only `Confusing / Other / open feedback`.**
  Every other Confusing sub-label is self-explanatory and is left out.
  Submit Check's remark gate is unchanged: any complete non-3-Points score
  still needs a remark, and a bare `Confusing` blocks as an unfinished label.
- **`X` clears the active score and advances**, like `3` (annotation page and
  QC Compare). During a label pick, `X` cancels it like `Esc`.
- **Enter submits on QC Compare** through the same check-then-native-Space
  gate as Submit Check (`Utils.runSubmitGate`). Enter is left alone while
  typing or while a label menu is open.
- Tests: 283 Playwright tests in 14 files (26 more than `v1.5.5`'s 257),
  including every Confusing path (C-1-1 … C-4) on both pages.

### `v1.5.5` — QC idle loop fixed, Remark Options header pinned, W/A/S/D, comma join

- **QC Compare no longer re-renders forever while idle.** An untouched QC row
  used to keep producing page changes every few seconds; it now produces none.
- **The script ignores its own writes.** Typing in Remark Options or Settings
  no longer makes the script re-scan the page after every keystroke (about 20
  scheduled re-scans per 20 characters before, none now).
- **Remark Options header stays pinned.** The mode badge, Settings and close
  buttons keep their corner position at every window width (the badge label
  shortens, then the title, before anything wraps), and extra window height
  goes to the edit box instead of the chip palette.
- **Label-pick badges no longer redraw every frame** (about 61 renders per
  second while a label menu was open; now only when the menu changes).
- **`Q` twice on the same selection no longer duplicates the quote.**
- **A chip after a quote joins with `", "`** (the `": "` is gone).
- **QC Compare's panel is pulled back on-screen** on load and when the browser
  window is resized, as Remark Options already was in `v1.5.4`.
- **`W` / `A` / `S` / `D` work as arrow keys** everywhere the arrows already
  do (Scoring Shortcuts, Remark Options targets, QC Compare). Typing those
  letters in a text box still types.
- **Opt-in coverage report:** `npm run coverage` (98.1% of lines, up from
  88.9%) with a ratchet file; `npm test` is unchanged.
- Internal: shared `Utils` helpers (`observeSettled`, `rowSig`,
  `modulesBySuffix`, `remarkTextarea`, `pickCascaderItem`), `CFG.keyQuote`
  for the `Q` key, and a `CFG` object in `src/qc-compare.js`. See
  `PLANNING/reports/v1.5.5/ledger.md`.
- Tests: 257 Playwright tests in 14 files (58 more than `v1.5.4`'s 199),
  including a new `tests/perf.spec.js` (`@perf`) that pins the idle-loop,
  own-write and label-badge fixes. Whether any of this holds on live NOVA is
  listed under "Known unverified".

### `v1.5.4` — Remark Options window no longer opens cut off or off-screen

- **Saved position and size are fitted to the screen.** The window remembers
  where you put it and how big you made it, and reopened exactly there even
  when the browser window had since become smaller (another monitor, another
  zoom level, DevTools docked), so it could open partly or entirely
  off-screen. It is now fitted into the visible area when it opens and again
  when the browser window is resized. Only the live window is adjusted; the
  remembered layout is kept, so going back to the bigger screen restores it.
- **A window removed by the page comes back.** If the page removed the window
  while it was open, the re-created one stayed hidden (while the composer
  still took over the keyboard). It is now shown again with its size,
  position, target, and text.
- Quick reset if it ever misbehaves: in the browser console run
  `localStorage.removeItem('trans-tool:nova-remark-pos-v1');
  localStorage.removeItem('trans-tool:nova-remark-size-v1')`, then press `O`.
- Tests: 7 new (`tests/remark-window.spec.js`), 199 in 13 files (one more per
  local capture). Whether the real NOVA page ever removes the window is not
  known; the re-create handling was already in the code.

### `v1.5.3` — Remark gate, Escape unfocus, quote rework, QC Z swaps Score and Remark

Annotation stage (Remark Composer):

- **Remark gate.** Label Check and Submit Check now also hold Enter when a
  populated, fully labelled translation scored below 3 Points has an empty or
  whitespace-only Remarks box (read live from that translation's own box,
  including `Trans 2 Remarks`). No Space is sent on a block. Check Off is
  unchanged. The blocked toast, silenced since `c9c5444`, is back and names
  each translation and whether its label or its remark is missing.
- **Escape unfocuses.** With Remark Options open, the first `Esc` takes focus
  off the edit box or a translation's Remarks box without closing, clearing,
  or retargeting; the next `Esc` closes as before.
- **Quotes carry no source.** `Q` now writes `"selected text"`; the
  `Trans N` prefix is gone, and the left-hand Note field can be quoted. The
  whole selection must lie inside one translation's text or the Note body, so
  select-all, a selection across two translations, Note plus a translation,
  Context-EN, or a title plus its text is refused and writes nothing. A
  trailing `"…"` still counts as a quote when the next chip's separator is
  chosen, including old `Trans N "…"` remarks.

QC Compare:

- **`Z` swaps Score and Remark together** with a preserved pair per
  translation (both annotators' originals for the row), so it keeps
  flip-flopping between them even after you clear or edit either side.
  Every `Z` that writes advances to the next translation.
- **Selector** outlines the translation's Score and Remarks box together.
  Badges compare the whole score-plus-remark unit and show Annotator 2's
  remark; a remark-only difference now counts as still to reconcile.
- **3 Points warning** is now per translation: a translation scored 3 Points
  that holds its own remark is flagged as you type or flip.
- **Removed** the Rewrite and whole-row Remarks code (both fields are gone
  from NOVA): the Remarks "+ Add" lines, the compare boxes, and the highlight
  overlay.
- **Fixed** QC row-change detection: it read a module that no longer exists,
  so a new row was never re-scraped.

Tests: 192 Playwright tests in 12 files (one more per local capture), including
a new reduced QC page fixture (`tests/fixtures/quality_compare.html`) with a
two-tab simulator; overlapping tests were consolidated and grouped by purpose.
Live NOVA checks are in `PLANNING/reports/v1.5.3/live-checklist.md` and under
"Known unverified".

### `v1.5.2` — Click-to-select Remarks and live direct editing

- While Remark Options is open, click anywhere in an eligible translation's
  Remarks module to select it and immediately load its text in the popover.
- Type, paste, delete, or undo directly in an eligible NOVA Remarks textarea:
  it becomes the active target and its input updates the popover immediately.
  Textarea focus, selection, and caret keys remain native. Popover edits,
  chips, Clear, and quotes continue to write only to the selected target.
- Click selection complements arrows and uses the same eligibility rules:
  empty translations are skipped while populated translations exist. A click
  or direct edit consumes the special first-Up jump. Closed-window clicks
  do not change the initial target used on reopening.
- The only refactoring is a private shared event-to-target resolver; no
  changes to TransCursor, scoring, QC Compare, or Submit Check.
- Automated fixture tests cover selection, two-way synchronization, target
  isolation, focus/caret behavior, nested/spaced modules, replacements,
  ignored clicks, and empty-source fallback. Live NOVA event propagation,
  React-controlled persistence, and IME composition still require a live
  smoke check; fixture tests are not evidence of those platform behaviors.

### `v1.5.1` — Legend keycaps, badge pinned right, capture pipeline

- Scoring Shortcuts: the Remarks help paragraph (added in `v1.5.0`) is gone.
  The legend now has keycap entries instead: `Q` Quote/Edit Remark (before
  `O`), `Z` Cycle Checker, `Enter` Run Checker, `Esc` Back.
- Remark Options: the Label/Submit/Off check badge sits at the right of the
  header next to the gear, so it stays put when the window is resized; the
  title no longer wraps. The header also fits its buttons inside the window.
- New offline capture pipeline: `npm run capture -- <dump.txt> [--screenshot
  <img>]` stores a sanitized copy of the page under `captures/` (gitignored)
  and checks it against one selector contract
  (`tests/helpers/selector-contract.js`), which `npm test` also runs against
  the reduced fixture and every local capture. See `captures/README.md`.
- No change to scoring, remark targeting, or Submit Check behavior.

### `v1.5.0` — Per-translation Remarks, Submit Check Space fix, Playwright suite

The annotation page changed: each translation now has its **own** Remarks box
(`Trans1 Remarks` … `Trans7 Remarks`) instead of one shared `Remarks` field.
The old single-field lookup found nothing, so Remark Composer wrote nowhere.
Scoped to the annotation-page work; Module 4 (Single-model Reference) moved to
`v1.6`. QC Compare and `TransCursor` are unchanged.

**Remark Composer (`src/remark-composer.js`).**
- Writes go to the highlighted translation's Remarks box (re-queried by Trans
  number at write time, written through `Utils.setNativeValue`); the box is
  outlined with `rmd-active-target` while the window is open. Arrow keys
  choose the target (see the Module 2 table); empty translations are skipped.
- Initial target on `O` (and on `Q` when closed): the first translation with
  text whose score doesn't begin with `3 Points`, else Trans1. The first `↑`
  after opening jumps to Trans1; any other arrow ends that one-shot.
- `Q` appends to the highlighted target and never changes it while the window
  is open; closed, it opens first. Nothing selected focuses the edit box.
- New "Likely need remarks" line under the edit box (`2 Points`, `Confusing`).
- **Removed:** clicking a translation title to insert `Trans N`, and the live
  "Trans N" highlight in the edit box (`highlightTransRefs`, added in
  `v1.4.7`, is gone). The backdrop only repaints when its text changes — the
  old repaint-every-settle also re-triggered the page observer in a loop.
- While open, Scoring Shortcuts' active-score highlight is hidden by CSS.
- The usage hint moved from Remark Options to the Scoring
  Shortcuts panel. The panel now has `max-height: calc(100vh - 16px)` and
  scrolls instead of running off a short screen.

**Submit Check Space (`src/utils.js`).** `dispatchNativeSpace` targets
`document.body` when an input, textarea, select, or contenteditable has focus;
otherwise the active element as before. Still one keydown + keyup pair, still
never clicks the button. **Unverified on live NOVA** (see "Known unverified").
`Z` now also cancels a pending empty-row auto-advance timer.

**Scoring Shortcuts (`src/scoring-shortcuts.js`).** The label commit used to
advance as soon as *any* value was shown, which a bare `2 Points` already
satisfies — so a label click that failed to register still advanced. It now
requires the displayed value to change and not be a bare `2 Points`; otherwise
it stays put and says so. The reported lateral-arrow problem (Trans1–3 ↔
Trans4–7) **did not reproduce** against the new markup once Trans4–7 had text
(the capture's Trans4–7 were empty, which scoring skips by design), so the
arrow logic was left unchanged.

**Shared (`src/utils.js`).** `transNumFromModuleName` accepts one optional space
after `Trans`, so Trans2's `Trans 2 Remarks` parses; suffix matching is still
exact. As a side effect `Trans 2 Score` / `Trans 2` would also match — pinned by
a test, no such module exists on the page today.

**Tests.** First automated tests in the repo: a Playwright suite (`npm test`)
against `tests/fixtures/annotation.html`, built from the captured page, with
lorem ipsum in Trans4–7. It covers parser/cursor behavior, scoring and label
advance (including failed clicks), the Submit Check modes and Space-to-submit
path, per-translation Remark targeting and `Q`, and layout/version smoke
checks. Several tests were mutation-checked (the guarded line removed, the
test seen to fail). `PLANNING/` holds the design, the task plan, and the
per-task reports with their red/green evidence.

### `v1.4.7` — Highlight overlay recognizes multi-translation "Trans N" references

`highlightTransRefs` (the regex behind Remark Composer's live highlight
backdrop) only ever matched a single number after "Trans" — `Trans 1` — so
a hand-typed multi-translation reference like `Trans 1, 2`, `Trans 0, 1`,
`Trans 1-3`, or `Trans 1-3, 5` never lit up. Widened to match a
comma/hyphen-separated list after "Trans", matched and highlighted as a
whole. This is display-only pattern matching — it recognizes the *shape* of
a reference, not which translations actually exist, so it never parses or
validates the numbers; a typo or a nonexistent Trans number highlights the
same as a real one. Scoped entirely to `src/remark-composer.js` — no other
module changed.

### `v1.4.6` — Fix `Q` always refusing with "must stay inside a single translation"

`tryQuoteSelection`'s containment check walked every `[data-module-name]`
element the selection's `Range` intersected, and bailed as soon as it hit a
*second* intersecting element that parsed to any Trans number — without
checking whether that second element was actually a *different*
translation. The platform can render more than one element sharing the
same `[data-module-name="TransN"]` for a single translation; every other
place in this codebase that needs "the" TransN module already defends
against that by grabbing only the first match via `querySelector`
(`Utils.transHasText`, `scoring-shortcuts.js`'s Trans1 fallback, and this
same file's own Trans1 fallback a few lines below `tryQuoteSelection`).
This loop is the one place that has to use `querySelectorAll` instead (to
actually detect a cross-translation selection), and it never applied that
same "duplicates are normal" defense — a selection intersecting two
same-numbered duplicate nodes for one translation tripped the identical
"ambiguous, bail" path as a real cross-translation selection, so `Q` could
refuse a selection that never left a single translation. Fixed by
comparing the parsed number itself: only a genuinely different Trans
number now aborts the quote.

### `v1.4.5` — Quote flow (`Q`) reuses the copy-icon tag stripping

The `Q` quote flow (`tryQuoteSelection` in Remark Composer) reads the raw
browser selection via `window.getSelection()`, and a selection that starts
or ends right at a translation's edge could carry the wrapping MT segment
tag along with the real text — the same failure mode `v1.4.4` fixed for the
copy icons. Rather than writing a second tag-stripping rule, the raw
selection string is now run through the exact same `Utils.stripAnnotationTags`
before anything else in `tryQuoteSelection`. The three quote-logic defects
already documented in `v1.4.1` (unescaped `"` breaking the token, no
double-quote guard, raw newlines surviving into multi-line quotes) are
unrelated and remain unfixed.

### `v1.4.4` — Strip MT segment tags from copied translation text

The platform's per-translation copy icons were putting raw machine-
translation segment tags (`<content1>`, `</content1>`, and similar) onto the
clipboard along with the actual text — always wrapping the very start and/or
end of the string, never appearing mid-text. Those icons are unlabeled
`<img>`s with a framework-generated scoped-CSS attribute and no stable
selector, so rather than hooking each one, `Utils.installClipboardSanitizer`
patches `navigator.clipboard.writeText` itself, once, at boot — every copy
made through it (on the score page and the quality page both) is run through
new `Utils.stripAnnotationTags` first, which peels off any number of
tag-shaped wrappers from both ends and leaves everything else, including a
literal `<` a translator typed as content, untouched. It's a no-op for text
that was never wrapped, so this is safe to apply page-wide rather than
gating it to a specific button.

`Utils.stripAnnotationTags` is exported standalone, not folded into the
clipboard patch, so the same tag-stripping rule can be reused by the planned
quote feature later without copy-pasting the regex.

### `v1.4.3` — Dedupe shared DOM/UI mechanics into Utils

A tech-debt pass, not a feature release: no shortcut, panel layout, or
behavior is meant to change for an annotator using the script, with one
explicit exception called out below.

**Panel drag-to-move and resize** — hand-rolled independently in Scoring
Shortcuts' panel, Remark Composer's popover, and QC Compare's panel, with
real drift between the three copies (only two of them clamped the dragged
panel into the viewport) — are now `Utils.makeDraggable`/
`Utils.makeResizable`. Each caller still owns its own storage key and decides
what to persist via its own `onDrop` callback, so this is shared *mechanism*,
not shared *state* — see the "Modules stay behaviorally isolated" ground
rule. **Explicit behavior fix:** Remark Composer's popover now also clamps
into the viewport while dragging, matching the other two panels — previously
it was the only one of the three that could be dragged fully off-screen.

**The cascader-popup helpers** (`popupsVisible`/`edgeGap`/
`closeOpenCascaders`) — byte-for-byte identical between Scoring Shortcuts and
QC Compare, both driving the same Ant Design cascader controls — moved to
`Utils` too. Each module's own adjacency threshold (`ADJACENT_GAP_PX`, 100 in
Scoring Shortcuts vs. 120 in QC Compare) and "which item on the path" logic
stayed local, since those differ by design.

**`data-module-name` → Trans-number parsing and reading a cascader's
selected-label text** — written independently three times (`/^Trans(\d+)
Score$/`, `/^Trans(\d+)$/`, and the `.ant-select-selection-item` text read) —
are now `Utils.transNumFromModuleName(mod, suffix)` and `Utils.readSelected(mod)`.

**JSON localStorage read/write** (`Utils.readJSON`/`Utils.writeJSON`) absorbs
the repeated try/catch + `JSON.parse`/`stringify` boilerplate every panel's
position/size persistence had; which key to use and what shape to store is
still each module's own decision.

No storage keys were renamed (see "Storage keys" above) and no new ones were
added.

### `v1.4.0` — Module split into `@require`d files; submit check moved to Remark Composer; Remarks auto-grow removed

This is the tech-debt refactor: the script was one 3,851-line file with
three modules nested in a single closure, which had become hard to read and
was actively coupling behavior across modules that shouldn't have been
coupled. Nothing in this release changes the platform-facing scoring
behavior of Modules 1/3 beyond what's listed below — it's a structural
split plus the specific reassignments requested alongside it.

**The file split into `src/utils.js`, `src/trans-cursor.js`,
`src/scoring-shortcuts.js`, `src/remark-composer.js`, and
`src/qc-compare.js`**, each loaded via `@require` from this repo; the
`.user.js` file is now just the `@require` list and the boot sequence. Each
file wraps its body in its own IIFE and publishes through a single `window.TL`
namespace object, since `@require`d files share one global scope with no
code-splitting — every file downloads and executes on every page load
regardless of URL, same as before; only which module's `start()` decides to
act on a given URL was ever conditional, and that's unchanged. See "Code
layout" above.

**The submit-check system moved from Scoring Shortcuts to Remark Composer,
wholesale.** `Z` (cycle Label Check / Submit Check / Check Off) and `Enter`
(run the check) now live in `src/remark-composer.js`, including the
empty-row auto-advance timer and the check-mode badge (now shown in the
Remark Options window's header instead of the scoring panel's). Remark
Composer reads label-completeness through one new read-only method Scoring
Shortcuts exposes, `checkCompleteness()`, rather than duplicating or
reaching into Scoring Shortcuts' own DOM-reading internals — see "Ground
rules" above for why this is a narrower exception than genuinely shared
state. The persisted check-mode `localStorage` key
(`trans-tool:nova-score-check-v1`) was deliberately **not** renamed, since
it's a stored user preference and renaming it would silently reset every
existing install's saved mode.

**`Alt` was dropped entirely** as a check trigger — it was not carried into
Remark Composer. `Enter` is now the only way to run the check.

**Scoring Shortcuts' final keyboard surface:** `C` / `X` / `1`–`9` / arrows /
`P` only. `Z`, `Enter`, and `Alt` are gone from this module (see above).

**The Remark Options window is now a persisted, adjustable window** like
Scoring Shortcuts' own panel, instead of resetting to a fixed size on every
open: position and size survive a reload (`trans-tool:nova-remark-pos-v1`,
`trans-tool:nova-remark-size-v1`), and its corner-drag resize now sets both
width and height (previously width-only reasoning didn't apply here — its
content isn't reflowing text with an auto-fit height the way Scoring
Shortcuts' panel is).

**QC Compare's help/legend toggle moved from `P` to `O`**, matching Remark
Composer's open/close key so both "adjustable window" modules share the same
open/close mnemonic. Safe because the two modules are URL-exclusive — QC
Compare only runs on `/quality_` pages, Remark Composer never does — so
there's no runtime key clash either way this was decided. QC Compare's
pre-existing auto-verdict-select rule (Annotator 1 → "1", Annotator 2 → "3",
via `ensureVerdict()`) is unchanged; it already existed and already only ran
on the same pages, so nothing needed to move.

**The "keep the Remarks field as tall as its content" feature (v1.3.2) was
removed outright**, along with `Utils.autoGrowTextarea` and the
`GROWN_EVENT` plumbing QC Compare's highlight overlay used to listen for
(that overlay still re-syncs correctly from its other triggers — typing,
scrolling, tab switches, row changes — so nothing else depended on the
removed event). The Remarks field is back to the platform's native small,
internally-scrolling textarea on both pages.

**Deferred:** Module 4 (Single-model Reference, "Histo_DB" in planning —
see "Not yet built" above) was going to be the next feature added on top of
the pre-split codebase; it's now deferred to `v1.5`, after this refactor.

### `v1.3.5` — Check mode persists, legends simplified, Alt check trigger, Remark/Rewrite keyboard selection

Five changes: persistence and legend cleanup following `v1.3.4`, plus two
new behaviors — `Alt` as a second check trigger in Module 1, and arrow-key
selection extended into Remarks +Add / Rewrite in Module 3.

**The submit check mode now survives a reload.** Previously `checkModeIdx`
was session-only by explicit design (see `v1.3.4`'s "quietly on a
non-default mode" reasoning) — this reverses that: it's now saved to
`localStorage` under `trans-tool:nova-score-check-v1` on every `Z` cycle and
reloaded in `start()`. A brand-new session with nothing yet stored still
starts on Label Check (index 0), so the reversal only affects a session that
already chose something else — a reload mid-row no longer silently drops a
reviewer who deliberately switched to Submit Check or Check Off back into
Label Check.

**Both modules' legends were compacted.** Module 1's separate `3 3 Points` /
`2 2 Points → label (1–9 pick)` lines became one `1–9 Label/Score Selection`
line (display only — the keys themselves are unchanged), and `P`'s label
changed from "Show/hide window" to "Show/hide Legend". Module 3's help text
was a full prose paragraph explaining Swap/Undo/Add by hand; it's now the
same compact `<span>` row-list style Module 1 uses, matching the visual
language across both modules.

**Module 3 (QC Compare) remapped Swap and gained `P`.** Swap moved from `S`
to `Z` (freeing `S`, unused since), pushing erase/clear from `Z` to `X` —
the same `Z`→check-cycle / `X`→erase pattern `v1.3.4` established in Module
1, so the two modules' key layouts now read the same way even though they do
different things. `P` toggles the help/legend panel by flipping the same
`helpOpen` flag and calling the same `applyHelp()` the panel's own `▸`/`▾`
triangle already used — no new toggle logic, just a second way to trigger
the existing one.

**Module 1 gained `Alt` as a second, additive check trigger.** Previously
the completeness check only ran on Enter; `Alt` alone now runs the exact
same check (`performCheck`, factored out of the old inline Enter handler) at
any time, in both Label Check and Submit Check mode, without needing to
press Enter. It's purely additive — Enter's own behavior, including Submit
Check's synthetic Space on a clean pass, is unchanged, and `Alt` never
submits by itself (it can only trigger the same synthetic Space that a clean
Enter would). Real `Alt+X` combos are unaffected — only a bare `Alt` press
is special-cased, ahead of the modifier-combo guard that still bails on
everything else.

**Module 3 (QC Compare)'s arrow-key selection now continues past the last
Translation into Remarks +Add and Rewrite.** `↓` from the last selectable
Translation moves into Annotator 2's Remarks lines that have a "+ Add"
button (skipping blank lines), then into Rewrite if it's renderable, then
stops — no wraparound, mirroring how `TransCursor.step` already clamps at
either end of the Translation list; `↑` walks back the same way. Both are
scoped to Annotator 1's tab (the tab the +Add buttons and Rewrite's "Swap →"
control actually render on) and reset on every row change. `Z` now does the
context-appropriate thing for whichever is selected: on a Remark line, the
same one-shot append `+ Add` already did; on Rewrite, the same adopt/undo
toggle its "Swap →"/"Undo" buttons already did. Neither is new business
logic — both keyboard paths call the exact same functions the existing mouse
clicks did (`appendRemarkLine`, `adoptFieldText`/`undoFieldText`).
`←`/`→` (column toggle) stay a Translation-only concept and no-op while a
Remark line or Rewrite is selected.

### `v1.3.4` — Submit Check ternary, shortcut remap, legend cleanup

The submit blocker becomes a 3-way cycle instead of a plain on/off, plus the
key remapping that made room for it.

**`Z` (was `B`) now cycles three modes instead of toggling one.** *Label
Check* is the old default: block Enter on an incomplete label, let a clean
Enter through untouched. *Submit Check* adds real teeth — on a clean check
it also synthesizes the platform's native Space keypress
(`dispatchNativeSpace`, a real `keydown`+`keyup` pair targeted at
`document.activeElement`), so a clean Enter both checks and submits in one
press. *Check Off* is unchanged: no check at all. This is a second
deliberate exception to "the script only clicks for you, never for itself"
(the first was the blocker itself, in `v1.3.2`) — Submit Check mode does
drive a real submission, but only after the identical completeness check the
other two modes share, and only as the direct result of the user's own
Enter press, never on a timer or silently. A clean pass in any mode now also
shows a green confirmation toast (`.tl-toast-ok`) instead of staying silent,
so a passed check is as visible as a blocked one.

**Keys remapped to make room.** Erase moved `Z`→`X`; `Confusing` stays `C`.
The Remark Composer's open/close shortcut moved `R`→`O` and its user-facing
name changed to "Remark Options" (the internal module name and identifiers
are unchanged — renamed in the UI only, same pattern `v1.3.2` used for
Adopt→Swap).

**Legend reorganized:** the check-cycle line moved to the top, and the two
arrow-key lines (move translation / swap column) merged into one "Move
Translation Focus" line.

**Known gap carried forward:** the `AGENTS.md` reconciliation flagged as
"next up" in `v1.3.3` still hasn't happened — the file isn't present
anywhere in this repo (tracked or untracked), so the script header's pointer
to it is currently a dead reference rather than just stale content. Worth
resolving before it causes real confusion for a new reader.

### `v1.3.3` — Submit check moved to Enter, full-translation quoting fixed

Two changes, both refinements of v1.3.2 features rather than new surface.

**The submit blocker now holds back Enter instead of Space.** Space goes back
to being the platform's untouched native submit key, exactly like before
`v1.3.2`. Same completeness check, same toast, same `B` toggle — only the key
it's watching changed. (Announced badge text, toast copy, and the panel
tooltip were all updated to match.)

**Quoting an entire translation (`Q`) now works.** The check that a selection
stays inside one translation used to walk `anchorNode`/`focusNode` up to the
nearest `.preview-content` via `.closest()` — which only ever walks *upward*.
Selecting a whole translation (dragging past the last character, or releasing
in the blank space below the last line) is a real `Selection`/`Range` quirk:
the browser resolves that boundary to `.preview-content`'s *parent*, not a
node inside it, so `.closest()` could never recognize it and the quote was
rejected as "outside the translation" — even though only one translation was
ever touched. Fixed by checking which `TransN` *container* the selection's
`Range` intersects (`Range.intersectsNode`) instead of which `.preview-content`
its endpoints happen to resolve to. A selection that actually spans two
translations is still rejected, since a real cross-translation drag
intersects two distinct containers. Verified against the exact escaped-
boundary case in a real browser (not just reasoned about) — see the commit
for the repro.

**Next up:** the file header points readers at `AGENTS.md` "in this repo" for
the full feature reference, but it isn't actually tracked in git and its
content has drifted — it still describes Module 3 as having no keyboard
shortcuts of its own, which stopped being true in `v1.3.2`. Reconciling
`AGENTS.md` with the shipped code (and deciding whether it belongs in the
repo at all) is the plan for `v1.3.4`, before that release adds anything new
on top.

### `v1.3.2` — Submit blocker, QC keyboard, Swap, full-height Remarks

Four changes, plus one refactor that made two of them cheap.

**Space no longer submits an under-labelled row.** Score and label are one
cascader whose value is a path, so it's easy to stop on a non-leaf — bare
`2 Points` — and submit without noticing. Space is now held back while any
populated translation is incomplete, with a toast naming which ones. `B`
toggles the check (session-only, so a refresh restores it).

Two catches, both exact string comparisons: nothing selected, or exactly
`2 Points`. Depth deliberately isn't counted — the display joins levels with
`" / "` *and* some labels contain `" / "` themselves, so a complete
`2 Points / Authenticity / Unauthentic Vocabulary / Collocations` has *more*
separators than an incomplete `2 Points / Authenticity`. The check is derived
from the live DOM rather than tracked as a flag, so a label set with the mouse
counts exactly like one set with `0`–`9`. The script only suppresses the
keystroke — it never looks for or clicks the submit button — so clicking
Submit with the mouse is an override for free.

**QC Compare has a keyboard.** It was mouse-only by design; now `↑`/`↓` select
a translation and `←`/`→` toggle column (Trans1–3 / Trans4–7), matching Module
1 exactly, plus `3`/`C`/`Z`/`2` to relabel and `0`–`9` to pick a 2-Points
label. Nothing had to be arbitrated: Modules 1 and 2 both bail out on
`/quality_` pages, so the keyboard there was entirely unclaimed. Label mode is
derived from whether a menu is actually open rather than tracked in a flag —
without that, `2` then `3` could never reach label item #3.

**Adopt is now Swap, bound to `S`.** `adopted`/`undoAdopt` were already a
clean toggle, so one key does both directions. Renamed in the UI only; the
function names, data attributes and CSS classes keep `adopt`/`undo`, since
renaming those would churn the click delegation for nothing.

**The Remarks field grows to fit its content** on both pages, instead of
scrolling inside a small box. Growth is unbounded on purpose — a cap would
reintroduce internal scrolling for exactly the long remarks this fixes. This
needed NOVA's own fixed module height relaxed, and it retires `v1.3.1`'s
scroll-the-field-to-the-new-line step, which is meaningless once nothing
scrolls.

**Refactor:** the active-translation cursor is now one shared `TransCursor`
instead of a copy in each module — this is what let Module 3's arrows match
Module 1's semantics for free. It deals only in Trans numbers, never indices,
which is forced rather than cosmetic: Module 3 re-queries its score modules on
demand and the platform's re-renders replace those nodes, so an index into any
snapshot goes stale by construction. It's the second piece of cross-module
code after `Utils`.

Migrating Module 1 onto it fixed a latent bug in `commitLabelAndAdvance`,
which read a value back by index into one array but advanced by index into a
freshly re-read one — a list shift mid-label-pick could have landed the
advance on the wrong translation. Carrying the Trans number instead makes that
mismatch impossible to express.

### `v1.3.1` — Module 3: Remarks + Add now focuses the field it just wrote to

The + Add button's write never depended on focus, but the click itself never
moved focus into the Remarks field — so the step felt unreliable unless
you'd already clicked into the field by hand: the write landed, but there
was no visible caret, and if the box was scrolled, the newly appended line
could be out of view.

Fix: one animation frame after the write, focus the field, place the caret
at the end, and scroll the field's own content so the new line is visible.
Reuses the same deferred-focus pattern already used elsewhere in the script
for the identical problem (synchronous focus right after a click loses a
fight with the browser pulling focus back toward the button just clicked).

### `v1.3.0` — Module 3 (QC Compare) added, rebuilt fresh

Module 3 handles the separate quality-check pass: reads both annotators'
scores/Remarks/Rewrite, overlays the differences on Annotator 1's view, and
lets a reviewer adopt or undo the other annotator's value with one click.

Faithful port of the diff/adopt/undo engine for scores and Rewrite,
re-verified line-by-line against source — the two-tab scrape, the
cascade-matching fix for multi-level scores, the lazy-load self-correction,
the sibling-box DOM insertion, and the 3-Points-with-remark validation all
match with no behavior change. The verdict-button click is a plain
fire-and-forget, idempotent click — deliberately no reload-on-failure
fallback (an earlier experiment added one; its retry guard wasn't
loop-proof and could leave the page reloading indefinitely, so it was left
out).

Two deliberate departures from the earlier baseline:
- Verdict buttons are driven to "1" / "3" instead of "correct" / "wrong" —
  same underlying control, different target values.
- Remarks uses a stateless per-line "+ Add" button instead of a whole-field
  Adopt/Undo: each line of Annotator 2's Remarks gets its own button that
  appends just that line to Annotator 1's Remarks, never reading or
  overwriting what's already there. Rewrite keeps the whole-field pattern.

New: the panel's summary line names what's still outstanding (which Trans
numbers disagree, plus Rewrite if it does) instead of just a diff count.

### `v1.2.4` — Module 2: bidirectional Remarks sync, `Q` fallback focus

- Typing directly into the platform's real Remarks field now syncs back
  into the composer box live (new delegated input listener; value-equality
  guard prevents feedback loop with the existing composer→platform
  mirroring).
- `Q` with nothing selected now focuses the composer's edit box instead of
  just showing a hint — makes select → `Q` (quote) → `Q` (focus box) → type
  reliable.

### `v1.2.3` — Module 2 bugfix: layout was sideways; marked finalized

- **Bugfix:** `1.2.2`'s flexbox layout never got `flex-direction: column`,
  so content laid out horizontally instead of stacked. One-line fix.
- Module 2 (Remark Composer) marked finalized as of this version.

### `v1.2.2` — Module 2: resizable popover, red reset button

- Corner-grab resize, both axes, can grow or shrink (unlike Module 1's
  shrink-only resize).
- Resize is session-ephemeral, never persisted — resets to the default size
  every time it's opened.
- Layout switched to flexbox so the chip grid scrolls instead of clipping
  when resized.
- Settings modal reset button is now a small red icon; also resets popover
  size immediately (chip reset still requires Save).

### `v1.2.1` — Module 2 restored + popover-visibility bugfix

- Merged `1.0.2`'s Module 1 changes into the `1.2.0` build (temporarily
  reverted for the `1.0.2` redo).
- **Bugfix:** popover never appeared — `style.display = ''` fell back to the
  stylesheet's `display:none`. Fixed with an explicit `'block'`.

### `v1.2.0` — Module 2 (Remark Composer) added

- Chip palette, smart separators, live highlight overlay, full settings
  editor — faithfully ported.
- Quoting redesigned: title-click still inserts a `Trans N` reference;
  excerpt quoting is now select-then-`Q` (plain browser selection, no
  drag-takeover/word-snapping) instead of automatic-on-mouseup.
- `Q` only means "quote" while the composer is active — no conflict with
  Module 1's shortcuts.

*(There's no `1.1.x` — the project skipped from `1.0.2` straight to `1.2.0`
when Module 2 was added.)*

### `v1.0.2` — Module 1

- `Q`/`E` removed as navigation keys — arrows only.
- Columns redefined: Trans1–3 (left) / Trans4–7 (right).
- Left/Right always toggle column regardless of key; remembers your last
  position in each column (persists across rows) instead of a fixed mirror
  slot.
- Resize is width-only now; height always auto-fits content.

### `v1.0.1` — Module 1

- `Z`: erase the active translation's score, stays put (doesn't advance).
- `P`: show/hide the panel; works even while shortcuts are OFF.
- Shrink-only resize (floor 260×90px), persisted across reloads.
- Left/Right: jump to the mirrored translation, fixed offset (Trans7
  unreachable).

### `v1.0.0` — Clean rewrite baseline

Phase 0 (shared utilities) and Phase 1 (Module 1: Scoring Shortcuts) plus
Module 2 (Remark Composer) complete. A clean, no-behavior-change rewrite of
the original userscript into a single-file, well-commented baseline.

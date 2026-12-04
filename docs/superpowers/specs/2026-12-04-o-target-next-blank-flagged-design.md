# O opens on the next flagged translation that still needs a remark (v1.5.8) — design

## Why

With two or more translations flagged in "Likely need remarks", `O` (and `Q`
with the window closed) keeps opening on the first one, even after it already
has a remark. The annotator then quotes into the same box again and again.
Each open should land on the next flagged translation whose remark is still
blank, so a row with several flagged translations is worked through in order.

## The rule (user's decisions)

1. **Flagged** = exactly what the "Likely need remarks" line lists: a
   translation with text whose score `Utils.needsRemark` says needs a remark
   (any 2 Points label including bare `2 Points`, and `Confusing / Other /
   open feedback`). Unscored, 3 Points, bare `Confusing` and the
   self-explanatory Confusing leaves are **not** flagged and are no longer
   chosen as the opening target.
2. **The opening target** is the first flagged translation, in Trans-number
   order, whose Remarks box is blank. "Next" means the next flagged one with a
   blank box, never an unflagged translation.
3. **Fallback:** if no flagged translation has a blank box (all are filled, or
   none is flagged), the target is Trans1, and the window says so explicitly
   in its hint line.
4. **When the rule runs:** every time the window opens, by `O` or by `Q` with
   the window closed. While the window is open nothing re-picks: typing,
   chips and `Q` go to the currently selected translation.
5. **Existing tests** in `remark-target-selection.spec.js` (and any other
   spec that relied on the old opening rule) are migrated under a guarded
   procedure, so that only tests about the opening rule change their
   expectations.

## Approaches considered

- **A. Change `initialTarget()` to the flagged-and-blank rule (chosen).** One
  function, already called on every open and on row change; the flag test
  reuses `Utils.needsRemark`, so the target and the "Likely need remarks" line
  can never disagree.
- B. Remember the last translation written to and step past it on the next
  open. Rejected: breaks when remarks are typed by hand or cleared, and state
  across opens is what made earlier versions fragile.
- C. Keep the old rule and only skip a target whose box is filled. Rejected:
  still lands on unscored and self-explanatory Confusing translations, which
  is the disagreement with the "Likely need remarks" line the user wants gone.

## Calls made by Claude (correct any of these)

- **Blank** = the Remarks textarea's value trimmed is empty (whitespace-only
  counts as blank, the same as the Submit Check gate). A flagged translation
  with no Remarks textarea is skipped.
- **Fallback hint copy:** `Current: Trans1 — every flagged translation already
  has a remark` when something is flagged, and `Current: Trans1 — no
  translation is flagged as needing a remark` when nothing is. If the row has
  no Trans1 Remarks, the first available translation is named instead.
- **The fallback hint stays** until the next hint replaces it (an arrow move,
  a quote message) or the window closes; it does not fade after 5 seconds.
- **Row change while open** re-picks the target with the new rule, as the
  current code already does (the old row's target no longer exists).
- The one-shot "first ArrowUp jumps to Trans1" is unchanged.
- QC Compare is untouched.

## Non-goals

- No change to what counts as "needs a remark" (`Utils.needsRemark`).
- No change to the Submit Check gate, chips, quoting rules, or the arrow keys.

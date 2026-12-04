# v1.5.8 live checklist — O opens on the next flagged blank remark

Run on a real NOVA annotation row after Tampermonkey has picked up v1.5.8 (the
scoring panel's version badge reads `v1.5.8`).

1. Score two translations with a 2 Points label (say Trans2 and Trans5), the
   rest 3 Points. Press `O`. The outlined Remarks box is Trans2, and the
   "Likely need remarks" line lists Trans2 and Trans5.
2. Select some text in any translation and press `Q`. The quote lands in
   Trans2. Press `O` to close, then `O` again. The target is now Trans5.
3. Type a remark straight into Trans5's own Remarks box on the page (window
   closed). Press `O`. The target is Trans1 and the hint line reads
   "Current: Trans1 — every flagged translation already has a remark". Wait
   10 seconds: the hint is still there. Press ArrowDown: it changes to
   "Current: Trans2".
4. On a row scored all 3 Points, press `O`. The target is Trans1 and the hint
   reads "Current: Trans1 — no translation is flagged as needing a remark".
5. Score one translation `Confusing / Task input issue` and another
   `Confusing / Other / open feedback`. Press `O`. The target skips the Task
   input issue translation and lands on the Other / open feedback one.
6. With the window open on Trans5, press ArrowUp to move to a translation that
   already has a remark, select text, press `Q`. The quote is appended to that
   translation (two spaces before it), not moved elsewhere.
7. Submit the row. On the next row the target follows the same rule.

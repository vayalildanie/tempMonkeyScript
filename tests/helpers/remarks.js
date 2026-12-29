// NOVA's per-translation Remarks textareas and the Remark Composer (#rmd-*).
// Trans2's module is spelled "Trans 2 Remarks" (with a space) in the capture,
// so every lookup accepts both spellings.
const { expect } = require('@playwright/test');

// Trans number of a Remarks module label ("Trans3 Remarks" or "Trans 2
// Remarks"), or null. Page-side code can't close over this, so it is passed
// into page.evaluate as source text.
function transNumFromRemarksLabel(label) {
  const m = /^Trans ?(\d+) Remarks$/.exec(label || '');
  return m ? parseInt(m[1], 10) : null;
}
const TRANS_NUM_SRC = transNumFromRemarksLabel.toString();

// Page-side Remarks values as NOVA's own field delivers them: the native value
// setter, then an `input` event unless `input: false` (a platform lazy load
// fires none). `map` is { n: text }.
function setRemarks(page, map, { input = true } = {}) {
  return page.evaluate(({ map, input, src }) => {
    const transNumFromRemarksLabel = (0, eval)(`(${src})`);
    Object.keys(map).forEach((k) => {
      const mod = Array.from(document.querySelectorAll('[data-module-name]'))
        .find((m) => transNumFromRemarksLabel(m.getAttribute('data-module-name')) === Number(k));
      const ta = mod.querySelector('textarea');
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(ta, map[k]);
      if (input) ta.dispatchEvent(new Event('input', { bubbles: true }));
    });
  }, { map, input, src: TRANS_NUM_SRC });
}
const setRemark = (page, n, text, opts) => setRemarks(page, { [n]: text }, opts);

// { n: value } of every Remarks textarea on the page.
function remarksValues(page) {
  return page.evaluate((src) => {
    const transNumFromRemarksLabel = (0, eval)(`(${src})`);
    const out = {};
    document.querySelectorAll('[data-module-name]').forEach((mod) => {
      const n = transNumFromRemarksLabel(mod.getAttribute('data-module-name'));
      if (n !== null && !(n in out)) out[n] = mod.querySelector('textarea').value;
    });
    return out;
  }, TRANS_NUM_SRC);
}

// Polls until the listed translations' Remarks equal `expected` ({ n: text }).
async function expectRemarks(page, expected) {
  await expect.poll(async () => {
    const all = await remarksValues(page);
    const out = {};
    Object.keys(expected).forEach((k) => { out[k] = all[k]; });
    return out;
  }).toEqual(expected);
}

// Trans numbers of the Remarks modules carrying the composer's target highlight.
function activeTargets(page) {
  return page.evaluate((src) => {
    const transNumFromRemarksLabel = (0, eval)(`(${src})`);
    return Array.from(document.querySelectorAll('.rmd-active-target')).map((el) => {
      const n = transNumFromRemarksLabel(el.getAttribute('data-module-name'));
      return n !== null ? n : el.getAttribute('data-module-name');
    });
  }, TRANS_NUM_SRC);
}

// Polls until exactly Trans `n` is the composer's target. `message` names the
// step in a failure.
async function expectTarget(page, n, message) {
  await expect.poll(() => activeTargets(page), message ? { message } : undefined).toEqual([n]);
}

// A Remarks module and its textarea, for mouse tests (TransN Remarks spelling;
// Trans2's "Trans 2 Remarks" is not matched).
const remarkArea = (page, n) => page.locator(`[data-module-name="Trans${n} Remarks"]`).first();
const remarkField = (page, n) => page.locator(`[data-module-name="Trans${n} Remarks"] textarea`).first();

// Parks the floating composer at the top left so it never covers a Remarks
// textarea in the right column that a test clicks for real.
const keepComposerClear = (page) => page.addStyleTag({ content: '#rmd-popover { left: 16px !important; top: 0 !important; }' });

// Selects the whole text of Trans `n` and returns it trimmed.
function selectTrans(page, n) {
  return page.evaluate((n) => {
    const el = document.querySelector(`[data-module-name="Trans${n}"] .preview-content`);
    const range = document.createRange();
    range.selectNodeContents(el);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    return el.textContent.trim();
  }, n);
}

// Builds one named selection in the page and returns its raw text.
function makeSelection(page, key) {
  return page.evaluate((key) => {
    const q = (s) => document.querySelector(s);
    const text = (n) => q(`[data-module-name="Trans${n}"] .preview-content`);
    const noteBody = q('[data-module-key="NoteTrans"] #content');
    const noteHead = q('[data-module-key="NoteTrans"] h1');
    const ctx = q('[data-module-name="Context-EN"] .preview-content');
    const expandBtn = q('[data-module-key="NoteTrans"] .expand-btn');
    const imageList = q('[data-module-key="NoteTrans"] .image-list-container');
    const r = document.createRange();
    const toEnd = (el) => r.setEnd(el, el.childNodes.length);
    switch (key) {
      case 'whole': r.selectNodeContents(text(5)); break;
      case 'part': {
        const t = text(2).querySelector('span span').firstChild;
        r.setStart(t, 6);
        r.setEnd(t, 17);
        break;
      }
      case 'parent-boundary': {
        const pc = text(4);
        r.setStart(pc, 0);
        r.setEnd(pc.parentElement, Array.prototype.indexOf.call(pc.parentElement.childNodes, pc) + 1);
        break;
      }
      case 'note-body': r.selectNodeContents(noteBody); break;
      case 'note-heading-and-body': r.setStart(noteHead, 0); toEnd(noteBody); break;
      case 'tagged':
        text(6).textContent = '<content1>Tagged words here</content1>';
        r.selectNodeContents(text(6));
        break;
      case 'two-translations': r.setStart(text(4), 0); toEnd(text(5)); break;
      case 'note-into-collapse': r.setStart(noteBody, 0); toEnd(expandBtn); break;
      case 'note-through-pictures': r.setStart(noteHead, 0); toEnd(imageList); break;
      case 'collapse-only': r.selectNodeContents(expandBtn); break;
      case 'note-and-translation': r.setStart(noteBody, 0); toEnd(text(1)); break;
      case 'context-and-translation': r.setStart(ctx, 0); toEnd(text(1)); break;
      case 'context-only': r.selectNodeContents(ctx); break;
      case 'context-part': {
        const t = ctx.querySelector('span span').firstChild;
        r.setStart(t, 0);
        r.setEnd(t, 16);
        break;
      }
      case 'context-and-note': r.setStart(ctx, 0); toEnd(noteBody); break;
      case 'context-title-and-text': r.setStart(q('[data-module-name="Context-EN"] .title-text'), 0); toEnd(ctx); break;
      case 'title-and-text': r.setStart(q('[data-module-name="Trans5"] .title-text'), 0); toEnd(text(5)); break;
      case 'select-all': r.selectNodeContents(document.body); break;
      default: throw new Error(`unknown selection ${key}`);
    }
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(r);
    return sel.toString();
  }, key);
}

// The composer's own editable textarea.
const edit = (page) => page.locator('#rmd-edit');

// A chip click or quote re-focuses #rmd-edit one animation frame later, so wait
// for that before blurring, or the late focus lands after the blur.
async function blur(page) {
  await expect.poll(() => page.evaluate(() => document.activeElement && document.activeElement.id)).toBe('rmd-edit');
  await page.evaluate(() => document.activeElement.blur());
}

// Opens the composer with O and waits for it.
async function openComposer(page) {
  await page.keyboard.press('o');
  await expect(page.locator('#rmd-popover')).toBeVisible();
}

module.exports = {
  setRemarks,
  setRemark,
  remarksValues,
  expectRemarks,
  activeTargets,
  expectTarget,
  remarkArea,
  remarkField,
  keepComposerClear,
  selectTrans,
  makeSelection,
  edit,
  blur,
  openComposer,
};

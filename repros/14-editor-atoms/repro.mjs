import { finish, launch, refusal, report } from './harness.mjs';

const field = `document.querySelector('[data-testid=field]')`;
const caretAtEnd = `(() => { const f = ${field}; f.focus(); const r = document.createRange(); r.selectNodeContents(f); r.collapse(false); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); })()`;
const caretOffset = `(() => { const f = ${field}; const sel = getSelection(); if (!sel.rangeCount) return null; const r = document.createRange(); r.selectNodeContents(f); r.setEnd(sel.getRangeAt(0).startContainer, sel.getRangeAt(0).startOffset); return r.toString().length; })()`;
{
  const s = await launch('faces-caret');
  await s.js(caretAtEnd); await s.settle();
  const before = { text: await s.js(`${field}.textContent`), caret: await s.js(caretOffset) };
  await s.carrier.call('Input.insertText', { text: 'x' }); await s.settle();
  const afterX = { text: await s.js(`${field}.textContent`), caret: await s.js(caretOffset), pills: await s.js(`${field}.querySelectorAll('[data-atom], .md-atom, [class*=atom]').length`) };
  await s.carrier.call('Input.insertText', { text: 'y' }); await s.settle();
  const afterY = await s.js(`document.querySelector('[data-testid=out]').textContent`);
  console.log(`\n  caret at the end of "hi @ada there", type "x": the input action sets atomFaces for @ada, which arrives for an atom already drawn`);
  console.log(`  before: ${JSON.stringify(before)}; after "x": ${JSON.stringify(afterX)}`);
  report('the source after typing "x" then "y" at the end', afterY, 'hi @ada therexy');
  await s.close();
}
{
  const s = await launch('markdown-shown');
  const shown = await s.js(`(() => { const f = ${field}; return { emphasis: f.querySelectorAll('em, i, [class*=em], [class*=italic]').length, heading: f.querySelectorAll('h1, [class*=heading], [class*=h1]').length, lines: [...f.children].map((c) => c.className) }; })()`);
  console.log(`\n  a token field (atoms="mention") holding "*word* for @ada" and "# not a heading": ${JSON.stringify(shown)}`);
  report('the field draws no Markdown other than its atoms: [emphasis elements, heading elements]', [shown.emphasis, shown.heading], [0, 0]);
  await s.close();
}
refusal('a field whose atoms are its only markup (atoms without markup="markdown")', 'plain-field');
refusal('an atom read as text with its name (role="text")', 'role-text');
refusal('which part of an atom a press reached (a remove button on a token)', 'atom-part');
finish();

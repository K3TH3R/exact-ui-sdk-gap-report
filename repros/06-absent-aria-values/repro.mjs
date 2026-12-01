import { finish, launch, report } from './harness.mjs';

const s = await launch('app');
const aria = (testId) => s.js(`Object.fromEntries([...document.querySelector('[data-testid=${testId}]').attributes].filter((a) => a.name.startsWith('aria-')).map((a) => [a.name, a.value]))`);
report('listbox with aria-activedescendant bound to ""', await aria('list'), { 'aria-label': 'Fruits' });
report('link with aria-current bound to ""', await aria('link'), {});
report('button with aria-keyshortcuts bound to ""', await aria('save'), {});
report('slider with aria-valuenow bound to ""', await aria('slider'), { 'aria-label': 'Volume', 'aria-valuemin': '0', 'aria-valuemax': '100' });
report('tree leaf whose aria-expanded is a bool: there is no value that leaves it out', await aria('leaf'), {});
const ax = await s.tree(null, { ax: true, limit: 200 });
const slider = ax.ax.elements.find((e) => e.role === 'slider');
report('the value Chromium exposes for that slider (tree --ax)', slider?.value ?? null, null);
await s.close();
{
  const f = await launch('field-hints');
  const attrs = await f.attrs('field', ['spellcheck', 'autocapitalize', 'autocorrect', 'enterkeyhint', 'inputmode']);
  report('an input whose spellcheck, autocapitalize, autocorrect, enterkeyhint and inputmode are bound to "" (spellcheck="" turns spelling marks on)', attrs, { spellcheck: null, autocapitalize: null, autocorrect: null, enterkeyhint: null, inputmode: null });
  await f.close();
}
finish();

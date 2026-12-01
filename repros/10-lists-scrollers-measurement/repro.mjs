import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { exact, finish, launch, refusal, report } from './harness.mjs';

const q = (id) => `document.querySelector('[data-testid=${JSON.stringify(id)}]')`;
{
  const s = await launch('list-role');
  const wrapper = await s.js(`(() => { const o = ${q('o2')}; const w = o.parentElement; return { role: w.getAttribute('role'), posinset: w.getAttribute('aria-posinset'), setsize: w.getAttribute('aria-setsize') }; })()`);
  console.log(`\n  the host's wrapper around each authored option: ${JSON.stringify(wrapper)}`);
  const ax = await s.tree(null, { ax: true, limit: 200 });
  const roles = ax.ax.elements.filter((e) => ['o1', 'o2', 'o3', 'o4', 'o5'].includes(e.testId) && e.via === 'self').map((e) => e.role);
  report('the roles Chromium exposes for the five role="option" rows of a virtualized role="listbox" list', roles, ['option', 'option', 'option', 'option', 'option']);
  await s.close();
}
refusal('scrollIntoView on a virtualized list whose id is a prop of the component', 'list-scroll-prop');
{
  const s = await launch('list-end');
  await s.tap('jump'); await s.settle(); await s.clock('+1000'); await s.settle();
  const at = await s.js(`(() => { const l = ${q('rows')}; const r = ${q('row-1000')}; const lb = l.getBoundingClientRect(), rb = r.getBoundingClientRect(); return { scrollTop: Math.round(l.scrollTop), max: l.scrollHeight - l.clientHeight, rowBottomBelowPort: Math.round(rb.bottom - lb.bottom), focused: document.activeElement?.dataset?.testid ?? null }; })()`);
  console.log(`\n  after keeping and focusing row-1000 of 1,000 rows (estimated 40px, laid out shorter): ${JSON.stringify(at)}`);
  report('the focused last row is inside the list\'s port (its bottom no lower than the port\'s)', at.rowBottomBelowPort <= 0, true);
  await s.close();
}
{
  const s = await launch('scroll-metrics');
  await s.tap('read'); await s.settle();
  const answer = await s.js(`${q('out')}.textContent`);
  const dom = await s.js(`(() => { const e = document.getElementById('sc'); return e.scrollHeight + '/' + e.clientHeight; })()`);
  report('scrollMetrics("sc") on a plain scroll container (the DOM has scrollHeight/clientHeight)', answer, dom);
  await s.close();
}
{
  const client = join(exact, 'node_modules/playwright-core/index.mjs');
  const s = await launch('resize-loop');
  const url = await s.js('location.href');
  const chromium = (await s.logs({ all: true })).host.filter((l) => /^(console\.error|exception|error):/.test(l));
  console.log(`\n  a resize= action that mounts a box with resize= of its own; Chromium page errors: ${JSON.stringify(chromium)}`);
  let webkitErrors = null;
  if (existsSync(client)) {
    const { webkit } = await import(pathToFileURL(client).href);
    let browser = null;
    try { browser = await webkit.launch(); } catch (error) { console.log(`  WebKit skipped: ${error.message.split('\n')[0]}`); }
    if (browser) {
      const page = await browser.newPage();
      webkitErrors = [];
      page.on('pageerror', (e) => webkitErrors.push(`pageerror: ${e.message}`));
      await page.goto(url); await page.waitForTimeout(1500);
      console.log(`  WebKit ${browser.version()}: ${JSON.stringify(await page.evaluate('document.body.innerText'))}`);
      await browser.close();
    }
  }
  if (webkitErrors) report('page errors in WebKit (Playwright) for the same page', webkitErrors, []);
  else console.log('  (install Playwright WebKit in the Exact checkout to run the WebKit half: bunx playwright install webkit)');
  await s.close();
}
{
  const s = await launch('scroll-document');
  await s.tap('go'); await s.settle();
  const doc = await s.js('document.scrollingElement.scrollTop');
  console.log(`\n  scrollBy("page", 0, 200) on the root column of a page the document scrolls: document scrollTop ${doc}, the column's own ${await s.js(`document.querySelector('[data-testid=page]').scrollTop`)}`);
  report('the page scrolls by 200 (scrollBy takes a scroller id, and no id names the document)', doc, 200);
  await s.close();
}
finish();

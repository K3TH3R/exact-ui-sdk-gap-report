import { finish, launch, report } from './harness.mjs';

{
  const s = await launch('ax-states');
  const ax = await s.tree(null, { ax: true, limit: 200 });
  const mine = Object.fromEntries(ax.ax.elements.filter((e) => ['vol', 'feed'].includes(e.testId) && e.via === 'self').map((e) => [e.testId, e.states]));
  const chrome = {};
  for (const t of ['vol', 'feed']) {
    const { root } = await s.carrier.call('DOM.getDocument', { depth: 0 });
    const { nodeId } = await s.carrier.call('DOM.querySelector', { nodeId: root.nodeId, selector: `[data-testid="${t}"]` });
    const { nodes } = await s.carrier.call('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false });
    chrome[t] = Object.fromEntries((nodes[0].properties ?? []).filter((p) => ['orientation', 'busy'].includes(p.name)).map((p) => [p.name, p.value]));
  }
  console.log(`\n  Chromium's accessibility properties (CDP Accessibility.getPartialAXTree): ${JSON.stringify(chrome)}`);
  report('tree --ax states for a vertical slider (aria-orientation="vertical")', mine.vol?.orientation ?? null, 'vertical');
  report('tree --ax busy state for a feed with aria-busy=true (Chromium gives busy as the number 1)', mine.feed?.busy ?? null, true);
  await s.close();
}
{
  const s = await launch('fragment-link');
  const where = await s.js(`({ href: location.pathname + location.search.slice(0, 12), base: document.baseURI.replace(location.origin, ''), resolved: document.querySelector('[data-testid=help-link]').href.replace(location.origin, '') })`);
  console.log(`\n  before following link href="#help": ${JSON.stringify(where)}`);
  let after;
  try {
    await s.tap('help-link'); await s.settle();
    after = { ok: true, hash: await s.js('location.hash') };
  } catch (error) {
    after = { ok: false, error: error.message.split('\n')[0] };
  }
  report('after a tap on the fragment link, the driver still drives the page and it is at #help', after, { ok: true, hash: '#help' });
  await s.close().catch(() => {});
}
{
  const s = await launch('safe-area');
  await s.prefer({ 'safe-area': '47 0 34 0' });
  await s.clock('+100');
  const css = await s.js(`(() => { const d = document.createElement('div'); d.style.paddingTop = 'env(safe-area-inset-top)'; document.body.append(d); const v = getComputedStyle(d).paddingTop; d.remove(); return v; })()`);
  const read = await s.js(`document.querySelector('[data-testid=insets]').textContent`);
  console.log(`\n  after the test step prefer safe-area "47 0 34 0" and clock +100: env(safe-area-inset-top) computes ${css}; exactViewport() insets read "${read}"`);
  report('exactViewport()\'s safe areas follow prefer safe-area', read, '47 0 34 0');
  await s.close();
}
finish();

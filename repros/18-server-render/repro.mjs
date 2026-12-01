import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import { build, exact, finish, launch, report } from './harness.mjs';

const renderMjs = () => import(pathToFileURL(join(exact, 'host/web-js/render.mjs')).href);
const dist = (dir) => join(dir, 'target/web-dist');

async function serverRender(caseName, headers = {}) {
  const built = build(caseName);
  if (!built.ok) throw new Error(`case ${caseName} did not build:\n${built.output}`);
  const { pageServer } = await renderMjs();
  try {
    const page = await pageServer(dist(built.dir), undefined, () => {})('/', (name) => headers[name]);
    return { status: page.status, headers: page.headers, html: Buffer.from(page.body).toString() };
  } catch (error) {
    return { error: String(error.message ?? error).split('\n')[0] };
  }
}

async function served(caseName, init, steps) {
  const built = build(caseName);
  if (!built.ok) throw new Error(`case ${caseName} did not build:\n${built.output}`);
  const port = 40000 + Math.floor(Math.random() * 20000);
  const child = spawn(process.execPath, [join(exact, 'host/web-js/render.mjs'), dist(built.dir), '--serve', '--port', String(port)], { stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  child.stdout.on('data', (d) => { out += d; });
  child.stderr.on('data', (d) => { out += d; });
  for (let i = 0; i < 100 && !out.includes(`:${port}/`); i += 1) await sleep(100);
  const url = `http://127.0.0.1:${port}/`;
  const { chromium } = await import(pathToFileURL(join(exact, 'node_modules/playwright-core/index.mjs')).href);
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.addInitScript(init);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const load = async (query = '') => {
    await page.goto(url + query);
    await page.waitForLoadState('load');
    await page.waitForTimeout(1500);
  };
  try {
    return await steps({ ev: (expression) => page.evaluate(expression), load, errors });
  } finally {
    await browser.close();
    child.kill();
  }
}

for (const [caseName, route] of [['selectionchange-request', 'render=request'], ['selectionchange-cached', 'render=cached']]) {
  const page = await serverRender(caseName);
  console.log(`\n  a ${route} page holding one input with a selectionchange= handler, rendered by host/web-js/render.mjs pageServer: ${JSON.stringify(page.error ?? page.status)}`);
  report(`the server renders a ${route} page that holds a selectionchange= handler`, page.status ?? page.error, 200);
}

const TAKEOVER = `(() => {
  window.__records = [];
  new MutationObserver((list) => { for (const r of list) if (r.target.id) window.__records.push([r.target.id, r.oldValue]); })
    .observe(document, { subtree: true, attributes: true, attributeFilter: ['tabindex'], attributeOldValue: true });
  document.addEventListener('readystatechange', () => {
    if (document.readyState !== 'interactive') return;
    for (const el of document.querySelectorAll('[id]')) el.__fromServer = true;
    document.getElementById('name')?.focus();
  });
})()`;
const READ_TAKEOVER = `(() => {
  const held = {};
  const byId = {};
  for (const [id, old] of window.__records) (byId[id] ??= []).push(old);
  for (const [id, olds] of Object.entries(byId)) {
    const after = [...olds.slice(1), document.getElementById(id)?.getAttribute('tabindex')];
    if (after.at(-1) === '-1' && after.includes('0')) held[id] = after.join(' then ');
  }
  const ids = [...document.querySelectorAll('[id]')].filter((el) => /^(name|seat-)/.test(el.id));
  return {
    focused: document.activeElement?.id || document.activeElement?.localName,
    rebuilt: ids.filter((el) => !el.__fromServer).map((el) => el.id),
    tabStopsHeldInTakeover: held,
  };
})()`;
for (const caseName of ['takeover', 'takeover-portal']) {
  const seen = await served(caseName, TAKEOVER, async ({ ev, load, errors }) => { await load('?agent=1'); return { ...(await ev(READ_TAKEOVER)), booted: await ev('!!window.exact?.ready'), errors }; });
  console.log(`\n  ${caseName}: the page render.mjs --serve sent, in Playwright's Chromium, started at DOMContentLoaded (?agent=1), a field focused before the app ran, after the app took it over: ${JSON.stringify(seen)}`);
  if (caseName === 'takeover') {
    report('a grid cell bound to tabindex -1 never holds tabindex 0 while the app takes the page over', seen.tabStopsHeldInTakeover, {});
  } else {
    report('with a portal on the page: the server\'s elements are kept and the field keeps the focus taken before the app ran', { focused: seen.focused, rebuilt: seen.rebuilt }, { focused: 'name', rebuilt: [] });
  }
}

{
  const page = await serverRender('hints');
  const { sitePages } = await renderMjs();
  const asked = [];
  const site = await sitePages(dist(build('hints').dir))(null, '/', (name) => { asked.push(name); return name === 'cookie' ? 'theme=dark' : undefined; });
  console.log(`\n  a render=request page that reads exactViewport().prefersColorScheme: accept-ch "${page.headers['accept-ch']}", critical-ch ${JSON.stringify(page.headers['critical-ch'] ?? null)}; sitePages keeps ${JSON.stringify(Object.keys(site).filter((k) => k !== 'html'))}; the first visit, with no hint, renders "${/scheme \w+/.exec(page.html)?.[0]}"`);
  report('the page asks for the colour-scheme hint with Critical-CH, so a first visit is retried with it', /Sec-CH-Prefers-Color-Scheme/i.test(page.headers['critical-ch'] ?? ''), true);
  console.log(`\n  the request headers sitePages hands the render: ${JSON.stringify([...new Set(asked)])}`);
  report('the server\'s render of a request can read the request\'s Cookie header', asked.includes('cookie'), true);
  const { createServer } = await import('node:http');
  const { chromium } = await import(pathToFileURL(join(exact, 'node_modules/playwright-core/index.mjs')).href);
  const browser = await chromium.launch();
  const firstVisits = {};
  for (const critical of [false, true]) {
    const hints = [];
    const server = createServer((req, res) => {
      if (req.url === '/') hints.push(req.headers['sec-ch-prefers-color-scheme'] ?? null);
      res.writeHead(200, { 'content-type': 'text/html', 'accept-ch': 'Sec-CH-Prefers-Color-Scheme', ...(critical ? { 'critical-ch': 'Sec-CH-Prefers-Color-Scheme' } : {}) });
      res.end('<p>hint</p>');
    });
    await new Promise((ready) => server.listen(0, '127.0.0.1', ready));
    const context = await browser.newContext({ colorScheme: 'dark' });
    const page = await context.newPage();
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.waitForTimeout(300);
    await context.close();
    server.close();
    firstVisits[critical ? 'Accept-CH and Critical-CH' : 'Accept-CH alone'] = hints;
  }
  await browser.close();
  console.log(`  a plain Node server's first navigation from a fresh Chromium profile, the hint each request carried: ${JSON.stringify(firstVisits)} (Critical-CH makes the browser ask again with the hint)`);
}

for (const [caseName, route] of [['persisted', 'render=request'], ['persisted-client', 'render=client']]) {
  const FIRST = `document.addEventListener('readystatechange', () => { if (document.readyState === 'interactive') window.__first = document.getElementById('tone')?.textContent ?? null; })`;
  const seen = await served(caseName, FIRST, async ({ ev, load }) => {
    await load();
    await ev(`document.getElementById('dark').click()`);
    await sleep(500);
    const stored = await ev(`JSON.stringify(Object.fromEntries(Object.keys(localStorage).filter((k) => k.includes('tone')).map((k) => [k, localStorage.getItem(k)])))`);
    await load();
    const activate = await ev(`document.querySelector('script[type="application/vnd.exact.checkpoint"]')?.dataset.activate ?? null`);
    return { stored, activate, firstPaint: await ev('window.__first'), after1500msNoInput: await ev(`document.getElementById('tone').textContent`) };
  });
  console.log(`\n  a ${route} page showing state tone = "default" persist, after a press chose dark and the page was loaded again: ${JSON.stringify(seen)}`);
  if (route === 'render=request') {
    report('on the server-rendered route: [the first paint, the page 1.5 s after load with no input] (the kept value)', [seen.firstPaint, seen.after1500msNoInput], ['Tone: dark', 'Tone: dark']);
  }
}
finish();

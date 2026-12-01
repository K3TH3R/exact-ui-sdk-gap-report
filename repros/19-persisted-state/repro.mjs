import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import { build, exact, finish, refusal, report } from './harness.mjs';

const built = build('tone');
if (!built.ok) throw new Error(`case tone did not build:\n${built.output}`);
const port = 40000 + Math.floor(Math.random() * 20000);
const child = spawn(process.execPath, [join(exact, 'host/web-js/render.mjs'), join(built.dir, 'target/web-dist'), '--serve', '--port', String(port)], { stdio: ['ignore', 'pipe', 'pipe'] });
let out = '';
child.stdout.on('data', (d) => { out += d; });
child.stderr.on('data', (d) => { out += d; });
for (let i = 0; i < 100 && !out.includes(`:${port}/`); i += 1) await sleep(100);
const url = `http://127.0.0.1:${port}/`;
const { chromium } = await import(pathToFileURL(join(exact, 'node_modules/playwright-core/index.mjs')).href);
const browser = await chromium.launch();
const kept = `JSON.stringify(Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith('exact.state')).map((k) => [k, localStorage.getItem(k)])))`;
const tone = `document.getElementById('tone').textContent`;
async function open(context, init) {
  const page = await context.newPage();
  if (init) await page.addInitScript(init);
  await page.goto(url);
  await page.waitForFunction(`document.getElementById('tone')?.textContent?.startsWith('Tone')`);
  await page.waitForTimeout(300);
  return page;
}

try {
  {
    const context = await browser.newContext();
    const page = await open(context);
    const fresh = await page.evaluate(kept);
    console.log(`\n  a fresh mount of state tone = "default" persist, nothing chosen: localStorage ${fresh}`);
    report('nothing is kept while the state holds its initial value (and nothing in Contract removes a kept value)', fresh, '{}');
    await page.click('#dark');
    await page.waitForTimeout(300);
    const keys = Object.keys(JSON.parse(await page.evaluate(kept)));
    console.log(`\n  after choosing dark in a development build of the app dev.example.repro: keys ${JSON.stringify(keys)} (a release build writes exact.state.tone: host/web-js/rt.js Kept)`);
    report('the key a persisted state is kept under tells this app\'s value from another app\'s on the origin (its app ID)', keys.some((k) => k.includes('dev.example.repro')), true);
    await context.close();
  }
  {
    const context = await browser.newContext();
    const page = await open(context, `Storage.prototype.setItem = function () { throw new DOMException('The quota has been exceeded.', 'QuotaExceededError'); }; window.__said = []; const e = console.error.bind(console), l = console.log.bind(console); console.error = (...a) => { window.__said.push(a.join(' ')); e(...a); }; console.log = (...a) => { window.__said.push(a.join(' ')); l(...a); };`);
    await page.click('#dark');
    await page.waitForTimeout(300);
    const said = (await page.evaluate('window.__said')).filter((line) => /persist|tone/.test(line));
    console.log(`\n  with setItem throwing, a press chose dark: the page shows "${await page.evaluate(tone)}", the store holds ${await page.evaluate(kept)}, and the console said ${JSON.stringify(said)}; Contract has nothing an action reads to learn the write failed`);
    await context.close();
  }
  {
    const context = await browser.newContext();
    const a = await open(context);
    const b = await open(context);
    await Promise.all([a.evaluate(`document.getElementById('dark').click()`), b.evaluate(`document.getElementById('light').click()`)]);
    await sleep(800);
    const seen = { tabA: await a.evaluate(tone), tabB: await b.evaluate(tone), store: Object.values(JSON.parse(await a.evaluate(kept)))[0] };
    console.log(`\n  two tabs of the app, A choosing dark and B light in the same moment: ${JSON.stringify(seen)}`);
    report('both tabs end on the value the store holds', [seen.tabA, seen.tabB], [`Tone: ${JSON.parse(seen.store)}`, `Tone: ${JSON.parse(seen.store)}`]);
    await context.close();
  }
} finally {
  await browser.close();
  child.kill();
}
refusal('a persisted state kept in a cookie the app\'s server reads', 'cookie');
refusal('a persisted state kept under a key the app names', 'named-key');
finish();

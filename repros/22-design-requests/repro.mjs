import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build, exact, finish, launch } from './harness.mjs';

let shown = 0;
function show(label, what, current, requested) {
  shown += 1;
  console.log(`\ndesign request ${label}: ${what}`);
  console.log(`  current:   ${JSON.stringify(current)}`);
  console.log(`  requested: ${JSON.stringify(requested)}`);
}
const q = (id) => `document.querySelector('[data-testid=${JSON.stringify(id)}]')`;

console.log('\nEach item below is something Exact does on purpose today, shown beside what a port of the vercel-labs/ui component library asks for. None is counted as a defect.');

console.log('\n1. A layer that stays usable over a modal dialog');
{
  const s = await launch('over-modal');
  await s.tap('open'); await s.settle();
  const r = await s.js(`(() => { const r = ${q('play')}.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
  const hit = await s.js(`document.elementFromPoint(${r[0]}, ${r[1]})?.closest('[data-testid]')?.dataset.testid ?? null`);
  for (const type of ['mousePressed', 'mouseReleased']) await s.carrier.call('Input.dispatchMouseEvent', { type, x: r[0], y: r[1], button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1 });
  await s.settle();
  console.log(`\n  a popover="manual" shown after a modal dialog opened, away from it: the element at its Play button's centre is "${hit}"`);
  show('1', 'a mouse click on that Play button: [its presses, the dialog button\'s presses] (HTML makes everything outside a modal dialog inert)', await s.js(`${q('log')}.textContent`), 'play 1 inside 0');
  await s.close();
}

console.log('\n2. Shortcut rules modelled on upstream\'s shortcut manager');
const MOD = { Alt: 1, Control: 2, Meta: 4, Shift: 8 };
const VK = { Escape: 27, '/': 191, k: 75, n: 78, '!': 49, '˜': 78, 'ö': 78, 'т': 78 };
async function chord(s, { key, code, mods = [], repeat = false }) {
  const modifiers = mods.reduce((m, k) => m | MOD[k], 0);
  const text = key.length === 1 && !mods.includes('Control') && !mods.includes('Meta') ? key : undefined;
  const base = { key, code, modifiers, windowsVirtualKeyCode: VK[key] ?? 0, autoRepeat: repeat };
  await s.carrier.call('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', ...base, ...(text ? { text } : {}) });
  await s.carrier.call('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
  await s.settle();
}
const counts = (s) => s.js(`document.querySelector('[data-testid=counts]').textContent`);
const focus = (s, id) => s.js(`document.querySelector('[data-testid=${id}]').focus()`);
{
  const s = await launch('shortcut-field-rule');
  const keys = [
    { key: 'n', code: 'KeyN', mods: ['Alt'] },
    { key: 'Escape', code: 'Escape' },
    { key: '/', code: 'Slash' },
    { key: 'k', code: 'KeyK', mods: ['Control'] },
  ];
  await focus(s, 'plain');
  for (const k of keys) await chord(s, k);
  const onButton = await counts(s);
  const before = onButton.split(' ').map(Number);
  await focus(s, 'field');
  for (const k of keys) await chord(s, k);
  const inField = (await counts(s)).split(' ').map((n, i) => Number(n) - before[i]).join(' ');
  console.log(`\n  buttons for Alt+N, Escape, "/" and Control+K: counts after those keys with focus on a button "${onButton}", then with focus in a text field "${inField}"`);
  show('2a', 'in a text field: Alt+N runs, Escape is left to the field, "/" types, Control+K runs', inField, '1 0 0 1');
  await s.close();
}
{
  const s = await launch('shortcut-layers');
  await s.tap('open'); await s.settle();
  await focus(s, 'inner');
  await chord(s, { key: 'k', code: 'KeyK', mods: ['Control'] });
  show('2b', 'Control+K held by a page button and by a button in an open popover="auto": which ran', await counts(s), 'page 0 popup 1');
  await s.close();
}
{
  const s = await launch('shortcut-physical-key');
  await focus(s, 'plain');
  await chord(s, { key: '!', code: 'Digit1', mods: ['Shift'] });
  await chord(s, { key: '˜', code: 'KeyN', mods: ['Alt'] });
  await chord(s, { key: 'ö', code: 'KeyN', mods: ['Control'] });
  const latin = await counts(s);
  await chord(s, { key: 'т', code: 'KeyN', mods: ['Control'] });
  console.log(`\n  after Control with a Russian т on KeyN as well: "${await counts(s)}" (Control+N runs there)`);
  show('2c', 'Shift+1 typing "!" (Digit1), Option+N typing "˜" (KeyN) and Control with "ö" on KeyN press the Shift+1, Alt+N and Control+N buttons', latin, '1 1 1');
  await s.close();
}
{
  const s = await launch('shortcut-repeat');
  await focus(s, 'plain');
  await s.js(`window.repeats = []; window.captured = []; document.addEventListener('keydown', (e) => { if (e.repeat) window.repeats.push(e.defaultPrevented); }); document.addEventListener('keydown', (e) => { if (e.repeat) window.captured.push(e.defaultPrevented); }, true)`);
  const k = { key: 'k', code: 'KeyK', modifiers: MOD.Control, windowsVirtualKeyCode: 75 };
  await s.carrier.call('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...k });
  await s.carrier.call('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...k, autoRepeat: true });
  await s.carrier.call('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...k, autoRepeat: true });
  await s.carrier.call('Input.dispatchKeyEvent', { type: 'keyUp', ...k });
  await s.settle();
  const seen = { presses: await s.js(`document.querySelector('[data-testid=presses]').textContent`), repeatsHeard: [await s.js('window.captured.length'), await s.js('window.repeats.length')] };
  show('2d', 'Control+K held through two repeats: [button presses, repeats a capture-phase and a bubbling document listener hear]', seen, { presses: '1', repeatsHeard: [2, 2] });
  await s.close();
}

console.log('\n3. Cookies in the per-request server render');
{
  const built = build('request-cookie');
  if (!built.ok) throw new Error(`case request-cookie did not build:\n${built.output}`);
  const { sitePages } = await import(pathToFileURL(join(exact, 'host/web-js/render.mjs')).href);
  const asked = [];
  await sitePages(join(built.dir, 'target/web-dist'))(null, '/', (name) => { asked.push(name); return name === 'cookie' ? 'theme=dark' : undefined; });
  const names = [...new Set(asked)];
  console.log(`\n  the request headers sitePages hands the render of a render=request page: ${JSON.stringify(names)}`);
  show('3', 'the server\'s render of a request can read the request\'s Cookie header', names.includes('cookie'), true);
}

console.log('\n4. Generated tools for a page\'s controls: no runnable form; the draft describes it.');

console.log(`\n${shown} design request result(s) shown beside the requested behaviour`);
finish();

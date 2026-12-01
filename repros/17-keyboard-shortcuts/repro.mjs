import { finish, launch, report } from './harness.mjs';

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
  const s = await launch('field-rule');
  const keys = [
    { key: 'n', code: 'KeyN', mods: ['Alt'] },
    { key: 'Escape', code: 'Escape' },
    { key: '/', code: 'Slash' },
    { key: 'k', code: 'KeyK', mods: ['Control'] },
  ];
  await focus(s, 'plain');
  for (const k of keys) await chord(s, k);
  const onButton = await counts(s);
  await s.js(`[...document.querySelectorAll('button')].forEach(() => {})`);
  const before = onButton.split(' ').map(Number);
  await focus(s, 'field');
  for (const k of keys) await chord(s, k);
  const inField = (await counts(s)).split(' ').map((n, i) => Number(n) - before[i]).join(' ');
  console.log(`\n  buttons for Alt+N, Escape, "/" and Control+K: counts after those keys with focus on a button "${onButton}", then with focus in a text field "${inField}"`);
  report('in a text field: Alt+N runs, Escape is left to the field, "/" types, Control+K runs (upstream\'s shortcut manager)', inField, '1 0 0 1');
  await s.close();
}
{
  const s = await launch('layers');
  await s.tap('open'); await s.settle();
  await focus(s, 'inner');
  await chord(s, { key: 'k', code: 'KeyK', mods: ['Control'] });
  report('Control+K held by a page button and by a button in an open popover="auto": which ran', await counts(s), 'page 0 popup 1');
  await s.close();
}
{
  const s = await launch('physical-key');
  await focus(s, 'plain');
  await chord(s, { key: '!', code: 'Digit1', mods: ['Shift'] });
  await chord(s, { key: '˜', code: 'KeyN', mods: ['Alt'] });
  await chord(s, { key: 'ö', code: 'KeyN', mods: ['Control'] });
  const latin = await counts(s);
  await chord(s, { key: 'т', code: 'KeyN', mods: ['Control'] });
  console.log(`\n  after Control with a Russian т on KeyN as well: "${await counts(s)}" (Control+N runs there)`);
  report('Shift+1 typing "!" (Digit1), Option+N typing "˜" (KeyN) and Control with "ö" on KeyN press the Shift+1, Alt+N and Control+N buttons', latin, '1 1 1');
  await s.close();
}
{
  const s = await launch('repeat');
  await focus(s, 'plain');
  await s.js(`window.repeats = []; window.captured = []; document.addEventListener('keydown', (e) => { if (e.repeat) window.repeats.push(e.defaultPrevented); }); document.addEventListener('keydown', (e) => { if (e.repeat) window.captured.push(e.defaultPrevented); }, true)`);
  const k = { key: 'k', code: 'KeyK', modifiers: MOD.Control, windowsVirtualKeyCode: 75 };
  await s.carrier.call('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...k });
  await s.carrier.call('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...k, autoRepeat: true });
  await s.carrier.call('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...k, autoRepeat: true });
  await s.carrier.call('Input.dispatchKeyEvent', { type: 'keyUp', ...k });
  await s.settle();
  const seen = { presses: await s.js(`document.querySelector('[data-testid=presses]').textContent`), repeatsHeard: [await s.js('window.captured.length'), await s.js('window.repeats.length')] };
  report('Control+K held through two repeats: [button presses, repeats a capture-phase and a bubbling document listener hear] (one press, repeats left to the page)', seen, { presses: '1', repeatsHeard: [2, 2] });
  await s.close();
}
finish();

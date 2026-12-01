import { finish, launch, refusal, report } from './harness.mjs';

const q = (id) => `document.querySelector('[data-testid=${JSON.stringify(id)}]')`;

{
  const s = await launch('focus-scroll');
  await s.tap('go');
  await s.settle();
  report('focus("far") on a button 3000px below: [focused, page scrollTop] (no way to ask for preventScroll)', [await s.focused(), await s.js('document.scrollingElement.scrollTop')], ['far', 0]);
  await s.close();
}
{
  const s = await launch('focusout-idless');
  await s.js(`${q('inside')}.focus()`); await s.settle();
  await s.js(`${q('inside-noid')}.focus()`); await s.settle();
  const toInside = await s.js(`${q('seen')}.textContent`);
  await s.js(`${q('inside')}.focus()`); await s.settle();
  await s.js(`${q('outside-noid')}.focus()`); await s.settle();
  const toOutside = await s.js(`${q('seen')}.textContent`);
  console.log(`\n  focusout relatedTarget, focus moved to an id-less button inside: ${toInside}; to an id-less button outside: ${toOutside}`);
  report('focusout can tell focus that stayed inside from focus that left', toInside !== toOutside, true);
  await s.close();
}
{
  const s = await launch('radio-shift');
  await s.js(`${q('r0')}.focus()`); await s.settle();
  await s.type('r0', { key: 'Shift+ArrowRight' }); await s.settle();
  report('Shift+ArrowRight in a radiogroup of button role="radio": [picked, focused] (left to the browser)', [await s.js(`${q('picked')}.textContent`), await s.focused()], ['0', 'r0']);
  await s.close();
}
{
  const s = await launch('dialog-cancel');
  await s.js(`window.seen = null; ${q('d')}.addEventListener('cancel', (e) => { setTimeout(() => { window.seen = { cancelable: e.cancelable, defaultPrevented: e.defaultPrevented }; }); })`);
  await s.tap('open'); await s.settle();
  await s.type('inside', { key: 'Escape' }); await s.settle();
  const after = { open: await s.js(`${q('d')}.open`), status: await s.js(`${q('status')}.textContent`), domCancel: await s.js('window.seen') };
  report('Escape on a modal dialog whose cancel action calls preventDefault()', after, { open: true, status: 'cancel 1 close 0', domCancel: { cancelable: true, defaultPrevented: true } });
  await s.close();
}
refusal('ToggleEvent.reason, what closed a popover', 'toggle-reason');
{
  const s = await launch('popover-exit');
  await s.js(`window.exits = []; document.addEventListener('animationstart', (e) => window.exits.push(e.animationName), true)`);
  const runs = {};
  for (const [how, act] of [
    ['Escape', () => s.type('hide', { key: 'Escape' })],
    ['hidePopover', () => s.tap('hide')],
    ['an if removing it', () => s.tap('remove')],
  ]) {
    await s.tap('open'); await s.settle();
    await s.js('window.exits = []');
    await act();
    runs[how] = await s.js('window.exits.length');
    await s.settle();
  }
  report('exit animationstart events as a popover="auto" with -exact-exit-animation is hidden by Escape, by hidePopover, and removed by an if', runs, { Escape: 1, hidePopover: 1, 'an if removing it': 1 });
  await s.close();
}
{
  const s = await launch('over-modal');
  await s.tap('open'); await s.settle();
  const r = await s.js(`(() => { const r = ${q('play')}.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
  const hit = await s.js(`document.elementFromPoint(${r[0]}, ${r[1]})?.closest('[data-testid]')?.dataset.testid ?? null`);
  for (const type of ['mousePressed', 'mouseReleased']) await s.carrier.call('Input.dispatchMouseEvent', { type, x: r[0], y: r[1], button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1 });
  await s.settle();
  console.log(`\n  a popover="manual" shown after a modal dialog opened, away from it: the element at its Play button's centre is "${hit}"`);
  report('a mouse click on that Play button: [its presses, the dialog button\'s presses] (no way to keep a player usable over a modal)', await s.js(`${q('log')}.textContent`), 'play 1 inside 0');
  await s.close();
}
{
  const s = await launch('link-role');
  const read = `(() => { const e = ${q('docs')}; return { tag: e.localName, href: e.getAttribute('href'), role: e.getAttribute('role'), axRole: null }; })()`;
  const off = await s.js(read);
  report('a link whose href is "" with role="link" aria-disabled="true" (a disabled link): the authored role', off.role, 'link');
  await s.close();
}
refusal('an action that activates a link by id (as a press on it would)', 'link-activate');
{
  const s = await launch('link-click');
  await s.js(`document.addEventListener('click', (e) => { if (e.target.closest('a')) e.preventDefault(); }, true)`);
  await s.js(`${q('docs')}.click()`); await s.settle();
  const scripted = await s.js(`${q('presses')}.textContent`);
  await s.tap('docs'); await s.settle();
  report('press on a column around a link: [after the link\'s click() from a script, after a tap on the link]', [scripted, await s.js(`${q('presses')}.textContent`)], ['1', '2']);
  await s.close();
}
{
  const s = await launch('key-focusable');
  await s.js(`${q('sel')}.focus()`); await s.settle();
  report('an element with a key handler and tabindex=-1 (meant to be out of focus while disabled): focusable by script', await s.focused(), 'BODY');
  await s.close();
}
finish();

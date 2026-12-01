import { finish, launch, refusal, report } from './harness.mjs';

const control = refusal('control: the fields the event records have today', 'control');
if (!control.ok) throw new Error('the control case should build');
refusal('KeyboardEvent.selectionStart, read in a field key handler', 'key-selection');
refusal('KeyboardEvent.defaultPrevented', 'key-prevented');
refusal('KeyboardEvent.getModifierState("CapsLock")', 'key-capslock');
refusal('KeyboardEvent.target, the element the key came from', 'key-target');
refusal('KeyboardEvent.direction, the inherited writing direction', 'key-direction');
refusal('MouseEvent.detail on press (0 for a press with no pointer)', 'press-detail');
refusal('MouseEvent.pointerType on press', 'press-pointertype');
refusal('a PointerEvent payload on hover=', 'hover-payload');
refusal('PointerEvent.movementX', 'pointer-movement');
refusal('PointerEvent.target, the element pressed', 'pointer-target');
refusal('PointerEvent.width and height, a pointer assistive technology makes up has neither', 'pointer-size');
refusal('PointerEvent.isPrimary', 'pointer-primary');
refusal('MouseEvent.isTrusted on press, a script\'s click() against a person\'s', 'press-trusted');
refusal('MouseEvent.defaultPrevented on press', 'press-prevented');
refusal('a capture-phase pointerdown handler, as keycapture is for keydown', 'pointerdown-capture');
refusal('a KeyboardEvent record built from its fields, to call a function that takes one', 'key-record');

{
  const s = await launch('stop-dom');
  await s.js(`window.domKeys = 0; document.addEventListener('keydown', () => { window.domKeys += 1; })`);
  await s.js(`document.querySelector('[data-testid=target]').focus()`);
  await s.type('target', { key: 'x' });
  await s.settle();
  const outer = await s.js(`document.querySelector('[data-testid=outer]').textContent`);
  report('stopPropagation() in an inner key action: [outer Contract key handler, a document keydown listener]', [outer, await s.js('window.domKeys')], ['0', 0]);
  await s.close();
}
{
  const s = await launch('pointer-ends');
  const pe = (type, target, extra = '') => `${target}.dispatchEvent(new PointerEvent('${type}', { bubbles: true, composed: true, isPrimary: true, pointerId: 1, pointerType: 'mouse', buttons: 1, clientX: 50, clientY: 50 ${extra} }))`;
  const pad = `document.querySelector('[data-testid=pad]')`;
  const log = () => s.js(`document.querySelector('[data-testid=log]').textContent`);
  const ends = [];
  await s.js(pe('pointerdown', pad)); await s.settle();
  await s.js(pe('pointerout', 'document.documentElement', ', relatedTarget: null')); await s.settle();
  ends.push(await log());
  await s.js(pe('pointerdown', pad)); await s.settle();
  await s.js(`window.dispatchEvent(new FocusEvent('blur'))`); await s.settle();
  ends.push(await log());
  await s.js(pe('pointerdown', pad)); await s.settle();
  await s.js(pe('pointercancel', pad)); await s.settle();
  ends.push(await log());
  const last = (text) => text.split(';').filter(Boolean).at(-1);
  const heard = [last(ends[0]), last(ends[1].slice(ends[0].length)), last(ends[2].slice(ends[1].length))];
  console.log(`\n  the pointercancel action's record for: the pointer leaving the window, the window's blur, a real pointercancel = ${JSON.stringify(heard)}`);
  report('how many of those three ends an action can tell apart', new Set(heard).size, 3);
  await s.close();
}
{
  const s = await launch('contextmenu');
  const prevented = await s.js(`(() => { const e = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 }); document.querySelector('[data-testid=hold]').dispatchEvent(e); return e.defaultPrevented; })()`);
  await s.settle();
  console.log(`\n  contextmenu actions heard: ${await s.js(`document.querySelector('[data-testid=menus]').textContent`)}`);
  report('a contextmenu whose action does not call preventDefault(): the DOM event\'s defaultPrevented (the browser menu opens)', prevented, false);
  await s.close();
}
{
  const s = await launch('drag-reparent');
  const centre = (sel) => s.js(`(() => { const r = ${sel}.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
  const mouse = (type, [x, y], buttons) => s.carrier.call('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1 });
  const from = await centre(`document.querySelector('[data-testid=card]')`);
  await mouse('mousePressed', from, 1); await s.settle();
  await mouse('mouseMoved', [from[0] + 10, from[1]], 1); await s.settle();
  const to = await centre(`document.querySelector('[data-testid=done] [data-testid=card]')`);
  await mouse('mouseMoved', to, 1); await s.settle();
  await mouse('mouseReleased', to, 0); await s.settle();
  const log = await s.js(`document.querySelector('[data-testid=log]').textContent`);
  console.log(`\n  a mouse pressed on a card, moved 10 px (its action moves the card to the other list's keyed for), moved over it and lifted: ${log}`);
  report('the drag hears an end, a pointerup or a pointercancel', /up 1|cancel 1/.test(log), true);
  await s.close();
}
finish();

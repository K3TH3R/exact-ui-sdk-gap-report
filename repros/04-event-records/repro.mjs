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
finish();

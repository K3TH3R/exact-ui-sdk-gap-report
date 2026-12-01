import { finish, launch, refusal, report } from './harness.mjs';

const text = (id) => `document.querySelector('[data-testid=${JSON.stringify(id)}]').textContent`;
const value = (id) => `document.querySelector('[data-testid=${JSON.stringify(id)}]').value`;
{
  const s = await launch('composition');
  await s.js(`document.querySelector('[data-testid=field]').focus()`);
  await s.carrier.call('Input.imeSetComposition', { text: 'n', selectionStart: 1, selectionEnd: 1 }); await s.settle();
  await s.carrier.call('Input.imeSetComposition', { text: 'に', selectionStart: 1, selectionEnd: 1 }); await s.settle();
  await s.carrier.call('Input.insertText', { text: '日' }); await s.settle();
  const log = await s.js(text('log'));
  console.log(`\n  input actions heard while an input method composes "n", "に" and commits "日" (CDP Input.imeSetComposition, Input.insertText): ${log}`);
  report('the last input action after the commit is not composing', log.endsWith('composing=false]'), true);
  await s.close();
}
{
  const s = await launch('value-rewrite');
  const read = async () => ({ field: await s.js(value('field')), status: await s.js(text('status')) });
  await s.type('field', 'applex'); await s.settle();
  await s.tap('revert'); await s.settle();
  const afterPress = await read();
  await s.type('field', { key: 'Escape' }); await s.settle();
  const afterKey = await read();
  console.log(`\n  input value=q bound; typed "applex" (the input action stores it elsewhere), then a press and a key action each set q = "apple" again`);
  report('the field after the press action and after the Escape key action', [afterPress.field, afterKey.field], ['apple', 'apple']);
  await s.close();
}
{
  const s = await launch('rangeframe-input');
  await s.tap('measure'); await s.settle();
  const answers = [await s.js(text('out-input')), await s.js(text('out-area'))];
  console.log(`\n  rangeFrame(id, 6, 6) answers, on an input and on a textarea holding the same text: ${JSON.stringify(answers)}`);
  report('both answer with a frame rather than "unavailable"', answers.map((a) => a !== 'unavailable'), [true, true]);
  await s.close();
}
refusal('KeyboardEvent.keyCode, to tell the key that ends a composition in Safari (key code 229, isComposing false)', 'key-code');
finish();

import { finish, launch, refusal, report } from './harness.mjs';

const fileEvent = (type, id) => `(() => { const dt = new DataTransfer(); dt.items.add(new File(['x'], 'a.txt', { type: 'text/plain' })); const e = new DragEvent(${JSON.stringify(type)}, { bubbles: true, cancelable: true, dataTransfer: dt }); document.getElementById(${JSON.stringify(id)}).dispatchEvent(e); return e.defaultPrevented; })()`;
{
  const s = await launch('nested-drop');
  const out = () => s.js(`document.querySelector('[data-testid=out]').textContent`);
  await s.js(fileEvent('dragenter', 'inner')); await s.settle();
  const entered = await out();
  await s.js(fileEvent('dragover', 'inner')); await s.settle();
  await s.js(fileEvent('drop', 'inner')); await s.settle();
  console.log(`\n  a file dragged into an inner drop zone inside an outer zone with dragenter, dragleave and drop: outer after enter: ${entered}`);
  report('the outer zone hears an end of the drag when the inner zone takes the drop', await out(), 'idle');
  const prevented = { inner: await s.js(fileEvent('dragover', 'inner')), outside: await s.js(fileEvent('dragover', 'outside')) };
  console.log(`\n  dragover with a file, defaultPrevented: ${JSON.stringify(prevented)} (a dragover nobody prevents lets the browser open the dropped file)`);
  report('a file dragged outside every drop node is kept from opening while drop nodes are mounted', prevented.outside, true);
  await s.close();
}
refusal('a dropped file\'s name (DragEvent.files carries doc: handles only)', 'drop-metadata');
refusal('an image load= action that receives the natural size', 'image-load');
refusal('a file input whose accept comes from state', 'accept-value');
finish();

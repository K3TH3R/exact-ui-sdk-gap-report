import { finish, launch, report } from './harness.mjs';

{
  const s = await launch('agent-tap');
  await s.tap('buy');
  await s.settle();
  const seen = await s.js(`document.querySelector('[data-testid=seen]').textContent`);
  console.log(`\n  the driver's tap on a button: its pointerdown action reads pointerType "${seen}", and the record has no field that names the agent`);
  report('an action can tell that Exact\'s agent made the press', seen === 'agent', true);
  await s.close();
}
finish();

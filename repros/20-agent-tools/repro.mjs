import { finish, launch, refusal, report } from './harness.mjs';

{
  const s = await launch('agent-tap');
  await s.tap('buy');
  await s.settle();
  const seen = await s.js(`document.querySelector('[data-testid=seen]').textContent`);
  console.log(`\n  the driver's tap on a button: its pointerdown action reads pointerType "${seen}", and the record has no field that names the agent`);
  report('an action can tell that Exact\'s agent made the press', seen === 'agent', true);
  await s.close();
}
refusal('a field on the event record that says the agent made it', 'agent-field');
refusal('a tool\'s action reading the door that called it (agent, web, apple, android)', 'tool-door');
finish();

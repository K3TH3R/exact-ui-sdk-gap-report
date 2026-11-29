import { finish, refusal } from './harness.mjs';

const control = refusal('control: the same task-owning row used twice outside a for', 'control-fixed-uses');
if (!control.ok) throw new Error('the control case should build');
refusal('a row with a frame task, under a for over data', 'frame-task');
refusal('a row with an after() timer (a delayed fallback), under a for over data', 'timer');
refusal('a row that reacts to a prop change with a keyed change() task, under a for over data', 'prop-change');
finish();

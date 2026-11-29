import { finish, refusal } from './harness.mjs';

const control = refusal('control: Toggle rendered by ToggleGroup itself injects the group\'s values', 'control-direct');
if (!control.ok) throw new Error('the control case should build');
refusal('Toggle passed by the caller into ToggleGroup\'s slot injects the group\'s values', 'slot-inject');
refusal('a reusable editor component whose atom kinds come from its caller', 'atoms-from-prop');
finish();

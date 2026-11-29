import { finish, launch, refusal, report } from './harness.mjs';

const control = refusal('control: the caller\'s action is named setCount', 'capture-control');
if (!control.ok) throw new Error('the capture control should build');
refusal('the caller\'s action is named next, as a let inside the component\'s own action (same file)', 'capture-one-file');
refusal('the same, with the component in a library package (the error points into the package)', 'capture-package');

const inferControl = refusal('control: an action prop called only from a task, bound to an action of a component without props', 'infer-control');
if (!inferControl.ok) throw new Error('the infer control should build');
refusal('the same, where that component has a prop it never reads', 'infer');
finish();

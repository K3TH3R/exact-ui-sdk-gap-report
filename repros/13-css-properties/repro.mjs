import { finish, refusal } from './harness.mjs';

const control = refusal('control: the physical forms Contract accepts today', 'control');
if (!control.ok) throw new Error('the control case should build');
refusal("a logical property: padding-inline-start", 'logical-padding');
refusal("CSS anchor positioning: anchor-name / position-anchor", 'anchor');
refusal("a logical position-area: block-end span-inline-end", 'logical-position-area');
refusal("visibility in a transition (a delayed reveal)", 'visibility-transition');
refusal("visibility in keyframes", 'visibility-keyframes');
refusal("a viewport unit in translate", 'translate-viewport');
refusal("min() in translate", 'translate-min');
refusal("a custom property holding a number", 'custom-property-number');
refusal("opacity reading a custom property", 'opacity-var');
finish();

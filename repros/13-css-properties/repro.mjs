import { finish, launch, refusal, report } from './harness.mjs';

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
refusal("a CSS property bound to an option, none leaving it unset, as a custom property takes one", 'option-property');
refusal("-webkit-touch-callout, as user-select is accepted", 'touch-callout');
{
  const s = await launch('exit-return');
  await s.tap('toggle');
  await s.tap('toggle');
  const back = await s.js(`[...document.querySelectorAll('[data-testid=tip]')].map((e) => 'opacity ' + getComputedStyle(e).opacity.slice(0, 4) + (e.inert ? ', inert' : ''))`);
  console.log(`\n  a text with a 2 s -exact-exit-animation removed by an if and brought back during its exit: ${JSON.stringify(back)}`);
  report('it takes back the leaving element, so one copy is on the page', back.length, 1);
  await s.close();
}
finish();

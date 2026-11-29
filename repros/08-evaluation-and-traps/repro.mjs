import { finish, launch, report } from './harness.mjs';

const q = (id) => `document.querySelector('[data-testid=${JSON.stringify(id)}]').textContent`;
const journal = async (s, pattern) => ((await s.logs({ all: true })).lines ?? []).filter((line) => pattern.test(line));
{
  const s = await launch('derive-reads');
  await s.tap('once'); await s.settle();
  const once = await s.js(q('out'));
  await s.tap('thrice'); await s.settle();
  const thrice = await s.js(q('out'));
  console.log(`\n  in a child component, derive total = range(n).filter(…).length with n = 25000 (25,000 list steps); after "Read once": out ${once}; after "Read three times": out ${thrice}`);
  console.log(`  journal: ${JSON.stringify(await journal(s, /Trap|refused/))}`);
  report('an action in that component that reads the derive three times (docs: a derive evaluates once per change of what it reads, so 25,000 steps, inside the 65,536 budget)', thrice, String(3 * 8334));
  await s.close();
}
{
  const s = await launch('traps');
  const status = () => s.js(q('status'));
  const step = async (id) => { try { await s.tap(id); await s.settle(); } catch (error) { console.log(`  driver: ${error.message.split('\n')[0]}`); } };
  const before = await s.js('document.body.innerText');
  await step('trap-action');
  const page = await s.js('document.body.innerText');
  console.log(`\n  after an action that traps (range(100000) past the 65,536-step budget): status ${JSON.stringify(await status())}`);
  console.log(`  console errors: ${JSON.stringify((await s.logs({ all: true })).host.filter((l) => /^(console\.error|exception|error):/.test(l)).length)}; journal: ${JSON.stringify(await journal(s, /refused action/))}`);
  const consoleLines = (await s.logs({ all: true })).host.filter((l) => /^(console\.(error|warn)|exception|error):/.test(l));
  report('a trapped action is reported where the author sees it (a console error or warning in this development build, or anything on the page)', consoleLines.length > 0 || page !== before, true);
  await step('bump');
  const afterBump = await status();
  await step('trap-for');
  await step('bump');
  await step('bump');
  console.log(`\n  after a for whose subject traps (range(100000)), then two Bump presses: status ${JSON.stringify(await status())}`);
  console.log(`  journal: ${JSON.stringify((await journal(s, /poison|Poison/)).slice(0, 3))}`);
  report('after a for subject traps, a later unrelated action (Bump) still commits', (await status()) !== afterBump, true);
  await s.close();
}
finish();

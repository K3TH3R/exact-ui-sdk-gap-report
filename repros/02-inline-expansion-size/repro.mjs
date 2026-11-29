import { build, finish, refusal, report } from './harness.mjs';

const size = (name) => {
  const built = build(name);
  if (!built.ok) throw new Error(`${name} did not build:\n${built.output}`);
  return built.appJsBytes;
};
const perExtra = (one, many, n) => Math.round((many - one) / (n - 1));

const fn = [1, 4, 8].map((n) => size(`fn-${n}`));
console.log(`\nfn score(a, b), about 20 operations, called at 1, 4 and 8 sites with different arguments, score(x, y), score(y, x), score(x * y, x) …: app.js ${fn.join(' / ')} B (.gen, before bundling)`);
report('bytes each further call site of the fn adds (compiled once and called: a call expression, tens of bytes)', perExtra(fn[0], fn[2], 8) < 60, true);

const act = [1, 4, 8].map((n) => size(`action-${n}`));
console.log(`\naction apply (3 statements) called from 1, 4 and 8 other actions: app.js ${act.join(' / ')} B`);
report('bytes each further calling action adds (compiled once and called)', perExtra(act[0], act[2], 8) < 60, true);

const [off, on] = ['false', 'true'].map((v) => size(`branch-${v}`));
console.log(`\nPanel used 4 times with a literal extra=false vs extra=true around an if extra branch: app.js ${off} / ${on} B`);
report('a branch whose condition is a literal false at every use is left out', off < on, true);

refusal('fn f8, a fn calling a fn three times, nested 8 deep (3^8 = 6,561 expansions), read once', 'fn-depth');
finish();

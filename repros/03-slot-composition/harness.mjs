import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

export const PIN = '468e246434597a322f6663bf6ff941d73b0b46e5';
if (!process.env.EXACT) {
  console.error('Set EXACT to an Exact checkout, for example: EXACT=~/src/exact ./run.sh');
  process.exit(2);
}
export const exact = realpathSync(process.env.EXACT);
export const here = dirname(fileURLToPath(import.meta.url));
const work = join(here, '.build');

const scrub = (text, dir) => text.split(dir).join('.').split(exact).join('$EXACT');

if (process.argv[2] === '--build') {
  const dir = process.argv[3];
  process.env.EXACT_FEEDBACK = '0';
  const { run } = await import(pathToFileURL(join(exact, 'scripts/app-cli.mjs')).href);
  process.exitCode = await run({ dir, name: 'repro', exact2: exact, args: ['web-build'] });
} else {
  const head = spawnSync('git', ['-C', exact, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
  console.log(`Exact ${head}${head === PIN ? ' (the commit this repro was written at)' : ` (written at ${PIN})`}`);
}

export function prepare(caseName) {
  const dir = join(work, caseName);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  cpSync(join(here, 'cases', caseName), dir, { recursive: true });
  writeFileSync(join(dir, 'app.json'), JSON.stringify({ name: 'Repro', app: { id: 'dev.example.repro', name: 'Repro' }, host: { web: {} } }));
  if (!existsSync(join(dir, 'package.json'))) writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'repro', private: true }));
  return dir;
}

export function build(caseName) {
  const dir = prepare(caseName);
  const result = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--build', dir], { encoding: 'utf8', env: { ...process.env, EXACT: exact } });
  const output = scrub(`${result.stdout}${result.stderr}`, dir);
  const diagnostics = output.split('\n').filter((line) => /\[[a-z][a-z0-9-]+\]/.test(line));
  const size = /app\.js (\d+) B/.exec(output);
  return { dir, ok: result.status === 0, diagnostics, appJsBytes: size ? Number(size[1]) : null, output };
}

export async function launch(caseName) {
  const built = build(caseName);
  if (!built.ok) throw new Error(`case ${caseName} did not build:\n${built.output}`);
  process.env.EXACT_APP_DIR = built.dir;
  process.env.HERMES_LEAN_SYS_OFFLINE = '1';
  const { open } = await import(pathToFileURL(join(exact, 'scripts/agent.mjs')).href);
  const s = await open({ host: 'web', app: 'repro', webDist: join(built.dir, 'target/web-dist') });
  await s.clock('settle');
  return Object.assign(s, {
    js: (source) => s.carrier.evaluate(source),
    attrs: (testId, names) => s.carrier.evaluate(`(() => { const el = document.querySelector('[data-testid=${JSON.stringify(testId)}]'); if (!el) return null; return Object.fromEntries(${JSON.stringify(names)}.map((n) => [n, el.getAttribute(n)])); })()`),
    focused: () => s.carrier.evaluate('document.activeElement?.dataset?.testid ?? document.activeElement?.tagName ?? null'),
    settle: () => s.clock('settle'),
  });
}

let failures = 0;
export function report(what, actual, expected) {
  const same = isDeepStrictEqual(actual, expected);
  if (!same) failures += 1;
  console.log(`\n${same ? 'as expected' : 'DEFECT'}: ${what}`);
  console.log(`  expected: ${JSON.stringify(expected)}`);
  console.log(`  actual:   ${JSON.stringify(actual)}`);
}

export function refusal(what, caseName) {
  const built = build(caseName);
  failures += built.ok ? 0 : 1;
  console.log(`\n${built.ok ? 'builds' : 'REFUSED'}: ${what} (cases/${caseName}/app.contract)`);
  for (const line of built.ok ? [] : built.diagnostics) console.log(`  ${line}`);
  return built;
}

export function finish() {
  if (!process.env.KEEP) rmSync(work, { recursive: true, force: true });
  console.log(`\n${failures ? `${failures} defect(s) shown` : 'no defect shown'}`);
  process.exit(failures ? 1 : 0);
}

export const cases = () => readdirSync(join(here, 'cases')).sort();

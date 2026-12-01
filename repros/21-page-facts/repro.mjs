import { finish, launch, refusal, report } from './harness.mjs';

{
  const s = await launch('page-lang');
  const read = { resolvedLocale: await s.js(`document.querySelector('[data-testid=resolved]').textContent`), htmlLang: await s.js('document.documentElement.lang') };
  console.log(`\n  an app with no strings tables: exactTime().resolvedLocale and the page's <html lang> = ${JSON.stringify(read)}`);
  report('an action can read the page\'s own language', read.resolvedLocale, read.htmlLang);
  await s.close();
}
refusal('the language an element inherits, read by id (as frame(id) reads its geometry)', 'element-lang');
const dir = refusal('exactTime().direction, the document direction the runner already works out', 'direction');
for (const line of dir.output.split('\n').filter((l) => /has no/.test(l))) console.log(`  ${line}`);
refusal('a canonical form of a language tag (Intl.getCanonicalLocales)', 'canonical-locale');
refusal('exactViewport().anyPointer (CSS any-pointer)', 'any-pointer');
refusal('exactViewport().visualViewportOffsetTop (the visual viewport\'s box)', 'visual-viewport');
finish();

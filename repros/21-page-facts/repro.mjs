import { finish, launch, report } from './harness.mjs';

{
  const s = await launch('page-lang');
  const read = { resolvedLocale: await s.js(`document.querySelector('[data-testid=resolved]').textContent`), htmlLang: await s.js('document.documentElement.lang') };
  console.log(`\n  an app with no strings tables: exactTime().resolvedLocale and the page's <html lang> = ${JSON.stringify(read)}`);
  report('an action can read the page\'s own language', read.resolvedLocale, read.htmlLang);
  await s.close();
}
finish();

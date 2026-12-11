import { readFile, writeFile } from 'node:fs/promises';
const file = name => new URL(name, import.meta.url);
const [template, styles, engine, app] = await Promise.all(['index.template.html', 'style.css', 'engine.mjs', 'app.mjs'].map(name => readFile(file(name), 'utf8')));
// One portable HTML file: no separate requests for CSS, JavaScript or fonts.
const tableStyles = await readFile(file('table-updates.css'), 'utf8');
const deckImage = (await readFile(file('assets/baralho-original.png'))).toString('base64');
const deckCss = `:root{--deck-image:url("data:image/png;base64,${deckImage}")}`;
const css = styles.replace(/^@import\s+url\([^\n]+\);\s*/m, '') + '\n' + tableStyles + '\n' + deckCss;
const js = engine.replace(/^export /gm, '') + '\n' + app.replace(/^import .* from '\.\/engine\.mjs';\s*/m, '');
const html = template
  .replace('<link rel="stylesheet" href="/style.css">', `<style>\n${css}\n</style>`)
  .replace('<script type="module" src="/app.mjs"></script>', `<script type="module">\n${js}\n</script>`)
  .replace('href="/" aria-label=', 'href="./index.html" aria-label=');
if (/<(?:link|script)[^>]+(?:href|src)="\//.test(html)) throw new Error('Portable build still has external assets');
await Promise.all(['index.html', 'Fodinha.html'].map(name => writeFile(file(name), html)));
console.log('Jogo empacotado: index.html e Fodinha.html, sem dependências externas.');

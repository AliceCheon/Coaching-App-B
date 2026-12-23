import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../desktop/index.html', import.meta.url), 'utf8');
const decisioni = readFileSync(new URL('../desktop/decisioni-feedback-pc.js', import.meta.url), 'utf8');
const ciambella = readFileSync(new URL('../comune/ciambella-volume.js', import.meta.url), 'utf8');
// Frasi «dati veri / nessun numero inventato» via dalle parti visibili
assert.doesNotMatch(html, /dati veri · nessun numero inventato/);
assert.doesNotMatch(html, /Anteprima sui tuoi dati veri/);
assert.doesNotMatch(decisioni, /"dati veri"/);
// Font nuovo chic in tutta la Dashboard: Georgia, quello del logo «Barbell Diva»
assert.match(html, /--font-chic:Georgia,'Times New Roman',serif/);
assert.match(html, /#pag-dashboard \*\{font-family:var\(--font-chic\)!important\}/);
assert.doesNotMatch(html, /#pag-dashboard \*\{font-family:var\(--ff\)!important\}/);
// Dimensioni armoniose: titoli card 19, frase 18, niente 34/42 enormi
assert.match(html, /\.ck-h h4[^{]*\{font-size:19px/);
assert.match(html, /\.ck-frase[^{]*\{font-size:18px/);
assert.doesNotMatch(html, /#pag-dashboard \.ck-h\{font-family:Georgia,serif;font-size:34px/);
// Radar volume di ritorno nel Quadro atleta, collegato al pittore vero
assert.match(html, /Radar volume/);
assert.match(html, /data-ck-vol-radar/);
assert.match(ciambella, /querySelector\("\[data-ck-vol-radar\]"\)/);
assert.match(html, /\.ck-centro\{grid-template-columns:minmax\(0,1fr\) 330px\}/);
console.log('316 dashboard font e radar ok');

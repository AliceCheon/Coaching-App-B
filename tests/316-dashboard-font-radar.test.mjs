import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../desktop/index.html', import.meta.url), 'utf8');
const decisioni = readFileSync(new URL('../desktop/decisioni-feedback-pc.js', import.meta.url), 'utf8');
const ciambella = readFileSync(new URL('../comune/ciambella-volume.js', import.meta.url), 'utf8');
const diva = readFileSync(new URL('../desktop/diva-pc.js', import.meta.url), 'utf8');
assert.doesNotMatch(html, /dati veri · nessun numero inventato/);
assert.doesNotMatch(html, /Anteprima sui tuoi dati veri/);
assert.doesNotMatch(decisioni, /"dati veri"/);
assert.match(html, /--font-chic:Georgia,'Times New Roman',serif/);
assert.match(html, /#pag-dashboard \*\{font-family:var\(--font-chic\)!important\}/);
// Font leggermente piu piccolo, sito serio vero
assert.match(diva, /#pag-dashboard\{font-size:15px\}/);
assert.match(diva, /\.ck-frase\{font-size:17px!important\}/);
// Bolla C: Diva originale clonata dall'SVG vero, niente emoji robot
assert.match(diva, /db-diva-carta-c/);
assert.match(diva, /#dv-ava svg\.diva-bot/);
assert.match(diva, /cloneNode\(true\)/);
assert.doesNotMatch(diva, /🤖/);
assert.match(diva, /Altro consiglio/); assert.match(diva, /Anamnesi/); assert.match(diva, /Carico articolazioni/);
// Via frase/striscia in alto da tutte le pagine PC (Alice 23/12)
assert.doesNotMatch(html, /Readiness, carico, questionari, quadro atleta/);
assert.doesNotMatch(diva, /Readiness, carico, questionari, quadro atleta/);
assert.doesNotMatch(html, /class="nastro"|id="fr-nastro"/);
assert.match(html, /Radar volume/); assert.match(html, /data-ck-vol-radar/);
assert.match(ciambella, /querySelector\("\[data-ck-vol-radar\]"\)/);
console.log('316 dashboard font chic, bolla C Diva originale ok');

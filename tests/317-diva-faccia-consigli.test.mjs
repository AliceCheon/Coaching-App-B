import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const diva = readFileSync(new URL('../desktop/diva-pc.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../desktop/index.html', import.meta.url), 'utf8');

// Diva nella bolla: corpo bianco e una sola faccia visibile, non nera senza faccia
assert.match(diva, /\.db-diva-originale \.diva-bot-shell\{fill:#fdfbff/);
assert.match(diva, /\.db-diva-originale \.diva-bot-screen\{fill:#3a2144!important;fill-opacity:1!important;opacity:1!important\}/);
assert.match(diva, /\.db-diva-originale \.diva-bot-face>g\{display:none\}/);
for (const nome of ['felice','arrabbiata','assonnata','triste','carica','studiosa','concentrata']) {
  assert.match(diva, new RegExp('data-faccia=\\\\?"' + nome + '\\\\?"\\] \\.diva-bot-face-' + nome));
}
assert.match(diva, /iniettaFacce\(figura\)/);
assert.match(diva, /figura\.setAttribute\("data-faccia"/);

// Niente "di piu'" che non c'e': tasto solo con piu' di un consiglio, con conteggio
assert.doesNotMatch(diva, /azione\("Vedi consigli"/);
assert.match(diva, /if \(elenco\.length > 1\) \{\s*azione\("Altro consiglio \("/);
// Fumetto chiuso: gia' col consiglio vero e tasto nascosto se unico
assert.match(diva, /piuChiuso\.style\.display = "none"/);
// Il tasto statico nasce nascosto: lo accende solo chi sa che c'e' un altro suggerimento
assert.match(html, /id="dv-piu" type="button" style="display:none"/);
// Legenda Volume: nomi interi, niente testo tagliato a destra
assert.match(html, /ck-legend\{font-size:14px;gap:7px 18px;grid-template-columns:repeat\(auto-fit,minmax\(190px,1fr\)\)\}/);
assert.match(html, /ck-legend b\{font-size:14px;white-space:normal;overflow:visible/);
console.log('317 diva faccia, niente di piu finto, legenda intera ok');

assert.match(diva, /viewBox", "18 0 204 180"/);
assert.match(diva, /diva-bot-body.*display:none/);
assert.match(diva, /width:136px;height:118px/);
// Screenshot Alice 23/12: nera dietro, corpo visibile. Il clone deve essere
// autosufficiente: nodi corpo rimossi e bianco imposto sugli elementi.
assert.match(diva, /querySelectorAll\("\.diva-bot-body,\.diva-bot-arm,\.diva-bot-barbell"\)\.forEach\(function \(n\) \{ n\.remove\(\); \}\)/);
assert.match(diva, /querySelectorAll\("\.diva-bot-shell"\)[\s\S]*?setAttribute\("fill", "#fdfbff"\)/);
assert.match(diva, /export function coda[\s\S]*?iniettaStile\(doc\);/);
// Alice 23/12: "e' tipo trasparente, le manca lo sfondo suo dietro".
// Dietro la testa ci va una sagoma bianca piena e opaca, e il bianco della
// testa e' imposto inline con !important (l'attributo fill perde col CSS).
assert.match(diva, /\.db-diva-sfondo-testa\{fill:#fdfbff!important;fill-opacity:1!important;opacity:1!important/);
assert.match(diva, /sfondo\.setAttribute\("class", "db-diva-sfondo-testa"\)/);
assert.match(diva, /testa\.parentNode\.insertBefore\(sfondo, testa\)/);
assert.match(diva, /sfondo\.style\.setProperty\("fill", "#fdfbff", "important"\)/);
assert.match(diva, /sfondo\.style\.setProperty\("fill-opacity", "1", "important"\)/);
assert.match(diva, /querySelectorAll\("\.diva-bot-shell"\)[\s\S]*?style\.setProperty\("fill", "#fdfbff", "important"\)/);

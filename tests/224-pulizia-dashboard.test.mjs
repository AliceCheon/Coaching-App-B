/* Guardia 224 (passo 87) — la pulizia della Dashboard di Barbell Diva B.
 *
 * Una prova per ogni cosa tolta o cambiata, così che torni il doppione se
 * qualcuno lo rimette:
 *   224.1  l'anello readiness ha UN solo numero (niente due <text> sovrapposti)
 *   224.2  la legenda è sulla scala 1-5 e la nota «Da dove viene» parla di
 *          energia del check-in di oggi, 1-5 (non più 65 / 40-64 / <40)
 *   224.3  la card «Biofeedback settimanale» non c'è più, né in pagina né con
 *          il suo pittore in desktop/checkin-telefono-pc.js
 *   224.4  «Fine blocco allenamento» è diventata «Questionario settimanale»,
 *          con gli stessi contenuti e gli stessi agganci data-ck-fine*
 *   224.5  il riquadro morto «Questionario» non è più in Scheletri
 *   224.6  la build è quella nuova e le nove ?v= della pagina la seguono
 *   224.7  gli agganci del telefono (check-in, salute, fine blocco) sono intatti
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const pagina = readFileSync(join(radice, "desktop", "index.html"), "utf8");
const modulo = readFileSync(join(radice, "desktop", "checkin-telefono-pc.js"), "utf8");
const config = readFileSync(join(radice, "app-config-b.js"), "utf8");

const iDash = pagina.indexOf('<section class="voce-pag on" id="pag-dashboard">');
const jDash = pagina.indexOf('<section class="voce-pag" id="pag-dati-cliente">');
assert.ok(iDash > 0 && jDash > iDash, "la sezione Dashboard non si trova");
const dashboard = pagina.slice(iDash, jDash);

const iSkel = pagina.indexOf('<section class="voce-pag" id="pag-scheletri">');
const jSkel = pagina.indexOf('<section class="voce-pag" id="pag-programma-1">');
assert.ok(iSkel > 0 && jSkel > iSkel, "la sezione Scheletri non si trova");
const scheletri = pagina.slice(iSkel, jSkel);

test("224.1 l'anello readiness ha un solo numero sovrapposto", () => {
  assert.equal((dashboard.match(/class="ck-gauge-num"/g) || []).length, 1, "ci sono ancora due numeri sull'anello");
  assert.doesNotMatch(dashboard, /class="ck-gauge-num">[^<]*<\/text>\s*<text[^>]*class="ck-gauge-num"/, "le due righe del numero si sovrappongono ancora");
});

test("224.2 la legenda dell'anello è sulla scala 1-5, con la nota allineata", () => {
  assert.match(dashboard, /ck-legenda-scala/, "manca la legenda");
  assert.match(dashboard, /1-2 basso → prima il recupero/, "manca la fascia bassa 1-2");
  assert.match(dashboard, /3 medio → mantieni carico e recupero/, "manca la fascia media 3");
  assert.match(dashboard, /4-5 buono → progredisci/, "manca la fascia alta 4-5");
  assert.doesNotMatch(dashboard, /≥65|40-64|<40/, "la legenda è ancora su cento");
  assert.match(dashboard, /Da dove viene\.<\/b> L'energia del check-in di oggi, sulla scala 1-5/, "la nota «Da dove viene» non è allineata alla scala 1-5");
  assert.doesNotMatch(dashboard, /Media delle risposte del check-in di oggi \(energia, sonno, DOMS, stress, fame\)/, "la nota parla ancora della media delle cinque voci");
});

test("224.3 la card «Biofeedback settimanale» non c'è più, né il suo pittore", () => {
  assert.doesNotMatch(dashboard, /Biofeedback settimanale/, "il titolo della card è ancora nella Dashboard");
  assert.doesNotMatch(pagina, /data-ck-bio-/, "restano gli agganci della card tolta");
  assert.doesNotMatch(modulo, /pittaQuestionari/, "il pittore pittaQuestionari è ancora nel modulo");
  assert.doesNotMatch(modulo, /data-ck-bio-/, "il modulo cerca ancora la card tolta");
  assert.doesNotMatch(pagina, /carta «Biofeedback settimanale»/, "il pittore in pagina nomina ancora la card");
});

test("224.4 il questionario è in Salute e recupero, con gli stessi agganci", () => {
  /* Passo 88: la card è stata spostata da Dashboard a Salute e recupero. */
  assert.doesNotMatch(dashboard, /data-ck-fine/, "la card è ancora in Dashboard");
  const iS = pagina.indexOf('<section class="voce-pag" id="pag-salute-recupero">');
  const jS = pagina.indexOf('<section class="voce-pag" id="pag-misure">');
  assert.ok(iS > 0 && jS > iS, "manca Salute e recupero");
  const salute = pagina.slice(iS, jS);
  const i = salute.indexOf("data-ck-fine");
  assert.ok(i > 0, "manca la card del questionario in Salute");
  const card = salute.slice(salute.lastIndexOf("<article", i), salute.indexOf("</article>", i));
  for (const aggancio of ["data-ck-fine-data", "data-ck-fine-sotto", "data-ck-fine-parole", "data-ck-fine-storico"]) {
    assert.match(card, new RegExp(aggancio), "manca l'aggancio " + aggancio);
  }
  assert.doesNotMatch(salute, /Fine blocco allenamento/, "il vecchio titolo è ancora scritto");
  assert.match(modulo, /pittaFineBlocco/, "il pittore del questionario è sparito");
});

test("224.5 il riquadro morto «Questionario» non è più in Scheletri", () => {
  assert.doesNotMatch(scheletri, /<div class="sk-q">/, "il riquadro Questionario è ancora in Scheletri");
  assert.doesNotMatch(scheletri, />Questionario</, "resta il titolo del riquadro");
  assert.doesNotMatch(scheletri, /Nessun questionario registrato/, "resta la nota del riquadro");
  assert.match(scheletri, /id="sk-legenda"/, "la legenda colori deve restare");
});

test("224.6 la build nuova è nelle nove ?v= della pagina", () => {
  const build = (config.split("\n").filter((r) => r.trim().indexOf("build:") === 0)[0] || "").split('"')[1] || "";
  assert.match(build, /^b1\.\d+-[A-Za-z0-9-]+$/, "la build non è nella forma b1.NN-nome");
  assert.doesNotMatch(build, /passo87/, "la build è rimasta quella del passo 87");
  const url = [...pagina.matchAll(/src="([^"]*\.js)\?v=([^"]*)"/g)];
  const locali = url.filter((m) => /^\.\.?\//.test(m[1]));
  /* Passo 96: `misure-telefono-pc.js` (plicometria) e `peso-telefono-pc.js`
   * (le pesate del telefono in «Medie per periodo»). */
  assert.equal(locali.length, 9, "attese nove ?v= (config + otto moduli), trovate " + locali.length);
  locali.forEach((m) => assert.equal(m[2], build, "versione vecchia in " + m[1]));
});

test("224.7 gli agganci del telefono sono intatti", () => {
  for (const aggancio of ["data-ck-fine", "data-ck-fine-data", "data-ck-fine-sotto", "data-ck-fine-parole", "data-ck-fine-storico"]) {
    assert.ok(pagina.includes(aggancio), "manca " + aggancio + " in pagina");
  }
  for (const aggancio of ["data-sr-telefono", "data-sr-reg-righe"]) {
    assert.ok(pagina.includes(aggancio), "manca " + aggancio + " in pagina");
  }
  for (const chiave of ["energy", "sleep", "doms", "stress", "hunger", "mobilita"]) {
    assert.ok(pagina.includes('data-sr-m="' + chiave + '"'), "manca il segnale " + chiave);
  }
  /* passo 89: le quattro card doppie e la griglia «Indici» non ci sono più */
  assert.equal(pagina.indexOf('data-sr-i="'), -1, "una card doppia del check-in è ancora in pagina");
  /* passo 90: la riga sulla prontezza pesata è stata tolta del tutto */
  assert.equal(/Prontezza pesata/.test(pagina), false, "la riga sulla prontezza pesata è tornata");
  assert.match(modulo, /export async function agganciaQuestionari/, "la pagina Questionari non si aggancia più");
  assert.match(modulo, /pittaSalute/, "la pittura di Salute e recupero è sparita");
  assert.match(pagina, /<script id="checkin-pittore">/, "manca il pittore del check-in");
  assert.equal((pagina.match(/http-equiv="Cache-Control"/g) || []).length, 1, "manca il meta no-cache");
  assert.equal((pagina.match(/http-equiv="Pragma"/g) || []).length, 1, "manca il secondo meta no-cache");
});

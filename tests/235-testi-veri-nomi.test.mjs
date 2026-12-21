/* Guardia 235 — i testi falsi rimasti e i nomi, su Dashboard, Salute e
 * recupero e Impostazioni.
 *
 * Una prova per ogni frase cambiata, così che la bugia non torni:
 *   235.1  Dashboard, card «Sonno & passi»: il sonno arriva dal telefono, i
 *          passi no (nessun sensore, nessuna importazione). Via la frase sul
 *          backup con i campi vuoti.
 *   235.2  Impostazioni › Dati dal telefono: una riga dice cosa arriva
 *          (check-in, questionario, dopo mangiato, peso, circonferenze) e cosa
 *          no (passi, pliche).
 *   235.3  Salute e recupero: la nota non dice più che il check-in non è
 *          arrivato quando la pagina lo legge, e la riga delle fonti nomina
 *          anche il telefono.
 *   235.4  un nome solo per il numero: Readiness (non «readiness» minuscolo né
 *          «prontezza»).
 *   235.5  la tile «Sonno» mostra le ore del check-in (dettagli.oreSonno) e il
 *          trattino resta quando le ore non ci sono.
 *   235.6  la build nuova è nelle sei ?v= della pagina.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM } from "jsdom";
import { pittaRecupero, ultimoCheckin } from "../comune/checkin-telefono.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const pagina = readFileSync(join(radice, "desktop", "index.html"), "utf8");
const config = readFileSync(join(radice, "app-config-b.js"), "utf8");

const iDash = pagina.indexOf('<section class="voce-pag on" id="pag-dashboard">');
const jDash = pagina.indexOf('<section class="voce-pag" id="pag-dati-cliente">');
assert.ok(iDash > 0 && jDash > iDash, "la sezione Dashboard non si trova");
const dashboard = pagina.slice(iDash, jDash);

const iS = pagina.indexOf('<section class="voce-pag" id="pag-salute-recupero">');
const jS = pagina.indexOf('<section class="voce-pag" id="pag-misure">');
assert.ok(iS > 0 && jS > iS, "la sezione Salute e recupero non si trova");
const salute = pagina.slice(iS, jS);

const iImp = pagina.indexOf('<section class="voce-pag" id="pag-impostazioni">');
const jImp = pagina.indexOf('<section class="voce-pag" id="pag-study-time">');
assert.ok(iImp > 0 && jImp > iImp, "la sezione Impostazioni non si trova");
const impostazioni = pagina.slice(iImp, jImp);

test("235.1 la card «Sonno & passi» dice la verità: sonno sì, passi no", () => {
  assert.doesNotMatch(dashboard, /Ore di sonno e passi non arrivano da nessun sensore/, "la frase vecchia è ancora in pagina");
  assert.doesNotMatch(dashboard, /nel backup i campi esistono e sono vuoti/, "resta la frase sul backup vuoto");
  /* Passo 108 — i passi ADESSO arrivano (orologio via Health Connect, dentro il
   * documento del giorno): la vecchia frase «i passi no» era diventata falsa e
   * la card ora dice da dove arrivano, o che non sono arrivati. */
  assert.match(dashboard, /documento del giorno del telefono/, "la card non dice più da dove arrivano sonno e passi");
  assert.match(dashboard, /Health Connect/, "la card non nomina più l'orologio");
  assert.doesNotMatch(dashboard, /I passi no: nessun sensore collegato/, "la card dice ancora che i passi non arrivano");
  const i = dashboard.indexOf("Sonno &amp; passi");
  assert.ok(i > 0, "manca la card Sonno & passi");
  const card = dashboard.slice(i, dashboard.indexOf("</article>", i));
  assert.doesNotMatch(card, /<b>Nessuna misura<\/b>/, "la card dice ancora «Nessuna misura» mentre il sonno arriva");
});

test("235.2 Impostazioni › Dati dal telefono dice cosa arriva e cosa no, in una riga", () => {
  assert.match(impostazioni, /<b>Cosa arriva dal telefono, oggi:<\/b>/, "manca la riga che dice cosa arriva");
  assert.match(impostazioni, /il check-in \(i cinque segnali e le ore di sonno\)/, "manca il check-in con le ore di sonno");
  assert.match(impostazioni, /questionario settimanale/, "manca il questionario settimanale");
  assert.match(impostazioni, /dopo mangiato/, "manca il «dopo mangiato»");
  assert.match(impostazioni, /il peso e le circonferenze/, "mancano peso e circonferenze");
  assert.match(impostazioni, /I passi no \(nessun sensore collegato\)/, "manca il no sui passi");
  assert.match(impostazioni, /pliche non ancora/, "manca il no sulle pliche");
  /* la riga sta nella card giusta, non sparsa nella pagina */
  const i = impostazioni.indexOf("<h3>Dati dal telefono</h3>");
  assert.ok(i > 0, "manca la card Dati dal telefono");
  const card = impostazioni.slice(i, impostazioni.indexOf("</div>\n    <div class=\"st-card\">", i) > 0
    ? impostazioni.indexOf("</div>\n    <div class=\"st-card\">", i)
    : i + 6000);
  assert.match(card, /Cosa arriva dal telefono, oggi:/, "la riga non è dentro la card Dati dal telefono");
});

test("235.3 Salute non dice più che il check-in non è arrivato, e nomina il telefono", () => {
  assert.doesNotMatch(salute, /finch&eacute; non arriva/, "la nota dice ancora che il check-in non arriva");
  assert.doesNotMatch(salute, /finché non arriva/, "la nota dice ancora che il check-in non arriva");
  assert.match(salute, /servono il RPE e il check-in sulla stessa scala 1-5/, "la nota non è riscritta sul vero");
  assert.match(salute, /Dal telefono, dal diario e dal questionario/, "la riga delle fonti non nomina il telefono");
  assert.doesNotMatch(salute, /Dati dal questionario e dal diario/, "resta la vecchia riga delle fonti");
});

test("235.4 un nome solo per il numero: Readiness", () => {
  for (const [dove, sezione] of [["Dashboard", dashboard], ["Salute", salute]]) {
    assert.doesNotMatch(sezione, /readiness non registrato/, "in " + dove + " resta «readiness» minuscolo");
    assert.doesNotMatch(sezione, /prontezza/i, "in " + dove + " il numero si chiama ancora «prontezza»");
  }
  assert.match(dashboard, /DA SALUTE <b>Readiness non registrato<\/b>/, "la tile di Salute non usa Readiness");
  assert.match(dashboard, /Non è la Readiness pesata del piano G3/, "la nota non usa più Readiness");
  assert.doesNotMatch(dashboard, /sonno misurato e\s*\n?\s*carico settimanale — l'app ancora non li registra/,
    "la nota dice ancora che l'app non registra sonno e carico");
  assert.match(dashboard, /class="ck-gauge-lab">Readiness</, "l'etichetta dell'anello è cambiata");
  assert.match(dashboard, /<h3>Readiness media/, "il titolo della card è cambiato");
});

test("235.5 la tile Sonno mostra le ore del check-in, e il trattino quando non ci sono", () => {
  const html = readFileSync(join(radice, "desktop", "index.html"), "utf8");
  const doc = new JSDOM(html).window.document;
  const conOre = ultimoCheckin([{
    id: "2026-12-11",
    dato: {
      data: "2026-12-11", energia: 4, sonno: 3, doms: 2, stress: 2, fame: 4,
      aggiornato: new Date("2026-12-11T08:00:00Z"),
      dettagli: { oreSonno: 7.5 }
    }
  }]);
  const p = pittaRecupero(doc, conOre, new Date(2026, 11, 11, 10, 0));
  assert.equal(p.pittato, true);
  assert.equal(doc.querySelector("#ck-sonno-v").textContent, "7,5", "la tile non mostra le ore del check-in");
  assert.match(doc.querySelector("#ck-sonno-n").textContent, /check-in/, "la tile non dice da dove arrivano le ore");
  assert.match(doc.querySelector(".ck-ready .ck-frase").textContent, /Readiness 4\/5/, "la frase non usa Readiness");
  assert.doesNotMatch(doc.querySelector(".ck-ready .ck-frase").textContent, /\(readiness\)/, "la frase usa ancora «readiness» minuscolo");

  const senzaOre = ultimoCheckin([{
    id: "2026-12-11",
    dato: { data: "2026-12-11", energia: 4, sonno: 3, doms: 2, stress: 2, fame: 4, aggiornato: new Date("2026-12-11T08:00:00Z") }
  }]);
  const doc2 = new JSDOM(html).window.document;
  pittaRecupero(doc2, senzaOre, new Date(2026, 11, 11, 10, 0));
  assert.equal(doc2.querySelector("#ck-sonno-v").textContent, "—", "senza ore la tile non torna al trattino");
  assert.match(doc2.querySelector("#ck-sonno-n").textContent, /nessuna durata registrata/, "senza ore la tile non dice perché è vuota");
});

test("235.6 la build nuova è nelle nove ?v= della pagina", () => {
  const build = (config.split("\n").filter((r) => r.trim().indexOf("build:") === 0)[0] || "").split('"')[1] || "";
  assert.match(build, /^b1\.\d+-[A-Za-z0-9-]+$/, "la build non è nella forma b1.NN-nome");
  assert.doesNotMatch(build, /passo9[45]/, "la build è rimasta quella del passo 94 o 95");
  const url = [...pagina.matchAll(/src="([^"]*\.js)\?v=([^"]*)"/g)];
  const locali = url.filter((m) => /^\.\.?\//.test(m[1]));
  /* Passo 96: con questo passo i moduli sono sette — `misure-telefono-pc.js`
   * (plicometria) e `peso-telefono-pc.js` (pesate del telefono) si aggiungono
   * ai cinque di prima. La prova 224.6 dice lo stesso numero. */
  assert.equal(locali.length, 9, "attese nove ?v= (config + otto moduli), trovate " + locali.length);
  locali.forEach((m) => assert.equal(m[2], build, "versione vecchia in " + m[1]));
});

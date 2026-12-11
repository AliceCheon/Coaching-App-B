/* Guardia 229 (passo 89) — via la vecchia impalcatura di Salute, Dashboard e telefono.
 *
 * Una prova per ogni cosa tolta, così che il doppione non torni:
 *   229.1  Salute non ha più il riquadro «prontezza» né la frase su HRV e FC
 *   229.2  le quattro card in cima (Sonno percepito, Energia, DOMS, Stress)
 *          non ci sono: restano le cinque barre del check-in
 *   229.3  «Indici di recupero» non c'è più, e nemmeno la frase su q13-q16
 *   229.4  in pagina resta una riga sola che dice perché i numeri mancano,
 *          senza la parola HRV né FC
 *   229.5  la Dashboard ha cinque tile, senza «HRV / FC»; l'Overview le tiene
 *   229.6  il telefono non ha più «Come ti senti oggi?» né i tre numeri
 *          sotto «Il tuo recupero»; il check-in resta a tutta larghezza
 *   229.7  pittaSalute dipinge le cinque barre e non scrive più gli indici
 *   229.8  gli agganci che restano ([data-sr-*], #sr-ckstorico) sono intatti
 *   229.9  la build nuova è nelle otto ?v= della pagina (passo 96: due moduli in più)
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM } from "jsdom";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const pagina = readFileSync(join(radice, "desktop", "index.html"), "utf8");
const modulo = readFileSync(join(radice, "comune", "checkin-telefono.js"), "utf8");
const telefono = readFileSync(join(radice, "mobile", "index.html"), "utf8");
const telefonoJs = readFileSync(join(radice, "mobile", "telefono.js"), "utf8");
const config = readFileSync(join(radice, "app-config-b.js"), "utf8");

const iS = pagina.indexOf('<section class="voce-pag" id="pag-salute-recupero">');
const jS = pagina.indexOf('<section class="voce-pag" id="pag-misure">');
assert.ok(iS > 0 && jS > iS, "la sezione Salute e recupero non si trova");
const salute = pagina.slice(iS, jS);

const iDash = pagina.indexOf('<section class="voce-pag on" id="pag-dashboard">');
const jDash = pagina.indexOf('<section class="voce-pag" id="pag-dati-cliente">');
const dashboard = pagina.slice(iDash, jDash);

const iOv = pagina.indexOf('<section class="voce-pag" id="pag-overview-atleta">');
const jOv = pagina.indexOf('<section class="voce-pag" id="pag-overview-anno">') > 0
  ? pagina.indexOf('<section class="voce-pag" id="pag-overview-anno">')
  : pagina.length;
const overview = pagina.slice(iOv, jOv);

test("229.1 la pagina Salute non ha più il riquadro prontezza né la frase su HRV e FC", () => {
  assert.doesNotMatch(salute, /sr-gauge/, "il riquadro «prontezza» è ancora in pagina");
  assert.doesNotMatch(salute, /Nel backup non ci sono HRV né FC/, "la frase sul backup è ancora lì");
  assert.doesNotMatch(salute, /HRV|\bFC\b/, "in Salute è rimasta la parola HRV o FC");
});

test("229.2 le quattro card in cima sono sparite, restano le cinque barre", () => {
  assert.doesNotMatch(salute, /data-sr-i=/, "una card doppia del check-in è ancora in cima");
  assert.doesNotMatch(salute, /Sonno percepito/, "la card «Sonno percepito» è ancora in pagina");
  for (const k of ["energy", "sleep", "doms", "stress", "hunger"]) {
    assert.ok(salute.includes('data-sr-m="' + k + '"'), "manca la barra " + k);
  }
});

test("229.3 «Indici di recupero» e la frase su q13-q16 non ci sono più", () => {
  assert.doesNotMatch(salute, /Indici di recupero/, "il riquadro degli indici è ancora in pagina");
  assert.doesNotMatch(salute, /q13-q16/, "la frase sulle domande q13-q16 è ancora in pagina");
  assert.doesNotMatch(salute, /compute-recovery/, "la ragione dell'app per gli indici è ancora in pagina");
  assert.doesNotMatch(salute, /MD score/, "la card MD score è ancora in pagina");
});

test("229.4 la riga sul perché non c'è più (passo 90: sparita del tutto)", () => {
  assert.doesNotMatch(salute, /Prontezza pesata/, "la riga sul perché è tornata in pagina");
  assert.doesNotMatch(salute, /non si calcolano/, "resta una spiegazione sui numeri che mancano");
  assert.doesNotMatch(salute, /HRV|\bFC\b/, "in Salute è rimasta la parola HRV o FC");
});

test("229.5 la Dashboard ha cinque tile senza HRV / FC, l'Overview le tiene", () => {
  const d = new JSDOM(pagina).window.document;
  const mets = [...d.querySelectorAll("#pag-dashboard .ck-mets .ck-met")]
    .map((e) => ((e.querySelector(".ck-met-t span") || {}).textContent || "").trim());
  assert.deepEqual(mets, ["Peso", "Sonno", "Passi", "Macro", "Carico"]);
  assert.doesNotMatch(d.querySelector("#pag-dashboard").textContent, /HRV|ms\/bpm/);
  /* passo 90: via anche dall'Overview, che non ha più la voce HRV / FC
   * (la ricerca è sulla voce dell'elenco: il base64 delle immagini contiene
   * per caso le tre lettere, e non è testo della pagina) */
  assert.doesNotMatch(overview, /l:'HRV/);
});

test("229.6 il telefono non ha più «Come ti senti oggi?» né i tre numeri del recupero", () => {
  assert.doesNotMatch(telefonoJs, /Come ti senti oggi\?/, "la card delle faccine è ancora nel modulo");
  assert.doesNotMatch(telefonoJs, /class="sub3"/, "i tre numeri sotto il recupero sono ancora lì");
  assert.doesNotMatch(telefonoJs, /data-scelta><button><span>😴<\/span>Bassa/, "le tre faccine sono ancora in pagina");
  assert.doesNotMatch(telefono, /\.mood\{|\.sub3\{/, "restano gli stili delle cose tolte");
  assert.match(telefonoJs, /Il tuo recupero/, "il riquadro del recupero è sparito");
  assert.match(telefono, /#schermo\[data-vista="casa"\]>\.ck-oggi\{grid-column:1\/-1\}/, "il check-in non prende più tutta la larghezza");
  assert.match(telefonoJs, /class="card ck-oggi"/, "al check-in manca la classe ck-oggi");
});

test("229.7 pittaSalute dipinge le cinque barre e non scrive più gli indici", async () => {
  const { pittaSalute } = await import(join(radice, "comune", "checkin-telefono.js"));
  assert.doesNotMatch(modulo, /data-sr-i=/, "il modulo scrive ancora negli indici tolti");
  const dom = new JSDOM(`
    <p data-sr-telefono></p><p data-sr-ck-frase></p>
    <div data-sr-m="energy"><b>—</b><div class="sr-bar"><i></i></div></div>
    <div data-sr-m="sleep"><b>—</b><div class="sr-bar"><i></i></div></div>
    <div data-sr-m="doms"><b>—</b><div class="sr-bar"><i></i></div></div>
    <div data-sr-m="stress"><b>—</b><div class="sr-bar"><i></i></div></div>
    <div data-sr-m="hunger"><b>—</b><div class="sr-bar"><i></i></div></div>`);
  const ck = { esiste: true, registrate: 5, quando: "2026-12-02T22:00:00Z",
    valori: { energia: 4, sonno: 3, doms: 2, stress: 2, fame: 5 } };
  const esito = pittaSalute(dom.window.document, ck, () => new Date("2026-12-02T23:00:00Z"));
  assert.equal(esito.pittato, true, "pittaSalute non ha pittato");
  const q = (s) => dom.window.document.querySelector(s);
  assert.equal(q('[data-sr-m="energy"] b').textContent, "4");
  assert.equal(q('[data-sr-m="hunger"] b').textContent, "5");
  assert.equal(q('[data-sr-m="sleep"] .sr-bar i').getAttribute("style"), "width:60%");
});

test("229.8 gli agganci che restano sono intatti", () => {
  for (const aggancio of ["data-sr-telefono", "data-sr-ck-tit", 'id="sr-ckstorico"']) {
    assert.ok(salute.includes(aggancio), "manca " + aggancio + " in Salute");
  }
  assert.match(modulo, /export function pittaSalute/, "la pittura di Salute è sparita");
  assert.match(pagina, /<script id="checkin-pittore">/, "manca il canarino della pagina");
});

test("229.9 la build nuova è nelle otto ?v= della pagina", () => {
  const build = (config.split("\n").filter((r) => r.trim().indexOf("build:") === 0)[0] || "").split('"')[1] || "";
  assert.match(build, /^b1\.\d+-[A-Za-z0-9-]+$/, "la build non è nella forma b1.NN-nome");
  assert.doesNotMatch(build, /passo8[78]/, "la build è rimasta quella del passo 87 o 88");
  const url = [...pagina.matchAll(/src="([^"]*\.js)\?v=([^"]*)"/g)];
  const locali = url.filter((m) => /^\.\.?\//.test(m[1]));
  assert.equal(locali.length, 8, "attese otto ?v= (config + sette moduli), trovate " + locali.length);
  locali.forEach((m) => assert.equal(m[2], build, "versione vecchia in " + m[1]));
});

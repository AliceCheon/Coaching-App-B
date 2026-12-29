/* tests/279 — v2.21 schermate collegate.
 * Alice: passi, sonno/recupero, peso trend, macro/alimentazione davano
 * toast «non salvato» / non arrivavano al PC. Audit: nessun data-salva
 * finto resta; ogni schermata salva nei dettagli del giorno (merge, stesso
 * giorno = aggiornamento), il PC legge/mostra e ripubblica nei numeri. */
import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import {
  leggiPassi, leggiAlimentazione, leggiIntegratoriElenco,
  leggiIntegratoriSpunte, leggiProfilo, leggiAnamnesi, salva
} from "../mobile/checkin-dettagli.js";
import { schermateDaDocumenti, leggiDettagli } from "../comune/checkin-telefono.js";
import { componiNumeri } from "../comune/numeri-telefono.js";
import { pittaSchermateTelefono } from "../desktop/checkin-telefono-pc.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const leggi = (p) => readFileSync(join(radice, p), "utf8");
const doc = (html) => new JSDOM(html).window.document;
const OGGI = () => new Date(2026, 11, 19, 10, 30);

test("279.1 audit: nessun data-salva finto resta sul telefono", () => {
  const telefono = leggi("mobile/telefono.js");
  const valori = [...telefono.matchAll(/data-salva="([^"]+)"/g)].map((m) => m[1]);
  const gestiti = new Set(["metronomo", "timer recupero", "condividi allenamento", "circonferenze", "pliche"]);
  assert.deepEqual([...new Set(valori)].filter((v) => !gestiti.has(v)), [],
    "data-salva senza salvataggio vero: " + valori.join(","));
  for (const tipo of ["passi", "sonno", "integratori-spunte", "integratori-elenco", "profilo", "anamnesi"]) {
    assert.match(telefono, new RegExp('data-dettagli="' + tipo + '"'), "manca aggancio " + tipo);
    assert.match(telefono, new RegExp('data-dettagli-stato="' + tipo + '"'), "manca stato onesto " + tipo);
  }
  assert.doesNotMatch(telefono, /2026-05-25|Creatina", dose: "5 g", orario: "mattina", periodo: "tutto l'anno", scorta/);
  /* v2.86 (Alice, 29/12): nel telefono non si inseriscono più calorie/macro/pasti */
  assert.doesNotMatch(telefono, /data-dettagli="alimentazione"/, "v2.86: via il salvataggio alimentazione dal telefono");
  assert.match(telefono, /Sola lettura · dal PC/);
  assert.match(telefono, /data-backup-esporta/);
  assert.match(telefono, /data-schermo-acceso/);
});

test("279.2 passi: lettura vera, vuoto/illeggibile onesti", () => {
  const d = doc('<input type="date" id="passiData" value="2026-12-19"><input id="passiVal" value="8.500">');
  assert.deepEqual(leggiPassi(d, OGGI), { giorno: "2026-12-19", dettagli: { passi: 8500 } });
  d.querySelector("#passiVal").value = "";
  assert.match(leggiPassi(d, OGGI).errore, /Niente da salvare/);
  d.querySelector("#passiVal").value = "abc";
  assert.match(leggiPassi(d, OGGI).errore, /non si leggono/);
});

test("279.3 alimentazione/macro/pasti/target: solo campi scritti", () => {
  const d = doc(`<input type="date" id="alimData" value="2026-12-19">
    <input id="alimKcal" value="1950"><input id="alimProteine" value="130">
    <input id="alimCarbo" value=""><input id="alimGrassi" value="55">
    <div data-pasto="Pranzo"><input data-pasto-desc value="Pasta e pollo"><input data-pasto-kcal value="780"></div>
    <div data-pasto="Cena"><input data-pasto-desc value=""><input data-pasto-kcal value=""></div>
    <input id="targetKcal" value="1950"><input id="targetProteine" value="140">
    <input id="targetCarbo" value=""><input id="targetGrassi" value="">`);
  const letto = leggiAlimentazione(d, OGGI);
  assert.equal(letto.giorno, "2026-12-19");
  assert.equal(letto.dettagli.alimentazione.mangiate, 1950);
  assert.equal(letto.dettagli.alimentazione.proteine, 130);
  assert.equal("carbo" in letto.dettagli.alimentazione, false, "vuoto non diventa 0");
  assert.deepEqual(letto.dettagli.alimentazione.pasti, [{ nome: "Pranzo", dettaglio: "Pasta e pollo", kcal: 780 }]);
  assert.deepEqual(letto.dettagli.alimentazione.target, { kcal: 1950, proteine: 140 });
  const vuoto = doc('<input id="alimKcal"><input id="alimProteine"><input id="alimCarbo"><input id="alimGrassi">');
  assert.match(leggiAlimentazione(vuoto, OGGI).errore, /Niente da salvare/);
});

test("279.4 integratori elenco e spunte, profilo, anamnesi", () => {
  const d = doc(`<div id="intConf">
      <div data-int-nome="Creatina" data-int-dose="5 g" data-int-orario="mattina" data-int-periodo="" data-int-scorta="" data-int-note=""></div>
      <div data-int-nome="Magnesio" data-int-dose="" data-int-orario="sera" data-int-periodo="" data-int-scorta="" data-int-note=""></div></div>
    <div id="intLista">
      <div data-spunta="0" data-int-nome="Creatina"><div class="cb on">✓</div></div>
      <div data-spunta="1" data-int-nome="Magnesio"><div class="cb"></div></div></div>`);
  assert.equal(leggiIntegratoriElenco(d, OGGI).dettagli.integratoriElenco.voci.length, 2);
  assert.deepEqual(leggiIntegratoriSpunte(d, OGGI).dettagli.integratoriSpunte.voci,
    [{ nome: "Creatina", preso: true }, { nome: "Magnesio", preso: false }]);

  const p = doc(`<input id="mdNome" value="Alice"><input id="mdCognome" value="">
    <input id="mdNascita" value=""><input id="mdEta" value="31">
    <input id="mdAltezza" value="170"><input id="mdPeso" value="">
    <input id="mdAnni" value="5"><input id="mdSedute" value="4">
    <textarea id="mdAtt">Palestra completa</textarea>
    <div data-sesso><button class="on">Donna</button><button>Uomo</button></div>
    <div data-obb><button class="on">Dimagrimento</button></div>
    <div data-liv><button class="on">Intermedio</button></div>`);
  const profilo = leggiProfilo(p, OGGI).dettagli.profilo;
  assert.equal(profilo.nome, "Alice");
  assert.equal(profilo.altezza_cm, 170);
  assert.equal(profilo.obiettivo, "Dimagrimento");
  assert.equal("peso_kg" in profilo, false);

  const a = doc('<textarea data-anam="giornata">Lavoro e palestra</textarea><textarea data-anam="patologie"></textarea>');
  assert.deepEqual(leggiAnamnesi(a, OGGI).dettagli.anamnesiTelefono.risposte, { giornata: "Lavoro e palestra" });
  assert.match(leggiAnamnesi(doc('<textarea data-anam="giornata"></textarea>'), OGGI).errore, /vuota/);
});

test("279.5 salvataggio vero: stesso documento giorno, merge, stato onesto", async () => {
  const scritture = [];
  const win = {
    document: doc('<input type="date" id="passiData" value="2026-12-19"><input id="passiVal" value="9000"><div data-dettagli-stato="passi"></div>'),
    firebase: {}, BD_B: {},
    BD_SYNC: {
      collega: async () => ({ db: {}, uid: "uid-lungo-1234567890" }),
      salvaDettagli: async (o) => { scritture.push(o); return { campi: ["dettagli.passi"] }; }
    }
  };
  const esito = await salva("passi", { finestra: win, documento: win.document, adesso: OGGI });
  assert.equal(esito.ok, true);
  assert.equal(scritture[0].giorno, "2026-12-19");
  assert.deepEqual(scritture[0].dettagli, { passi: 9000 });
  assert.match(win.document.querySelector('[data-dettagli-stato="passi"]').textContent, /salvato.*arriva al PC/);
});

const DOCUMENTI = [
  { id: "2026-11-01", dato: { data: "2026-11-01", "dettagli.peso": { data: "2026-11-01", kg: 65 }, "dettagli.passi": 6000 } },
  { id: "2026-12-18", dato: { data: "2026-12-18", energia: 4, sonno: 3, "dettagli.oreSonno": 7.5, "dettagli.passi": 8500, "dettagli.battitoRiposo": 58, "dettagli.peso": { data: "2026-12-18", kg: 63.5 } } },
  { id: "2026-12-19", dato: { data: "2026-12-19",
    "dettagli.alimentazione": { data: "2026-12-19", mangiate: 1950, proteine: 130, carbo: 220, grassi: 55, target: { kcal: 1950, proteine: 140, carbo: 220, grassi: 55 } },
    "dettagli.integratoriElenco": { data: "2026-12-19", voci: [{ nome: "Creatina", dose: "5 g", orario: "mattina" }] },
    "dettagli.integratoriSpunte": { data: "2026-12-19", voci: [{ nome: "Creatina", preso: true }] },
    "dettagli.profilo": { data: "2026-12-19", nome: "Alice", eta: 31, altezza_cm: 170, obiettivo: "Dimagrimento" },
    "dettagli.anamnesiTelefono": { data: "2026-12-19", risposte: { giornata: "Lavoro e palestra" } } } }
];

test("279.6 PC legge le schermate dai documenti, ultimo valore vince", () => {
  const sch = schermateDaDocumenti(DOCUMENTI);
  assert.equal(sch.passi.length, 2);
  assert.equal(sch.sonno.oreSonno, 7.5);
  assert.equal(sch.battitoRiposo.bpm, 58);
  assert.equal(sch.alimentazione.mangiate, 1950);
  assert.equal(sch.macro.kcal, 1950);
  assert.equal(sch.integratori[0].nome, "Creatina");
  assert.equal(sch.profilo.nome, "Alice");
  assert.equal(leggiDettagli(DOCUMENTI[1].dato).passi, 8500);
});

test("279.7 numeri PC→telefono: peso tutto, passi, macro, integratori tornano", () => {
  const numeri = componiNumeri({ oggi: new Date(2026, 11, 19), schermate: schermateDaDocumenti(DOCUMENTI) });
  assert.equal(numeri.peso.giorni.length, 2, "anche la pesata di novembre resta nel trend");
  assert.equal(numeri.peso.ultimo.kg, 63.5);
  assert.equal(numeri.passi.giorni.length, 2);
  assert.equal(numeri.macro.kcal, 1950);
  assert.equal(numeri.alimentazione.mangiate, 1950);
  assert.equal(numeri.alimentazione.restano, 0);
  assert.equal(numeri.integratori[0].nome, "Creatina");
  assert.equal(numeri.integratoriSpunte.voci[0].preso, true);
  assert.equal(numeri.profiloTelefono.nome, "Alice");
  assert.equal(numeri.anamnesiTelefono.risposte.giornata, "Lavoro e palestra");
  assert.equal(numeri.salute.oreSonno, 7.5);
  assert.equal(numeri.atleta.nome, "Alice");
});

test("279.8 PC mostra: tile Dashboard, box Salute, Integratori, Anamnesi", () => {
  const d = doc(`
    <article class="ck-met"><div class="ck-met-t"><span>Sonno</span></div><div class="ck-met-v">—</div><div class="ck-met-u">h<span class="ck-met-n">nessuna</span></div></article>
    <article class="ck-met"><div class="ck-met-t"><span>Passi</span></div><div class="ck-met-v">—</div><div class="ck-met-u">passi<span class="ck-met-n">nessuna misura</span></div></article>
    <article class="ck-met"><div class="ck-met-t"><span>Macro</span></div><div class="ck-met-v">—</div><div class="ck-met-u">kcal<span class="ck-met-n">fuori perimetro</span></div></article>
    <div class="sr-box"><p data-sr-telefono>check-in</p></div>
    <section id="pag-integratori"><div class="in" id="int-vivo"></div></section>
    <div data-pan="anamnesi"><div class="dc-f"><label class="dc-lbl">Com'è strutturata la giornata</label><div class="dc-val vuoto">—</div></div></div>`);
  const esito = pittaSchermateTelefono(d, DOCUMENTI);
  assert.equal(esito.pittato, true);
  const tile = [...d.querySelectorAll(".ck-met")].map((x) => x.textContent);
  assert.match(tile[0], /7,5/);
  assert.match(tile[1], /8\.500|8500/);
  assert.match(tile[2], /1950/);
  assert.match(d.querySelector("[data-telefono-schermate]").textContent, /Alimentazione.*1950 kcal/);
  assert.match(d.querySelector("[data-telefono-schermate]").textContent, /Integratori.*Creatina/);
  /* Passo 113 — la pagina Integratori ha la tabella della foto 08: il
   * prodotto e la dose si leggono in #int-vivo. */
  const tabella = d.querySelector("#int-vivo").textContent;
  assert.match(tabella, /Creatina/);
  assert.match(tabella, /5 g/);
  assert.equal(d.querySelector('[data-pan="anamnesi"] .dc-val').textContent, "Lavoro e palestra");
});

test("279.9 Garmin auto aggiorna Dashboard e non sovrascrive pesata manuale", () => {
  const health = leggi("mobile/health-connect.js");
  assert.match(health, /bd-salute-importata/);
  assert.match(health, /pesata manuale di Corpo non si sovrascrive/);
  assert.match(leggi("mobile/telefono.js"), /bd-salute-importata/);
  assert.match(health, /importaHealthConnectAutomatico/);
});

test("279.10 versione 2.23, apkUrl vuoto, cover intatta", () => {
  const v = JSON.parse(leggi("versione-android.json"));
  assert.equal(v.build, "b2.59-passo128-audit-dashboard-20261223");
  assert.equal(v.versionCode, 237);
  assert.equal(v.apkUrl,"https://github.com/AliceCheon/Coaching-App-B/releases/download/v2.37/barbell-diva-2.37-v237.apk");
  assert.match(leggi("android/app/build.gradle"), /versionCode 237/);
  assert.match(leggi("app-config-b.js"), /versionCodeAndroid: 237/);
  const html = leggi("mobile/index.html");
  assert.match(html, /html\.schermo-cover #telefono\{width:100vw!important;height:100dvh!important/);
  assert.match(html, /Proposta A scelta da Alice/);
});

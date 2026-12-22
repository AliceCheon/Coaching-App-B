/* tests/285 — v2.27: decisioni audit di Alice.
 * Dashboard dati veri · Integratori PC collegata · Misure PC nel cloud
 * telefono · Reset/Bulk/Cut salvato · tile corrette · emergenza nascosta ·
 * Backup export cloud completo. */
import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { pittaSchermateTelefono } from "../desktop/checkin-telefono-pc.js";
import { dettagliDaSessionePc, salvaSessioneMisureCloud } from "../desktop/misure-telefono-pc.js";
import { applicaResetAllaPagina, salvaResetBulkCutCloud, testoResetSalvato } from "../desktop/reset-bulk-cut-pc.js";
import { raccogliBackupCloud, serializzaCloud } from "../mobile/backup-cloud.js";
import { schermateDaDocumenti, validaResetBulkCut } from "../comune/checkin-telefono.js";
import { giudizioDivaBot, giudizioScheletro, metricheProgramma } from "../comune/suggerimenti-diva.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const leggi = (p) => readFileSync(join(radice, p), "utf8");

function fakeDb() {
  const docs = new Map();
  const rif = (path) => ({
    id: path.split("/").pop(),
    path,
    collection: (nome) => collezione(path + "/" + nome),
    get: async () => docs.has(path)
      ? { exists: true, id: path.split("/").pop(), data: () => structuredClone(docs.get(path)) }
      : { exists: false, id: path.split("/").pop(), data: () => undefined },
    set: async (dati, opz) => {
      const prima = opz && opz.merge && docs.has(path) ? docs.get(path) : {};
      docs.set(path, Object.assign({}, prima, structuredClone(dati)));
    }
  });
  const collezione = (path) => ({
    doc: (id) => rif(path + "/" + id),
    where: (campo, op, valore) => ({
      get: async () => ({
        docs: [...docs.entries()]
          .filter(([p, d]) => p.startsWith(path + "/") && p.split("/").length === path.split("/").length + 1 && d[campo] === valore)
          .map(([p, d]) => ({ id: p.split("/").pop(), data: () => structuredClone(d) }))
      })
    }),
    get: async () => ({
      docs: [...docs.entries()]
        .filter(([p]) => p.startsWith(path + "/") && p.split("/").length === path.split("/").length + 1)
        .map(([p, d]) => ({ id: p.split("/").pop(), data: () => structuredClone(d) }))
    })
  });
  return { docs, collection: collezione };
}

test("285.1 Dashboard: niente 0/4 fisso né Dormito bene fisso", () => {
  const tel = leggi("mobile/telefono.js");
  assert.doesNotMatch(tel, /Dormito bene: carica al massimo/);
  assert.doesNotMatch(tel, /<b>0<em> \/ 4<\/em><\/b>/);
  assert.match(tel, /allenamentiSettimana\(\)/);
  assert.match(tel, /settimaneFatte\.indexOf\(settimana\)/);
  assert.match(tel, /Sonno non ancora registrato/);
  assert.match(tel, /data-dashboard-allenamenti/);
});

/* Passo 113 — la pagina Integratori non ha più le tre colonne «Cosa ci va /
 * Cosa ho già / Cosa manca»: ha la tabella della foto 08 (prodotto, dose,
 * momento, giorni, aderenza con una casella per giorno), disegnata da
 * comune/vista-integratori.js con lo stesso elenco e le stesse spunte. */
test("285.2 Integratori PC: la tabella si riempie con elenco e spunte veri", () => {
  const dom = new JSDOM(`<section id="pag-integratori"><div class="in" id="int-vivo"></div></section>
    <div data-sr-telefono></div>`);
  const esito = pittaSchermateTelefono(dom.window.document, [{
    id: "2026-12-19",
    dato: { data: "2026-12-19", dettagli: {
      integratoriElenco: { data: "2026-12-19", voci: [
        { nome: "Creatina", dose: "5 g", orario: "mattina", periodo: "sempre", scorta: "2027-01-31", note: "" },
        { nome: "Vitamina D", dose: "", orario: "", periodo: "", scorta: "", note: "" }
      ] },
      integratoriSpunte: { data: "2026-12-19", voci: [
        { nome: "Creatina", preso: true }, { nome: "Vitamina D", preso: false }
      ] }
    } }
  }]);
  const pagina = dom.window.document.querySelector("#pag-integratori");
  const testo = pagina.textContent;
  assert.match(testo, /Creatina/, "manca il prodotto");
  assert.match(testo, /5 g/, "manca la dose");
  assert.match(testo, /mattina/, "manca il momento");
  assert.match(testo, /1\/1/, "l'aderenza della Creatina non è 1/1: " + testo.slice(0, 200));
  assert.match(testo, /0\/1/, "l'aderenza della Vitamina D non è 0/1");
  assert.equal(pagina.querySelectorAll(".in-caselle i.piena").length, 1, "una sola casella piena");
  assert.equal(pagina.querySelectorAll(".in-tab tbody tr").length, 2, "una riga per prodotto");
  assert.doesNotMatch(testo, /Nessun dato/);
  assert.ok(esito.quanti > 0);
});

test("285.3 Misure PC → cloud telefono: unione per sito e rilettura", async () => {
  const dettagli = dettagliDaSessionePc({
    data: "2026-12-19", peso: 63.5,
    circ: { vita: 70, braccioRil: 30, radiceDx: 58, polpacci: 36 },
    pl7: { petto: [8, 9, 8], coscia: [14] }
  });
  assert.equal(dettagli.circonferenze.braccio_rilassato, 30);
  assert.equal(dettagli.circonferenze.radice_coscia_dx, 58);
  assert.equal(dettagli.circonferenze.polpaccio, 36);
  assert.deepEqual(dettagli.pliche.pettorale, [8, 9, 8]);

  const db = fakeDb();
  db.docs.set("checkins/uid1/giorni/2026-12-19", {
    data: "2026-12-19", uid: "uid1",
    "dettagli.circonferenze": { collo: 34, vita: 71 },
    "dettagli.passi": 9000
  });
  const esito = await salvaSessioneMisureCloud({
    db, uid: "uid1",
    sessione: { data: "2026-12-19", peso: 63.5, circ: { vita: 70 }, pl7: { coscia: [14] } }
  });
  assert.equal(esito.ok, true);
  const salvato = db.docs.get("checkins/uid1/giorni/2026-12-19");
  assert.equal(salvato["dettagli.circonferenze"].collo, 34, "sito non toccato resta");
  assert.equal(salvato["dettagli.circonferenze"].vita, 70, "sito scritto vince");
  assert.equal(salvato["dettagli.passi"], 9000, "altri campi restano");
  assert.deepEqual(salvato["dettagli.pliche"].coscia, [14]);
  assert.equal(salvato["dettagli.peso"].kg, 63.5);

  const gap = await salvaSessioneMisureCloud({
    db, uid: "uid1", soloVuoti: true,
    sessione: { data: "2026-12-19", circ: { vita: 99, fianchi: 95 } }
  });
  assert.equal(gap.ok, true);
  const dopo = db.docs.get("checkins/uid1/giorni/2026-12-19");
  assert.equal(dopo["dettagli.circonferenze"].vita, 70, "archivio vecchio non sovrascrive");
  assert.equal(dopo["dettagli.circonferenze"].fianchi, 95, "buco riempito");
});

test("285.4 Reset/Bulk/Cut: valida, salva, rilegge, riapplica", async () => {
  assert.equal(validaResetBulkCut({ formula: "inventata", attivita: 9, fase: "x" }), null);
  const stato = validaResetBulkCut({
    formula: "harris", attivita: 1.375, faseCalcolatore: "bulk",
    bmr: 1400, tdee: 1925, targetKcal: 2118, data: "2026-12-19"
  });
  assert.match(testoResetSalvato(stato), /non le impone/);
  const db = fakeDb();
  const esito = await salvaResetBulkCutCloud({ db, uid: "uid1", stato });
  assert.equal(esito.ok, true);
  const sch = schermateDaDocumenti([{
    id: "2026-12-19",
    dato: db.docs.get("checkins/uid1/giorni/2026-12-19")
  }]);
  assert.equal(sch.resetBulkCut.formula, "harris");
  assert.equal(sch.resetBulkCut.faseCalcolatore, "bulk");

  const dom = new JSDOM(`<div id="tb-formule">
      <button data-f="mifflin" class="on">M</button><button data-f="harris">H</button></div>
    <div id="tb-att"><div data-a="1.55" class="on"></div><div data-a="1.375"></div></div>
    <div id="tb-fasi"><div data-fase="mant" class="on"></div><div data-fase="bulk"></div></div>
    <div data-fase-alim-pc></div>`);
  const doc = dom.window.document;
  doc.querySelectorAll("button, div[data-a], div[data-fase]").forEach((n) => {
    n.addEventListener("click", () => {
      const gruppo = n.parentElement;
      gruppo.querySelectorAll(".on").forEach((x) => x.classList.remove("on"));
      n.classList.add("on");
    });
  });
  applicaResetAllaPagina(doc, stato);
  assert.ok(doc.querySelector('[data-f="harris"]').classList.contains("on"));
  assert.ok(doc.querySelector('[data-a="1.375"]').classList.contains("on"));
  assert.ok(doc.querySelector('[data-fase="bulk"]').classList.contains("on"));
  assert.match(doc.querySelector("[data-reset-stato]").textContent, /Scelte salvate nel cloud/);
});

test("285.5 tile corrette ed emergenza nascosta ma raggiungibile", () => {
  const tel = leggi("mobile/telefono.js");
  assert.match(tel, /Alimentazione e integratori/);
  assert.match(tel, /Tema ed espressioni/);
  assert.doesNotMatch(tel, /Tema, lingua, integratori/);
  assert.match(tel, /<details data-emergenza-sync>/);
  assert.match(tel, /<details data-emergenza-codice>/);
  assert.match(tel, /<details data-emergenza-health>/);
  assert.doesNotMatch(tel, /<details[^>]*data-emergenza[^>]*open/);
  const pc = leggi("desktop/index.html");
  assert.match(pc, /<details data-emergenza-pubblica>/);
  assert.match(pc, /Se qualcosa non va · pubblicazione manuale/);
});

test("285.6 Backup cloud completo: raccoglie tutto e dichiara i buchi", async () => {
  const db = fakeDb();
  db.docs.set("bdB_atleti/uid1", { nome: "Alice" });
  db.docs.set("bdB_atleti/uid1/programmi/p1", { program: { id: "p1" } });
  db.docs.set("bdB_atleti/uid1/sedute/s1", { session: { id: "s1" } });
  db.docs.set("barbellDivaAccounts/uid1", { state: { ok: true } });
  db.docs.set("barbellDivaAccounts/uid1/sessions/a1", { session: { id: "a1" } });
  db.docs.set("checkins/uid1/giorni/2026-12-19", { data: "2026-12-19", uid: "uid1", passi: 9000 });
  db.docs.set("checkins/2026-12-18", { data: "2026-12-18", uid: "uid1" });
  db.docs.set("checkins/2026-12-17", { data: "2026-12-17", uid: "altro" });
  db.docs.set("seduteTelefono/uid1/sedute/2026-12-19-A", { data: "2026-12-19" });
  db.docs.set("prescrizioniTelefono/uid1", { scheda: "A" });
  const esito = await raccogliBackupCloud({ db, uid: "uid1" });
  assert.equal(esito.completo, true);
  assert.equal(esito.cloud.zonaB.sottoraccolte.programmi.length, 1);
  assert.equal(esito.cloud.datiA.sottoraccolte.sessions.length, 1);
  assert.equal(esito.cloud.checkin.giorni.length, 1);
  assert.equal(esito.cloud.checkin.vecchi.length, 1, "solo vecchi col suo uid");
  assert.equal(esito.cloud.seduteTelefono.sedute.length, 1);
  assert.equal(esito.cloud.prescrizione.dati.scheda, "A");
  assert.ok(esito.documenti >= 8);
  assert.deepEqual(serializzaCloud({ seconds: 10, toDate: () => new Date("2026-12-19T00:00:00Z") }),
    { __tipo: "timestamp", iso: "2026-12-19T00:00:00.000Z", secondi: 10 });

  const rotto = fakeDb();
  const vero = rotto.collection;
  rotto.collection = (nome) => nome === "bdB_atleti"
    ? { doc: () => { throw new Error("permission-denied"); } }
    : vero(nome);
  const parziale = await raccogliBackupCloud({ db: rotto, uid: "uid1" });
  assert.equal(parziale.completo, false);
  assert.ok(parziale.errori.length > 0);
});

test("285.7 build OTA v2.27 sopra APK v2.23", () => {
  const v = JSON.parse(leggi("versione-android.json"));
  assert.equal(v.build, "b2.53-passo122b-fix-etichette-anagrafica-20261222");
  assert.equal(v.versionCode, 237);
  assert.equal(v.versionCodeNativoRichiesto, 237);
  assert.equal(v.apkUrl,"https://github.com/AliceCheon/Coaching-App-B/releases/download/v2.37/barbell-diva-2.37-v237.apk");
  const m = JSON.parse(leggi("ota-manifest.json"));
  assert.equal(m.build, v.build);
  assert.equal(m.versionCodeNativoMinimo, 237);
  assert.ok(m.file.some((f) => f.path === "mobile/backup-cloud.js"));
});


test("285.8 Suggerimenti Diva Bot: voto 1-10 con fonti e dati veri", () => {
  const schede = ["A", "B"].map((codice) => ({
    codice,
    esercizi: [
      { nome: "Hip thrust", muscolo: "Glutei", prescrizione: { recupero: "2'", tempo: "2-1-2", elencoSettimane: Array.from({ length: 8 }, () => ({ serie: 4, ripetizioni: "8-10" })) } },
      { nome: "Lat machine", muscolo: "Dorsali", prescrizione: { recupero: "90\"", tempo: "2-0-2", elencoSettimane: Array.from({ length: 8 }, () => ({ serie: 3, ripetizioni: "10-12" })) } }
    ]
  }));
  const g = giudizioDivaBot({
    schede, profilo: { fase: "Crescita" },
    telefono: {
      faseAlimentazione: { k: "bulk", nome: "Crescita" },
      profilo: { obiettivo: "Aumento massa" },
      alimentazione: { data: "2026-12-19", mangiate: 2100, proteine: 145, target: { kcal: 2150, proteine: 150 } },
      pesate: [{ data: "2026-12-01", kg: 63 }, { data: "2026-12-19", kg: 63.6 }]
    },
    checkins: [{ giorno: "2026-12-19", stress: 2, sonno: 4, doms: 2, energia: 4 }],
    sedute: [{ id: "s1" }]
  });
  assert.ok(g.voto >= 1 && g.voto <= 10);
  assert.deepEqual(g.voci.map((v) => v.chiave), ["volume", "intensita", "fase", "nutrizione", "peso", "ordine", "dati"]);
  g.voci.forEach((v) => { assert.ok(v.voto >= 1 && v.voto <= 10); assert.ok(v.fonte); assert.ok(v.dati); assert.ok(v.motivi.length); });
  assert.equal(metricheProgramma(schede).serieSettimana, 14);
  const vuoto = giudizioDivaBot({ schede: [], telefono: {} });
  assert.ok(vuoto.voci.find((v) => v.chiave === "dati").voto < 5);
  assert.match(vuoto.voci.find((v) => v.chiave === "nutrizione").consigli.join(" "), /non giudica|Copia kcal/);
  const sk = giudizioScheletro({ schede: [{ lettera: "A", gruppo: "Glutei", esercizi: [{ nome: "Hip thrust", gruppo: "Glutei", serie: 4 }] }] });
  assert.ok(sk.voto >= 1 && sk.voto <= 10);
});

test("285.9 Cerca, F/R, Stress, Suggerimenti collegati in Programma", () => {
  const vista = leggi("comune/vista-programma.js");
  assert.match(vista, /data-cerca-scheda/);
  assert.doesNotMatch(vista, /input\.disabled = true;\s*input\.setAttribute\("aria-label", "cerca esercizio"\)/);
  assert.match(vista, /data-chip-fr/);
  assert.match(vista, /SCHEMI_FORZA/);
  assert.match(vista, /RANGE_REPS/);
  assert.match(vista, /campo: "progressione"/);
  assert.match(vista, /data-suggerimenti-diva/);
  assert.match(vista, /data-pannello-stress/);
  assert.doesNotMatch(vista, /Suggerimenti: non disponibili/);
  assert.doesNotMatch(vista, /arriva col passo 6/);
});

test("285.10 Prehab nascosta, toggle scheletri, blocco mockup rimosso con nota Sparki", () => {
  const pc = leggi("desktop/index.html");
  assert.doesNotMatch(pc, /<button data-t="pre">Libreria Prehab/);
  assert.doesNotMatch(pc, /id="db-pan-pre"/);
  assert.doesNotMatch(pc, /id="programma-strumenti"/);
  assert.doesNotMatch(pc, /id="pg-lib"/);
  assert.match(pc, /NOTA SPARKI: rimosso su decisione Alice il blocco nascosto gigante/);
  assert.match(pc, /id="pr-mspiega"/, "Spiegazioni viva preservata");
  const sk = leggi("comune/vista-scheletri-pagina.js");
  assert.match(sk, /data-suggerimenti-scheletri/);
  assert.match(sk, /bd-suggerimenti-scheletri/);
  assert.match(sk, /giudizioScheletro/);
  assert.match(sk, /mostra\(b, suggerimentiOn\)/);
});

/* tests/330 — audit Salute e recupero, scelte Alice 28/12/2026:
 * 1B via «Esci adesso» · 2A card Questionario Dashboard cliccabile ·
 * 3B via «DA SALUTE · Apri» (già sparito) · 4B una tabella sola in Salute ·
 * 5A via Check-in settimanali · 6A via Diario delle sedute ·
 * 7B Mobilità sesto voto del check-in telefono (1-5, vuoto = null).
 * Dati finti dichiarati, nessuna rete.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM, VirtualConsole } from "jsdom";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import vm from "node:vm";
import { CAMPI, leggiCheckin, pittaSalute, storicoCheckin } from "../comune/checkin-telefono.js";
import { contiSaluteRecupero, pittaSaluteRecupero, righeRegistroRecupero } from "../comune/vista-salute-recupero.js";
import { pittaFineBlocco, pittaSchermateTelefono } from "../desktop/checkin-telefono-pc.js";
import { recuperoDaCheckin, storicoDaCheckin } from "../comune/numeri-telefono.js";
import { creaCheckin, dimentica, salvaCheckin, valoriDaSchermo } from "../mobile/sync.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const pagina = readFileSync(join(radice, "desktop", "index.html"), "utf8");
const pcSrc = readFileSync(join(radice, "desktop", "checkin-telefono-pc.js"), "utf8");
const iS = pagina.indexOf('id="pag-salute-recupero"');
const salute = pagina.slice(iS, pagina.indexOf('id="pag-misure"'));
const dashboard = pagina.slice(pagina.indexOf('id="pag-dashboard"'), pagina.indexOf('id="pag-dati-cliente"'));

const CK = (giorno, v, extra) => ({
  id: giorno,
  dato: Object.assign({ data: giorno, aggiornato: giorno + "T08:00:00.000Z" }, v, extra || {})
});

test("330.1 scelte 1B/2A/3B/5A/6A in pagina e nel lettore", () => {
  assert.ok(!pcSrc.includes('"Esci adesso"'), "1B: tasto Esci adesso tornato");
  assert.match(pcSrc, /Esci dal menu in alto a destra/);
  assert.match(dashboard, /data-ck-rimando[^>]*data-vai="salute-recupero"/, "2A: card Questionario non cliccabile");
  assert.ok(!dashboard.includes("DA SALUTE"), "3B: DA SALUTE tornato in Dashboard");
  for (const via of ["Diario delle sedute", "Check-in settimanali", "sr-diario", "sr-ckstorico",
    "data-sr-note", "note di diario", "dal diario e dal questionario", "Ultimo questionario",
    "Dormi poco e l'energia è a metà", "Sei sedute a RPE quasi 9", "il codice si incolla"]) {
    assert.ok(!salute.includes(via), "in Salute è tornato: " + via);
  }
  assert.ok(!pagina.includes("Dormi poco e l'energia è a metà"));
  assert.ok(!pagina.includes("Sei sedute a RPE quasi 9"));
  assert.match(salute, /Dal telefono e dal questionario/);
  assert.match(salute, /scala 1-5 · per DOMS e stress più basso è meglio/);
  assert.match(salute, /in attesa del login/);
});

test("330.2 titolo check-in con data vera, riga solo conto segnali", () => {
  const dom = new JSDOM(`<b data-sr-ck-tit>Check-in di oggi</b><span data-sr-ck></span>
    <p data-sr-telefono></p>
    ${["energy", "sleep", "doms", "stress", "hunger", "mobilita"]
      .map((k) => `<div data-sr-m="${k}"><b>—</b><div class="sr-bar"><i></i></div></div>`).join("")}`);
  const doc = dom.window.document;
  const vecchio = leggiCheckin({ data: "2026-12-26", energia: 4, sonno: 5, doms: 2, stress: 2, fame: 3, mobilita: 4,
    aggiornato: "2026-12-26T08:00:00" });
  pittaSalute(doc, vecchio, new Date(2026, 11, 28, 12, 0));
  assert.equal(doc.querySelector("[data-sr-ck-tit]").textContent, "Check-in del 26 dic");
  assert.equal(doc.querySelector("[data-sr-telefono]").textContent, "6 segnali su 6.");
  assert.equal(doc.querySelector('[data-sr-m="mobilita"] b').textContent, "4");
  const oggi = leggiCheckin({ data: "2026-12-28", energia: 3, aggiornato: "2026-12-28T08:00:00" });
  pittaSalute(doc, oggi, new Date(2026, 11, 28, 12, 0));
  assert.equal(doc.querySelector("[data-sr-ck-tit]").textContent, "Check-in di oggi");
  assert.equal(doc.querySelector("[data-sr-telefono]").textContent, "1 segnali su 6.");
  assert.equal(doc.querySelector('[data-sr-m="mobilita"] b').textContent, "—", "vuoto resta trattino, mai zero");
});

test("330.3 registro completo: sole ore sonno, nota telefono, mobilità, periodi card", () => {
  const docs = [
    CK("2026-12-27", {}, { "dettagli.oreSonno": 8.83 }),
    CK("2026-12-26", { energia: 4, sonno: 5, doms: 2, stress: 2, fame: 3, mobilita: 4 }, { "dettagli.oreSonno": 7 }),
    CK("2026-12-20", { energia: 3, sonno: 3, doms: 4, stress: 4, fame: 2 }, { "dettagli.oreSonno": 6 })
  ];
  const righe = righeRegistroRecupero(docs, { sedute: [{ d: "26/12/2026", notaSeduta: "gambe ok" }] });
  assert.equal(righe.length, 3, "il giorno con sole ore sonno entra");
  assert.equal(righe[0].sonno, 8.83);
  assert.equal(righe[0].energia, null);
  assert.equal(righe[1].mobilita, 4);
  assert.equal(righe[1].nota, "gambe ok", "notaSeduta del telefono nel registro");
  assert.equal(righe[2].mobilita, null, "check-in vecchio senza mobilità: null, mai 0");

  const c = contiSaluteRecupero(docs, { sedute: null, oggi: new Date(2026, 11, 28) });
  assert.equal(c.sonnoMedia.giorni, 3);
  assert.equal(c.sonnoMedia.periodo, "20 dic – 27 dic");
  assert.equal(c.stressMedia.periodo, "20 dic – 26 dic");
  assert.equal(c.mobilita.valore, 4);
  assert.equal(c.mobilita.giorni, 1);
  assert.equal(c.mobilita.periodo, "26 dic");

  const dom = new JSDOM("<!doctype html><body>" + salute + "</body>");
  const d = dom.window.document;
  pittaSaluteRecupero(d, docs, { sedute: [{ d: "26/12/2026", notaSeduta: "gambe ok" }], oggi: new Date(2026, 11, 28) });
  const card = (k) => d.querySelector('[data-sr-card="' + k + '"]');
  assert.equal(card("mobilita").querySelector("[data-sr-card-v]").textContent, "4,0");
  assert.match(card("mobilita").querySelector("[data-sr-card-m]").textContent, /ultimi 1 check-in · 26 dic/);
  assert.match(card("sonno").querySelector("[data-sr-card-m]").textContent, /ultimi 3 giorni con dato · 20 dic – 27 dic/);
  assert.match(card("stress").querySelector("[data-sr-card-m]").textContent, /ultimi 2 check-in · 20 dic – 26 dic/);
  const tr = d.querySelectorAll("[data-sr-reg-righe] tr");
  assert.equal(tr.length, 3);
  assert.equal(tr[0].children.length, 9);
  assert.match(tr[1].textContent, /gambe ok/);
});

test("330.4 mobilità: compatibilità vecchi check-in e numeri verso il telefono", () => {
  assert.deepEqual([...CAMPI], ["energia", "sonno", "doms", "stress", "fame", "mobilita"]);
  const vecchio = leggiCheckin({ data: "2026-12-20", energia: 4, sonno: 4, doms: 2, stress: 2, fame: 4 });
  assert.equal(vecchio.esiste, true);
  assert.equal(vecchio.valori.mobilita, null);
  assert.equal(vecchio.registrate, 5);
  const fuori = leggiCheckin({ data: "2026-12-20", mobilita: 0 });
  assert.equal(fuori.esiste, false, "0 fuori scala non è un voto");
  const storia = storicoCheckin([CK("2026-12-26", { energia: 4, mobilita: 5 })]);
  assert.equal(storia[0].mobilita, 5);
  const rec = recuperoDaCheckin({ giorno: "2026-12-28", quando: new Date(), valori: { energia: 4, mobilita: 3 } }, new Date());
  assert.equal(rec.recupero.mobilita, 3);
  assert.equal(rec.checkin.valori.mobilita, 3);
  assert.equal(storicoDaCheckin([{ giorno: "2026-12-28", energia: 4, mobilita: 2 }])[0].mobilita, 2);
  assert.equal(storicoDaCheckin([{ giorno: "2026-12-20", energia: 4 }])[0].mobilita, null);
});

test("330.5 box schermate collegate: solo passi e battito a riposo", () => {
  const dom = new JSDOM(`<!doctype html><body><div class="sr-box"><p data-sr-telefono></p></div>
    <div data-sr-salute><div data-sr-reg-righe></div></div></body>`);
  const doc = dom.window.document;
  pittaSchermateTelefono(doc, [CK("2026-12-27", { energia: 4 }, {
    "dettagli.passi": 8240, "dettagli.battitoRiposo": 58, "dettagli.oreSonno": 8,
    "dettagli.peso": { data: "2026-12-27", kg: 60 },
    "dettagli.alimentazione": { data: "2026-12-27", mangiate: 1900 },
    "dettagli.integratoriElenco": { data: "2026-12-27", voci: [{ nome: "Vitamina D" }] },
    "dettagli.profilo": { data: "2026-12-27", nome: "Alice" }
  })]);
  const box = doc.querySelector("[data-telefono-schermate]");
  assert.ok(box, "box presente con passi/battito veri");
  assert.match(box.textContent, /Passi/);
  assert.match(box.textContent, /Battito a riposo/);
  for (const via of ["Sonno", "Peso", "Alimentazione", "Integratori", "I miei dati", "Anamnesi", "Fase", "Composizione"]) {
    assert.ok(!box.textContent.includes(via), "nel box è tornato il doppione " + via);
  }
  assert.ok(doc.defaultView.BD_TELEFONO, "BD_TELEFONO resta per le altre pagine");
  assert.equal(doc.defaultView.BD_TELEFONO.battitoRiposo.bpm, 58);
});

test("330.6 questionario: voti /10, niente doppio titolo né didascalia", () => {
  const dom = new JSDOM(`<!doctype html><body><div data-ck-questionari>
    <article data-ck-fine><header><p data-ck-fine-sotto></p><span data-ck-fine-data>—</span></header>
    <div data-ck-fine-parole></div><div data-ck-fine-storico></div></article></div></body>`);
  const doc = dom.window.document;
  const q = (data, stress, sonno) => CK(data, {}, { "dettagli.questionario": {
    data, aperte: { q1: "quadricipiti" }, voti: { q11: stress, q13: sonno }, nota: "" } });
  pittaFineBlocco(doc, [q("2026-12-22", 7, 6), q("2026-12-15", 5, 8)]);
  const parole = doc.querySelector("[data-ck-fine-parole]").textContent;
  assert.match(parole, /Livello stress oggi\s*7\/10/);
  assert.match(parole, /Qualità sonno\s*6\/10/);
  assert.match(doc.querySelector("[data-ck-fine-storico]").textContent, /stress: 5\/10 · sonno: 8\/10/);
  assert.ok(!salute.includes("data-ck-fine-piede"), "didascalia questionario tornata");
});

test("330.7 telefono: sei righe, mobilità salva nel cloud, vuoto rifiutato", async () => {
  const html = readFileSync(join(radice, "mobile", "index.html"), "utf8");
  const codice = readFileSync(join(radice, "mobile", "telefono.js"), "utf8");
  const dom = new JSDOM(html, { runScripts: "outside-only", url: "http://localhost/mobile/index.html",
    virtualConsole: new VirtualConsole(), pretendToBeVisual: true });
  dom.window.eval(codice);
  const api = dom.window.BD_TELEFONO;
  api.DATI.checkinData = null;
  api.DATI.checkin.forEach((s) => { s.valore = null; });
  api.vai("casa", false);
  const doc = dom.window.document;
  const righe = [...doc.querySelectorAll(".ck-oggi [data-sig]")].map((x) => x.getAttribute("data-sig"));
  assert.deepEqual(righe, ["energia", "sonno", "doms", "stress", "fame", "mobilita"]);
  assert.match(doc.querySelector('[data-sig="mobilita"]').closest(".srow").textContent, /Mobilità/);
  assert.equal(doc.querySelector("[data-checkin-corpo]").hidden, true, "chiuso all'apertura, cover e aperto");

  dimentica();
  const scritture = [];
  const db = { collection: (nome) => ({ doc: (id) => ({
    collection: (sotto) => ({ doc: (giorno) => ({ set: (dati) => {
      scritture.push({ percorso: nome + "/" + id + "/" + sotto + "/" + giorno, dati });
      return Promise.resolve();
    } }) }), set: () => Promise.resolve() }) }) };
  const auth = { currentUser: { uid: "uid-prova-330" }, setPersistence: () => Promise.resolve() };
  const sdk = { apps: [], initializeApp: () => ({ name: "B", auth: () => auth, firestore: () => db }),
    firestore: { FieldValue: { serverTimestamp: () => "ORA-SERVER" } } };
  const ck = creaCheckin({ documento: doc, sdk, config: { firebase: {} } });
  ck.aggiorna();
  assert.equal(doc.querySelector("[data-checkin-salva]").disabled, true, "vuoto: Salva spento");
  assert.equal((await ck.invia()).ok, false, "vuoto rifiutato, non segnato fatto");
  assert.equal(scritture.length, 0);
  assert.match(doc.querySelector("[data-checkin-titolo]").textContent, /Fai il check-in/);

  doc.querySelector("[data-checkin-apri]").click();
  doc.querySelector('[data-sig="mobilita"] button:nth-child(4)').click();
  doc.querySelector('[data-sig="energia"] button:nth-child(4)').click();
  ck.aggiorna();
  assert.match(doc.querySelector("[data-checkin-stato]").textContent, /2 segnali su 6 pronti/);
  assert.equal(valoriDaSchermo(doc).mobilita, 4);
  assert.equal((await ck.invia()).ok, true);
  assert.equal(scritture.length, 1);
  assert.equal(scritture[0].dati.mobilita, 4, "mobilità nel documento cloud");
  assert.equal(scritture[0].dati.sonno, null, "vuoto resta null, mai 0");
  assert.match(doc.querySelector("[data-checkin-titolo]").textContent, /Check-in di oggi fatto/);

  /* Parziale senza mobilità: si salva come gli altri segnali, mobilità null. */
  const riga = await salvaCheckin({ db, uid: "uid-prova-330", giorno: "2026-12-28",
    valori: { energia: 3 }, parziale: true });
  assert.equal(riga.mobilita, null);
  await assert.rejects(() => salvaCheckin({ db, uid: "x", giorno: "2026-12-28", valori: {}, parziale: true }),
    /nessuna spunta/);
});

test("330.8 render pagine PC: ogni sezione ha contenuto, script compilano, pittore Dashboard ok", () => {
  const dom = new JSDOM(pagina, { url: "http://localhost/desktop/index.html", virtualConsole: new VirtualConsole() });
  const doc = dom.window.document;
  const sezioni = [...doc.querySelectorAll("section.voce-pag")];
  assert.ok(sezioni.length >= 15, "pagine PC trovate: " + sezioni.length);
  for (const s of sezioni) {
    /* Alcune pagine le disegna un modulo JS (es. Monitor peso): statiche
     * possono essere un contenitore vuoto, ma devono esistere. */
    assert.ok(s.textContent.trim().length > 20 || s.querySelector("[id]"),
      "pagina senza contenuto né contenitore: " + s.id);
  }
  assert.ok(doc.querySelector("#pag-salute-recupero [data-sr-reg-righe]"));
  assert.ok(!doc.querySelector("#sr-diario") && !doc.querySelector("#sr-ckstorico"));
  /* Ogni script inline compila (niente parentesi rotte dalle rimozioni). */
  const scripts = [...doc.querySelectorAll("script:not([src])")]
    .filter((x) => !x.getAttribute("type") || /javascript/.test(x.getAttribute("type")))
    .map((x) => x.textContent);
  assert.ok(scripts.length > 5);
  scripts.forEach((src, i) => new vm.Script(src, { filename: "inline-" + i }));
  /* Il pittore passo 18 gira senza riscrivere Salute a vuoto. */
  const dom2 = new JSDOM(pagina, { runScripts: "outside-only", url: "http://localhost/desktop/index.html",
    virtualConsole: new VirtualConsole(), pretendToBeVisual: true });
  dom2.window.eval(readFileSync(join(radice, "comune", "checkin-b.js"), "utf8"));
  const pittore = [...dom2.window.document.querySelectorAll("script:not([src])")]
    .map((x) => x.textContent).find((x) => x.includes("BDCK_PITTA"));
  assert.ok(pittore, "pittore check-in presente");
  dom2.window.eval(pittore);
  assert.equal(typeof dom2.window.BDCK_PITTA, "function");
  assert.equal(dom2.window.document.querySelector("[data-sr-ck-tit]").textContent, "Check-in di oggi",
    "il pittore a vuoto non tocca il titolo Salute");
});

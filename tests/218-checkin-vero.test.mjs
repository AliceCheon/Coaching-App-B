/* tests/218-checkin-vero.test.mjs — passo 80.
 *
 * I quattro comandi del check-in smettono di essere muti:
 *   1. «Salva le spunte di oggi» scrive `checkins/{oggi}` con i valori scelti;
 *   2. le spunte parziali si salvano, i segnali non toccati restano null;
 *   3. il sonno scrive `dettagli.sonno` / `dettagli.oreSonno` con merge, senza
 *      cancellare i campi esistenti;
 *   4. questionario e limitazioni finiscono in `dettagli` così come sono;
 *   5. nessuno di quei comandi chiama più `salvaFinto` (scansione);
 *   6. un errore di scrittura porta la ragione vera e non inventa un successo;
 *   7. il lettore del PC espone `dettagli` e la card «Questionari atleta»
 *      mostra le limitazioni vere, o «nessun check-in di oggi».
 *
 * Tutto con un Firestore finto e jsdom: nessuna rete, nessun accesso, nessun
 * dato vero.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { creaCheckin, dimentica, salvaDettagli } from "../mobile/sync.js";
import { leggiSonno, leggiQuestionario, leggiLimitazioni, salva } from "../mobile/checkin-dettagli.js";
import { leggiDalTelefono, pittaQuestionari } from "../desktop/checkin-telefono-pc.js";
import { leggiDettagli } from "../comune/checkin-telefono.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const OGGI = new Date(2026, 11, 2, 9, 5);

function firebaseFinto(opz) {
  const o = opz || {};
  const scritture = [];
  const db = {
    collection: (nome) => ({
      doc: (id) => ({
        set: (dati, opzioni) => {
          if (o.errore) return Promise.reject(new Error(o.errore));
          scritture.push({ collezione: nome, id, dati, opzioni });
          return Promise.resolve();
        }
      })
    })
  };
  const auth = {
    currentUser: null,
    setPersistence: () => Promise.resolve(),
    signInAnonymously: () => Promise.resolve({ user: { uid: o.uid || "ab12cd34ef5678901234" } })
  };
  const app = { name: "B", auth: () => auth, firestore: () => db };
  const sdk = {
    apps: [],
    initializeApp: () => app,
    firestore: { FieldValue: { serverTimestamp: () => "ORA-SERVER" } }
  };
  return { sdk, db, scritture };
}

function cardCheckin() {
  const cursori = ["energia", "sonno", "doms", "stress", "fame"]
    .map((k) => '<div class="srow"><div class="sig" data-sig="' + k + '" data-scelta>' +
      [1, 2, 3, 4, 5].map((n) => '<button type="button">' + n + "</button>").join("") + "</div></div>")
    .join("");
  return new JSDOM('<div class="prog"><i data-checkin-barra></i></div>' + cursori +
    '<button class="btn" data-checkin-salva disabled>💾 Salva le spunte di oggi</button>' +
    '<div class="sub" data-checkin-stato role="status"></div>').window.document;
}

function scegli(doc, k, n) {
  doc.querySelector('[data-sig="' + k + '"] button:nth-child(' + n + ")").classList.toggle("on", true);
}

test("218.1 le spunte scelte finiscono in checkins/{oggi}, con uid e merge", async () => {
  dimentica();
  const f = firebaseFinto();
  const doc = cardCheckin();
  const c = creaCheckin({ documento: doc, sdk: f.sdk, config: { firebase: {} }, adesso: () => OGGI });
  scegli(doc, "energia", 4);
  c.aggiorna();
  assert.equal(doc.querySelector("[data-checkin-salva]").disabled, false, "basta un segnale per salvare");
  const esito = await c.invia();
  assert.equal(esito.ok, true);
  assert.equal(f.scritture.length, 1);
  const s = f.scritture[0];
  assert.equal(s.collezione, "checkins");
  assert.equal(s.id, "2026-12-02", "l'id è la data di oggi");
  assert.deepEqual(s.opzioni, { merge: true });
  assert.equal(s.dati.energia, 4);
  assert.equal(s.dati.uid, "ab12cd34ef5678901234");
  assert.equal(doc.querySelector("[data-checkin-salva]").textContent, "✓ Salvato · 09:05");
});

test("218.2 le spunte mancanti restano null, mai 0", async () => {
  dimentica();
  const f = firebaseFinto();
  const doc = cardCheckin();
  const c = creaCheckin({ documento: doc, sdk: f.sdk, config: { firebase: {} }, adesso: () => OGGI });
  scegli(doc, "energia", 3);
  scegli(doc, "stress", 1);
  c.aggiorna();
  await c.invia();
  const d = f.scritture[0].dati;
  assert.equal(d.energia, 3);
  assert.equal(d.stress, 1);
  assert.equal(d.sonno, null);
  assert.equal(d.doms, null);
  assert.equal(d.fame, null, "un segnale non toccato non diventa 0");
});

test("218.3 il sonno scrive dettagli.oreSonno e dettagli.sonno, senza toccare il resto", async () => {
  const doc = new JSDOM('<input type="date" id="sonnoData" value="2026-12-02">' +
    '<input type="text" id="sonnoOre" value="7,5">' +
    '<div id="sonnoVolti"><div data-sonno="1"></div><div data-sonno="2"></div>' +
    '<div data-sonno="3"></div><div data-sonno="4" class="on"></div><div data-sonno="5"></div></div>' +
    '<button data-dettagli="sonno"></button><div data-dettagli-stato="sonno"></div>').window.document;
  const letto = leggiSonno(doc);
  assert.equal(letto.errore, undefined);
  assert.deepEqual(letto.dettagli, { sonno: 4, oreSonno: 7.5 });

  const f = firebaseFinto();
  const esito = await salvaDettagli({ sdk: f.sdk, db: f.db, uid: "ab12cd34ef56", giorno: letto.giorno, dettagli: letto.dettagli });
  const s = f.scritture[0];
  assert.equal(s.id, "2026-12-02");
  assert.deepEqual(s.opzioni, { merge: true });
  assert.equal(s.dati["dettagli.sonno"], 4);
  assert.equal(s.dati["dettagli.oreSonno"], 7.5);
  assert.equal(s.dati.data, "2026-12-02");
  assert.equal(s.dati.uid, "ab12cd34ef56");
  assert.equal("energia" in s.dati, false, "le spunte esistenti non si toccano");
  assert.deepEqual(esito.campi, ["dettagli.sonno", "dettagli.oreSonno"]);
});

test("218.4 questionario e limitazioni finiscono in dettagli, così come sono", async () => {
  const q = new JSDOM('<input id="qsData" type="date" value="2026-12-02">' +
    '<textarea id="qsAperta1">Gambe affaticate</textarea>' +
    '<div data-q="q9"><button>5</button><button class="on">7</button></div>' +
    '<div data-q="q10"><button class="on">3</button><button>6</button></div>' +
    '<textarea id="qsNota">settimana piena</textarea>').window.document;
  const ql = leggiQuestionario(q);
  assert.equal(ql.errore, undefined);
  assert.deepEqual(ql.dettagli.questionario.voti, { q9: 7, q10: 3 });
  assert.deepEqual(ql.dettagli.questionario.aperte, { q1: "Gambe affaticate" });
  assert.equal(ql.dettagli.questionario.nota, "settimana piena");

  const l = new JSDOM('<div id="limLista"><div class="srow"><div class="t">ginocchio destro — niente deep squat</div></div>' +
    '<div class="srow"><div class="t">spalla sinistra</div></div></div>' +
    '<div data-distretto="Lombare" class="on"></div>').window.document;
  const ll = leggiLimitazioni(l);
  assert.deepEqual(ll.dettagli.limitazioni, {
    distretti: ["Lombare"],
    voci: ["ginocchio destro — niente deep squat", "spalla sinistra"],
    nota: ""
  });

  const f = firebaseFinto();
  await salvaDettagli({ sdk: f.sdk, db: f.db, uid: "u1", giorno: ql.giorno, dettagli: ql.dettagli });
  await salvaDettagli({ sdk: f.sdk, db: f.db, uid: "u1", giorno: ll.giorno, dettagli: ll.dettagli });
  assert.equal(f.scritture[0].dati["dettagli.questionario"].voti.q9, 7);
  assert.equal(f.scritture[1].dati["dettagli.limitazioni"].voci.length, 2);
  assert.equal(f.scritture[1].dati["dettagli.limitazioni"].distretti[0], "Lombare");
});

test("218.5 i quattro comandi non passano più da salvaFinto", () => {
  const telefono = readFileSync(join(radice, "mobile", "telefono.js"), "utf8");
  ["sonno", "questionario", "limitazioni"].forEach((tipo) => {
    assert.equal(telefono.includes('data-salva="' + tipo + '"'), false, "«" + tipo + "» non è più un tasto muto");
    assert.match(telefono, new RegExp('data-dettagli="' + tipo + '"'));
  });
  assert.match(telefono, /data-checkin-salva/);
  assert.match(telefono, /window\.BD_CHECKIN_DETTAGLI/);
  const modulo = readFileSync(join(radice, "mobile", "checkin-dettagli.js"), "utf8");
  assert.equal(/\.set\s*\(/.test(modulo), false, "la scrittura vive solo in mobile/sync.js");
  assert.match(readFileSync(join(radice, "mobile", "sync.js"), "utf8"), /salvaDettagli/);
});

test("218.6 un errore di scrittura porta la ragione vera e non inventa niente", async () => {
  const doc = new JSDOM('<input type="date" id="sonnoData" value="2026-12-02">' +
    '<input type="text" id="sonnoOre" value="8">' +
    '<div data-dettagli-stato="sonno"></div>').window.document;
  const f = firebaseFinto({ errore: "permission-denied: manca l'autorizzazione" });
  const finestra = {
    BD_SYNC: { collega: () => Promise.resolve({ db: f.db, uid: "u1" }), salvaDettagli },
    firebase: {},
    BD_B: { firebase: {} }
  };
  const esito = await salva("sonno", { documento: doc, finestra, adesso: () => OGGI });
  assert.equal(esito.ok, false);
  assert.match(esito.motivo, /permission-denied/);
  assert.match(doc.querySelector('[data-dettagli-stato="sonno"]').textContent, /Non salvato: permission-denied/);
  assert.equal(f.scritture.length, 0, "niente scritto, niente inventato");
});

test("218.7 il lettore del PC espone dettagli e la card mostra le limitazioni vere", async () => {
  const docs = [{
    id: "2026-12-02",
    dato: {
      data: "2026-12-02", energia: 4, sonno: 3, doms: 2, stress: 2, fame: 4,
      uid: "ab12cd34ef5678901234", aggiornato: new Date("2026-12-02T08:00:00Z"),
      dettagli: { limitazioni: { distretti: [], voci: ["ginocchio destro — niente deep squat"], nota: "" },
        sonno: 4, oreSonno: 7.5 }
    }
  }];
  const db = {
    collection: () => ({
      orderBy: () => ({
        limit: () => ({
          get: () => Promise.resolve({ docs: docs.map((d) => ({ id: d.id, data: () => d.dato })) })
        })
      })
    })
  };
  const app = { name: "B", auth: () => null, firestore: () => db };
  const sdk = { apps: [app] };
  const esito = await leggiDalTelefono({
    sdk, utente: { uid: "pc-utente", isAnonymous: false }, codice: "ab12cd34", sessioneDecisa: true, adesso: () => OGGI
  });
  assert.equal(esito.stato, "letto");
  assert.equal(esito.dettagli.esiste, true);
  assert.deepEqual(esito.dettagli.limitazioni.voci, ["ginocchio destro — niente deep squat"]);
  assert.deepEqual(esito.checkin.dettagli, esito.dettagli, "il check-in letto porta i dettagli");
  assert.equal(leggiDettagli({ dettagli: null }).esiste, false, "senza dettagli non si inventa niente");

  const pagina = new JSDOM('<p data-ck-bio-sotto></p>' +
    '<div data-ck-bio-vuoto><b>Check-in di oggi non arrivato</b><p data-ck-bio-perche></p></div>' +
    '<div data-ck-bio-barre hidden></div>').window.document;
  const p = pittaQuestionari(pagina, esito.elenco, OGGI);
  assert.equal(p.pittato, true);
  const barre = pagina.querySelector("[data-ck-bio-barre]");
  assert.equal(barre.hidden, false);
  assert.match(barre.textContent, /ginocchio destro/);
  assert.match(barre.textContent, /7,5/, "le ore del sonno si leggono");
  assert.match(pagina.querySelector("[data-ck-bio-sotto]").textContent, /dettagli letti dal telefono/);

  const vuota = new JSDOM('<p data-ck-bio-sotto></p>' +
    '<div data-ck-bio-vuoto><b>Check-in di oggi non arrivato</b><p data-ck-bio-perche></p></div>' +
    '<div data-ck-bio-barre hidden></div>').window.document;
  const v = pittaQuestionari(vuota, [], OGGI);
  assert.equal(v.pittato, false);
  assert.equal(vuota.querySelector("[data-ck-bio-perche]").textContent, "nessun check-in di oggi");
  assert.equal(vuota.querySelector("[data-ck-bio-vuoto]").hidden, false);
});

test("218.09 la pagina Questionari viene agganciata al check-in del telefono", async () => {
  const src = readFileSync(join(radice, "desktop", "checkin-telefono-pc.js"), "utf8");
  assert.match(src, /export async function agganciaQuestionari/);
  assert.match(src, /data-sr-telefono/);
  assert.match(src, /agganciaQuestionari\(\{\}\)/, "la pagina si aggancia da sola");
  const senzaCommenti = src.split("\n").filter((r) => r.trim().indexOf("//") !== 0 && r.trim().indexOf("*") !== 0 && r.trim().indexOf("/*") !== 0).join("\n");
  assert.ok(!/non ancora collegato/.test(senzaCommenti), "nel codice (non nei commenti) non resta la frase statica");
});

test("218.10 la card Fine blocco non mostra più risposte inventate", () => {
  const html = readFileSync(join(radice, "desktop", "index.html"), "utf8");
  const i = html.indexOf("data-ck-fine");
  assert.ok(i > 0, "la card ha gli agganci");
  const card = html.slice(html.lastIndexOf("<article", i), html.indexOf("</article>", i));
  assert.ok(!/21\/10\/2026|07\/09\/2026/.test(card), "niente date finte");
  assert.ok(!/Come ti senti|Digestione/.test(card), "niente risposte finte");
  assert.match(card, /data-ck-fine-parole/);
  assert.match(card, /data-ck-fine-storico/);
});

test("218.11 pittaFineBlocco scrive il questionario vero e lo storico", async () => {
  const { JSDOM } = await import("jsdom");
  const { pittaFineBlocco } = await import(join(radice, "desktop", "checkin-telefono-pc.js"));
  const dom = new JSDOM(`<div data-ck-fine><span data-ck-fine-data>x</span><p data-ck-fine-sotto></p>
    <div data-ck-fine-parole></div><div data-ck-fine-storico></div></div>`);
  const doc = dom.window.document;
  const elenco = [
    { dato: { data: "2026-12-02", aggiornato: "2026-12-02T22:00:00Z", dettagli: { questionario: { data: "2026-12-02", aperte: { q1: "quadricipiti" }, voti: { q11: 7 }, nota: "ok" } } } },
    { dato: { data: "2026-11-25", aggiornato: "2026-11-25T22:00:00Z", dettagli: { questionario: { data: "2026-11-25", voti: { q11: 9 } } } } },
    { dato: { data: "2026-11-20", aggiornato: "2026-11-20T22:00:00Z", dettagli: { sonno: 4 } } }
  ];
  const esito = pittaFineBlocco(doc, elenco);
  assert.equal(esito.quanti, 2, "conta solo i check-in che hanno un questionario");
  assert.equal(doc.querySelector("[data-ck-fine-data]").textContent, "02/12/2026");
  const parole = doc.querySelector("[data-ck-fine-parole]").textContent;
  assert.match(parole, /Muscoli più affaticati/);
  assert.match(parole, /quadricipiti/);
  assert.match(parole, /Livello stress oggi/);
  assert.match(doc.querySelector("[data-ck-fine-storico]").textContent, /25\/11\/2026/);
  const vuota = new JSDOM(`<div data-ck-fine><span data-ck-fine-data>21/10/2026</span>
    <div data-ck-fine-parole></div><div data-ck-fine-storico></div></div>`);
  pittaFineBlocco(vuota.window.document, []);
  assert.equal(vuota.window.document.querySelector("[data-ck-fine-data]").textContent, "—", "senza dati la data finta sparisce");
});

test("218.12 la tabella Check-in settimanali si costruisce dal telefono", async () => {
  const { JSDOM } = await import("jsdom");
  const { pittaStoricoCheckin } = await import(join(radice, "desktop", "checkin-telefono-pc.js"));
  const html = readFileSync(join(radice, "desktop", "index.html"), "utf8");
  assert.ok(html.includes('id="sr-ckstorico"'), "la tabella ha la cassa");
  assert.ok(!/07\/09\/2026<\/span><span>bassa/.test(html), "la riga finta del 07/09 non c'è più");
  const dom = new JSDOM('<div id="sr-ckstorico"></div>');
  const esito = pittaStoricoCheckin(dom.window.document, [
    { dato: { data: "2026-12-02", fame: 4, stress: 2, dettagli: { questionario: { nota: "gambe pesanti" } } } }
  ]);
  assert.equal(esito.righe, 1);
  const testo = dom.window.document.querySelector("#sr-ckstorico").textContent;
  assert.match(testo, /02\/12\/2026/);
  assert.match(testo, /4\/5/);
  assert.match(testo, /gambe pesanti/);
});

test("218.13 i cinque segnali usano le chiavi della pagina (energy/sleep/hunger)", async () => {
  const { JSDOM } = await import("jsdom");
  const { pittaSalute } = await import(join(radice, "comune", "checkin-telefono.js"));
  const html = readFileSync(join(radice, "desktop", "index.html"), "utf8");
  for (const k of ["energy", "sleep", "doms", "stress", "hunger"]) {
    assert.ok(html.includes('data-sr-m="' + k + '"'), "la pagina ha " + k);
  }
  const dom = new JSDOM(`
    <p data-sr-telefono></p><p data-sr-ck-frase></p>
    <div data-sr-m="energy"><b>—</b><div class="sr-bar"><i></i></div></div>
    <div data-sr-m="sleep"><b>—</b><div class="sr-bar"><i></i></div></div>
    <div data-sr-m="doms"><b>—</b><div class="sr-bar"><i></i></div></div>
    <div data-sr-m="stress"><b>—</b><div class="sr-bar"><i></i></div></div>
    <div data-sr-m="hunger"><b>—</b><div class="sr-bar"><i></i></div></div>
    <div data-sr-i="energy"><b>—</b><i></i></div>`);
  const ck = { esiste: true, registrate: 5, quando: "2026-12-02T22:00:00Z",
    valori: { energia: 4, sonno: 3, doms: 2, stress: 2, fame: 5 } };
  pittaSalute(dom.window.document, ck, () => new Date("2026-12-02T23:00:00Z"));
  const q = (s) => dom.window.document.querySelector(s);
  assert.equal(q('[data-sr-m="energy"] b').textContent, "4");
  assert.equal(q('[data-sr-m="sleep"] b').textContent, "3");
  assert.equal(q('[data-sr-m="hunger"] b').textContent, "5");
  assert.equal(q('[data-sr-m="energy"] .sr-bar i').getAttribute("style"), "width:80%");
  assert.match(q("[data-sr-ck-frase]").textContent, /5 segnali su 5/);
});

test("218.14 la riga distingue «nessun account» da «sessione anonima»", () => {
  const src = readFileSync(join(radice, "desktop", "checkin-telefono-pc.js"), "utf8");
  assert.match(src, /app Firebase della pagina non è accesa/);
  assert.match(src, /attendiSessione\(auth, \{ entro: 15000 \}\)/, "l'utente si aspetta qui, non si eredita da avvia");
  assert.match(src, /attendiApp\(sdk, 20000\)/, "si aspetta che app-v31 accenda Firebase");
});

test("218.15 le pagine Questionari/Salute si agganciano anche senza il campo del codice", () => {
  const src = readFileSync(join(radice, "desktop", "checkin-telefono-pc.js"), "utf8");
  const coda = src.slice(src.lastIndexOf("if (typeof document !==") );
  assert.match(coda, /if \(document\.querySelector\("#st-telefono-campo"\)\) avvia/, "la card vive da sola");
  assert.match(coda, /agganciaQuestionari\(\{\}\)\.catch/, "le due pagine si agganciano da sole");
  assert.match(src, /nessun codice salvato su questo PC/, "senza codice la riga lo dice, non resta quella vecchia");
});

test("218.16 il canarino dice perché il modulo non ha risposto", () => {
  const html = readFileSync(join(radice, "desktop", "index.html"), "utf8");
  assert.match(html, /Canarino del caricamento/);
  assert.match(html, /il modulo del check-in non ha risposto/);
  assert.match(html, /window\.addEventListener\("error"/);
});

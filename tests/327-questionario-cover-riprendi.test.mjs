/* 327 — questionario finale cover + Riprendi (Alice, b2.73, 24/12/2026).
 * «questionario finale cover si vede ma tasto salva non compare,
 * costretta aprire telefono, workout sparito nonostante Riprendi».
 * Causa misurata 474x524: Invia 464-503 sotto la barra 460-524 (z30
 * sopra #strati z8); pendente creato solo DOPO il salvataggio cloud e
 * solo con id, quindi scelte/questionario non autosalvati prima
 * dell'apertura e Riprendi assente in casa dopo reload senza hash. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM, VirtualConsole } from "jsdom";
import { creaSalvataggio } from "../mobile/sedute.js";

const leggi = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const telefono = leggi("mobile/telefono.js");
const index = leggi("mobile/index.html");

function pagina(hash) {
  const dom = new JSDOM(index, {
    runScripts: "outside-only",
    url: "http://localhost/mobile/index.html" + (hash || ""),
    virtualConsole: new VirtualConsole(),
    pretendToBeVisual: true
  });
  dom.window.eval(telefono);
  return dom;
}
const snapshotVero = () => ({
  corrente: 1,
  esercizi: [
    { indice: 1, nome: "Trazioni alla sbarra presa supina", nota: "max",
      righe: [{ kg: "", rip: "7", rpe: "", rir: "", fatto: true }] },
    { indice: 2, nome: "Distensioni manubri", nota: "",
      righe: [{ kg: "32", rip: "10", rpe: "8", rir: "", fatto: true }] }
  ]
});

test("327.1 footer fuori dallo scroll, sopra la nav, dentro viewport+safe area", () => {
  assert.match(index, /#strati\.strati-feedback\{z-index:60!important\}/);
  assert.match(index, /\.mo-feedback\{[^}]*overflow:hidden!important/);
  assert.match(index, /\.mo-feedback\{[^}]*env\(safe-area-inset-bottom\)/);
  assert.match(index, /\.mo-feedback \.modal-feedback\{[^}]*height:auto;max-height:100%[^}]*overflow:hidden!important/);
  assert.match(index, /\.feedback-corpo\{flex:1 1 auto;min-height:0;overflow-y:auto/);
  assert.match(index, /\.modal-feedback \.feedback-azioni\{flex:0 0 auto;position:sticky;bottom:0/);
  const dom = pagina("#feedback");
  const d = dom.window.document;
  assert.equal(d.getElementById("strati").classList.contains("strati-feedback"), true);
  const corpo = d.querySelector(".feedback-corpo");
  const azioni = d.querySelector(".feedback-azioni");
  assert.ok(corpo && azioni, "corpo e footer presenti");
  assert.equal(corpo.contains(azioni), false, "footer fuori dall'area che scorre");
  assert.ok(d.querySelector("[data-feedback-invia]"), "Invia presente");
  assert.ok(d.querySelector("[data-feedback-salta]"), "Salta presente");
  dom.window.BD_TELEFONO.vai("casa", false);
  assert.equal(d.getElementById("strati").classList.contains("strati-feedback"), false);
});

test("327.2 pendente autosalvato prima del cloud: senza id, con snapshot e copia", () => {
  const dom = pagina("#salva");
  const w = dom.window;
  w.BD_SEDUTE = { salva: () => new Promise(() => {}) }; /* cloud mai finito */
  w.BD_SESSIONE = { snapshot: snapshotVero };
  const tasto = w.document.querySelector("[data-seduta-salva]");
  tasto.dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
  const pend = w.BD_TELEFONO.feedbackPendente();
  assert.ok(pend, "pendente esiste prima che il cloud risponda");
  assert.equal(pend.id, null);
  assert.equal(pend.snapshot.esercizi[1].righe[0].kg, "32");
  assert.ok(w.localStorage.getItem("bd-b.v1.feedbackPendente.copia"), "copia di sicurezza");
  assert.equal(w.BD_TELEFONO.ripresaAllenamento().vista, "feedback");
  /* scelte del questionario autosalvate anche senza id */
  w.BD_TELEFONO.vai("feedback", false);
  w.document.querySelector('[data-rate="energia"] div:nth-child(4)')
    .dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
  const nota = w.document.querySelector("#fbNota");
  nota.value = "nota cover";
  nota.dispatchEvent(new w.Event("input", { bubbles: true }));
  const dopo = w.BD_TELEFONO.feedbackPendente();
  assert.equal(dopo.valori.energia, 4);
  assert.equal(dopo.nota, "nota cover");
});

test("327.3 Riprendi in casa e workout dopo reload (pendente recente)", () => {
  const dom = pagina("");
  const w = dom.window;
  const pend = {
    id: "2026-12-24-C", giorno: "2026-12-24", scheda: "C", settimana: 2,
    salvataIl: new Date().toISOString(), valori: { energia: 4 }, nota: "nota cover",
    inizio: null, fine: null, snapshot: snapshotVero()
  };
  w.localStorage.setItem("bd-b.v1.feedbackPendente", JSON.stringify(pend));
  w.BD_TELEFONO.vai("casa", false);
  const riprendi = Array.from(w.document.querySelectorAll("button"))
    .find((b) => b.textContent.includes("Riprendi allenamento"));
  assert.ok(riprendi, "Riprendi visibile in casa, non solo in Workout");
  assert.equal(riprendi.dataset.vai, "feedback");
  w.BD_TELEFONO.vai("workout", false);
  assert.ok(w.document.body.textContent.includes("Riprendi allenamento"));
  w.BD_TELEFONO.vai("feedback", false);
  assert.equal(w.document.querySelector('[data-rate="energia"] .on').textContent, "4");
  assert.equal(w.document.querySelector("#fbNota").value, "nota cover");
});

test("327.4 salvaDaSnapshot: seduta vera dallo snapshot, trazioni 7 senza kg", async () => {
  const dati = new Map();
  const doc = (percorso) => ({
    async set(v, opz) {
      const prima = opz && opz.merge ? (dati.get(percorso) || {}) : {};
      dati.set(percorso, Object.assign({}, prima, v));
    },
    async get() {
      const v = dati.get(percorso);
      return { exists: v !== undefined, id: percorso.split("/").pop(), data: () => v };
    },
    async delete() { dati.delete(percorso); },
    collection: (nome) => coll(percorso + "/" + nome)
  });
  const coll = (percorso) => ({
    doc: (id) => doc(percorso + "/" + id),
    orderBy() { return this; }, limit() { return this; },
    async get() { return { docs: [] }; }
  });
  const db = { collection: (nome) => coll(nome) };
  const finestra = { BD_SYNC: { collega: async () => ({ db, uid: "u1" }) } };
  const api = creaSalvataggio({ finestra, documento: null });
  const esito = await api.salvaDaSnapshot(snapshotVero(),
    { giorno: "2026-12-24", scheda: "C", settimana: 2 });
  assert.equal(esito.ok, true);
  assert.equal(esito.id, "2026-12-24-C");
  const salvata = [...dati.entries()].find(([k]) => k.endsWith("/2026-12-24-C"))[1];
  assert.equal(salvata.exercises[0].sets[0].kg, null);
  assert.equal(salvata.exercises[0].sets[0].reps, 7);
  assert.equal(salvata.exercises[1].sets[0].kg, 32);
  assert.equal(salvata.exercises[1].sets[0].reps, 10);
  const vuoto = await api.salvaDaSnapshot({ esercizi: [] },
    { giorno: "2026-12-24", scheda: "C", settimana: 2 });
  assert.equal(vuoto.ok, false);
});

test("327.5 autosalvataggio su resize/nav/indietro, nessuna scritta nuova", () => {
  assert.match(telefono, /Apertura Flip: autosalva workout E questionario prima del resize\. \*\/\n  flushBozzaLive\(\);/);
  assert.match(telefono, /if \(nav\) \{ flushBozzaLive\(\);/);
  assert.match(telefono, /vista === "feedback" \|\| vista === "fine"\) \{ flushBozzaLive\(\);/);
  /* Salta non cancella piu' prima che la seduta esista */
  const iAssicura = telefono.indexOf("pend=await assicuraSedutaSalvata(pend);");
  const iSalta = telefono.indexOf("if(salta){cancellaFeedbackPendente()");
  assert.ok(iAssicura > 0 && iSalta > iAssicura);
});

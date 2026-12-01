/* Barbell Diva B — il PC legge le sedute del telefono (passo 62).
 *
 * Solo lettura, come tutto il PC: nessuna scrittura, e niente import dentro
 * `bdB_atleti`. Le sedute arrivano da `seduteTelefono/{uid}/sedute`, si
 * traducono nella forma che il Logbook già disegna e si uniscono a quelle del
 * PC: se un id coincide vince il PC, e il doppione si dichiara.
 *
 * La sessione con cui si legge la decide `sessione-telefono-pc.js`: la tua se
 * c'è, una seconda istanza anonima se non c'è. La tua non si tocca mai.
 *
 * Isolamento: se la lettura fallisce (permessi, rete, collezione assente) qui
 * non si unisce e non si svuota niente — Logbook e zona B restano come sono —
 * e la card dice «Nessuna seduta dal telefono · lettura non riuscita». Niente
 * di questa lettura può fermare l'avvio del PC.
 */

import {
  COLLEZIONE_RADICE,
  SOTTOCOLLEZIONE,
  seduteDaDocumenti,
  testoStato,
  uidDaCodiceSedute,
  unisci
} from "../comune/seduta-telefono.js";
import { CHIAVE_CODICE } from "../comune/checkin-telefono.js";
import { spazioLettura, utenteDelPc } from "./sessione-telefono-pc.js";

function testoErrore(e) {
  return (e && (e.message || e.code)) || "errore sconosciuto";
}

function documentiDi(snap) {
  const out = [];
  if (!snap) return out;
  if (Array.isArray(snap.docs)) {
    snap.docs.forEach((d) => out.push({ id: d.id, dato: d.data ? d.data() : {} }));
    return out;
  }
  if (typeof snap.forEach === "function") {
    snap.forEach((d) => out.push({ id: d.id, dato: d.data ? d.data() : {} }));
  }
  return out;
}

/* Lo uid del telefono: dal codice corto passando dai check-in, o dallo uid
 * intero incollato. Nessuna invenzione: se non si risolve, lo dice. */
async function risolviUid(db, codice) {
  const c = String(codice || "").trim();
  if (c.length > 8) return { uid: c, motivo: null };
  let docs = [];
  try {
    docs = documentiDi(await db.collection("checkins").orderBy("aggiornato", "desc").limit(40).get());
  } catch (e) {
    return { uid: null, motivo: "i check-in non si leggono: " + testoErrore(e) };
  }
  const visti = Array.from(new Set(docs.map((d) => d.dato && d.dato.uid).filter(Boolean)));
  const esito = uidDaCodiceSedute(c, visti);
  return { uid: esito.uid, motivo: esito.motivo };
}

async function leggiTel(opz) {
  const o = opz || {};
  const sdk = o.sdk;
  const config = o.config;
  const codice = String(o.codice || "").trim();
  if (!codice) return { stato: "senza-codice", motivo: "nessun codice incollato" };
  if (!sdk || typeof sdk.initializeApp !== "function") return { stato: "errore", motivo: "SDK Firebase non caricato nella pagina" };
  if (!config || !config.firebase) return { stato: "errore", motivo: "configurazione Firebase mancante" };

  const spazio = await spazioLettura(sdk, config);
  if (!spazio.ok) return { stato: "errore", motivo: spazio.motivo };
  const db = spazio.db;

  const chi = await risolviUid(db, codice);
  if (!chi.uid) return { stato: "senza-uid", motivo: chi.motivo };

  let docs = [];
  try {
    const snap = await db.collection(COLLEZIONE_RADICE).doc(chi.uid).collection(SOTTOCOLLEZIONE)
      .orderBy("session.dateInput", "desc").limit(o.limite || 60).get();
    docs = documentiDi(snap);
  } catch (e) {
    return { stato: "errore", motivo: "lettura non riuscita: " + testoErrore(e), uid: chi.uid, modo: spazio.modo };
  }
  const esito = unisciDentro(docs, chi.uid);
  esito.modo = spazio.modo;
  return esito;
}

/* Legge le sedute del telefono e le unisce a quelle già nel Logbook. Non
 * lancia mai: qualunque cosa vada storta diventa `stato: "errore"`. */
export async function leggiSeduteTelefono(opz) {
  try {
    return await leggiTel(opz);
  } catch (e) {
    return { stato: "errore", motivo: testoErrore(e) };
  }
}

/* L'unione con BD_LB: un punto solo, usato sia dall'avvio sia dalle prove. */
export function unisciDentro(docs, uid) {
  const tel = seduteDaDocumenti(docs || []);
  if (!tel.length) return { stato: "vuoto", motivo: "nessuna seduta dal telefono", dalTelefono: 0, doppioni: 0, uid };
  const LB = typeof window !== "undefined" ? window.BD_LB : null;
  const pc = LB && Array.isArray(LB.sedute) ? LB.sedute : [];
  const esito = unisci(pc, tel);
  if (LB && typeof LB.aggiungiTelefono === "function") {
    LB.aggiungiTelefono(esito.elencoTelefono, { doppioni: esito.doppioni, uid });
  }
  return { stato: "letto", dalTelefono: esito.dalTelefono, doppioni: esito.doppioni, sedute: esito.sedute, uid };
}

function scrivi(doc, testo, errore) {
  const n = doc.querySelector("#st-sedute-nota");
  if (n) {
    n.textContent = testo;
    n.setAttribute("data-esito", errore ? "errore" : "ok");
  }
  const c = doc.querySelector("#st-sedute-n");
  if (c) c.textContent = testo;
}

/* Avvio: codice salvato → lettura → Logbook e curve. La sessione del PC è la
 * stessa prima e dopo; se cambia lo si dice invece di nasconderlo. */
export async function avvia(opz) {
  const o = opz || {};
  const doc = o.documento || (typeof document !== "undefined" ? document : null);
  const win = o.finestra || (typeof window !== "undefined" ? window : null);
  if (!doc || !win) return null;
  if (!doc.querySelector("#st-sedute-nota")) return null;
  const sdk = o.sdk || win.firebase;
  const prima = utenteDelPc(sdk);
  let codice = "";
  try {
    codice = String(win.localStorage.getItem(CHIAVE_CODICE) || "");
  } catch (e) {
    codice = "";
  }
  const esito = await leggiSeduteTelefono({ sdk, config: o.config || win.BD_B, codice, limite: o.limite });
  const dopo = utenteDelPc(sdk);
  if (prima && dopo !== prima) {
    scrivi(doc, "Nessuna seduta dal telefono · la sessione del PC è cambiata durante la lettura", true);
  } else {
    scrivi(doc, testoStato(esito), esito.stato === "errore" || esito.stato === "senza-uid");
  }
  return esito;
}

if (typeof document !== "undefined" && typeof window !== "undefined") {
  window.BD_SEDUTE_PC = { avvia, leggiSeduteTelefono, unisciDentro };
  if (document.querySelector("#st-sedute-nota")) {
    const partire = () => avvia({}).catch((e) => {
      const n = document.querySelector("#st-sedute-nota");
      if (n) n.textContent = "Nessuna seduta dal telefono · lettura non riuscita · " + testoErrore(e);
    });
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", partire);
    else partire();
  }
}

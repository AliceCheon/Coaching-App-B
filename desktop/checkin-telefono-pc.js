/* Barbell Diva B — il PC legge il check-in del telefono (passo 60, sessione dal passo 62).
 *
 * Solo lettura, come tutto il resto del PC: nessuna scrittura, nemmeno una
 * riga su Firestore. Il codice del telefono (8 caratteri) si salva in
 * localStorage e si risolve confrontando i primi 8 caratteri degli uid che
 * arrivano da `checkins`: se due telefoni hanno lo stesso prefisso lo si dice
 * e si chiede lo uid intero, invece di scegliere a caso.
 *
 * La sessione NON si tocca: lo spazio di lettura lo decide
 * `sessione-telefono-pc.js` (la tua sessione se c'è, una seconda istanza
 * anonima se non c'è). Qui non c'è nessun signIn.
 *
 * Dove finisce il dato: card del recupero in Dashboard (readiness = energia,
 * sonno = sonno) e riga «Check-in dal telefono: oggi 14:32» in Salute e
 * recupero. Senza check-in non si tocca niente: resta «non registrato».
 */

import {
  CHIAVE_CODICE,
  COLLEZIONE,
  codiceCorto,
  etichettaQuando,
  pittaRecupero,
  pittaSalute,
  uidDaCodice,
  ultimoCheckin
} from "../comune/checkin-telefono.js";
import { spazioLettura } from "./sessione-telefono-pc.js";

function testoErrore(e) {
  return (e && (e.message || e.code)) || "errore sconosciuto";
}

/* Legge gli ultimi documenti di `checkins`, risolve il codice e prende il più
 * recente del telefono indicato. Stato: senza-codice · errore · nessun-telefono ·
 * vuoto · letto. */
export async function leggiDalTelefono(opz) {
  const o = opz || {};
  const sdk = o.sdk;
  const config = o.config;
  const codice = String(o.codice || "").trim();
  if (!codice) return { stato: "senza-codice", motivo: "incolla il codice del telefono" };
  if (!sdk || typeof sdk.initializeApp !== "function") return { stato: "errore", motivo: "SDK Firebase non caricato nella pagina" };
  if (!config || !config.firebase) return { stato: "errore", motivo: "configurazione Firebase mancante" };

  const spazio = await spazioLettura(sdk, config);
  if (!spazio.ok) return { stato: "errore", motivo: "accesso al cloud non riuscito: " + spazio.motivo };
  const db = spazio.db;
  let docs = [];
  try {
    const snap = await db.collection(COLLEZIONE).orderBy("aggiornato", "desc").limit(o.limite || 40).get();
    const elenco = snap && typeof snap.forEach === "function" ? [] : snap && snap.docs ? snap.docs : [];
    if (elenco.length) {
      elenco.forEach((d) => docs.push({ id: d.id, dato: d.data() }));
    } else if (snap && typeof snap.forEach === "function") {
      snap.forEach((d) => docs.push({ id: d.id, dato: d.data ? d.data() : {} }));
    } else if (snap && snap.docs) {
      snap.docs.forEach((d) => docs.push({ id: d.id, dato: d.data() }));
    }
  } catch (e) {
    return { stato: "errore", motivo: "lettura non riuscita: " + testoErrore(e) };
  }

  /* lo stesso telefono ha una riga per giorno: gli uid si contano una volta */
  const uid = Array.from(new Set(docs.map((d) => d.dato && d.dato.uid).filter(Boolean)));
  const scelto = uidDaCodice(uid, codice);
  if (!scelto.uid) return { stato: "nessun-telefono", motivo: scelto.motivo, documenti: docs.length };
  const ck = ultimoCheckin(docs.filter((d) => d.dato && d.dato.uid === scelto.uid));
  if (!ck) return { stato: "vuoto", motivo: "questo telefono non ha ancora inviato check-in", uid: scelto.uid };
  return { stato: "letto", checkin: ck, uid: scelto.uid, documento: docs.length, modo: spazio.modo };
}

/* Pittura: due punti, una volta sola. */
export function pittaDaCheckin(doc, ck, adesso) {
  if (!doc || !ck) return { recupero: { pittato: false }, salute: { pittato: false } };
  return { recupero: pittaRecupero(doc, ck, adesso), salute: pittaSalute(doc, ck, adesso) };
}

function scriviNota(doc, testo, errore) {
  const n = doc.querySelector("#st-telefono-nota");
  if (!n) return;
  n.textContent = testo;
  n.setAttribute("data-esito", errore ? "errore" : "ok");
}

/* Avvio: riempie il campo con il codice salvato, legge e pitta. Il tasto salva
 * il codice in localStorage e rilegge subito. */
export async function avvia(opz) {
  const o = opz || {};
  const doc = o.documento || (typeof document !== "undefined" ? document : null);
  const win = o.finestra || (typeof window !== "undefined" ? window : null);
  if (!doc || !win) return null;
  const sdk = o.sdk || win.firebase;
  const config = o.config || win.BD_B;
  if (!doc.querySelector("#st-telefono-campo")) return null;

  const campo = doc.querySelector("#st-telefono-campo");
  const tasto = doc.querySelector("#st-telefono-salva");
  const mostra = doc.querySelector("#st-telefono-codice");
  const adesso = typeof o.adesso === "function" ? o.adesso : () => new Date();
  let codice = "";
  try {
    codice = String(win.localStorage.getItem(CHIAVE_CODICE) || "");
  } catch (e) {
    codice = "";
  }
  campo.value = codice;
  if (mostra) mostra.textContent = codice ? codiceCorto(codice) : "non incollato";

  async function leggi() {
    if (!codice) {
      scriviNota(doc, "Nessun codice: il check-in del telefono non si legge finché non lo incolli.");
      return { stato: "senza-codice" };
    }
    scriviNota(doc, "Lettura in corso…");
    const esito = await leggiDalTelefono({ sdk, config, codice, limite: o.limite });
    if (esito.stato === "letto") {
      const p = pittaDaCheckin(doc, esito.checkin, adesso());
      scriviNota(doc, "Check-in letto · " + etichettaQuando(esito.checkin.quando, adesso()) +
        " · readiness " + p.recupero.readiness + "/5 · sonno " + p.recupero.sonno + "/5");
    } else if (esito.stato === "vuoto" || esito.stato === "nessun-telefono") {
      scriviNota(doc, "Nessun check-in da leggere: " + (esito.motivo || "il telefono non ha ancora inviato."));
    } else if (esito.stato === "errore") {
      scriviNota(doc, "Lettura non riuscita: " + esito.motivo, true);
    }
    return esito;
  }

  if (tasto) {
    tasto.addEventListener("click", async () => {
      const nuovo = String(campo.value || "").trim();
      if (nuovo.length < 8) {
        scriviNota(doc, "Il codice ha almeno 8 caratteri: i primi 8 dello uid del telefono.", true);
        return;
      }
      codice = nuovo;
      try {
        win.localStorage.setItem(CHIAVE_CODICE, codice);
      } catch (e) {
        scriviNota(doc, "Il codice non si salva su questo PC: " + testoErrore(e), true);
      }
      if (mostra) mostra.textContent = codiceCorto(codice);
      await leggi();
    });
  }

  const primo = await leggi();
  return { leggi, stato: primo.stato };
}

if (typeof document !== "undefined" && typeof window !== "undefined") {
  window.BD_CHECKIN_PC = { avvia, leggiDalTelefono, pittaDaCheckin };
  if (document.querySelector("#st-telefono-campo")) avvia({}).catch(() => {});
}

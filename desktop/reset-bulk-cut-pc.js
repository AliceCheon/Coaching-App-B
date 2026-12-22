/* Barbell Diva B — Reset / Bulk / Cut: le scelte del calcolatore si salvano.
 *
 * v2.27, decisione di Alice «Salva Reset Bulk Cut PC»: formula BMR, livello
 * di attività e fase del calcolatore non si perdono più ricaricando.
 * Vivono nel documento cloud del giorno (`dettagli.resetBulkCut`, stesso
 * canale check-in del telefono), si rileggono all'apertura e si riapplicano
 * ai controlli esistenti. Grafica Sparki intatta: si toccano solo scelte,
 * classi `on` già previste e una riga di stato con classi esistenti.
 *
 * Confine deciso da Alice il 19/12: la fase in Alimentazione è solo
 * dichiarata da lei e kcal/macro li scrive lei da Journal. Questo modulo
 * NON impone target né fase al telefono: salva il calcolatore del PC.
 */

import {
  CHIAVE_CODICE,
  COLLEZIONE,
  SOTTO_CHECKIN,
  schermateDaDocumenti,
  validaResetBulkCut
} from "../comune/checkin-telefono.js";
import { appDiB, leggiDalTelefono } from "./checkin-telefono-pc.js?v=b2.53-passo122b-fix-etichette-anagrafica-20261222";
import { attendiSessione, puoLeggere, testoErrore } from "./lettura-sicura.js";
import { renderGuidaFasi } from "../comune/guida-fasi.js";

export const NOMI_FORMULA = { harris: "Harris-Benedict", mifflin: "Mifflin-St Jeor", katch: "Katch-McArdle" };
export const NOMI_FASE = { cut: "Definizione", mant: "Mantenimento", bulk: "Crescita" };

export function testoResetSalvato(stato) {
  const s = validaResetBulkCut(stato);
  if (!s) return "Scelte del calcolatore non ancora salvate: tocca formula, attività o fase e si salvano da sole nel cloud.";
  const pezzi = [];
  if (s.formula) pezzi.push(NOMI_FORMULA[s.formula]);
  if (s.attivita != null) pezzi.push("attività ×" + String(s.attivita).replace(".", ","));
  if (s.faseCalcolatore) pezzi.push(NOMI_FASE[s.faseCalcolatore]);
  if (s.targetKcal) pezzi.push("target calcolato " + s.targetKcal + " kcal");
  return "Scelte salvate nel cloud: " + pezzi.join(" · ") +
    ". La fase dichiarata in Alimentazione e le kcal/macro da Journal restano quelle scritte da te: il calcolatore non le impone.";
}

function giornoISO(d) {
  const x = d instanceof Date ? d : new Date();
  const due = (n) => (n < 10 ? "0" : "") + n;
  return x.getFullYear() + "-" + due(x.getMonth() + 1) + "-" + due(x.getDate());
}

function numeroTesto(doc, id) {
  const n = doc.querySelector("#" + id);
  const v = n ? Number(String(n.textContent || "").replace(/[^0-9,.-]/g, "").replace(",", ".")) : NaN;
  return Number.isFinite(v) && v > 0 ? Math.round(v) : null;
}

export function statoResetDaPagina(doc, base) {
  const b = validaResetBulkCut(base) || {};
  const formulaOn = doc.querySelector("#tb-formule [data-f].on");
  const attOn = doc.querySelector("#tb-att [data-a].on");
  const faseOn = doc.querySelector("#tb-fasi [data-fase].on");
  return validaResetBulkCut({
    formula: (formulaOn && formulaOn.getAttribute("data-f")) || b.formula,
    attivita: attOn ? Number(attOn.getAttribute("data-a")) : b.attivita,
    faseCalcolatore: (faseOn && faseOn.getAttribute("data-fase")) || b.faseCalcolatore,
    bmr: numeroTesto(doc, "tb-bmr") || b.bmr,
    tdee: numeroTesto(doc, "tb-tdee") || b.tdee,
    targetKcal: numeroTesto(doc, "tb-target") || b.targetKcal,
    data: giornoISO(new Date()),
    aggiornato: new Date().toISOString(),
    fonte: "PC"
  });
}

export async function salvaResetBulkCutCloud(opz) {
  const o = opz || {};
  const stato = validaResetBulkCut(o.stato);
  if (!stato) return { ok: false, motivo: "nessuna scelta valida da salvare" };
  if (!o.db || !o.uid) return { ok: false, motivo: "cloud non collegato" };
  const giorno = stato.data || giornoISO(new Date());
  const rif = o.db.collection(COLLEZIONE).doc(String(o.uid)).collection(SOTTO_CHECKIN).doc(giorno);
  await rif.set({
    data: giorno,
    uid: String(o.uid),
    aggiornato: new Date().toISOString(),
    "dettagli.resetBulkCut": Object.assign({}, stato, { data: giorno })
  }, { merge: true });
  const snap = await rif.get();
  const dato = snap && snap.exists ? snap.data() || {} : {};
  const grezzo = dato["dettagli.resetBulkCut"] ||
    (dato.dettagli && dato.dettagli.resetBulkCut) || null;
  const riletto = validaResetBulkCut(grezzo);
  const ok = !!riletto &&
    riletto.formula === stato.formula &&
    riletto.attivita === stato.attivita &&
    riletto.faseCalcolatore === stato.faseCalcolatore;
  return ok
    ? { ok: true, stato: riletto }
    : { ok: false, motivo: "scritto ma la rilettura non conferma le scelte", stato: riletto };
}

function scriviStato(doc, testo) {
  let n = doc.querySelector("[data-reset-stato]");
  if (!n) {
    const nota = doc.querySelector("[data-fase-alim-pc]");
    if (!nota || !nota.parentNode) return false;
    n = doc.createElement("div");
    n.className = "p7-note2";
    n.style.marginTop = "8px";
    n.setAttribute("data-reset-stato", "1");
    n.setAttribute("role", "status");
    nota.parentNode.insertBefore(n, nota.nextSibling);
  }
  n.textContent = testo;
  return true;
}

export function applicaResetAllaPagina(doc, stato, opzioni) {
  const s = validaResetBulkCut(stato);
  if (!doc || !s) return { applicato: false };
  const o = opzioni || {};
  const clicca = (selettore) => {
    const n = doc.querySelector(selettore);
    if (!n) return false;
    if (n.classList && n.classList.contains("on")) return true;
    if (typeof n.click === "function") n.click();
    return true;
  };
  let applicato = false;
  if (s.formula) applicato = clicca('#tb-formule [data-f="' + s.formula + '"]') || applicato;
  if (s.attivita != null) applicato = clicca('#tb-att [data-a="' + s.attivita + '"]') || applicato;
  if (s.faseCalcolatore) {
    const card = doc.querySelector('#tb-fasi [data-fase="' + s.faseCalcolatore + '"]');
    if (card) {
      if (!card.classList.contains("on") && typeof card.click === "function") card.click();
      applicato = true;
    }
  }
  if (!o.silenzioso) scriviStato(doc, testoResetSalvato(s));
  return { applicato, stato: s };
}

export async function agganciaResetBulkCut(opz) {
  const o = opz || {};
  const doc = o.documento || (typeof document !== "undefined" ? document : null);
  const win = o.finestra || (typeof window !== "undefined" ? window : null);
  if (!doc || !win || !doc.querySelector("#pag-reset-bulk-cut")) return { stato: "assente" };
  if (win.__bdResetAgganciato) return { stato: "gia-agganciato" };
  win.__bdResetAgganciato = true;
  try { osservaGuidaFasi(doc, win); } catch (e) { /* la guida non blocca la tab */ }

  let corrente = null;
  let contesto = null;
  let applicando = false;
  let timer = null;

  const salva = () => {
    if (applicando || !contesto) return;
    const stato = statoResetDaPagina(doc, corrente);
    if (!stato) return;
    corrente = stato;
    scriviStato(doc, "Salvo le scelte del calcolatore nel cloud…");
    salvaResetBulkCutCloud({ db: contesto.db, uid: contesto.uid, stato })
      .then((r) => scriviStato(doc, r.ok
        ? testoResetSalvato(r.stato)
        : "Scelte non confermate nel cloud: " + r.motivo + ". Restano a schermo e riprovo al prossimo tocco."))
      .catch((e) => scriviStato(doc, "Scelte non salvate nel cloud: " + testoErrore(e) + ". Restano a schermo e riprovo al prossimo tocco."));
  };
  const salvaPresto = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(salva, 250);
  };

  doc.addEventListener("click", (ev) => {
    const t = ev.target && ev.target.closest
      ? ev.target.closest("#tb-formule [data-f], #tb-att [data-a], #tb-fasi [data-fase]")
      : null;
    if (!t || applicando) return;
    /* La fase scelta si vede: stessa classe `on` delle altre scelte. */
    if (t.hasAttribute("data-fase")) {
      doc.querySelectorAll("#tb-fasi [data-fase]").forEach((x) => x.classList.remove("on"));
      t.classList.add("on");
    }
    salvaPresto();
  });

  const ricevi = async (uid, elenco) => {
    const sch = schermateDaDocumenti(elenco || []);
    if (sch.resetBulkCut) {
      corrente = sch.resetBulkCut;
      applicando = true;
      try { applicaResetAllaPagina(doc, corrente); } finally { applicando = false; }
    } else {
      scriviStato(doc, testoResetSalvato(null));
    }
    return sch.resetBulkCut;
  };

  win.addEventListener("bd-schermate-telefono", (ev) => {
    const d = ev && ev.detail ? ev.detail : {};
    if (d.uid) {
      const sdk = o.sdk || win.firebase;
      const app = appDiB(sdk);
      if (app && typeof app.firestore === "function") {
        contesto = { db: app.firestore(), uid: d.uid };
      }
    }
    ricevi(d.uid, d.elenco || []).catch(() => {});
  });

  /* Ripiego se l'evento è già passato: stessa lettura, stesso account. */
  try {
    const sdk = o.sdk || win.firebase;
    const fine = Date.now() + 20000;
    let app = appDiB(sdk);
    while (!app && Date.now() < fine) {
      await new Promise((r) => setTimeout(r, 250));
      app = appDiB(sdk);
    }
    if (!app || typeof app.auth !== "function") return { stato: "sdk-assente" };
    const primo = await attendiSessione(app.auth(), { entro: 15000 });
    if (!puoLeggere(primo.utente)) {
      scriviStato(doc, "Scelte del calcolatore: entra con Google per salvarle nel cloud e ritrovarle ricaricando.");
      return { stato: "serve-account" };
    }
    let codice = "";
    try { codice = String(win.localStorage.getItem(CHIAVE_CODICE) || ""); } catch (e) { codice = ""; }
    if (!contesto) {
      const esito = await leggiDalTelefono({ sdk, utente: primo.utente, codice, limite: 200, sessioneDecisa: true });
      if (esito && esito.uid) {
        contesto = { db: app.firestore(), uid: esito.uid };
        await ricevi(esito.uid, esito.elenco || []);
        return { stato: "letto", resetBulkCut: corrente };
      }
      scriviStato(doc, "Scelte del calcolatore non lette: " + ((esito && (esito.motivo || esito.metodo)) || "telefono non trovato") + ".");
      return { stato: (esito && esito.stato) || "errore" };
    }
    return { stato: "letto", resetBulkCut: corrente };
  } catch (e) {
    scriviStato(doc, "Scelte del calcolatore non lette: " + testoErrore(e) + ".");
    return { stato: "errore", motivo: testoErrore(e) };
  }
}

/* La guida delle fasi (passo 114): legge il TDEE che il calcolatore ha
 * appena scritto nella pagina e ridisegna le kcal di ogni fase. Non salva
 * niente e non scegli la fase: solo lettura. */
export function aggiornaGuidaFasi(doc) {
  const box = doc && doc.querySelector ? doc.querySelector("#rb-guida") : null;
  if (!box) return null;
  const nodo = doc.querySelector("#tb-tdee");
  const tdee = nodo ? Number(String(nodo.textContent || "").replace(/[^0-9]/g, "")) : NaN;
  return renderGuidaFasi(doc, box, { tdee: Number.isFinite(tdee) && tdee > 0 ? tdee : null });
}

/* Il TDEE lo scrive il calcolatore quando ricalcola: qui si guarda quella
 * casella e si ridisegna quando cambia (formula, attività, fase, dati). */
export function osservaGuidaFasi(doc, win) {
  if (!doc || !win) return false;
  aggiornaGuidaFasi(doc);
  const nodo = doc.querySelector("#tb-tdee");
  if (!nodo || typeof win.MutationObserver !== "function") return false;
  if (win.__bdGuidaOsservata) return true;
  win.__bdGuidaOsservata = true;
  let ultimo = String(nodo.textContent || "");
  const os = new win.MutationObserver(() => {
    const ora = String(nodo.textContent || "");
    if (ora === ultimo) return;
    ultimo = ora;
    aggiornaGuidaFasi(doc);
  });
  os.observe(nodo, { childList: true, characterData: true, subtree: true });
  return true;
}

if (typeof document !== "undefined" && typeof window !== "undefined") {
  window.BD_RESET_PC = { agganciaResetBulkCut, applicaResetAllaPagina, salvaResetBulkCutCloud, statoResetDaPagina, testoResetSalvato, aggiornaGuidaFasi, osservaGuidaFasi };
  if (document.querySelector("#pag-reset-bulk-cut")) {
    agganciaResetBulkCut({}).catch(() => {});
  }
}

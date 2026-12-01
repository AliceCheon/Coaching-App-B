/* Barbell Diva B — il telefono registra la seduta (passo 61).
 *
 * Sta in mobile/ come sync.js, e per lo stesso motivo: l'app del PC è in sola
 * lettura (tests/02). Scrive `seduteTelefono/{uid}/sedute/{giorno-scheda}` con
 * `set(..., { merge: true })`: rifare la stessa seduta aggiorna la stessa riga.
 *
 * Il telefono ha un accesso anonimo, quindi NON può leggere le schede
 * dell'account: qui non c'è nessun prescritto, e non se ne inventa uno. Si
 * sceglie il nome della scheda, si aggiungono esercizi dal catalogo statico
 * (comune/catalogo-esercizi-b.js), si segnano kg e ripetizioni con + e −.
 */

import { CATALOGO_ESERCIZI_B, cercaNelCatalogoB } from "../comune/catalogo-esercizi-b.js";
import { COLLEZIONE_RADICE, SOTTOCOLLEZIONE, documento, giornoLocale, idSeduta } from "../comune/seduta-telefono.js";
import { collega } from "./sync.js";

const SCHEDE = ["A", "B", "C", "D"];
const SETTIMANE = [1, 2, 3, 4, 5, 6, 7, 8];
export const PASSO_KG = 0.5;

/* --- lo stato della seduta in corso (vive finché la pagina è aperta) ----- */
const stato = {
  giorno: giornoLocale(new Date()),
  scheda: "A",
  settimana: 1,
  esercizi: [],
  nota: "",
  ricerca: "",
  picker: false,
  inCorso: false,
  esito: null,
  errore: null
};

export function statoCorrente() {
  return stato;
}
export function azzera(giorno) {
  stato.giorno = giorno || giornoLocale(new Date());
  stato.esercizi = [];
  stato.nota = "";
  stato.ricerca = "";
  stato.picker = false;
  stato.inCorso = false;
  stato.esito = null;
  stato.errore = null;
}

/* Un passo di carico, senza la polvere dei decimali: 20,5 non 20,499999. */
export function somma(numero, delta) {
  const n = Number(numero) || 0;
  const v = n + delta;
  return Math.round(v * 10) / 10;
}

export function aggiungiEsercizio(nome) {
  const n = String(nome == null ? "" : nome).trim();
  if (!n) return false;
  if (stato.esercizi.some((e) => e.nome === n)) return false;
  stato.esercizi.push({ nome: n, serie: [{ kg: 0, reps: 0 }] });
  return true;
}

export function togliEsercizio(i) {
  if (i < 0 || i >= stato.esercizi.length) return false;
  stato.esercizi.splice(i, 1);
  return true;
}

export function aggiungiSerie(i) {
  const e = stato.esercizi[i];
  if (!e) return false;
  const ultima = e.serie[e.serie.length - 1];
  e.serie.push({ kg: ultima ? ultima.kg : 0, reps: ultima ? ultima.reps : 0 });
  return true;
}

export function togliSerie(i) {
  const e = stato.esercizi[i];
  if (!e || e.serie.length <= 1) return false;
  e.serie.pop();
  return true;
}

export function cambia(i, s, campo, delta) {
  const e = stato.esercizi[i];
  if (!e || !e.serie[s]) return false;
  const passo = campo === "kg" ? PASSO_KG : 1;
  const v = somma(e.serie[s][campo], delta * passo);
  e.serie[s][campo] = Math.max(0, v);
  return true;
}

/* --- il salvataggio ----------------------------------------------------- */
export async function salva(opz) {
  const o = opz || {};
  if (stato.inCorso) return { ok: false, motivo: "in corso" };
  let doc;
  try {
    doc = documento({ giorno: stato.giorno, scheda: stato.scheda, settimana: stato.settimana, esercizi: stato.esercizi, nota: stato.nota });
  } catch (e) {
    stato.errore = e;
    stato.esito = "errore";
    return { ok: false, motivo: (e && e.message) || "documento non valido" };
  }
  stato.inCorso = true;
  stato.esito = null;
  stato.errore = null;
  try {
    const c = o.connessione || (await collega(o.sdk, o.config));
    const campo = o.sdk && o.sdk.firestore && o.sdk.firestore.FieldValue;
    const aggiornato = campo && typeof campo.serverTimestamp === "function" ? campo.serverTimestamp() : new Date();
    const id = idSeduta(stato.giorno, stato.scheda);
    await c.db.collection(COLLEZIONE_RADICE).doc(c.uid).collection(SOTTOCOLLEZIONE).doc(id).set(
      { session: doc.session, aggiornato, uid: c.uid },
      { merge: true }
    );
    stato.inCorso = false;
    stato.esito = "salvato";
    return { ok: true, id, serie: doc.serie, uid: c.uid };
  } catch (e) {
    stato.inCorso = false;
    stato.esito = "errore";
    stato.errore = e;
    return { ok: false, motivo: (e && (e.message || e.code)) || "errore sconosciuto" };
  }
}

/* --- l'editor della schermata Live -------------------------------------- */
function sc(v) {
  return String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function kgTesto(v) {
  const n = Number(v) || 0;
  return n % 1 ? n.toFixed(1).replace(".", ",") : String(n);
}

function rigaSerie(i, s, serie) {
  const n = s + 1;
  return '<div class="sed-serie"><span class="n">S' + n + '</span>' +
    '<div class="v"><button type="button" class="b" data-sed-menos="' + i + ':' + s + ':kg" aria-label="Togli mezzo chilo">−</button>' +
    '<span data-sed-kg>' + kgTesto(serie.kg) + ' kg</span>' +
    '<button type="button" class="b" data-sed-piu="' + i + ':' + s + ':kg" aria-label="Aggiungi mezzo chilo">+</button></div>' +
    '<div class="v"><button type="button" class="b" data-sed-menos="' + i + ':' + s + ':reps" aria-label="Togli una ripetizione">−</button>' +
    '<span data-sed-reps>' + (Number(serie.reps) || 0) + ' rip</span>' +
    '<button type="button" class="b" data-sed-piu="' + i + ':' + s + ':reps" aria-label="Aggiungi una ripetizione">+</button></div></div>';
}

export function html() {
  const quanteSerie = stato.esercizi.reduce((a, e) => a + e.serie.length, 0);
  const carte = stato.esercizi.map((e, i) => (
    '<div class="card"><div class="ch"><b style="font-size:15px">' + sc(e.nome) + '</b>' +
    '<span class="pill pink" data-sed-togli="' + i + '" role="button" tabindex="0">✕</span></div>' +
    e.serie.map((s, k) => rigaSerie(i, k, s)).join("") +
    '<div class="add" data-sed-serie="' + i + '">+ Serie</div>' +
    (e.serie.length > 1 ? '<div class="sub" data-sed-menos-serie="' + i + '" role="button" tabindex="0" style="cursor:pointer;text-decoration:underline">togli l\'ultima serie</div>' : "") +
    "</div>"
  )).join("");

  const picker = stato.picker
    ? '<div class="card"><div class="ch"><b>Catalogo esercizi</b><span class="pill">' +
      (stato.ricerca ? cercaNelCatalogoB(stato.ricerca).length : CATALOGO_ESERCIZI_B.length) + ' voci</span></div>' +
      '<input class="in" data-sed-cerca placeholder="Cerca per nome o distretto" value="' + sc(stato.ricerca) + '" aria-label="Cerca esercizio">' +
      '<div class="sed-cat">' +
      cercaNelCatalogoB(stato.ricerca).slice(0, 40).map((v) =>
        '<button type="button" data-sed-scegli="' + sc(v.n) + '">' + sc(v.n) + ' <span style="color:var(--muted);font-weight:600">· ' + sc(v.g) + '</span></button>'
      ).join("") +
      '</div><div class="sub" data-sed-chiudi role="button" tabindex="0" style="cursor:pointer;text-decoration:underline">chiudi l\'elenco</div></div>'
    : "";

  let esito = "";
  if (stato.inCorso) esito = "Sto salvando nel cloud…";
  else if (stato.esito === "salvato") esito = "✓ Salvata · arriva al PC";
  else if (stato.esito === "errore") esito = "Non salvata: " + ((stato.errore && (stato.errore.message || stato.errore.code)) || "errore sconosciuto");
  else if (!quanteSerie) esito = "Aggiungi un esercizio e una serie: senza serie non c'è niente da salvare.";

  return (
    '<div class="card"><div class="ch"><b>Scheda del giorno</b><span class="pill ok">' +
    stato.esercizi.length + (stato.esercizi.length === 1 ? ' esercizio' : ' esercizi') + ' · ' + quanteSerie + ' serie</span></div>' +
    '<div class="sub">Il telefono non legge le schede dell\'account: qui non c\'è il prescritto, segni quello che fai davvero.</div>' +
    '<div class="chips" data-scelta>' + SCHEDE.map((s) => '<div data-sed-scheda="' + s + '" class="' + (stato.scheda === s ? "on" : "") + '">Scheda ' + s + '</div>').join("") + '</div>' +
    '<div class="weeks" data-scelta>' + SETTIMANE.map((n) => '<div data-sed-settimana="' + n + '" class="' + (stato.settimana === n ? "on" : "") + '">S' + n + '</div>').join("") + '</div>' +
    '<div class="sub">Data: ' + sc(stato.giorno) + '</div></div>' +
    carte + picker +
    '<button class="btn sec" data-sed-aggiungi>➕ Aggiungi esercizio</button>' +
    '<div class="fld"><label>Nota della seduta (facoltativa)</label><input class="in" data-sed-nota placeholder="es. spalle calde, buona energia" value="' + sc(stato.nota) + '" aria-label="Nota della seduta"></div>' +
    '<button class="btn" data-sed-salva' + (quanteSerie ? "" : ' disabled aria-disabled="true"') + '>' +
    (stato.inCorso ? "⏳ Salvo…" : stato.esito === "salvato" ? "✓ Salvata · arriva al PC" : "💾 Salva seduta") + '</button>' +
    '<div class="sub" data-sed-stato role="status">' + sc(esito) + '</div>'
  );
}

/* --- la colla: un solo disegno e un solo ascolto ------------------------ */
let agganciato = false;

function disegna() {
  const nodo = document.getElementById("editorSeduta");
  if (!nodo) return;
  nodo.innerHTML = html();
  const cerca = nodo.querySelector("[data-sed-cerca]");
  if (cerca && stato.picker) {
    cerca.focus();
    cerca.setSelectionRange(cerca.value.length, cerca.value.length);
  }
}

export function montaEditor(adesso) {
  if (typeof document === "undefined") return false;
  const nodo = document.getElementById("editorSeduta");
  if (!nodo) return false;
  const oggi = giornoLocale(adesso instanceof Date ? adesso : new Date());
  if (stato.giorno !== oggi) azzera(oggi);
  if (!stato.esercizi.length && !stato.esito) disegna();
  else disegna();
  if (agganciato) return true;
  agganciato = true;
  nodo.addEventListener("click", async (e) => {
    const t = e.target;
    if (!t || !t.closest) return;
    const piu = t.closest("[data-sed-piu]");
    const meno = t.closest("[data-sed-menos]");
    if (piu || meno) {
      const [i, s, campo] = (piu || meno).getAttribute(piu ? "data-sed-piu" : "data-sed-menos").split(":");
      cambia(Number(i), Number(s), campo, piu ? 1 : -1);
      stato.esito = null;
      disegna();
      return;
    }
    const togli = t.closest("[data-sed-togli]");
    if (togli) { togliEsercizio(Number(togli.getAttribute("data-sed-togli"))); disegna(); return; }
    const serie = t.closest("[data-sed-serie]");
    if (serie) { aggiungiSerie(Number(serie.getAttribute("data-sed-serie"))); stato.esito = null; disegna(); return; }
    const menoS = t.closest("[data-sed-menos-serie]");
    if (menoS) { togliSerie(Number(menoS.getAttribute("data-sed-menos-serie"))); disegna(); return; }
    const apri = t.closest("[data-sed-aggiungi]");
    if (apri) { stato.picker = true; disegna(); return; }
    const chiudi = t.closest("[data-sed-chiudi]");
    if (chiudi) { stato.picker = false; stato.ricerca = ""; disegna(); return; }
    const scegli = t.closest("[data-sed-scegli]");
    if (scegli) {
      aggiungiEsercizio(scegli.getAttribute("data-sed-scegli"));
      stato.picker = false;
      stato.ricerca = "";
      stato.esito = null;
      disegna();
      return;
    }
    const scheda = t.closest("[data-sed-scheda]");
    if (scheda) { stato.scheda = scheda.getAttribute("data-sed-scheda"); stato.esito = null; disegna(); return; }
    const sett = t.closest("[data-sed-settimana]");
    if (sett) { stato.settimana = Number(sett.getAttribute("data-sed-settimana")); stato.esito = null; disegna(); return; }
    const salvaBtn = t.closest("[data-sed-salva]");
    if (salvaBtn) {
      salvaBtn.disabled = true;
      const esito = await salva({ sdk: window.firebase, config: window.BD_B });
      disegna();
      if (!esito.ok) {
        const n = document.querySelector("[data-sed-stato]");
        if (n) n.textContent = "Non salvata: " + esito.motivo;
      }
      return;
    }
  });
  nodo.addEventListener("input", (e) => {
    const t = e.target;
    if (!t || !t.closest) return;
    if (t.hasAttribute("data-sed-cerca")) { stato.ricerca = t.value; disegna(); return; }
    if (t.hasAttribute("data-sed-nota")) { stato.nota = t.value; }
  });
  return true;
}

if (typeof globalThis !== "undefined") {
  globalThis.BD_SEDUTE = { montaEditor, html, salva, stato: statoCorrente, azzera, aggiungiEsercizio, aggiungiSerie, cambia, somma };
  if (globalThis.document && globalThis.document.getElementById("editorSeduta")) {
    try { montaEditor(); } catch (e) { /* la schermata resta com'è */ }
  }
}

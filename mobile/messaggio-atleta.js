/* Barbell Diva · telefono — il messaggio per l'atleta all'apertura (v2.05).
 *
 * Il PC scrive «Messaggio per l'atleta (all'apertura)» nella testata del
 * programma e lo pubblica in prescrizioniTelefono come `messaggioAtleta`.
 * Qui, la prima volta che si entra in Workout in quel giorno per quella
 * scheda/settimana, Diva Bot lo presenta in un popup: il messaggio della
 * coach è il protagonista, sotto una frase breve della Diva che ruota
 * (mai sempre la stessa) con la sua espressione.
 *
 * Regola anti-fastidio, dichiarata: una volta per giorno + programma +
 * scheda + settimana + testo del messaggio. Chiudere con la X o partire
 * con «Inizia» segna la vista; rientrare in Workout lo stesso giorno non
 * lo rimostra. Se la coach cambia il messaggio, il nuovo testo si rivede
 * (è un messaggio nuovo). Messaggio vuoto: nessun popup, nessun blocco.
 */

export const CHIAVE_VISTA = "bd-b.v1.messaggioAtletaVista";

/* Frasi brevi della Diva: ruotano in modo deterministico per giorno e
 * scheda, così non è sempre la stessa ma non cambia a ogni ridisegno. */
export const FRASI_DIVA = Object.freeze([
  { espressione: "happy", testo: "La coach ha parlato. Io ho già scaldato i motori 💜" },
  { espressione: "focus", testo: "Leggi bene, poi ferro. Una serie alla volta." },
  { espressione: "cele", testo: "Oggi si fa sul serio, diva. Io tifo da qui 🎉" },
  { espressione: "idle", testo: "Te lo consegno io, parola di Diva Bot." },
  { espressione: "happy", testo: "Messaggio ricevuto? Perfetto. Ora tocca a te ✨" },
  { espressione: "focus", testo: "Testa sulla scheda, cuore tranquillo. Via." },
  { espressione: "cele", testo: "La tua coach crede in te. Io pure, ovviamente 💪" },
  { espressione: "idle", testo: "Un promemoria dalla regia, poi si comincia." }
]);

function testo(v) {
  return v == null ? "" : String(v).trim();
}

/* Impronta corta e stabile del messaggio: se il testo cambia, cambia la
 * chiave di vista e il popup torna (una volta) col messaggio nuovo. */
export function improntaMessaggio(messaggio) {
  const s = testo(messaggio);
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return s.length.toString(36) + "-" + h.toString(36);
}

export function giornoLocale(data) {
  const d = data instanceof Date && !Number.isNaN(data.getTime()) ? data : new Date();
  const due = (n) => (n < 10 ? "0" : "") + n;
  return d.getFullYear() + "-" + due(d.getMonth() + 1) + "-" + due(d.getDate());
}

/* La chiave «già visto»: giorno + programma + scheda + settimana + testo. */
export function chiaveVista(opz) {
  const o = opz || {};
  const programma = o.programma && typeof o.programma === "object"
    ? testo(o.programma.id) || testo(o.programma.nome)
    : testo(o.programma);
  return [
    o.giorno || giornoLocale(o.adesso),
    programma || "programma",
    testo(o.scheda).toUpperCase() || "-",
    "S" + (Number(o.settimana) || 1),
    improntaMessaggio(o.messaggio)
  ].join("|");
}

export function fraseDiva(opz) {
  const o = opz || {};
  const seme = chiaveVista(o);
  let h = 0;
  for (let i = 0; i < seme.length; i++) h = ((h * 31) + seme.charCodeAt(i)) >>> 0;
  return FRASI_DIVA[h % FRASI_DIVA.length];
}

/* Decide se mostrare: messaggio presente e chiave non ancora vista. */
export function deveMostrare(opz, vistaSalvata) {
  const o = opz || {};
  if (!testo(o.messaggio)) return false;
  return chiaveVista(o) !== testo(vistaSalvata);
}

/* --- il popup vero ------------------------------------------------------- */

let mostrataInSessione = "";

function memoria(win) {
  try { return win && win.localStorage ? win.localStorage : null; } catch (e) { return null; }
}

export function chiudiPopup(doc) {
  const nodo = doc && doc.querySelector ? doc.querySelector("[data-messaggio-atleta]") : null;
  if (!nodo) return false;
  if (typeof nodo.__bdSegnaVista === "function") nodo.__bdSegnaVista();
  if (nodo.parentNode) nodo.parentNode.removeChild(nodo);
  return true;
}

/* Prova a mostrare il popup se siamo in Workout e c'è un messaggio nuovo.
 * Ritorna true solo se il popup è stato davvero messo a schermo. */
export function provaPopup(opz) {
  const o = opz || {};
  const win = o.finestra || (typeof window !== "undefined" ? window : null);
  const doc = o.documento || (win && win.document) || (typeof document !== "undefined" ? document : null);
  if (!o.daAvvia) return false;
  if (!win || !doc || !doc.body) return false;
  const T = win.BD_TELEFONO;
  if (!T || !T.DATI) return false;
  if (typeof T.vista === "function" && ["casa", "workout"].indexOf(T.vista()) < 0) return false;
  if (doc.querySelector("[data-messaggio-atleta]")) return false;

  const dati = T.DATI;
  const messaggio = testo(o.messaggio != null ? o.messaggio : dati.messaggioAtleta);
  const contesto = {
    messaggio,
    programma: dati.programma || null,
    scheda: (dati.allenamento && dati.allenamento.scheda) || "",
    settimana: (dati.allenamento && dati.allenamento.settimana) || 1,
    adesso: o.adesso
  };
  const chiave = chiaveVista(contesto);
  if (chiave === mostrataInSessione) return false;
  const store = o.memoria || memoria(win);
  let salvata = "";
  try { salvata = store ? store.getItem(CHIAVE_VISTA) || "" : ""; } catch (e) { salvata = ""; }
  if (!deveMostrare(contesto, salvata)) return false;

  const frase = fraseDiva(contesto);
  const segnaVista = () => {
    mostrataInSessione = chiave;
    try { if (store) store.setItem(CHIAVE_VISTA, chiave); } catch (e) { /* resta la memoria di sessione */ }
  };

  const velo = doc.createElement("div");
  velo.className = "mo mo-messaggio";
  velo.setAttribute("data-messaggio-atleta", "1");
  velo.setAttribute("role", "dialog");
  velo.setAttribute("aria-modal", "true");
  velo.setAttribute("aria-label", "Messaggio per te dalla coach");
  velo.__bdSegnaVista = segnaVista;

  const carta = doc.createElement("div");
  carta.className = "modal messaggio-atleta";

  const chiudi = doc.createElement("button");
  chiudi.type = "button";
  chiudi.className = "messaggio-x";
  chiudi.textContent = "✕";
  chiudi.setAttribute("aria-label", "Chiudi il messaggio");
  chiudi.addEventListener("click", () => { segnaVista(); chiudiPopup(doc); });
  carta.appendChild(chiudi);

  const testa = doc.createElement("div");
  testa.className = "messaggio-testa";
  const bot = doc.createElement("div");
  bot.className = "bot messaggio-bot";
  bot.setAttribute("data-espressione", frase.espressione);
  /* La figura è quella vera della Diva (telefono.js la esporta): stessa
   * robottina, stesse espressioni, niente disegno nuovo. */
  bot.innerHTML = typeof T.botDiva === "function" ? T.botDiva(frase.espressione) : "";
  const fumetto = doc.createElement("div");
  fumetto.className = "bubble messaggio-fumetto";
  fumetto.textContent = frase.testo;
  testa.appendChild(fumetto);
  testa.appendChild(bot);
  carta.appendChild(testa);

  const occhiello = doc.createElement("div");
  occhiello.className = "eyebrow";
  occhiello.textContent = "Messaggio per te · Scheda " + (testo(contesto.scheda).toUpperCase() || "—") +
    " · settimana " + (Number(contesto.settimana) || 1);
  carta.appendChild(occhiello);

  const corpo = doc.createElement("p");
  corpo.className = "messaggio-testo";
  /* textContent, mai innerHTML: il messaggio è testo della coach e deve
   * restare testo, anche se contiene < o >. */
  corpo.textContent = messaggio;
  carta.appendChild(corpo);

  const inizia = doc.createElement("button");
  inizia.type = "button";
  inizia.className = "btn messaggio-inizia";
  inizia.textContent = "▶ Inizia";
  inizia.addEventListener("click", () => {
    segnaVista();
    chiudiPopup(doc);
    if (typeof T.vai === "function") T.vai("live");
  });
  carta.appendChild(inizia);

  velo.appendChild(carta);
  /* Il popup vive in #strati come gli altri strati (feedback/fine): così
   * riempie il telefono senza banda e sta sopra la barra in basso. */
  const strati = doc.getElementById ? doc.getElementById("strati") : null;
  (strati || doc.body).appendChild(velo);
  mostrataInSessione = chiave;
  try { inizia.focus(); } catch (e) { /* il fuoco non è un blocco */ }
  return true;
}

if (typeof window !== "undefined") {
  window.BD_MESSAGGIO_ATLETA = { provaPopup, chiudiPopup, chiaveVista, fraseDiva, deveMostrare };
  /* Nessun popup all'apertura: lo chiede solo il tasto Avvia workout. */
}

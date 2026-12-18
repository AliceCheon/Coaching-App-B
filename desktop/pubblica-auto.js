/* Barbell Diva B — il PC aggiorna il telefono da solo (passo 76).
 *
 * Fino al passo 75 la scheda arrivava al telefono solo se Alice premeva
 * «Pubblica sul telefono» in Impostazioni. Adesso la pagina PC pubblica da
 * sé: all'avvio, appena la sessione è un account vero, e poi ogni volta che
 * cambia qualcosa di sostanziale (scheda o settimana, check-in, sedute nuove
 * dal telefono, pesata).
 *
 * Questo modulo NON scrive: la scrittura resta una sola, quella di
 * desktop/prescrivi-telefono.js in `prescrizioniTelefono/{codice}` con
 * `merge: true`. Qui c'è solo il quando: la sessione, gli eventi, il
 * debounce e la riga di stato della card.
 *
 * Tre regole che tengono il telefono leggibile e il conto basso:
 *   1. al massimo una scrittura ogni 60 secondi (debounce);
 *   2. niente scrittura se l'impronta dei numeri è quella di prima: prima si
 *      chiedono i numeri senza scrivere (`soloNumeri`), poi si confronta;
 *   3. un tentativo fallito non ferma la pagina e non svuota niente: si
 *      riprova al cambio successivo, e al massimo ogni 5 minuti se la pagina
 *      resta aperta.
 *
 * Silenzio quando non serve: senza codice del telefono, o con una sessione
 * anonima, non si scrive e non si mostra un errore all'avvio — solo la riga
 * di stato nella card.
 *
 * Nessun accesso: si ascolta `onAuthStateChanged` dell'app già accesa.
 */

export const OGNI_SCRITTURA = 2500;
export const RIPROVA_DOPO = 15000;
export const CHIAVE_STATO = "bd-b.v1.autopubblicazione.b2.12";
export const CONTROLLO_PERIODICO = 30000;

/* Gli eventi della pagina che contano come «è cambiato qualcosa». */
export const EVENTI = ["bd-settimana", "bd-sedute", "bd-checkin", "bd-pesata", "bd-programma", "bd-messaggio-atleta", "bd-numeri-pc"];

/* I campi che cambiano a ogni scrittura e non dicono niente sul contenuto:
 * se entrassero nell'impronta, ogni pubblicazione sembrerebbe una novità. */
const VOLATILI = ["aggiornato", "adesso", "pubblicatoIlClient"];

/* JSON con le chiavi in ordine: due numeri uguali danno la stessa stringa
 * anche se gli oggetti sono stati costruiti in ordine diverso. */
export function canonico(valore) {
  if (valore === null || valore === undefined) return "null";
  if (Array.isArray(valore)) return "[" + valore.map((v) => canonico(v)).join(",") + "]";
  if (typeof valore === "object") {
    const chiavi = Object.keys(valore).filter((k) => VOLATILI.indexOf(k) === -1).sort();
    const pezzi = [];
    for (let i = 0; i < chiavi.length; i++) {
      pezzi.push(JSON.stringify(chiavi[i]) + ":" + canonico(valore[chiavi[i]]));
    }
    return "{" + pezzi.join(",") + "}";
  }
  if (typeof valore === "number") return isFinite(valore) ? String(valore) : "null";
  if (typeof valore === "function") return "null";
  return JSON.stringify(valore);
}

/* L'impronta dei numeri: stabile finché il contenuto non cambia. Corta, così
 * non finisce a pesare nella memoria della pagina. `oggi` resta dentro: è una
 * data, non un orologio, e cambiare giorno è un cambio vero. */
export function improntaNumeri(numeri) {
  if (!numeri) return "";
  let testo = "";
  try { testo = canonico(numeri); } catch (e) { return ""; }
  let h = 5381;
  for (let i = 0; i < testo.length; i++) h = ((h * 33) ^ testo.charCodeAt(i)) >>> 0;
  return testo.length.toString(36) + "-" + h.toString(36);
}

const due = (n) => (n < 10 ? "0" : "") + n;

/* «22:41»: l'ora dell'ultima pubblicazione buona. */
export function testoOra(istante) {
  const d = new Date(istante == null ? Date.now() : istante);
  if (isNaN(d.getTime())) return "--:--";
  return due(d.getHours()) + ":" + due(d.getMinutes());
}

/* La riga di stato della card, una sola forma per ogni caso. */
const MESI_BREVI = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];
export function etichettaGiorno(istante, adesso) {
  const d = new Date(istante);
  if (isNaN(d.getTime())) return "";
  const ora = adesso ? new Date(adesso) : new Date();
  const stesso = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  if (stesso(d, ora)) return "oggi";
  const ieri = new Date(ora.getFullYear(), ora.getMonth(), ora.getDate() - 1);
  if (stesso(d, ieri)) return "ieri";
  return d.getDate() + " " + MESI_BREVI[d.getMonth()];
}

export function rigaStato(stato) {
  const s = stato || {};
  if (s.esito === "ok") return "✓ Sincronizzato col telefono · " + (s.giorno ? s.giorno + " " : "") + "alle " + (s.ora || "--:--") + (s.dettagli ? " · " + s.dettagli : "");
  if (s.esito === "sincronizzazione") return "… Sincronizzazione col telefono in corso";
  if (s.esito === "errore") return "⚠ Non sincronizzato: " + (s.motivo || "scrittura non riuscita") + " · riprovo da solo tra poco";
  if (s.motivo) return "In attesa di sincronizzazione: " + s.motivo;
  return "aspetto la scheda del programma…";
}

/* Il cuore: quando pubblicare. Tutto iniettabile (orologio, timer, sessione,
 * funzione che scrive) così le prove non toccano né rete né tempo vero. */
export function creaPubblicatore(opz) {
  const o = opz || {};
  const pubblica = o.pubblica || (async () => ({ ok: false, motivo: "nessuna funzione di scrittura" }));
  const pronto = o.pronto || (() => ({ ok: true }));
  const dati = o.dati || (() => null);
  const codice = o.codice || (() => "");
  const sessione = o.sessione || (() => ({ stato: "utente", uid: o.uid || "" }));
  const adesso = o.adesso || (() => Date.now());
  const pianificaGrezza = o.pianifica || ((fn, ms) => setTimeout(fn, ms));
  const pianifica = (fn, ms) => { const h = pianificaGrezza(fn, ms); if (h && typeof h.unref === "function") h.unref(); return h; };
  const controlloPeriodico = o.controlloPeriodico === 0 ? 0 : (Number(o.controlloPeriodico) > 0 ? Number(o.controlloPeriodico) : CONTROLLO_PERIODICO);
  const annulla = o.annulla || ((h) => clearTimeout(h));
  const avvisa = o.avvisa || (() => {});

  let ultimaImpronta = "";
  let ultimaVolta = 0;
  let ultimoTentativo = null;
  let inCorso = false;
  let coda = null;
  let attesaRiprova = null;
  let ultimoStato = { esito: "attesa", motivo: "aspetto la scheda del programma" };
  let tentativiFalliti = 0;
  let richiestaInAttesa = null;
  let controllo = null;
  let spento = false;
  const memoria = o.memoria || null;
  try {
    const salvato = memoria && JSON.parse(memoria.getItem(CHIAVE_STATO) || "null");
    if (salvato && salvato.impronta) { ultimaImpronta = salvato.impronta; ultimaVolta = Number(salvato.ultimaVolta) || 0; }
  } catch (e) {}
  function ricorda() { try { if (memoria) memoria.setItem(CHIAVE_STATO, JSON.stringify({ impronta: ultimaImpronta, ultimaVolta })); } catch (e) {} }

  function stato(nuovo) {
    ultimoStato = nuovo;
    try { avvisa(nuovo); } catch (e) { /* la card non ferma la pubblicazione */ }
    return nuovo;
  }

  /* Dopo un tentativo fallito: un altro giro fra cinque minuti, uno solo per
   * volta, e smette appena una scrittura riesce. */
  function programmaRiprova() {
    if (spento || attesaRiprova != null) return;
    attesaRiprova = pianifica(() => {
      attesaRiprova = null;
      lavora("riprova");
    }, Math.min(RIPROVA_DOPO * Math.pow(2, Math.min(tentativiFalliti - 1, 4)), 5 * 60 * 1000));
  }

  async function lavora(motivo) {
    if (spento) return { ok: false, motivo: "spento" };
    if (inCorso) { richiestaInAttesa = motivo || "modifica"; return { ok: false, motivo: "in corso" }; }
    inCorso = true;
    try {
      const c = String(codice() || "").trim();
      const d = dati();
      const s = sessione() || {};
      if (s.stato !== "utente" || !s.uid) {
        const uscita = stato({ esito: "attesa", motivo: "aspetto l'account del PC" });
        programmaRiprova();
        return uscita;
      }
      const p = pronto(d, c, s.uid);
      if (!p || !p.ok) {
        const uscita = stato({ esito: "attesa", motivo: (p && p.motivo) || "aspetto i dati del programma" });
        programmaRiprova();
        return uscita;
      }
      ultimoTentativo = adesso();
      stato({ esito: "sincronizzazione", motivo: motivo });
      /* 1. i numeri, senza scrivere */
      const prova = await pubblica({ codice: c, dati: d, uid: s.uid, sdk: o.sdk || (o.finestra && o.finestra.firebase), finestra: o.finestra, build: o.build || (o.finestra && o.finestra.BD_B && o.finestra.BD_B.build), soloNumeri: true });
      if (!prova || !prova.ok) throw new Error((prova && prova.motivo) || "numeri non calcolati");
      /* Fase 2 — l'impronta copre tutto il contenuto pubblicato
       * (scheda, settimana, esercizi, schede e numeri), non solo i numeri. */
      const impronta = improntaNumeri({ contenuto: prova.contenuto || prova.numeri, destinazioni: [c, s.uid].filter(Boolean).sort() });
      if (impronta && impronta === ultimaImpronta) {
        /* Stessi numeri di prima: niente scrittura, la card dice quando è
         * stata l'ultima volta. */
        return stato({ esito: "ok", ora: testoOra(ultimaVolta), giorno: etichettaGiorno(ultimaVolta, adesso()), identico: true, motivo: motivo });
      }
      /* 2. la scrittura vera, con i numeri già calcolati (niente seconda
       * lettura dei check-in). */
      const esito = await pubblica({ codice: c, dati: d, uid: s.uid, sdk: o.sdk || (o.finestra && o.finestra.firebase), finestra: o.finestra, build: o.build || (o.finestra && o.finestra.BD_B && o.finestra.BD_B.build), numeriPronti: prova.numeri });
      if (!esito || !esito.ok) throw new Error((esito && esito.motivo) || "scrittura non riuscita");
      ultimaImpronta = impronta;
      ultimaVolta = adesso();
      tentativiFalliti = 0;
      ricorda();
      if (attesaRiprova != null) { annulla(attesaRiprova); attesaRiprova = null; }
      const verificate = (esito.esitiDestinazioni || []).filter((x)=>x.ok).map((x)=>x.tipo);
      const fatte = esito.diagnostica && esito.diagnostica.settimaneFatte ? Object.keys(esito.diagnostica.settimaneFatte).sort().map((k)=>k+" S"+esito.diagnostica.settimaneFatte[k].join("/S")).join(" · ") : "";
      return stato({ esito: "ok", ora: testoOra(ultimaVolta), giorno: etichettaGiorno(ultimaVolta, adesso()), motivo: motivo,
        dettagli: [verificate.length ? "verificato: "+verificate.join("+") : "", fatte ? "fatte "+fatte : "progresso vuoto", esito.diagnostica && esito.diagnostica.buildPc ? "build PC "+esito.diagnostica.buildPc : ""].filter(Boolean).join(" · ") });
    } catch (e) {
      tentativiFalliti += 1;
      const motivo2 = (e && (e.message || e.code)) || "scrittura non riuscita";
      const uscita = stato({ esito: "errore", motivo: motivo2 });
      programmaRiprova();
      return uscita;
    } finally {
      inCorso = false;
      if (richiestaInAttesa) { const m = richiestaInAttesa; richiestaInAttesa = null; chiedi(m); }
    }
  }

  /* Una richiesta di pubblicazione, con il freno dei 60 secondi: se siamo
   * dentro la finestra, si mette in coda una sola volta invece di scrivere. */
  function chiedi(motivo) {
    if (spento) return undefined;
    if (attesaRiprova != null) { annulla(attesaRiprova); attesaRiprova = null; }
    if (inCorso) { richiestaInAttesa = motivo || "modifica"; return undefined; }
    if (ultimoTentativo == null) return lavora(motivo);
    if (coda != null) annulla(coda);
    stato({ esito: "sincronizzazione", motivo: motivo });
    coda = pianifica(() => { coda = null; lavora(motivo || "modifica"); }, OGNI_SCRITTURA);
    return undefined;
  }

  /* Il tasto «Ripubblica ora» scrive lui: qui si prende buona la sua
   * impronta, così l'evento successivo non riscrive gli stessi numeri. */
  function segnata(numeri, destinazioni) {
    const i = improntaNumeri(destinazioni && destinazioni.length ? { contenuto: numeri, destinazioni: destinazioni.filter(Boolean).sort() } : numeri);
    if (i) ultimaImpronta = i;
    ultimaVolta = adesso();
    tentativiFalliti = 0;
    ricorda();
    if (attesaRiprova != null) { annulla(attesaRiprova); attesaRiprova = null; }
  }

  function spegni() {
    spento = true;
    if (coda != null) { annulla(coda); coda = null; }
    if (attesaRiprova != null) { annulla(attesaRiprova); attesaRiprova = null; }
    if (controllo != null) { annulla(controllo); controllo = null; }
  }
  if (controlloPeriodico > 0) {
    const giro = () => { if (spento) return; chiedi("controllo periodico"); controllo = pianifica(giro, controlloPeriodico); };
    controllo = pianifica(giro, controlloPeriodico);
  }

  return { chiedi: chiedi, lavora: lavora, segnata: segnata, spegni: spegni, stato: () => ultimoStato };
}

/* La card in Impostazioni: aspetta il primo `onAuthStateChanged` con un utente
 * vero, poi pubblica, e da lì ascolta gli eventi della pagina. La riga
 * `#st-prescrivi-auto` racconta com'è andata; il tasto resta per forzare. */
export function monta(opz) {
  const o = opz || {};
  const doc = o.documento || (typeof document !== "undefined" ? document : null);
  const win = o.finestra || (typeof window !== "undefined" ? window : null);
  if (!doc || !win) return null;

  const riga = doc.querySelector("#st-prescrivi-auto");
  const tasto = o.tasto || doc.querySelector("#st-prescrivi");
  let uid = "";
  let stato = "attesa";

  function dipingi(s) {
    if (riga) {
      riga.textContent = rigaStato(s);
      riga.setAttribute("data-esito", s.esito === "ok" ? "ok" : s.esito === "errore" ? "errore" : "avviso");
    }
    if (tasto && s.esito === "ok") tasto.textContent = "Ripubblica ora";
    try { if (typeof o.onStato === "function") o.onStato(s); } catch (e) {}
  }

  const pubb = creaPubblicatore({
    sdk: o.sdk,
    finestra: win,
    build: o.build,
    pubblica: o.pubblica,
    pronto: o.pronto,
    dati: o.dati || (() => win.BD_SETTIMANA),
    codice: o.codice,
    sessione: () => ({ stato: stato, uid: uid }),
    adesso: o.adesso,
    pianifica: o.pianifica,
    annulla: o.annulla,
    controlloPeriodico: o.controlloPeriodico,
    avvisa: dipingi,
    memoria: o.memoria || (() => { try { return win.localStorage; } catch (e) { return null; } })()
  });

  dipingi({ esito: "attesa", motivo: "aspetto la scheda del programma" });

  /* La sessione: solo ascolto. Un utente vero fa partire la prima
   * pubblicazione; anonimo o assente non scrivono e non protestano.
   * Questo modulo parte PRIMA di app-v31.js, che accende l'app Firebase
   * "B": al primo giro l'app può non esistere ancora. Senza riprovare,
   * nessuno ascoltava la sessione e la riga restava «non aggiornato:
   * aspetto l'account del PC» anche con Alice entrata con Google. */
  let ascoltando = false;
  const agganciaSessione = () => {
    if (ascoltando) return true;
    const sdkOra = o.sdk || win.firebase;
    const app = o.app || (sdkOra && Array.isArray(sdkOra.apps)
      ? sdkOra.apps.filter((a) => a && a.name === "B")[0] || null
      : null);
    const auth = o.auth || (app && typeof app.auth === "function" ? app.auth() : null);
    if (!auth || typeof auth.onAuthStateChanged !== "function") return false;
    try {
      auth.onAuthStateChanged((utente) => {
        if (utente && utente.isAnonymous !== true) {
          uid = String(utente.uid || "");
          stato = uid ? "utente" : "assente";
          if (uid) pubb.chiedi("avvio");
        } else {
          uid = "";
          stato = utente ? "anonimo" : "assente";
        }
      });
      ascoltando = true;
      if (auth.currentUser && auth.currentUser.isAnonymous !== true && auth.currentUser.uid) {
        uid = String(auth.currentUser.uid); stato = "utente"; pubb.chiedi("avvio");
      }
      return true;
    } catch (e) { return false; /* senza ascolto resta la sola riga di stato */ }
  };
  if (!agganciaSessione()) {
    dipingi({ esito: "attesa", motivo: "aspetto che l'app del PC si accenda" });
    const riprova = setInterval(() => {
      if (agganciaSessione()) clearInterval(riprova);
    }, 250);
  }

  EVENTI.forEach((nome) => {
    try { win.addEventListener(nome, () => pubb.chiedi(nome)); } catch (e) { /* niente */ }
  });
  try { win.addEventListener("focus", () => pubb.chiedi("focus")); } catch (e) {}
  try { win.addEventListener("online", () => pubb.chiedi("online")); } catch (e) {}
  try { doc.addEventListener("visibilitychange", () => { if (!doc.hidden) pubb.chiedi("visibile"); }); } catch (e) {}

  return pubb;
}

if (typeof document !== "undefined" && typeof window !== "undefined") {
  window.BD_PUBBLICA_AUTO = { monta, creaPubblicatore, improntaNumeri, rigaStato, canonico };
}

/* Barbell Diva B — il telefono salva la seduta, davvero (passo 73).
 *
 * Fino al passo 72 il tasto «Salva allenamento» chiamava `salvaFinto`: un
 * messaggio e niente scritto. Qui c'è il salvataggio vero:
 *
 *   seduteTelefono/{uid}/sedute/{AAAA-MM-GG-scheda}   con merge: true
 *
 * dentro: data, sessionCode (la scheda in corso), week (la settimana in corso),
 * gli esercizi con le serie scritte nella Live (kg e ripetizioni), la fonte
 * «telefono» e l'ora del salvataggio. Riaprire la Live e risalvare lo stesso
 * giorno aggiorna la stessa riga: `merge` non crea doppioni.
 *
 * La sessione anonima e la connessione sono quelle di mobile/sync.js: qui non
 * c'è nessun initializeApp, nessun signIn, nessun secondo accesso. Il modulo
 * lo chiama da window.BD_SYNC, come fa già mobile/prescrizione.js.
 *
 * Se la Live è vuota non si scrive niente e il tasto lo dice. Se la scrittura
 * fallisce il messaggio porta il motivo vero e la griglia non si muove:
 * l'evento `bd-seduta-salvata` parte SOLO con esito ok.
 */

import { codiceCorto } from "../comune/checkin-telefono.js";

const COLLEZIONE = "seduteTelefono";
const SOTTO = "sedute";
const BLOCCO_NOME = { Serie: "serie", "Top Set": "top_set", "Back Off": "back_off" };

/* Il nome dell'esercizio di un blocco. Passo 77: il blocco si chiama «Serie» e
 * il nome vero sta in `data-esercizio`; i blocchi vecchi hanno l'h4. */
export function nomeBlocco(bl) {
  const d = (bl && bl.dataset) || {};
  const proprio = String(d.esercizio || "").trim();
  if (proprio) return proprio;
  const h4 = ((bl && bl.querySelector && bl.querySelector("h4")) || {}).textContent;
  return String(h4 || "").trim() || String(d.blocco || "esercizio");
}

/* «62,5» → 62.5 · «» → null · «abc» → null. Un numero che non c'è non diventa 0. */
export function numero(v) {
  const s = String(v == null ? "" : v).trim().replace(",", ".");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? n : null;
}

const due = (n) => (n < 10 ? "0" : "") + n;

export function giornoLocale(d) {
  const x = d instanceof Date ? d : new Date();
  return x.getFullYear() + "-" + due(x.getMonth() + 1) + "-" + due(x.getDate());
}

export function oraBreve(d) {
  const x = d instanceof Date ? d : new Date();
  return due(x.getHours()) + ":" + due(x.getMinutes());
}

/* L'id del documento: giorno + scheda, es. 2026-12-01-C. Due sedute della stessa
 * scheda nello stesso giorno sono la stessa riga (merge), non due. */
export function idSeduta(giorno, scheda) {
  const g = String(giorno || "");
  const s = String(scheda || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(g)) throw new Error("giorno non valido: " + g);
  if (!/^[A-Za-z]$/.test(s)) throw new Error("scheda non leggibile: " + s);
  return g + "-" + s;
}

/* Il percorso completo, in pezzi: seduteTelefono / uid / sedute / id. */
export function percorsoSeduta(uid, giorno, scheda) {
  if (!uid) throw new Error("manca lo uid del telefono");
  return [COLLEZIONE, String(uid), SOTTO, idSeduta(giorno, scheda)];
}

/* Il quaderno delle serie scritte: la Live si ridisegna a ogni schermata, e
 * quando arrivi su «Salva» gli input non ci sono più. Qui restano i numeri
 * digitati, nome del blocco + numero di serie. */
export function creaQuaderno(doc) {
  const valori = new Map();
  function metti(e) {
    const t = e && e.target;
    if (!t || typeof t.matches !== "function" || !t.matches("[data-ls]")) return;
    const bl = t.closest ? t.closest(".setblk") : null;
    if (!bl) return;
    const nome = nomeBlocco(bl);
    if (!nome) return;
    const righe = Array.from(bl.querySelectorAll(".sr"));
    const n = righe.indexOf(t.closest(".sr")) + 1;
    if (!(n > 0)) return;
    if (!valori.has(nome)) valori.set(nome, new Map());
    const serie = valori.get(nome);
    if (!serie.has(n)) serie.set(n, {});
    const v = serie.get(n);
    if (t.dataset.ls === "kg") v.kg = t.value;
    else if (t.dataset.ls === "rip") v.rip = t.value;
    else if (t.dataset.ls === "rpe") v.rpe = t.value;
    else if (t.dataset.ls === "rir") v.rir = t.value;
    else return;
  }
  function spegni() {
    if (doc && doc.removeEventListener) {
      doc.removeEventListener("input", metti, true);
      doc.removeEventListener("change", metti, true);
    }
  }
  if (doc && doc.addEventListener) {
    doc.addEventListener("input", metti, true);
    doc.addEventListener("change", metti, true);
  }
  return { valori, metti, spegni, svuota: () => valori.clear() };
}

const primo = (a, b) => {
  const x = numero(a);
  return x != null ? x : numero(b);
};

/* Cosa c'è nella seduta, letto dalla pagina (se la Live è aperta) e dal
 * quaderno (se sei già su «Salva»). Null se non c'è nemmeno una serie. */
export function leggiSeduta(doc, quaderno, sessione) {
  const Q = (quaderno && quaderno.valori) || new Map();
  /* Passo 77 — le note scritte nel recupero viaggiano con la seduta. */
  const note = new Map();
  const se = sessione && Array.isArray(sessione.esercizi) ? sessione.esercizi : [];
  se.forEach((e) => {
    const n = String((e && e.nome) || "").trim();
    const testo = String((e && e.nota) || "").trim();
    if (n && testo) note.set(n, testo);
  });
  const conNota = (voce) => {
    const nt = note.get(voce.name);
    if (nt) voce.nota = nt;
    return voce;
  };
  const esercizi = [];
  const fatti = new Set();
  const blocchi = doc && doc.querySelectorAll ? Array.from(doc.querySelectorAll(".setblk")) : [];

  blocchi.forEach((bl) => {
    const nome = nomeBlocco(bl);
    fatti.add(nome);
    const serie = [];
    Array.from(bl.querySelectorAll(".sr")).forEach((r, i) => {
      const kgIn = r.querySelector('[data-ls="kg"]');
      const ripIn = r.querySelector('[data-ls="rip"]');
      const rpeIn = r.querySelector('[data-ls="rpe"]');
      const rirIn = r.querySelector('[data-ls="rir"]');
      const dalQ = (Q.get(nome) || new Map()).get(i + 1) || {};
      const kg = primo(kgIn && kgIn.value, dalQ.kg);
      const rip = primo(ripIn && ripIn.value, dalQ.rip);
      /* Passo 83 — RPE e RIR della serie, se scritti: entrano nello stesso set. */
      const rpe = primo(rpeIn && rpeIn.value, dalQ.rpe);
      const rir = primo(rirIn && rirIn.value, dalQ.rir);
      if (kg != null || rip != null || rpe != null || rir != null) {
        const voce = { set: i + 1, kg: kg, reps: rip };
        if (rpe != null) voce.rpe = rpe;
        if (rir != null) voce.rir = rir;
        serie.push(voce);
      }
    });
    if (serie.length) esercizi.push(conNota({ name: nome, block: BLOCCO_NOME[nome] || (bl.dataset.blocco || ""), sets: serie }));
  });

  /* i blocchi che la pagina non ha più (schermata «Salva») vengono dal quaderno */
  Q.forEach((serieQ, nome) => {
    if (fatti.has(nome)) return;
    const serie = [];
    Array.from(serieQ.keys()).sort((a, b) => a - b).forEach((n) => {
      const v = serieQ.get(n) || {};
      const kg = numero(v.kg);
      const rip = numero(v.rip);
      const rpe = numero(v.rpe);
      const rir = numero(v.rir);
      if (kg != null || rip != null || rpe != null || rir != null) {
        const voce = { set: n, kg: kg, reps: rip };
        if (rpe != null) voce.rpe = rpe;
        if (rir != null) voce.rir = rir;
        serie.push(voce);
      }
    });
    if (serie.length) esercizi.push(conNota({ name: nome, block: BLOCCO_NOME[nome] || "", sets: serie }));
  });

  if (!esercizi.length) return null;
  const serie = esercizi.reduce((a, e) => a + e.sets.length, 0);
  return { exercises: esercizi, serie: serie };
}

/* Il documento scritto nel cloud: la forma che il PC leggerà. */
export function documentoSeduta(o) {
  const x = o || {};
  const lettura = x.lettura;
  if (!lettura || !Array.isArray(lettura.exercises) || !lettura.exercises.length) return null;
  const giorno = String(x.giorno || "");
  const scheda = String(x.scheda || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(giorno)) throw new Error("giorno non valido");
  if (!/^[A-Za-z]$/.test(scheda)) throw new Error("scheda non leggibile: la Live non dice quale scheda stai facendo");
  const n = Number(x.settimana);
  return {
    data: giorno,
    sessionCode: scheda,
    week: Number.isInteger(n) && n >= 1 ? n : null,
    fonte: "telefono",
    source: "telefono",
    status: "completed",
    completedAt: new Date().toISOString(),
    ora: x.ora || null,
    exercises: lettura.exercises,
    serie: lettura.serie || 0,
    uid: x.uid || null
  };
}

/* set(..., { merge: true }) su seduteTelefono/{uid}/sedute/{giorno-scheda}. */
export async function salvaSeduta(o) {
  const x = o || {};
  if (!x.db || !x.uid) throw new Error("connessione al cloud non pronta");
  const riga = documentoSeduta(x);
  if (!riga) throw new Error("niente da salvare");
  const id = idSeduta(riga.data, riga.sessionCode);
  const FV = x.sdk && x.sdk.firestore && x.sdk.firestore.FieldValue;
  const aggiornato = FV && typeof FV.serverTimestamp === "function" ? FV.serverTimestamp() : new Date();
  const scritto = Object.assign({}, riga, { aggiornato: aggiornato });
  await x.db.collection(COLLEZIONE).doc(String(x.uid)).collection(SOTTO).doc(id).set(scritto, { merge: true });
  return { id: id, riga: scritto, percorso: percorsoSeduta(x.uid, riga.data, riga.sessionCode).join("/") };
}

/* Passo 74 — il biglietto sulla porta: `seduteTelefono/{uid}` = { codice,
 * aggiornato, uid }. Serve solo a farsi trovare: il PC conosce il codice di 8
 * caratteri, non lo uid, e senza questo documento non saprebbe dove guardare.
 * Niente dato personale in più: il codice sono le prime 8 cifre dello uid che
 * il telefono mostra già in «Dati sul PC». merge: true, così il documento non
 * porta via altro. */
export async function scriviBiglietto(o) {
  const x = o || {};
  if (!x.db || !x.uid) throw new Error("connessione al cloud non pronta");
  const FV = x.sdk && x.sdk.firestore && x.sdk.firestore.FieldValue;
  const aggiornato = FV && typeof FV.serverTimestamp === "function" ? FV.serverTimestamp() : new Date();
  const biglietto = { codice: codiceCorto(x.uid), aggiornato: aggiornato, uid: String(x.uid) };
  await x.db.collection(COLLEZIONE).doc(String(x.uid)).set(biglietto, { merge: true });
  return biglietto;
}

/* Alla prima apertura, se l'app è accoppiata (c'è BD_TELEFONO), il biglietto
 * si scrive lo stesso: un telefono che non ha ancora salvato niente deve
 * comunque sapersi trovare. Una volta sola per apertura, e se fallisce non
 * succede niente: si riprova al primo salvataggio. */
export function firmaTelefono(o) {
  const x = o || {};
  const W = x.finestra || globalThis;
  const T = W && W.BD_TELEFONO;
  if (!T || !T.DATI) return Promise.resolve(null);
  const S = W && W.BD_SYNC;
  if (!S || typeof S.collega !== "function") return Promise.resolve(null);
  return S.collega(x.sdk || W.firebase, x.config || W.BD_B)
    .then((c) => scriviBiglietto({ sdk: x.sdk || W.firebase, db: c.db, uid: c.uid }))
    .catch(() => null);
}

/* La colla della schermata: un salvataggio per la pagina del telefono. */
export function creaSalvataggio(o) {
  const x = o || {};
  const W = x.finestra || globalThis;
  const doc = x.documento || (W && W.document) || null;
  const adesso = typeof x.adesso === "function" ? x.adesso : () => new Date();
  const quaderno = creaQuaderno(doc);
  const stato = { inCorso: false, esito: null, errore: null, ultimo: null };

  const nodoStato = () => (doc ? doc.querySelector("[data-seduta-stato]") : null);
  const bottone = () => (doc ? doc.querySelector("[data-seduta-salva]") : null);
  function dice(testo) {
    const n = nodoStato();
    if (n) n.textContent = testo;
  }
  function dati() {
    const T = W && W.BD_TELEFONO;
    return (T && T.DATI) || {};
  }

  /* la data del salvataggio: quella del campo «Quando», se c'è, altrimenti adesso */
  function quando() {
    const i = doc ? doc.querySelector("#allQuando") : null;
    const v = i && String(i.value || "").trim();
    const d = v ? new Date(v) : adesso();
    return isNaN(d.getTime()) ? adesso() : d;
  }

  async function salva() {
    if (stato.inCorso) return { ok: false, motivo: "in corso" };
    const al = (dati() || {}).allenamento || {};
    const se = (W && W.BD_SESSIONE && typeof W.BD_SESSIONE.snapshot === "function") ? W.BD_SESSIONE.snapshot() : null;
    const lettura = leggiSeduta(doc, quaderno, se);
    if (!lettura) {
      const m = "niente da salvare: scrivi almeno una serie nella Live";
      dice(m);
      stato.esito = "vuota";
      return { ok: false, motivo: "niente da salvare" };
    }
    const b = bottone();
    const etichetta = b ? b.textContent : "";
    stato.inCorso = true;
    if (b) {
      b.disabled = true;
      b.textContent = "⏳ Salvo…";
    }
    dice("Sto scrivendo la seduta nel cloud…");
    const d = quando();
    const giorno = giornoLocale(d);
    const ora = oraBreve(d);
    try {
      const S = W && W.BD_SYNC;
      if (!S || typeof S.collega !== "function") throw new Error("modulo di sincronizzazione non caricato nella pagina");
      const c = await S.collega(x.sdk || W.firebase, x.config || W.BD_B);
      const esito = await salvaSeduta({
        sdk: x.sdk || W.firebase,
        db: c.db,
        uid: c.uid,
        lettura: lettura,
        giorno: giorno,
        ora: ora,
        scheda: al.scheda,
        settimana: al.settimana
      });
      /* Passo 74 — il biglietto: il PC cerca questo telefono dal suo codice.
       * Se non riesce, la seduta è salvata lo stesso: il biglietto serve solo
       * a farsi trovare, e non si annulla un allenamento per tre campi. */
      try {
        await scriviBiglietto({ sdk: x.sdk || W.firebase, db: c.db, uid: c.uid });
      } catch (e) { /* si riprova al prossimo salvataggio */ }
      const evento = {
        ok: true,
        codice: String(al.scheda || ""),
        settimana: Number(al.settimana),
        data: giorno,
        ora: ora,
        id: esito.id,
        esercizi: lettura.exercises.length,
        serie: lettura.serie
      };
      stato.inCorso = false;
      stato.esito = "salvato";
      stato.errore = null;
      stato.ultimo = evento;
      dice("✓ Seduta di " + giorno + " salvata alle " + ora + " · " + evento.esercizi + (evento.esercizi === 1 ? " esercizio" : " esercizi") + ". Il PC la legge appena apri il Logbook.");
      /* la griglia si muove solo qui, dopo l'esito vero */
      if (W && typeof W.dispatchEvent === "function" && typeof W.CustomEvent === "function") {
        W.dispatchEvent(new W.CustomEvent("bd-seduta-salvata", { detail: evento }));
      }
      return evento;
    } catch (e) {
      const msg = (e && (e.message || e.code)) || "errore sconosciuto";
      stato.inCorso = false;
      stato.esito = "errore";
      stato.errore = e;
      stato.ultimo = null;
      dice("Non salvata: " + msg);
      return { ok: false, motivo: msg };
    } finally {
      if (b) {
        b.disabled = false;
        b.textContent = etichetta || "Salva allenamento";
      }
    }
  }

  async function salvaFeedback(o) {
    const x=o||{}; const ultimo=stato.ultimo;
    if(!ultimo||!ultimo.id)return {ok:false,motivo:"seduta non ancora salvata"};
    try{
      const S=W&&W.BD_SYNC; if(!S||typeof S.collega!=="function")throw new Error("modulo di sincronizzazione non caricato");
      const c=await S.collega(x.sdk||W.firebase,x.config||W.BD_B);
      const FV=(x.sdk||W.firebase)&& (x.sdk||W.firebase).firestore && (x.sdk||W.firebase).firestore.FieldValue;
      const patch={feedback:x.feedback||{},notaSeduta:x.nota||null,inizio:x.inizio||null,fine:x.fine||null,durataMinuti:Number(x.durataMinuti)>0?Math.round(Number(x.durataMinuti)):null,totalDurationSeconds:Number(x.durataMinuti)>0?Math.round(Number(x.durataMinuti)*60):null,aggiornato:FV&&FV.serverTimestamp?FV.serverTimestamp():new Date()};
      await c.db.collection(COLLEZIONE).doc(String(c.uid)).collection(SOTTO).doc(ultimo.id).set(patch,{merge:true});
      stato.feedback=patch; return {ok:true,id:ultimo.id,durataMinuti:patch.durataMinuti};
    }catch(e){return {ok:false,motivo:(e&&(e.message||e.code))||"errore sconosciuto"};}
  }
  return { salva: salva, salvaFeedback: salvaFeedback, quaderno: quaderno, stato: stato, leggi: () => leggiSeduta(doc, quaderno), quando: quando, svuotaQuaderno: () => quaderno.svuota() };
}

/* --- presa unica per la pagina del telefono ------------------------------- */
let corrente = null;

export function monta(o) {
  const opz = o || {};
  const W = opz.finestra || globalThis;
  const doc = opz.documento || (W && W.document) || null;
  if (!doc) return null;
  corrente = creaSalvataggio({ documento: doc, finestra: W, sdk: opz.sdk, config: opz.config, adesso: opz.adesso });
  return corrente;
}

export function salvaFeedback(o) { if(!corrente)monta({}); return corrente?corrente.salvaFeedback(o):Promise.resolve({ok:false,motivo:"nessuna seduta"}); }
export function salva() {
  if (!corrente) monta({});
  return corrente ? corrente.salva() : Promise.resolve({ ok: false, motivo: "nessuna seduta in questa schermata" });
}

if (typeof globalThis !== "undefined") {
  globalThis.BD_SEDUTE = { monta, salva, salvaFeedback, leggi: () => corrente ? corrente.leggi() : null, svuotaQuaderno: () => corrente && corrente.svuotaQuaderno(), scriviBiglietto, firmaTelefono, leggiSeduta, nomeBlocco, documentoSeduta, salvaSeduta, percorsoSeduta, idSeduta, creaQuaderno, numero, COLLEZIONE, stato: () => (corrente ? corrente.stato : null) };
  /* il quaderno deve ascoltare da subito: le serie si scrivono nella Live,
   * il salvataggio arriva dopo, su un'altra schermata. */
  if (globalThis.document && globalThis.document.addEventListener && globalThis.BD_TELEFONO) {
    try { monta({ documento: globalThis.document, finestra: globalThis }); } catch (e) { /* la schermata resta com'è */ }
    /* Passo 74: appena l'app si apre, il biglietto per il PC. */
    try { firmaTelefono({ finestra: globalThis }); } catch (e) { /* si riprova al salvataggio */ }
  }
}

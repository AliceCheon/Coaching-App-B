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
  return g + "-" + s.toUpperCase();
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
/* Riempie i buchi di una serie con quelli di un'altra voce dello stesso
 * esercizio: chi c'era prima vince (pagina > quaderno > sessione). */
function unisciSerieSeduta(dest, voce) {
  if (!dest || !voce) return dest;
  if (dest.kg == null && voce.kg != null) dest.kg = voce.kg;
  if (dest.reps == null && voce.reps != null) dest.reps = voce.reps;
  if (dest.rpe == null && voce.rpe != null) dest.rpe = voce.rpe;
  if (dest.rir == null && voce.rir != null) dest.rir = voce.rir;
  if (voce.fatto) dest.fatto = true;
  return dest;
}

/* v2.100 — un esercizio una volta sola. Le tre fonti (pagina, quaderno,
 * sessione) parlano dello stesso esercizio; prima il quaderno aggiungeva la
 * voce ma non la segnava tra i «fatti», così lo snapshot la rimetteva dentro
 * e nella seduta salvata comparivano esercizi doppi. Qui si tiene la prima
 * voce e si fondono per numero di serie quelle delle altre fonti. */
export function unisciEserciziDoppi(esercizi) {
  const lista = Array.isArray(esercizi) ? esercizi : [];
  const mappa = new Map();
  const ordine = [];
  const chiave = (n) => String(n == null ? "" : n).trim().toLowerCase();
  lista.forEach((e) => {
    if (!e || typeof e !== "object") return;
    const nome = String(e.name || e.nome || e.esercizio || "").trim();
    if (!nome) return;
    const k = chiave(nome);
    let voce = mappa.get(k);
    if (!voce) {
      voce = { name: nome, block: String(e.block != null ? e.block : (e.blocco != null ? e.blocco : "")), nota: "", sets: [] };
      mappa.set(k, voce);
      ordine.push(voce);
    } else if (!voce.block && (e.block || e.blocco)) {
      voce.block = String(e.block || e.blocco);
    }
    const nt = String(e.nota || e.note || e.userNote || "").trim();
    if (nt && !voce.nota) voce.nota = nt;
    const sets = Array.isArray(e.sets) ? e.sets : (Array.isArray(e.serie) ? e.serie : []);
    sets.forEach((s, i) => {
      if (!s || typeof s !== "object") return;
      const n = Number(s.set) > 0 ? Math.round(Number(s.set)) : i + 1;
      const kg = numero(s.kg);
      const rip = numero(s.reps != null ? s.reps : (s.rip != null ? s.rip : s.rep));
      const rpe = numero(s.rpe);
      const rir = numero(s.rir);
      const fatto = !!(s.fatto || s.done);
      if (kg == null && rip == null && rpe == null && rir == null && !fatto) return;
      const gia = voce.sets.find((x) => x.set === n);
      if (gia) { unisciSerieSeduta(gia, { kg: kg, reps: rip, rpe: rpe, rir: rir, fatto: fatto }); return; }
      const nuova = { set: n, kg: kg, reps: rip };
      if (rpe != null) nuova.rpe = rpe;
      if (rir != null) nuova.rir = rir;
      if (fatto) nuova.fatto = true;
      voce.sets.push(nuova);
    });
  });
  return ordine.map((v) => {
    v.sets.sort((x, y) => x.set - y.set);
    const voce = { name: v.name, block: v.block, sets: v.sets };
    if (v.nota) voce.nota = v.nota;
    return voce;
  }).filter((e) => e.sets.length || e.nota);
}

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
  /* nome (minuscolo) → indice della voce in `esercizi`: un nome, una voce. */
  const fatti = new Map();
  const chiave = (n) => String(n == null ? "" : n).trim().toLowerCase();
  const segna = (nome, indice) => { if (!fatti.has(chiave(nome))) fatti.set(chiave(nome), indice); };
  const mettiSerie = (voce, serie) => {
    serie.forEach((s) => {
      const gia = voce.sets.find((x) => x.set === s.set);
      if (gia) unisciSerieSeduta(gia, s);
      else voce.sets.push(s);
    });
  };
  const blocchi = doc && doc.querySelectorAll ? Array.from(doc.querySelectorAll(".setblk")) : [];

  blocchi.forEach((bl) => {
    const nome = nomeBlocco(bl);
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
      const spunta = r.querySelector("[data-fatto-serie]");
      const fatto = !!(spunta && spunta.getAttribute("aria-pressed") === "true");
      if (kg != null || rip != null || rpe != null || rir != null || fatto) {
        const voce = { set: i + 1, kg: kg, reps: rip };
        if (rpe != null) voce.rpe = rpe;
        if (rir != null) voce.rir = rir;
        if (fatto) voce.fatto = true; /* v2.20 spunta serie */
        serie.push(voce);
      }
    });
    /* v2.41 — anche la sola nota si salva: senza serie l'esercizio resta
     * nella seduta con la sua nota, e la ritrovi nello storico. */
    if (serie.length || note.has(nome)) {
      esercizi.push(conNota({ name: nome, block: BLOCCO_NOME[nome] || (bl.dataset.blocco || ""), sets: serie }));
      segna(nome, esercizi.length - 1);
    }
  });

  /* i blocchi che la pagina non ha più (schermata «Salva») vengono dal quaderno */
  Q.forEach((serieQ, nome) => {
    if (fatti.has(chiave(nome))) return;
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
    if (serie.length || note.has(nome)) {
      esercizi.push(conNota({ name: nome, block: BLOCCO_NOME[nome] || "", sets: serie }));
      segna(nome, esercizi.length - 1);
    }
  });

  /* v2.17: unione snapshot sessione + quaderno + DOM. Prima lo snapshot
   * serviva solo per le note: esercizi reinseriti/ripristinati in sessione
   * ma senza eventi input nel quaderno sparivano dal salvataggio (4 su tutti).
   * v2.100: se l'esercizio c'è già (pagina o quaderno) NON si aggiunge una
   * seconda voce: si completano solo le serie che mancano. */
  se.forEach((e) => {
    const nome = String((e && e.nome) || "").trim();
    if (!nome) return;
    const serie = [];
    (Array.isArray(e.righe) ? e.righe : []).forEach((r, i) => {
      const kg = numero(r && r.kg), rip = numero(r && r.rip), rpe = numero(r && r.rpe), rir = numero(r && r.rir);
      if (kg != null || rip != null || rpe != null || rir != null || (r && r.fatto)) {
        const voce = { set: i + 1, kg, reps: rip };
        if (rpe != null) voce.rpe = rpe;
        if (rir != null) voce.rir = rir;
        if (r && r.fatto) voce.fatto = true; /* v2.20 spunta serie */
        serie.push(voce);
      }
    });
    const iGia = fatti.get(chiave(nome));
    if (iGia != null) {
      const voce = esercizi[iGia];
      mettiSerie(voce, serie);
      conNota(voce);
      return;
    }
    if (serie.length || note.has(nome)) {
      esercizi.push(conNota({ name: nome, block: "", sets: serie }));
      segna(nome, esercizi.length - 1);
    }
  });
  if (!esercizi.length) return null;
  esercizi.forEach((e) => e.sets.sort((x, y) => x.set - y.set));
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
  const eserciziUniti = unisciEserciziDoppi(lettura.exercises);
  return {
    data: giorno,
    sessionCode: scheda,
    week: Number.isInteger(n) && n >= 1 ? n : null,
    fonte: "telefono",
    source: "telefono",
    status: "completed",
    /* v2.17 anti-perdita: un nuovo salvataggio dello stesso giorno+scheda
     * deve resuscitare il documento anche se la prova precedente era stata
     * cancellata (merge:true conservava deletedAt e il PC scartava tutto). */
    deletedAt: null,
    cancellataIl: null,
    programmaNome: x.programmaNome || null,
    programmaId: x.programmaId || null,
    fase: x.fase || null,
    completedAt: x.completedAt || new Date().toISOString(),
    /* Modifica matita Logbook: quando c'e', questa versione vince sulle
     * copie vecchie anche se ha MENO esercizi (uno cancellato non torna). */
    ...(x.modificataIl ? { modificataIl: x.modificataIl } : {}),
    ora: x.ora || null,
    exercises: eserciziUniti,
    serie: eserciziUniti.reduce((a, e) => a + e.sets.length, 0),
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
  const rif = x.db.collection(COLLEZIONE).doc(String(x.uid)).collection(SOTTO).doc(id);
  /* Anti-perdita: prima di sovrascrivere lo stesso giorno+scheda, la versione
   * precedente resta nel documento come versionePrecedente (recuperabile).
   * Niente viene cancellato: al massimo si scambia quale versione è attiva. */
  let versionePrecedente = null;
  try {
    const snap = await rif.get();
    const prima = snap && snap.exists && snap.data ? snap.data() : null;
    if (prima && Array.isArray(prima.exercises) && prima.exercises.length &&
        JSON.stringify(prima.exercises) !== JSON.stringify(riga.exercises)) {
      versionePrecedente = {
        data: prima.data || riga.data, sessionCode: prima.sessionCode || riga.sessionCode,
        week: prima.week || null, exercises: prima.exercises, serie: prima.serie || 0,
        status: prima.status || null, deletedAt: prima.deletedAt || null,
        completedAt: prima.completedAt || null, ora: prima.ora || null,
        programmaNome: prima.programmaNome || null, feedback: prima.feedback || null,
        notaSeduta: prima.notaSeduta || null, inizio: prima.inizio || null, fine: prima.fine || null,
        durataMinuti: prima.durataMinuti || null,
        totalDurationSeconds: prima.totalDurationSeconds || null,
        garmin: prima.garmin || null, archiviataIl: new Date().toISOString()
      };
    }
  } catch (e) { /* se la lettura fallisce si salva comunque: mai perdere la nuova */ }
  const scritto = Object.assign({}, riga, { aggiornato: aggiornato });
  if (versionePrecedente) scritto.versionePrecedente = versionePrecedente;
  await rif.set(scritto, { merge: true });
  /* Salvataggio nuovo esplicito dopo una cancellazione dello stesso
   * giorno+scheda: la tombstone si toglie, altrimenti PC e telefono
   * nasconderebbero anche la seduta rifatta. */
  try {
    const esc = x.db.collection("bdB_atleti").doc(String(x.uid)).collection("esclusioni");
    await esc.doc(id).delete();
  } catch (e) { /* la regola completataIl > quando la tiene visibile lo stesso */ }
  return { id: id, riga: scritto, percorso: percorsoSeduta(x.uid, riga.data, riga.sessionCode).join("/") };
}


/* v2.16 — cestino Logbook: tombstone, non sparizione fragile.
 * Scrive esclusione in bdB_atleti/{uid}/esclusioni (PC la applica prima di
 * Logbook/progresso/storico e import futuri non la fanno tornare), marca
 * deletedAt sulla copia B se esiste e sulla seduta telefono stesso giorno+
 * scheda. Annulla rimuove esclusione e azzera deletedAt: ripristino vero. */
export function idEsclusioneSeduta(seduta) {
  const x = seduta || {};
  const grezzo = String(x.id || ((x.giornoISO || x.giorno || "") + "-" + (x.codice || ""))).trim();
  return grezzo.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "") || "seduta-senza-id";
}
async function marcaDeletedAt(rif, quando) {
  try {
    const snap = await rif.get();
    if (!snap || !snap.exists) return false;
    const dati = (snap.data && snap.data()) || {};
    const copia = Object.assign({}, dati);
    if (copia.session && typeof copia.session === "object") copia.session = Object.assign({}, copia.session, { deletedAt: quando });
    else if (copia.dati && typeof copia.dati === "object") {
      copia.dati = Object.assign({}, copia.dati);
      if (copia.dati.session && typeof copia.dati.session === "object") copia.dati.session = Object.assign({}, copia.dati.session, { deletedAt: quando });
      else copia.dati.deletedAt = quando;
    } else copia.deletedAt = quando;
    await rif.set(copia);
    return true;
  } catch (e) { return false; }
}
async function smarcaDeletedAt(rif) {
  try {
    const snap = await rif.get();
    if (!snap || !snap.exists) return false;
    const dati = (snap.data && snap.data()) || {};
    const copia = Object.assign({}, dati);
    if (copia.session && typeof copia.session === "object") copia.session = Object.assign({}, copia.session, { deletedAt: null, cancellataIl: null, status: "completed" });
    else if (copia.dati && typeof copia.dati === "object") {
      copia.dati = Object.assign({}, copia.dati);
      if (copia.dati.session && typeof copia.dati.session === "object") copia.dati.session = Object.assign({}, copia.dati.session, { deletedAt: null, cancellataIl: null, status: "completed" });
      else { copia.dati.deletedAt = null; copia.dati.cancellataIl = null; copia.dati.status = "completed"; }
    } else { copia.deletedAt = null; copia.cancellataIl = null; copia.status = "completed"; }
    await rif.set(copia);
    return true;
  } catch (e) { return false; }
}
/* 24/12/2026 — cancellazione definitiva: l'esclusione (tombstone) vale per
 * id E per giorno+scheda, e la leggono TUTTE le fonti che compongono il
 * Logbook (PC ripubblicato, sedute proprie, riga locale, bozza). Prima la
 * scriveva solo il cestino e la leggeva solo il PC per id: sul telefono la
 * riga tornava alla prima sincronizzazione (~2 secondi). Un salvataggio
 * NUOVO esplicito dello stesso giorno+scheda dopo la cancellazione
 * (completataIl > quando) resta visibile: e' una seduta rifatta, non un
 * fantasma. Le importate si escludono solo per id: due importate distinte
 * stesso giorno+scheda restano due sedute vere. */
export function normalizzaEsclusione(e, idDoc) {
  const d = (e && e.dati && typeof e.dati === "object") ? e.dati : (e || {});
  const id = String(idDoc || d.idSeduta || d.id || "").trim();
  const data = String(d.data || d.giorno || "").slice(0, 10);
  const scheda = String(d.scheda || d.codice || "").trim().toUpperCase();
  if (!id && !(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(data) && /^[A-Z]$/.test(scheda))) return null;
  return { id: id || (data + "-" + scheda), data: data || null, scheda: scheda || null,
    quando: String(d.quando || d.deletedAt || d.cancellataIl || "") || null };
}
export function sedutaCancellata(riga, esclusioni) {
  const r = riga || {};
  const giorno = String(r.giorno || r.giornoISO || r.data || "").slice(0, 10);
  const codice = String(r.codice || r.scheda || r.sessionCode || "").trim().toUpperCase();
  const id = String(r.id || "").trim();
  const fonte = String(r.fonte || r.source || "").toLowerCase();
  const completataIl = String(r.completataIl || r.completedAt || "");
  return (Array.isArray(esclusioni) ? esclusioni : []).some((grezza) => {
    const e = normalizzaEsclusione(grezza);
    if (!e) return false;
    const perId = !!(id && e.id && id === e.id);
    const perGiornoScheda = fonte !== "importata" && fonte !== "a-import" &&
      !!(giorno && codice && e.data === giorno && e.scheda === codice);
    if (!perId && !perGiornoScheda) return false;
    if (e.quando && completataIl && completataIl > e.quando) return false;
    return true;
  });
}
export function filtraSeduteCancellate(righe, esclusioni) {
  const elenco = Array.isArray(righe) ? righe : [];
  if (!Array.isArray(esclusioni) || !esclusioni.length) return elenco.slice();
  return elenco.filter((r) => !sedutaCancellata(r, esclusioni));
}
/* Le esclusioni dal cloud: stessa raccolta che scrive il cestino. Errore o
 * cloud assente: elenco vuoto, decide la copia locale del telefono. */
export async function leggiEsclusioniSedute(o) {
  const x = o || {};
  const W = x.finestra || globalThis;
  let db = x.db || null;
  let uid = x.uid || null;
  if (!db || !uid) {
    const S = W && W.BD_SYNC;
    if (!S || typeof S.collega !== "function") return [];
    try {
      const c = await S.collega(x.sdk || W.firebase, x.config || W.BD_B);
      db = c.db; uid = c.uid;
    } catch (e) { return []; }
  }
  try {
    const snap = await db.collection("bdB_atleti").doc(String(uid)).collection("esclusioni").get();
    const docs = snap && Array.isArray(snap.docs) ? snap.docs : [];
    return docs.map((d) => normalizzaEsclusione(d && typeof d.data === "function" ? d.data() : d, d && d.id)).filter(Boolean);
  } catch (e) { return null; }
}
export async function cancellaSedutaLogbook(o) {
  const x = o || {}; const seduta = x.seduta || {};
  if (!x.db || !x.uid) throw new Error("connessione al cloud non pronta");
  const id = idEsclusioneSeduta(seduta);
  const quando = new Date().toISOString();
  const giorno = String(seduta.giornoISO || seduta.giorno || "");
  const codice = String(seduta.codice || "").toUpperCase();
  const esclusione = {
    idSeduta: id, data: giorno || null, scheda: codice || null,
    settimana: Number(seduta.settimana) > 0 ? Number(seduta.settimana) : null,
    programmaNome: seduta.programmaNome || null, motivo: "cancellata da Alice dal Logbook telefono",
    quando, origine: "logbook-telefono-v216"
  };
  await x.db.collection("bdB_atleti").doc(String(x.uid)).collection("esclusioni").doc(id).set(esclusione);
  /* Anche con id giorno-scheda: se la riga a schermo portava l'id del PC,
   * l'esclusione si ritrova lo stesso per giorno+scheda ovunque. */
  if (/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(giorno) && /^[A-Z]$/.test(codice) && id !== giorno + "-" + codice) {
    try {
      await x.db.collection("bdB_atleti").doc(String(x.uid)).collection("esclusioni").doc(giorno + "-" + codice)
        .set(Object.assign({}, esclusione, { idSeduta: giorno + "-" + codice }));
    } catch (e) {}
  }
  const copiaB = await marcaDeletedAt(x.db.collection("bdB_atleti").doc(String(x.uid)).collection("sedute").doc(id), quando);
  let telefono = false;
  if (/^\d{4}-\d{2}-\d{2}$/.test(giorno) && /^[A-Z]$/.test(codice)) {
    try {
      await x.db.collection(COLLEZIONE).doc(String(x.uid)).collection(SOTTO).doc(idSeduta(giorno, codice))
        .set({ deletedAt: quando, cancellataIl: quando, status: "cancelled", aggiornato: quando }, { merge: true });
      telefono = true;
    } catch (e) {}
  }
  return { ok: true, id, quando, copiaB, telefono };
}
export async function ripristinaSedutaLogbook(o) {
  const x = o || {}; const seduta = x.seduta || {};
  if (!x.db || !x.uid) throw new Error("connessione al cloud non pronta");
  const id = idEsclusioneSeduta(seduta);
  await x.db.collection("bdB_atleti").doc(String(x.uid)).collection("esclusioni").doc(id).delete();
  const giorno = String(seduta.giornoISO || seduta.giorno || "");
  const codice = String(seduta.codice || "").toUpperCase();
  if (/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(giorno) && /^[A-Z]$/.test(codice) && id !== giorno + "-" + codice) {
    try { await x.db.collection("bdB_atleti").doc(String(x.uid)).collection("esclusioni").doc(giorno + "-" + codice).delete(); } catch (e) {}
  }
  const copiaB = await smarcaDeletedAt(x.db.collection("bdB_atleti").doc(String(x.uid)).collection("sedute").doc(id));
  let telefono = false;
  if (/^\d{4}-\d{2}-\d{2}$/.test(giorno) && /^[A-Z]$/.test(codice)) {
    telefono = await smarcaDeletedAt(x.db.collection(COLLEZIONE).doc(String(x.uid)).collection(SOTTO).doc(idSeduta(giorno, codice)));
  }
  return { ok: true, id, copiaB, telefono };
}

/* v2.17 — recupero seduta: guarda il documento giorno+scheda e la sua
 * versionePrecedente, sceglie la più completa e la rende attiva senza
 * cancellare l'altra (scambio). Serve per il caso prova cancellata ->
 * seduta vera salvata sullo stesso id con deletedAt rimasto addosso. */
export function ricchezzaSeduta(d) {
  const ex = d && Array.isArray(d.exercises) ? d.exercises : [];
  let serie = 0, note = 0, volume = 0;
  ex.forEach((e) => {
    if (e && String(e.nota || "").trim()) note++;
    (Array.isArray(e && e.sets) ? e.sets : []).forEach((x) => {
      serie++;
      const kg = Number(x && x.kg), rip = Number(x && x.reps);
      if (kg > 0 && rip > 0) volume += kg * rip;
    });
  });
  return { esercizi: ex.length, serie, note, volume: Math.round(volume) };
}
export async function recuperaSedutaPiuCompleta(o) {
  const x = o || {};
  if (!x.db || !x.uid) throw new Error("connessione al cloud non pronta");
  const id = idSeduta(String(x.giorno || ""), String(x.scheda || ""));
  const rif = x.db.collection(COLLEZIONE).doc(String(x.uid)).collection(SOTTO).doc(id);
  const snap = await rif.get();
  if (!snap || !snap.exists) return { ok: false, motivo: "nessuna seduta cloud per " + id, id };
  const dati = (snap.data && snap.data()) || {};
  const attuale = ricchezzaSeduta(dati);
  const precedente = dati.versionePrecedente && typeof dati.versionePrecedente === "object" ? dati.versionePrecedente : null;
  const ricPrec = precedente ? ricchezzaSeduta(precedente) : null;
  const precMigliore = !!(ricPrec && (ricPrec.esercizi > attuale.esercizi ||
    (ricPrec.esercizi === attuale.esercizi && ricPrec.serie > attuale.serie) ||
    (ricPrec.esercizi === attuale.esercizi && ricPrec.serie === attuale.serie && ricPrec.note > attuale.note)));
  if (precMigliore) {
    const scambio = Object.assign({}, dati, precedente, {
      status: "completed", deletedAt: null, cancellataIl: null,
      versionePrecedente: Object.assign({}, dati, { versionePrecedente: null, archiviataIl: new Date().toISOString() }),
      aggiornato: new Date().toISOString()
    });
    delete scambio.versionePrecedente.versionePrecedente;
    await rif.set(scambio, { merge: true });
    return { ok: true, id, fonte: "versionePrecedente", attuale, precedente: ricPrec };
  }
  if (dati.deletedAt || dati.cancellataIl || String(dati.status || "").toLowerCase() === "cancelled") {
    await rif.set({ deletedAt: null, cancellataIl: null, status: "completed", aggiornato: new Date().toISOString() }, { merge: true });
    return { ok: true, id, fonte: "attuale-riattivata", attuale, precedente: ricPrec };
  }
  return { ok: true, id, fonte: "attuale", attuale, precedente: ricPrec };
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

/* --- Logbook del telefono: le sedute proprie, lette dirette (24/12/2026) ---
 * Prima il Logbook sul telefono dipendeva solo dai numeri ripubblicati dal
 * PC (`logbookTelefono`): una seduta salvata dal telefono compariva solo
 * come riga locale finché il PC non ripubblicava, e alla riapertura
 * spariva pur essendo nel cloud. Qui il telefono rilegge le SUE sedute
 * (`seduteTelefono/{uid}/sedute`, la stessa raccolta che scrive) e le
 * unisce a quelle del PC: stessa chiave giorno+scheda, niente doppioni,
 * vince la riga più ricca (a parità quella del PC, che porta anche
 * durata/Garmin). Niente numeri inventati: esercizi, serie e volume si
 * contano dalle serie vere salvate; la durata solo se è nel documento. */
/* Dati Garmin veri gia' agganciati alla seduta: si conservano (prima la
 * riga propria li buttava via e vinceva sulla copia PC con i chip).
 * Solo valori plausibili; quello che manca resta assente. */
export function garminPulitoSeduta(g) {
  if (!g || typeof g !== "object") return null;
  const campo = (v, min, max) => {
    const n = v == null || v === "" ? null : Number(v);
    return Number.isFinite(n) && n >= min && n <= max ? Math.round(n) : null;
  };
  const pulito = {};
  const durata = campo(g.durataMinuti, 1, 1440); if (durata != null) pulito.durataMinuti = durata;
  const calorie = campo(g.calorieAttive, 0, 10000); if (calorie != null) pulito.calorieAttive = calorie;
  const medio = campo(g.battitoMedio, 25, 240); if (medio != null) pulito.battitoMedio = medio;
  const massimo = campo(g.battitoMax, 25, 240); if (massimo != null) pulito.battitoMax = massimo;
  if (!Object.keys(pulito).length) return null;
  if (g.fonte) pulito.fonte = String(g.fonte);
  if (g.inizio) pulito.inizio = String(g.inizio);
  if (g.fine) pulito.fine = String(g.fine);
  if (g.titolo) pulito.titolo = String(g.titolo);
  return pulito;
}
/* Unione campo per campo: vince `a`, `b` riempie solo i buchi. */
export function unisciGarminSeduta(a, b) {
  const primo = garminPulitoSeduta(a);
  const secondo = garminPulitoSeduta(b);
  if (!primo) return secondo;
  if (!secondo) return primo;
  return Object.assign({}, secondo, primo);
}
function durataMinutiDaDocumento(d, garmin) {
  const minuti = Number(d && d.durataMinuti);
  if (Number.isFinite(minuti) && minuti > 0) return Math.round(minuti);
  const secondi = Number(d && d.totalDurationSeconds);
  if (Number.isFinite(secondi) && secondi > 0) return Math.max(1, Math.round(secondi / 60));
  return garmin && garmin.durataMinuti > 0 ? garmin.durataMinuti : null;
}

export function sedutaPropriaPerLogbook(doc, id) {
  const d = doc && typeof doc === "object" ? doc : null;
  if (!d) return null;
  const giorno = String(d.data || d.date || d.giorno || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(giorno)) return null;
  const codice = String(d.sessionCode || d.codice || d.scheda || "").trim().toUpperCase();
  if (!/^[A-Z]$/.test(codice)) return null;
  const stato = String(d.status || d.stato || "").toLowerCase();
  if (["draft", "bozza", "planned", "cancelled", "canceled", "annullata"].indexOf(stato) >= 0) return null;
  const cancellata = String(d.deletedAt || d.cancellataIl || "");
  const completataIl = String(d.completedAt || d.completataIl || "");
  if (cancellata && !(completataIl && completataIl > cancellata)) return null;
  /* v2.100 — le sedute salvate prima del fix hanno gli esercizi doppi nel
   * documento: si uniscono per nome qui, in lettura, senza toccare il cloud. */
  const esercizi = unisciEserciziDoppi(Array.isArray(d.exercises) ? d.exercises : (Array.isArray(d.esercizi) ? d.esercizi : []));
  let serie = 0;
  let volume = 0;
  esercizi.forEach((e) => {
    const sets = e && Array.isArray(e.sets) ? e.sets : (e && Array.isArray(e.serie) ? e.serie : []);
    sets.forEach((s) => {
      serie += 1;
      const kg = numero(s && s.kg);
      const rip = numero(s && (s.reps != null ? s.reps : s.rip));
      if (kg != null && rip != null) volume += kg * rip;
    });
  });
  if (!esercizi.length && !(Number(d.serie) > 0)) return null;
  /* Dettaglio vero per storico/ripresa: prima veniva buttato via, cosi
   * trazioni settimana 1 e 32x10 di oggi non entravano nello storico
   * esercizio e la bozza non si poteva ricostruire. */
  const dettaglioEsercizi = esercizi.map((e) => {
    const sets = e && Array.isArray(e.sets) ? e.sets : (e && Array.isArray(e.serie) ? e.serie : []);
    return {
      nome: String((e && (e.name || e.nome || e.esercizio)) || "").trim(),
      nota: String((e && (e.userNote || e.nota || e.note || e.notes)) || "").trim() || null,
      serie: sets.map((s) => ({
        kg: numero(s && s.kg),
        reps: numero(s && (s.reps != null ? s.reps : s.rip)),
        repsTesto: String((s && (s.reps != null ? s.reps : s.rip)) == null ? "" : (s.reps != null ? s.reps : s.rip)).trim() || null,
        rpe: numero(s && s.rpe), rir: numero(s && s.rir),
        fatto: !!(s && s.fatto)
      })).filter((s) => s.kg != null || s.reps != null || s.repsTesto || s.rpe != null || s.rir != null || s.fatto)
    };
  }).filter((e) => e.nome && (e.serie.length || e.nota));
  const settimana = Number(d.week != null ? d.week : d.settimana);
  const garmin = garminPulitoSeduta(d.garmin);
  return {
    id: id || d.id || (giorno + "-" + codice),
    giorno: giorno,
    codice: codice,
    settimana: Number.isInteger(settimana) && settimana >= 1 ? settimana : null,
    esercizi: esercizi.length,
    serie: serie || Number(d.serie) || 0,
    volume: volume > 0 ? Math.round(volume) : null,
    durataMinuti: durataMinutiDaDocumento(d, garmin),
    garmin: garmin,
    inizio: d.inizio || (garmin && garmin.inizio) || null,
    fine: d.fine || (garmin && garmin.fine) || null,
    programmaNome: d.programmaNome || null,
    programmaId: d.programmaId || null,
    fase: d.fase || null,
    fonte: "telefono",
    completataIl: completataIl || null,
    modificataIl: String(d.modificataIl || "") || null,
    dettaglioEsercizi: dettaglioEsercizi
  };
}

function ricchezzaRigaLogbook(r) {
  return (Number(r && r.esercizi) || 0) * 1000 + (Number(r && r.serie) || 0);
}

/* Unione logbook PC + sedute proprie del telefono. Chiave giorno+scheda:
 * lo storico vecchio del PC resta tutto, la seduta di oggi salvata dal
 * telefono compare subito, e quando il PC ripubblica non si raddoppia. */
export function unisciSeduteLogbook(dalPc, proprie, esclusioni) {
  const mappa = new Map();
  const metti = (r, dalTelefono) => {
    if (!r || !r.giorno || !r.codice) return;
    const chiave = String(r.giorno) + "|" + String(r.codice).toUpperCase();
    const gia = mappa.get(chiave);
    if (!gia) { mappa.set(chiave, r); return; }
    /* Chi vince tiene esercizi/dettaglio suoi, ma durata e Garmin si
     * uniscono campo per campo in OGNI ramo: una copia piu' ricca di
     * esercizi senza chip non deve far sparire kcal/battito dell'altra. */
    const conGarmin = (vincente, altra) => {
      const garmin = unisciGarminSeduta(vincente.garmin, altra.garmin);
      return Object.assign({}, vincente, {
        durataMinuti: Number(vincente.durataMinuti) > 0 ? Math.round(Number(vincente.durataMinuti))
          : Number(altra.durataMinuti) > 0 ? Math.round(Number(altra.durataMinuti))
          : garmin && garmin.durataMinuti > 0 ? garmin.durataMinuti : null,
        garmin: garmin,
        inizio: vincente.inizio || altra.inizio || null,
        fine: vincente.fine || altra.fine || null,
        programmaNome: vincente.programmaNome || altra.programmaNome || null,
        settimana: vincente.settimana || altra.settimana || null
      });
    };
    /* Versione modificata con la matita: vince anche con meno esercizi,
     * altrimenti l'esercizio cancellato ricompariva dalla copia PC piu'
     * ricca. Durata/Garmin della copia vecchia restano. */
    if (r.modificataIl && (!gia.modificataIl || String(r.modificataIl) > String(gia.modificataIl))) {
      mappa.set(chiave, conGarmin(Object.assign({}, gia, r), gia));
      return;
    }
    if (gia.modificataIl && !r.modificataIl) { mappa.set(chiave, conGarmin(gia, r)); return; }
    const ricchezza = ricchezzaRigaLogbook(r);
    const ricchezzaGia = ricchezzaRigaLogbook(gia);
    if (ricchezza > ricchezzaGia) mappa.set(chiave, conGarmin(r, gia));
    else mappa.set(chiave, conGarmin(gia, r));
    /* a parità resta la riga già presente: le proprie entrano dopo il PC,
     * quindi a parità vince il PC, con i chip uniti comunque */
  };
  filtraSeduteCancellate(dalPc, esclusioni).forEach((r) => metti(r, false));
  filtraSeduteCancellate(proprie, esclusioni).forEach((r) => metti(r, true));
  return Array.from(mappa.values()).sort((a, b) =>
    String(b.giorno).localeCompare(String(a.giorno)) ||
    String(b.completataIl || "").localeCompare(String(a.completataIl || "")));
}

/* Legge le sedute proprie dal cloud (stesso collegamento BD_SYNC del
 * salvataggio: nessun accesso nuovo). Errore o cloud assente: elenco
 * vuoto, il Logbook resta quello del PC e non si inventa niente. */
export async function leggiSeduteProprie(o) {
  const x = o || {};
  const W = x.finestra || globalThis;
  let db = x.db || null;
  let uid = x.uid || null;
  if (!db || !uid) {
    const S = W && W.BD_SYNC;
    if (!S || typeof S.collega !== "function") return [];
    try {
      const c = await S.collega(x.sdk || W.firebase, x.config || W.BD_B);
      db = c.db; uid = c.uid;
    } catch (e) { return []; }
  }
  try {
    let q = db.collection(COLLEZIONE).doc(String(uid)).collection(SOTTO);
    if (typeof q.orderBy === "function") q = q.orderBy("data", "desc");
    if (typeof q.limit === "function") q = q.limit(Number(x.limite) > 0 ? Number(x.limite) : 120);
    const snap = await q.get();
    const docs = snap && Array.isArray(snap.docs) ? snap.docs : [];
    const righe = docs
      .map((d) => sedutaPropriaPerLogbook(d && typeof d.data === "function" ? d.data() : d, d && d.id))
      .filter(Boolean);
    const esclusioni = await leggiEsclusioniSedute({ db: db, uid: uid });
    return filtraSeduteCancellate(righe, esclusioni);
  } catch (e) {
    return [];
  }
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
        settimana: al.settimana,
        programmaNome: (dati().programma && dati().programma.nome) || null,
        programmaId: (dati().programma && (dati().programma.id || dati().programma.programmaId)) || null,
        fase: (dati().programma && dati().programma.fase) || null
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

  /* Salvataggio dallo snapshot autosalvato (questionario pendente senza
   * id: il cloud non ha finito prima dell'apertura del Flip/reload).
   * Stessa riga giorno+scheda, merge: nessun doppione. */
  async function salvaDaSnapshot(snapshot, o) {
    const x = o || {};
    const lettura = leggiSeduta(null, null, snapshot);
    if (!lettura) return { ok: false, motivo: "niente da salvare" };
    try {
      const S = W && W.BD_SYNC;
      if (!S || typeof S.collega !== "function") throw new Error("modulo di sincronizzazione non caricato");
      const c = await S.collega(x.sdk || W.firebase, x.config || W.BD_B);
      const giorno = String(x.giorno || giornoLocale(adesso())).slice(0, 10);
      const scheda = String(x.scheda || "").trim().toUpperCase();
      const esito = await salvaSeduta({
        sdk: x.sdk || W.firebase, db: c.db, uid: c.uid,
        lettura: lettura, giorno: giorno, ora: oraBreve(adesso()),
        scheda: scheda,
        settimana: Number(x.settimana) > 0 ? Number(x.settimana) : null,
        programmaNome: (dati().programma && dati().programma.nome) || null,
        programmaId: (dati().programma && (dati().programma.id || dati().programma.programmaId)) || null,
        fase: (dati().programma && dati().programma.fase) || null
      });
      try { await scriviBiglietto({ sdk: x.sdk || W.firebase, db: c.db, uid: c.uid }); } catch (e) {}
      const evento = { ok: true, codice: scheda, settimana: Number(x.settimana) || null,
        data: giorno, id: esito.id, esercizi: lettura.exercises.length, serie: lettura.serie };
      stato.ultimo = evento; stato.esito = "salvato"; stato.errore = null;
      if (W && typeof W.dispatchEvent === "function" && typeof W.CustomEvent === "function") {
        W.dispatchEvent(new W.CustomEvent("bd-seduta-salvata", { detail: evento }));
      }
      return evento;
    } catch (e) {
      return { ok: false, motivo: (e && (e.message || e.code)) || "errore sconosciuto" };
    }
  }

  async function salvaFeedback(o) {
    const x=o||{}; const ultimo=x.id?{id:x.id}:stato.ultimo;
    if(!ultimo||!ultimo.id)return {ok:false,motivo:"seduta non ancora salvata"};
    try{
      const S=W&&W.BD_SYNC; if(!S||typeof S.collega!=="function")throw new Error("modulo di sincronizzazione non caricato");
      const c=await S.collega(x.sdk||W.firebase,x.config||W.BD_B);
      const FV=(x.sdk||W.firebase)&& (x.sdk||W.firebase).firestore && (x.sdk||W.firebase).firestore.FieldValue;
      /* Il feedback non azzera mai durata/orari gia' salvati (Garmin
       * compreso): i campi senza valore non entrano nella patch. */
      const patch={feedback:x.feedback||{},notaSeduta:x.nota||null,aggiornato:FV&&FV.serverTimestamp?FV.serverTimestamp():new Date()};
      if(x.inizio)patch.inizio=x.inizio;
      if(x.fine)patch.fine=x.fine;
      if(Number(x.durataMinuti)>0){patch.durataMinuti=Math.round(Number(x.durataMinuti));patch.totalDurationSeconds=Math.round(Number(x.durataMinuti)*60);}
      await c.db.collection(COLLEZIONE).doc(String(c.uid)).collection(SOTTO).doc(ultimo.id).set(patch,{merge:true});
      stato.feedback=patch; return {ok:true,id:ultimo.id,durataMinuti:patch.durataMinuti||null};
    }catch(e){return {ok:false,motivo:(e&&(e.message||e.code))||"errore sconosciuto"};}
  }

  async function modificaLogbook(seduta, dettaglio) {
    const riga = seduta || {};
    const giorno = String(riga.giornoISO || riga.giorno || "").slice(0, 10);
    const codice = String(riga.codice || riga.scheda || "").trim().toUpperCase();
    const esercizi = (Array.isArray(dettaglio) ? dettaglio : []).map((e) => {
      const sets = (Array.isArray(e && e.serie) ? e.serie : []).map((x, i) => {
        const voce = { set: i + 1, kg: numero(x && x.kg), reps: numero(x && (x.reps != null ? x.reps : x.rip)) };
        if (x && x.rpe != null && x.rpe !== "") voce.rpe = numero(x.rpe);
        if (x && x.rir != null && x.rir !== "") voce.rir = numero(x.rir);
        if (x && x.fatto) voce.fatto = true;
        return voce;
      }).filter((x) => x.kg != null || x.reps != null || x.rpe != null || x.rir != null || x.fatto);
      const voce = { name: String((e && e.nome) || "").trim(), block: "", sets: sets };
      const nota = String((e && e.nota) || "").trim();
      if (nota) voce.nota = nota;
      return voce;
    }).filter((e) => e.name && (e.sets.length || e.nota));
    if (!esercizi.length) return { ok:false, motivo:"niente da salvare" };
    try {
      const S = W && W.BD_SYNC;
      if (!S || typeof S.collega !== "function") throw new Error("modulo di sincronizzazione non caricato");
      const c = await S.collega(x.sdk || W.firebase, x.config || W.BD_B);
      const serie = esercizi.reduce((a, e) => a + e.sets.length, 0);
      const esito = await salvaSeduta({
        sdk: x.sdk || W.firebase, db: c.db, uid: c.uid,
        lettura: { exercises: esercizi, serie: serie },
        giorno: giorno, scheda: codice,
        settimana: Number(riga.settimana) > 0 ? Number(riga.settimana) : null,
        programmaNome: riga.programmaNome || null,
        programmaId: riga.programmaId || null,
        fase: riga.fase || null,
        completedAt: riga.completataIl || riga.completedAt || null,
        modificataIl: adesso().toISOString()
      });
      return { ok:true, id: esito.id, esercizi: esercizi.length, serie: serie };
    } catch (e) { return { ok:false, motivo:(e && (e.message || e.code)) || "errore sconosciuto" }; }
  }
  async function cancellaLogbook(seduta) {
    const S = W && W.BD_SYNC; if (!S || typeof S.collega !== "function") return { ok:false, motivo:"sincronizzazione non collegata" };
    try { const c = await S.collega(x.sdk || W.firebase, x.config || W.BD_B); return await cancellaSedutaLogbook({ db:c.db, uid:c.uid, seduta }); }
    catch(e){ return { ok:false, motivo:(e&&(e.message||e.code))||"errore sconosciuto" }; }
  }
  async function ripristinaLogbook(seduta) {
    const S = W && W.BD_SYNC; if (!S || typeof S.collega !== "function") return { ok:false, motivo:"sincronizzazione non collegata" };
    try { const c = await S.collega(x.sdk || W.firebase, x.config || W.BD_B); return await ripristinaSedutaLogbook({ db:c.db, uid:c.uid, seduta }); }
    catch(e){ return { ok:false, motivo:(e&&(e.message||e.code))||"errore sconosciuto" }; }
  }
  async function esclusioniLogbook() {
    const S = W && W.BD_SYNC; if (!S || typeof S.collega !== "function") return [];
    try { const c = await S.collega(x.sdk || W.firebase, x.config || W.BD_B); return await leggiEsclusioniSedute({ db:c.db, uid:c.uid }); }
    catch(e){ return null; }
  }
  return { salva: salva, salvaDaSnapshot: salvaDaSnapshot, salvaFeedback: salvaFeedback, modificaLogbook, cancellaLogbook, ripristinaLogbook, esclusioniLogbook, quaderno: quaderno, stato: stato, leggi: () => leggiSeduta(doc, quaderno), quando: quando, svuotaQuaderno: () => quaderno.svuota() };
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

export function modificaLogbook(seduta, dettaglio) { if(!corrente)monta({}); return corrente?corrente.modificaLogbook(seduta, dettaglio):Promise.resolve({ok:false,motivo:"modulo sedute non pronto"}); }
export function cancellaLogbook(seduta) { if(!corrente)monta({}); return corrente?corrente.cancellaLogbook(seduta):Promise.resolve({ok:false,motivo:"modulo sedute non pronto"}); }
export function ripristinaLogbook(seduta) { if(!corrente)monta({}); return corrente?corrente.ripristinaLogbook(seduta):Promise.resolve({ok:false,motivo:"modulo sedute non pronto"}); }
export function esclusioniLogbook() { if(!corrente)monta({}); return corrente?corrente.esclusioniLogbook():Promise.resolve([]); }
export function salvaFeedback(o) { if(!corrente)monta({}); return corrente?corrente.salvaFeedback(o):Promise.resolve({ok:false,motivo:"nessuna seduta"}); }
export function salvaDaSnapshot(snapshot, o) { if(!corrente)monta({}); return corrente?corrente.salvaDaSnapshot(snapshot, o):Promise.resolve({ok:false,motivo:"nessuna seduta"}); }
export function salva() {
  if (!corrente) monta({});
  return corrente ? corrente.salva() : Promise.resolve({ ok: false, motivo: "nessuna seduta in questa schermata" });
}

if (typeof globalThis !== "undefined") {
  globalThis.BD_SEDUTE = { monta, salva, salvaDaSnapshot, salvaFeedback, modificaLogbook, cancellaLogbook, ripristinaLogbook, esclusioniLogbook, leggiEsclusioniSedute, normalizzaEsclusione, sedutaCancellata, filtraSeduteCancellate, cancellaSedutaLogbook, ripristinaSedutaLogbook, recuperaSedutaPiuCompleta, ricchezzaSeduta, idEsclusioneSeduta, leggi: () => corrente ? corrente.leggi() : null, svuotaQuaderno: () => corrente && corrente.svuotaQuaderno(), scriviBiglietto, firmaTelefono, leggiSeduta, unisciEserciziDoppi, nomeBlocco, documentoSeduta, salvaSeduta, percorsoSeduta, idSeduta, creaQuaderno, numero, COLLEZIONE, sedutaPropriaPerLogbook, unisciSeduteLogbook, garminPulitoSeduta, unisciGarminSeduta, leggiSeduteProprie, stato: () => (corrente ? corrente.stato : null) };
  /* il quaderno deve ascoltare da subito: le serie si scrivono nella Live,
   * il salvataggio arriva dopo, su un'altra schermata. */
  if (globalThis.document && globalThis.document.addEventListener && globalThis.BD_TELEFONO) {
    try { monta({ documento: globalThis.document, finestra: globalThis }); } catch (e) { /* la schermata resta com'è */ }
    /* Passo 74: appena l'app si apre, il biglietto per il PC. */
    try { firmaTelefono({ finestra: globalThis }); } catch (e) { /* si riprova al salvataggio */ }
  }
}

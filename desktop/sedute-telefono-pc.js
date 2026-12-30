/* Barbell Diva B — il PC legge le sedute del telefono (passo 74).
 *
 * Il telefono, dal passo 73, salva la seduta in
 * `seduteTelefono/{uid}/sedute/{AAAA-MM-GG-scheda}` e lascia sulla porta un
 * biglietto: `seduteTelefono/{uid}` = { codice, aggiornato, uid }, dove
 * `codice` sono i primi 8 caratteri dello uid. Il PC conosce solo il codice
 * (quello che si incolla in Impostazioni › Dati dal telefono), quindi:
 *
 *   1. legge l'elenco di `seduteTelefono` e trova il documento col codice;
 *   2. legge `seduteTelefono/{uid}/sedute` e normalizza le sedute;
 *   3. le mette nel Logbook e nelle Curve, accanto a quelle della zona B, con
 *      la pillola «📲 telefono».
 *
 * SOLA LETTURA: tre letture e niente altro. Nessuna scrittura, nessun accesso:
 * l'app "B" è già accesa da app-v31.js e qui si usa quella (come
 * desktop/checkin-telefono-pc.js, passo 63). tests/02 non ha esenzioni nuove
 * per il PC, e tests/211 lo controlla riga per riga.
 *
 * Anti-doppione: una seduta del telefono con la stessa `data + scheda` di una
 * seduta della zona B non si aggiunge — vince la zona B, che è la copia
 * buona — e si conta una volta sola. Il numero delle scartate si dichiara.
 *
 * Errori: qualunque lettura che non riesce torna come stato «errore» con una
 * riga di motivo. Niente eccezioni: la zona B, il Logbook e le Curve si
 * disegnano lo stesso, senza quella riga.
 */

import { CHIAVE_CODICE, codiceCorto } from "../comune/checkin-telefono.js";
import { nomePulito } from "../comune/nome-pulito.js";
import { puoLeggere, attendiSessione, testoErrore } from "./lettura-sicura.js";
import { appDiB } from "./checkin-telefono-pc.js?v=b2.59-passo128-audit-dashboard-20261223";

export const COLLEZIONE = "seduteTelefono";
export const SOTTO = "sedute";
export const PILLOLA = "📲 telefono";

/* l'ultima lettura buona: il Logbook e le Curve la usano quando ridisegnano */
let ultime = [];
let ultimoEsito = null;
let zonaB = [];
let letturaFatta = "";
let inCorso = null;
let suLettura = null;

const due = (n) => (n < 10 ? "0" : "") + n;
const testo = (v) => (v == null ? "" : String(v).trim());

/* «2026-12-01» → «01/12/2026»; quello che non si legge resta vuoto. */
export function dataItaliana(v) {
  const t = testo(v);
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  if (iso) return iso[3] + "/" + iso[2] + "/" + iso[1];
  const it = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(t);
  return it ? t : "";
}

/* La chiave dell'anti-doppione: giorno + scheda, in forma confrontabile
 * (ISO + scheda maiuscola senza il prefisso «scheda»). Vuota se manca uno dei
 * due: senza data e scheda non si può dire che due sedute sono la stessa. */
export function chiaveSeduta(s) {
  if (!s || typeof s !== "object") return "";
  const d = testo(s.data || s.d);
  let giorno = "";
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(d);
  if (iso) giorno = iso[1] + "-" + iso[2] + "-" + iso[3];
  else {
    const it = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(d);
    if (it) giorno = it[3] + "-" + it[2] + "-" + it[1];
  }
  const sc = testo(s.sessionCode || s.sc).replace(/^scheda\s+/i, "").trim().toUpperCase();
  return giorno && sc ? giorno + "-" + sc : "";
}

function numeroFinito(v) {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/* Un documento scritto dal telefono → una seduta in forma unica.
 * `{data, sessionCode, week, exercises, fonte:"telefono", uid}`: gli esercizi
 * tengono nome, blocco e serie [set, kg, reps]. Quello che il documento non
 * porta resta null, mai zero. Null se non ha né data né scheda: una riga senza
 * data e scheda non si può mettere in nessun giorno. */
export function normalizzaSeduta(dato, id) {
  if (!dato || typeof dato !== "object") return null;
  /* v2.17 recupero: prova cancellata (deletedAt) poi seduta vera risalvata
   * sullo stesso giorno+scheda con merge: deletedAt restava e il PC scartava
   * la seduta completa. Se completedAt è DOPO deletedAt, è viva. */
  const cancellata = testo(dato.deletedAt || dato.cancellataIl);
  const completata = testo(dato.completedAt);
  const risalvataDopoCancellazione = !!(cancellata && completata && completata > cancellata);
  if (cancellata && !risalvataDopoCancellazione) return null;
  if (!risalvataDopoCancellazione && ["cancelled","canceled","annullata","deleted"].indexOf(testo(dato.status || dato.stato).toLowerCase()) >= 0) return null;
  const data = testo(dato.data) || (/(\d{4}-\d{2}-\d{2})/.exec(testo(id)) || [])[1] || "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return null;
  const sessionCode = testo(dato.sessionCode).toUpperCase();
  if (!/^[A-Z]$/.test(sessionCode)) return null;
  const settimana = numeroFinito(dato.week);
  const esercizi = Array.isArray(dato.exercises) ? dato.exercises : [];
  const exercises = esercizi
    .filter((e) => e && typeof e === "object" && testo(e.name))
    .map((e) => ({
      name: testo(e.name),
      nota: testo(e.nota || e.userNote || e.note) || null,
      block: testo(e.block) || null,
      sets: (Array.isArray(e.sets) ? e.sets : [])
        .map((s, i) => {
          if (!s || typeof s !== "object") return null;
          const kg = numeroFinito(s.kg);
          const reps = numeroFinito(s.reps);
          if (kg == null && reps == null) return null;
          return { set: Number(s.set) > 0 ? Number(s.set) : i + 1, kg: kg, reps: reps, rpe: numeroFinito(s.rpe), rir: numeroFinito(s.rir) };
        })
        .filter(Boolean)
    }))
    /* v2.41 — la sola nota resta: esercizio senza serie ma con nota non
     * si butta, altrimenti la nota sparisce prima dello storico. */
    .filter((e) => e.sets.length > 0 || e.nota);
  if (!exercises.length) return null;
  /* v2.100 — documenti scritti dal telefono prima del fix con gli esercizi
   * doppi (quaderno + sessione): si tiene una voce per nome e si uniscono le
   * serie per numero, come fa il telefono in lettura. */
  /* oggetto semplice: niente Map, la scansione del PC resta pulita */
  const perNome = Object.create(null);
  const unite = [];
  exercises.forEach((e) => {
    const k = nomePulito(e.name);
    const gia = perNome[k];
    if (!gia) { perNome[k] = e; unite.push(e); return; }
    (e.sets || []).forEach((s) => {
      const stessa = gia.sets.find((x) => Number(x.set) === Number(s.set));
      if (!stessa) { gia.sets.push(s); return; }
      if (stessa.kg == null && s.kg != null) stessa.kg = s.kg;
      if (stessa.reps == null && s.reps != null) stessa.reps = s.reps;
      if (stessa.rpe == null && s.rpe != null) stessa.rpe = s.rpe;
      if (stessa.rir == null && s.rir != null) stessa.rir = s.rir;
    });
    if (!gia.nota && e.nota) gia.nota = e.nota;
    if (!gia.block && e.block) gia.block = e.block;
  });
  unite.forEach((e) => e.sets.sort((x, y) => Number(x.set) - Number(y.set)));
  const serie = unite.reduce((a, e) => a + e.sets.length, 0);
  return {
    data: data,
    sessionCode: sessionCode,
    week: Number.isInteger(settimana) && settimana >= 1 ? settimana : null,
    exercises: unite,
    fonte: "telefono",
    source: "telefono",
    status: "completed",
    completedAt: testo(dato.completedAt) || null,
    feedback: dato.feedback && typeof dato.feedback === "object" ? dato.feedback : null,
    notaSeduta: testo(dato.notaSeduta) || null,
    inizio: testo(dato.inizio) || null,
    fine: testo(dato.fine) || null,
    durataMinuti: numeroFinito(dato.durataMinuti) || (dato.garmin ? numeroFinito(dato.garmin.durataMinuti) : null),
    garmin: dato.garmin && typeof dato.garmin === "object" ? dato.garmin : null,
    totalDurationSeconds: numeroFinito(dato.totalDurationSeconds),
    uid: testo(dato.uid) || null,
    programmaNome: testo(dato.programmaNome || dato.programName || dato.programma) || null,
    programmaId: testo(dato.programmaId || dato.programId) || null,
    fase: testo(dato.fase || dato.phase) || null,
    serie: serie
  };
}

/* La seduta del telefono nella forma che il Logbook e le Curve leggono:
 * {id, d, pn, sc, nm, w, st, dur, jr, pg, ex:[{n, np, cs:[[kg, reps, rpe, rir]]}], so}.
 * `so` = «telefono» è la fonte: è quella che accende la pillola e il filtro.
 * lo stato è «completed» perché il telefono salva solo una seduta fatta: il
 * tasto si chiama «Salva allenamento» e la Live è già stata eseguita. */
export function voceLogbook(s) {
  const ex = (s.exercises || []).map((e) => ({
    n: e.name,
    np: nomePulito(e.name),
    cs: (e.sets || []).map((x) => [x.kg == null ? null : x.kg, x.reps == null ? null : x.reps, x.rpe == null ? null : x.rpe, x.rir == null ? null : x.rir]), nota: e.nota || null
  }));
  return {
    id: "tel-" + s.data + "-" + s.sessionCode,
    d: dataItaliana(s.data),
    pn: s.programmaNome || "",
    programmaNome: s.programmaNome || null, programmaId: s.programmaId || null, fase: s.fase || null,
    sc: s.sessionCode,
    nm: "",
    w: s.week || "",
    st: "completed",
    dur: s.durataMinuti || null, garmin: s.garmin || null, feedback: s.feedback || null, notaSeduta: s.notaSeduta || null, inizio: s.inizio || null, fine: s.fine || null,
    jr: null,
    pg: null,
    ex: ex,
    so: "telefono",
    telefono: true
  };
}

/* Le sedute del telefono come voci del Logbook. Una riga che non si normalizza
 * non entra e si conta fra le scartate: non si inventa una seduta. */
export function vociLogbook(seduteTelefono) {
  const voci = [];
  let scartate = 0;
  (seduteTelefono || []).forEach((s) => {
    const n = s && s.data && s.sessionCode ? s : normalizzaSeduta(s, s && s.id);
    if (!n) scartate += 1;
    else voci.push(voceLogbook(n));
  });
  return { voci: voci, scartate: scartate };
}

const chiaveOrdine = (voce) => {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(testo(voce && voce.d));
  return m ? Number(m[3] + m[2] + m[1]) : 0;
};

/* L'unione, senza doppioni: la zona B vince. `seduteB` sono già voci del
 * Logbook; `telefono` sono sedute normalizzate (o voci già pronte).
 * Ritorna {sedute, aggiunte, scartate, doppioni}: una seduta del telefono con
 * la stessa data + scheda di una di B si scarta e si conta in `doppioni`. */
export function unisciConZonaB(seduteB, telefono) {
  const base = Array.isArray(seduteB) ? seduteB.slice() : [];
  const chiaviB = Object.create(null);
  const ricchezzaVoce=(v)=>{const ex=(v&&v.ex)||[];let serie=0,note=0;ex.forEach(e=>{if(e.nota)note++;serie+=(e.cs||[]).length;});return [ex.length,serie,note];};
  base.forEach((s,i) => {
    const k = chiaveSeduta(s);
    if (k) chiaviB[k] = i;
  });
  const pronte = vociLogbook(telefono);
  const aggiunte = [];
  let doppioni = 0;
  pronte.voci.forEach((v) => {
    const k = chiaveSeduta(v);
    if (k && chiaviB[k] != null) {
      /* v2.17: se il telefono ha la versione più completa dello stesso
       * giorno+scheda (prova in B, vera sul telefono), vince la completa. */
      const iB = chiaviB[k]; const rT = ricchezzaVoce(v), rB = ricchezzaVoce(base[iB]);
      let telefonoMigliore = false;
      for (let i=0;i<rT.length;i++){ if(rT[i]!==rB[i]){ telefonoMigliore=rT[i]>rB[i]; break; } }
      if (telefonoMigliore) base[iB] = v;
      doppioni += 1;
      return;
    }
    if (k) chiaviB[k] = base.length + aggiunte.length;
    aggiunte.push(v);
  });
  const fuori = base.concat(aggiunte);
  fuori.sort((a, b) => chiaveOrdine(b) - chiaveOrdine(a));
  return { sedute: fuori, aggiunte: aggiunte.length, doppioni: doppioni, scartate: pronte.scartate };
}

/* La lettura: elenco → documento col codice → sottoraccolta delle sedute.
 * Stato: attesa · serve-account · senza-codice · errore · nessun-telefono ·
 * vuoto · letto. Nessuno di questi stati lancia. */
export async function leggiSeduteTelefono(opz) {
  const o = opz || {};
  const codice = testo(o.codice);
  if (!o.sessioneDecisa) return { stato: "attesa" };
  if (!puoLeggere(o.utente)) return { stato: "serve-account", motivo: "serve un account vero: la sessione anonima non legge" };
  if (!codice && !(o.utente && o.utente.uid)) return { stato: "senza-codice", motivo: "incolla il codice del telefono" };
  if (codice && codice.length < 8 && !(o.utente && o.utente.uid)) return { stato: "senza-codice", motivo: "incolla il codice lungo del telefono" };
  const sdk = o.sdk;
  /* il database arriva dall'app "B" già accesa; nelle prove si passa già pronto */
  let db = o.db || null;
  if (!db) {
    if (!sdk || typeof sdk.apps === "undefined") return { stato: "errore", motivo: "SDK Firebase non caricato nella pagina" };
    const app = appDiB(sdk);
    if (!app || typeof app.firestore !== "function") return { stato: "errore", motivo: "l'app del PC non è ancora accesa" };
    try {
      db = app.firestore();
    } catch (e) {
      return { stato: "errore", motivo: "cloud non raggiungibile: " + testoErrore(e) };
    }
  }

  /* 1. chi è il telefono: il biglietto dice il suo codice */
  let biglietti = [];
  try {
    const snap = await db.collection(COLLEZIONE).get();
    if (snap && Array.isArray(snap.docs)) snap.docs.forEach((d) => biglietti.push({ id: d.id, dato: d.data() }));
    else if (snap && typeof snap.forEach === "function") snap.forEach((d) => biglietti.push({ id: d.id, dato: d.data ? d.data() : {} }));
  } catch (e) {
    return { stato: "errore", motivo: "lettura non riuscita: " + testoErrore(e) };
  }
  /* Codice lungo: è già lo uid, corrisponde al biglietto con quell'id.
   * Vecchio codice di 8 caratteri: si risolve dal campo `codice` del
   * biglietto, come prima. Il codice non si scrive mai nelle note. */
  const uidGoogle = testo(o.utente && o.utente.uid);
  const trovati = biglietti.filter((b) => testo(b.id) === codice || (uidGoogle && testo(b.id) === uidGoogle) ||
    (codice && testo(b.dato && b.dato.codice).toLowerCase() === codiceCorto(codice).toLowerCase()));
  const uidSet = [];
  trovati.forEach((b)=>{const u=testo(b.id); if(u&&uidSet.indexOf(u)<0)uidSet.push(u);});
  if (!uidSet.length) {
    return { stato: "nessun-telefono", motivo: "nessun telefono con questo codice: controlla il codice lungo in Impostazioni", biglietti: biglietti.length };
  }
  const uid = uidSet[0];
  let documenti = [];
  for (const u of uidSet) {
    try {
      const snap = await db.collection(COLLEZIONE).doc(u).collection(SOTTO).get();
      if (snap && Array.isArray(snap.docs)) snap.docs.forEach((d) => documenti.push({ id: d.id, dato: d.data() }));
      else if (snap && typeof snap.forEach === "function") snap.forEach((d) => documenti.push({ id: d.id, dato: d.data ? d.data() : {} }));
    } catch (e) {
      if (uidSet.length === 1) return { stato: "errore", motivo: "lettura non riuscita: " + testoErrore(e), uid: u };
    }
  }
  const sedute = [];
  documenti.forEach((d) => {
    const n = normalizzaSeduta(d.dato, d.id);
    if (n) sedute.push(n);
  });
  const dedupe = Object.create(null);
  const ricchezza=(x)=>{let serie=0,note=0,vol=0;(x.exercises||[]).forEach(e=>{if(e.nota)note++;(e.sets||[]).forEach(st=>{serie++;if(st.kg>0&&st.reps>0)vol+=st.kg*st.reps;});});return [(x.exercises||[]).length,serie,note,Math.round(vol)];};
  const migliore=(a,b)=>{const ra=ricchezza(a),rb=ricchezza(b);for(let i=0;i<ra.length;i++){if(ra[i]!==rb[i])return ra[i]>rb[i];}return String(a.completedAt||"")>=String(b.completedAt||"");};
  sedute.forEach((x)=>{const k=x.data+"-"+x.sessionCode; const old=dedupe[k]; if(!old||migliore(x,old))dedupe[k]=x;});
  sedute.length=0; Object.keys(dedupe).forEach((k)=>sedute.push(dedupe[k]));
  sedute.sort((a, b) => String(b.data).localeCompare(String(a.data)));
  if (!sedute.length) {
    return { stato: "vuoto", uid: uid, sedute: [], trovati: 0, ultima: null, motivo: "questo telefono non ha ancora salvato sedute" };
  }
  const ultima = siaData(sedute[0].data);
  const esito = {
    stato: "letto",
    uid: uid,
    sedute: sedute,
    trovati: sedute.length,
    ultima: ultima,
    ultimaOra: testo(documenti.filter((d) => d.dato && d.dato.data === sedute[0].data)[0] && sedute[0] && documenti.filter((d) => d.dato && d.dato.data === sedute[0].data)[0].dato.ora)
  };
  return esito;
}

/* «2026-12-01» → «01/12/2026», o «—». */
function siaData(v) {
  const t = dataItaliana(v);
  return t || "—";
}

/* Tenere l'ultima lettura buona: il Logbook la usa a ogni ridisegno. */
export function memorizza(esito) {
  ultimoEsito = esito || null;
  if (!esito) return null;
  /* Passo 76 — una lettura buona è «sono arrivate sedute nuove»: la pagina
   * lo sa e decide se ripubblicare i numeri sul telefono. */
  if (esito.stato === "letto" && typeof globalThis !== "undefined" &&
      typeof globalThis.dispatchEvent === "function" && typeof globalThis.CustomEvent === "function") {
    try {
      globalThis.dispatchEvent(new globalThis.CustomEvent("bd-sedute", { detail: { quante: esito.sedute.length } }));
    } catch (e) { /* la lettura resta com'e' */ }
  }
  if (esito.stato === "letto") ultime = esito.sedute.slice();
  else if (esito.stato === "vuoto") ultime = [];
  return ultime.length;
}

export function leSedute() {
  return ultime.slice();
}

export function esito() {
  return ultimoEsito;
}

/* Passo 108 — la sintesi per le pagine: quante sedute, ultima, e perché no.
 * Così la pagina può dire «nessuna seduta registrata dal telefono» invece di
 * un trattino muto. */
export function sintesiSedute() {
  const e = ultimoEsito;
  if (!e) return { stato: "attesa", quante: 0, ultima: null, motivo: "sto leggendo le sedute dal telefono" };
  const quante = Array.isArray(e.sedute) ? e.sedute.length : 0;
  return {
    stato: e.stato,
    quante: quante,
    ultima: quante ? String(e.sedute[0].data || "") : null,
    motivo: e.motivo || (e.stato === "letto" ? "" : "nessuna seduta dal telefono")
  };
}

/* La zona B e il telefono, insieme: la B si ricorda per i ridisegni. */
export function conTelefono(seduteB) {
  zonaB = Array.isArray(seduteB) ? seduteB.slice() : [];
  return unisciConZonaB(zonaB, ultime);
}

/* Lo stesso conto dopo la lettura, quando la B è quella di prima. */
export function ripetiConTelefono() {
  return unisciConZonaB(zonaB, ultime);
}

/* La pillola sulle righe del Logbook: solo DOM, nessuna riga del v31 toccata.
 * Ogni riga porta `data-lb` con l'id della seduta: se è del telefono, dopo la
 * data compare la pillola. Chi non la riconosce non cambia. */
export function pittaPillole(doc, sedute) {
  if (!doc || typeof doc.querySelectorAll !== "function") return { segnate: 0 };
  const suoi = Object.create(null);
  (sedute || []).forEach((s) => {
    if (s && testo(s.so) === "telefono" && s.id) suoi[String(s.id)] = true;
  });
  let segnate = 0;
  Array.prototype.forEach.call(doc.querySelectorAll("[data-lb]"), (b) => {
    const id = b.getAttribute("data-lb");
    if (!id || !suoi[id]) return;
    const padre = b.parentNode;
    if (!padre) return;
    const gia = padre.querySelector ? padre.querySelector(".lb-tel") : null;
    if (!gia) {
      const pill = doc.createElement("span");
      pill.className = "lb-mini lb-tel";
      pill.textContent = " " + PILLOLA;
      pill.setAttribute("title", "seduta salvata dal telefono");
      if (typeof padre.appendChild === "function") padre.appendChild(pill);
    }
    segnate += 1;
  });
  return { segnate: segnate };
}

/* La card «Dati dal telefono»: quante sedute ha trovato il telefono e quando
 * è l'ultima. Le due righe nascono qui (nessuna riga del v31 da toccare). */
function rigaCard(doc, chiave, etichetta) {
  const nota = doc.querySelector ? doc.querySelector("#st-telefono-nota") : null;
  const card = nota && nota.closest ? nota.closest(".st-card") : null;
  if (!card) return null;
  let riga = card.querySelector('[data-tel="' + chiave + '"]');
  if (!riga) {
    riga = doc.createElement("div");
    riga.className = "st-row";
    riga.setAttribute("data-tel", chiave);
    const nome = doc.createElement("span");
    nome.textContent = etichetta;
    const valore = doc.createElement("b");
    valore.setAttribute("data-tel-valore", chiave);
    riga.appendChild(nome);
    riga.appendChild(valore);
    if (nota && nota.parentNode === card && typeof card.insertBefore === "function") card.insertBefore(riga, nota);
    else if (typeof card.appendChild === "function") card.appendChild(riga);
  }
  return riga.querySelector ? riga.querySelector('[data-tel-valore="' + chiave + '"]') : null;
}

export function pittaCard(doc, esitoLetto) {
  const e = esitoLetto || ultimoEsito;
  const quante = rigaCard(doc, "sedute", "Sedute dal telefono");
  const ultima = rigaCard(doc, "ultima", "Ultima seduta dal telefono");
  if (!quante || !ultima) return { pittato: false };
  const stato = e ? e.stato : "attesa";
  if (stato === "letto") {
    const n = Number(e.trovati) || 0;
    quante.textContent = n + (n === 1 ? " seduta" : " sedute");
    ultima.textContent = dataItaliana(e.sedute && e.sedute[0] && e.sedute[0].data) || "—";
  } else if (stato === "vuoto") {
    quante.textContent = "0 sedute";
    ultima.textContent = "—";
  } else if (stato === "nessun-telefono") {
    quante.textContent = "nessun telefono con questo codice";
    ultima.textContent = "—";
  } else if (stato === "senza-codice" || stato === "serve-account" || stato === "attesa") {
    quante.textContent = "—";
    ultima.textContent = "—";
  } else {
    quante.textContent = "lettura non riuscita";
    ultima.textContent = "—";
  }
  return { pittato: true, stato: stato };
}

/* Avvio: una lettura sola per codice. Se l'utente è già noto (app-v31 chiama
 * dopo la zona B) si legge subito; altrimenti si aspetta la sessione, come fa
 * il check-in. Quando la lettura arriva buona, si chiama `suLettura` una volta:
 * app-v31 ridisegna Logbook e Curve con le sedute trovate. */
/* Passo 108 — un ponte solo, e si può richiamare: quando Alice salva o
 * cambia il codice in Impostazioni, o quando la sessione arriva dopo, la
 * lettura riparte da qui (stesse opzioni dell'avvio). */
let ultimeOpzioni = null;
export function rileggiSedute() {
  if (!ultimeOpzioni) return null;
  letturaFatta = "";
  inCorso = null;
  return avviaSeduteTelefono(ultimeOpzioni);
}

export async function avviaSeduteTelefono(opz) {
  const o = opz || {};
  ultimeOpzioni = o;
  const doc = o.documento || (typeof document !== "undefined" ? document : null);
  const win = o.finestra || (typeof window !== "undefined" ? window : null);
  if (!doc || !win) return null;
  const sdk = o.sdk || win.firebase;
  if (typeof o.suLettura === "function") suLettura = o.suLettura;

  let codice = "";
  try {
    codice = String(win.localStorage.getItem(CHIAVE_CODICE) || "").trim();
  } catch (e) {
    codice = "";
  }

  const chiave = codice.toLowerCase() + "|" + String(o.utente && o.utente.uid);
  if (letturaFatta === chiave) return ultimoEsito;
  if (inCorso) return inCorso;

  const esegui = async (utente) => {
    letturaFatta = chiave;
    const esitoLetto = await leggiSeduteTelefono({ sdk: sdk, utente: utente, codice: codice, sessioneDecisa: true, db: o.db });
    /* Passo 108 — una lettura che NON riesce non blocca il ponte per sempre:
     * si potrà rileggere (codice corretto, rete tornata, sessione arrivata).
     * Prima `letturaFatta` restava scritta e la pagina non ci riprovava più:
     * il Logbook restava vuoto senza dirlo. */
    if (!esitoLetto || esitoLetto.stato === "errore") letturaFatta = "";
    memorizza(esitoLetto);
    try { pittaCard(doc, esitoLetto); } catch (e) { /* la card resta com'è */ }
    if (esitoLetto.stato === "letto" && typeof suLettura === "function") {
      try { suLettura(esitoLetto); } catch (e) { /* il Logbook resta com'è */ }
    }
    return esitoLetto;
  };

  if (o.utente && puoLeggere(o.utente)) return esegui(o.utente);
  /* Il codice appena salvato in Impostazioni: la lettura riparte con quello. */
  if (!win.__bdSeduteCodiceAscolto) {
    win.__bdSeduteCodiceAscolto = true;
    win.addEventListener("bd-codice-telefono", () => {
      letturaFatta = "";
      inCorso = null;
      try { rileggiSedute(); } catch (e) { /* si riprova al prossimo giro */ }
    });
  }

  inCorso = attendiSessione(
    (function () {
      const app = appDiB(sdk);
      if (app && typeof app.auth === "function") { try { return app.auth(); } catch (e) { return null; } }
      return null;
    })(),
    { entro: Number(o.entro) > 0 ? Number(o.entro) : 0 }
  )
    .then((s) => {
      inCorso = null;
      if (!s || !puoLeggere(s.utente)) return null;
      return esegui(s.utente);
    })
    .catch(() => {
      inCorso = null;
      return null;
    });
  return inCorso;
}

/* Per le prove: si riparte da zero. */
export function dimentica() {
  ultime = [];
  ultimoEsito = null;
  zonaB = [];
  letturaFatta = "";
  inCorso = null;
  suLettura = null;
}

if (typeof globalThis !== "undefined") {
  globalThis.BD_SEDUTE_TELEFONO = {
    leggiSeduteTelefono,
    unisciConZonaB,
    conTelefono,
    ripetiConTelefono,
    pittaPillole,
    pittaCard,
    avviaSeduteTelefono,
    normalizzaSeduta,
    vociLogbook,
    chiaveSeduta,
    leSedute,
    esito
  };
}

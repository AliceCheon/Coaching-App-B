/* Barbell Diva B — il prescritto della settimana, in forma pura (passo 64).
 *
 * Il PC pubblica quello che la pagina Programma già legge: la scheda della
 * rotazione e i valori della settimana in corso (serie, ripetizioni, carico,
 * nota). Qui non si calcola niente di nuovo: si prendono i numeri della scheda
 * e si mettono in fila, in un elenco che il telefono sa mostrare.
 *
 * Nessun DOM, nessuna rete, nessuna scrittura: questo modulo si prova da solo
 * (tests/202-prescritto-settimana.test.mjs).
 */

import { valoriSettimana } from "./programma-consultabile.js";

export const COLLEZIONE = "prescrizioniTelefono";

const NON = "—";

function testo(v) {
  return v == null ? "" : String(v).trim();
}

/* Il carico scritto nella settimana vince su quello dell'esercizio: la colonna
 * dei chili segue le stesse regole di serie e ripetizioni. Se non c'è, resta
 * vuoto — il telefono non mostra «0 kg» al posto di un dato che non esiste. */
function caricoDi(esercizio, numero) {
  const p = (esercizio && esercizio.prescrizione) || {};
  const elenco = Array.isArray(p.elencoSettimane) ? p.elencoSettimane : [];
  const s = elenco[Math.max(0, (Number(numero) || 1) - 1)] || null;
  const dallaSettimana = testo(s && s.carico);
  if (dallaSettimana) return dallaSettimana;
  return testo(p.carico || p.kg || "");
}

/* La scheda che tocca adesso: quella dopo l'ultima seduta registrata nella
 * rotazione; senza sedute, la prima della rotazione. È la stessa logica che la
 * pagina Programma mostra a schermo, non un conto nuovo. */
function corpo(s) {
  if (!s || typeof s !== "object") return {};
  if (s.dati && typeof s.dati === "object") return s.dati.session || s.dati;
  return s;
}
function giorno(s) {
  const c = corpo(s);
  const grezzo = testo(c.dateInput || c.date || c.data || c.giorno || c.completedAt);
  const iso = grezzo.match(/^(\d{4}-\d{2}-\d{2})/);
  if (iso) return iso[1];
  const ita = grezzo.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  return ita ? ita[3] + "-" + ita[2].padStart(2, "0") + "-" + ita[1].padStart(2, "0") : "";
}
function completata(s) {
  const c = corpo(s);
  /* Cancellata dal Logbook: non conta come fatta, anche se lo status è
   * rimasto «completed» (il cestino scrive deletedAt). */
  const cancellata = testo(c.deletedAt || c.cancellataIl);
  const completataIl = testo(c.completedAt || c.completataIl || c.finishedAt);
  if (cancellata && !(completataIl && completataIl > cancellata)) return false;
  const stato = testo(c.status || c.stato).toLowerCase();
  if (["completed", "complete", "done", "finita", "finito", "completata", "completato", "closed", "chiusa"].includes(stato)) return true;
  if (["draft", "bozza", "planned", "programmata", "cancelled", "canceled", "annullata"].includes(stato)) return false;
  return Boolean(testo(c.completedAt || c.completataIl || c.finishedAt));
}

export function scegliScheda(schede, sedute, opzioni) {
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const elenco = Array.isArray(schede) ? schede.filter((s) => s && testo(s.codice)) : [];
  if (!elenco.length) return null;
  const codici = elenco.map((s) => testo(s.codice).toUpperCase());
  const programmaId = testo(o.programmaId || o.programId);
  const inizio = giorno({ dateInput: o.inizio });
  const oggi = giorno({ dateInput: o.oggi instanceof Date ? o.oggi.toISOString() : o.oggi }) || new Date().toISOString().slice(0, 10);
  const durata = Number(o.settimane) > 0 ? Math.round(Number(o.settimane)) : 8;
  const fine = inizio ? new Date(new Date(inizio + "T00:00:00").getTime() + durata * 7 * 86400000).toISOString().slice(0, 10) : "";
  const ultime = (Array.isArray(sedute) ? sedute : [])
    .filter((s) => {
      const c = corpo(s);
      const suo = testo(c.programId || c.programmaId || c.phaseId);
      const quando = giorno(s);
      if (!quando || quando > oggi || !completata(s)) return false;
      const dentroPeriodo = Boolean(inizio && quando >= inizio && quando < fine);
      const importataDaA = testo(c.source) === "A-import" || /^a-/.test(testo(s && s.id) || testo(c.id));
      const fase = testo(c.phase || c.fase).toLowerCase();
      const stessaFase = Boolean(fase && (fase === testo(o.fase || o.programmaFase).toLowerCase() || fase === testo(o.nome || o.programmaNome).toLowerCase()));
      const alias = Array.isArray(o.aliasId) ? o.aliasId.map(testo) : [];
      const settimana = Number(c.week || c.settimana || c.actualWeek || c.plannedWeek);
      const settimanaCalendario = inizio ? Math.floor((new Date(quando) - new Date(inizio)) / 604800000) + 1 : null;
      const coerentePeriodo = dentroPeriodo && settimana === settimanaCalendario;
      if (programmaId && suo && suo !== programmaId && alias.indexOf(suo) < 0 && !(coerentePeriodo && (importataDaA || stessaFase || ["app", "telefono"].indexOf(testo(c.source || c.fonte).toLowerCase()) >= 0))) return false;
      if (inizio && (quando < inizio || quando >= fine)) return false;
      return Boolean(suo || inizio);
    })
    .sort((a, b) => giorno(a).localeCompare(giorno(b)) || testo(corpo(a).completedAt || corpo(a).completataIl).localeCompare(testo(corpo(b).completedAt || corpo(b).completataIl)))
    .map((s) => { const c = corpo(s); return testo(c.sessionCode || c.codice || c.sc || c.scheda).toUpperCase().replace(/^S(\d+)$/, "$1"); })
    .filter(Boolean);
  /* Il codice può arrivare come «A» o «A6»: conta la prima lettera.
   * (Prima si prendeva l'ultimo carattere: «A6» diventava «6» e la scheda
   * A non veniva mai riconosciuta come ultima fatta.) */
  const letteraDi = (c) => (testo(c).toUpperCase().match(/^[A-Z]/) || [""])[0];
  const lettere = new Set(codici.map(letteraDi).filter(Boolean));
  let ultima = "";
  for (let i = ultime.length - 1; i >= 0; i -= 1) {
    const l = letteraDi(ultime[i]);
    if (lettere.has(l)) { ultima = l; break; }
  }
  if (!ultima) return { scheda: elenco[0], motivo: "prima scheda della rotazione", next: true };
  const indice = codici.findIndex((c) => letteraDi(c) === ultima);
  const dopo = elenco[(indice + 1) % elenco.length];
  return { scheda: dopo, motivo: "dopo la scheda " + ultima + ", tocca alla " + testo(dopo.codice), next: true };
}

/* I tempi dell'esercizio, dai campi veri della scheda (24/12/2026).
 * Prima `righePerSettimana` buttava via `valoriSettimana().recupero` e non
 * pubblicava TUT/PREP: sul telefono il timer partiva sempre dal default e
 * la riga TUT/REC/PREP restava vuota anche con la scheda compilata.
 * Campi reali: la prescrizione normalizzata (comune/schede-v2.js) porta
 * `recupero` e `tempo` (il TUT, «cadenza» nei documenti vecchi); la
 * settimana può riscrivere il recupero. PREP non ha un campo nell'editor:
 * si pubblica solo se il documento lo porta davvero (`prep`/
 * `preparazione`), mai un valore inventato. Vuoto resta vuoto. */
function tempiDi(e, numero, v) {
  const p = (e && e.prescrizione) || {};
  const elenco = Array.isArray(p.elencoSettimane) ? p.elencoSettimane : [];
  const settimana = elenco[Math.max(0, (Number(numero) || 1) - 1)] || {};
  const primo = (...valori) => {
    for (const x of valori) { const s = testo(x); if (s) return s; }
    return "";
  };
  const rec = primo(v && v.recupero, settimana.recupero, settimana.rec, settimana.rest,
    p.recupero, p.rec, p.rest, e && e.recupero, e && e.rec, e && e.REC);
  const tut = primo(settimana.tut, settimana.tempo, settimana.cadenza,
    p.tut, p.tempo, p.cadenza, e && e.tut, e && e.TUT, e && e.tempo, e && e.cadenza);
  const prep = primo(settimana.prep, settimana.preparazione,
    p.prep, p.preparazione, p.setup, e && e.prep, e && e.PREP, e && e.preparazione);
  return { rec: rec, tut: tut, prep: prep };
}

/* Le righe del prescritto per una scheda e una settimana.
 * Forma concordata: { nome, distretto, serie, ripetizioni, kg, note, ordine }
 * più i tempi veri della scheda { rec, recupero, tut, prep } (vuoti se la
 * scheda non li scrive: il telefono dichiara il default, non lo nasconde). */
export function righePerSettimana(scheda, numero) {
  const s = scheda || {};
  const esercizi = Array.isArray(s.esercizi) ? s.esercizi : [];
  /* Superserie (24/12/2026, scelta B di Alice): il legame `sup` della scheda
   * viaggia fino al telefono, altrimenti sul telefono le superserie non
   * esistono. Solo i tratti di fila di almeno due esercizi con lo stesso
   * `sup` sono un gruppo (stessa regola del PC, supAttivi): una riga rimasta
   * sola col campo non e' una superserie e arriva senza legame. */
  const supDi = esercizi.map((e) => testo(e && e.sup));
  const inGruppo = supDi.map((sup, i) => !!sup &&
    (supDi[i - 1] === sup || supDi[i + 1] === sup));
  return esercizi.map((e, i) => {
    const v = valoriSettimana(e, numero);
    const tempi = tempiDi(e, numero, v);
    return {
      nome: testo(e && e.nome) || NON,
      distretto: testo(e && e.distretto) || NON,
      serie: testo(v.serie) || NON,
      ripetizioni: testo(v.ripetizioni) || NON,
      kg: caricoDi(e, numero),
      rec: tempi.rec,
      recupero: tempi.rec,
      tut: tempi.tut,
      prep: tempi.prep,
      sup: inGruppo[i] ? supDi[i] : "",
      note: testo(e && e.nota),
      ordine: i + 1
    };
  });
}

/* «3×8 · 60 kg» — quello che il telefono scrive accanto al fatto. Se il carico
 * non è scritto nella scheda, la riga finisce dopo il «×»: niente zeri finti. */
export function testoPrescritto(riga) {
  const r = riga || {};
  const serie = testo(r.serie) || NON;
  const rip = testo(r.ripetizioni) || NON;
  const kg = testo(r.kg);
  return serie + "×" + rip + (kg ? " · " + kg + " kg" : "");
}

/* Il confronto tra la settimana che si sta segnando e quella pubblicata.
 * Restituisce { uguale, testo } — con il testo vuoto quando coincidono. */
export function confrontoSettimana(pubblicata, inCorso) {
  const a = Number(pubblicata);
  const b = Number(inCorso);
  if (!Number.isFinite(a) || a <= 0) return { uguale: true, testo: "" };
  if (!Number.isFinite(b) || b <= 0) return { uguale: true, testo: "" };
  if (a === b) return { uguale: true, testo: "" };
  return { uguale: false, testo: "stai segnando la settimana " + b + ", la scheda è la " + a };
}

/* Passo 78 — tutte le schede del programma per la settimana in corso.
 * { A: { esercizi: [...] }, B: {...} } — solo le schede che il programma ha
 * davvero e che hanno almeno un esercizio: quelle che mancano restano assenti,
 * non vuote, così il telefono sa quali tasti accendere e quali no. */
export function schedePerPubblicazione(schede, numero) {
  const mappa = {};
  (Array.isArray(schede) ? schede : []).forEach((s) => {
    /* Passo 78b — il codice della scheda non è sempre una lettera sola: nel
     * programma di Alice convivono «A» e «A6» (le sedute vecchie hanno codici
     * con la cifra). Tenendo solo /^[A-Z]$/ le schede con la cifra sparivano e
     * il telefono le mostrava spente pur esistendo. Si prende la prima
     * lettera; a parità vince la scheda con più esercizi, mai l'ultima letta. */
    const lettera = (testo(s && s.codice).toUpperCase().match(/^[A-Z]/) || [""])[0];
    if (!lettera) return;
    const righe = righePerSettimana(s, numero);
    if (!righe.length) return;
    const gia = mappa[lettera];
    if (!gia || righe.length > gia.esercizi.length) mappa[lettera] = { esercizi: righe };
  });
  return mappa;
}

/* Il documento da scrivere: tutto quello che serve al telefono, niente altro. */
export function documentoPrescrizione(opz) {
  const o = opz || {};
  const righe = Array.isArray(o.esercizi) ? o.esercizi : [];
  const doc = {
    scheda: testo(o.scheda) || NON,
    settimana: Number(o.settimana) || 1,
    esercizi: righe,
    uid: testo(o.uid)
  };
  /* Passo 78 — le altre schede della settimana, se ci sono. Il campo `esercizi`
   * resta quello di sempre: un telefono vecchio continua a leggere quello. */
  const schede = o.schede && typeof o.schede === "object" ? o.schede : null;
  if (schede && Object.keys(schede).length) doc.schede = schede;
  /* Il programma attivo viaggia con la pubblicazione: senza nome, il telefono
   * non può dire se le schede sono del programma nuovo o di quello vecchio.
   * Si riscrive sempre (anche null) così un cambio programma non lascia
   * il nome precedente nel documento unito con merge. */
  const prog = o.programma && typeof o.programma === "object" ? o.programma : null;
  doc.programma = prog && testo(prog.nome) ? { nome: testo(prog.nome), id: testo(prog.id) || null } : null;
  /* v2.05 — il «Messaggio per l'atleta (all'apertura)» del PC
   * (profilo.messaggio del programma) viaggia col documento: prima restava
   * solo sul PC e il telefono non poteva mostrarlo. Si riscrive sempre,
   * anche vuoto, così cancellarlo sul PC lo toglie anche dal telefono
   * (scrittura con merge: un campo assente lascerebbe il vecchio). */
  doc.messaggioAtleta = testo(o.messaggioAtleta != null ? o.messaggioAtleta : o.messaggio).slice(0, 1000);
  return doc;
}

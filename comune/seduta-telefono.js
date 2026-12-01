/* Barbell Diva B — la seduta che arriva dal telefono (passo 61).
 *
 * Funzioni pure, nessuna scrittura: il telefono scrive in mobile/sedute.js, il
 * PC legge in desktop/sedute-telefono-pc.js. Qui la forma in comune.
 *
 * La forma è QUELLA CHE IL PC GIÀ LEGGE (comune/logbook.js): il documento porta
 * `session` con exercises[{name, sets:[{kg,reps}]}] e journal{nota}; il PC lo
 * traduce in {id, d, pn, sc, nm, w, st, dur, jr, pg, ex, so} con `so` che vale
 * «telefono». Se il PC non lo riconoscesse, si aggiusta il telefono: qui il PC
 * non si tocca.
 *
 * Doppio id: se il telefono manda una seduta con lo stesso id di una del PC,
 * vince quella del PC e l'altra si scarta DICENDOLO (contata, non nascosta).
 */

import { uidDaCodice } from "./checkin-telefono.js";

export const COLLEZIONE_RADICE = "seduteTelefono";
export const SOTTOCOLLEZIONE = "sedute";
export const MARCA_TELEFONO = "telefono";

function testo(v) {
  return v == null ? "" : String(v).trim();
}
function due(n) {
  return (n < 10 ? "0" : "") + n;
}

/* La data del giorno nel fuso del telefono: la stessa di checkins. */
export function giornoLocale(d) {
  const x = d instanceof Date ? d : new Date();
  return x.getFullYear() + "-" + due(x.getMonth() + 1) + "-" + due(x.getDate());
}

/* L'id della seduta: giorno + scheda. Due salvataggi dello stesso giorno sulla
 * stessa scheda sono la stessa seduta, e si aggiornano invece di duplicarsi. */
export function idSeduta(giorno, scheda) {
  const s = testo(scheda).replace(/\s+/g, "").toUpperCase() || "X";
  return testo(giorno) + "-" + s;
}

function numeroONull(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/* Il documento da scrivere. Le serie vuote (0 ripetizioni e 0 kg) non si
 * salvano: sono righe appena aggiunte, non lavoro fatto. Gli esercizi senza
 * nessuna serie restano fuori, invece di comparire vuoti nel Logbook. */
export function documento(dati) {
  const d = dati || {};
  const giorno = testo(d.giorno);
  const scheda = testo(d.scheda).toUpperCase();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(giorno)) throw new Error("giorno non valido");
  if (!scheda) throw new Error("scheda non indicata");
  const esercizi = (d.esercizi || [])
    .map((e) => {
      const nome = testo(e && e.nome);
      const serie = (e && e.serie ? e.serie : [])
        .map((s) => ({ kg: numeroONull(s && s.kg), reps: numeroONull(s && s.reps) }))
        .filter((s) => s.kg != null || (s.reps != null && s.reps > 0))
        .map((s) => ({ kg: s.kg == null ? 0 : s.kg, reps: s.reps == null ? 0 : s.reps }));
      return nome && serie.length ? { name: nome, sets: serie } : null;
    })
    .filter(Boolean);
  if (!esercizi.length) throw new Error("nessuna serie da salvare: aggiungi un esercizio e almeno una serie");
  const settimana = Number(d.settimana);
  const session = {
    id: idSeduta(giorno, scheda),
    dateInput: giorno,
    sessionCode: scheda,
    week: Number.isInteger(settimana) && settimana > 0 ? settimana : null,
    source: MARCA_TELEFONO,
    exercises: esercizi,
    journal: { nota: testo(d.nota) }
  };
  const totale = esercizi.reduce((acc, e) => acc + e.sets.length, 0);
  return { session, serie: totale };
}

/* --- lettura lato PC: documento → forma del Logbook ---------------------- */
function dataItaliana(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(testo(iso));
  return m ? m[3] + "/" + m[2] + "/" + m[1] : "";
}
function chiaveData(d) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(testo(d));
  return m ? m[3] + m[2] + m[1] : "";
}

export function sedutaDaDocumento(dato, fallbackId) {
  const s = dato && dato.session ? dato.session : null;
  if (!s) return null;
  const esercizi = Array.isArray(s.exercises) ? s.exercises : [];
  const ex = [];
  esercizi.forEach((e) => {
    const nome = testo(e && e.name);
    if (!nome) return;
    const serie = (e.sets || [])
      .map((x) => {
        const kg = numeroONull(x && x.kg);
        const reps = numeroONull(x && x.reps);
        if (kg == null && reps == null) return null;
        return [kg, reps, null, null];
      })
      .filter(Boolean);
    ex.push({ n: nome, cs: serie, tel: true });
  });
  const jr = s.journal && testo(s.journal.nota) ? { e: null, r: null, m: "", nt: testo(s.journal.nota) } : null;
  return {
    id: testo(s.id) || testo(fallbackId),
    d: dataItaliana(s.dateInput),
    pn: "",
    sc: testo(s.sessionCode),
    nm: "",
    w: s.week == null ? "" : s.week,
    st: "completed",
    dur: null,
    jr,
    pg: null,
    ex,
    so: MARCA_TELEFONO,
    tel: true
  };
}

/* Le sedute del telefono, dalla più recente. */
export function seduteDaDocumenti(elenco) {
  const out = (elenco || [])
    .map((d) => sedutaDaDocumento(d && d.dato ? d.dato : d, d && d.id))
    .filter(Boolean);
  out.sort((a, b) => chiaveData(b.d).localeCompare(chiaveData(a.d)) || String(b.id).localeCompare(String(a.id)));
  return out;
}

/* L'unione con le sedute del PC: vince il PC, il doppione si conta. */
export function unisci(sedutePc, seduteTelefono) {
  const pc = (sedutePc || []).filter((s) => s && typeof s === "object");
  const visti = Object.create(null);
  pc.forEach((s) => {
    visti[testo(s.id)] = true;
  });
  const tenute = [];
  let doppioni = 0;
  (seduteTelefono || []).forEach((s) => {
    if (!s) return;
    if (visti[testo(s.id)]) {
      doppioni += 1;
      return;
    }
    visti[testo(s.id)] = true;
    tenute.push(s);
  });
  const tutte = pc.concat(tenute).sort((a, b) => chiaveData(b.d).localeCompare(chiaveData(a.d)) || String(b.id).localeCompare(String(a.id)));
  return { sedute: tutte, dalTelefono: tenute.length, doppioni, elencoTelefono: tenute };
}

/* Il codice incollato sul PC → uid: 8 caratteri si risolvono fra gli uid visti
 * nei check-in (la stessa regola del passo 60); lo uid intero vale da sé. */
export function uidDaCodiceSedute(codice, uidVisti) {
  const c = testo(codice);
  if (c.length > 8) return { uid: c, motivo: null };
  return uidDaCodice(uidVisti, c);
}

/* La frase che il PC mostra: un numero vero o il vuoto dichiarato. */
export function testoStato(info) {
  const i = info || {};
  if (i.stato === "errore") return "Nessuna seduta dal telefono · lettura non riuscita" + (i.motivo ? " · " + i.motivo : "");
  if (i.stato === "senza-codice") return "Nessuna seduta dal telefono · nessun codice incollato";
  if (i.stato === "senza-uid") return "Nessuna seduta dal telefono · " + (i.motivo || "il codice non è ancora risolvibile");
  if (i.stato === "vuoto") return "Nessuna seduta dal telefono · il telefono non ne ha ancora inviata";
  const n = Number(i.dalTelefono) || 0;
  const d = Number(i.doppioni) || 0;
  return (n === 1 ? "1 seduta dal telefono" : n + " sedute dal telefono") +
    (d ? " · " + d + (d === 1 ? " doppione ignorato" : " doppioni ignorati") + " (vince quella del PC)" : " · nessun doppione");
}

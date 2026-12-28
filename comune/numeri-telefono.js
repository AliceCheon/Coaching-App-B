/* Barbell Diva B — i numeri veri che il PC manda al telefono (passo 65).
 *
 * Funzioni PURE: nessun DOM, nessuna rete, nessuna scrittura. Prendono i dati
 * che il PC ha davvero (anagrafica, ultimo check-in, pesate, sedute) e
 * costruiscono l'oggetto `numeri` che vive accanto a scheda e settimana dentro
 * `prescrizioniTelefono/{codice}`.
 *
 * Regola secca: se un dato non c'è, il campo resta null e `motivi` dice perché.
 * Niente medie, niente stime, niente valori d'esempio mescolati ai veri.
 *
 * Guardia 02: niente `new Map` e niente `new Set` qui; si usano oggetti
 * Object.create(null) e array con indexOf.
 */

import { validaFaseAlimentazione } from "./fase-alimentazione.js?v=b2.59-passo128-audit-dashboard-20261223";
import { statoCiclo } from "./ciclo.js?v=b2.59-passo128-audit-dashboard-20261223";
import { nomeCanonico, normalizzaNome } from "./riconoscimento-esercizio.js?v=b2.59-passo128-audit-dashboard-20261223";

const GIORNI = ["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"];
const MESI = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];

export const GIORNI_CHECKIN = 7;
export const GIORNI_PESO = 30;
export const GIORNI_SEDUTE = 28;
/* Passo 70 — la storia che il PC manda alla Diva: 14 check-in e 20 sedute. */
export const STORICO_CHECKIN = 14;
export const SEDUTE_RECENTI = 20;
/* v2.14 — Logbook telefono: tutte le sedute importate/recenti in forma
 * riassuntiva. 240 righe coprono le 119 attuali con margine e restano
 * lontane dal limite documento Firestore; totale/troncato dichiarati. */
export const LOGBOOK_TELEFONO = 240;
export const STORICO_ESERCIZIO_OCCORRENZE = 12;

export const MOTIVO = Object.freeze({
  atleta: "anagrafica non registrata sul PC",
  checkin: "nessun check-in negli ultimi 7 giorni",
  peso: "nessun peso registrato",
  passi: "nessun passo registrato",
  sedute: "nessuna seduta nelle ultime 4 settimane",
  progresso: "meno di 2 sedute per esercizio nelle ultime 4 settimane",
  ciclo: "ciclo non registrato",
  macro: "macro non tracciati",
  alimentazione: "alimentazione non tracciata"
});

function due(n) {
  return (n < 10 ? "0" : "") + n;
}

export function numero(v) {
  /* Vuoto non è zero: Number(null) e Number("") valgono 0, e uno 0
   * inventato diventava per esempio «sonno scarso» con 8,83 h. */
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/* Un istante da Date, Timestamp di Firestore, secondi o stringa ISO. */
export function istante(v) {
  if (v == null || v === "") return null;
  if (v instanceof Date) return isNaN(v.getTime()) ? null : v;
  if (typeof v.toDate === "function") {
    try {
      const d = v.toDate();
      return d instanceof Date && !isNaN(d.getTime()) ? d : null;
    } catch (e) {
      return null;
    }
  }
  if (typeof v === "object") {
    if (typeof v.seconds === "number") return new Date(v.seconds * 1000);
    if (typeof v._seconds === "number") return new Date(v._seconds * 1000);
  }
  const italiano = String(v).trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (italiano) {
    const d = new Date(Number(italiano[3]), Number(italiano[2]) - 1, Number(italiano[1]));
    return d.getDate() === Number(italiano[1]) && d.getMonth() === Number(italiano[2]) - 1 ? d : null;
  }
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
}

export function isoGiorno(d) {
  const x = istante(d) || new Date();
  return x.getFullYear() + "-" + due(x.getMonth() + 1) + "-" + due(x.getDate());
}

/* «Martedì 1 dic» — la riga OGGI della Dashboard, presa dal calendario vero. */
export function dataLunga(d) {
  const x = istante(d) || new Date();
  const g = GIORNI[x.getDay()];
  return g.charAt(0).toUpperCase() + g.slice(1) + " " + x.getDate() + " " + MESI[x.getMonth()];
}

/* «29 nov» — la data breve delle carte. */
export function dataBreve(v) {
  const x = istante(v);
  if (!x) return "";
  return x.getDate() + " " + MESI[x.getMonth()];
}

function giorniFa(giorno, adessoISO) {
  const a = istante(giorno);
  const b = istante(adessoISO);
  if (!a || !b) return null;
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

function pulito(v) {
  return v == null ? "" : String(v).trim();
}

/* --- peso: punti degli ultimi 30 giorni e trend dai punti veri ----------- */
export function trendDaPunti(punti, adesso) {
  const elenco = (Array.isArray(punti) ? punti : [])
    .map((p) => {
      const kg = numero(p && (p.kg != null ? p.kg : p["peso"]));
      const quando = istante(p && (p.data || p.giorno));
      return kg == null || !quando ? null : { data: isoGiorno(quando), kg: Math.round(kg * 10) / 10, quando: quando };
    })
    .filter(Boolean)
    .filter((p) => {
      const g = giorniFa(p.quando, adesso);
      return g != null && g >= 0 && g <= GIORNI_PESO;
    });
  elenco.sort((a, b) => a.quando.getTime() - b.quando.getTime());
  const giorni = elenco.map((p) => ({ data: p.data, kg: p.kg }));
  if (giorni.length < 2) {
    return { giorni: giorni, trend: null, da: giorni.length ? giorni[0].kg : null, a: giorni.length ? giorni[giorni.length - 1].kg : null };
  }
  const primo = giorni[0].kg;
  const ultimo = giorni[giorni.length - 1].kg;
  const delta = Math.round((ultimo - primo) * 10) / 10;
  return { giorni: giorni, trend: delta === 0 ? "pari" : delta < 0 ? "giu" : "su", delta: delta, da: primo, a: ultimo };
}

/* --- sedute: numero, volume, ultima, per scheda -------------------------- */
export function volumeSeduta(s) {
  const esercizi = (s && (s.esercizi || s.exercises || s.ex)) || [];
  let totale = 0;
  let trovato = false;
  (Array.isArray(esercizi) ? esercizi : []).forEach((e) => {
    const serie = (e && (e.serie || e.sets || e.completedSets || e.cs)) || [];
    (Array.isArray(serie) ? serie : []).forEach((x) => {
      const kg = numero(Array.isArray(x) ? x[0] : x && (x.kg != null ? x.kg : (x.peso != null ? x.peso : x.carico)));
      const rip = numero(Array.isArray(x) ? x[1] : x && (x.rip != null ? x.rip : (x.reps != null ? x.reps : x.ripetizioni)));
      if (kg != null && kg > 0 && rip != null && rip > 0) {
        totale += kg * rip;
        trovato = true;
      }
    });
  });
  return trovato ? Math.round(totale) : null;
}

export function codiceSeduta(s) {
  const grezzo = pulito(s && (s.sessionCode || s.codice || s.sc || s.scheda));
  return grezzo ? grezzo.toUpperCase().replace(/^S(\d+)$/, "$1") : "";
}

/* In zona B la seduta è annidata: {id, dati:{…, session:{…}}}. Chi legge fa
 * `dati.session || dati`; qui si fa lo stesso, così valgono entrambe le forme
 * (piatta nei test, annidata in produzione). */
export function corpoSeduta(s) {
  if (!s || typeof s !== "object") return Object.create(null);
  if (s.dati && typeof s.dati === "object") return s.dati.session || s.dati;
  return s;
}

export function quandoSeduta(s) {
  const c = corpoSeduta(s);
  return istante(c.date || c.dateInput || c.data || c.giorno || c.inizio ||
    (s && (s.data || s.giorno)));
}

/* Una riga della storia: giorno, codice della scheda, volume se le serie lo dicono. */
export function rigaSeduta(s) {
  const c = corpoSeduta(s);
  const quando = quandoSeduta(s);
  if (!quando) return null;
  const v = volumeSeduta(c);
  return {
    giorno: isoGiorno(quando),
    codice: codiceSeduta(c) || "—",
    volume: v != null ? v : numero(c && c.volume)
  };
}

/* Fino a 20 sedute, dalla più recente: la storia che serve alla Diva sul PC. */
export function seduteRecentiDa(elenco, limite) {
  const max = Number(limite) > 0 ? Math.round(Number(limite)) : SEDUTE_RECENTI;
  return (Array.isArray(elenco) ? elenco : [])
    .map(rigaSeduta)
    .filter(Boolean)
    .sort((a, b) => String(b.giorno).localeCompare(String(a.giorno)))
    .slice(0, max);
}

function eserciziSeduta(c) {
  const e = c && (c.exercises || c.esercizi || c.ex);
  return Array.isArray(e) ? e : [];
}
/* Garmin vero della seduta, ripulito: campi assenti restano assenti,
 * un oggetto tutto null non conta come Garmin (prima vinceva nel dedupe
 * una copia senza chip). */
function garminSeduta(g) {
  if (!g || typeof g !== "object") return null;
  const campo = (v, min, max) => {
    const n = v == null || v === "" ? null : numero(v);
    return n != null && n >= min && n <= max ? Math.round(n) : null;
  };
  const pulitoGarmin = {};
  const durata = campo(g.durataMinuti, 1, 1440); if (durata != null) pulitoGarmin.durataMinuti = durata;
  const calorie = campo(g.calorieAttive, 0, 10000); if (calorie != null) pulitoGarmin.calorieAttive = calorie;
  const medio = campo(g.battitoMedio, 25, 240); if (medio != null) pulitoGarmin.battitoMedio = medio;
  const massimo = campo(g.battitoMax, 25, 240); if (massimo != null) pulitoGarmin.battitoMax = massimo;
  if (!Object.keys(pulitoGarmin).length) return null;
  if (pulito(g.inizio)) pulitoGarmin.inizio = pulito(g.inizio);
  if (pulito(g.fine)) pulitoGarmin.fine = pulito(g.fine);
  return pulitoGarmin;
}
function completezzaGarmin(g) {
  if (!g) return 0;
  return ["durataMinuti", "calorieAttive", "battitoMedio", "battitoMax"]
    .filter((k) => g[k] != null).length;
}
/* La riga che vince il dedupe eredita durata/Garmin campo per campo
 * dalla copia scartata: esercizi della vincente, chip di entrambe. */
function ereditaGarmin(vincente, altra) {
  const garmin = garminSeduta(Object.assign({}, altra && altra.garmin, vincente && vincente.garmin));
  const durata = numero(vincente && vincente.durataMinuti) > 0 ? Math.round(numero(vincente.durataMinuti))
    : numero(altra && altra.durataMinuti) > 0 ? Math.round(numero(altra.durataMinuti))
    : garmin && garmin.durataMinuti > 0 ? garmin.durataMinuti : null;
  return Object.assign({}, vincente, {
    durataMinuti: durata,
    garmin: garmin,
    inizio: (vincente && vincente.inizio) || (altra && altra.inizio) || null,
    fine: (vincente && vincente.fine) || (altra && altra.fine) || null
  });
}
function durataMinutiSeduta(c) {
  const sec = numero(c && (c.totalDurationSeconds != null ? c.totalDurationSeconds : c.total));
  if (sec != null && sec > 0) return Math.max(1, Math.round(sec / 60));
  const min = numero(c && (c.durataMinuti != null ? c.durataMinuti : (c.durata != null ? c.durata : c.durationMinutes))); if (min == null && c && c.garmin) return numero(c.garmin.durataMinuti) > 0 ? Math.round(numero(c.garmin.durataMinuti)) : null;
  return min != null && min > 0 ? Math.round(min) : null;
}
/* Tutte le sedute completate/importate, più recente prima. Deduplica per id
 * (o giorno+scheda+settimana+esercizi), scarta cancellate/bozze/future.
 * Niente esercizi interi nel documento telefono: solo il riassunto Logbook. */
function nomeProgrammaSeduta(c, programmi) {
  const diretto = pulito(c.programmaNome || c.programName || c.programma || c.programTitle);
  if (diretto) return diretto;
  const id = pulito(c.programId || c.programmaId || c.phaseId);
  const fase = pulito(c.phase || c.fase);
  const lista = Array.isArray(programmi) ? programmi : [];
  for (const p of lista) {
    if (!p || typeof p !== "object") continue;
    const nome = pulito(p.nome || p.name || p.title);
    const ids = [p.id, p.docId, p.programId, p.originalProgramId, p.sourceProgramId, p.importedProgramId].concat(Array.isArray(p.aliasId) ? p.aliasId : []).map(pulito).filter(Boolean);
    if (id && ids.indexOf(id) >= 0 && nome) return nome;
    if (fase && nome && fase.toLowerCase() === nome.toLowerCase()) return nome;
  }
  if (fase && ["volume","intensita","intensità"].indexOf(fase.toLowerCase()) < 0) return fase;
  return fase ? fase.charAt(0).toUpperCase() + fase.slice(1) : "Programma non registrato";
}
export function logbookTelefonoDa(elenco, limite, adesso, programmi) {
  const max = Number(limite) > 0 ? Math.round(Number(limite)) : LOGBOOK_TELEFONO;
  const oggi = isoGiorno(adesso || new Date());
  const viste = Object.create(null);
  const righe = [];
  (Array.isArray(elenco) ? elenco : []).forEach((s) => {
    const c = corpoSeduta(s);
    if (!c) return;
    const cancellata = pulito(c.deletedAt || c.cancellataIl);
    const completata = pulito(c.completedAt || c.completataIl);
    const risalvata = !!(cancellata && completata && completata > cancellata);
    if (cancellata && !risalvata) return;
    const stato = pulito(c.status || c.stato).toLowerCase();
    if (!risalvata && ["draft","bozza","planned","programmata","cancelled","canceled","annullata"].indexOf(stato) >= 0) return;
    if (!sedutaCompletata(s) && stato) return;
    const quando = quandoSeduta(s);
    if (!quando) return;
    const giorno = isoGiorno(quando);
    if (giorno > oggi) return;
    const codice = codiceSeduta(c) || "—";
    const settimana = settimanaSeduta(s);
    const esercizi = eserciziSeduta(c).length;
    const id = pulito((s && s.id) || c.id);
    /* v2.17: stessa data+scheda da fonti diverse (importata/telefono/prova)
     * è UNA riga: resta la più completa, non la prima incontrata. */
    const chiave = [giorno,codice].join("|");
    const fonteGrezza = pulito(c.source || c.fonte).toLowerCase();
    righe.push({
      id: id || chiave,
      giorno,
      codice,
      settimana,
      esercizi,
      durataMinuti: durataMinutiSeduta(c),
      volume: volumeSeduta(c),
      fonte: fonteGrezza === "a-import" || /^a-/.test(id) ? "importata" : fonteGrezza === "telefono" || fonteGrezza === "app" ? "app" : fonteGrezza || null,
      programmaNome: nomeProgrammaSeduta(c, programmi),
      programmaId: pulito(c.programId || c.programmaId || c.phaseId) || null,
      fase: pulito(c.phase || c.fase) || null,
      garmin: garminSeduta(c.garmin),
      inizio: pulito(c.inizio) || (c.garmin && pulito(c.garmin.inizio)) || null,
      fine: pulito(c.fine) || (c.garmin && pulito(c.garmin.fine)) || null,
      completataIl: istante(c.completedAt || c.completataIl || c.finishedAt) ? istante(c.completedAt || c.completataIl || c.finishedAt).toISOString() : null,
      modificataIl: istante(c.modificataIl) ? istante(c.modificataIl).toISOString() : null
    });
  });
  const perChiave = Object.create(null);
  righe.forEach((r) => {
    /* Due importate distinte stesso giorno+scheda restano due sedute vere. */
    const k = r.fonte === "importata" && r.id ? "id|" + r.id : r.giorno + "|" + r.codice + "|" + (r.settimana || "");
    const old = perChiave[k];
    /* Anche la completezza Garmin conta: a parita' di esercizi/volume
     * vince la copia coi chip, e comunque la vincente eredita i campi
     * Garmin/durata dell'altra (mai chip persi nel dedupe). */
    const punteggio = (x) => [x.esercizi || 0, x.volume || 0, completezzaGarmin(x.garmin), x.durataMinuti || 0];
    if (!old) { perChiave[k] = r; return; }
    const pr = punteggio(r), po = punteggio(old);
    let migliore = false;
    for (let i=0;i<pr.length;i++){ if(pr[i]!==po[i]){ migliore=pr[i]>po[i]; break; } }
    if (!migliore && pr.join()===po.join() && String(r.completataIl||"") > String(old.completataIl||"")) migliore = true;
    perChiave[k] = migliore ? ereditaGarmin(r, old) : ereditaGarmin(old, r);
  });
  /* Seduta modificata con la matita sul telefono: la sua riga sostituisce
   * le copie vecchie stesso giorno+scheda anche se ha meno esercizi
   * (esercizio cancellato) o un id importato diverso. */
  const modificate = Object.create(null);
  righe.forEach((r) => { if (r.modificataIl) { const k = r.giorno + "|" + r.codice; if (!modificate[k] || r.modificataIl > modificate[k]) modificate[k] = r.modificataIl; } });
  const uniche = Object.keys(perChiave).map((k) => perChiave[k])
    .filter((r) => { const m = modificate[r.giorno + "|" + r.codice]; return !m || r.modificataIl === m; })
    /* La riga modificata con la matita resta l'unica, ma eredita
     * durata/Garmin dalle copie vecchie scartate stesso giorno+scheda. */
    .map((r) => {
      if (!r.modificataIl) return r;
      let unita = r;
      righe.forEach((altra) => {
        if (altra !== r && altra.giorno === r.giorno && altra.codice === r.codice) unita = ereditaGarmin(unita, altra);
      });
      return unita;
    });
  uniche.sort((a,b) => String(b.giorno).localeCompare(String(a.giorno)) || String(b.completataIl || "").localeCompare(String(a.completataIl || "")) || String(b.id).localeCompare(String(a.id)));
  return { sedute: uniche.slice(0,max), totale: uniche.length, pubblicate: Math.min(uniche.length,max), troncato: uniche.length > max, ultima: uniche.length ? uniche[0].giorno : null };
}


function serieStorico(e) {
  let grezze = e && (e.completedSets || e.serie || e.sets || e.cs);
  if (!Array.isArray(grezze)) {
    const valori = e && Array.isArray(e.setValues) ? e.setValues : [];
    grezze = valori.map((kg) => ({ kg }));
  }
  return grezze.map((x,i) => {
    const o = Array.isArray(x) ? {kg:x[0],reps:x[1],rpe:x[2],rir:x[3]} : (x||{});
    const repsGrezze=o.reps!=null?o.reps:(o.rip!=null?o.rip:o.ripetizioni);
    /* Corpo libero: kg assente resta null (numero(null) farebbe 0 e la
     * serie 7 rep senza kg spariva o usciva «0 kg»). */
    const kgGrezzo=o.kg!=null?o.kg:(o.peso!=null?o.peso:o.carico);
    const voce={set:i+1,kg:kgGrezzo==null||kgGrezzo===""?null:numero(kgGrezzo),reps:repsGrezze==null||repsGrezze===""?null:numero(repsGrezze),repsTesto:pulito(repsGrezze)||null,rpe:o.rpe==null||o.rpe===""?null:numero(o.rpe),rir:o.rir==null||o.rir===""?null:numero(o.rir),fatto:!!o.fatto};
    return voce.kg!=null||voce.reps!=null||voce.repsTesto||voce.rpe!=null||voce.rir!=null||voce.fatto?voce:null;
  }).filter(Boolean);
}
/* v2.15 — storico esercizio vero per Live: ultime occorrenze dal Logbook
 * completo (importate incluse), alias catalogo risolti, serie reali. */
export function storicoEserciziTelefonoDa(elenco, limite, adesso) {
  const max=Number(limite)>0?Math.round(Number(limite)):STORICO_ESERCIZIO_OCCORRENZE;
  const oggi=isoGiorno(adesso||new Date()); const per=Object.create(null); const viste=Object.create(null);
  /* Matita Logbook: per quel giorno+scheda conta solo la seduta modificata
   * piu' recente; le copie vecchie non fanno ricomparire esercizi tolti. */
  const modificate=Object.create(null);
  (Array.isArray(elenco)?elenco:[]).forEach((s)=>{
    const c=corpoSeduta(s); const quando=istante(c&&c.modificataIl); if(!quando)return;
    const giorno=isoGiorno(quandoSeduta(s)); const k=giorno+"|"+(codiceSeduta(c)||"—");
    if(!modificate[k]||quando.toISOString()>modificate[k])modificate[k]=quando.toISOString();
  });
  (Array.isArray(elenco)?elenco:[]).forEach((s)=>{
    const c=corpoSeduta(s); if(!c||c.deletedAt||c.cancellataIl)return;
    const stato=pulito(c.status||c.stato).toLowerCase();
    if(["draft","bozza","planned","programmata","cancelled","canceled","annullata"].indexOf(stato)>=0)return;
    if(!sedutaCompletata(s)&&stato)return;
    const quando=quandoSeduta(s); if(!quando)return; const giorno=isoGiorno(quando); if(giorno>oggi)return;
    const modQuando=modificate[giorno+"|"+(codiceSeduta(c)||"—")];
    if(modQuando&&(!istante(c.modificataIl)||istante(c.modificataIl).toISOString()!==modQuando))return;
    const id=pulito((s&&s.id)||c.id)||[giorno,codiceSeduta(c),settimanaSeduta(s)||""].join("|");
    eserciziSeduta(c).forEach((e)=>{
      const nomeGrezzo=pulito(e&&(e.name||e.nome||e.esercizio)); if(!nomeGrezzo)return;
      const nome=nomeCanonico(nomeGrezzo); const chiave=normalizzaNome(nome); if(!chiave)return;
      const serie=serieStorico(e);
      const nota=pulito(e.userNote||e.nota||e.note||e.notes)||null;
      /* v2.41 — la nota senza serie non si perde: l'occorrenza resta nello
       * storico con la sua nota, anche se quel giorno non ha segnato numeri. */
      if(!serie.length&&!nota)return;
      const chiaveOcc=[id,chiave].join("|"); if(viste[chiaveOcc])return; viste[chiaveOcc]=true;
      if(!per[chiave])per[chiave]={nome,occorrenze:[]};
      per[chiave].occorrenze.push({giorno,codice:codiceSeduta(c)||"—",settimana:settimanaSeduta(s),serie,nota,fonte:/^a-/.test(id)||pulito(c.source||c.fonte).toLowerCase()==="a-import"?"importata":null});
    });
  });
  Object.keys(per).forEach((k)=>{per[k].occorrenze.sort((a,b)=>String(b.giorno).localeCompare(String(a.giorno)));per[k].totale=per[k].occorrenze.length;per[k].occorrenze=per[k].occorrenze.slice(0,max);});
  return per;
}

/* Passo 72 — le settimane DAVVERO fatte, per scheda. Una seduta senza
 * settimana non aggiunge niente: meglio una cella vuota di una indovinata. */
export const SETTIMANE_MASSIME = 8;

export function settimanaSeduta(s) {
  const c = corpoSeduta(s);
  const grezzo = c.week != null ? c.week : (c.plannedWeek != null ? c.plannedWeek : c.actualWeek);
  const trovato = String(grezzo == null ? "" : grezzo).match(/(\d+)/);
  const n = trovato ? numero(trovato[1]) : null;
  if (n == null || n < 1) return null;
  return Math.min(SETTIMANE_MASSIME, Math.round(n));
}

function giornoSeduta(s) {
  const quando = quandoSeduta(s);
  return quando ? isoGiorno(quando) : "";
}

function sedutaCompletata(s) {
  const c = corpoSeduta(s);
  const stato = pulito(c.status || c.stato).toLowerCase();
  if (["completed", "complete", "done", "finita", "finito", "completata", "completato", "closed", "chiusa"].indexOf(stato) >= 0) return true;
  if (["draft", "bozza", "planned", "programmata", "cancelled", "canceled", "annullata"].indexOf(stato) >= 0) return false;
  if (c.done === true || c.completed === true || c.completata === true) return true;
  return Boolean(istante(c.completedAt || c.completataIl || c.finishedAt));
}

/* Solo sedute completate del programma attivo. Un programId diverso esclude
 * sempre la seduta; senza programId serve la data dentro il periodo del
 * programma. Così lo storico dei blocchi precedenti non colora S1-S8 del
 * programma nuovo e, finché B non ha sedute sue, la griglia resta onesta. */
export function settimanePerScheda(elenco, massimo, opzioni) {
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const max = Number(massimo) > 0 ? Math.round(Number(massimo)) : SETTIMANE_MASSIME;
  const programmaId = pulito(o.programmaId || o.programId);
  const inizioIstante = o.inizio ? istante(o.inizio) : null;
  const inizio = inizioIstante ? isoGiorno(inizioIstante) : "";
  const durata = numero(o.settimane) > 0 ? Math.round(numero(o.settimane)) : max;
  const oggi = isoGiorno(o.oggi || new Date());
  const fine = inizio ? isoGiorno(new Date(istante(inizio).getTime() + durata * 7 * 86400000)) : "";
  const per = Object.create(null);
  const codici = [];
  (Array.isArray(elenco) ? elenco : []).forEach((s) => {
    const corpo = corpoSeduta(s);
    const codice = (codiceSeduta(corpo).match(/^[A-Z]/) || [""])[0];
    const settimana = settimanaSeduta(s);
    const giorno = giornoSeduta(s);
    const suoProgramma = pulito(corpo.programId || corpo.programmaId || corpo.phaseId);
    if (!codice || settimana == null || settimana > durata || !giorno || giorno > oggi) return;
    if (!sedutaCompletata(s)) return;
    const dentroPeriodo = Boolean(inizio && giorno >= inizio && giorno < fine);
    const importataDaA = pulito(corpo.source).toLowerCase() === "a-import" || /^a-/.test(pulito(s && s.id) || pulito(corpo.id));
    const fase = pulito(corpo.phase || corpo.fase).toLowerCase();
    const faseAttiva = pulito(o.fase || o.programmaFase).toLowerCase();
    const nomeAttivo = pulito(o.nome || o.programmaNome).toLowerCase();
    const stessaFase = Boolean(fase && (fase === faseAttiva || fase === nomeAttivo));
    const alias = Array.isArray(o.aliasId) ? o.aliasId.map(pulito) : [];
    const stessoProgramma = !suoProgramma || suoProgramma === programmaId || alias.indexOf(suoProgramma) >= 0;
    const settimanaCalendario = inizio ? Math.floor((istante(giorno) - istante(inizio)) / 604800000) + 1 : null;
    const coerentePeriodo = dentroPeriodo && settimana === settimanaCalendario;
    if (programmaId && !stessoProgramma && !(coerentePeriodo && (importataDaA || stessaFase || ["app", "telefono"].indexOf(pulito(corpo.source || corpo.fonte).toLowerCase()) >= 0))) return;
    if (inizio && !dentroPeriodo) return;
    if (!suoProgramma && !inizio) return;
    if (!(codice in per)) {
      per[codice] = [];
      codici.push(codice);
    }
    if (per[codice].indexOf(settimana) < 0 && per[codice].length < max) per[codice].push(settimana);
  });
  const out = Object.create(null);
  codici.sort().forEach((c) => { out[c] = per[c].sort((a, b) => a - b); });
  return out;
}

/* Fino a 14 check-in, dal più recente, con i sei segnali 1-5. Un valore
 * fuori scala resta null e non si conta; un giorno doppio entra una volta. */
export function storicoDaCheckin(elenco, limite) {
  const max = Number(limite) > 0 ? Math.round(Number(limite)) : STORICO_CHECKIN;
  const visti = Object.create(null);
  const righe = [];
  (Array.isArray(elenco) ? elenco : []).forEach((c) => {
    const v = (c && c.valori) || c || {};
    const giorno = c && (c.giorno || c.data);
    const chiave = istante(giorno) ? isoGiorno(giorno) : pulito(giorno);
    if (!chiave || visti[chiave]) return;
    visti[chiave] = true;
    const dentro = Object.create(null);
    ["energia", "sonno", "doms", "stress", "fame", "mobilita"].forEach((k) => {
      const n = numero(v[k]);
      dentro[k] = n != null && n >= 1 && n <= 5 ? n : null;
    });
    righe.push({
      giorno: chiave,
      energia: dentro.energia,
      sonno: dentro.sonno,
      doms: dentro.doms,
      stress: dentro.stress,
      fame: dentro.fame,
      mobilita: dentro.mobilita
    });
  });
  righe.sort((a, b) => String(b.giorno).localeCompare(String(a.giorno)));
  return righe.slice(0, max);
}

/* --- progresso per esercizio: meglio / pari / peggiore ------------------- */
export function progressoEsercizi(sedute, adesso) {
  const migliore = Object.create(null);
  const conteggio = Object.create(null);
  const ordine = [];
  (Array.isArray(sedute) ? sedute : []).slice().sort((x, y) => {
    const qx = istante(x && (x.data || x.date || x.dateInput || x.inizio));
    const qy = istante(y && (y.data || y.date || y.dateInput || y.inizio));
    return (qx ? qx.getTime() : 0) - (qy ? qy.getTime() : 0);
  }).forEach((s) => {
    const quando = istante(s && (s.data || s.date || s.dateInput || s.inizio));
    const g = giorniFa(quando, adesso);
    if (g == null || g < 0 || g > GIORNI_SEDUTE) return;
    const esercizi = (s && (s.esercizi || s.exercises || s.ex)) || [];
    (Array.isArray(esercizi) ? esercizi : []).forEach((e) => {
      const nome = pulito(e && (e.nome || e.name));
      if (!nome) return;
      let top = null;
      const serie = (e && (e.serie || e.sets || e.completedSets || e.cs)) || [];
      (Array.isArray(serie) ? serie : []).forEach((x) => {
        const kg = numero(x && (x.kg != null ? x.kg : (x.peso != null ? x.peso : x.carico)));
        if (kg != null && kg > 0 && (top == null || kg > top)) top = kg;
      });
      if (top == null) return;
      if (!(nome in conteggio)) {
        conteggio[nome] = Object.create(null);
        conteggio[nome].sedute = 0;
        ordine.push(nome);
      }
      conteggio[nome].sedute += 1;
      if (migliore[nome] == null) migliore[nome] = Object.create(null);
      if (migliore[nome].prima == null) migliore[nome].prima = top;
      migliore[nome].ultima = top;
    });
  });
  const righe = [];
  ordine.forEach((nome) => {
    const c = conteggio[nome];
    if (!c || c.sedute < 2) return;
    const m = migliore[nome] || {};
    const da = m.prima;
    const a = m.ultima;
    const esito = da == null || a == null ? null : a === da ? "pari" : a > da ? "meglio" : "peggiore";
    if (!esito) return;
    righe.push({ esercizio: nome, esito: esito, da: da, a: a, sedute: c.sedute });
  });
  return righe;
}

/* --- recupero dall'ultimo check-in -------------------------------------- */
export function recuperoDaCheckin(ck, adesso) {
  if (!ck || !ck.valori) return { recupero: null, checkin: null };
  const v = ck.valori;
  const quando = istante(ck.quando) || istante(ck.giorno);
  const g = giorniFa(quando, adesso);
  const registrati = ["energia", "sonno", "doms", "stress", "fame", "mobilita"].filter((k) => {
    const n = numero(v[k]);
    return n != null && n >= 1 && n <= 5;
  });
  if (!registrati.length || g == null || g > GIORNI_CHECKIN) return { recupero: null, checkin: null };
  const valori = Object.create(null);
  ["energia", "sonno", "doms", "stress", "fame", "mobilita"].forEach((k) => {
    const n = numero(v[k]);
    valori[k] = n != null && n >= 1 && n <= 5 ? n : null;
  });
  const data = ck.giorno ? isoGiorno(ck.giorno) : quando ? isoGiorno(quando) : "";
  return {
    recupero: {
      readiness: valori.energia,
      sonno: valori.sonno,
      doms: valori.doms,
      stress: valori.stress,
      fame: valori.fame,
      mobilita: valori.mobilita,
      energia: valori.energia,
      data: data,
      quando: quando ? quando.getTime() : null
    },
    checkin: { data: data, valori: valori }
  };
}

export function diagnosticaProgresso(elenco, opzioni) {
  const o=opzioni||{}; const sedute=Array.isArray(elenco)?elenco:[];
  const fatte=settimanePerScheda(sedute,o.settimane,o);
  let completate=0, riconosciute=0;
  sedute.forEach((s)=>{ if(sedutaCompletata(s)) completate++; });
  Object.keys(fatte).forEach((k)=>{ riconosciute += fatte[k].length; });
  const inizioOk=Boolean(o.inizio && istante(o.inizio));
  return {
    seduteTotali: sedute.length,
    seduteCompletate: completate,
    celleRiconosciute: riconosciute,
    settimaneFatte: fatte,
    programmaIdPresente: Boolean(pulito(o.programmaId || o.programId)),
    inizioProgramma: inizioOk ? isoGiorno(o.inizio) : null,
    faseProgramma: pulito(o.fase) || null,
    motivo: riconosciute ? "progresso riconosciuto" : (!sedute.length ? "nessuna seduta passata alla pubblicazione" : !inizioOk ? "inizio programma mancante o non leggibile" : "sedute completate non coerenti con programma/periodo")
  };
}
/* --- il tutto ----------------------------------------------------------- */
export function componiNumeri(fonti) {
  const o = fonti || {};
  const adesso = istante(o.oggi) || new Date();
  const motivi = Object.assign(Object.create(null), MOTIVO);

  const numeri = {
    esempio: false,
    aggiornato: isoGiorno(o.aggiornato || adesso),
    oggi: { riga: dataLunga(adesso), iso: isoGiorno(adesso) },
    atleta: null,
    recupero: null,
    checkin: null,
    peso: null,
    passi: null,
    allenamento: null,
    progresso: null,
    ciclo: null,
    macro: null,
    alimentazione: null,
    faseAlimentazione: null,
    /* v2.21 — schermate collegate: quello che il telefono ha salvato torna
     * indietro nei numeri, così Dashboard/Alimentazione/Corpo/Altro lo
     * rimostrano dopo la ripubblicazione invece di tornare vuote. */
    integratori: null,
    integratoriSpunte: null,
    profiloTelefono: null,
    anamnesiTelefono: null,
    limitazioniTelefono: null,
    questionarioUltimo: null,
    salute: null,
    motivi: motivi
  };
  const sch = o.schermate && typeof o.schermate === "object" ? o.schermate : {};

  /* atleta: solo i campi scritti davvero (profilo dal telefono incluso) */
  const a = o.atleta || sch.profilo || null;
  if (a) {
    const eta = numero(a.eta);
    const altezza = numero(a.altezza_cm != null ? a.altezza_cm : a.altezza);
    const peso = numero(a.peso_kg != null ? a.peso_kg : a.peso);
    const nome = pulito(a.nome);
    if (nome || a.sesso || eta != null || altezza != null || peso != null) {
      numeri.atleta = {
        nome: nome || null,
        sesso: pulito(a.sesso) || null,
        eta: eta,
        altezza_cm: altezza,
        peso_kg: peso,
        /* Passo 91 — se il profilo dichiara l'obiettivo, il telefono colora il
         * delta della pesata; se manca resta neutro. */
        obiettivo: pulito(a.obiettivo) || null
      };
      delete motivi.atleta;
    }
  }

  /* recupero e checkin: l'ultimo check-in, se è dentro i 7 giorni */
  const ck = recuperoDaCheckin(o.checkin, adesso);
  numeri.recupero = ck.recupero;
  numeri.checkin = ck.checkin;
  if (ck.checkin) delete motivi.checkin;

  /* peso: TUTTE le pesate vere (scheda PC + telefono), una per data:
   * il trend in Corpo/Dashboard non deve perdere i mesi vecchi. Il delta
   * resta quello degli ultimi 30 giorni quando ci sono almeno due punti. */
  const pesateTutte = [];
  const pesataPerData = Object.create(null);
  (Array.isArray(o.pesate) ? o.pesate : []).concat(Array.isArray(sch.pesate) ? sch.pesate : []).forEach((x) => {
    const kg = numero(x && x.kg);
    const quando = istante(x && (x.data || x.giorno));
    if (kg == null || !quando) return;
    pesataPerData[isoGiorno(quando)] = { data: isoGiorno(quando), kg: Math.round(kg * 10) / 10 };
  });
  Object.keys(pesataPerData).sort().forEach((k) => pesateTutte.push(pesataPerData[k]));
  const peso = trendDaPunti(pesateTutte, adesso);
  if (pesateTutte.length) {
    numeri.peso = {
      giorni: pesateTutte,
      trend: peso.trend,
      delta: peso.delta == null ? null : peso.delta,
      da: peso.da,
      a: peso.a,
      ultimo: pesateTutte[pesateTutte.length - 1]
    };
    delete motivi.peso;
    if (numeri.atleta && numeri.atleta.peso_kg == null) numeri.atleta.peso_kg = numeri.peso.ultimo.kg;
  }

  /* passi: solo se registrati */
  const passiPerData = Object.create(null);
  (Array.isArray(o.passi) ? o.passi : []).concat(Array.isArray(sch.passi) ? sch.passi : []).forEach((p) => {
    const n = numero(p && (p.passi != null ? p.passi : p.valore));
    const quando = istante(p && (p.data || p.giorno));
    if (n != null && quando) passiPerData[isoGiorno(quando)] = { data: isoGiorno(quando), passi: Math.round(n) };
  });
  const passi = Object.keys(passiPerData).sort().map((k) => passiPerData[k]);
  if (passi.length) {
    let somma = 0;
    passi.forEach((p) => { somma += p.passi; });
    numeri.passi = { giorni: passi, media: Math.round(somma / passi.length) };
    delete motivi.passi;
  }

  /* allenamento: sedute delle ultime 4 settimane + la settimana pubblicata.
   * Passo 70 — la scheda e la settimana arrivano da window.BD_SETTIMANA (la
   * pagina le ha già calcolate); le settimane sono quelle del blocco. Se la
   * pagina non le passa, restano null e il telefono tiene la sua settimana. */
  const sedute = (Array.isArray(o.sedute) ? o.sedute : []).filter((s) => {
    const g = giorniFa(quandoSeduta(s), adesso);
    return g != null && g >= 0 && g <= GIORNI_SEDUTE;
  });
  const scheda = pulito(o.scheda || (o.allenamento && o.allenamento.scheda) || "");
  const settimana = numero(o.settimana != null ? o.settimana : (o.allenamento && o.allenamento.settimana));
  const settimane = numero(o.settimane != null ? o.settimane : (o.allenamento && o.allenamento.settimane));
  if (sedute.length || scheda || settimana != null || settimane != null) {
    let volume = 0;
    let volumeNoto = false;
    const perScheda = Object.create(null);
    const codici = [];
    let ultima = null;
    sedute.forEach((s) => {
      const corpo = corpoSeduta(s);
      const v = volumeSeduta(corpo);
      if (v != null) { volume += v; volumeNoto = true; }
      const codice = codiceSeduta(corpo) || "—";
      if (!(codice in perScheda)) {
        perScheda[codice] = Object.create(null);
        perScheda[codice].sedute = 0;
        perScheda[codice].volume = 0;
        codici.push(codice);
      }
      perScheda[codice].sedute += 1;
      if (v != null) perScheda[codice].volume += v;
      const quando = quandoSeduta(s);
      if (quando && (!ultima || quando.getTime() > ultima.getTime())) ultima = quando;
    });
    numeri.allenamento = {
      sedute: sedute.length,
      volume: volumeNoto ? Math.round(volume) : null,
      ultima: ultima ? { data: isoGiorno(ultima), breve: dataBreve(ultima) } : null,
      scheda: scheda || null,
      programma: (o.programma && typeof o.programma === "object" && pulito(o.programma.nome))
        ? { nome: pulito(o.programma.nome), id: pulito(o.programma.id) || null, inizio: pulito(o.programma.inizio) || null } : null,
      settimana: settimana != null && settimana > 0 ? Math.round(settimana) : null,
      settimane: settimane != null && settimane > 0 ? Math.round(settimane) : null,
      /* Passo 72 — quali settimane hanno una seduta, scheda per scheda. */
      settimaneFatte: settimanePerScheda(o.sedute, settimane, {
        programmaId: o.programma && o.programma.id,
        nome: o.programma && o.programma.nome,
        fase: o.programma && o.programma.fase,
        inizio: o.programma && o.programma.inizio,
        aliasId: o.programma && o.programma.aliasId,
        settimane: settimane,
        oggi: adesso
      }),
      settimaneFattePubblicate: true,
      diagnosticaProgresso: diagnosticaProgresso(o.sedute, { programmaId:o.programma&&o.programma.id, nome:o.programma&&o.programma.nome, fase:o.programma&&o.programma.fase, inizio:o.programma&&o.programma.inizio, aliasId:o.programma&&o.programma.aliasId, settimane, oggi:adesso }),
      perScheda: codici.map((c) => ({ codice: c, sedute: perScheda[c].sedute, volume: perScheda[c].volume || null }))
    };
    if (sedute.length) delete motivi.sedute;
  }

  /* storicoCheckin e seduteRecenti: la storia per la Diva del PC (passo 70).
   * Se il PC non le passa, restano due elenchi vuoti: chi legge sa che non c'è
   * nulla e lo dice, invece di inventare. */
  numeri.storicoCheckin = storicoDaCheckin(o.storicoCheckin, STORICO_CHECKIN);
  numeri.seduteRecenti = seduteRecentiDa(
    Array.isArray(o.seduteRecenti) ? o.seduteRecenti : o.sedute,
    SEDUTE_RECENTI
  );
  /* v2.14 — il Logbook telefono non è più il mockup ottobre: PC pubblica
   * tutte le sedute completate/importate (riassunto), telefono le ordina. */
  numeri.logbookTelefono = logbookTelefonoDa(o.sedute, LOGBOOK_TELEFONO, adesso, o.programmi || (o.programma ? [o.programma] : []));
  numeri.storicoEserciziTelefono = storicoEserciziTelefonoDa(o.sedute, STORICO_ESERCIZIO_OCCORRENZE, adesso);

  /* progresso: almeno 2 sedute per esercizio */
  const progresso = progressoEsercizi(o.sedute, adesso);
  if (progresso.length) {
    numeri.progresso = progresso;
    delete motivi.progresso;
  }

  /* ciclo: solo se registrato. Giorno e fase vengono dalla regola dichiarata
   * (comune/ciclo.js), la stessa che usa il telefono per la sua card: due
   * pagine, un conto solo. Oltre la durata dichiarata la fase resta null. */
  const c = o.ciclo || sch.ciclo || null;
  const st = statoCiclo({
    inizio: c && (c.inizio || c.ultima || c.data),
    durata: c && c.durata,
    oggi: isoGiorno(adesso)
  });
  if (st.registrato && st.giorno != null) {
    numeri.ciclo = {
      ultima: st.inizio,
      ultimaBreve: dataBreve(st.inizio),
      giorno: st.giorno,
      durata: st.durata,
      fase: st.fase ? st.fase.nome : null,
      oltre: st.oltre
    };
    delete motivi.ciclo;
  }

  /* macro e alimentazione: passano solo se hanno un numero vero dentro.
   * v2.21: se la pagina PC non li ha, valgono quelli salvati dal telefono
   * (target dichiarato + mangiate/macro/pasti dell'ultimo giorno). */
  const m = o.macro || sch.macro || null;
  if (m && (numero(m.kcal) != null || numero(m.carbo) != null || numero(m.proteine) != null || numero(m.grassi) != null)) {
    numeri.macro = { carbo: numero(m.carbo), proteine: numero(m.proteine), grassi: numero(m.grassi), kcal: numero(m.kcal) };
    delete motivi.macro;
  }
  const al = o.alimentazione || sch.alimentazione || null;
  if (al && (numero(al.mangiate) != null || numero(al.kcal) != null || numero(al.proteine) != null || numero(al.carbo) != null || numero(al.grassi) != null || (Array.isArray(al.pasti) && al.pasti.length))) {
    const targetKcal = numeri.macro ? numero(numeri.macro.kcal) : null;
    numeri.alimentazione = {
      data: pulito(al.data) || null,
      mangiate: numero(al.mangiate != null ? al.mangiate : al.kcal),
      restano: targetKcal != null && numero(al.mangiate) != null ? Math.round(targetKcal - numero(al.mangiate)) : numero(al.restano),
      carbo: numero(al.carbo),
      proteine: numero(al.proteine),
      grassi: numero(al.grassi),
      pasti: Array.isArray(al.pasti) ? al.pasti : [],
      tdee: numero(al.tdee),
      obiettivo: pulito(al.obiettivo) || null
    };
    delete motivi.alimentazione;
  }

  /* v2.25 — la fase scelta sul telefono torna indietro nei numeri: dopo la
   * ripubblicazione PC la card Fase mostra la stessa scelta, con la data. */
  numeri.faseAlimentazione = validaFaseAlimentazione(sch.faseAlimentazione);

  /* v2.21 — integratori, profilo, anamnesi, limitazioni, questionario e
   * salute (sonno/battito Garmin o a mano): tornano al telefono così le
   * schermate si ripopolano e non sembrano «non collegate». */
  if (Array.isArray(sch.integratori)) numeri.integratori = sch.integratori;
  if (sch.integratoriSpunte && Array.isArray(sch.integratoriSpunte.voci)) numeri.integratoriSpunte = sch.integratoriSpunte;
  if (sch.profilo && typeof sch.profilo === "object") numeri.profiloTelefono = sch.profilo;
  if (sch.anamnesiTelefono && typeof sch.anamnesiTelefono === "object") numeri.anamnesiTelefono = sch.anamnesiTelefono;
  if (sch.limitazioni && typeof sch.limitazioni === "object") numeri.limitazioniTelefono = sch.limitazioni;
  if (sch.questionario && typeof sch.questionario === "object") numeri.questionarioUltimo = sch.questionario;
  const salute = {};
  if (sch.sonno) { salute.sonnoData = sch.sonno.data; salute.oreSonno = numero(sch.sonno.oreSonno); salute.qualitaSonno = numero(sch.sonno.qualita); }
  if (sch.battitoRiposo) { salute.battitoRiposo = numero(sch.battitoRiposo.bpm); salute.battitoData = sch.battitoRiposo.data; }
  if (sch.salute && sch.salute.fonte) salute.fonte = pulito(sch.salute.fonte);
  if (sch.garminAllenamento) salute.garminAllenamento = sch.garminAllenamento;
  if (sch.composizione) salute.composizione = sch.composizione;
  if (Object.keys(salute).length) numeri.salute = salute;
  if (numeri.recupero && salute.oreSonno != null) numeri.recupero.oreSonno = salute.oreSonno;

  return numeri;
}

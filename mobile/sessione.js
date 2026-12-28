/* Barbell Diva · telefono — la sessione vera: serie, recupero, prossimo esercizio (passo 77).
 *
 * Perché esiste: la Live del passo 75 mostrava il nome vero della scheda ma sotto
 * restava il mockup («Top Set 1×6-9», «Back Off»), e nella schermata di recupero
 * c'era un «Prossimo: Sissy Squat in piedi» che non esiste in nessuna scheda di
 * Alice. Qui c'è la sessione come si fa davvero:
 *
 *   - un blocco solo, «Serie», con tante righe quante ne dice la scheda; kg e
 *     ripetizioni si scrivono, il testo della scheda fa da segnaposto;
 *   - i valori restano in memoria per esercizio e per serie e sopravvivono a
 *     Live → recupero → Live e alle frecce ‹ ›; nessun tasto li cancella;
 *   - il recupero ha il timer vero (i secondi del REC, altrimenti 2:00), lo
 *     stesso esercizio con i suoi valori, la nota, «+ Serie» e «Sostituisci»
 *     fra gli esercizi della sua scheda;
 *   - «Prossimo» è l'esercizio successivo della lista, o «ultimo esercizio
 *     della scheda»: nessun nome inventato.
 *
 * Sola memoria: qui non si scrive niente. Il salvataggio della seduta resta
 * quello del passo 73 (mobile/sedute.js), che legge le note da `snapshot()`.
 */

import {
  elencoEsercizi,
  numeroSerie,
  testoRipetizioni,
  tempiDi,
  righePerSchermo,
  rigaSerieHtml,
  gruppoSuperserie,
  fuori,
  COME_DA_SCHEDA
} from "./live-scheda.js";
import { schedeDi, esitoPerScheda } from "./prescrizione.js";

export const RECUPERO_PREDEFINITO = 120;
export const SERIE_LIBERE = 3;
export const NON_IN_PROGRAMMA = "questa scheda non c'è nel programma";

const t = (v) => (v == null ? "" : String(v).trim());

let stato = vuoto();
/* Passo 78 — la scheda che si sta facendo adesso. Vive qui, in memoria: alla
 * riapertura dell'app si riparte da quella consigliata dal PC. */
let schedaScelta = "";
/* v2.41 — la prossima scheda calcolata sul telefono dall'ultima fatta
 * (comune/scheda-prossima.js): vince sulla scheda pubblicata dal PC, che
 * può restare indietro se il PC non ha ripubblicato dopo l'allenamento. */
let consigliataTelefono = "";

function vuoto() {
  return { esito: null, esercizi: [], corrente: 1, libero: true };
}

export function azzera() {
  stato = vuoto();
  schedaScelta = "";
  consigliataTelefono = "";
}

/* --- passo 78: quale scheda si sta facendo -------------------------------- */

function datiDi(esito) {
  return (esito && esito.dati) || {};
}

/* I codici delle schede presenti nel prescritto. Vuoto = PC vecchio. */
export function schede() {
  return schedeDi(datiDi(stato.esito));
}

/* La scheda consigliata: quella prossima dall'ultima fatta, calcolata sul
 * telefono; senza quel conto, quella della rotazione pubblicata dal PC. */
export function consigliata() {
  if (consigliataTelefono && schede().indexOf(consigliataTelefono) >= 0) return consigliataTelefono;
  return String(datiDi(stato.esito).scheda || "").toUpperCase();
}

/* Il telefono dice qual è la prossima (ultima fatta → successiva). Se Alice
 * non ha scelto a mano un'altra scheda, la Live si riallinea subito. */
/* Alice ha scelto una scheda a mano? La consigliata automatica (scheda +
 * settimana) non deve spostarla. */
export function sceltaManuale() {
  return schedaScelta || "";
}

export function impostaConsigliata(codice) {
  const cod = t(codice).toUpperCase();
  consigliataTelefono = /^[A-Z]$/.test(cod) ? cod : "";
  if (!schedaScelta && stato.esito) imposta(stato.esito);
  return consigliata();
}

/* La scheda in corso: quella scelta, se è ancora nel programma; altrimenti la
 * consigliata. */
export function scheda() {
  const presenti = schede();
  if (schedaScelta && presenti.indexOf(schedaScelta) >= 0) return schedaScelta;
  return consigliata();
}

/* Lo stesso esito con dentro le righe della scheda in corso: da qui leggono la
 * Live, il recupero e il «Prossimo». */
export function esitoAttivo() {
  return esitoPerScheda(stato.esito, scheda());
}

/* Scegliere una scheda: solo se il PC l'ha pubblicata. Non tocca il PC, non
 * tocca la settimana, non tocca i numeri scritti (restano per esercizio). */
export function scegli(codice) {
  const cod = t(codice).toUpperCase();
  const presenti = schede();
  if (presenti.indexOf(cod) < 0) return { ok: false, motivo: NON_IN_PROGRAMMA, scheda: scheda(), presenti: presenti };
  schedaScelta = cod;
  imposta(stato.esito);
  return { ok: true, scheda: cod, esercizi: stato.esercizi.length, presenti: presenti };
}

export function quanti() {
  return stato.esercizi.length;
}

export function corrente() {
  const n = Number(stato.corrente);
  if (!Number.isFinite(n) || n < 1) return 1;
  return Math.min(Math.max(1, Math.round(n)), Math.max(1, stato.esercizi.length));
}

export function vai(n) {
  const x = Math.round(Number(n) || 1);
  stato.corrente = Math.max(1, Math.min(Math.max(1, stato.esercizi.length), x));
  return stato.corrente;
}

/* La chiave dell'esercizio: posizione + nome. Un nome diverso in una scheda
 * ripubblicata è un esercizio diverso, e non porta via i valori del primo. */
function chiaveDi(nome, indice) {
  return indice + ":" + t(nome).toLowerCase();
}

/* Ricostruisce l'elenco dalla scheda SENZA buttare quello che è stato scritto:
 * un esercizio che c'era già tiene righe, kg, ripetizioni, nota e sostituzione. */
export function imposta(esito) {
  /* Passo 78 — la lista è quella della scheda in corso, non sempre quella
   * della rotazione. `stato.esito` resta il documento intero. */
  stato.esito = esito;
  if (schedaScelta && schedeDi(datiDi(esito)).indexOf(schedaScelta) < 0) schedaScelta = "";
  const righe = elencoEsercizi(esitoPerScheda(esito, scheda()));
  const vecchi = new Map(stato.esercizi.map((e) => [e.chiave, e]));
  const nuovi = righe.map((r, i) => {
    const nome = t(r.nome) || "Esercizio " + (i + 1);
    const chiave = chiaveDi(nome, i + 1);
    const quante = Math.max(1, numeroSerie(r));
    const vecchio = vecchi.get(chiave);
    if (vecchio) {
      vecchio.riga = r;
      while (vecchio.righe.length < quante) vecchio.righe.push({ kg: "", rip: "", rpe: "", rir: "", fatto: false });
      return vecchio;
    }
    const series = [];
    for (let k = 0; k < quante; k += 1) series.push({ kg: "", rip: "", rpe: "", rir: "", fatto: false });
    return { chiave: chiave, indice: i + 1, nome: nome, originale: nome, riga: r, righe: series, nota: "", sostituito: false };
  });
  stato.libero = !nuovi.length;
  if (stato.libero) {
    const vecchio = stato.esercizi.find((e) => e.chiave === "1:esercizio libero");
    const libero = vecchio || { chiave: "1:esercizio libero", indice: 1, nome: "esercizio libero", originale: "esercizio libero", riga: null, righe: [], nota: "", sostituito: false };
    while (libero.righe.length < SERIE_LIBERE) libero.righe.push({ kg: "", rip: "", rpe: "", rir: "", fatto: false });
    stato.esercizi = [libero];
  } else {
    stato.esercizi = nuovi;
  }
  stato.corrente = corrente();
  return stato.esercizi;
}

export function esercizio(n) {
  const i = n == null ? corrente() : Math.max(1, Math.round(Number(n) || 1));
  return stato.esercizi[i - 1] || null;
}

/* Il nome con cui l'esercizio entra in pagina e nella seduta: quello della
 * scheda, o quello scelto con «Sostituisci». */
export function nome(n) {
  const e = esercizio(n);
  return e ? e.nome : "";
}

export function righe(n) {
  const e = esercizio(n);
  return e ? e.righe : [];
}

export function scrivi(n, i, campo, valore) {
  const e = esercizio(n);
  if (!e) return false;
  const k = Math.max(1, Math.round(Number(i) || 1)) - 1;
  while (e.righe.length <= k) e.righe.push({ kg: "", rip: "", rpe: "", rir: "", fatto: false });
  const riga = e.righe[k];
  if (campo === "kg") riga.kg = valore == null ? "" : String(valore);
  else if (campo === "rip") riga.rip = valore == null ? "" : String(valore);
  /* Passo 83 — RPE e RIR: si scrivono come kg e ripetizioni, e nella seduta
   * salvata viaggiano nella stessa serie. Vuoto resta vuoto (null), mai 0. */
  else if (campo === "rpe") riga.rpe = valore == null ? "" : String(valore);
  else if (campo === "rir") riga.rir = valore == null ? "" : String(valore);
  /* v2.20 — spunta «fatto» per serie: vive nella sessione/bozza come i numeri. */
  else if (campo === "fatto") riga.fatto = valore === true || valore === "1" || valore === 1;
  else return false;
  return true;
}

export function aggiungiSerie(n) {
  const e = esercizio(n);
  if (!e) return 0;
  if (e.righe.length >= 10) return e.righe.length;
  e.righe.push({ kg: "", rip: "", rpe: "", rir: "", fatto: false });
  return e.righe.length;
}

export function nota(n, testo) {
  const e = esercizio(n);
  if (!e) return "";
  e.nota = t(testo);
  return e.nota;
}

/* v2.20 — PR già celebrato per questo esercizio in questa seduta. */
export function segnaPr(n) { const e = esercizio(n); if (!e || e.prCelebrato) return false; e.prCelebrato = true; return true; }
export function prGiaCelebrato(n) { const e = esercizio(n); return !!(e && e.prCelebrato); }

export function notaDi(n) {
  const e = esercizio(n);
  return e ? e.nota : "";
}

/* Gli altri esercizi della SUA scheda: quelli che «Sostituisci» può proporre.
 * Fuori dalla scheda non si esce: il catalogo non c'entra. */
export function sostituti(n) {
  const i = n == null ? corrente() : Math.round(Number(n) || 1);
  if (stato.libero) return [];
  return stato.esercizi
    .filter((e) => e.indice !== i)
    .map((e) => ({ indice: e.indice, nome: e.originale || e.nome, fatto: e.nome }));
}

/* «Sostituisci» cambia il nome, non i numeri: se la macchina è occupata Alice
 * fa lo stesso lavoro con un altro attrezzo e quello che ha scritto resta. */
export function sostituisci(n, scelto) {
  const e = esercizio(n);
  const voluto = t(scelto).toLowerCase();
  if (!e || !voluto) return { ok: false, motivo: "nessun esercizio" };
  const trovato = stato.esercizi.find((x) => t(x.originale || x.nome).toLowerCase() === voluto);
  if (!trovato) return { ok: false, motivo: "non è nella scheda" };
  e.nome = trovato.originale || trovato.nome;
  e.sostituito = e.nome.toLowerCase() !== t(e.originale).toLowerCase();
  return { ok: true, nome: e.nome, sostituito: e.sostituito };
}

/* L'esercizio dopo, nella lista della scheda. `ultimo: true` se non c'è. */
export function prossimo(n) {
  const i = n == null ? corrente() : Math.round(Number(n) || 1);
  if (!stato.esercizi.length || stato.libero) return null;
  const g = gruppoCorrente(i);
  const dopo = stato.esercizi[g ? g.ultimo : i];
  if (!dopo) return { ultimo: true, indice: g ? g.ultimo : i };
  return { ultimo: false, indice: dopo.indice, nome: dopo.nome, riga: dopo.riga };
}

/* Il gruppo di superserie dell'esercizio corrente (scelta B di Alice):
 * membri di fila con lo stesso `sup` nella riga pubblicata. Null fuori
 * gruppo. Il recupero del giro e' quello dell'ULTIMO membro. */
export function gruppoCorrente(n) {
  if (stato.libero || !stato.esercizi.length) return null;
  const righe = stato.esercizi.map((e) => e.riga || {});
  return gruppoSuperserie(righe, n == null ? corrente() : n);
}
export function dopoGruppo(n) {
  const g = gruppoCorrente(n);
  const ultimo = g ? g.ultimo : (n == null ? corrente() : Math.round(Number(n) || 1));
  return ultimo < stato.esercizi.length ? ultimo + 1 : null;
}

/* Quello che serve a chi disegna: numeri puri, niente metodi. */
export function snapshot() {
  return {
    corrente: corrente(),
    libero: !!stato.libero,
    esercizi: stato.esercizi.map((e) => ({
      indice: e.indice,
      nome: e.nome,
      originale: e.originale,
      sostituito: !!e.sostituito,
      nota: e.nota,
      riga: e.riga,
      prCelebrato: !!e.prCelebrato,
      righe: e.righe.map((r) => ({ kg: r.kg, rip: r.rip, rpe: r.rpe, rir: r.rir, fatto: !!r.fatto }))
    }))
  };
}

/* v2.14 — bozza/annulla Live: ripristina serie/rep/RPE/RIR/note/sostituzioni
 * da snapshot locale; svuota solo valori scritti, scheda resta pronta. */
export function ripristinaValori(snap) {
  const esercizi = snap && Array.isArray(snap.esercizi) ? snap.esercizi : [];
  let applicati = 0;
  esercizi.forEach((voce) => {
    const e = esercizio(voce && voce.indice) || stato.esercizi.find(x => t(x.nome).toLowerCase() === t(voce && voce.nome).toLowerCase());
    if (!e) return;
    if (voce.nome && t(voce.nome) !== t(e.nome)) { e.nome = t(voce.nome); e.sostituito = !!voce.sostituito; }
    e.nota = t(voce.nota); e.prCelebrato = !!voce.prCelebrato;
    (Array.isArray(voce.righe) ? voce.righe : []).forEach((r,i) => {
      while (e.righe.length <= i) e.righe.push({kg:"",rip:"",rpe:"",rir:"",fatto:false});
      e.righe[i] = {kg:t(r&&r.kg),rip:t(r&&r.rip),rpe:t(r&&r.rpe),rir:t(r&&r.rir),fatto:!!(r&&r.fatto)};
      if (e.righe[i].kg || e.righe[i].rip || e.righe[i].rpe || e.righe[i].rir || e.righe[i].fatto) applicati++;
    });
  });
  if (snap && snap.corrente) vai(snap.corrente);
  return applicati;
}
export function svuotaValori() {
  stato.esercizi.forEach(e => { e.prCelebrato=false; e.nota=""; e.nome=e.originale||e.nome; e.sostituito=false; e.righe=e.righe.map(()=>({kg:"",rip:"",rpe:"",rir:"",fatto:false})); });
  fermaTimer();
  return true;
}

/* --- il tempo del recupero ------------------------------------------------- */

/* Il REC come lo porta la riga, con qualunque nome arrivi: `rec` (forma
 * pubblicata dal PC), `recupero` (campo vero della scheda) o `REC`. */
export function testoRecuperoDi(riga) {
  const r = riga || {};
  return t(r.rec != null && t(r.rec) ? r.rec : (r.recupero != null && t(r.recupero) ? r.recupero : r.REC));
}

/* Un pezzo di recupero in secondi: «2′», «2'30″», «2:00», «90″», «90 s»,
 * «2 min», «90» nudo (secondi, come lo scrive il PC). Null se non si legge. */
function secondiPezzoRecupero(pezzo) {
  const s = t(pezzo).toLowerCase()
    .replace(/[\u2032\u2019\u0060]/g, "'")
    .replace(/[\u2033\u201d\u201c]/g, '"')
    .replace(/\s+/g, " ");
  if (!s) return null;
  let m = /^(\d+)\s*:\s*(\d{1,2})$/.exec(s);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  m = /^(\d{1,2})\s*[.,]\s*(\d{2})\s*'?$/.exec(s); /* «1,30'» del v31 */
  if (m && Number(m[2]) < 60) return Number(m[1]) * 60 + Number(m[2]);
  m = /^(\d+)\s*'\s*(\d{1,2})?\s*"?$/.exec(s);
  if (m) return Number(m[1]) * 60 + (m[2] ? Number(m[2]) : 0);
  m = /^(\d+(?:[.,]\d+)?)\s*(m|min|minuti)$/.exec(s);
  if (m) return Math.round(Number(m[1].replace(",", ".")) * 60);
  m = /^(\d+)\s*("|''|s|sec|secondi)?$/.exec(s);
  if (m) return Number(m[1]);
  return null;
}

/* I secondi del REC come li scrive la scheda. Un intervallo («2-3'»,
 * «120-180», «90-120″», «2'-3'») fa partire il timer dall'ESTREMO BASSO:
 * è il minimo prescritto, e chi chiama lo dichiara in pagina
 * (`intervalloRecupero`). Se non si legge, 2:00: un timer c'è sempre. */
export function intervalloRecupero(riga) {
  const grezzo = testoRecuperoDi(riga);
  if (!grezzo) return null;
  const pezzi = grezzo.split(/\s*[-–—]\s*/).filter(Boolean);
  if (pezzi.length < 2) return null;
  /* «2-3'»: l'unità sta solo in fondo e vale per tutti e due. */
  const unita = /(['"″′]|min|sec|s)\s*$/.exec(pezzi[pezzi.length - 1].trim());
  const conUnita = pezzi.map((p, i) => (i < pezzi.length - 1 && unita && !/['"″′a-z]/i.test(p) ? p + unita[1] : p));
  let valori = conUnita.map(secondiPezzoRecupero).filter((n) => n != null && n > 0);
  if (valori.length < 2) return null;
  /* «2-3» senza segni: minuti, come in comune/tut-rec.js. «120-180»: secondi. */
  if (!/['"″′a-z]/i.test(grezzo) && valori.every((n) => n < 60)) valori = valori.map((n) => n * 60);
  return { basso: Math.min.apply(null, valori), alto: Math.max.apply(null, valori), testo: grezzo };
}

export function secondiRecupero(riga) {
  const grezzo = testoRecuperoDi(riga);
  if (!grezzo) return RECUPERO_PREDEFINITO;
  const intervallo = intervalloRecupero(riga);
  if (intervallo) return limita(intervallo.basso);
  const secondi = secondiPezzoRecupero(grezzo);
  return secondi == null ? RECUPERO_PREDEFINITO : limita(secondi);
}

function limita(n) {
  if (!Number.isFinite(n) || n <= 0) return RECUPERO_PREDEFINITO;
  return Math.max(5, Math.min(900, Math.round(n)));
}

export function testoSecondi(secondi) {
  const s = Math.max(0, Math.round(Number(secondi) || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m + ":" + (r < 10 ? "0" : "") + r;
}

/* Il timer vero: un secondo alla volta, e alla fine chiama `fine`. `pianifica`
 * e `annulla` si possono sostituire (le prove non aspettano due minuti). */
export function creaTimer(o) {
  const x = o || {};
  const totale = Math.max(1, Math.round(Number(x.secondi) || RECUPERO_PREDEFINITO));
  const pianifica = typeof x.pianifica === "function" ? x.pianifica : (fn, ms) => setTimeout(fn, ms);
  const annulla = typeof x.annulla === "function" ? x.annulla : (id) => clearTimeout(id);
  let resto = totale;
  let totaleVivo = totale;
  let id = null;
  let vivo = true;
  const timer = {
    totale: () => totaleVivo,
    aggiungi: (secondi) => { const d = Math.round(Number(secondi) || 0); resto = Math.max(0, resto + d); totaleVivo = Math.max(resto, totaleVivo + d); if (typeof x.ogni === "function") x.ogni(resto, totaleVivo); return resto; },
    resto: () => resto,
    testo: () => testoSecondi(resto),
    vivo: () => vivo,
    avvia: () => passo(),
    ferma: () => { vivo = false; if (id != null) annulla(id); id = null; return resto; }
  };
  function passo() {
    if (!vivo) return resto;
    if (resto <= 0) {
      timer.ferma();
      if (typeof x.fine === "function") x.fine(timer);
      return 0;
    }
    if (typeof x.ogni === "function") x.ogni(resto, totaleVivo);
    id = pianifica(() => {
      if (!vivo) return;
      resto -= 1;
      passo();
    }, 1000);
    return resto;
  }
  return timer;
}

/* v2.20 — bip + vibrazione di fine timer/metronomo: WebAudio se il browser
 * lo consente (serve un gesto utente prima, in palestra c'è), vibrazione se
 * c'è. Mai errori in faccia ad Alice: se non suona, resta il countdown. */
let audioCtx = null;
export function suonaFine(opz) {
  const o = opz || {};
  const win = o.finestra || (typeof window !== "undefined" ? window : null);
  try { if (win && win.navigator && typeof win.navigator.vibrate === "function") win.navigator.vibrate(o.vibra || [180, 80, 180]); } catch (e) {}
  try {
    const AC = win && (win.AudioContext || win.webkitAudioContext);
    if (!AC) return false;
    audioCtx = audioCtx || new AC();
    if (audioCtx.state === "suspended") audioCtx.resume();
    const t0 = audioCtx.currentTime;
    (o.note || [[880, 0, 0.16], [1174, 0.2, 0.22]]).forEach(([freq, ritardo, durata]) => {
      const osc = audioCtx.createOscillator(); const gain = audioCtx.createGain();
      osc.frequency.value = freq; osc.type = "sine";
      gain.gain.setValueAtTime(0.0001, t0 + ritardo);
      gain.gain.exponentialRampToValueAtTime(0.25, t0 + ritardo + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + ritardo + durata);
      osc.connect(gain); gain.connect(audioCtx.destination);
      osc.start(t0 + ritardo); osc.stop(t0 + ritardo + durata + 0.05);
    });
    return true;
  } catch (e) { return false; }
}

/* --- il recupero in pagina ------------------------------------------------ */

let timerVivo = null;

export function fermaTimer() {
  if (timerVivo) { timerVivo.ferma(); timerVivo = null; }
}

/* Il corpo del recupero: timer, lo stesso esercizio con i suoi valori, la nota,
 * «+ Serie», «Sostituisci» fra gli esercizi della scheda, e «Prossimo». */
export function htmlRecupero(opz) {
  const o = opz || {};
  const e = esercizio();
  const libero = !e || !!stato.libero;
  const gruppo = libero ? null : gruppoCorrente();
  const membri = gruppo ? gruppo.membri : [libero ? 0 : e.indice];
  const ultimoMembro = gruppo ? esercizio(gruppo.ultimo) : e;
  const secondi = libero ? RECUPERO_PREDEFINITO : secondiRecupero(ultimoMembro && ultimoMembro.riga);

  const timer = '<div class="timer" data-recup-timer>' +
    '<small>RECUPERO</small>' +
    '<div class="big" data-timer>' + testoSecondi(secondi) + '</div>' +
    '<div class="bar"><i data-barra style="width:0%"></i></div>' +
    '<div class="row"><button class="btn sec" type="button" data-recup-piu30>+30s</button><button class="btn sec" type="button" data-recup-annulla>Annulla timer</button></div>' +
    '<button class="btn or" type="button" data-recup-avanti>Salta al prossimo</button>' +
    '<button class="btn sec" type="button" data-vai="live">Torna all\'esercizio</button></div>';

  const cartaDi = (k) => {
    const ek = libero ? null : esercizio(k);
    const nomeK = libero ? "esercizio libero" : ek.nome;
    const quante = libero ? SERIE_LIBERE : Math.max(1, numeroSerie(ek.riga), ek.righe.length);
    const disegno = righePerSchermo(libero ? null : ek.riga, libero ? [] : ek.righe, quante);
    const gk = libero ? null : gruppoCorrente(k);
    return '<div class="card" data-recup-esercizio="' + (libero ? 0 : ek.indice) + '">' +
      (gk ? '<span class="ss-badge">SUPERSERIE ' + gk.etichetta + '</span>' : "") +
      '<b style="font-size:16px" data-recup-nome>' + fuori(nomeK) + '</b>' +
      '<div class="pills"><div data-nota-apri>✏️ Aggiungi nota</div>' +
      (libero ? "" : '<div data-sostituisci>🔄 Sostituisci</div>') + '</div>' +
      '<div' + (t(ek && ek.nota) ? "" : " hidden") + ' data-nota-campo>' +
      '<textarea class="ta" data-nota rows="3" enterkeyhint="done" autocapitalize="sentences" autocomplete="off" aria-label="Nota su questo esercizio" placeholder="Nota su questo esercizio: va con la seduta e la ritrovi nello storico">' + fuori(ek ? ek.nota : "") + '</textarea></div>' +
      bloccoSerieRecupero(disegno, libero ? "" : ek.nome, libero ? 0 : ek.indice) +
      (libero ? "" : elencoSostituti(ek.indice)) +
      '<div class="add" data-add-serie>+ Serie</div></div>';
  };

  const carte = gruppo
    ? '<div class="ss-legame" data-ss-legame="' + fuori(gruppo.lettera) + '">' +
      membri.map((k, i) => (i ? '<div class="ss-freccia">↓ senza recupero</div>' : "") + cartaDi(k)).join("") + '</div>'
    : cartaDi(membri[0]);

  return timer + carte + riquadroProssimo();
}

function bloccoSerieRecupero(disegno, nome, indice) {
  return '<div class="setblk" data-blocco="serie"' + (nome ? ' data-esercizio="' + fuori(nome) + '"' : '') +
    (indice ? ' data-indice="' + indice + '"' : '') + '>' +
    '<h4>Serie</h4><small>' + fuori(COME_DA_SCHEDA) + '</small>' +
    disegno.map((r, i) => rigaSerieHtml(i + 1, r, nome)).join("") + '</div>';
}

function elencoSostituti(indice) {
  const altri = sostituti(indice);
  if (!altri.length) return "";
  return '<div hidden data-sostituti><div class="sub">Fra gli esercizi della tua scheda:</div>' +
    altri.map((x) => '<div class="up" data-sostituto="' + fuori(x.nome) + '">' + fuori(x.nome) + '</div>').join("") +
    '</div>';
}

function riquadroProssimo() {
  if (!stato.esercizi.length || stato.libero) return "";
  const p = prossimo();
  if (!p || p.ultimo) {
    return '<div class="card" data-prossimo><div class="ch"><b>Prossimo: ultimo esercizio della scheda</b>' +
      '<span class="pill">' + corrente() + ' / ' + stato.esercizi.length + '</span></div>' +
      '<div class="sub">Dopo questo puoi salvare la seduta.</div></div>';
  }
  const tempi = tempiDi(p.riga).map((x) => x.sigla + " " + x.valore).join(" · ");
  const numeri = [numeroSerie(p.riga) || COME_DA_SCHEDA, testoRipetizioni(p.riga)].filter(Boolean).join(" × ");
  return '<div class="card" data-prossimo><div class="ch"><b>Prossimo: ' + fuori(p.nome) + '</b>' +
    '<span class="pill">' + p.indice + ' / ' + stato.esercizi.length + '</span></div>' +
    '<div class="sub">' + fuori(numeri) + (tempi ? " · " + fuori(tempi) : "") + '</div></div>';
}

/* Il recupero nella pagina: disegna, aggancia i campi e fa partire il timer.
 * Allo zero porta al prossimo esercizio della lista; sull'ultimo, alla seduta. */
export function montaRecupero(opz) {
  const o = opz || {};
  const doc = o.documento || (typeof document !== "undefined" ? document : null);
  const win = o.finestra || (typeof window !== "undefined" ? window : {});
  if (!doc || typeof doc.querySelector !== "function") return null;
  const piazza = doc.querySelector("[data-recupero]");
  if (!piazza) return null;
  fermaTimer();
  piazza.innerHTML = htmlRecupero();
  agganciaRecupero(piazza, { documento: doc, finestra: win, adesso: o.adesso, pianifica: o.pianifica, annulla: o.annulla });
  return piazza;
}

function agganciaRecupero(piazza, o) {
  const doc = o.documento;
  const win = o.finestra;
  const n = corrente();
  const e = esercizio();

  const scrivi = (ev) => {
    const target = ev && ev.target;
    if (!target || typeof target.matches !== "function") return;
    if (target.matches("[data-nota]")) { const cartaNota = target.closest("[data-recup-esercizio]"); const nNota = Number(cartaNota && cartaNota.dataset.recupEsercizio) || n; nota(nNota, target.value); return; }
    if (!target.matches("[data-ls]")) return;
    const riga = target.closest(".sr");
    const bl = target.closest(".setblk");
    if (!riga || !bl) return;
    const i = Array.prototype.indexOf.call(bl.querySelectorAll(".sr"), riga) + 1;
    scrivi2(Number(bl.dataset.indice) || n, i, target.dataset.ls, target.value);
  };
  piazza.oninput = scrivi;
  piazza.onchange = scrivi;

  Array.from(piazza.querySelectorAll("[data-nota-apri]")).forEach((apriNota) => apriNota.addEventListener("click", () => {
    const cartaApri = apriNota.closest("[data-recup-esercizio]") || piazza;
    const campo = cartaApri.querySelector("[data-nota-campo]");
    if (!campo) return;
    campo.hidden = !campo.hidden;
    const ta = campo.querySelector("[data-nota]");
    /* v2.41 — la nota si scrive con la tastiera Samsung (scelta di Alice):
     * focus nativo sul campo, che si porta in vista sopra la tastiera.
     * Il tastierino numerico in-app resta solo per kg/rip/RPE/RIR. */
    if (!campo.hidden && ta) {
      try { ta.focus({ preventScroll: true }); } catch (e) { try { ta.focus(); } catch (e2) {} }
      setTimeout(() => { try { ta.scrollIntoView({ block: "center", behavior: "smooth" }); } catch (e) {} }, 250);
    }
  }));

  Array.from(piazza.querySelectorAll("[data-add-serie]")).forEach((tastoSerie) => tastoSerie.addEventListener("click", () => {
    const cartaSerie = tastoSerie.closest("[data-recup-esercizio]");
    const indiceSerie = Number(cartaSerie && cartaSerie.dataset.recupEsercizio) || n;
    const eSerie = esercizio(indiceSerie);
    const quante = aggiungiSerie(indiceSerie);
    if (quante <= 0 || !eSerie) return;
    const bl = (cartaSerie || piazza).querySelector(".setblk");
    if (!bl) return;
    /* la riga nuova si disegna con lo stesso testo di segnaposto della scheda */
    const riga = righePerSchermo(eSerie.riga, eSerie.righe, quante)[quante - 1];
    const nodo = doc.createElement("div");
    nodo.innerHTML = rigaSerieHtml(quante, riga);
    if (nodo.firstChild) bl.appendChild(nodo.firstChild);
  }));

  Array.from(piazza.querySelectorAll("[data-sostituisci]")).forEach((tastoSost) => {
    const cartaSost = tastoSost.closest("[data-recup-esercizio]") || piazza;
    const elenco = cartaSost.querySelector("[data-sostituti]");
    if (!elenco) return;
    tastoSost.addEventListener("click", () => {
      elenco.hidden = !elenco.hidden;
      if (!elenco.hidden && elenco.scrollIntoView) elenco.scrollIntoView({ block: "nearest" });
    });
    Array.from(elenco.querySelectorAll("[data-sostituto]")).forEach((b) => {
      b.addEventListener("click", () => {
        const indiceSost = Number(cartaSost.dataset && cartaSost.dataset.recupEsercizio) || n;
        const esito = sostituisci(indiceSost, b.getAttribute("data-sostituto"));
        if (!esito.ok) return;
        const etichetta = cartaSost.querySelector("[data-recup-nome]");
        if (etichetta) etichetta.textContent = esito.nome;
        const bl = cartaSost.querySelector(".setblk");
        if (bl) bl.setAttribute("data-esercizio", esito.nome);
        elenco.hidden = true;
      });
    });
  });

  /* il timer: parte qui, e allo zero porta avanti la sessione */
  const nodo = piazza.querySelector("[data-timer]");
  const barra = piazza.querySelector("[data-barra]");
  const gruppoTimer = gruppoCorrente();
  const eTimer = gruppoTimer ? esercizio(gruppoTimer.ultimo) : e;
  const totale = stato.esercizi.length && eTimer ? secondiRecupero(eTimer.riga) : RECUPERO_PREDEFINITO;
  timerVivo = creaTimer({
    secondi: totale,
    pianifica: o.pianifica,
    annulla: o.annulla,
    ogni: (resto, tot) => {
      if (nodo) nodo.textContent = testoSecondi(resto);
      if (barra) barra.style.width = Math.round(((tot - resto) / tot) * 100) + "%";
    },
    fine: () => {
      suonaFine({ finestra: win });
      if (nodo) nodo.textContent = testoSecondi(0);
      if (barra) barra.style.width = "100%";
      const T = win.BD_TELEFONO;
      if (!T || typeof T.vai !== "function") return;
      const dopoFine = dopoGruppo();
      if (stato.esercizi.length && dopoFine) {
        vai(dopoFine);
        if (T.stato) T.stato.esercizio = corrente();
        T.vai("live");
      } else if (stato.esercizi.length) {
        T.vai("salva");
      }
    }
  });
  timerVivo.avvia();

  const piu30 = piazza.querySelector("[data-recup-piu30]");
  if (piu30) piu30.addEventListener("click", () => { if (timerVivo) timerVivo.aggiungi(30); });
  const annullaT = piazza.querySelector("[data-recup-annulla]");
  if (annullaT) annullaT.addEventListener("click", () => { fermaTimer(); if (nodo) nodo.textContent = "—"; if (barra) barra.style.width = "0%"; });
  const avanti = piazza.querySelector("[data-recup-avanti]");
  if (avanti) avanti.addEventListener("click", () => {
    fermaTimer();
    const T = win.BD_TELEFONO;
    if (!T || typeof T.vai !== "function") return;
    const dopoAvanti = dopoGruppo();
    if (stato.esercizi.length && dopoAvanti) {
      vai(dopoAvanti);
      if (T.stato) T.stato.esercizio = corrente();
      T.vai("live");
    } else {
      T.vai(stato.esercizi.length ? "salva" : "live");
    }
  });
  if (doc.querySelector("[data-recup-nome]") && e && e.sostituito) {
    const etichetta = piazza.querySelector("[data-recup-nome]");
    if (etichetta) etichetta.textContent = e.nome;
  }
}

/* `scrivi` esportata ha lo stesso nome della funzione interna del gestore:
 * qui si passa da lei, senza ombreggiature. */
function scrivi2(n, i, campo, valore) {
  return scrivi(n, i, campo, valore);
}

if (typeof globalThis !== "undefined") {
  globalThis.BD_SESSIONE = {
    azzera: azzera,
    imposta: imposta,
    schede: schede,
    scheda: scheda,
    consigliata: consigliata,
    impostaConsigliata: impostaConsigliata,
    sceltaManuale: sceltaManuale,
    scegli: scegli,
    esitoAttivo: esitoAttivo,
    NON_IN_PROGRAMMA: NON_IN_PROGRAMMA,
    quanti: quanti,
    corrente: corrente,
    vai: vai,
    esercizio: esercizio,
    nome: nome,
    righe: righe,
    scrivi: scrivi,
    aggiungiSerie: aggiungiSerie,
    nota: nota,
    notaDi: notaDi,
    sostituti: sostituti,
    sostituisci: sostituisci,
    prossimo: prossimo,
    gruppoCorrente: gruppoCorrente,
    dopoGruppo: dopoGruppo,
    snapshot: snapshot,
    ripristinaValori: ripristinaValori,
    svuotaValori: svuotaValori,
    secondiRecupero: secondiRecupero,
    testoSecondi: testoSecondi,
    creaTimer: creaTimer,
    htmlRecupero: htmlRecupero,
    montaRecupero: montaRecupero,
    fermaTimer: fermaTimer,
    suonaFine: suonaFine,
    segnaPr: segnaPr,
    prGiaCelebrato: prGiaCelebrato
  };
}

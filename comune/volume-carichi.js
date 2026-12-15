/* Barbell Diva B — il volume in chili del Riepilogo volume (passo 104, 15/12/2026).
 *
 * Alice: la tab «Riepilogo volume» con la struttura della foto 14. La foto
 * scrive sotto la griglia dei gruppi una riga sola, ed e' la regola di questa
 * pagina: «Il volume è calcolato come serie x ripetizioni x carico (kg)».
 *
 * Perche' un modulo nuovo invece di allargare `serie-intere-b.js`: sono DUE
 * conti diversi e non si toccano.
 *  - `contaSerieIntere` conta le SERIE delle schede (una serie una volta, sul
 *    distretto principale). Resta com'e', con le sue prove, ed e' quello che
 *    la tabella S1-S8 e la Specializzazione leggono.
 *  - qui si legge il LOGBOOK, cioe' quello che Alice ha davvero registrato, e
 *    si somma kg x ripetizioni. Una seduta senza carico scritto NON e' zero
 *    chili: quella serie non entra nel volume (si arrotonderebbe a un numero
 *    inventato) e il conto la dichiara a parte.
 *
 * Le funzioni sono pure: entrano le sedute del Logbook (la forma di
 * `comune/logbook.js`: `{d, sc, nm, w, st, dur, jr, ex:[{n, np, cs:[kg, rep,
 * rpe, rir]}], so}`), escono numeri e testi pronti. Nessuna lettura nuova:
 * le stesse sedute che la pagina ha gia' in mano per il Logbook e le Curve.
 */

import { numero, dataChiave, percentoTesto } from "./curve-forza-dati.js";
import { muscoliEsercizio } from "./muscoli-b.js";
import { fasciaDi, bandaDi } from "./fasce-volume.js";
import { codiceDistretto, nomeCanonicoGruppo } from "./distretti-b.js";

/* Il periodo dei blocchi: otto settimane, la lunghezza del blocco. Il
 * confronto e' con le otto settimane subito prima. Ancorate all'ultima seduta
 * registrata (non a oggi): un blocco finito si legge lo stesso. */
export const SETTIMANE_PERIODO = 8;

/* I trattini della barra del registro: la barra della foto e' a segmenti, e
 * il numero accanto dice il valore vero. */
export const PASSI_BARRA = 24;

/* Le tre parole dello stato, le stesse della foto. */
export const STATI_SEDUTA = Object.freeze([
  Object.freeze({ chiave: "completata", parola: "Completata" }),
  Object.freeze({ chiave: "bozza", parola: "Bozza" }),
  Object.freeze({ chiave: "non", parola: "Non registrato" })
]);

/* Gli stati che il Logbook scrive davvero (v31 e import): completata e bozza.
 * Quello che non e' ne' l'uno ne' l'altro non diventa un numero: resta «Non
 * registrato», e la riga porta lo stato scritto nel titolo. */
const COMPLETATA = Object.freeze(["completed", "complete", "done", "finita", "finito", "completata", "completato", "closed", "chiusa"]);
const BOZZA = Object.freeze(["bozza", "draft", "in_progress", "in corso", "in corso ", "parziale", "open", "aperta"]);

/* Lo stato di una seduta: una delle tre parole della foto, con il valore
 * scritto nel documento (vuoto se non c'e'). */
export function statoDiSeduta(valore) {
  const scritto = String(valore == null ? "" : valore).trim();
  const s = scritto.toLowerCase();
  if (!s) return { chiave: "non", parola: "Non registrato", scritto: "" };
  if (COMPLETATA.indexOf(s) !== -1) return { chiave: "completata", parola: "Completata", scritto: scritto };
  if (BOZZA.indexOf(s) !== -1) return { chiave: "bozza", parola: "Bozza", scritto: scritto };
  return { chiave: "non", parola: "Non registrato", scritto: scritto };
}

/* I secondi → «01:12:45», come nella foto. Senza durata registrata il
 * trattino: non si scrive «00:00:00» al posto di un dato che non c'e'. */
export function durataTesto(secondi) {
  const n = Number(secondi);
  if (!Number.isFinite(n) || n <= 0) return "\u2014";
  const s = Math.round(n);
  const due = (x) => String(x).padStart(2, "0");
  return due(Math.floor(s / 3600)) + ":" + due(Math.floor((s % 3600) / 60)) + ":" + due(s % 60);
}

/* L'RPE di seduta come si scrive in pagina: un decimale, virgola italiana.
 * Solo se e' registrato: il diario della seduta (`jr.r`) e' l'unico posto in
 * cui il Logbook tiene l'RPE DELLA SEDUTA (le serie hanno il loro, per serie). */
export function rpeTesto(valore) {
  const n = Number(valore);
  if (!Number.isFinite(n) || n <= 0) return "\u2014";
  const arrotondato = Math.round(n * 10) / 10;
  return arrotondato.toFixed(1).replace(".", ",");
}

/* Il volume di una seduta: la somma di kg x ripetizioni delle serie che
 * portano ENTRAMBI i numeri. Una serie senza carico non entra e si conta:
 * non e' uno zero, e il numero non si inventa. */
export function volumeSeduta(seduta) {
  const out = { volume: 0, serie: 0, serieSenzaCarico: 0, esercizi: [] };
  const ex = Array.isArray(seduta && seduta.ex) ? seduta.ex : [];
  ex.forEach((e) => {
    const nome = String((e && (e.np || e.n)) == null ? "" : (e.np || e.n)).trim();
    let volume = 0;
    let serie = 0;
    let senza = 0;
    const serieElenco = Array.isArray(e && e.cs) ? e.cs : [];
    serieElenco.forEach((c) => {
      const kg = numero(c && c[0]);
      const rip = numero(c && c[1]);
      if (kg == null || rip == null || rip <= 0) { senza += 1; return; }
      volume += kg * rip;
      serie += 1;
    });
    out.volume += volume;
    out.serie += serie;
    out.serieSenzaCarico += senza;
    out.esercizi.push({ nome: nome, volume: volume, serie: serie, serieSenzaCarico: senza });
  });
  return out;
}

/* ---------- le date -------------------------------------------------------
 * Le sedute del Logbook portano la data in italiano («gg/mm/aaaa»). Qui si
 * legge con `dataChiave` (la stessa di curve-forza-dati) e si torna indietro
 * di giorni sul calendario vero: il periodo non si conta a occhio. */
function giornoDi(chiave) {
  const s = String(chiave);
  if (s.length !== 8) return null;
  const d = new Date(Date.UTC(Number(s.slice(0, 4)), Number(s.slice(4, 6)) - 1, Number(s.slice(6, 8))));
  return Number.isNaN(d.getTime()) ? null : d;
}

function chiaveDaData(d) {
  const due = (x) => String(x).padStart(2, "0");
  return Number(String(d.getUTCFullYear()).padStart(4, "0") + due(d.getUTCMonth() + 1) + due(d.getUTCDate()));
}

function testoData(d) {
  const due = (x) => String(x).padStart(2, "0");
  return due(d.getUTCDate()) + "/" + due(d.getUTCMonth() + 1) + "/" + d.getUTCFullYear();
}

function menoGiorni(d, giorni) {
  return new Date(d.getTime() - giorni * 86400000);
}

/* Le due finestre del confronto, ancorate all'ultima seduta con una data.
 * `null` quando nessuna seduta porta la data: senza date non c'e' periodo, e
 * la pagina lo dice invece di sceglierne uno. */
export function finestreVolume(sedute, opzioni) {
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const settimane = Number.isFinite(Number(o.settimane)) && Number(o.settimane) > 0
    ? Math.floor(Number(o.settimane)) : SETTIMANE_PERIODO;
  const chiavi = (Array.isArray(sedute) ? sedute : [])
    .map((s) => dataChiave(s && s.d))
    .filter((k) => k > 0);
  if (!chiavi.length) return null;
  const fine = giornoDi(Math.max.apply(null, chiavi));
  if (!fine) return null;
  const giorni = settimane * 7;
  const da = menoGiorni(fine, giorni - 1);
  /* Il periodo prima: il giorno immediatamente prima dell'inizio, e indietro
   * della stessa lunghezza. Le due finestre non si toccano. */
  const finePrima = menoGiorni(da, 1);
  const daPrima = menoGiorni(finePrima, giorni - 1);
  return {
    settimane: settimane,
    da: chiaveDaData(da),
    a: chiaveDaData(fine),
    etichetta: testoData(da) + " \u2013 " + testoData(fine),
    precedente: {
      da: chiaveDaData(daPrima),
      a: chiaveDaData(finePrima),
      etichetta: testoData(daPrima) + " \u2013 " + testoData(finePrima)
    }
  };
}

export function chiaveData(seduta) {
  return dataChiave(seduta && seduta.d);
}

/* ---------- 1. il registro delle sedute ----------------------------------
 * Le ultime `quante` sedute del Logbook, dalla piu' recente: data, scheda,
 * durata, volume, RPE, stato. Le sedute senza data restano in fondo (non si
 * inventa un giorno) e il conto le dichiara.
 *
 * `opzioni.nomiScheda`: { A: "Spinta", ... } — il nome della scheda che la
 * pagina legge dal programma attivo; senza nome si scrive «Scheda A». */
export function registroSedute(sedute, opzioni) {
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const quante = Number.isFinite(Number(o.quante)) && Number(o.quante) > 0 ? Math.floor(Number(o.quante)) : 8;
  const nomiScheda = o.nomiScheda && typeof o.nomiScheda === "object" ? o.nomiScheda : {};
  const elenco = (Array.isArray(sedute) ? sedute : []).filter((s) => s && typeof s === "object");

  const righe = elenco.map((s) => {
    const volume = volumeSeduta(s);
    const durata = numero(s.dur);
    const diario = s.jr && typeof s.jr === "object" ? s.jr : null;
    const codice = String(s.sc == null ? "" : s.sc).trim();
    const nome = codice ? String(nomiScheda[codice] == null ? "" : nomiScheda[codice]).trim() : "";
    return {
      id: String(s.id == null ? "" : s.id),
      data: String(s.d == null ? "" : s.d).trim(),
      chiave: dataChiave(s.d),
      scheda: { codice: codice, nome: nome, testo: nome || (codice ? "Scheda " + codice : "\u2014") },
      nomeSeduta: String(s.nm == null ? "" : s.nm).trim(),
      settimana: Number(s.w) || null,
      durata: { secondi: durata, testo: durataTesto(durata) },
      volume: volume.volume,
      serie: volume.serie,
      serieSenzaCarico: volume.serieSenzaCarico,
      rpe: diario ? numero(diario.r) : null,
      rpeTesto: rpeTesto(diario ? diario.r : null),
      stato: statoDiSeduta(s.st),
      fonte: String(s.so == null ? "" : s.so).trim()
    };
  });
  /* Dalla piu' recente. Chi non porta la data va in fondo: e' un dato che
   * manca, non una seduta del 1900. */
  righe.sort((a, b) => (b.chiave || 0) - (a.chiave || 0) || (Number(b.id) - Number(a.id)));

  let massimo = 0;
  righe.forEach((r) => { if (r.volume > massimo) massimo = r.volume; });
  const mostrate = righe.slice(0, quante);

  return {
    righe: mostrate,
    tutte: righe.length,
    mostrate: mostrate.length,
    massimo: massimo,
    senzaData: righe.filter((r) => !r.chiave).length,
    serieSenzaCarico: mostrate.reduce((a, r) => a + r.serieSenzaCarico, 0),
    volumeTotale: mostrate.reduce((a, r) => a + r.volume, 0)
  };
}

/* ---------- 2. il volume per gruppi muscolari -----------------------------
 * Il volume in chili di ogni distretto nel periodo, e il confronto con le otto
 * settimane prima.
 *
 * Come si attribuisce: al distretto PRIMARIO dell'esercizio (lo stesso che
 * usano Riepilogo volume e Specializzazione per le serie). `opzioni.distrettoDi`
 * e' il risolutore che la pagina passa (catalogo vivo, categorie a mano, poi
 * la mappa di B): cosi' un nome spostato nel Database conta dove Alice l'ha
 * messo. Senza risolutore si usa la mappa di B.
 *
 * Indice e fascia: quanto un gruppo sta sopra o sotto la MEDIA dei gruppi che
 * hanno volume. Sono le stesse tre fasce della Specializzazione
 * (`comune/fasce-volume.js`, soglia +5 / −5): qui non c'e' una scala nuova. */
export function volumePerGruppi(sedute, opzioni) {
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const distrettoDi = typeof o.distrettoDi === "function" ? o.distrettoDi : distrettoDaMappa;
  const finestre = finestreVolume(sedute, { settimane: o.settimane });
  const elenco = (Array.isArray(sedute) ? sedute : []).filter((s) => s && typeof s === "object");

  const vuoto = {
    vuoto: true, finestre: finestre, gruppi: [], totale: 0, media: null, massimo: 0,
    seduteContate: 0, seduteFuori: 0, senzaData: 0, serieSenzaCarico: 0,
    corpoLibero: { distretti: [], serie: 0 },
    senzaDistretto: { esercizi: [], volume: 0 }
  };
  if (!finestre) return vuoto;

  const attuale = Object.create(null);
  const prima = Object.create(null);
  const senzaDistretto = { esercizi: [], volume: 0 };
  let seduteContate = 0;
  let seduteFuori = 0;
  let senzaData = 0;
  let serieSenzaCarico = 0;

  elenco.forEach((s) => {
    const chiave = dataChiave(s.d);
    if (!chiave) { senzaData += 1; return; }
    const dentro = chiave >= finestre.da && chiave <= finestre.a;
    const primaDentro = chiave >= finestre.precedente.da && chiave <= finestre.precedente.a;
    if (!dentro && !primaDentro) { seduteFuori += 1; return; }
    if (dentro) seduteContate += 1;
    const volume = volumeSeduta(s);
    if (dentro) serieSenzaCarico += volume.serieSenzaCarico;
    volume.esercizi.forEach((e) => {
      if (!e.nome) return;
      const distretto = nomeCanonicoGruppo(distrettoDi(e.nome));
      if (!distretto) {
        if (dentro) {
          senzaDistretto.volume += e.volume;
          if (senzaDistretto.esercizi.indexOf(e.nome) === -1) senzaDistretto.esercizi.push(e.nome);
        }
        return;
      }
      const mappa = dentro ? attuale : prima;
      if (!mappa[distretto]) mappa[distretto] = { volume: 0, serie: 0, esercizi: [] };
      mappa[distretto].volume += e.volume;
      mappa[distretto].serie += e.serie;
      if (dentro && e.volume > 0 && mappa[distretto].esercizi.indexOf(e.nome) === -1) mappa[distretto].esercizi.push(e.nome);
    });
  });

  /* In griglia entrano i gruppi che hanno volume o che l'avevano prima. Un
   * gruppo che nel periodo ha solo lavoro a corpo libero (0 kg) non ha un
   * volume da mostrare: non prende una riga a zero, e la pagina lo dice. */
  const corpoLibero = { distretti: [], serie: 0 };
  const nomi = [];
  Object.keys(attuale).forEach((d) => {
    if (attuale[d].volume > 0) { nomi.push(d); return; }
    if (attuale[d].serie > 0) {
      corpoLibero.distretti.push(d);
      corpoLibero.serie += attuale[d].serie;
    }
  });
  Object.keys(prima).forEach((d) => { if (prima[d].volume > 0 && nomi.indexOf(d) === -1) nomi.push(d); });
  const totale = nomi.reduce((a, d) => a + (attuale[d] ? attuale[d].volume : 0), 0);
  /* La media dei gruppi che hanno volume: e' il metro delle fasce, e i gruppi
   * a zero (che ci sono solo nel periodo prima) non la tirano giu'. */
  const conVolume = nomi.filter((d) => (attuale[d] ? attuale[d].volume : 0) > 0);
  const media = conVolume.length ? totale / conVolume.length : null;

  const gruppi = nomi.map((d) => {
    const volume = attuale[d] ? attuale[d].volume : 0;
    const precedente = prima[d] ? prima[d].volume : 0;
    const deltaPct = precedente > 0
      ? Math.round(((volume - precedente) / precedente) * 1000) / 10 : null;
    const indice = media && media > 0 ? Math.round((volume / media - 1) * 1000) / 10 : null;
    return {
      nome: d,
      codice: codiceDistretto(d),
      volume: volume,
      precedente: precedente,
      deltaPct: deltaPct,
      deltaTesto: deltaPct == null ? "\u2014" : percentoTesto(deltaPct),
      indice: indice,
      fascia: indice == null ? "zero" : fasciaDi(indice),
      banda: indice == null ? "linea" : bandaDi(indice),
      esercizi: attuale[d] ? attuale[d].esercizi : []
    };
  }).sort((a, b) => b.volume - a.volume || b.precedente - a.precedente || a.nome.localeCompare(b.nome, "it"));

  let massimo = 0;
  gruppi.forEach((g) => { if (g.volume > massimo) massimo = g.volume; });

  return {
    vuoto: gruppi.length === 0,
    corpoLibero: corpoLibero,
    finestre: finestre,
    gruppi: gruppi,
    totale: totale,
    media: media,
    massimo: massimo,
    seduteContate: seduteContate,
    seduteFuori: seduteFuori,
    senzaData: senzaData,
    serieSenzaCarico: serieSenzaCarico,
    senzaDistretto: senzaDistretto
  };
}

/* Il risolutore di scorta: la mappa dei muscoli di B. Il primo distretto
 * principale, come fanno le serie. */
function distrettoDaMappa(nome) {
  try {
    const m = muscoliEsercizio(nome, "", null);
    return m && m.primari && m.primari.length ? String(m.primari[0] || "").trim() : "";
  } catch (e) {
    return "";
  }
}

/* Le fasce dei gruppi per la figura: { P: "sopra", G: "sotto", ... }.
 * Un gruppo senza forma nel disegno non prende un colore a caso: la figura
 * ignora la chiave (lo fa `sagoma-corpo.js`), e la pagina lo dice. */
export function bandePerFigura(gruppi) {
  const accesi = Object.create(null);
  (Array.isArray(gruppi) ? gruppi : []).forEach((g) => {
    if (!g || !g.codice || g.codice === "\u2014") return;
    if (!(g.volume > 0)) return;
    accesi[g.codice] = g.banda;
  });
  return accesi;
}

/* Le parole della legenda della mappa, in un posto solo: le stesse tre fasce,
 * dette come le dice la foto (alto / medio / basso). */
export const LEGENDA_MAPPA = Object.freeze({
  sopra: "Volume alto",
  linea: "Volume medio",
  sotto: "Volume basso"
});

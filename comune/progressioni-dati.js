/* Barbell Diva B — i conti della pagina «Progressioni» (passo 107, 21/12/2026).
 *
 * Alice ha chiesto la pagina «Progressioni» nella struttura della foto 13: la
 * linea dei blocchi in cima con i mesi, sotto le barre del volume per settimana
 * e la linea dell'intensità, i separatori fra i blocchi, la legenda.
 *
 * TRE COSE CHE QUESTI CONTI NON FANNO, perché sono le tre regole del brief:
 *
 * 1. L'INTENSITÀ È IL CARICO. Correzione di Alice (21/12/2026, dopo la prima
 *    pubblicazione): «l'intensità non è data dal numero di reps, ma dal
 *    carico». La linea si calcola dai CHILI usati nelle sedute di quella
 *    settimana (media dei kg per serie); le ripetizioni prescritte restano la
 *    prescrizione e si mostrano come contesto, mai come linea. La percentuale
 *    del massimo resta vietata: qui non esiste nessuna formula che trasformi un
 *    carico in percentuale.
 * 2. I BLOCCHI SONO QUELLI VERI. L'app non ha mesocicli con un nome tipo
 *    «Ipertrofia 1» o «Peak»: in questo progetto un blocco è un PROGRAMMA
 *    (l'Archivio li chiama «I blocchi, chiusi e attivo»), quindi la linea mostra
 *    i programmi letti con il loro nome, le loro settimane e la loro data
 *    d'inizio. I nomi dei mesocicli non si inventano e la pagina lo dice.
 * 3. IL VOLUME È UNO SOLO: `contaSerieIntere` (comune/serie-intere-b.js), lo
 *    stesso conto del Riepilogo volume — una serie conta una volta, intera, sul
 *    distretto principale dell'esercizio. Qui non c'è un secondo conto: le
 *    settimane del blocco attivo escono identiche al Riepilogo perché sono la
 *    stessa funzione sulle stesse righe.
 *
 * E una regola di disegno che vive qui perché è un conto: una settimana senza
 * ripetizioni NON vale zero. `segmentiIntensita` taglia la linea in due invece
 * di farla scendere a zero: uno zero sarebbe un'intensità che nessuno ha
 * prescritto.
 *
 * Niente DOM, niente rete, niente scritture: entra la roba letta, escono numeri.
 */

import { contaSerieIntere } from "./serie-intere-b.js";
import { righeDalleSchede, settimaneDellaRiga, serieNellaSettimana, CAMPI_VOLUME } from "./volume-b.js";
import { contaNelVolume } from "./tecniche-b.js";

/* Le settimane di un blocco: le stesse otto del Riepilogo volume (S1–S8). Un
 * blocco che ne dichiara meno si legge su quelle che ha. */
export const SETTIMANE_BLOCCO = 8;
/* Quanti blocchi stanno sulla linea: l'attivo e i due prima. Con otto settimane
 * a blocco sono al massimo ventiquattro colonne, la larghezza della foto. */
export const BLOCCHI_MASSIMI = 3;
export const SETTIMANE_MASSIME = 24;

const MESI = Object.freeze(["GEN", "FEB", "MAR", "APR", "MAG", "GIU", "LUG", "AGO", "SET", "OTT", "NOV", "DIC"]);
const GIORNO = 86400000;

/* ---------- numeri ---------- */

function numero(valore) {
  if (valore == null || valore === "") return null;
  const n = Number(String(valore).replace(",", ".").trim());
  return Number.isFinite(n) ? n : null;
}

/* Le ripetizioni prescritte in una settimana, come numero.
 * «10» → 10. «8-10» → 8 (il numero che devi fare almeno, il più pesante).
 * «8/10/12» → 8. «12+» → 12. «AMRAP» o vuoto → null, mai zero. */
export function numeroRipetizioni(valore) {
  const testo = String(valore == null ? "" : valore).trim();
  if (!testo) return null;
  const trovati = testo.match(/\d+(?:[.,]\d+)?/g);
  if (!trovati || !trovati.length) return null;
  const numeri = trovati.map((x) => numero(x)).filter((n) => n != null && n > 0);
  if (!numeri.length) return null;
  return Math.min.apply(null, numeri);
}

/* Il campo delle ripetizioni di una settimana: le schede vere lo scrivono in
 * `reps`, i documenti importati in `ripetizioni`. Primo che c'è, non il primo
 * che va bene. */
export function ripetizioniDellaSettimana(grezza) {
  if (!grezza || typeof grezza !== "object") return null;
  for (let i = 0; i < CAMPI_VOLUME.ripetizioni.length; i += 1) {
    const nome = CAMPI_VOLUME.ripetizioni[i];
    if (!Object.prototype.hasOwnProperty.call(grezza, nome)) continue;
    const v = grezza[nome];
    if (v == null) continue;
    const rm = numeroRipetizioni(v);
    if (rm != null) return rm;
  }
  return null;
}

/* Il numero della settimana: la stessa regola di contaSerieIntere (il campo se
 * c'è, altrimenti la posizione nell'elenco), così serie e ripetizioni cadono
 * sempre nella stessa colonna. */
function numeroSettimana(grezza, indice) {
  const grezzo = CAMPI_VOLUME.numeroSettimana
    .map((k) => (grezza && grezza[k] != null ? grezza[k] : null))
    .filter((v) => v != null && String(v).trim())[0];
  if (grezzo == null) return indice + 1;
  const n = Number(String(grezzo).trim().replace(",", "."));
  if (!Number.isFinite(n) || n < 0) return indice + 1;
  return Math.floor(n);
}

/* La ripetizione della settimana, pesata sulle serie: si ordinano le
 * prescrizioni della settimana per numero di ripetizioni e si prende quella che
 * sta in mezzo alle serie (la mediana pesata). Così una settimana con quattro
 * esercizi da 6 e due da 12 vale 6, non una media di comodo. */
export function rmPesato(elenco) {
  const voci = (Array.isArray(elenco) ? elenco : [])
    .filter((v) => v && v.rm != null && Number(v.serie) > 0)
    .map((v) => ({ rm: Number(v.rm), serie: Number(v.serie) }))
    .sort((a, b) => a.rm - b.rm || a.serie - b.serie);
  if (!voci.length) return null;
  const totale = voci.reduce((a, v) => a + v.serie, 0);
  if (!totale) return null;
  /* La mediana pesata: la prima prescrizione che supera la metà delle serie. */
  let cumulo = 0;
  for (let i = 0; i < voci.length; i += 1) {
    cumulo += voci[i].serie;
    if (cumulo * 2 >= totale) return voci[i].rm;
  }
  return voci[voci.length - 1].rm;
}

/* ---------- le settimane di un blocco -------------------------------------- */

/* Entrano le schede di UN blocco (la forma che esce da schedePerProgramma), esce
 * una riga per settimana con le tre cose che la pagina disegna:
 *   serie → le serie intere di quella settimana (contaSerieIntere, come il
 *           Riepilogo volume);
 *   rm    → la ripetizione prescritta, pesata sulle serie (null se la settimana
 *           non ha ripetizioni: la linea si interrompe, non scende a zero);
 *   esercizi → quanti esercizi portano quelle serie (per il titolo delle barre).
 * `quante` sono le colonne: quelle dichiarate dal blocco, al massimo otto. */
export function settimaneDelBlocco(schede, opzioni) {
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const dichiarate = numero(o.quante);
  const quante = dichiarate != null && dichiarate > 0
    ? Math.min(Math.floor(dichiarate), SETTIMANE_BLOCCO) : SETTIMANE_BLOCCO;
  const righe = righeDalleSchede(Array.isArray(schede) ? schede : [], { esercizi: o.esercizi });
  const conto = contaSerieIntere(righe, { quante: quante });

  const seriePerSettimana = Object.create(null);
  (conto.settimane || []).forEach((s) => { seriePerSettimana[s.numero] = s.serie; });

  const perSettimana = Object.create(null);
  const eserciziPerSettimana = Object.create(null);
  let righeConRipetizioni = 0;
  righe.forEach((riga) => {
    if (!contaNelVolume(riga)) return;
    const suo = settimaneDellaRiga(riga);
    if (!suo.length) return;
    let conRip = false;
    for (let k = 0; k < suo.length; k += 1) {
      const grezza = suo[k] && typeof suo[k] === "object" ? suo[k] : null;
      if (!grezza) continue;
      const serie = numero(serieNellaSettimana(grezza));
      if (serie == null || serie <= 0) continue;
      const rm = ripetizioniDellaSettimana(grezza);
      if (rm == null) continue;
      conRip = true;
      const n = numeroSettimana(grezza, k);
      if (!perSettimana[n]) perSettimana[n] = [];
      perSettimana[n].push({ rm: rm, serie: serie });
      eserciziPerSettimana[n] = (eserciziPerSettimana[n] || 0) + 1;
    }
    if (conRip) righeConRipetizioni += 1;
  });

  const settimane = [];
  for (let w = 1; w <= quante; w += 1) {
    settimane.push({
      numero: w,
      serie: seriePerSettimana[w] || 0,
      rm: rmPesato(perSettimana[w]),
      esercizi: eserciziPerSettimana[w] || 0
    });
  }
  return {
    quante: quante,
    settimane: settimane,
    nonRiconosciuto: conto.nonRiconosciuto || { serie: 0, esercizi: [], settimane: [] },
    righeUtili: conto.righeUtili,
    righeConRipetizioni: righeConRipetizioni,
    settimaneConSerie: settimane.filter((s) => s.serie > 0).length,
    settimaneConRm: settimane.filter((s) => s.rm != null).length
  };
}

/* ---------- i blocchi ----------------------------------------------------- */

/* Una data d'inizio come la scrivono i documenti: «2026-10-26» o «26/10/2026».
 * Qualunque altra cosa → null: la linea dei mesi non si indovina. */
export function dataInizio(valore) {
  const testo = String(valore == null ? "" : valore).trim();
  if (!testo) return null;
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(testo);
  if (iso) {
    const d = new Date(Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])));
    return d.getUTCDate() === Number(iso[3]) && d.getUTCMonth() === Number(iso[2]) - 1 ? d : null;
  }
  const ita = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(testo);
  if (ita) {
    const d = new Date(Date.UTC(Number(ita[3]), Number(ita[2]) - 1, Number(ita[1])));
    return d.getUTCDate() === Number(ita[1]) && d.getUTCMonth() === Number(ita[2]) - 1 ? d : null;
  }
  return null;
}

/* I mesi che un blocco attraversa, con la prima settimana di ciascuno: servono
 * alle etichette sotto la linea. Senza data d'inizio non ci sono mesi (e il
 * blocco lo dichiara), non mesi indovinati. */
export function mesiDelBlocco(blocco) {
  const inizio = dataInizio(blocco && blocco.inizio);
  if (!inizio) return [];
  const settimane = Array.isArray(blocco.settimane) ? blocco.settimane : [];
  const mesi = [];
  settimane.forEach((s) => {
    const d = new Date(inizio.getTime() + (Number(s.numero) - 1) * 7 * GIORNO);
    const chiave = d.getUTCFullYear() * 12 + d.getUTCMonth();
    if (mesi.length && mesi[mesi.length - 1].chiave === chiave) return;
    mesi.push({
      chiave: chiave,
      mese: MESI[d.getUTCMonth()],
      anno: String(d.getUTCFullYear()).slice(2),
      da: s.numero
    });
  });
  return mesi;
}

/* La linea dei blocchi. Entra l'elenco dei gruppi già pronti — uno per
 * programma, con le sue schede — ed escono i blocchi che stanno sulla pagina:
 * gli ultimi `BLOCCHI_MASSIMI`, mai più di `SETTIMANE_MASSIME` colonne in tutto.
 *
 * Il blocco ATTIVO si conta sulle schede che gli passa il chiamante (le stesse
 * del Riepilogo volume), gli altri sulle loro: stesso conto, stessa funzione.
 * `gruppo.motivo` dice perché un blocco non è sulla linea (senza schede, senza
 * settimane, oltre il tetto): i motivi si scrivono in pagina, non si nascondono. */
export function blocchiDellaLinea(gruppi, opzioni) {
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const massimi = numero(o.blocchiMassimi);
  const tetto = numero(o.settimaneMassime);
  const quanti = massimi != null && massimi > 0 ? Math.floor(massimi) : BLOCCHI_MASSIMI;
  const limiti = tetto != null && tetto > 0 ? Math.floor(tetto) : SETTIMANE_MASSIME;

  const elenco = (Array.isArray(gruppi) ? gruppi : [])
    .filter((g) => g && typeof g === "object")
    .map((g) => ({ gruppo: g, ordine: String(g.ordine == null ? "" : g.ordine) }))
    .sort((a, b) => a.ordine.localeCompare(b.ordine) || String(a.gruppo.nome || "").localeCompare(String(b.gruppo.nome || ""), "it"))
    .map((x) => x.gruppo);

  const fuori = [];
  const pronti = [];
  /* Si parte dal blocco attivo e si va indietro nel tempo: è la linea della
   * foto, che finisce con il blocco in corso. */
  const attivo = elenco.filter((g) => g.attivo === true).pop() || null;
  if (!attivo) {
    elenco.forEach((g) => fuori.push({ nome: nome(g), motivo: "non è il blocco in corso" }));
    return { blocchi: [], fuori: fuori, quanteSettimane: 0, settimane: [], attivo: null };
  }
  const indiceAttivo = elenco.indexOf(attivo);
  const candidati = [attivo];
  for (let i = indiceAttivo - 1; i >= 0 && candidati.length < quanti; i -= 1) candidati.unshift(elenco[i]);

  let colonne = 0;
  const tenuti = [];
  /* Dal più recente al più vecchio si tiene finché le colonne stanno nel tetto;
   * il blocco attivo resta sempre, anche se da solo sfonda il tetto. */
  for (let i = candidati.length - 1; i >= 0; i -= 1) {
    const g = candidati[i];
    const schede = Array.isArray(g.schede) ? g.schede : [];
    if (!schede.length) { fuori.push({ nome: nome(g), motivo: "nessuna scheda letta" }); continue; }
    const conta = settimaneDelBlocco(schede, { quante: g.durata, esercizi: g.esercizi });
    if (!conta.settimaneConSerie) { fuori.push({ nome: nome(g), motivo: "nessuna serie scritta nelle schede" }); continue; }
    /* L'intensità sono i CHILI delle sedute di quella settimana, non le
     * ripetizioni: le sedute sono quelle del Logbook, già lette dalla pagina. */
    const carichi = carichiDelBlocco(o.sedute, { inizio: g.inizio, settimane: conta.settimane });
    if (tenuti.length && colonne + conta.quante > limiti) { fuori.push({ nome: nome(g), motivo: "fuori dalle " + limiti + " settimane della linea" }); continue; }
    colonne += conta.quante;
    tenuti.unshift({
      id: String(g.id == null ? "" : g.id),
      nome: nome(g),
      inizio: g.inizio == null ? null : String(g.inizio),
      attivo: g.attivo === true,
      durata: conta.quante,
      settimane: conta.settimane,
      righeUtili: conta.righeUtili,
      settimaneConRm: conta.settimaneConRm,
      carichi: carichi,
      nonRiconosciuto: conta.nonRiconosciuto || { serie: 0, esercizi: [], settimane: [] },
      settimaneConCarico: carichi.settimane.filter((s) => s.kg != null).length,
      mesi: []
    });
  }

  /* Le colonne della linea: la numerazione è continua, come nella foto
   * (01…29). Ogni blocco sa da quale colonna a quale sta. */
  const settimane = [];
  tenuti.forEach((b, ib) => {
    b.mesi = mesiDelBlocco(b);
    b.da = settimane.length + 1;
    b.a = settimane.length + b.settimane.length;
    b.settimane.forEach((s) => {
      const carico = (b.carichi && b.carichi.settimane || []).find((c) => c.numero === s.numero) || null;
      settimane.push({
        numero: settimane.length + 1,
        blocco: ib,
        settimanaDelBlocco: s.numero,
        serie: s.serie,
        rm: s.rm,
        kg: carico ? carico.kg : null,
        serieConCarico: carico ? carico.serie : 0,
        esercizi: s.esercizi
      });
    });
  });

  /* Il secchio «gruppo non riconosciuto», sommato su tutti i blocchi della
   * linea: la pagina lo dichiara con quante serie sono e di quali esercizi. */
  const ignoto = { serie: 0, esercizi: [] };
  tenuti.forEach((b) => {
    const suo = b.nonRiconosciuto;
    if (!suo || !(suo.serie > 0)) return;
    ignoto.serie += suo.serie;
    (suo.esercizi || []).forEach((n2) => { if (ignoto.esercizi.indexOf(n2) === -1) ignoto.esercizi.push(n2); });
  });

  return {
    blocchi: tenuti,
    fuori: fuori,
    quanteSettimane: settimane.length,
    settimane: settimane,
    totaleSerie: settimane.reduce((a, s) => a + s.serie, 0),
    nonRiconosciuto: ignoto,
    settimaneConCarico: settimane.filter((s) => s.kg != null).length,
    attivo: tenuti.filter((b) => b.attivo)[0] || null
  };
}

function nome(gruppo) {
  const t = String((gruppo && gruppo.nome) == null ? "" : gruppo.nome).trim();
  return t || "programma senza nome";
}

/* ---------- l'intensità: il carico delle sedute ---------------------------- */

/* La data di una seduta del Logbook: «gg/mm/aaaa» (come la scrive l'app) o
 * «aaaa-mm-gg». Qualunque altra cosa → null: una seduta senza data non si
 * colloca in una settimana. */
export function dataSeduta(valore) {
  const testo = String(valore == null ? "" : valore).trim();
  if (!testo) return null;
  const ita = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(testo);
  if (ita) {
    const d = new Date(Date.UTC(Number(ita[3]), Number(ita[2]) - 1, Number(ita[1])));
    return d.getUTCDate() === Number(ita[1]) && d.getUTCMonth() === Number(ita[2]) - 1 ? d : null;
  }
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(testo);
  if (iso) {
    const d = new Date(Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])));
    return d.getUTCDate() === Number(iso[3]) && d.getUTCMonth() === Number(iso[2]) - 1 ? d : null;
  }
  return null;
}

/* Il carico di una settimana: la media dei kg per SERIE delle sedute che
 * cadono in quella settimana del blocco (la settimana uno comincia alla data
 * d'inizio). Le serie senza un carico scritto e quelle a corpo libero (0 kg)
 * non entrano nella media e si dichiarano: uno zero tirerebbe giù la linea
 * come se fosse un carico leggero.
 *
 * Senza la data d'inizio del blocco le sedute non si collocano: kg null per
 * tutte le settimane e il motivo scritto. Una settimana senza sedute con un
 * carico resta null: la linea si interrompe, non scende a zero. */
export function carichiDelBlocco(sedute, blocco) {
  const settimane = Array.isArray(blocco && blocco.settimane) ? blocco.settimane : [];
  const inizio = dataInizio(blocco && blocco.inizio);
  const esito = {
    settimane: settimane.map((s) => ({ numero: s.numero, kg: null, serie: 0, sedute: 0 })),
    motivo: null,
    seduteSenzaData: 0,
    serieSenzaCarico: 0
  };
  if (!inizio) {
    esito.motivo = "il blocco non dichiara la data d'inizio: i carichi delle sedute non si collocano in una settimana";
    return esito;
  }
  const elenco = Array.isArray(sedute) ? sedute : [];
  const somme = settimane.map(() => ({ kg: 0, serie: 0, sedute: 0 }));
  elenco.forEach((seduta) => {
    if (!seduta || typeof seduta !== "object") return;
    const data = dataSeduta(seduta.d != null ? seduta.d : seduta.dateInput);
    if (!data) { esito.seduteSenzaData += 1; return; }
    const giorni = Math.floor((data.getTime() - inizio.getTime()) / (7 * GIORNO));
    if (giorni < 0 || giorni >= settimane.length) return;
    const esercizi = Array.isArray(seduta.ex) ? seduta.ex : [];
    let serieConCarico = 0;
    esercizi.forEach((e) => {
      const serie = Array.isArray(e && e.cs) ? e.cs : [];
      serie.forEach((c) => {
        if (!c) return;
        const kg = numero(c[0]);
        const rip = numero(c[1]);
        if (rip == null || rip <= 0) return;
        if (kg == null) { esito.serieSenzaCarico += 1; return; }
        if (kg <= 0) { esito.serieSenzaCarico += 1; return; }
        somme[giorni].kg += kg;
        somme[giorni].serie += 1;
        serieConCarico += 1;
      });
    });
    if (serieConCarico) somme[giorni].sedute += 1;
  });
  esito.settimane = settimane.map((s, i) => ({
    numero: s.numero,
    /* la media dei kg per serie: un decimale */
    kg: somme[i].serie ? Math.round((somme[i].kg / somme[i].serie) * 10) / 10 : null,
    serie: somme[i].serie,
    sedute: somme[i].sedute
  }));
  return esito;
}

/* ---------- la linea dell'intensità --------------------------------------- */

/* La linea in punti, spezzata dove manca la ripetizione: ogni segmento è un
 * tratto continuo. Una settimana senza ripetizioni non è uno zero, è un buco:
 * due segmenti invece di uno che scende al fondo del grafico. */
export function segmentiIntensita(settimane) {
  const segmenti = [];
  let corrente = [];
  (Array.isArray(settimane) ? settimane : []).forEach((s) => {
    if (!s || s.kg == null) {
      if (corrente.length) segmenti.push(corrente);
      corrente = [];
      return;
    }
    corrente.push({ numero: s.numero, kg: Number(s.kg) });
  });
  if (corrente.length) segmenti.push(corrente);
  return segmenti;
}

/* Le tacche dell'asse del carico: chili tondi intorno a quelli veri, con lo
 * zero solo se serve (una scala che parte da zero appiattisce la linea).
 * L'asse è normale: più chili, più in alto. */
export function scalaCarico(valori) {
  const numeri = (Array.isArray(valori) ? valori : [])
    .map((v) => Number(v))
    .filter((v) => Number.isFinite(v) && v > 0);
  if (!numeri.length) return { min: null, max: null, tacche: [] };
  const massimo = Math.max.apply(null, numeri);
  const minimo = Math.min.apply(null, numeri);
  const passi = [2, 5, 10, 20, 25, 50, 100, 200];
  let passo = passi[passi.length - 1];
  for (let i = 0; i < passi.length; i += 1) {
    if ((massimo - minimo) / passi[i] <= 3) { passo = passi[i]; break; }
  }
  let min = Math.floor(minimo / passo) * passo;
  let max = Math.ceil(massimo / passo) * passo;
  if (min === max) { max = min + passo; }
  const tacche = [];
  for (let v = min; v <= max + 0.001; v += passo) tacche.push(v);
  return { min: min, max: max, tacche: tacche };
}

/* Le ripetizioni prescritte restano un contesto, non una linea: qui si
 * leggono come numeri tondi per la riga di testo sotto il grafico. */
export function scalaRM(valori) {
  const numeri = (Array.isArray(valori) ? valori : [])
    .map((v) => Number(v))
    .filter((v) => Number.isFinite(v) && v > 0);
  if (!numeri.length) return { min: null, max: null, tacche: [] };
  const passi = [1, 2, 4, 5, 10];
  let passo = passi[0];
  for (let i = 0; i < passi.length; i += 1) {
    passo = passi[i];
    if (Math.ceil((Math.max.apply(null, numeri) - Math.min.apply(null, numeri)) / passo) <= 3) break;
  }
  let min = Math.floor(Math.min.apply(null, numeri) / passo) * passo;
  let max = Math.ceil(Math.max.apply(null, numeri) / passo) * passo;
  if (min === max) { min = Math.max(1, min - passo); max = max + passo; }
  const tacche = [];
  for (let v = min; v <= max; v += passo) tacche.push(v);
  return { min: min, max: max, tacche: tacche };
}

/* Le tacche del volume (serie): da zero al massimo arrotondato in su, con un
 * passo leggibile. Lo zero resta, perché zero serie in una settimana può
 * succedere e la barra deve poter essere muta. */
export function scalaSerie(valori) {
  const numeri = (Array.isArray(valori) ? valori : [])
    .map((v) => Number(v))
    .filter((v) => Number.isFinite(v) && v > 0);
  const massimo = numeri.length ? Math.max.apply(null, numeri) : 0;
  if (!massimo) return { massimo: 0, tacche: [0] };
  const passi = [10, 20, 25, 40, 50, 100, 200, 250, 500];
  let passo = passi[passi.length - 1];
  for (let i = 0; i < passi.length; i += 1) {
    if (massimo / passi[i] <= 5) { passo = passi[i]; break; }
  }
  const tetto = Math.ceil(massimo / passo) * passo;
  const tacche = [];
  for (let v = 0; v <= tetto + 0.001; v += passo) tacche.push(v);
  return { massimo: tetto, tacche: tacche };
}

/* Il periodo scritto sotto la testata: dalla data del primo blocco con una data
 * all'ultima settimana dell'ultimo. Senza date: null (e la pagina lo dice). */
export function periodoDellaLinea(blocchi) {
  const conData = (Array.isArray(blocchi) ? blocchi : []).filter((b) => dataInizio(b && b.inizio));
  if (!conData.length) return null;
  const primo = dataInizio(conData[0].inizio);
  const ultimo = conData[conData.length - 1];
  const fine = new Date(dataInizio(ultimo.inizio).getTime() + (ultimo.settimane.length - 1) * 7 * GIORNO);
  const scrivi = (d) => {
    const g = String(d.getUTCDate()).padStart(2, "0");
    const m = String(d.getUTCMonth() + 1).padStart(2, "0");
    return g + "/" + m + "/" + d.getUTCFullYear();
  };
  return { da: scrivi(primo), a: scrivi(fine), blocchiConData: conData.length };
}

/* La riga che dice, in chiaro, dove finisce il dato: la usa la pagina sotto la
 * linea dei blocchi e la usano le prove. Nomi dei mesocicli, zero inventati. */
export const FRASE_MESOCICLI =
  "I nomi dei mesocicli (Ipertrofia 1, Peak) non sono nel dato: qui i blocchi sono i programmi letti, con il loro nome e le loro settimane.";

export const FRASE_CARICO =
  "L'intensità è il carico: la media dei chili per serie delle sedute di quella settimana. Le serie senza un carico scritto e quelle a corpo libero (0 kg) restano fuori dalla media.";

export const FRASE_RM =
  "Le ripetizioni prescritte (6, 8, 10, 12 RM) sono la prescrizione della scheda, non l'intensità: stanno qui come contesto, e quando la scheda scrive un intervallo vale il numero più basso.";

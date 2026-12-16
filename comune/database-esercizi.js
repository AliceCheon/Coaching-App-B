/* Barbell Diva B — le quattro colonne che la foto 11 chiede e il catalogo non ha.
 *
 * PASSO 106 (15/12/2026). La foto (mockup-16/11-database-esercizi.png) mostra sei
 * colonne: CODICE, NOME ESERCIZIO, GRUPPO MUSCOLARE, ATTREZZO, SERIE, ULTIMO
 * CARICO. Le prime tre hanno già una sorgente (il catalogo condiviso col
 * selettore, `comune/catalogo-esercizi-b.js`, e i distretti di
 * `comune/distretti-b.js`); le altre tre no, e questo modulo è il posto dove si
 * decide una volta per tutte come si ricavano. Le regole stanno scritte nella
 * pagina, sotto la tabella: qui ci sono i conti, e nient'altro.
 *
 * CODICE — è un codice NOSTRO, non un identificativo del gestionale. Si
 *   compone dal gruppo più un numero progressivo: BB-<gruppo>-<due cifre>, per
 *   esempio BB-PET-07. Il progressivo è la posizione dell'esercizio
 *   nell'ordine alfabetico DENTRO il suo gruppo (`normalizzaNome`, la stessa
 *   normalizzazione di tutto il progetto): così lo stesso esercizio ha sempre
 *   lo stesso codice, qualunque sia l'ordine in cui la tabella lo mostra, e un
 *   riordino della tabella non cambia un codice. Se un esercizio cambia gruppo
 *   cambia anche il codice — è il prezzo di un codice leggibile, ed è
 *   dichiarato in pagina.
 *
 * ATTREZZO — non è nel catalogo. Si ricava dal nome con una regola sola, che
 *   sta in `REGOLE_ATTREZZO` e si legge in pagina. L'ordine non è alfabetico,
 *   è di precedenza:
 *     1. prima gli attrezzi che si IMPUGNANO (bilanciere, manubri, cavi,
 *        elastico, kettlebell): vince quello che compare per primo nel nome,
 *        da sinistra. Così «Curl cavo basso con bilancere piccolo» è Cavi (il
 *        cavo è la macchina, il bilancere è il piccolo manubrio attaccato) e
 *        «Shoulder press manubri» è Manubri anche se «press» è una macchina;
 *     2. poi le macchine (machine, pressa, press, multipower, panatta,
 *        pendulum…);
 *     3. poi il corpo libero (trazioni, sbarra, push up, plank, «corpo
 *        libero»…).
 *   Se il nome non dice niente, l'attrezzo è «Non indicato»: non si indovina.
 *
 * SERIE — le serie PRESCRITTE nella scheda del programma attivo dove
 *   l'esercizio compare, e si mostra quella più frequente fra le settimane
 *   scritte; a pari frequenza vince quella della settimana più recente. Se
 *   l'esercizio non compare in nessuna scheda attiva, resta il trattino: una
 *   serie non prescritta non si inventa. Il numero che si vede è quello della
 *   scheda, non un consiglio.
 *
 * ULTIMO CARICO — dal Logbook: l'ultima seduta (per data) in cui l'esercizio
 *   compare con almeno un carico scritto, e si mostra il carico più alto di
 *   quella seduta (la serie più pesante) con la data accanto, così si sa
 *   quanto è vecchio. Uno zero scritto è un carico vero (corpo libero
 *   registrato a 0): non diventa un trattino. Se non c'è nessuna seduta con un
 *   carico, trattino e non zero.
 *
 * Nessun DOM, nessuna lettura: entra il catalogo (o le righe della tabella),
 * entrano le schede del programma attivo e le sedute del Logbook, escono i
 * valori da scrivere nelle celle.
 */

import { normalizzaNome } from "./riconoscimento-esercizio.js";

export const TRATTINO = "\u2014";
export const SENZA_ATTREZZO = "Non indicato";
export const PREFISSO_CODICE = "BB";

/* Il codice breve di ogni gruppo del catalogo. Sono tre lettere, uniche, e
 * scritte una volta sola: se un giorno il catalogo prende un gruppo nuovo, il
 * ripiego qui sotto gli dà tre lettere dal nome, così la colonna non resta
 * vuota e non si inventa un codice a mano. */
export const CODICI_GRUPPO = Object.freeze({
  petto: "PET",
  pettorali: "PET",
  dorsali: "DOR",
  dorso: "DOR",
  "centro schiena": "CEN",
  schiena: "CEN",
  quadricipiti: "QUA",
  gambe: "QUA",
  femorali: "FEM",
  glutei: "GLU",
  polpacci: "POL",
  spalle: "SPA",
  bicipiti: "BIC",
  tricipiti: "TRI",
  addominali: "ADD",
  addome: "ADD",
  core: "ADD",
  adduttori: "ADU",
  cardio: "CAR",
  attivazione: "ATT"
});

function testo(valore) {
  return valore == null ? "" : String(valore).trim();
}

/* Il gruppo come chiave: minuscole, spazi compattati. Non passa da
 * `normalizzaNome` perché quella toglie anche le cifre e la punteggiatura, e
 * un gruppo con un numero dentro («gruppo 2») diventerebbe un'altra cosa. */
function chiaveGruppo(gruppo) {
  return testo(gruppo).toLowerCase().replace(/\s+/g, " ");
}

/* Il codice di tre lettere di un gruppo. Il ripiego prende le prime tre
 * lettere del nome; se il nome è più corto si completa con «X», così la forma
 * del codice resta sempre la stessa. */
export function codiceGruppo(gruppo) {
  const k = chiaveGruppo(gruppo);
  if (!k) return "XXX";
  if (Object.prototype.hasOwnProperty.call(CODICI_GRUPPO, k)) return CODICI_GRUPPO[k];
  const lettere = k.replace(/[^a-z]/g, "");
  return (lettere.slice(0, 3) || "xxx").toUpperCase().padEnd(3, "X");
}

/* La chiave di una voce del catalogo: nome normalizzato + gruppo. Il gruppo
 * entra nella chiave perché due gruppi diversi possono avere lo stesso nome
 * (oggi non succede, domani può succedere con gli esercizi custom). */
export function chiaveVoce(nome, gruppo) {
  return normalizzaNome(nome) + "|" + chiaveGruppo(gruppo);
}

/* I codici di tutto il catalogo, in un colpo solo: è l'unico modo di avere un
 * progressivo che non dipenda dall'ordine di arrivo delle righe. `voci` è
 * [{ n | nome, g | gruppo }]. Torna { chiave: { codice, gruppo, progressivo,
 * totale } }, dove chiave è quella di `chiaveVoce`. */
export function mappaCodici(voci) {
  const elenco = Array.isArray(voci) ? voci.filter((v) => v && typeof v === "object") : [];
  const perGruppo = Object.create(null);
  elenco.forEach((v) => {
    const nome = testo(v.n != null ? v.n : (v.nome != null ? v.nome : v.name));
    const gruppo = testo(v.g != null ? v.g : (v.gruppo != null ? v.gruppo : v.distretto));
    if (!nome || !gruppo) return;
    const k = chiaveGruppo(gruppo);
    if (!perGruppo[k]) perGruppo[k] = [];
    perGruppo[k].push({ nome, gruppo, chiave: chiaveVoce(nome, gruppo) });
  });
  const mappa = Object.create(null);
  Object.keys(perGruppo).forEach((k) => {
    /* L'ordine è quello del nome normalizzato, confrontato carattere per
     * carattere (nessuna locale: due macchine diverse devono dare lo stesso
     * numero). A parità di nome normalizzato vince il nome scritto, così
     * l'ordine è comunque totale. */
    const gruppo = perGruppo[k].slice().sort((a, b) => {
      const na = normalizzaNome(a.nome);
      const nb = normalizzaNome(b.nome);
      if (na !== nb) return na < nb ? -1 : 1;
      return a.nome < b.nome ? -1 : a.nome > b.nome ? 1 : 0;
    });
    const codice = codiceGruppo(gruppo[0].gruppo);
    gruppo.forEach((voce, i) => {
      mappa[voce.chiave] = {
        codice: PREFISSO_CODICE + "-" + codice + "-" + String(i + 1).padStart(2, "0"),
        gruppo: gruppo[0].gruppo,
        progressivo: i + 1,
        totale: gruppo.length
      };
    });
  });
  return mappa;
}

/* Il codice di un esercizio solo, dentro una mappa già fatta. Fuori catalogo
 * (un nome che la mappa non ha) torna il trattino. */
export function codiceDi(mappa, nome, gruppo) {
  if (!mappa) return TRATTINO;
  const voce = mappa[chiaveVoce(nome, gruppo)];
  return voce ? voce.codice : TRATTINO;
}

/* ---------- l'attrezzo dedotto dal nome ---------------------------------- */

/* Le parole che nominano un attrezzo, in ordine di precedenza. Un attrezzo per
 * riga: le parole si cercano come parole intere nel nome normalizzato, mai
 * dentro un'altra parola («lat» non è «laterali»). */
export const REGOLE_ATTREZZO = Object.freeze([
  Object.freeze({
    attrezzo: "Bilanciere",
    parole: Object.freeze(["bilanciere", "bilancere", "barbell", "bilancieri", "trap bar", "zercher"])
  }),
  Object.freeze({
    attrezzo: "Manubri",
    parole: Object.freeze(["manubri", "manubrio", "manubrio singolo", "dumbbell", "dumbbells"])
  }),
  Object.freeze({
    attrezzo: "Cavi",
    parole: Object.freeze(["cavo", "cavi", "corda", "pulley", "puleggia", "crossover", "cross over",
      "cable", "pulldown", "pull down", "push down", "pushdown"])
  }),
  Object.freeze({
    attrezzo: "Elastico",
    parole: Object.freeze(["elastico", "elastica", "banda", "bande", "band", "mini band"])
  }),
  Object.freeze({
    attrezzo: "Kettlebell",
    parole: Object.freeze(["kettlebell", "kettle bell", "ghiria"])
  }),
  Object.freeze({
    attrezzo: "Disco",
    parole: Object.freeze(["disco", "dischi"])
  }),
  Object.freeze({
    attrezzo: "TRX",
    parole: Object.freeze(["trx"])
  }),
  Object.freeze({
    attrezzo: "Fitball",
    parole: Object.freeze(["fitball"])
  }),
  Object.freeze({
    attrezzo: "Macchina",
    parole: Object.freeze(["macchina", "macchinario", "machine", "pressa", "press", "multipower",
      "multypower", "multi power", "panatta", "pendulum", "smith", "hammer strength", "leg press",
      "pec deck", "chest press", "hack squat", "glute machine",
      /* CATALOGO PULITO (16/12/2026): nomi che dichiarano la macchina. */
      "abductor", "adductor", "leg extension", "leg curl", "leg curls", "low row",
      "vertical traction", "tapis roulant", "cyclette", "ellittica", "vogatore", "ghd",
      "back extension", "hyperextension", "t bar"])
  }),
  Object.freeze({
    attrezzo: "Peso corporeo",
    parole: Object.freeze(["corpo libero", "sbarra", "trazioni", "trazione", "push up", "pushup",
      "push-up", "piegamenti", "dip", "plank", "wall sit", "hollow", "leg raise", "toes to bar",
      "dragon flag", "muscle up", "handstand", "pike", "burpee", "burpees",
      /* CATALOGO PULITO (16/12/2026): corpo libero dichiarato dal nome. */
      "crunch", "chin up", "pull up", "dips", "push ups", "mountain climber", "bird dog",
      "dead bug", "fire hydrant", "nordic curl", "sissy squat", "jump squat", "squat jump",
      "v up", "l sit", "stretch", "stretching", "glute bridge", "clam shell", "donkey calf",
      "sprawl", "foam rolling", "foam roller"])
  })
]);

/* Il primo attrezzo che si IMPUGNA (le prime otto regole) e, se non c'è,
 * le macchine e poi il corpo libero. Dentro un giro vince la parola che
 * compare più a sinistra nel nome; a parità di posizione vince la regola che
 * sta prima nell'elenco. */
const ATTREZZI_IMPUGNATI = 8;

function posizioneParola(nomeNormalizzato, parola) {
  const p = testo(parola).toLowerCase();
  if (!p) return -1;
  const espressione = new RegExp("(^|[^a-z0-9])" + p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "($|[^a-z0-9])");
  const trovato = espressione.exec(nomeNormalizzato);
  if (!trovato) return -1;
  /* La posizione vera della parola, non quella del carattere prima. */
  return trovato.index + trovato[1].length;
}

function primoAttrezzo(nomeNormalizzato, da, a) {
  let migliore = null;
  for (let i = da; i < a; i += 1) {
    const regola = REGOLE_ATTREZZO[i];
    for (let k = 0; k < regola.parole.length; k += 1) {
      const dove = posizioneParola(nomeNormalizzato, regola.parole[k]);
      if (dove < 0) continue;
      if (!migliore || dove < migliore.dove) migliore = { attrezzo: regola.attrezzo, dove };
    }
  }
  return migliore ? migliore.attrezzo : "";
}

/* L'attrezzo di un esercizio, dedotto dal nome. */
export function attrezzoDaNome(nome) {
  const n = normalizzaNome(nome);
  if (!n) return SENZA_ATTREZZO;
  const impugnato = primoAttrezzo(n, 0, ATTREZZI_IMPUGNATI);
  if (impugnato) return impugnato;
  const macchina = primoAttrezzo(n, ATTREZZI_IMPUGNATI, REGOLE_ATTREZZO.length);
  if (macchina) return macchina;
  return SENZA_ATTREZZO;
}

/* L'elenco degli attrezzi come valori distinti, nell'ordine dichiarato, per il
 * filtro avanzato. Non è una costante a mano: esce dalle regole. */
export function elencoAttrezzi() {
  const fuori = REGOLE_ATTREZZO.map((r) => r.attrezzo);
  fuori.push(SENZA_ATTREZZO);
  return fuori;
}

/* ---------- le serie prescritte nella scheda ---------------------------- */

function numeroScritto(valore) {
  if (typeof valore === "number") return Number.isFinite(valore) ? valore : null;
  const t = testo(valore).replace(",", ".");
  if (!t || !/^[+-]?\d+(\.\d+)?$/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/* I campi che possono portare il nome di un esercizio in una scheda, nelle
 * forme che l'app legge già (schede v2 e documento v1). */
function nomeDellaRiga(esercizio) {
  if (!esercizio || typeof esercizio !== "object") return "";
  return testo(esercizio.nome != null ? esercizio.nome
    : (esercizio.n != null ? esercizio.n : (esercizio.name != null ? esercizio.name : esercizio.esercizio)));
}

function settimaneDellEsercizio(esercizio) {
  const p = esercizio && esercizio.prescrizione && typeof esercizio.prescrizione === "object" ? esercizio.prescrizione : null;
  if (p && Array.isArray(p.elencoSettimane)) return p.elencoSettimane;
  const prog = esercizio && esercizio.progression && typeof esercizio.progression === "object" ? esercizio.progression : null;
  if (prog && Array.isArray(prog.weeks)) return prog.weeks;
  if (esercizio && Array.isArray(esercizio.settimane)) return esercizio.settimane;
  return [];
}

function numeroSettimana(settimana, indice) {
  if (!settimana || typeof settimana !== "object") return indice + 1;
  const n = numeroScritto(settimana.numero != null ? settimana.numero
    : (settimana.settimana != null ? settimana.settimana
      : (settimana.week != null ? settimana.week : settimana.weekNumber)));
  return n == null || n <= 0 ? indice + 1 : n;
}

function serieDellaSettimana(settimana) {
  if (!settimana || typeof settimana !== "object") {
    const diritte = numeroScritto(settimana);
    return diritte != null && diritte > 0 ? diritte : null;
  }
  if (settimana.registrata === false) return null;
  const n = numeroScritto(settimana.serie != null ? settimana.serie : settimana.sets);
  return n != null && n > 0 ? n : null;
}

function codiceScheda(scheda) {
  const s = scheda && typeof scheda === "object" ? scheda : {};
  return testo(s.codice != null ? s.codice : (s.code != null ? s.code : s.letter));
}

/* L'INDICE delle serie: una passata sola sulle schede, una voce per nome
 * normalizzato. 551 esercizi per 8 schede sono troppi per rifare il giro a
 * ogni riga; l'indice si costruisce quando arrivano le schede e poi si legge.
 * Ogni voce è { serie, settimana, scheda, volte, totale, schede }. */
export function indiceSerie(schede) {
  const elenco = Array.isArray(schede) ? schede.filter((s) => s && typeof s === "object") : [];
  const perNome = Object.create(null);
  elenco.forEach((scheda) => {
    const esercizi = Array.isArray(scheda.esercizi) ? scheda.esercizi : [];
    const codice = codiceScheda(scheda);
    esercizi.forEach((esercizio) => {
      if (!esercizio || typeof esercizio !== "object" || esercizio.deletedAt) return;
      const chiave = normalizzaNome(nomeDellaRiga(esercizio));
      if (!chiave) return;
      if (!perNome[chiave]) perNome[chiave] = { conteggi: Object.create(null), totale: 0, schede: [] };
      const voce = perNome[chiave];
      if (codice && voce.schede.indexOf(codice) === -1) voce.schede.push(codice);
      settimaneDellEsercizio(esercizio).forEach((settimana, i) => {
        const serie = serieDellaSettimana(settimana);
        if (serie == null) return;
        voce.totale += 1;
        const k = String(serie);
        if (!voce.conteggi[k]) voce.conteggi[k] = { serie, volte: 0, settimana: 0, scheda: codice };
        voce.conteggi[k].volte += 1;
        const numero = numeroSettimana(settimana, i);
        if (numero >= voce.conteggi[k].settimana) {
          voce.conteggi[k].settimana = numero;
          voce.conteggi[k].scheda = codice;
        }
      });
    });
  });
  const indice = Object.create(null);
  Object.keys(perNome).forEach((chiave) => {
    const voce = perNome[chiave];
    const chiavi = Object.keys(voce.conteggi);
    if (!chiavi.length) return;
    /* Più frequente; a pari frequenza la settimana più recente; a parità
     * anche di quella, il numero di serie più basso. */
    chiavi.sort((a, b) => (voce.conteggi[b].volte - voce.conteggi[a].volte)
      || (voce.conteggi[b].settimana - voce.conteggi[a].settimana)
      || (voce.conteggi[a].serie - voce.conteggi[b].serie));
    const vince = voce.conteggi[chiavi[0]];
    indice[chiave] = {
      serie: vince.serie,
      settimana: vince.settimana,
      scheda: vince.scheda,
      volte: vince.volte,
      totale: voce.totale,
      schede: voce.schede
    };
  });
  return indice;
}

/* Le serie prescritte per un esercizio (una voce dell'indice, o null se
 * l'esercizio non compare in nessuna scheda attiva). */
export function seriePrescritta(schede, nome) {
  const chiave = normalizzaNome(nome);
  if (!chiave) return null;
  return indiceSerie(schede)[chiave] || null;
}

/* ---------- l'ultimo carico dal Logbook --------------------------------- */

/* 'gg/mm/aaaa' → 'aaaammgg' per confrontare le date come stringhe. Una data
 * che non si legge vale "": resta in fondo e non vince mai. */
export function chiaveData(data) {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(testo(data));
  if (!m) return "";
  return m[3] + m[2].padStart(2, "0") + m[1].padStart(2, "0");
}

function carichiDellaRiga(esercizio) {
  const serie = Array.isArray(esercizio && esercizio.cs) ? esercizio.cs : [];
  const kg = serie.map((s) => {
    if (Array.isArray(s)) return numeroScritto(s[0]);
    if (s && typeof s === "object") return numeroScritto(s.kg != null ? s.kg : s.peso);
    return numeroScritto(s);
  }).filter((v) => v != null);
  return kg;
}

/* L'INDICE dei carichi: l'ultima seduta con un carico, per nome normalizzato,
 * in una passata sola sul Logbook. Anche qui: 551 esercizi per 124 sedute non
 * si ricalcolano a ogni riga. */
export function indiceCarichi(sedute) {
  const elenco = Array.isArray(sedute) ? sedute : [];
  const indice = Object.create(null);
  elenco.forEach((seduta) => {
    if (!seduta || typeof seduta !== "object") return;
    const data = testo(seduta.d);
    const quando = chiaveData(data);
    if (!quando) return;
    const esercizi = Array.isArray(seduta.ex) ? seduta.ex : [];
    esercizi.forEach((esercizio) => {
      if (!esercizio || typeof esercizio !== "object") return;
      const nomeSeduta = esercizio.n != null ? esercizio.n : (esercizio.np != null ? esercizio.np : "");
      const chiave = normalizzaNome(nomeSeduta);
      if (!chiave) return;
      const kg = carichiDellaRiga(esercizio);
      if (!kg.length) return;
      const alto = Math.max.apply(null, kg);
      const prima = indice[chiave];
      if (prima && prima.quando && prima.quando > quando) return;
      /* Due sedute nello stesso giorno: vince la prima incontrata, e la seduta
       * non si somma all'altra — un carico per giorno è già una risposta. */
      indice[chiave] = { kg: alto, data: data, serie: kg.length, quando: quando };
    });
  });
  return indice;
}

/* L'ultima seduta con un carico per quell'esercizio (una voce dell'indice, o
 * null: la cella resta un trattino, mai uno zero). */
export function ultimoCarico(sedute, nome) {
  const chiave = normalizzaNome(nome);
  if (!chiave) return null;
  return indiceCarichi(sedute)[chiave] || null;
}

/* Il carico come si scrive: «80,0 kg». Un decimale, la virgola, il kg attaccato
 * (la foto li scrive così). Senza carico non si scrive «0». */
export function testoCarico(carico) {
  if (carico == null) return TRATTINO;
  const n = Number(carico.kg != null ? carico.kg : carico);
  if (!Number.isFinite(n)) return TRATTINO;
  const arrotondato = Math.round(n * 10) / 10;
  const testo2 = Math.abs(arrotondato).toFixed(1).replace(".", ",");
  return (arrotondato < 0 ? "-" : "") + testo2 + " kg";
}

/* La data della seduta, come si legge in tabella: «13/12/2026». Vuota se la
 * seduta non ha una data leggibile. */
export function testoData(data) {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(testo(data));
  if (!m) return "";
  return m[1].padStart(2, "0") + "/" + m[2].padStart(2, "0") + "/" + m[3];
}

/* Quanto è vecchio quel carico, in giorni, rispetto a `oggi` (una data vera,
 * 'gg/mm/aaaa' oppure la chiave 'aaaammgg'). Accetta la voce dell'indice
 * (`{ data, quando }`) o una data scritta. null quando una delle due date non
 * si legge: «non so da quando» è meglio di un numero inventato. */
export function giorniDa(quando, oggi) {
  const chiaveGrezza = (t) => {
    const t2 = testo(t);
    if (/^\d{8}$/.test(t2)) return t2;
    return chiaveData(testoData(t2));
  };
  let a = "";
  if (quando && typeof quando === "object") {
    a = chiaveGrezza(quando.data != null ? quando.data : quando);
    if (!a && quando.quando != null) a = chiaveGrezza(quando.quando);
  } else {
    a = chiaveGrezza(quando);
  }
  const b = oggi instanceof Date
    ? String(oggi.getFullYear()) + String(oggi.getMonth() + 1).padStart(2, "0") + String(oggi.getDate()).padStart(2, "0")
    : chiaveGrezza(oggi);
  if (!a || !b) return null;
  const data = (s) => new Date(Number(s.slice(0, 4)), Number(s.slice(4, 6)) - 1, Number(s.slice(6, 8)));
  const giorni = Math.round((data(b) - data(a)) / 86400000);
  return Number.isFinite(giorni) ? giorni : null;
}

/* ---------- le righe della tabella, una per una ------------------------ */

/* Il giro completo: entra l'elenco delle righe della tabella ([{ n, g }]),
 * entrano le schede del programma attivo e le sedute del Logbook; escono le
 * stesse righe con codice, attrezzo, serie e ultimo carico già pronti.
 *
 * Se chi chiama ha già gli indici (è il caso della pagina, che li costruisce
 * una volta sola) li passa in `opzioni.indiceSerie` / `opzioni.indiceCarichi`
 * e non si rifà il giro. `opzioni.oggi` serve solo a dire quanto è vecchio un
 * carico: senza, la data resta quella e basta.
 */
export function righeDatabase(righe, opzioni) {
  const o = opzioni && typeof opzioni === 'object' ? opzioni : {};
  const elenco = Array.isArray(righe) ? righe.filter((r) => r && typeof r === 'object') : [];
  const serie = o.indiceSerie && typeof o.indiceSerie === 'object' ? o.indiceSerie : indiceSerie(o.schede);
  const carichi = o.indiceCarichi && typeof o.indiceCarichi === 'object' ? o.indiceCarichi : indiceCarichi(o.sedute);
  const mappa = o.mappaCodici && typeof o.mappaCodici === 'object' ? o.mappaCodici : mappaCodici(elenco);
  return elenco.map((riga) => {
    const nome = testo(riga.n != null ? riga.n : riga.nome);
    const gruppo = testo(riga.g != null ? riga.g : riga.gruppo);
    const codice = mappa[chiaveVoce(nome, gruppo)];
    const chiave = normalizzaNome(nome);
    return {
      nome,
      gruppo,
      codice: codice ? codice.codice : TRATTINO,
      progressivo: codice ? codice.progressivo : null,
      nelGruppo: codice ? codice.totale : null,
      attrezzo: attrezzoDaNome(nome),
      serie: (chiave && serie[chiave]) || null,
      carico: (chiave && carichi[chiave]) || null
    };
  });
}

/* I gruppi presenti, in fila, con quante voci ha ciascuno. L'ordine è quello
 * del catalogo (per numero di voci, dal più grande): la pagina lo dichiara e
 * non tiene una seconda lista a mano. */
export function gruppiPresenti(righe) {
  const elenco = Array.isArray(righe) ? righe : [];
  const conta = Object.create(null);
  elenco.forEach((r) => {
    const g = testo(r && (r.g != null ? r.g : r.gruppo));
    if (!g) return;
    conta[g] = (conta[g] || 0) + 1;
  });
  return Object.keys(conta)
    .map((g) => ({ gruppo: g, voci: conta[g] }))
    .sort((a, b) => b.voci - a.voci || (a.gruppo < b.gruppo ? -1 : a.gruppo > b.gruppo ? 1 : 0));
}

/* Il confronto per l'ordinamento della tabella: numeri dove sono numeri (la
 * serie, il carico, il progressivo del codice) e testo altrove; i trattini
 * vanno sempre in fondo, che si ordini in su o in giù. Torna un numero come
 * `Array.prototype.sort` vuole. */
export function confrontaColonna(chiave, a, b, verso) {
  const vuoto = (v) => v == null || v === "" || v === TRATTINO;
  const va = a ? a[chiave] : null;
  const vb = b ? b[chiave] : null;
  const na = chiave === "serie" && va != null ? va.serie : (chiave === "carico" && va != null ? va.kg : va);
  const nb = chiave === "serie" && vb != null ? vb.serie : (chiave === "carico" && vb != null ? vb.kg : vb);
  if (vuoto(na) && vuoto(nb)) return 0;
  if (vuoto(na)) return 1;
  if (vuoto(nb)) return -1;
  const numeroA = typeof na === "number" ? na : null;
  const numeroB = typeof nb === "number" ? nb : null;
  let esito;
  if (numeroA != null && numeroB != null) esito = numeroA - numeroB;
  else {
    const sa = String(na);
    const sb = String(nb);
    esito = sa < sb ? -1 : sa > sb ? 1 : 0;
  }
  return verso === "giu" ? -esito : esito;
}

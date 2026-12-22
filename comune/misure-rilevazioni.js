/* Barbell Diva B — i conti della tab «Misure & plicometria» (passo 105).
 *
 * La foto 04 (mockup-16/04-misure-plicometria.png) ha due tabelle e due sagome:
 *   - MISURE CIRCONFERENZIALI: distretto | valore (cm) | delta | tendenza | data;
 *   - PLICOMETRIA: piega cutanea | valore (mm) | delta | data, e in fondo la
 *     riga evidenziata con la SOMMA delle pieghe;
 *   - a destra le due figure, fronte e dietro, con i distretti accesi.
 * Qui ci sono solo i conti: il disegno sta in `comune/vista-misure.js`.
 *
 * DA DOVE VENGONO I NUMERI (le stesse fonti di prima, nessuna lettura nuova):
 *   - il telefono, nei documenti `checkins/{AAAA-MM-GG}`: `dettagli.circonferenze`
 *     (le chiavi della schermata Corpo › Misure) e `dettagli.pliche` (le sette
 *     pieghe, in mm, con le tre prese per sito);
 *   - l'archivio che la pagina tiene in `localStorage` (`bd.misure.v1`), che il
 *     ponte del telefono riempie a ogni apertura (vedi lo script della tab).
 * Il PC non ha più il modulo «registra / importa / storico»: le misure si
 * scrivono solo dal telefono, e qui si legge quello che arriva.
 *
 * LE DUE DIFFERENZE DALLA FOTO, DICHIARATE E NON INVENTATE:
 *  1. LE PIEGHE SONO SETTE. La foto ne mostra quattro e somma quelle; le nostre
 *     sono sette (Jackson-Pollock a 7 siti) e la tabella mostra le quattro della
 *     foto, nominando le altre nel piede.
 *  2. LE RIGHE SONO QUELLE CHE SI MISURANO. La foto divide braccio,
 *     avambraccio, coscia e polpaccio in DX e SX; il telefono registra UNA
 *     misura per distretto. Non si scrive lo stesso numero sotto due lati
 *     diversi: la riga è una sola, col nome della misura (passo 127).
 *
 * REGOLE DI SEMPRE:
 *  - una misura che non c'è non diventa 0: resta `null`, e la pagina scrive «—»;
 *  - il delta è rispetto alla RILEVAZIONE PRECEDENTE (la data prima in elenco):
 *    se quella rilevazione non ha la misura, il delta è un trattino, non il
 *    salto su una data più vecchia;
 *  - la tendenza si disegna da due punti in su;
 *  - la somma delle pieghe si dichiara completa solo con tutti e sette i siti;
 *  - PASSO 127 — una riga che non ha NESSUN valore in tutto lo storico non sta
 *    in tabella (prima le tredici righe della foto c'erano sempre, mezze vuote:
 *    Alice, 22/12, «togli quelle in più che non hanno dati, quelle vuote, non
 *    servono»). Il filtro guarda lo storico intero, non la data scelta: una
 *    misura che c'è a marzo e manca oggi resta, col trattino di oggi.
 */

/* I distretti delle circonferenze, nell'ordine in cui si leggono nella foto.
 * `chiave` è la chiave dell'archivio (le stesse di `normSess` nello script
 * della pagina), `nome` è l'etichetta della tabella.
 * `forma` è il codice che `comune/sagoma-corpo.js` sa accendere (e cliccare),
 * quando c'è: il disegno ha gruppi muscolari, non metri da sarta, quindi per
 * alcuni distretti il pezzo acceso è quello più vicino e la pagina lo dichiara.
 *
 * Le misure che il telefono registra SENZA LATO (braccio rilassato e contratto,
 * avambraccio, coscia, polpaccio) hanno una riga sola, col nome della misura.
 * Le righe DX/SX restano in elenco solo per i distretti che il telefono manda
 * davvero divisi (la radice coscia): se non hanno dati, il filtro le toglie
 * come tutte le altre righe vuote. */
export const DISTRETTI = [
  { chiave: "collo", nome: "Collo", forma: null },
  { chiave: "spalle", nome: "Spalle", forma: "S" },
  { chiave: "torace", nome: "Petto", forma: "P" },
  { chiave: "braccioRil", nome: "Braccio rilassato", forma: null },
  { chiave: "braccioCon", nome: "Braccio contratto", forma: null },
  { chiave: "braccioDx", nome: "Braccio DX", forma: null },
  { chiave: "braccioSx", nome: "Braccio SX", forma: null },
  { chiave: "avambraccio", nome: "Avambraccio", forma: null },
  { chiave: "avambraccioDx", nome: "Avambraccio DX", forma: null },
  { chiave: "avambraccioSx", nome: "Avambraccio SX", forma: null },
  { chiave: "polso", nome: "Polso", forma: null },
  { chiave: "vita", nome: "Vita", forma: "A" },
  { chiave: "fianchi", nome: "Fianchi", forma: "G" },
  { chiave: "glutei", nome: "Glutei", forma: "G" },
  { chiave: "coscia", nome: "Coscia", forma: "Q" },
  { chiave: "cosciaDx", nome: "Coscia DX", forma: "Q" },
  { chiave: "cosciaSx", nome: "Coscia SX", forma: "Q" },
  { chiave: "radiceDx", nome: "Radice coscia DX", forma: null },
  { chiave: "radiceSx", nome: "Radice coscia SX", forma: null },
  { chiave: "caviglia", nome: "Caviglia", forma: null },
  { chiave: "polpacci", nome: "Polpaccio", forma: "Z" },
  { chiave: "polpaccioDx", nome: "Polpaccio DX", forma: "Z" },
  { chiave: "polpaccioSx", nome: "Polpaccio SX", forma: "Z" }
];

/* Le sette pieghe: le stesse chiavi di `dettagli.pliche` una volta tradotte
 * dal ponte del telefono (`pettorale` → `petto`, `ascellare` → `ascella`,
 * `sottoscapolare` → `subscapolare`). L'ordine è quello della formula. */
export const PLICHE = [
  { chiave: "petto", nome: "Petto" },
  { chiave: "ascella", nome: "Ascella" },
  { chiave: "tricipite", nome: "Tricipite" },
  { chiave: "subscapolare", nome: "Subscapolare" },
  { chiave: "addome", nome: "Addome" },
  { chiave: "soprailiaca", nome: "Soprailiaca" },
  { chiave: "coscia", nome: "Coscia" }
];

/* Passo 117 — le quattro pieghe della foto 04, con i nomi della foto. Sono
 * quattro delle sette: le altre tre (ascella, subscapolare, soprailiaca)
 * restano nell'archivio e si nominano nel piede della tabella. */
export const PLICHE_FOTO = [
  { chiave: "petto", nome: "Pettorale" },
  { chiave: "addome", nome: "Addominale" },
  { chiave: "coscia", nome: "Coscia" },
  { chiave: "tricipite", nome: "Tricipite" }
];

/* La riga evidenziata della plicometria: il nome lo legge anche la prova. */
export const TITOLO_SOMMA = "Somma 4 pieghe";

/* La somma delle sette: serve al resto dell'app (i suggerimenti della Diva). */
export const TITOLO_SOMMA_7 = "Somma 7 pliche";

/* Quanti punti al massimo nella mini-linea della tendenza. */
export const PUNTI_TENDENZA = 8;

const MESI = ["GEN", "FEB", "MAR", "APR", "MAG", "GIU", "LUG", "AGO", "SET", "OTT", "NOV", "DIC"];
const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

export function dataValida(d) {
  const m = ISO.exec(String(d == null ? "" : d));
  if (!m) return false;
  const mese = Number(m[2]);
  const giorno = Number(m[3]);
  return mese >= 1 && mese <= 12 && giorno >= 1 && giorno <= 31;
}

/* «2026-05-18» → «18/05/2026», come nella colonna DATA della foto. */
export function dataGiorno(d) {
  const m = ISO.exec(String(d == null ? "" : d));
  return m ? m[3] + "/" + m[2] + "/" + m[1] : "\u2014";
}

/* «2026-05-18» → «18 MAG 2026»: il selettore della data, in grande. */
export function dataLunga(d) {
  const m = ISO.exec(String(d == null ? "" : d));
  return m ? Number(m[3]) + " " + MESI[Number(m[2]) - 1] + " " + m[1] : "\u2014";
}

/* Un numero scritto come lo scrive la pagina: virgola, un decimale, e il
 * trattino quando non c'è (mai «0» al posto di un dato mancante). */
export function testoNumero(v, decimali) {
  if (v == null || !Number.isFinite(Number(v))) return "\u2014";
  const d = Number.isInteger(decimali) ? decimali : 1;
  const n = Number(v);
  if (d === 0) return String(Math.round(n));
  const s = n.toFixed(d).replace(".", ",");
  return s;
}

function numero(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/* Le sessioni che sono una RILEVAZIONE: una data vera e almeno una misura
 * (circonferenza o piega). Un giorno con il solo questionario non è una
 * rilevazione e non entra nel selettore; una data doppia si tiene una volta
 * sola (l'archivio le unisce già per data, questo è il secondo parapetto). */
export function rilevazioni(sessioni) {
  const perData = {};
  (Array.isArray(sessioni) ? sessioni : []).forEach((s) => {
    if (!s || !dataValida(s.data)) return;
    if (!haCirconferenze(s) && !haPliche(s)) return;
    perData[String(s.data)] = s;
  });
  return Object.keys(perData).sort().map((d) => perData[d]);
}

export function haCirconferenze(s) {
  const c = s && s.circ && typeof s.circ === "object" ? s.circ : null;
  if (!c) return false;
  return Object.keys(c).some((k) => numero(c[k]) != null);
}

export function haPliche(s) {
  const p = s && s.pl7 && typeof s.pl7 === "object" ? s.pl7 : null;
  if (!p) return false;
  return Object.keys(p).some((k) => medianaPlica(s, k) != null);
}

/* Il valore di un distretto in una sessione, o null. */
export function valoreCirc(sessione, chiave) {
  const c = sessione && sessione.circ && typeof sessione.circ === "object" ? sessione.circ : null;
  if (!c) return null;
  return numero(c[chiave]);
}

/* La mediana delle tre prese di una piega (le prese non si sommano). */
export function medianaPlica(sessione, chiave) {
  const p = sessione && sessione.pl7 && typeof sessione.pl7 === "object" ? sessione.pl7 : null;
  if (!p) return null;
  const grezza = Array.isArray(p[chiave]) ? p[chiave] : p[chiave] == null ? [] : [p[chiave]];
  const valori = grezza.map(numero).filter((v) => v != null).sort((a, b) => a - b);
  if (!valori.length) return null;
  const mezzo = valori.length >> 1;
  const m = valori.length % 2 ? valori[mezzo] : (valori[mezzo - 1] + valori[mezzo]) / 2;
  return Math.round(m * 10) / 10;
}

/* Il delta di un distretto rispetto alla rilevazione precedente. Se la
 * precedente non ha quella misura il delta resta null: meglio un trattino che
 * un salto su una data più vecchia spacciato per «l'altra volta». */
export function deltaCirc(elenco, indice, chiave) {
  const ora = valoreCirc(elenco && elenco[indice], chiave);
  if (ora == null) return { valore: null, precedente: null, delta: null, verso: null, dataPrima: null };
  const prima = indice > 0 ? elenco[indice - 1] : null;
  const vPrima = prima ? valoreCirc(prima, chiave) : null;
  if (vPrima == null) return { valore: ora, precedente: null, delta: null, verso: null, dataPrima: prima ? prima.data : null };
  const d = Math.round((ora - vPrima) * 10) / 10;
  return {
    valore: ora,
    precedente: vPrima,
    delta: d,
    verso: d > 0.049 ? "su" : d < -0.049 ? "giu" : "pari",
    dataPrima: prima.data
  };
}

/* La mini-linea della tendenza: le ultime `quanti` rilevazioni che HANNO
 * quella misura, dalla più vecchia alla scelta. Con un punto solo non c'è
 * linea (la vista scrive il trattino). */
export function serieTendenza(elenco, indice, chiave, quanti) {
  const limite = Number.isInteger(quanti) && quanti > 0 ? quanti : PUNTI_TENDENZA;
  const punti = [];
  for (let i = Math.min(indice, (elenco || []).length - 1); i >= 0 && punti.length < limite; i -= 1) {
    const v = valoreCirc(elenco[i], chiave);
    if (v == null) continue;
    punti.push({ data: elenco[i].data, valore: v });
  }
  return punti.reverse();
}

/* La somma delle pieghe: SETTE siti, ognuno la mediana delle sue prese.
 * `completo` è vero solo con tutti e sette: una somma a cinque siti non è la
 * somma delle sette, e la pagina non la spaccia per quella. */
export function sommaPliche(sessione) {
  let totale = 0;
  let quanti = 0;
  const siti = {};
  PLICHE.forEach((p) => {
    const v = medianaPlica(sessione, p.chiave);
    if (v == null) return;
    siti[p.chiave] = v;
    totale += v;
    quanti += 1;
  });
  if (!quanti) return null;
  return {
    somma: Math.round(totale * 10) / 10,
    quanti,
    completo: quanti === PLICHE.length,
    siti
  };
}

/* Il delta della somma: solo fra due somme COMPLETE. Sette siti contro cinque
 * non è un delta, è un cambio di misura. */
export function deltaSomma(elenco, indice) {
  const ora = sommaPliche(elenco && elenco[indice]);
  if (!ora) return { somma: null, delta: null, verso: null };
  const prima = indice > 0 ? sommaPliche(elenco[indice - 1]) : null;
  if (!prima || !ora.completo || !prima.completo) {
    return { somma: ora.somma, completo: ora.completo, quanti: ora.quanti, delta: null, verso: null };
  }
  const d = Math.round((ora.somma - prima.somma) * 10) / 10;
  return {
    somma: ora.somma,
    completo: ora.completo,
    quanti: ora.quanti,
    delta: d,
    verso: d > 0.049 ? "su" : d < -0.049 ? "giu" : "pari"
  };
}

/* Passo 117 — la somma delle QUATTRO pieghe della foto (pettorale,
 * addominale, coscia, tricipite): completa solo con tutte e quattro. Il dato
 * delle sette resta intero in archivio e nel piede della tabella. */
export function sommaQuattro(sessione) {
  let totale = 0;
  let quanti = 0;
  const siti = {};
  PLICHE_FOTO.forEach((p) => {
    const v = medianaPlica(sessione, p.chiave);
    if (v == null) return;
    siti[p.chiave] = v;
    totale += v;
    quanti += 1;
  });
  if (!quanti) return null;
  return {
    somma: Math.round(totale * 10) / 10,
    quanti,
    completo: quanti === PLICHE_FOTO.length,
    siti
  };
}

/* Il delta della somma delle quattro: solo fra due somme complete. */
export function deltaSommaQuattro(elenco, indice) {
  const ora = sommaQuattro(elenco && elenco[indice]);
  if (!ora) return { somma: null, delta: null, verso: null };
  const prima = indice > 0 ? sommaQuattro(elenco[indice - 1]) : null;
  if (!prima || !ora.completo || !prima.completo) {
    return { somma: ora.somma, completo: ora.completo, quanti: ora.quanti, delta: null, verso: null };
  }
  const d = Math.round((ora.somma - prima.somma) * 10) / 10;
  return {
    somma: ora.somma,
    completo: ora.completo,
    quanti: ora.quanti,
    delta: d,
    verso: d > 0.049 ? "su" : d < -0.049 ? "giu" : "pari"
  };
}

/* Passo 127 — una riga ha una misura in QUESTA rilevazione? Ogni riga è una
 * misura sola, quindi si guarda la sua chiave e basta: niente più prestiti
 * dalla misura senza lato (che ora ha una riga sua). */
export function haMisura(sessione, d) {
  if (!d) return false;
  return valoreCirc(sessione, d.chiave) != null;
}

/* I distretti che hanno una misura in questa rilevazione, come li vuole
 * `accendi()` di comune/sagoma-corpo.js: { S: "sopra", P: "sopra", ... }.
 * Solo uno stato (acceso/rosa): qui il colore non è una fascia di volume, è
 * «questo distretto è stato misurato adesso». */
export function distrettiAccesi(sessione) {
  const accesi = {};
  DISTRETTI.forEach((d) => {
    if (!d.forma) return;
    if (!haMisura(sessione, d)) return;
    accesi[d.forma] = "sopra";
  });
  return accesi;
}

/* I distretti che nella rilevazione NON hanno una misura: la pagina li nomina
 * invece di lasciare righe mute. */
export function distrettiSenzaMisura(sessione) {
  return DISTRETTI.filter((d) => !haMisura(sessione, d)).map((d) => d.nome);
}

/* I distretti che il disegno non sa accendere (niente pezzo nel corpo): la
 * legenda della sagoma li nomina, così il lettore non cerca un colore che non
 * c'è. Passo 127 — accetta le righe che la tabella mostra davvero: i nomi di
 * una riga che non sta in tabella non servono a nessuno. */
export function distrettiSenzaForma(righe) {
  const elenco = Array.isArray(righe) ? righe : DISTRETTI;
  return elenco.filter((d) => !d.forma).map((d) => d.nome);
}

/* I distretti presenti nell'archivio, nell'ordine della foto: una riga per
 * ogni distretto che almeno una volta è stato misurato. Un distretto che non
 * compare in nessuna rilevazione non è una riga vuota: non è mai stato
 * misurato, e la pagina non inventa una riga per lui (passo 127: lo stesso
 * filtro toglie le righe che il telefono non riempie mai, vedi Alice 22/12). */
export function distrettiPresenti(elenco) {
  const el = Array.isArray(elenco) ? elenco : [];
  return DISTRETTI.filter((d) => el.some((s) => valoreCirc(s, d.chiave) != null));
}

/* Passo 127 — le righe della tabella che accendono una zona della sagoma:
 * la zona cliccata deve sapere quale riga portare in vista. Con più righe
 * sulla stessa forma (fianchi e glutei sono entrambi «G») si guarda prima
 * quella che una misura ce l'ha in questa rilevazione. */
export function righeDiForma(righe, codice, sessione) {
  const c = String(codice == null ? "" : codice).trim();
  const conForma = (Array.isArray(righe) ? righe : DISTRETTI).filter((d) => d.forma === c);
  if (!conForma.length) return [];
  if (!sessione) return conForma;
  const conMisura = conForma.filter((d) => valoreCirc(sessione, d.chiave) != null);
  return conMisura.length ? conMisura.concat(conForma.filter((d) => conMisura.indexOf(d) === -1)) : conForma;
}

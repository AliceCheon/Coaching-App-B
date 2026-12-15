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
 *   - quello che si scrive dal PC nella tab (le quindici righe del modulo);
 *   - quello che si importa (JSON o righe «Vita 78», «Petto 8/9/8»).
 * Tutte e tre le strade finiscono nello stesso archivio (`bd.misure.v1`, vedi
 * lo script della pagina): qui si legge solo quello.
 *
 * LE DUE DIFFERENZE DALLA FOTO, DICHIARATE E NON INVENTATE:
 *  1. LE PIEGHE SONO SETTE. La foto ne mostra quattro e somma quelle; le nostre
 *     sono sette e la somma è quella delle sette (Jackson-Pollock a 7 siti).
 *     La riga evidenziata lo scrive: «Somma 7 pliche».
 *  2. LE RIGHE SONO QUELLE CHE SI MISURANO. La foto divide braccio,
 *     avambraccio, coscia e polpaccio in DX e SX; il telefono registra UNA
 *     misura per distretto (e la radice coscia solo a destra, più polso,
 *     caviglia e glutei che la foto non ha). Non si scrive lo stesso numero
 *     sotto due lati diversi: la riga è una, e la pagina lo dice nel piede.
 *
 * REGOLE DI SEMPRE:
 *  - una misura che non c'è non diventa 0: resta `null`, e la pagina scrive «—»;
 *  - il delta è rispetto alla RILEVAZIONE PRECEDENTE (la data prima in elenco):
 *    se quella rilevazione non ha la misura, il delta è un trattino, non il
 *    salto su una data più vecchia;
 *  - la tendenza si disegna da due punti in su;
 *  - la somma delle pieghe si dichiara completa solo con tutti e sette i siti.
 */

/* I distretti delle circonferenze, nell'ordine in cui si leggono nella foto.
 * `chiave` è la chiave dell'archivio (le stesse di `normSess` nello script
 * della pagina): collo, spalle, torace, braccioRil, braccioCon, avambraccio,
 * polso, vita, fianchi, glutei, coscia, radiceDx, radiceSx, caviglia, polpacci.
 * `forma` è il codice che `comune/sagoma-corpo.js` sa accendere, quando c'è:
 * il disegno ha gruppi muscolari, non metri da sarta, quindi per alcuni
 * distretti il pezzo acceso è quello più vicino e la pagina lo dichiara. */
export const DISTRETTI = [
  { chiave: "collo", nome: "Collo", forma: null },
  { chiave: "spalle", nome: "Spalle", forma: "S" },
  { chiave: "torace", nome: "Petto", forma: "P" },
  { chiave: "braccioRil", nome: "Braccio rilassato", forma: null },
  { chiave: "braccioCon", nome: "Braccio contratto", forma: null },
  { chiave: "avambraccio", nome: "Avambraccio", forma: null },
  { chiave: "polso", nome: "Polso", forma: null },
  { chiave: "vita", nome: "Vita", forma: "A" },
  { chiave: "fianchi", nome: "Fianchi", forma: "G" },
  { chiave: "glutei", nome: "Glutei", forma: "G" },
  { chiave: "coscia", nome: "Coscia", forma: "Q" },
  { chiave: "radiceDx", nome: "Radice coscia DX", forma: "Q" },
  { chiave: "radiceSx", nome: "Radice coscia SX", forma: "Q" },
  { chiave: "caviglia", nome: "Caviglia", forma: null },
  { chiave: "polpacci", nome: "Polpaccio", forma: "Z" }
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

/* La riga evidenziata della plicometria: il nome lo legge anche la prova. */
export const TITOLO_SOMMA = "Somma 7 pliche";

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

/* I distretti che hanno una misura in questa rilevazione, come li vuole
 * `accendi()` di comune/sagoma-corpo.js: { S: "sopra", P: "sopra", ... }.
 * Solo uno stato (acceso/rosa): qui il colore non è una fascia di volume, è
 * «questo distretto è stato misurato adesso». */
export function distrettiAccesi(sessione) {
  const accesi = {};
  DISTRETTI.forEach((d) => {
    if (!d.forma) return;
    if (valoreCirc(sessione, d.chiave) == null) return;
    accesi[d.forma] = "sopra";
  });
  return accesi;
}

/* I distretti che nella rilevazione NON hanno una misura: la pagina li nomina
 * invece di lasciare righe mute. */
export function distrettiSenzaMisura(sessione) {
  return DISTRETTI.filter((d) => valoreCirc(sessione, d.chiave) == null).map((d) => d.nome);
}

/* I distretti che il disegno non sa accendere (niente pezzo nel corpo): la
 * legenda della sagoma li nomina, così il lettore non cerca un colore che non
 * c'è. */
export function distrettiSenzaForma() {
  return DISTRETTI.filter((d) => !d.forma).map((d) => d.nome);
}

/* I distretti presenti nell'archivio, nell'ordine della foto: una riga per
 * ogni distretto che almeno una volta è stato misurato. Un distretto che non
 * compare in nessuna rilevazione non è una riga vuota: non è mai stato
 * misurato, e la pagina non inventa una riga per lui. */
export function distrettiPresenti(elenco) {
  const el = Array.isArray(elenco) ? elenco : [];
  return DISTRETTI.filter((d) => el.some((s) => valoreCirc(s, d.chiave) != null));
}

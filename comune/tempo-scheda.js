/* Barbell Diva B — quanto dura una scheda, un conto solo (passo 103).
 *
 * Stima dichiarata (v2.34, richiesta Alice): serie × ripetizioni × TUT
 * (attivo) + recuperi fra le serie + 3 minuti di transizione fra un
 * esercizio e l'altro (totale). Il TUT a cadenza «2-0-2» vale la somma
 * (4 secondi a ripetizione). Se TUT o recupero mancano non si scrive più
 * «non registrato»: si stimano 3 secondi a ripetizione e 90 secondi di
 * recupero, e il conto dichiara quanti valori ha stimato (`assunti`), così
 * chi legge sa che è una stima e su cosa poggia. La Pianificazione e la
 * pagina Programma leggono da qui, così i due numeri non divergono.
 */

import { settimanePerTabella } from "./schede-v2.js";
import { secondiRecupero, intervalloSecondi, separaTempo, separaRecupero } from "./tut-rec.js";

export function minutiSecondi(secondi) {
  const s = Math.round(secondi);
  return Math.floor(s / 60) + "'" + String(s % 60).padStart(2, "0") + "\"";
}

/* Il recupero in secondi per la stima: un valore singolo vale se stesso, un
 * intervallo vale la media dei due estremi (2-3' -> 150"). */
export function secondiRecuperoStima(testo) {
  const inter = intervalloSecondi(testo);
  if (inter) return Math.round((inter.da + inter.a) / 2);
  return secondiRecupero(testo);
}

export const TRANSIZIONE_SECONDI = 180; /* 3 minuti fra un esercizio e l'altro */
export const TUT_STIMATO_SECONDI = 3;    /* TUT mancante: secondi a ripetizione */
export const RECUPERO_STIMATO_SECONDI = 90;

/* Secondi a ripetizione dal TUT scritto: numero singolo («3») o cadenza
 * («2-0-2» = 4), anche dentro una frase del coach. Null se manca. */
export function secondiTut(testo) {
  const valore = separaTempo(testo).valore;
  if (valore) {
    const parti = valore.split("-").map(Number);
    if (parti.every((n) => Number.isFinite(n) && n >= 0)) {
      const somma = parti.reduce((a, n) => a + n, 0);
      if (somma > 0) return somma;
    }
  }
  const n = Number(String(testo == null ? "" : testo).replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : null;
}

/* Il tempo di una scheda: attivo (serie × rip × TUT) e totale (+ recuperi
 * fra le serie + 3 minuti di transizione fra esercizi), in secondi.
 * `assunti` conta i TUT/recuperi stimati perché mancanti. Null solo se la
 * scheda non ha esercizi con serie e ripetizioni leggibili. */
export function tempoScheda(scheda) {
  const esercizi = ((scheda && scheda.esercizi) || []).filter(Boolean);
  let attivo = 0;
  let totale = 0;
  let contati = 0;
  const assunti = { tut: 0, recupero: 0 };
  esercizi.forEach((e) => {
    const sett = (e.prescrizione && e.prescrizione.elencoSettimane) || [];
    const prima = settimanePerTabella(sett, 1)[0] || {};
    const serie = Number((String(prima.serie == null ? "" : prima.serie).match(/\d+/) || [null])[0]);
    const rip = Number((String(prima.ripetizioni == null ? "" : prima.ripetizioni).match(/\d+/) || [null])[0]);
    if (!Number.isFinite(serie) || serie <= 0 || !Number.isFinite(rip) || rip <= 0) return;
    let tut = secondiTut(e.prescrizione && e.prescrizione.tempo);
    if (tut == null) { tut = TUT_STIMATO_SECONDI; assunti.tut += 1; }
    const grezzoRec = separaRecupero(e.prescrizione && e.prescrizione.recupero).valore;
    let rec = grezzoRec ? secondiRecuperoStima(grezzoRec) : null;
    if (rec == null || !Number.isFinite(rec)) { rec = RECUPERO_STIMATO_SECONDI; assunti.recupero += 1; }
    attivo += serie * rip * tut;
    totale += serie * rip * tut + rec * Math.max(0, serie - 1);
    contati += 1;
  });
  if (!contati || !attivo) return null;
  const transizioni = TRANSIZIONE_SECONDI * Math.max(0, contati - 1);
  return { attivo, totale: totale + transizioni, transizioni, assunti, esercizi: contati };
}

/* La durata come la scrive la foto: ore e minuti, «01:15».
 * `null` quando il conto non si può fare (la pagina scrive «non stimata»). */
export function durataOraria(secondi) {
  if (secondi == null || !Number.isFinite(Number(secondi)) || Number(secondi) <= 0) return null;
  const minuti = Math.max(1, Math.round(Number(secondi) / 60));
  return String(Math.floor(minuti / 60)).padStart(2, "0") + ":" + String(minuti % 60).padStart(2, "0");
}

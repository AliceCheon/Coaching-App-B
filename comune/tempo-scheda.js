/* Barbell Diva B — quanto dura una scheda, un conto solo (passo 103).
 *
 * La formula è quella che il v31 scrive accanto al numero, e che questa app
 * usava già dentro la pagina Programma: «S1 × serie × TUT + recuperi».
 *   S1   le ripetizioni della settimana 1,
 *   TUT  i secondi di esecuzione per ripetizione,
 *   recuperi  quelli scritti, fra una serie e l'altra.
 * Se anche un solo numero manca, il conto restituisce `null`: una durata
 * inventata sarebbe peggio di un buco. La Pianificazione (passo 103) e la
 * pagina Programma leggono da qui, così i due numeri non possono divergere.
 */

import { settimanePerTabella } from "./schede-v2.js";
import { secondiRecupero, intervalloSecondi } from "./tut-rec.js";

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

/* Il tempo di una scheda: attivo (senza recuperi) e totale, in secondi.
 * `null` quando un numero manca, con la stessa severità del v31. */
export function tempoScheda(scheda) {
  let attivo = 0;
  let totale = 0;
  let manca = false;
  ((scheda && scheda.esercizi) || []).forEach((e) => {
    const sett = (e.prescrizione && e.prescrizione.elencoSettimane) || [];
    const prima = settimanePerTabella(sett, 1)[0] || {};
    const serie = Number(String(prima.serie == null ? "" : prima.serie).replace(",", "."));
    const rip = Number((String(prima.ripetizioni == null ? "" : prima.ripetizioni).match(/\d+/) || [null])[0]);
    const tut = Number(String((e.prescrizione && e.prescrizione.tempo) || "").replace(",", "."));
    const grezzoRec = String((e.prescrizione && e.prescrizione.recupero) || "");
    const rec = !grezzoRec.trim() ? 0 : secondiRecuperoStima(grezzoRec);
    if (!Number.isFinite(serie) || serie <= 0 || !Number.isFinite(rip) || rip <= 0 || !Number.isFinite(tut) || tut <= 0) { manca = true; return; }
    if (rec == null || !Number.isFinite(rec)) { manca = true; return; }
    attivo += serie * rip * tut;
    totale += serie * rip * tut + rec * Math.max(0, serie - 1);
  });
  if (manca || !attivo) return null;
  return { attivo, totale };
}

/* La durata come la scrive la foto: ore e minuti, «01:15».
 * `null` quando il conto non si può fare (la pagina scrive «non stimata»). */
export function durataOraria(secondi) {
  if (secondi == null || !Number.isFinite(Number(secondi)) || Number(secondi) <= 0) return null;
  const minuti = Math.max(1, Math.round(Number(secondi) / 60));
  return String(Math.floor(minuti / 60)).padStart(2, "0") + ":" + String(minuti % 60).padStart(2, "0");
}

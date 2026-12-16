/* Barbell Diva B — il ciclo mestruale sul telefono (passo 97).
 *
 * Il telefono è dove si scrive: la card «Ciclo» della Dashboard salva il primo
 * giorno in `checkins/{oggi}.dettagli.ciclo = {inizio, durata}` — lo STESSO
 * documento del giorno e la STESSA sessione che il check-in e la pesata usano
 * già (sync.js). Nessun secondo accesso al cloud.
 *
 * Il PC rilegge quel campo con il codice di 8 caratteri (`desktop/ciclo-telefono-pc.js`)
 * e ricava giorno e fase dalle regole di `comune/ciclo.js`: le due pagine
 * dicono la stessa cosa per costruzione.
 *
 * Lo stato vive anche in locale (`bd.ciclo.v1`): la card risponde subito, senza
 * aspettare il PC, e sopravvive a una riapertura della pagina. Se la memoria
 * locale è vuota, il primo giorno si rilegge dai documenti già scritti.
 *
 * Le fasi e la durata NON stanno qui: stanno in comune/ciclo.js, in un posto
 * solo. Questo modulo legge, valida, salva e racconta.
 */

import {
  DURATA_PREDEFINITA,
  FASI,
  DURATA_MIN,
  DURATA_MAX,
  MOTIVO_CICLO,
  dataValida,
  dataEstesa,
  durataValida,
  normalizza,
  statoCiclo,
  testoCiclo,
  etichettaFase
} from "../comune/ciclo.js";
import { dettagliGrezzi, unisciDocumentiCheckin, SOTTO_CHECKIN } from "../comune/checkin-telefono.js";
import { ruotaHtml, legendaHtml } from "../comune/ruota-ciclo.js";

/* Il disegno della ruota si riusa qui e sul PC: si riesporta, così chi prende
 * questo modulo (`window.BD_CICLO`) trova anche la ruota. */
export { ruotaHtml, legendaHtml };

export const CHIAVE = "bd.ciclo.v1";
/* Quanti documenti si guardano quando la memoria locale è vuota: un giorno per
 * documento, e il ciclo si scrive di rado. */
const LIMITE_DOCUMENTI = 60;

const due = (n) => (n < 10 ? "0" : "") + n;

export function giornoLocale(d) {
  const x = d instanceof Date ? d : new Date();
  return x.getFullYear() + "-" + due(x.getMonth() + 1) + "-" + due(x.getDate());
}

export function leggi(win) {
  try {
    const grezzo = win && win.localStorage ? win.localStorage.getItem(CHIAVE) : null;
    if (!grezzo) return null;
    return normalizza(JSON.parse(grezzo));
  } catch (e) {
    return null;
  }
}

export function scrivi(win, valore) {
  const v = normalizza(valore);
  if (!v) return false;
  try {
    if (win && win.localStorage) win.localStorage.setItem(CHIAVE, JSON.stringify(v));
  } catch (e) {
    /* senza memoria locale resta il salvataggio nel cloud */
  }
  return true;
}

/* Lo stato di oggi dalle regole condivise, letto dalla memoria del telefono. */
export function stato(win, oggi) {
  const salvato = leggi(win);
  if (!salvato) {
    return { registrato: false, motivo: MOTIVO_CICLO, inizio: null, durata: DURATA_PREDEFINITA, giorno: null, fase: null, oltre: false, prima: false };
  }
  return statoCiclo({ inizio: salvato.inizio, durata: salvato.durata, oggi: oggi || giornoLocale() });
}

/* Lo stato da mostrare: prima quello scritto sul telefono (la verità più
 * fresca), poi — solo se il telefono non ha niente — quello che il PC ha
 * pubblicato nei numeri. Senza nessuno dei due: «non registrato». */
export function componiStato(win, numeri, oggi) {
  const mio = stato(win, oggi);
  if (mio && mio.registrato) return mio;
  const n = numeri && numeri.ciclo;
  if (n && n.giorno != null && dataValida(n.ultima)) {
    return statoCiclo({
      inizio: n.ultima,
      durata: n.durata,
      oggi: oggi || giornoLocale()
    });
  }
  return mio;
}

/* Il ciclo scritto nei documenti del giorno: il più recente vince (la data si
 * sposta quando il ciclo arriva prima o dopo, quindi comanda l'ultima
 * correzione, non la prima). Nessuna scrittura: si legge. */
export function cicloDaDocumenti(elenco) {
  const trovati = [];
  (elenco || []).forEach((d) => {
    const dato = (d && d.dato) || d || {};
    /* `dettagliGrezzi` legge il campo con il punto nel nome (`dettagli.ciclo`),
     * che è come lo scrive `salvaDettagli`, e la forma annidata. */
    const n = normalizza(dettagliGrezzi(dato).ciclo);
    if (!n) return;
    const giorno = String(dato.data || dato.giorno || (d && d.id) || "");
    trovati.push({ inizio: n.inizio, durata: n.durata, giornoDocumento: dataValida(giorno) ? giorno : "" });
  });
  if (!trovati.length) return null;
  trovati.sort((a, b) => (a.giornoDocumento < b.giornoDocumento ? 1 : a.giornoDocumento > b.giornoDocumento ? -1 : 0));
  return { inizio: trovati[0].inizio, durata: trovati[0].durata };
}

/* La lettura dei documenti già scritti, quando il telefono non ha memoria
 * locale: serve dopo una reinstallazione o un altro browser. Non è un ponte
 * nuovo — è la stessa raccolta `checkins`, letta con la sessione del telefono.
 * Un errore non blocca niente: la card resta «non registrata» e lo dice. */
export async function leggiDalCloud(opz) {
  const o = opz || {};
  const win = o.finestra || (typeof window !== "undefined" ? window : null);
  const B = win && win.BD_SYNC;
  if (!B || typeof B.collega !== "function") return null;
  let c;
  try {
    c = await B.collega(o.sdk || (win && win.firebase), o.config || (win && win.BD_B));
  } catch (e) {
    return null;
  }
  if (!c || !c.db) return null;
  const raccogli = (snap) => {
    const elenco = [];
    if (snap && Array.isArray(snap.docs)) snap.docs.forEach((d) => elenco.push({ id: d.id, dato: d.data() }));
    return elenco;
  };
  /* Nuova posizione separata per telefono, unita allo storico vecchio.
   * La vecchia lettura in elenco può essere negata dalle regole: in quel
   * caso si usa la nuova e basta, senza perdere il ciclo già salvato lì. */
  const limite = o.limite || LIMITE_DOCUMENTI;
  let nuovi = [];
  let vecchi = [];
  try {
    nuovi = raccogli(await c.db.collection("checkins").doc(c.uid).collection(SOTTO_CHECKIN)
      .orderBy("data", "desc").limit(limite).get());
  } catch (e) {
    try {
      nuovi = raccogli(await c.db.collection("checkins").doc(c.uid).collection(SOTTO_CHECKIN).limit(limite).get());
    } catch (e2) { nuovi = []; }
  }
  try {
    vecchi = raccogli(await c.db.collection("checkins").where("uid", "==", c.uid).limit(limite).get());
  } catch (e) { vecchi = []; }
  const uniti = unisciDocumentiCheckin(nuovi, vecchi, c.uid);
  return uniti.length ? cicloDaDocumenti(uniti) : null;
}

/* La frase sotto la card quando il salvataggio è andato: dice cosa è successo
 * davvero, compreso «sul telefono sì, al PC non ancora». */
export function riepilogo(esito) {
  const e = esito || {};
  if (!e.ok) return e.motivo || "non salvato";
  const st = e.stato || {};
  let frase;
  if (st.prima) {
    frase = testoCiclo(st);
  } else if (st.oltre) {
    /* La data è stata accettata (può essere quella vera), ma il ciclo
     * dichiarato è già finito: il prossimo passo è spostarla. */
    frase = "Salvato: primo giorno " + dataEstesa(st.inizio) + ", ma sono " + st.giorno +
      " giorni — oltre i " + st.durata + " dichiarati. Se il ciclo è arrivato, sposta la data.";
  } else {
    frase = "Salvato: primo giorno " + dataEstesa(st.inizio) + ", oggi è il giorno " + st.giorno +
      " (" + etichettaFase(st).toLowerCase() + ").";
  }
  if (e.cloud && e.cloud.salvato) return frase;
  return frase + " Sul telefono sì; al PC non è ancora arrivato (" + ((e.cloud && e.cloud.motivo) || "cloud non collegato") + ").";
}

/* Il salvataggio vero.
 * Ordine: si valida, si scrive in locale (la card risponde subito), poi si
 * manda al PC con `salvaDettagli` nello stesso documento del giorno. Se il
 * cloud non risponde, lo stato locale resta e il motivo si dice: meglio un
 * telefono che sa la data e un PC che non la sa ancora, che un salvataggio
 * finto che sparisce. */
export async function salva(opz) {
  const o = opz || {};
  const win = o.finestra || (typeof window !== "undefined" ? window : null);
  const oggi = typeof o.oggi === "string" && dataValida(o.oggi)
    ? o.oggi
    : giornoLocale(o.adesso instanceof Date ? o.adesso : new Date());
  const inizio = String(o.inizio == null ? "" : o.inizio).trim();
  if (!dataValida(inizio)) {
    return { ok: false, motivo: "La data d'inizio non si legge: scegli il giorno e salva di nuovo." };
  }
  const durata = durataValida(o.durata);
  if (durata == null) {
    return { ok: false, motivo: "La durata del ciclo va fra " + DURATA_MIN + " e " + DURATA_MAX + " giorni." };
  }
  const conto = statoCiclo({ inizio, durata, oggi });
  if (conto.prima) {
    return { ok: false, motivo: "La data d'inizio è nel futuro: il primo giorno non può essere dopo oggi (" + dataEstesa(oggi) + ")." };
  }

  scrivi(win, { inizio, durata });
  const statoOra = statoCiclo({ inizio, durata, oggi });

  let cloud = { salvato: false, motivo: "cloud non collegato in questa pagina" };
  const B = win && win.BD_SYNC;
  if (B && typeof B.collega === "function" && typeof B.salvaDettagli === "function") {
    try {
      const c = await B.collega(o.sdk || (win && win.firebase), o.config || (win && win.BD_B));
      await B.salvaDettagli({
        sdk: o.sdk || (win && win.firebase),
        db: c.db,
        uid: c.uid,
        giorno: oggi,
        dettagli: { ciclo: { inizio: inizio, durata: durata } }
      });
      cloud = { salvato: true };
    } catch (e) {
      cloud = { salvato: false, motivo: (e && (e.message || e.code)) || "errore sconosciuto" };
    }
  }
  return { ok: true, stato: statoOra, inizio: inizio, durata: durata, giorno: oggi, cloud: cloud };
}

if (typeof globalThis !== "undefined") {
  globalThis.BD_CICLO = {
    stato,
    ruotaHtml,
    legendaHtml,
    FASI,
    componiStato,
    salva,
    leggi,
    scrivi,
    normalizza,
    cicloDaDocumenti,
    leggiDalCloud,
    riepilogo,
    giornoLocale,
    CHIAVE,
    DURATA_PREDEFINITA,
    DURATA_MIN,
    DURATA_MAX
  };
}

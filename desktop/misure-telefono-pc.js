/* Barbell Diva B — il PC legge le pliche del telefono (passo 96).
 *
 * Alice: «fai anche la plicometria così», cioè come le circonferenze appena
 * fatte: quella che si salva sul telefono deve arrivare qui, nella pagina
 * Misure & plicometria, come una sessione vera nello storico e nel grafico.
 *
 * Il canale è quello che c'è già (passo 60): i documenti `checkins/{AAAA-MM-GG}`
 * della sessione anonima del telefono, letti con il codice di 8 caratteri che
 * sta in localStorage (`CHIAVE_CODICE`). Nessun secondo accesso, nessuna
 * scrittura: questo modulo LEGGE e basta, come tutto il PC.
 *
 * Dove finisce: in `window.BDM.daTelefono([...])`, cioè l'archivio locale della
 * pagina Misure (`bd.misure.v1`). Il normalizzatore della pagina (`normSess`)
 * conosce già `pliche7`/`pliche`/`pl7` e `circonferenze`; qui i nomi dei siti
 * del telefono («pettorale», «ascellare», «sottoscapolare») diventano quelli
 * del PC («petto», «ascella», «subscapolare»).
 *
 * PASSO 105 — la stessa lettura porta anche le CIRCONFERENZE. Prima la tab
 * Misure leggeva dal telefono solo le pieghe, quindi le righe delle
 * circonferenze restavano vuote anche con i dati veri nel documento del
 * giorno (sono le circonferenze del passo 94, `dettagli.circonferenze`, con le
 * chiavi della schermata Corpo › Misure). Stessa collezione, stesso codice,
 * stessa sessione: nessuna lettura nuova e nessun secondo canale.
 *
 * Regole di sempre: una misura che non si legge resta fuori (mai zero), e un
 * giorno senza misure non diventa una sessione vuota.
 */

import { CHIAVE_CODICE, leggiDettagli } from "../comune/checkin-telefono.js";
import { leggiDalTelefono, appDiB } from "./checkin-telefono-pc.js";
import { attendiSessione, messaggioSessione, puoLeggere, testoErrore } from "./lettura-sicura.js";

/* I sette siti del telefono (`data-pl`) e i nomi del PC (`L7`). */
export const SITI = {
  tricipite: "tricipite",
  sottoscapolare: "subscapolare",
  pettorale: "petto",
  ascellare: "ascella",
  soprailiaca: "soprailiaca",
  addome: "addome",
  coscia: "coscia"
};

const MIN_MM = 1;
const MAX_MM = 100;
const MIN_CM = 1;
const MAX_CM = 300;

/* Le chiavi delle circonferenze come le scrive il telefono (`data-cm` della
 * schermata Corpo › Misure). Passano così come sono: il normalizzatore della
 * pagina (`normSess`) le conosce già tutte (`braccio_rilassato` →
 * `braccioRil`, `polpaccio` → `polpacci`, …). Fuori da 1-300 cm non è un
 * giro di metro: la misura resta fuori e la pagina scrive il trattino. */
export const CHIAVI_CIRC = [
  "collo", "spalle", "torace", "braccio_rilassato", "braccio_contratto",
  "avambraccio", "polso", "vita", "fianchi", "glutei", "coscia",
  "radice_coscia_dx", "radice_coscia_sx", "caviglia", "polpaccio"
];

/* «8,5» → 8.5 · «» → null · fuori da 1-100 mm → null (non è una plica). */
export function mm(v) {
  const s = String(v == null ? "" : v).trim().replace(",", ".");
  if (!s) return null;
  const n = Number(s);
  if (!Number.isFinite(n) || n < MIN_MM || n > MAX_MM) return null;
  return Math.round(n * 10) / 10;
}

/* «33,5» → 33.5 · «» → null · fuori da 1-300 cm → null (non è un giro). */
export function cm(v) {
  const s = String(v == null ? "" : v).trim().replace(",", ".");
  if (!s) return null;
  const n = Number(s);
  if (!Number.isFinite(n) || n < MIN_CM || n > MAX_CM) return null;
  return Math.round(n * 10) / 10;
}

/* Le circonferenze di un documento del giorno, con le chiavi del telefono e
 * solo i numeri che si leggono. Vuoto quando il giorno non ne ha. */
export function circonferenzeDi(detto) {
  const c = detto && typeof detto === "object" && !Array.isArray(detto) ? detto : null;
  const fuori = {};
  if (!c) return fuori;
  CHIAVI_CIRC.forEach((k) => {
    const v = cm(c[k]);
    if (v != null) fuori[k] = v;
  });
  return fuori;
}

/* I documenti del giorno → sessioni per la pagina Misure. Una sessione porta
 * le pliche (chiavi del PC) e, se c'è, il peso dello stesso giorno: serve alla
 * massa magra. Senza pliche il documento non è una sessione di plicometria. */
export function sessioniPliche(elenco) {
  const fuori = [];
  (elenco || []).forEach((d) => {
    const dato = (d && d.dato) || d || {};
    const det = leggiDettagli(dato);
    const pl = det.pliche;
    const circ = circonferenzeDi(det.circonferenze);
    /* Passo 105 — una sessione vale anche con le sole circonferenze: prima
     * senza pliche il documento usciva qui e le misure del telefono non
     * arrivavano mai alla tab (che le mostra, ma solo se le legge qualcuno). */
    if (!pl && !Object.keys(circ).length) return;
    const grezza = String(dato.data || (d && d.id) || "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(grezza)) return;
    const pliche7 = {};
    if (pl) {
      Object.keys(SITI).forEach((chiave) => {
        const v = pl[chiave];
        const lista = (Array.isArray(v) ? v : v == null ? [] : [v]).map(mm).filter((x) => x != null);
        if (lista.length) pliche7[SITI[chiave]] = lista;
      });
    }
    if (!Object.keys(pliche7).length && !Object.keys(circ).length) return;
    const p = det.peso && typeof det.peso === "object" ? det.peso : null;
    const kg = p ? Number(p.kg) : NaN;
    fuori.push({
      data: grezza,
      fonte: "telefono",
      pliche7,
      circonferenze: circ,
      peso: Number.isFinite(kg) && kg >= 30 && kg <= 250 ? Math.round(kg * 10) / 10 : null
    });
  });
  return fuori;
}

/* La riga di stato nella linguetta «Ingresso dati»: dice cosa sta succedendo
 * senza promettere niente. Se il nodo non c'è (prove, pagina vecchia), tace. */
function scriviStato(doc, testo) {
  const n = doc && doc.querySelector ? doc.querySelector("#ms-telefono-stato") : null;
  if (n) n.textContent = testo;
  return !!n;
}

/* Aspetta che la pagina delle Misure abbia esposto la sua presa: lo script
 * della pagina è inline e gira prima, ma una copia in cache può arrivare dopo.
 * Se non arriva entro ~6 s, si dice e non si tocca niente. */
function attendiBDM(win, entro) {
  const fine = Date.now() + (Number(entro) > 0 ? Number(entro) : 6000);
  return new Promise((risolvi) => {
    const guarda = () => {
      if (win.BDM && typeof win.BDM.daTelefono === "function") { risolvi(true); return; }
      if (Date.now() > fine) { risolvi(false); return; }
      setTimeout(guarda, 100);
    };
    guarda();
  });
}

/* Lettura e consegna alla pagina. Stato finale in `stato`:
 * attesa · serve-account · senza-codice · errore · vuoto · letto. */
export async function agganciaMisure(opz) {
  const o = opz || {};
  const doc = o.documento || (typeof document !== "undefined" ? document : null);
  const win = o.finestra || (typeof window !== "undefined" ? window : null);
  if (!doc || !win) return { stato: "errore", motivo: "pagina non disponibile" };
  if (!doc.querySelector("#ms-stor") && !doc.querySelector("#ms-telefono-stato")) return { stato: "assente" };

  const bdm = await attendiBDM(win, o.entroBDM);
  if (!bdm) {
    scriviStato(doc, "La pagina delle Misure non ha finito di caricarsi: ricarica con Ctrl+Shift+R.");
    return { stato: "errore", motivo: "la pagina Misure non è pronta" };
  }

  let codice = "";
  try { codice = String(win.localStorage.getItem(CHIAVE_CODICE) || ""); } catch (e) { codice = ""; }
  if (!codice) {
    scriviStato(doc, "Nessun codice: le pliche del telefono non si leggono finché non incolli il codice di 8 caratteri in Impostazioni › Dati dal telefono.");
    return { stato: "senza-codice" };
  }

  const sdk = o.sdk || win.firebase;
  /* Nessun accesso nuovo: l'app «B» è quella di app-v31.js. Si aspetta che ci
   * sia (questo modulo può girare prima) e poi si aspetta la sessione. */
  const app = await (async () => {
    const fine = Date.now() + 20000;
    while (Date.now() < fine) {
      const a = appDiB(sdk);
      if (a && typeof a.auth === "function") return a;
      await new Promise((r) => setTimeout(r, 250));
    }
    return appDiB(sdk);
  })();
  if (!app || typeof app.auth !== "function") {
    scriviStato(doc, "L'app Firebase della pagina non è accesa: ricarica con Ctrl+Shift+R; se resta così, l'accesso non è partito.");
    return { stato: "errore", motivo: "SDK Firebase non pronto" };
  }
  const primo = await attendiSessione(app.auth(), { entro: Number(o.entro) > 0 ? Number(o.entro) : 15000 });
  const utente = primo.utente || null;
  if (!puoLeggere(utente)) {
    const m = messaggioSessione(utente ? "anonimo" : "assente", utente);
    scriviStato(doc, "Pliche del telefono: " + m.testo);
    return { stato: "serve-account" };
  }

  let esito;
  try {
    esito = await leggiDalTelefono({ sdk, utente, codice, limite: o.limite || 200, sessioneDecisa: true });
  } catch (e) {
    scriviStato(doc, "Pliche del telefono: lettura non riuscita — " + testoErrore(e));
    return { stato: "errore", motivo: testoErrore(e) };
  }
  if (!esito || esito.stato === "errore") {
    scriviStato(doc, "Pliche del telefono: lettura non riuscita — " + ((esito && (esito.motivo || esito.metodo)) || "errore"));
    return { stato: "errore", motivo: (esito && esito.motivo) || "errore" };
  }
  if (esito.stato === "nessun-telefono") {
    scriviStato(doc, "Pliche del telefono: nessun documento con questo codice — " + (esito.motivo || "controlla il codice in Impostazioni."));
    return { stato: "nessun-telefono", motivo: esito.motivo };
  }

  const sessioni = sessioniPliche(esito.elenco || []);
  const report = win.BDM.daTelefono(sessioni);
  if (!sessioni.length) {
    scriviStato(doc, esito.elenco && esito.elenco.length
      ? "Misure del telefono: i documenti ci sono ma nessuno ha misure. Salvale dal telefono in Corpo › Misure (circonferenze o pliche)."
      : "Misure del telefono: il telefono non ha ancora inviato niente.");
    return { stato: "vuoto", documenti: (esito.elenco || []).length, report };
  }
  const ultima = sessioni.slice().sort((a, b) => (a.data < b.data ? 1 : -1))[0];
  scriviStato(doc, "Misure lette dal telefono: " + sessioni.length + (sessioni.length === 1 ? " sessione" : " sessioni") +
    ", ultima il " + ultima.data.split("-").reverse().join("/") + ".");
  return { stato: "letto", sessioni: sessioni.length, ultima: ultima.data, report };
}

if (typeof document !== "undefined" && typeof window !== "undefined") {
  window.BD_MISURE_PC = { agganciaMisure, sessioniPliche, mm, cm, circonferenzeDi, SITI, CHIAVI_CIRC };
  if (document.querySelector("#ms-stor")) {
    agganciaMisure({}).catch(() => {});
  }
}

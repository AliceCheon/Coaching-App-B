/* Barbell Diva B — il PC legge le pesate del telefono (passo 96b).
 *
 * Alice: «ho aggiunto delle pesate sul telefono ma quelle di dicembre non sono
 * arrivate al pc, le altre sì»; «Medie per periodo mostra solo le pesate
 * importate dalla scheda della coach». La causa: la pagina Monitor peso
 * dipingeva solo le cinque pesate della scheda (`PESATE_SCHEDA` di
 * comune/peso-b.js). Il ponte verso i documenti del giorno esisteva già
 * (`pittaPesoTelefono`, scritto al passo 91) ma veniva chiamato solo dalle
 * pagine con i questionari, non da qui.
 *
 * Qui: stesso canale del check-in (i documenti `checkins/{AAAA-MM-GG}`, letti
 * con il codice di 8 caratteri che sta in localStorage), stessa funzione di
 * unione — a parità di giorno vince la pesata del telefono, le pesate della
 * scheda restano — e ridisegno del Monitor peso con `BDPESO_PITTA`.
 *
 * Nessuna scrittura: il PC legge e basta. Un kg illeggibile resta fuori.
 */

import { CHIAVE_CODICE, leggiDettagli } from "../comune/checkin-telefono.js";
import { leggiDalTelefono, appDiB, pittaPesoTelefono } from "./checkin-telefono-pc.js";
import { attendiSessione, messaggioSessione, puoLeggere, testoErrore } from "./lettura-sicura.js";

/* Quanti documenti si leggono: uno per giorno. Con il limite di 40 una
 * persona che inserisce i mesi scorsi in un colpo lasciava fuori le date più
 * vecchie; qui si legge largo (e `leggiDalTelefono` ha il ripiego senza
 * `orderBy`, così un documento senza `aggiornato` non sparisce). */
export const LIMITE_DOCUMENTI = 300;

function stato(doc, testo) {
  const n = doc && doc.querySelector ? doc.querySelector("#mp-telefono") : null;
  if (n) n.textContent = testo;
  return !!n;
}

/* La frase per chi guarda: quante pesate dal telefono, l'ultima quale. */
export function testoPesate(sessioni) {
  const a = (sessioni || []).slice().sort((x, y) => (x.data < y.data ? 1 : -1));
  if (!a.length) return "nessuna pesata dal telefono";
  return a.length + (a.length === 1 ? " pesata" : " pesate") + " dal telefono, ultima il " +
    a[0].data.split("-").reverse().join("/") + " (" + a[0].kg.toFixed(1).replace(".", ",") + " kg)";
}

/* Le pesate del telefono dentro i documenti letti: `dettagli.peso`, con il
 * giorno del documento se il campo `data` manca. Fuori da 30-250 kg non è una
 * pesata. */
export function pesateDaDocumenti(elenco) {
  const fuori = [];
  (elenco || []).forEach((d) => {
    const dato = (d && d.dato) || d || {};
    const p = leggiDettagli(dato).peso;
    if (!p || typeof p !== "object") return;
    const kg = Number(p.kg);
    const grezza = /^\d{4}-\d{2}-\d{2}$/.test(String(p.data || "")) ? String(p.data) : String((d && d.id) || "");
    if (!Number.isFinite(kg) || kg < 30 || kg > 250) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(grezza)) return;
    fuori.push({ data: grezza, kg: Math.round(kg * 10) / 10 });
  });
  return fuori;
}

export async function agganciaPesoTelefono(opz) {
  const o = opz || {};
  const doc = o.documento || (typeof document !== "undefined" ? document : null);
  const win = o.finestra || (typeof window !== "undefined" ? window : null);
  if (!doc || !win) return { stato: "errore", motivo: "pagina non disponibile" };
  /* Passo 101 — la tab Monitor peso e' un guscio: la tabella (#mp-sett) la
   * disegna comune/vista-monitor-peso.js dopo il caricamento. Qui si guarda la
   * PAGINA, che c'e' sempre: con il vecchio controllo (#mp-sett) il ponte
   * partiva prima del disegno e le pesate del telefono non arrivavano piu'. */
  if (!doc.querySelector("#pag-monitor-peso")) return { stato: "assente" };

  let codice = "";
  try { codice = String(win.localStorage.getItem(CHIAVE_CODICE) || ""); } catch (e) { codice = ""; }
  if (!codice) {
    stato(doc, "nessun codice: le pesate del telefono arrivano quando incolli il codice di 8 caratteri in Impostazioni › Dati dal telefono");
    return { stato: "senza-codice" };
  }

  const sdk = o.sdk || win.firebase;
  const fine = Date.now() + 20000;
  let app = appDiB(sdk);
  while ((!app || typeof app.auth !== "function") && Date.now() < fine) {
    await new Promise((r) => setTimeout(r, 250));
    app = appDiB(sdk);
  }
  if (!app || typeof app.auth !== "function") {
    stato(doc, "l'app Firebase della pagina non è accesa: ricarica con Ctrl+Shift+R");
    return { stato: "errore", motivo: "SDK Firebase non pronto" };
  }
  const primo = await attendiSessione(app.auth(), { entro: Number(o.entro) > 0 ? Number(o.entro) : 15000 });
  const utente = primo.utente || null;
  if (!puoLeggere(utente)) {
    const m = messaggioSessione(utente ? "anonimo" : "assente", utente);
    stato(doc, "pesate del telefono: " + m.testo);
    return { stato: "serve-account" };
  }

  let esito;
  try {
    esito = await leggiDalTelefono({ sdk, utente, codice, limite: o.limite || LIMITE_DOCUMENTI, sessioneDecisa: true });
  } catch (e) {
    stato(doc, "pesate del telefono: lettura non riuscita — " + testoErrore(e));
    return { stato: "errore", motivo: testoErrore(e) };
  }
  if (!esito || esito.stato === "errore") {
    stato(doc, "pesate del telefono: lettura non riuscita — " + ((esito && (esito.motivo || esito.metodo)) || "errore"));
    return { stato: "errore", motivo: (esito && esito.motivo) || "errore" };
  }
  if (esito.stato === "nessun-telefono") {
    stato(doc, "pesate del telefono: nessun documento con questo codice — " + (esito.motivo || "controlla il codice in Impostazioni."));
    return { stato: "nessun-telefono", motivo: esito.motivo };
  }

  const pesate = pesateDaDocumenti(esito.elenco || []);
  if (!pesate.length) {
    stato(doc, "pesate del telefono: i documenti ci sono ma nessuno ha una pesata");
    return { stato: "vuoto", documenti: (esito.elenco || []).length };
  }
  /* Il disegno vero è quello di sempre: pesate della scheda + telefono. */
  try {
    pittaPesoTelefono(doc, esito.elenco || [], win);
  } catch (e) {
    stato(doc, "pesate del telefono: lette " + pesate.length + ", ma la pagina non si è ridisegnata (" + testoErrore(e) + ")");
    return { stato: "errore", motivo: testoErrore(e), pesate: pesate.length };
  }
  stato(doc, testoPesate(pesate));
  return { stato: "letto", pesate: pesate.length, ultima: pesate.slice().sort((a, b) => (a.data < b.data ? 1 : -1))[0].data };
}

if (typeof document !== "undefined" && typeof window !== "undefined") {
  window.BD_PESO_PC = { agganciaPesoTelefono, pesateDaDocumenti, testoPesate, LIMITE_DOCUMENTI };
  if (document.querySelector("#pag-monitor-peso")) {
    agganciaPesoTelefono({}).catch(() => {});
  }
}

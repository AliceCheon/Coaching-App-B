/* Barbell Diva B — il PC legge le pliche del telefono (passo 96).
 *
 * Alice: «fai anche la plicometria così», cioè come le circonferenze appena
 * fatte: quella che si salva sul telefono deve arrivare qui, nella pagina
 * Misure & plicometria, come una sessione vera nello storico e nel grafico.
 *
 * Il canale è quello che c'è già (passo 60): i documenti `checkins/{AAAA-MM-GG}`
 * della sessione anonima del telefono, letti con il codice lungo che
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

import { CHIAVE_CODICE, COLLEZIONE, SOTTO_CHECKIN, leggiDettagli } from "../comune/checkin-telefono.js";
import { leggiDalTelefono, appDiB } from "./checkin-telefono-pc.js?v=b2.59-passo128-audit-dashboard-20261223";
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
  "radice_coscia_dx", "radice_coscia_sx", "caviglia", "polpaccio",
  "polpaccio_dx", "polpaccio_sx"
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


/* v2.27 — sessione PC → dettagli cloud del telefono. Chiavi inverse:
 * circonferenze PC (braccioRil…) → telefono (braccio_rilassato…),
 * pliche PC (petto…) → telefono (pettorale…). Valori fuori scala fuori. */
export const CIRC_PC_TELEFONO = {
  collo: "collo", spalle: "spalle", torace: "torace",
  braccioRil: "braccio_rilassato", braccioCon: "braccio_contratto",
  avambraccio: "avambraccio", polso: "polso", vita: "vita",
  fianchi: "fianchi", glutei: "glutei", coscia: "coscia",
  radiceDx: "radice_coscia_dx", radiceSx: "radice_coscia_sx",
  caviglia: "caviglia", polpacci: "polpaccio"
};
export const PLICHE_PC_TELEFONO = {
  petto: "pettorale", ascella: "ascellare", tricipite: "tricipite",
  subscapolare: "sottoscapolare", addome: "addome",
  soprailiaca: "soprailiaca", coscia: "coscia", bassaSchiena: "bassaSchiena"
};
export function dettagliDaSessionePc(sessione) {
  const s = sessione && typeof sessione === "object" ? sessione : {};
  const data = String(s.data || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return null;
  const circ = {};
  Object.keys(CIRC_PC_TELEFONO).forEach((k) => {
    const v = cm(s.circ && s.circ[k]);
    if (v != null) circ[CIRC_PC_TELEFONO[k]] = v;
  });
  const pliche = {};
  const fontePliche = Object.assign({}, s.pl3 || {}, s.pl7 || {});
  Object.keys(PLICHE_PC_TELEFONO).forEach((k) => {
    const grezzo = fontePliche[k];
    const lista = (Array.isArray(grezzo) ? grezzo : grezzo == null ? [] : [grezzo])
      .map(mm).filter((x) => x != null);
    if (lista.length) pliche[PLICHE_PC_TELEFONO[k]] = lista;
  });
  const pesoNum = Number(s.peso);
  const peso = Number.isFinite(pesoNum) && pesoNum >= 30 && pesoNum <= 250
    ? { data, kg: Math.round(pesoNum * 10) / 10, nota: "dal PC" } : null;
  if (!Object.keys(circ).length && !Object.keys(pliche).length && !peso) return null;
  return { data, circonferenze: circ, pliche, peso };
}

/* Scrittura cloud di una sessione PC: legge il documento del giorno,
 * unisce per sito (i campi non toccati restano), scrive con merge sui
 * soli campi dettagli.* e rilegge per conferma. `soloVuoti` = riempi i
 * buchi senza sovrascrivere valori già nel cloud (archivio locale vecchio). */
export async function salvaSessioneMisureCloud(opz) {
  const o = opz || {};
  const dettagli = dettagliDaSessionePc(o.sessione);
  if (!dettagli) return { ok: false, motivo: "sessione senza misure leggibili" };
  if (!o.db || !o.uid) return { ok: false, motivo: "cloud non collegato" };
  const rif = o.db.collection(COLLEZIONE).doc(String(o.uid)).collection(SOTTO_CHECKIN).doc(dettagli.data);
  const primaSnap = await rif.get();
  const prima = primaSnap && primaSnap.exists ? leggiDettagli(primaSnap.data() || {}) : { esiste: false };
  const unisci = (vecchio, nuovo) => {
    const fuori = Object.assign({}, vecchio && typeof vecchio === "object" ? vecchio : {});
    Object.keys(nuovo || {}).forEach((k) => {
      if (o.soloVuoti && fuori[k] != null) return;
      fuori[k] = nuovo[k];
    });
    return fuori;
  };
  const circ = unisci(prima.circonferenze, dettagli.circonferenze);
  const pliche = unisci(prima.pliche, dettagli.pliche);
  const riga = {
    data: dettagli.data,
    uid: String(o.uid),
    aggiornato: new Date().toISOString(),
    "dettagli.circonferenze": circ,
    "dettagli.pliche": pliche
  };
  if (dettagli.peso && !(o.soloVuoti && prima.peso)) riga["dettagli.peso"] = dettagli.peso;
  await rif.set(riga, { merge: true });
  const dopoSnap = await rif.get();
  const dopo = dopoSnap && dopoSnap.exists ? leggiDettagli(dopoSnap.data() || {}) : { esiste: false };
  const confermaCirc = Object.keys(dettagli.circonferenze).every((k) =>
    o.soloVuoti && prima.circonferenze && prima.circonferenze[k] != null
      ? true : Number(dopo.circonferenze && dopo.circonferenze[k]) === dettagli.circonferenze[k]);
  const confermaPliche = Object.keys(dettagli.pliche).every((k) =>
    o.soloVuoti && prima.pliche && prima.pliche[k] != null
      ? true : JSON.stringify(dopo.pliche && dopo.pliche[k]) === JSON.stringify(dettagli.pliche[k]));
  if (!confermaCirc || !confermaPliche) {
    return { ok: false, motivo: "scritto ma la rilettura non conferma tutte le misure", data: dettagli.data };
  }
  return { ok: true, data: dettagli.data, circonferenze: Object.keys(circ).length, pliche: Object.keys(pliche).length };
}

export async function salvaSessioniMisureCloud(opz) {
  const o = opz || {};
  const esiti = [];
  for (const sessione of o.sessioni || []) {
    try {
      esiti.push(await salvaSessioneMisureCloud({ db: o.db, uid: o.uid, sessione, soloVuoti: o.soloVuoti }));
    } catch (e) {
      esiti.push({ ok: false, motivo: testoErrore(e), data: sessione && sessione.data });
    }
  }
  return {
    ok: esiti.length > 0 && esiti.every((e) => e.ok),
    salvate: esiti.filter((e) => e.ok).length,
    totale: esiti.length,
    esiti
  };
}

/* La riga di stato: dice cosa sta succedendo senza promettere niente. Passo 127
 * — il blocco «registra / importa / storico» non c'è più: la riga vive sotto la
 * tab (`#mv-stato`), vuota e nascosta finché non ha qualcosa da dire, così una
 * tab vuota ha comunque il suo perché. Se il nodo non c'è (prove, pagina
 * vecchia), tace. */
function scriviStato(doc, testo) {
  if (!doc || !doc.querySelector) return false;
  const n = doc.querySelector("#mv-stato") || doc.querySelector("#ms-telefono-stato");
  if (!n) return false;
  n.textContent = testo;
  if (n.removeAttribute) n.removeAttribute("hidden");
  return true;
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
  /* La tab delle Misure c'è se c'è la vista (passo 127: il blocco di prima non
   * c'è più, la vista è il segno che siamo sulla pagina giusta). */
  if (!doc.querySelector("#mv-vivo") && !doc.querySelector("#mv-stato")) return { stato: "assente" };

  const bdm = await attendiBDM(win, o.entroBDM);
  if (!bdm) {
    scriviStato(doc, "La pagina delle Misure non ha finito di caricarsi: ricarica con Ctrl+Shift+R.");
    return { stato: "errore", motivo: "la pagina Misure non è pronta" };
  }

  let codice = "";
  try { codice = String(win.localStorage.getItem(CHIAVE_CODICE) || ""); } catch (e) { codice = ""; }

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
  /* v2.27 — contesto cloud per salvataggi PC + ascolto eventi della pagina.
   * L'archivio locale vecchio riempie solo i buchi nel cloud (soloVuoti):
   * niente sovrascritture di valori già salvati dal telefono. */
  const contestoMisure = { db: app.firestore(), uid: esito.uid };
  if (!win.__bdMisureCloudAgganciato) {
    win.__bdMisureCloudAgganciato = true;
    win.addEventListener("bd-misure-pc-salvate", (ev) => {
      const lista = ev && ev.detail && Array.isArray(ev.detail.sessioni) ? ev.detail.sessioni : [];
      if (!lista.length) return;
      scriviStato(doc, "Misure salvate sul PC: le mando anche nel cloud del telefono…");
      salvaSessioniMisureCloud({ db: contestoMisure.db, uid: contestoMisure.uid, sessioni: lista })
        .then((r) => scriviStato(doc, r.ok
          ? "Misure nel cloud del telefono: " + r.salvate + (r.salvate === 1 ? " sessione confermata" : " sessioni confermate") + " dalla rilettura. Le ritrovi in Corpo › Misure/Pliche."
          : "Misure salvate sul PC, cloud non confermato (" + r.salvate + "/" + r.totale + "): restano nell'archivio locale e riprovo al prossimo salvataggio."))
        .catch((e) => scriviStato(doc, "Misure salvate sul PC, invio cloud non riuscito: " + testoErrore(e) + ". Restano nell'archivio locale."));
    });
  }
  try {
    const locali = (win.BDM.all().sessioni || []).filter((x) => x && x.fonte !== "telefono");
    if (locali.length) {
      const r = await salvaSessioniMisureCloud({ db: contestoMisure.db, uid: contestoMisure.uid, sessioni: locali, soloVuoti: true });
      if (r.salvate) scriviStato(doc, "Archivio Misure del PC collegato al cloud: " + r.salvate + " sessioni locali verificate nel cloud del telefono (senza sovrascrivere i valori del telefono).");
    }
  } catch (e) { /* lo stato sotto dice la lettura; il salvataggio esplicito riproverà */ }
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
  window.BD_MISURE_PC = { agganciaMisure, sessioniPliche, mm, cm, circonferenzeDi, SITI, CHIAVI_CIRC, dettagliDaSessionePc, salvaSessioneMisureCloud, salvaSessioniMisureCloud };
  if (document.querySelector("#mv-vivo")) {
    agganciaMisure({}).catch(() => {});
  }
}

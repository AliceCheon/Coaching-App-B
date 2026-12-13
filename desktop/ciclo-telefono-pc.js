/* Barbell Diva B — il PC legge il ciclo del telefono (passo 97).
 *
 * Alice: la card «Ciclo mestruale» della Dashboard era un riquadro vuoto che
 * diceva «Fase non registrata». Il telefono ora salva la data d'inizio in
 * `checkins/{AAAA-MM-GG}.dettagli.ciclo`, e qui la si rilegge con lo STESSO
 * ponte e lo STESSO codice di 8 caratteri della plicometria, delle pesate e
 * del check-in (`leggiDalTelefono`): nessun secondo accesso al cloud.
 *
 * Giorno e fase non si calcolano qui: vengono da `comune/ciclo.js`, le stesse
 * regole che usa il telefono. Se non c'è una data, la card resta quella di
 * prima («Fase non registrata») e la riga in fondo dice perché.
 *
 * Nessuna scrittura: il PC legge e basta.
 */

import { statoCiclo, normalizza, etichettaFase, testoCiclo, dataBreve, FASI, indiceFase, dataValida } from "../comune/ciclo.js";
import { CHIAVE_CODICE, leggiDettagli } from "../comune/checkin-telefono.js";
import { leggiDalTelefono, appDiB } from "./checkin-telefono-pc.js";
import { attendiSessione, messaggioSessione, puoLeggere, testoErrore } from "./lettura-sicura.js";

/* Quanti documenti si leggono: uno per giorno, e il ciclo si corregge di
 * rado. Lo stesso limite largo delle pesate, così un documento vecchio non
 * resta fuori. */
export const LIMITE_DOCUMENTI = 300;

function giornoISO(d) {
  const x = d instanceof Date ? d : new Date();
  const due = (n) => (n < 10 ? "0" : "") + n;
  return x.getFullYear() + "-" + due(x.getMonth() + 1) + "-" + due(x.getDate());
}

/* Il ciclo dentro i documenti letti: `dettagli.ciclo`, e vince il documento
 * più recente (la data si sposta quando il ciclo arriva prima o dopo, quindi
 * comanda l'ultima correzione). */
export function cicloDaDocumenti(elenco) {
  const trovati = [];
  (elenco || []).forEach((d) => {
    const dato = (d && d.dato) || d || {};
    /* I dettagli si leggono da `leggiDettagli`: trova il ciclo sia con il
     * punto nel nome del campo (`dettagli.ciclo`) sia annidato. */
    const c = leggiDettagli(dato).ciclo;
    const n = normalizza(c);
    if (!n) return;
    const giorno = String(dato.data || dato.giorno || (d && d.id) || "");
    trovati.push({ inizio: n.inizio, durata: n.durata, giornoDocumento: dataValida(giorno) ? giorno : "" });
  });
  if (!trovati.length) return null;
  trovati.sort((a, b) => (a.giornoDocumento < b.giornoDocumento ? 1 : a.giornoDocumento > b.giornoDocumento ? -1 : 0));
  return { inizio: trovati[0].inizio, durata: trovati[0].durata };
}

/* Mostrare/nascondere un pezzo della card.
 *
 * Non basta l'attributo `hidden`: `.ck-vuoto-c` ha `display:flex` nel foglio di
 * stile della pagina, e una regola del foglio batte l'attributo (che vive nel
 * foglio del browser). Per questo la card mostrava insieme «Fase non
 * registrata» e il giorno vero. Qui si mette anche `display` in linea, così
 * quella regola del foglio non può riportare a galla il riquadro. */
function mostra(nodo, si) {
  if (!nodo) return;
  if (si) {
    nodo.removeAttribute("hidden");
    nodo.style.display = "";
  } else {
    nodo.setAttribute("hidden", "");
    nodo.style.display = "none";
  }
}

/* La barra delle fasi si costruisce da FASI: se la regola cambia, la card
 * cambia da sola. Un pezzetto acceso, quello della fase in corso. */
function barraFasi(card, st) {
  const barra = card.querySelector("[data-ciclo-fasi]");
  if (!barra || !card.ownerDocument) return;
  const i = indiceFase(st);
  barra.innerHTML = "";
  FASI.forEach((f, k) => {
    const pezzo = card.ownerDocument.createElement("i");
    const fine = f.a == null ? (st && st.durata ? st.durata : 28) : f.a;
    pezzo.setAttribute("title", f.nome + " · giorni " + f.da + "-" + fine);
    pezzo.setAttribute("style", "flex:1;height:8px;border-radius:4px;border:1px solid var(--linea);background:" +
      (k === i ? "linear-gradient(90deg,#ff4fa3,#a855f7);border:0" : "var(--card-2)"));
    barra.appendChild(pezzo);
  });
}

/* Pittura della card. `motivo` è la frase del perche quando non c'è un ciclo
 * (nessun codice, nessun documento…): la card continua a dire che manca e
 * dice anche cosa fare, invece di zittirsi. */
export function pittaCiclo(doc, salvato, oggi, motivo) {
  const card = doc && doc.querySelector ? doc.querySelector("[data-ciclo-card]") : null;
  if (!card) return { pittato: false };
  const adesso = oggi || giornoISO();
  const n = normalizza(salvato);
  const st = n ? statoCiclo({ inizio: n.inizio, durata: n.durata, oggi: adesso }) : null;
  const valore = card.querySelector("[data-ciclo-valore]");
  const vuoto = card.querySelector("[data-ciclo-vuoto]");
  const pill = card.querySelector("[data-ciclo-giorno]");
  const perche = card.querySelector("[data-ciclo-perche]");
  const haGiorno = !!(st && st.registrato);
  if (!haGiorno) {
    mostra(vuoto, true);
    mostra(valore, false);
    /* La riga in fondo torna a farsi vedere: negli stati vuoti è lei a dire
     * perché (codice, sessione, nessuna data). */
    mostra(card.querySelector("[data-ciclo-nota]"), true);
    if (pill) pill.textContent = "giorno —";
    mostra(pill, false);
    if (perche) {
      perche.textContent = motivo ||
        "Nessuna data d'inizio del ciclo dal telefono: giorno e fase non si calcolano, non si inventano.";
    }
    return { pittato: true, registrato: false };
  }
  mostra(vuoto, false);
  mostra(valore, true);
  mostra(pill, true);
  /* Con i dati letti la riga in fondo non serve: il piede della card dice già
   * da dove vengono e con quale regola. Resta per gli stati vuoti, dove è lei
   * a spiegare perché. */
  mostra(card.querySelector("[data-ciclo-nota]"), false);
  if (pill) pill.textContent = st.prima ? "da iniziare" : "giorno " + st.giorno + (st.oltre ? "" : " di " + st.durata);
  const fase = card.querySelector("[data-ciclo-fase]");
  if (fase) {
    fase.textContent = st.prima ? "Non ancora iniziato"
      : st.oltre ? "Oltre il ciclo dichiarato"
        : (etichettaFase(st) || "Fase non calcolabile");
  }
  const frase = card.querySelector("[data-ciclo-frase]");
  if (frase) frase.textContent = testoCiclo(st);
  const piede = card.querySelector("[data-ciclo-piede]");
  if (piede) {
    const durata = st.durata;
    const inizio = dataBreve(st.inizio);
    piede.textContent = st.oltre || st.prima
      ? "Dal telefono: primo giorno " + inizio + ", ciclo dichiarato di " + durata + " giorni. Se il ciclo è arrivato prima o dopo, sposta il primo giorno dal telefono e qui cambia subito."
      : "Dal telefono: primo giorno " + inizio + ", ciclo dichiarato di " + durata + " giorni · le fasi sono una regola dell'app (1-5 mestruale, 6-13 follicolare, 14 ovulazione, " + (FASI[3].da) + "-" + durata + " luteale).";
  }
  barraFasi(card, st);
  return { pittato: true, registrato: true, giorno: st.giorno, fase: st.fase ? st.fase.nome : null, oltre: st.oltre, prima: st.prima };
}

/* La riga di esito (facoltativa) e il motivo quando non si può leggere. */
function stato(doc, testo) {
  const n = doc && doc.querySelector ? doc.querySelector("[data-ciclo-nota]") : null;
  if (n) n.textContent = testo;
  mostra(n, true);
  return !!n;
}

/* Aggancio: codici, sessione, una lettura sola, poi la card. */
export async function agganciaCicloPC(opz) {
  const o = opz || {};
  const doc = o.documento || (typeof document !== "undefined" ? document : null);
  const win = o.finestra || (typeof window !== "undefined" ? window : null);
  if (!doc || !win) return { stato: "errore", motivo: "pagina non disponibile" };
  if (!doc.querySelector("[data-ciclo-card]")) return { stato: "assente" };

  let codice = "";
  try { codice = String(win.localStorage.getItem(CHIAVE_CODICE) || ""); } catch (e) { codice = ""; }
  if (!codice) {
    pittaCiclo(doc, null, giornoISO(o.adesso), "");
    stato(doc, "La data del ciclo si registra dal telefono (card «Ciclo» della Dashboard). Qui serve il codice di 8 caratteri in Impostazioni › Dati dal telefono.");
    return { stato: "senza-codice" };
  }

  const sdk = o.sdk || win.firebase;
  let app = appDiB(sdk);
  const fine = Date.now() + (Number(o.entro) > 0 ? Number(o.entro) : 20000);
  while ((!app || typeof app.auth !== "function") && Date.now() < fine) {
    await new Promise((r) => setTimeout(r, 250));
    app = appDiB(sdk);
  }
  if (!app || typeof app.auth !== "function") {
    pittaCiclo(doc, null, giornoISO(o.adesso), "");
    stato(doc, "L'app Firebase della pagina non è accesa: ricarica con Ctrl+Shift+R e il ciclo comparirà.");
    return { stato: "errore", motivo: "SDK Firebase non pronto" };
  }
  const primo = await attendiSessione(app.auth(), { entro: Number(o.entro2) > 0 ? Number(o.entro2) : 15000 });
  const utente = primo.utente || null;
  if (!puoLeggere(utente)) {
    const m = messaggioSessione(utente ? "anonimo" : "assente", utente);
    pittaCiclo(doc, null, giornoISO(o.adesso), "");
    stato(doc, "Ciclo dal telefono: " + m.testo);
    return { stato: utente ? "serve-account" : "senza-sessione" };
  }

  let esito;
  try {
    esito = await leggiDalTelefono({ sdk, utente, codice, limite: o.limite || LIMITE_DOCUMENTI, sessioneDecisa: true });
  } catch (e) {
    pittaCiclo(doc, null, giornoISO(o.adesso), "");
    stato(doc, "Ciclo dal telefono: lettura non riuscita — " + testoErrore(e));
    return { stato: "errore", motivo: testoErrore(e) };
  }
  if (!esito || esito.stato === "errore") {
    pittaCiclo(doc, null, giornoISO(o.adesso), "");
    stato(doc, "Ciclo dal telefono: lettura non riuscita — " + ((esito && (esito.motivo || esito.metodo)) || "errore"));
    return { stato: "errore", motivo: (esito && esito.motivo) || "errore" };
  }
  if (esito.stato === "nessun-telefono") {
    pittaCiclo(doc, null, giornoISO(o.adesso), "");
    stato(doc, "Ciclo dal telefono: nessun documento con questo codice — " + (esito.motivo || "controlla il codice in Impostazioni."));
    return { stato: "nessun-telefono", motivo: esito.motivo };
  }

  const salvato = cicloDaDocumenti(esito.elenco || []);
  const dipinto = pittaCiclo(doc, salvato, giornoISO(o.adesso), "Dal telefono non è arrivata nessuna data d'inizio del ciclo: si registra dalla card «Ciclo» della Dashboard del telefono.");
  if (!salvato) {
    stato(doc, "Ciclo dal telefono: i documenti ci sono ma nessuno porta la data d'inizio. Registrala dalla card «Ciclo» del telefono.");
    return { stato: "vuoto", documenti: (esito.elenco || []).length };
  }
  return { stato: "letto", salvato: salvato, dipinto: dipinto };
}

if (typeof document !== "undefined" && typeof window !== "undefined") {
  window.BD_CICLO_PC = { agganciaCicloPC, pittaCiclo, cicloDaDocumenti, LIMITE_DOCUMENTI };
  if (document.querySelector("[data-ciclo-card]")) {
    /* Un secondo giro dopo 8 s: se il primo è passato mentre l'accesso stava
     * ancora partendo, la card si corregge da sola. */
    agganciaCicloPC({}).catch(() => {});
    setTimeout(() => { agganciaCicloPC({}).catch(() => {}); }, 8000);
  }
}

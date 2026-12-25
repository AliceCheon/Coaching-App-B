/* Barbell Diva · telefono — promemoria locali Android (v2.05).
 *
 * Cinque promemoria veri, generati dal telefono (nessun server, nessuna
 * push): check-in giornaliero, dopo pranzo, questionario del lunedì, peso
 * del lunedì, pliche/circonferenze il 1° del mese. Orari Europe/Rome,
 * modificabili e spegnibili uno per uno da Altro › Notifiche.
 *
 * La parte che suona davvero è nativa (NotificheDivaPlugin + AlarmManager
 * in Kotlin): sopravvive a chiusura app e riavvio del telefono. Qui c'è
 * la parte pura (impostazioni, validazione, prossima occorrenza per
 * mostrarla a schermo) e il ponte con la schermata delle impostazioni.
 * Sul web il plugin non c'è: le impostazioni si salvano lo stesso, ma la
 * schermata dichiara che i promemoria suonano solo nell'app Android.
 */

export const CHIAVE_IMPOSTAZIONI = "bd-b.v1.notifiche";
const CHIAVE_PERMESSO_CHIESTO = "bd-b.v1.notifichePermessoChiesto";

/* Le cinque voci: id stabile (lo usa anche il lato nativo), sezione che
 * si apre al tocco, ritmo e orario di partenza chiesti da Alice. */
export const PROMEMORIA = Object.freeze([
  Object.freeze({ id: "checkin", titolo: "Check-in giornaliero", dettaglio: "I 5 segnali di oggi, in Dashboard", sezione: "casa", ritmo: "giornaliero", ora: "11:00" }),
  Object.freeze({ id: "dopoPranzo", titolo: "Dopo pranzo", dettaglio: "Come ti senti dopo mangiato, in Alimentazione", sezione: "alimentazione", ritmo: "giornaliero", ora: "14:30" }),
  Object.freeze({ id: "questionario", titolo: "Questionario settimanale", dettaglio: "Ogni lunedì, in Altro › Questionario", sezione: "questionario", ritmo: "lunedi", ora: "12:00" }),
  Object.freeze({ id: "peso", titolo: "Peso del lunedì", dettaglio: "La pesata della settimana, in Corpo", sezione: "corpo", ritmo: "lunedi", ora: "11:00" }),
  Object.freeze({ id: "misure", titolo: "Pliche e circonferenze", dettaglio: "Il 1° del mese, in Corpo › Pliche", sezione: "pliche", ritmo: "primoDelMese", ora: "11:00" })
]);

export function impostazioniPredefinite() {
  const out = {};
  PROMEMORIA.forEach((p) => { out[p.id] = { acceso: true, ora: p.ora }; });
  return out;
}

function oraValida(ora, ripiego) {
  const m = String(ora || "").match(/^([01]\d|2[0-3]):([0-5]\d)$/);
  return m ? m[1] + ":" + m[2] : ripiego;
}

/* Qualunque cosa arrivi da memoria/plugin torna in forma sana: voci note,
 * orari validi, acceso solo se non è esplicitamente spento. */
export function normalizzaImpostazioni(grezze) {
  const g = grezze && typeof grezze === "object" ? grezze : {};
  const out = {};
  PROMEMORIA.forEach((p) => {
    const v = g[p.id] && typeof g[p.id] === "object" ? g[p.id] : {};
    out[p.id] = { acceso: v.acceso !== false, ora: oraValida(v.ora, p.ora) };
  });
  return out;
}

/* La prossima occorrenza (per mostrarla in schermata; quella che suona la
 * calcola il lato nativo in Europe/Rome). `adesso` è iniettabile per le
 * prove. Ritorna null se la voce è spenta o sconosciuta. */
export function prossimaOccorrenza(id, impostazioni, adesso) {
  const voce = PROMEMORIA.filter((p) => p.id === id)[0];
  if (!voce) return null;
  const imp = normalizzaImpostazioni(impostazioni)[id];
  if (!imp.acceso) return null;
  const ora = Number(imp.ora.slice(0, 2));
  const minuti = Number(imp.ora.slice(3, 5));
  const base = adesso instanceof Date && !Number.isNaN(adesso.getTime()) ? new Date(adesso.getTime()) : new Date();
  const candidata = new Date(base.getFullYear(), base.getMonth(), base.getDate(), ora, minuti, 0, 0);
  if (voce.ritmo === "giornaliero") {
    if (candidata <= base) candidata.setDate(candidata.getDate() + 1);
    return candidata;
  }
  if (voce.ritmo === "lunedi") {
    /* getDay(): lunedì = 1 */
    let avanti = (8 - candidata.getDay()) % 7;
    if (avanti === 0 && candidata <= base) avanti = 7;
    candidata.setDate(candidata.getDate() + avanti);
    return candidata;
  }
  /* primoDelMese */
  candidata.setDate(1);
  if (candidata <= base) candidata.setMonth(candidata.getMonth() + 1, 1);
  return candidata;
}

export function testoProssima(id, impostazioni, adesso) {
  const quando = prossimaOccorrenza(id, impostazioni, adesso);
  if (!quando) return "spento";
  const giorni = ["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"];
  const mesi = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];
  const due = (n) => (n < 10 ? "0" : "") + n;
  const base = adesso instanceof Date ? adesso : new Date();
  const stessoGiorno = quando.getFullYear() === base.getFullYear() &&
    quando.getMonth() === base.getMonth() && quando.getDate() === base.getDate();
  const domani = new Date(base.getFullYear(), base.getMonth(), base.getDate() + 1);
  const eDomani = quando.getFullYear() === domani.getFullYear() &&
    quando.getMonth() === domani.getMonth() && quando.getDate() === domani.getDate();
  const giorno = stessoGiorno ? "oggi" : eDomani ? "domani"
    : giorni[quando.getDay()] + " " + quando.getDate() + " " + mesi[quando.getMonth()];
  return "prossimo: " + giorno + " alle " + due(quando.getHours()) + ":" + due(quando.getMinutes());
}

/* --- ponte col telefono vero -------------------------------------------- */

function plugin(win) {
  const cap = win && win.Capacitor;
  return (cap && cap.Plugins && cap.Plugins.NotificheDiva) || null;
}

function memoria(win) {
  try { return win && win.localStorage ? win.localStorage : null; } catch (e) { return null; }
}

export function leggiImpostazioni(win) {
  const store = memoria(win || (typeof window !== "undefined" ? window : null));
  try {
    const grezze = store ? store.getItem(CHIAVE_IMPOSTAZIONI) : null;
    return normalizzaImpostazioni(grezze ? JSON.parse(grezze) : null);
  } catch (e) {
    return impostazioniPredefinite();
  }
}

/* Salva qui e, nell'app Android, passa tutto al lato nativo che riprogramma
 * gli allarmi. Ritorna lo stato nativo se c'è (permesso, orari precisi). */
export async function salvaImpostazioni(impostazioni, win) {
  const w = win || (typeof window !== "undefined" ? window : null);
  const sane = normalizzaImpostazioni(impostazioni);
  const store = memoria(w);
  try { if (store) store.setItem(CHIAVE_IMPOSTAZIONI, JSON.stringify(sane)); } catch (e) { /* resta in memoria */ }
  const nativo = plugin(w);
  if (!nativo || typeof nativo.salvaImpostazioni !== "function") return { nativo: false, impostazioni: sane };
  const stato = await nativo.salvaImpostazioni({ impostazioni: sane });
  return Object.assign({ nativo: true, impostazioni: sane }, stato || {});
}

export async function statoNotifiche(win) {
  const w = win || (typeof window !== "undefined" ? window : null);
  const nativo = plugin(w);
  if (!nativo || typeof nativo.stato !== "function") return { nativo: false };
  const stato = await nativo.stato();
  return Object.assign({ nativo: true }, stato || {});
}

/* Al tocco sulla notifica il lato nativo lascia qui la sezione da aprire:
 * la si consuma una volta e si naviga. Chiamata all'avvio e a ogni ritorno
 * in primo piano (app già aperta dietro la notifica). */
export async function apriSezioneInAttesa(win) {
  const w = win || (typeof window !== "undefined" ? window : null);
  const nativo = plugin(w);
  if (!w || !nativo || typeof nativo.sezioneInAttesa !== "function") return null;
  try {
    const esito = await nativo.sezioneInAttesa();
    const sezione = esito && esito.sezione ? String(esito.sezione) : "";
    const note = PROMEMORIA.map((p) => p.sezione);
    if (sezione && note.indexOf(sezione) >= 0 && w.BD_TELEFONO && typeof w.BD_TELEFONO.vai === "function") {
      w.BD_TELEFONO.vai(sezione);
      return sezione;
    }
  } catch (e) { /* nessuna sezione in attesa: si resta dove si è */ }
  return null;
}

/* --- schermata Altro › Notifiche ---------------------------------------- */

function rigaStatoPermesso(stato) {
  if (!stato || !stato.nativo) {
    return "Sei nella versione web: i promemoria suonano solo nell'app Android. " +
      "Qui puoi già scegliere orari e voci: nell'app li ritrovi uguali.";
  }
  if (!stato.permesso || stato.notificheAttive === false) {
    return "Notifiche bloccate da Android/Samsung: senza permesso i promemoria non possono suonare. " +
      "Premi «Consenti le notifiche» o apri le impostazioni qui sotto.";
  }
  if (typeof stato.canaleImportanza === "number" && stato.canaleImportanza >= 0 && stato.canaleImportanza < 3) {
    return "Il canale «Promemoria della Diva» è silenzioso o bloccato in Samsung: apri le impostazioni notifiche e mettilo su Avvisi/sonoro.";
  }
  if (stato.nonDisturbare) {
    return "Non disturbare / Modalità Samsung attiva: può silenziare i promemoria anche con permesso e canale ok. " +
      "Controlla la tendina e Impostazioni › Modalità e routine / Non disturbare, e le notifiche sulla schermata cover.";
  }
  if (!stato.orariPrecisi) {
    return "Permesso dato, ma orari precisi non consentiti: Samsung può ritardare o saltare i promemoria. Premi «Consenti orari precisi in Android».";
  }
  if (stato.batteriaLibera === false) {
    return "Permesso e orari precisi ok, ma la batteria Samsung può fermare l'app: controlla «Batteria» e metti Barbell Diva su Non limitata.";
  }
  return "Controlli base ok. Samsung può comunque mettere l'app in sospensione: se arriva solo aprendo, fai la prova a telefono chiuso qui sotto.";
}

export async function montaNotifiche(opz) {
  const o = opz || {};
  const win = o.finestra || (typeof window !== "undefined" ? window : null);
  const doc = o.documento || (win && win.document) || null;
  if (!win || !doc) return null;
  const piazza = doc.querySelector("[data-notifiche]");
  if (!piazza) return null;

  let impostazioni = leggiImpostazioni(win);
  const statoEl = piazza.querySelector("[data-notifiche-stato]");
  const permessoBtn = piazza.querySelector("[data-notifiche-permesso]");
  const precisiBtn = piazza.querySelector("[data-notifiche-precisi]");
  const diagnosiEl = piazza.querySelector("[data-notifiche-diagnosi]");

  const dipingiProssime = () => {
    PROMEMORIA.forEach((p) => {
      const el = piazza.querySelector('[data-notifica-prossima="' + p.id + '"]');
      if (el) el.textContent = testoProssima(p.id, impostazioni, new Date());
      const interruttore = piazza.querySelector('[data-notifica-acceso="' + p.id + '"]');
      if (interruttore) {
        interruttore.classList.toggle("on", !!impostazioni[p.id].acceso);
        interruttore.setAttribute("aria-checked", impostazioni[p.id].acceso ? "true" : "false");
      }
      const campo = piazza.querySelector('[data-notifica-ora="' + p.id + '"]');
      if (campo && campo.value !== impostazioni[p.id].ora) campo.value = impostazioni[p.id].ora;
    });
  };

  const dipingiStato = async () => {
    const stato = await statoNotifiche(win).catch(() => ({ nativo: false }));
    if (statoEl) statoEl.textContent = rigaStatoPermesso(stato);
    if (permessoBtn) permessoBtn.hidden = !stato.nativo || !!stato.permesso;
    if (precisiBtn) precisiBtn.hidden = !stato.nativo || !!stato.orariPrecisi;
    if (diagnosiEl) {
      if (!stato.nativo) diagnosiEl.textContent = "Diagnosi disponibile nell'app Android.";
      else {
        /* Diagnosi in parole semplici: una riga per controllo, con
         * l'esito vero per promemoria. Niente codici tecnici: se una
         * cosa blocca, si legge cosa toccare. */
        const quandoTesto = (ms) => ms ? new Date(ms).toLocaleString("it-IT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "mai";
        const righe = [
          (stato.permesso && stato.notificheAttive !== false ? "✓" : "⚠") + " Permesso notifiche: " +
            (stato.permesso && stato.notificheAttive !== false ? "sì" : "bloccato — premi «Consenti le notifiche»"),
          (stato.orariPrecisi ? "✓" : "⚠") + " Orari precisi: " +
            (stato.orariPrecisi ? "consentiti" : "da consentire — senza, Samsung può rimandare il promemoria finché apri l'app"),
          (stato.batteriaLibera ? "✓" : "⚠") + " Batteria Samsung: " +
            (stato.batteriaLibera ? "non limitata" : "può fermare l'app — metti Barbell Diva su Non limitata"),
          (stato.canaleImportanza >= 3 ? "✓" : "⚠") + " Canale sonoro/cover: " +
            (stato.canaleImportanza >= 3 ? "avvisi" : "silenzioso o bloccato — apri impostazioni notifiche"),
          (stato.nonDisturbare ? "⚠" : "✓") + " Non disturbare/Modalità: " +
            (stato.nonDisturbare ? "ATTIVO, può silenziare" : "spento")
        ];
        PROMEMORIA.forEach((voce) => {
          const prossimo = stato.prossimi && stato.prossimi[voce.id] ? stato.prossimi[voce.id] : 0;
          const ultimo = stato.ultimi && stato.ultimi[voce.id] ? stato.ultimi[voce.id] : null;
          righe.push(voce.titolo + " — prossimo vero: " +
            (prossimo ? quandoTesto(prossimo) : "nessun allarme") +
            " · ultimo: " + (ultimo && ultimo.esito ? ultimo.esito + " (" + quandoTesto(ultimo.quando) + ")" : "mai registrato"));
        });
        if (stato.ultimoEvento) righe.push("Ultimo evento: " + stato.ultimoEvento);
        if (stato.ultimoProvaVeraEsito) {
          righe.push("Prova vera check-in: " + stato.ultimoProvaVeraEsito + " (" + quandoTesto(stato.ultimoProvaVeraQuando) + ")");
        }
        diagnosiEl.textContent = righe.join("\n");
      }
    }
    return stato;
  };

  const salva = async () => {
    dipingiProssime();
    await salvaImpostazioni(impostazioni, win).catch(() => {});
    await dipingiStato();
  };

  if (piazza.dataset.pronto !== "1") {
    piazza.dataset.pronto = "1";
    piazza.addEventListener("click", async (ev) => {
      const t = ev.target;
      const interruttore = t && t.closest ? t.closest("[data-notifica-acceso]") : null;
      if (interruttore) {
        const id = interruttore.getAttribute("data-notifica-acceso");
        if (impostazioni[id]) {
          impostazioni[id].acceso = !impostazioni[id].acceso;
          await salva();
        }
        return;
      }
      if (t && t.closest && t.closest("[data-notifiche-permesso]")) {
        const nativo = plugin(win);
        if (nativo && typeof nativo.richiediPermesso === "function") {
          await nativo.richiediPermesso().catch(() => {});
          await salva();
        }
        return;
      }
      if (t && t.closest && t.closest("[data-notifiche-precisi]")) {
        const nativo = plugin(win);
        if (nativo && typeof nativo.apriImpostazioniPrecisi === "function") {
          await nativo.apriImpostazioniPrecisi().catch(() => {});
        }
        return;
      }
      const nativo = plugin(win);
      if (t && t.closest && t.closest("[data-notifiche-prova]")) {
        if (nativo && typeof nativo.provaOra === "function") {
          const esito = await nativo.provaOra().catch(() => null);
          if (diagnosiEl) diagnosiEl.textContent = esito && esito.mostrata
            ? "Prova inviata: guarda la tendina delle notifiche 💜"
            : "Prova bloccata: controlla permesso/notifiche Samsung qui sopra.";
          await dipingiStato();
        } else if (diagnosiEl) diagnosiEl.textContent = "Prova disponibile solo nell'app Android aggiornata.";
        return;
      }
      if (t && t.closest && t.closest("[data-notifiche-prova-minuto]")) {
        if (nativo && typeof nativo.provaTraUnMinuto === "function") {
          await nativo.provaTraUnMinuto().catch(() => {});
          if (diagnosiEl) diagnosiEl.textContent = "Prova programmata tra 1 minuto: chiudi l'app e aspetta 🔔";
        } else if (diagnosiEl) diagnosiEl.textContent = "Prova disponibile solo nell'app Android aggiornata.";
        return;
      }
      if (t && t.closest && t.closest("[data-notifiche-prova-vera]")) {
        if (nativo && typeof nativo.provaVera === "function") {
          await nativo.provaVera({ id: "checkin" }).catch(() => {});
          if (diagnosiEl) diagnosiEl.textContent = "Prova VERA del check-in programmata tra 2 minuti: chiudi l'app e aspetta. L'allarme vero delle 11:00 resta intatto 🔔";
          await dipingiStato();
        } else if (diagnosiEl) diagnosiEl.textContent = "Prova vera disponibile solo nell'app Android aggiornata (v2.37).";
        return;
      }
      if (t && t.closest && t.closest("[data-notifiche-impostazioni]")) {
        if (nativo && typeof nativo.apriImpostazioniNotifiche === "function") await nativo.apriImpostazioniNotifiche().catch(() => {});
        return;
      }
      if (t && t.closest && t.closest("[data-notifiche-batteria]")) {
        if (nativo && typeof nativo.apriImpostazioniBatteria === "function") await nativo.apriImpostazioniBatteria().catch(() => {});
      }
    });
    piazza.addEventListener("change", async (ev) => {
      const campo = ev.target;
      const id = campo && campo.getAttribute ? campo.getAttribute("data-notifica-ora") : null;
      if (id && impostazioni[id]) {
        impostazioni[id].ora = oraValida(campo.value, impostazioni[id].ora);
        await salva();
      }
    });
    /* v2.37: ritorno dalle impostazioni Samsung (batteria/permessi/
     * Non disturbare): risalva, riprogramma gli allarmi veri, recupera
     * un eventuale perso di oggi e ridipinge la diagnosi vera. */
    if (doc.addEventListener) {
      doc.addEventListener("visibilitychange", async () => {
        if (doc.hidden) return;
        impostazioni = leggiImpostazioni(win);
        await salva();
      });
    }
  }

  dipingiProssime();
  await salva();
  return { impostazioni };
}

/* Avvio: programma i promemoria con le impostazioni salvate (anche dopo un
 * aggiornamento dell'app), chiede il permesso una sola volta se manca, e
 * apre la sezione se si arriva dal tocco su una notifica. */
export async function avviaNotifiche(win) {
  const w = win || (typeof window !== "undefined" ? window : null);
  if (!w) return null;
  const nativo = plugin(w);
  if (!nativo) return { nativo: false };
  const impostazioni = leggiImpostazioni(w);
  let stato = await salvaImpostazioni(impostazioni, w).catch(() => ({ nativo: true }));
  const store = memoria(w);
  let giaChiesto = false;
  try { giaChiesto = !!(store && store.getItem(CHIAVE_PERMESSO_CHIESTO)); } catch (e) { giaChiesto = false; }
  if (stato && stato.permesso === false && !giaChiesto && typeof nativo.richiediPermesso === "function") {
    try { if (store) store.setItem(CHIAVE_PERMESSO_CHIESTO, "1"); } catch (e) { /* si riprova dalle impostazioni */ }
    stato = await nativo.richiediPermesso().catch(() => stato);
    await salvaImpostazioni(impostazioni, w).catch(() => {});
  }
  await apriSezioneInAttesa(w);
  if (w.document && !w.__bdNotificheAscolto) {
    w.__bdNotificheAscolto = true;
    w.document.addEventListener("visibilitychange", async () => {
      if (w.document.hidden) return;
      /* v2.37: a ogni ritorno visibile si riarmano gli allarmi veri
       * (copre cambio batteria/permessi in Samsung) e si recupera un
       * promemoria perso oggi entro 3 ore, una tantum. */
      await salvaImpostazioni(leggiImpostazioni(w), w).catch(() => {});
      await apriSezioneInAttesa(w);
    });
  }
  return stato;
}

if (typeof window !== "undefined") {
  window.BD_NOTIFICHE = {
    PROMEMORIA, montaNotifiche, avviaNotifiche, apriSezioneInAttesa,
    leggiImpostazioni, salvaImpostazioni, prossimaOccorrenza, testoProssima
  };
  /* Il plugin nativo arriva con Capacitor: si aspetta un attimo senza
   * bloccare l'avvio; sul web non arriva mai e non succede niente. */
  let giri = 0;
  const attesa = setInterval(() => {
    giri += 1;
    if (plugin(window)) {
      clearInterval(attesa);
      avviaNotifiche(window).catch(() => {});
    } else if (giri > 30) clearInterval(attesa);
  }, 200);
}

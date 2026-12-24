/* Barbell Diva B — ponte Health Connect per l'app Android (Capacitor).
 * Sul web il plugin non esiste: fallback onesto, inserimento a mano resta.
 * Nell'APK il plugin nativo HealthConnectDiva legge solo, con permesso
 * di Alice, passi/sonno/battito a riposo/peso aggregati del giorno e li
 * restituisce qui; la scrittura usa gli stessi dettagli check-in esistenti.
 *
 * v2.19 — import automatico (solo app Android, mai sul web):
 *  - all'apertura dell'app (ritardato, senza disturbare splash/login),
 *  - entrando in Altro (dove vive la card Salute e Garmin),
 *  - a fine workout, appena la seduta è salvata (così durata/calorie/
 *    battito Garmin si agganciano subito alla seduta nel Logbook).
 * Anti-ripetizione: un solo import alla volta; apertura al massimo ogni
 * 15 minuti, Altro ogni 2 minuti, fine workout sempre (è il momento in
 * cui i dati Garmin servono). Idempotenza: i valori vanno sempre nello
 * stesso documento del giorno con merge e l'aggancio Garmin sulla stessa
 * seduta; se l'impronta dei valori è identica all'ultimo import riuscito
 * non si riscrive niente. L'automatico è silenzioso: se i permessi Health
 * Connect non sono ancora concessi NON fa comparire il popup dei permessi
 * a sorpresa, lo scrive nello stato e il pulsante manuale resta il modo
 * per concederli (e il fallback per forzare un import). */

function numero(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function dettagliDaHealthConnect(dati, giorno) {
  const d = dati || {};
  const dettagli = {};
  const salute = { fonte: "Health Connect (Garmin)", importatoIl: new Date().toISOString() };
  const passi = numero(d.passi);
  if (passi != null && Number.isInteger(passi) && passi >= 0 && passi <= 200000) {
    dettagli.passi = passi; salute.passi = passi;
  }
  const ore = numero(d.oreSonno);
  if (ore != null && ore > 0 && ore <= 24) {
    dettagli.oreSonno = Math.round(ore * 100) / 100; salute.oreSonno = dettagli.oreSonno;
  }
  const battito = numero(d.battitoRiposo);
  if (battito != null && battito >= 25 && battito <= 220) {
    dettagli.battitoRiposo = Math.round(battito); salute.battitoRiposo = dettagli.battitoRiposo;
  }
  const nomeFonte = (pkg) => /fitdays|icomon/i.test(String(pkg || "")) ? "Fitdays via Health Connect"
    : /garmin/i.test(String(pkg || "")) ? "Garmin via Health Connect" : "Health Connect";
  const peso = numero(d.pesoKg);
  if (peso != null && peso >= 25 && peso <= 350) {
    const kg = Math.round(peso * 10) / 10;
    dettagli.peso = { data: giorno, kg, nota: "da " + nomeFonte(d.pesoFonte) };
    salute.pesoKg = kg; salute.pesoFonte = nomeFonte(d.pesoFonte);
    if (d.pesoOra) salute.pesoOra = String(d.pesoOra);
  }
  /* v2.28 — composizione corporea Fitdays (se Fitdays l'ha scritta in
   * Health Connect e Alice ha concesso i permessi a Barbell Diva):
   * grasso %, massa magra, acqua, massa ossea, BMR. Solo valori veri
   * nei range plausibili; il resto resta assente, mai inventato.
   * Le circonferenze del metro Fitdays NON hanno un tipo Health Connect:
   * non possono passare da qui (vedi Corpo › Misure). */
  const c = d.composizione && typeof d.composizione === "object" ? d.composizione : null;
  let composizione = null;
  if (c) {
    composizione = { data: giorno, fonte: nomeFonte(c.fonte) };
    const campo = (chiave, v, min, max, dec) => {
      const n = numero(v);
      if (n != null && n >= min && n <= max) composizione[chiave] = Math.round(n * dec) / dec;
    };
    campo("grassoPercentuale", c.grassoPercentuale, 2, 70, 10);
    campo("massaMagraKg", c.massaMagraKg, 20, 150, 10);
    campo("acquaKg", c.acquaKg, 10, 100, 10);
    campo("massaOsseaKg", c.massaOsseaKg, 0.5, 10, 10);
    campo("bmrKcal", c.bmrKcal, 500, 4000, 1);
    if (c.ora) composizione.ora = String(c.ora);
    if (Object.keys(composizione).length > 2) { dettagli.composizione = composizione; salute.composizione = composizione; }
    else composizione = null;
  }
  const g = d.allenamentoGarmin && typeof d.allenamentoGarmin === "object" ? d.allenamentoGarmin : null;
  let garmin = null;
  if (g) {
    garmin = { fonte: "Garmin via Health Connect" };
    const dur = numero(g.durataMinuti); if (dur != null && dur > 0 && dur <= 1440) garmin.durataMinuti = Math.round(dur);
    const cal = numero(g.calorieAttive); if (cal != null && cal >= 0 && cal <= 10000) garmin.calorieAttive = Math.round(cal);
    const bm = numero(g.battitoMedio); if (bm != null && bm >= 25 && bm <= 240) garmin.battitoMedio = Math.round(bm);
    const bx = numero(g.battitoMax); if (bx != null && bx >= 25 && bx <= 240) garmin.battitoMax = Math.round(bx);
    if (g.inizio) garmin.inizio = String(g.inizio);
    if (g.fine) garmin.fine = String(g.fine);
    if (g.titolo) garmin.titolo = String(g.titolo);
    if (Object.keys(garmin).length > 1) { dettagli.garminAllenamento = garmin; salute.garminAllenamento = garmin; }
    else garmin = null;
  }
  const mancanti = [];
  if (dettagli.passi == null) mancanti.push("passi");
  if (dettagli.oreSonno == null) mancanti.push("sonno");
  if (dettagli.battitoRiposo == null) mancanti.push("battito a riposo");
  if (!garmin) mancanti.push("allenamento Garmin (durata/calorie/battito)");
  if (!dettagli.peso) mancanti.push("peso Fitdays");
  if (!composizione) mancanti.push("composizione corporea Fitdays");
  if (!Object.keys(dettagli).length) return { errore: "Health Connect non ha dati per questo giorno (" + mancanti.join(", ") + "): apri Garmin Connect, sincronizza il Venu 3S e riprova. Se hai appena dato i permessi, Garmin scrive i dati nuovi da ora in poi.", mancanti };
  dettagli.salute = salute;
  return { giorno, dettagli, garmin, composizione, mancanti };
}

export function pluginHealthConnect(win) {
  const w = win || (typeof window !== "undefined" ? window : null);
  const cap = w && w.Capacitor;
  if (!cap || typeof cap.isNativePlatform !== "function" || !cap.isNativePlatform()) return null;
  return (cap.Plugins && cap.Plugins.HealthConnectDiva) || null;
}

/* --- stato persistito dell'import automatico (anti-ripetizione) --------- */
export const CHIAVE_HEALTH_AUTO = "bd-b.v1.healthAuto";
export const INTERVALLI_AUTO_MS = { apertura: 15 * 60 * 1000, altro: 2 * 60 * 1000, logbook: 2 * 60 * 1000, "fine-workout": 0 };
/* Recupero Garmin sedute recenti: finestra e anti-ripetizione per giorno. */
export const GIORNI_RECUPERO_GARMIN = 14;
export const RIPROVA_GIORNO_GARMIN_MS = 30 * 60 * 1000;

function archivioDi(opz, win) {
  if (opz && opz.archivio) return opz.archivio;
  try { return (win && win.localStorage) || null; } catch (e) { return null; }
}
function leggiStatoAuto(archivio) {
  try {
    const grezzo = archivio && archivio.getItem(CHIAVE_HEALTH_AUTO);
    const s = grezzo ? JSON.parse(grezzo) : null;
    return s && typeof s === "object" ? s : {};
  } catch (e) { return {}; }
}
function scriviStatoAuto(archivio, patch) {
  const s = Object.assign(leggiStatoAuto(archivio), patch);
  try { if (archivio) archivio.setItem(CHIAVE_HEALTH_AUTO, JSON.stringify(s)); } catch (e) { /* memoria piena: l'import resta valido */ }
  return s;
}
/* Riga onesta per la card in Altro: cosa è successo l'ultima volta, quando. */
export function statoImportAutomatico(opz) {
  const o = opz || {};
  const win = o.finestra || (typeof window !== "undefined" ? window : null);
  const s = leggiStatoAuto(archivioDi(o, win));
  if (!s.ultimoTesto) return "Import automatico attivo nell'app Android: all'apertura, in Altro e a fine workout. Se i permessi Health Connect mancano, apri «Se qualcosa non va» qui sotto e premi una volta «Importa da Health Connect».";
  return "Ultimo import automatico" + (s.ultimaOra ? " · " + s.ultimaOra : "") + ": " + s.ultimoTesto;
}

function stato(doc, testo) {
  if (!doc || !doc.querySelector) return;
  for (const sel of ['[data-dettagli-stato="salute"]', "[data-health-auto-stato]", "[data-garmin-auto-stato]"]) {
    const n = doc.querySelector(sel);
    if (n) n.textContent = testo;
  }
}
function oraTesto(adesso) {
  const d = new Date(adesso);
  return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
}
/* Impronta dei valori (senza l'istante di import): stessa impronta = stessi
 * numeri già salvati, niente da riscrivere e nessun duplicato. */
function improntaDi(letto) {
  const d = letto.dettagli || {};
  return JSON.stringify({
    giorno: letto.giorno,
    passi: d.passi ?? null, oreSonno: d.oreSonno ?? null,
    battitoRiposo: d.battitoRiposo ?? null,
    pesoKg: (d.peso && d.peso.kg) ?? null,
    composizione: d.composizione || null,
    garmin: letto.garmin || null
  });
}

/* --- recupero Garmin delle sedute recenti --------------------------------
 * Se il Venu sincronizza in ritardo, l'import del solo giorno corrente
 * lascia le sedute dei giorni prima senza durata/kcal/battito per sempre.
 * All'apertura, in Logbook e in Altro si ricontrollano le sedute degli
 * ultimi 14 giorni senza Garmin completo e si aggancia l'allenamento
 * Garmin di quel giorno (solo numeri veri da Health Connect, mai
 * inventati; se quel giorno non c'e' nessun allenamento Garmin, la
 * seduta resta com'e'). Una sola seduta per giorno: match per
 * sovrapposizione/vicinanza degli orari quando ci sono, altrimenti la
 * piu' recente completata. Idempotente: valori gia' agganciati non si
 * riscrivono e lo stesso giorno non si riprova prima di 30 minuti. */
function giornoLocaleISO(adesso) {
  return new Date(adesso).toLocaleDateString("sv-SE");
}
function spostaGiornoISO(giorno, delta) {
  const p = String(giorno).split("-").map(Number);
  const d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + delta));
  return d.toISOString().slice(0, 10);
}
function garminCompleto(g) {
  return !!(g && typeof g === "object" && numero(g.durataMinuti) > 0
    && numero(g.calorieAttive) != null && numero(g.battitoMedio) > 0);
}
function istanteMs(v) {
  if (!v) return null;
  const t = new Date(v).getTime();
  return Number.isFinite(t) ? t : null;
}
/* La seduta del giorno a cui agganciare l'allenamento Garmin: una sola. */
export function scegliSedutaPerGarmin(docs, garmin) {
  const elenco = (Array.isArray(docs) ? docs : []).filter(Boolean);
  if (!elenco.length) return null;
  if (elenco.length === 1) return elenco[0];
  const gInizio = istanteMs(garmin && garmin.inizio);
  const gFine = istanteMs(garmin && garmin.fine);
  const punteggio = (doc) => {
    const d = (doc && doc.dati) || {};
    const inizio = istanteMs(d.inizio || (d.garmin && d.garmin.inizio));
    const fine = istanteMs(d.fine || (d.garmin && d.garmin.fine));
    const completata = istanteMs(d.completedAt || d.completataIl);
    if (gInizio != null && gFine != null && inizio != null && fine != null
      && inizio <= gFine && fine >= gInizio) return Math.abs(inizio - gInizio);
    const riferimento = gInizio != null ? gInizio : gFine;
    const suo = inizio != null ? inizio : completata;
    if (riferimento != null && suo != null) return 86400000 + Math.abs(suo - riferimento);
    return 2 * 86400000 - (completata || 0) / 1000;
  };
  return elenco.slice().sort((a, b) => punteggio(a) - punteggio(b))[0];
}
/* Patch di aggancio, o null se gli stessi valori sono gia' sulla seduta.
 * Durata solo dal Garmin: senza durata Garmin non si scrive nessun null
 * sopra una durata esistente. */
export function patchGarminSeduta(datiSeduta, garmin) {
  if (!garmin) return null;
  const d = datiSeduta || {};
  const esistente = d.garmin && typeof d.garmin === "object" ? d.garmin : {};
  const unito = Object.assign({}, esistente);
  Object.keys(garmin).forEach((k) => { if (garmin[k] != null) unito[k] = garmin[k]; });
  const giaUguale = Object.keys(garmin).every((k) => garmin[k] == null || esistente[k] === garmin[k])
    && (unito.durataMinuti == null || Number(d.durataMinuti) === unito.durataMinuti);
  if (giaUguale && Object.keys(esistente).length) return null;
  const patch = { garmin: unito };
  if (unito.durataMinuti > 0) {
    patch.durataMinuti = unito.durataMinuti;
    patch.totalDurationSeconds = unito.durataMinuti * 60;
  }
  return patch;
}
function sedutaValidaPerRecupero(d) {
  if (!d || typeof d !== "object") return false;
  const giorno = String(d.data || d.date || d.giorno || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(giorno)) return false;
  const stato = String(d.status || d.stato || "").toLowerCase();
  if (["draft", "bozza", "planned", "cancelled", "canceled", "annullata"].indexOf(stato) >= 0) return false;
  const cancellata = String(d.deletedAt || d.cancellataIl || "");
  const completata = String(d.completedAt || d.completataIl || "");
  if (cancellata && !(completata && completata > cancellata)) return false;
  return true;
}

export async function recuperaGarminSeduteRecenti(opz) {
  const o = opz || {};
  const win = o.finestra || (typeof window !== "undefined" ? window : null);
  const adesso = typeof o.adesso === "number" ? o.adesso : Date.now();
  const motivo = o.motivo || "apertura";
  const archivio = archivioDi(o, win);
  const plugin = o.plugin || pluginHealthConnect(win);
  if (!plugin || typeof plugin.leggiGiorno !== "function") return { ok: false, saltato: true, motivo: "solo app Android" };
  const prima = leggiStatoAuto(archivio);
  const intervallo = INTERVALLI_AUTO_MS[motivo] ?? INTERVALLI_AUTO_MS.apertura;
  if (!o.forza && intervallo > 0 && prima.recuperoUltimoTentativo
    && adesso - prima.recuperoUltimoTentativo < intervallo) {
    return { ok: false, saltato: true, motivo: "recupero Garmin gia' provato da poco" };
  }
  try {
    let c = o.collegamento || null;
    if (!c) {
      const B = win && win.BD_SYNC;
      if (!B || typeof B.collega !== "function") return { ok: false, saltato: true, motivo: "cloud non collegato" };
      c = await B.collega(win.firebase, win.BD_B);
    }
    let q = c.db.collection("seduteTelefono").doc(String(c.uid)).collection("sedute");
    if (!q || typeof q.get !== "function") return { ok: false, saltato: true, motivo: "sedute non leggibili" };
    if (typeof q.orderBy === "function") q = q.orderBy("data", "desc");
    if (typeof q.limit === "function") q = q.limit(80);
    const snap = await q.get();
    const oggi = o.oggi || giornoLocaleISO(adesso);
    const dal = spostaGiornoISO(oggi, -(GIORNI_RECUPERO_GARMIN - 1));
    const perGiorno = {};
    ((snap && snap.docs) || []).forEach((doc) => {
      const dati = doc && typeof doc.data === "function" ? doc.data() : null;
      if (!sedutaValidaPerRecupero(dati)) return;
      const giorno = String(dati.data || dati.date || dati.giorno).slice(0, 10);
      if (giorno < dal || giorno > oggi) return;
      if (!perGiorno[giorno]) perGiorno[giorno] = [];
      perGiorno[giorno].push({ id: doc.id || null, ref: doc.ref, dati });
    });
    const tentativi = Object.assign({}, prima.recuperoGiorni || {});
    const giorni = Object.keys(perGiorno)
      .filter((giorno) => perGiorno[giorno].some((s) => !garminCompleto(s.dati.garmin)))
      .filter((giorno) => o.forza || !tentativi[giorno] || adesso - tentativi[giorno] >= RIPROVA_GIORNO_GARMIN_MS)
      .sort().reverse();
    scriviStatoAuto(archivio, { recuperoUltimoTentativo: adesso });
    let agganciate = 0;
    const giorniAgganciati = [];
    for (const giorno of giorni) {
      tentativi[giorno] = adesso;
      let letto = null;
      try {
        const dati = await plugin.leggiGiorno({ giorno, silenzioso: true });
        letto = dettagliDaHealthConnect(dati, giorno);
      } catch (e) {
        if (/permess/i.test(String((e && (e.message || e.code)) || ""))) break;
        continue;
      }
      if (!letto || !letto.garmin) continue;
      const target = scegliSedutaPerGarmin(perGiorno[giorno], letto.garmin);
      if (!target || !target.ref || typeof target.ref.set !== "function") continue;
      const patch = patchGarminSeduta(target.dati, letto.garmin);
      if (!patch) continue;
      await target.ref.set(patch, { merge: true });
      agganciate += 1;
      giorniAgganciati.push(giorno);
    }
    scriviStatoAuto(archivio, { recuperoGiorni: tentativi });
    if (agganciate > 0 && win && typeof win.dispatchEvent === "function" && typeof win.CustomEvent === "function") {
      try { win.dispatchEvent(new win.CustomEvent("bd-garmin-sedute-recuperate", { detail: { giorni: giorniAgganciati } })); } catch (e) { /* Logbook si aggiorna alla prossima lettura */ }
    }
    return { ok: true, agganciate, giorni: giorniAgganciati, tentati: giorni };
  } catch (e) {
    return { ok: false, motivo: (e && (e.message || e.code)) || "recupero Garmin non riuscito" };
  }
}

let importInCorso = null;

export async function importaHealthConnect(opz) {
  const o = opz || {};
  const automatico = o.automatico === true;
  const motivo = o.motivo || (automatico ? "apertura" : "manuale");
  /* Un solo import alla volta: apertura/Altro/fine-workout ravvicinati
   * condividono lo stesso giro invece di partire in parallelo. */
  if (importInCorso) return importInCorso;
  const giro = (async () => {
    const esito = await eseguiImport(o, automatico, motivo);
    /* Apertura/Logbook/Altro: oltre al giorno corrente, recupero delle
     * sedute recenti senza Garmin (sincronizzazione Venu in ritardo).
     * Anche se oggi non c'e' ancora niente, i giorni prima si provano. */
    if (automatico && ["apertura", "altro", "logbook"].indexOf(motivo) >= 0
      && !(esito && esito.saltato)) {
      try { esito.recuperoGarmin = await recuperaGarminSeduteRecenti(o); } catch (e) { /* import del giorno resta valido */ }
    }
    return esito;
  })();
  importInCorso = giro;
  try { return await giro; } finally { if (importInCorso === giro) importInCorso = null; }
}

export function importaHealthConnectAutomatico(opz) {
  return importaHealthConnect(Object.assign({}, opz || {}, { automatico: true }));
}

async function eseguiImport(o, automatico, motivo) {
  const win = o.finestra || (typeof window !== "undefined" ? window : null);
  const doc = o.documento || (win && win.document) || null;
  const adesso = typeof o.adesso === "number" ? o.adesso : Date.now();
  const archivio = archivioDi(o, win);
  const plugin = o.plugin || pluginHealthConnect(win);
  if (!plugin || typeof plugin.leggiGiorno !== "function") {
    /* Web: nessun automatico, nessun errore a sorpresa. Solo il pulsante
     * manuale spiega che qui si copia a mano. */
    const testo = "Import automatico solo nell'app Android: qui sul web copia i numeri a mano.";
    stato(doc, testo);
    return { ok: false, saltato: automatico, motivo: testo };
  }
  if (automatico) {
    const intervallo = INTERVALLI_AUTO_MS[motivo] ?? INTERVALLI_AUTO_MS.apertura;
    const prima = leggiStatoAuto(archivio);
    if (intervallo > 0 && prima.ultimoTentativo && adesso - prima.ultimoTentativo < intervallo) {
      return { ok: false, saltato: true, motivo: "import automatico già provato da poco (" + motivo + "): non ripeto" };
    }
    scriviStatoAuto(archivio, { ultimoTentativo: adesso, ultimoMotivo: motivo });
  }
  const campoData = !automatico && doc && doc.querySelector ? doc.querySelector("#saluteData") : null;
  const giorno = o.giorno || (campoData && campoData.value) || new Date(adesso).toLocaleDateString("sv-SE");
  if (!automatico) stato(doc, "Chiedo il permesso a Health Connect…");
  try {
    /* Silenzioso = niente popup permessi per l'automatico; il manuale
     * (silenzioso:false) è la via per concederli. */
    const dati = await plugin.leggiGiorno({ giorno, silenzioso: automatico });
    const letto = dettagliDaHealthConnect(dati, giorno);
    if (letto.errore) {
      const testo = automatico
        ? "Garmin non ha ancora scritto dati di oggi in Health Connect: sincronizza il Venu 3S in Garmin Connect, poi rientra in Altro o premi Importa."
        : letto.errore;
      stato(doc, testo);
      if (automatico) scriviStatoAuto(archivio, { ultimoTesto: testo, ultimaOra: oraTesto(adesso), ultimoEsito: "vuoto" });
      return { ok: false, motivo: testo, mancanti: letto.mancanti };
    }
    const B = win && win.BD_SYNC;
    if (!B || typeof B.collega !== "function" || typeof B.salvaDettagli !== "function") {
      const testo = "Cloud non collegato: riapri l'app e riprova.";
      stato(doc, testo);
      if (automatico) scriviStatoAuto(archivio, { ultimoTesto: testo, ultimaOra: oraTesto(adesso), ultimoEsito: "errore" });
      return { ok: false, motivo: testo };
    }
    const c = await B.collega(win.firebase, win.BD_B);
    /* v2.21 — la pesata manuale di Corpo non si sovrascrive col peso
     * Garmin/Health Connect dello stesso giorno: se nel documento c'è già
     * una pesata non-Garmin, l'import tiene passi/sonno/battito e lascia
     * stare il peso. Niente cancellazioni, niente doppioni. */
    if (letto.dettagli.peso && B.documentoGiorno) {
      try {
        const snapPeso = await B.documentoGiorno(c.db, c.uid, letto.giorno).get();
        const datoPeso = snapPeso && typeof snapPeso.data === "function" ? snapPeso.data() : null;
        const pesoGia = datoPeso && (datoPeso["dettagli.peso"] || (datoPeso.dettagli && datoPeso.dettagli.peso));
        if (pesoGia && !/health connect|garmin/i.test(String(pesoGia.nota || ""))) {
          delete letto.dettagli.peso;
          if (letto.dettagli.salute) delete letto.dettagli.salute.pesoKg;
        }
      } catch (e) { /* lettura non riuscita: import come prima */ }
    }
    const impronta = improntaDi(letto);
    const prima = leggiStatoAuto(archivio);
    const giaSalvato = automatico && prima.impronta === impronta && prima.ultimoEsito === "ok" && prima.uid === c.uid;
    if (!giaSalvato) {
      await B.salvaDettagli({ sdk: win.firebase, db: c.db, uid: c.uid, giorno: letto.giorno, dettagli: letto.dettagli });
    }
    /* v2.18: i campi si riempiono (prima restavano vuoti e sembrava non
     * avesse importato niente) e lo stato dice valori veri + cosa manca. */
    const riempi = (id, v) => { const n = doc && doc.querySelector ? doc.querySelector(id) : null; if (n && v != null) n.value = String(v).replace(".", ","); };
    riempi("#salutePassi", letto.dettagli.passi);
    riempi("#saluteSonnoOre", letto.dettagli.oreSonno);
    riempi("#saluteBattito", letto.dettagli.battitoRiposo);
    riempi("#salutePeso", letto.dettagli.peso && letto.dettagli.peso.kg);
    const parti = [];
    if (letto.dettagli.passi != null) parti.push(letto.dettagli.passi.toLocaleString("it-IT") + " passi");
    if (letto.dettagli.oreSonno != null) parti.push(String(letto.dettagli.oreSonno).replace(".", ",") + " h sonno");
    if (letto.dettagli.battitoRiposo != null) parti.push("riposo " + letto.dettagli.battitoRiposo + " bpm");
    if (letto.dettagli.peso) parti.push(String(letto.dettagli.peso.kg).replace(".", ",") + " kg (" + (letto.dettagli.salute.pesoFonte || "Health Connect") + ")");
    if (letto.composizione) {
      const cp = [];
      if (letto.composizione.grassoPercentuale != null) cp.push("grasso " + String(letto.composizione.grassoPercentuale).replace(".", ",") + "%");
      if (letto.composizione.massaMagraKg != null) cp.push("massa magra " + String(letto.composizione.massaMagraKg).replace(".", ",") + " kg");
      if (cp.length) parti.push(cp.join(" · "));
    }
    let agganciato = false;
    if (letto.garmin) {
      const gp = [];
      if (letto.garmin.durataMinuti) gp.push(letto.garmin.durataMinuti + " min");
      if (letto.garmin.calorieAttive != null) gp.push(letto.garmin.calorieAttive + " kcal");
      if (letto.garmin.battitoMedio) gp.push("♥ medio " + letto.garmin.battitoMedio);
      if (letto.garmin.battitoMax) gp.push("max " + letto.garmin.battitoMax);
      if (gp.length) parti.push("allenamento Garmin " + gp.join(" · "));
      /* Aggancia i dati Garmin alla seduta del giorno già salvata, così
       * compaiono nel Logbook (durata/calorie/battito). Stessa seduta,
       * merge: ripeterlo non crea duplicati. Se la seduta non c'è ancora,
       * restano nei dettagli del giorno e si agganciano al prossimo import
       * (a fine workout la seduta è appena stata salvata: aggancio subito).
       * Se valori identici erano già agganciati, non si riscrive. */
      if (!(giaSalvato && prima.garminAgganciato)) {
        try {
          const snap = await c.db.collection("seduteTelefono").doc(String(c.uid)).collection("sedute").where("data", "==", letto.giorno).get();
          const docs = ((snap && snap.docs) || []).map((ddoc) => ({
            id: ddoc.id || null, ref: ddoc.ref,
            dati: ddoc && typeof ddoc.data === "function" ? (ddoc.data() || {}) : {}
          }));
          /* Una sola seduta del giorno (match orari se possibile), non
           * tutte: lo stesso allenamento Garmin non si copia su ognuna. */
          const target = scegliSedutaPerGarmin(docs, letto.garmin);
          if (target) {
            const patch = patchGarminSeduta(target.dati, letto.garmin);
            if (patch) await target.ref.set(patch, { merge: true });
          }
          agganciato = docs.length > 0;
        } catch (e) { /* dettagli giorno salvati comunque */ }
      } else {
        agganciato = true;
      }
      if (agganciato) parti.push("agganciato alla seduta nel Logbook");
    }
    let testo = giaSalvato
      ? "✓ Garmin già aggiornato: " + (parti.join(" · ") || "dati del giorno") + " · stessi valori, niente da riscrivere"
      : "✓ Importato e salvato: " + (parti.join(" · ") || "dati del giorno") + " · arriva al PC";
    if (letto.mancanti && letto.mancanti.length) {
      testo += ". Manca: " + letto.mancanti.join(", ") + ".";
      if (letto.mancanti.some((m) => /Fitdays/.test(m))) testo += " Per il peso: in Health Connect › Autorizzazioni app › Fitdays attiva la scrittura di Peso e Grasso corporeo, poi pesati di nuovo (Fitdays manda solo le pesate dopo l'attivazione) e rientra in Altro.";
      if (letto.mancanti.some((m) => /Garmin/.test(m))) testo += " Per l'allenamento: sincronizza il Venu 3S in Garmin Connect e riprova.";
    }
    stato(doc, testo);
    /* v2.21 — Dashboard/Corpo si aggiornano subito, senza aspettare che il
     * PC ripubblichi: passi, sonno, battito e peso appena salvati. */
    try {
      if (win && typeof win.dispatchEvent === "function" && typeof win.CustomEvent === "function") {
        win.dispatchEvent(new win.CustomEvent("bd-salute-importata", { detail: { giorno: letto.giorno, dettagli: letto.dettagli } }));
      }
    } catch (e) { /* la schermata si aggiorna alla prossima lettura PC */ }
    scriviStatoAuto(archivio, {
      impronta, uid: c.uid, ultimoTesto: testo, ultimaOra: oraTesto(adesso),
      ultimoEsito: "ok", garminAgganciato: letto.garmin ? agganciato : false
    });
    return { ok: true, giaSalvato, giorno: letto.giorno, dettagli: letto.dettagli, garmin: letto.garmin, mancanti: letto.mancanti };
  } catch (e) {
    const grezzo = (e && (e.message || e.code)) || "permesso negato o dati non disponibili";
    const testo = automatico && /permess/i.test(String(grezzo))
      ? "Permessi Health Connect non ancora concessi: apri «Se qualcosa non va» qui sotto e apri «Se qualcosa non va» in Altro › Salute e Garmin e premi una volta «Importa da Health Connect», poi l'import sarà automatico."
      : "Health Connect non importato: " + grezzo;
    stato(doc, testo);
    if (automatico) scriviStatoAuto(archivio, { ultimoTesto: testo, ultimaOra: oraTesto(adesso), ultimoEsito: "errore" });
    return { ok: false, motivo: testo };
  }
}

if (typeof globalThis !== "undefined") {
  globalThis.BD_HEALTH_CONNECT = { importaHealthConnect, importaHealthConnectAutomatico, recuperaGarminSeduteRecenti, dettagliDaHealthConnect, pluginHealthConnect, statoImportAutomatico };
  /* Apertura app: solo nell'APK (plugin presente), ritardato per lasciare
   * passare splash e ripristino login Google. Silenzioso e con throttle:
   * riaprire l'app di continuo non ripete l'import. */
  const win = typeof window !== "undefined" ? window : null;
  if (win && win.document && pluginHealthConnect(win)) {
    setTimeout(() => { importaHealthConnectAutomatico({ motivo: "apertura" }).catch(() => {}); }, 3000);
  }
}

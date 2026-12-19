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
export const INTERVALLI_AUTO_MS = { apertura: 15 * 60 * 1000, altro: 2 * 60 * 1000, "fine-workout": 0 };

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

let importInCorso = null;

export async function importaHealthConnect(opz) {
  const o = opz || {};
  const automatico = o.automatico === true;
  const motivo = o.motivo || (automatico ? "apertura" : "manuale");
  /* Un solo import alla volta: apertura/Altro/fine-workout ravvicinati
   * condividono lo stesso giro invece di partire in parallelo. */
  if (importInCorso) return importInCorso;
  const giro = eseguiImport(o, automatico, motivo);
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
          const docs = (snap && snap.docs) || [];
          for (const ddoc of docs) {
            await ddoc.ref.set({ garmin: letto.garmin, durataMinuti: letto.garmin.durataMinuti || null, totalDurationSeconds: letto.garmin.durataMinuti ? letto.garmin.durataMinuti * 60 : null }, { merge: true });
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
  globalThis.BD_HEALTH_CONNECT = { importaHealthConnect, importaHealthConnectAutomatico, dettagliDaHealthConnect, pluginHealthConnect, statoImportAutomatico };
  /* Apertura app: solo nell'APK (plugin presente), ritardato per lasciare
   * passare splash e ripristino login Google. Silenzioso e con throttle:
   * riaprire l'app di continuo non ripete l'import. */
  const win = typeof window !== "undefined" ? window : null;
  if (win && win.document && pluginHealthConnect(win)) {
    setTimeout(() => { importaHealthConnectAutomatico({ motivo: "apertura" }).catch(() => {}); }, 3000);
  }
}

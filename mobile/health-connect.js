/* Barbell Diva B — ponte Health Connect per l'app Android (Capacitor).
 * Sul web il plugin non esiste: fallback onesto, inserimento a mano resta.
 * Nell'APK il plugin nativo HealthConnectDiva legge solo, con permesso
 * di Alice, passi/sonno/battito a riposo/peso aggregati del giorno e li
 * restituisce qui; la scrittura usa gli stessi dettagli check-in esistenti. */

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
  const peso = numero(d.pesoKg);
  if (peso != null && peso >= 25 && peso <= 350) {
    const kg = Math.round(peso * 10) / 10;
    dettagli.peso = { data: giorno, kg, nota: "da Health Connect/Garmin" };
    salute.pesoKg = kg;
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
  if (!Object.keys(dettagli).length) return { errore: "Health Connect non ha dati per questo giorno (" + mancanti.join(", ") + "): apri Garmin Connect, sincronizza il Venu 3S e riprova. Se hai appena dato i permessi, Garmin scrive i dati nuovi da ora in poi.", mancanti };
  dettagli.salute = salute;
  return { giorno, dettagli, garmin, mancanti };
}

export function pluginHealthConnect(win) {
  const w = win || (typeof window !== "undefined" ? window : null);
  const cap = w && w.Capacitor;
  if (!cap || typeof cap.isNativePlatform !== "function" || !cap.isNativePlatform()) return null;
  return (cap.Plugins && cap.Plugins.HealthConnectDiva) || null;
}

function stato(doc, testo) {
  const n = doc && doc.querySelector ? doc.querySelector('[data-dettagli-stato="salute"]') : null;
  if (n) n.textContent = testo;
}

export async function importaHealthConnect(opz) {
  const o = opz || {};
  const win = o.finestra || (typeof window !== "undefined" ? window : null);
  const doc = o.documento || (win && win.document) || null;
  const plugin = o.plugin || pluginHealthConnect(win);
  if (!plugin || typeof plugin.leggiGiorno !== "function") {
    const motivo = "Import automatico solo nell'app Android: qui sul web copia i numeri a mano.";
    stato(doc, motivo);
    return { ok: false, motivo };
  }
  const campoData = doc && doc.querySelector ? doc.querySelector("#saluteData") : null;
  const giorno = (campoData && campoData.value) || new Date().toLocaleDateString("sv-SE");
  stato(doc, "Chiedo il permesso a Health Connect…");
  try {
    const dati = await plugin.leggiGiorno({ giorno });
    const letto = dettagliDaHealthConnect(dati, giorno);
    if (letto.errore) { stato(doc, letto.errore); return { ok: false, motivo: letto.errore }; }
    const B = win && win.BD_SYNC;
    if (!B || typeof B.collega !== "function" || typeof B.salvaDettagli !== "function") {
      const motivo = "Cloud non collegato: riapri l'app e riprova.";
      stato(doc, motivo); return { ok: false, motivo };
    }
    const c = await B.collega(win.firebase, win.BD_B);
    await B.salvaDettagli({ sdk: win.firebase, db: c.db, uid: c.uid, giorno: letto.giorno, dettagli: letto.dettagli });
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
    if (letto.garmin) {
      const gp = [];
      if (letto.garmin.durataMinuti) gp.push(letto.garmin.durataMinuti + " min");
      if (letto.garmin.calorieAttive != null) gp.push(letto.garmin.calorieAttive + " kcal");
      if (letto.garmin.battitoMedio) gp.push("♥ medio " + letto.garmin.battitoMedio);
      if (letto.garmin.battitoMax) gp.push("max " + letto.garmin.battitoMax);
      if (gp.length) parti.push("allenamento Garmin " + gp.join(" · "));
      /* Aggancia i dati Garmin alla seduta del giorno già salvata, così
       * compaiono nel Logbook (durata/calorie/battito). Se la seduta non
       * c'è ancora, restano nei dettagli del giorno e si agganciano al
       * prossimo import dopo il salvataggio. */
      try {
        const snap = await c.db.collection("seduteTelefono").doc(String(c.uid)).collection("sedute").where("data", "==", letto.giorno).get();
        const docs = (snap && snap.docs) || [];
        for (const ddoc of docs) {
          await ddoc.ref.set({ garmin: letto.garmin, durataMinuti: letto.garmin.durataMinuti || null, totalDurationSeconds: letto.garmin.durataMinuti ? letto.garmin.durataMinuti * 60 : null }, { merge: true });
        }
        if (docs.length) parti.push("agganciato alla seduta nel Logbook");
      } catch (e) { /* dettagli giorno salvati comunque */ }
    }
    let testo = "✓ Importato e salvato: " + (parti.join(" · ") || "dati del giorno") + " · arriva al PC";
    if (letto.mancanti && letto.mancanti.length) testo += ". Manca: " + letto.mancanti.join(", ") + " (Garmin non l'ha ancora scritto in Health Connect: sincronizza e riprova).";
    stato(doc, testo);
    return { ok: true, giorno: letto.giorno, dettagli: letto.dettagli, garmin: letto.garmin, mancanti: letto.mancanti };
  } catch (e) {
    const motivo = "Health Connect non importato: " + ((e && (e.message || e.code)) || "permesso negato o dati non disponibili");
    stato(doc, motivo);
    return { ok: false, motivo };
  }
}

if (typeof globalThis !== "undefined") {
  globalThis.BD_HEALTH_CONNECT = { importaHealthConnect, dettagliDaHealthConnect, pluginHealthConnect };
}

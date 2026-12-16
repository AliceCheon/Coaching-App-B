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
  if (!Object.keys(dettagli).length) return { errore: "Health Connect non ha dati per questo giorno: sincronizza Garmin Connect e riprova." };
  dettagli.salute = salute;
  return { giorno, dettagli };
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
    stato(doc, "✓ importato da Health Connect e salvato · arriva al PC");
    return { ok: true, giorno: letto.giorno, dettagli: letto.dettagli };
  } catch (e) {
    const motivo = "Health Connect non importato: " + ((e && (e.message || e.code)) || "permesso negato o dati non disponibili");
    stato(doc, motivo);
    return { ok: false, motivo };
  }
}

if (typeof globalThis !== "undefined") {
  globalThis.BD_HEALTH_CONNECT = { importaHealthConnect, dettagliDaHealthConnect, pluginHealthConnect };
}

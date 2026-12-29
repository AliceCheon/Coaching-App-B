/* mobile/testo-immagine.js — dal file scelto in galleria al testo, dentro l'APK
 * (v2.90, Alice 29/12/2026).
 *
 * Il riconoscimento vero lo fa il telefono: plugin nativo Capacitor
 * `TestoDiva` (ML Kit, offline) in android/.../TestoDivaPlugin.kt. Qui si
 * prepara l'immagine (ridotta a 1600 px di lato lungo, JPEG su fondo bianco,
 * cosi' il passaggio al nativo resta leggero) e si chiama il plugin.
 * Fuori dall'APK il plugin non esiste: lo si dice, senza fingere.
 */

export function pluginTesto(win) {
  const cap = win && win.Capacitor;
  return (cap && cap.Plugins && cap.Plugins.TestoDiva) || null;
}

function dataUrlDi(file) {
  return new Promise((risolvi, rifiuta) => {
    try {
      const lettore = new FileReader();
      lettore.onload = () => risolvi(String(lettore.result || ""));
      lettore.onerror = () => rifiuta(new Error("file non leggibile"));
      lettore.readAsDataURL(file);
    } catch (e) { rifiuta(e); }
  });
}

/* Rimpicciolisce lo screenshot (max 1600 px, JPEG, fondo bianco: gli
 * screenshot scuri con trasparenza restano leggibili). Se qualcosa manca,
 * si manda l'originale: il nativo lo legge lo stesso. */
function ridimensionaSePuoi(dataUrl, win) {
  return new Promise((risolvi) => {
    try {
      const doc = win && win.document;
      const Img = (win && win.Image) || (typeof Image !== "undefined" ? Image : null);
      if (!doc || !Img) { risolvi(dataUrl); return; }
      const img = new Img();
      img.onload = () => {
        try {
          const w = img.naturalWidth || img.width || 0;
          const h = img.naturalHeight || img.height || 0;
          const lungo = Math.max(w, h);
          if (!lungo) { risolvi(dataUrl); return; }
          const scala = Math.min(1, 1600 / lungo);
          const c = doc.createElement("canvas");
          c.width = Math.max(1, Math.round(w * scala));
          c.height = Math.max(1, Math.round(h * scala));
          const g = c.getContext("2d");
          if (!g) { risolvi(dataUrl); return; }
          g.fillStyle = "#ffffff";
          g.fillRect(0, 0, c.width, c.height);
          g.drawImage(img, 0, 0, c.width, c.height);
          const uscita = c.toDataURL("image/jpeg", 0.92);
          risolvi(uscita && uscita.indexOf("data:image/jpeg") === 0 ? uscita : dataUrl);
        } catch (e) { risolvi(dataUrl); }
      };
      img.onerror = () => risolvi(dataUrl);
      img.src = dataUrl;
    } catch (e) { risolvi(dataUrl); }
  });
}

/* file (File dalla galleria) -> { ok, testo } oppure { ok:false, motivo }. */
export async function leggiTestoImmagine(file, opz) {
  const o = opz || {};
  const win = o.finestra || (typeof window !== "undefined" ? window : null);
  if (!file) return { ok: false, motivo: "Nessuna immagine scelta." };
  const plugin = pluginTesto(win);
  if (!plugin || typeof plugin.riconosci !== "function") {
    return { ok: false, motivo: "Il riconoscimento dall'immagine funziona solo nell'app Android (APK): qui non c'è il lettore di testo del telefono." };
  }
  try {
    const originale = await dataUrlDi(file);
    const immagine = await ridimensionaSePuoi(originale, win);
    const esito = await plugin.riconosci({ immagine: immagine });
    const testo = String((esito && esito.testo) || "");
    /* v2.91: si passano anche le righe con le coordinate (x/y), utili a
     * riunire etichetta e numero che ML Kit restituisce in blocchi separati. */
    const righe = Array.isArray(esito && esito.righe) ? esito.righe : null;
    if (!testo.trim() && !(righe && righe.length)) return { ok: false, motivo: "Nel file non ho trovato testo: scegli lo screenshot intero del report Fitdays «Dati misurati»." };
    return { ok: true, testo: testo, righe: righe };
  } catch (e) {
    return { ok: false, motivo: "Riconoscimento non riuscito: " + ((e && e.message) || "errore sconosciuto") };
  }
}

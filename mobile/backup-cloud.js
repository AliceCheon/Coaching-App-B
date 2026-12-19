/* Barbell Diva B — Backup: export cloud completo (v2.27).
 *
 * Decisione di Alice: «Backup export cloud completo». Il file non contiene
 * più solo le copie locali del telefono: legge dal cloud, con l'account
 * Google collegato, tutte le raccolte dei suoi dati conosciute dal codice:
 * zona B (bdB_atleti + sottoraccolte), dati A (barbellDivaAccounts +
 * sessions/stateBlobs/nutritionPhotos), check-in del telefono (nuovi e
 * vecchi col suo uid), sedute del telefono e prescrizione pubblicata.
 * Solo il suo uid: nessuna raccolta di altri, nessun segreto di sistema.
 * Se una parte non si legge, il file la dichiara in `errori` e lo stato a
 * schermo dice «parziale»: mai «completo» a vuoto.
 * Import: resta quello locale esistente (ripristina le copie del telefono);
 * il ripristino cloud da file non è automatico e non si finge.
 */

export const SOTTO_B_BACKUP = Object.freeze([
  "programmi", "schede", "esercizi", "sedute", "esclusioni",
  "registro", "scheletri", "progressioni"
]);
export const SOTTO_A_BACKUP = Object.freeze(["sessions", "stateBlobs", "nutritionPhotos"]);

/* Firestore → JSON: Timestamp, GeoPoint, riferimenti e Date diventano
 * oggetti dichiarati, così il file si legge e non perde il tipo. */
export function serializzaCloud(valore) {
  if (valore == null) return valore == null ? null : valore;
  if (typeof valore === "number" || typeof valore === "string" || typeof valore === "boolean") return valore;
  if (valore instanceof Date) return { __tipo: "data", iso: valore.toISOString() };
  if (Array.isArray(valore)) return valore.map(serializzaCloud);
  if (typeof valore === "object") {
    if (typeof valore.toDate === "function" && typeof valore.seconds === "number") {
      try { return { __tipo: "timestamp", iso: valore.toDate().toISOString(), secondi: valore.seconds }; }
      catch (e) { return { __tipo: "timestamp", secondi: valore.seconds }; }
    }
    if (typeof valore.latitude === "number" && typeof valore.longitude === "number" &&
        Object.keys(valore).length <= 3) {
      return { __tipo: "geopoint", latitudine: valore.latitude, longitudine: valore.longitude };
    }
    if (typeof valore.path === "string" && typeof valore.id === "string" &&
        typeof valore.get === "function") {
      return { __tipo: "riferimento", percorso: valore.path };
    }
    const fuori = {};
    Object.keys(valore).forEach((k) => { fuori[k] = serializzaCloud(valore[k]); });
    return fuori;
  }
  return String(valore);
}

async function leggiDocumento(rif) {
  const snap = await rif.get();
  return snap && snap.exists
    ? { id: String(snap.id || rif.id || ""), dati: serializzaCloud(snap.data() || {}) }
    : null;
}
async function leggiRaccolta(rif) {
  const snap = await rif.get();
  const docs = (snap && snap.docs) || [];
  return docs.map((d) => ({ id: String(d.id || ""), dati: serializzaCloud(d.data ? d.data() || {} : {}) }));
}

export async function raccogliBackupCloud(opz) {
  const o = opz || {};
  if (!o.db || !o.uid) throw new Error("cloud non collegato: entra con Google e riprova");
  const db = o.db;
  const uid = String(o.uid);
  const errori = [];
  const conteggi = {};
  const parte = async (nome, fn) => {
    try {
      const valore = await fn();
      conteggi[nome] = Array.isArray(valore) ? valore.length : (valore ? 1 : 0);
      return valore;
    } catch (e) {
      errori.push({ parte: nome, motivo: String((e && (e.code || e.message)) || e || "errore") });
      conteggi[nome] = null;
      return Array.isArray(o.vuotoArray) ? [] : null;
    }
  };

  const zonaB = { radice: null, sottoraccolte: {} };
  zonaB.radice = await parte("bdB_atleti", () => leggiDocumento(db.collection("bdB_atleti").doc(uid)));
  for (const sotto of SOTTO_B_BACKUP) {
    zonaB.sottoraccolte[sotto] = await parte("bdB_atleti/" + sotto,
      () => leggiRaccolta(db.collection("bdB_atleti").doc(uid).collection(sotto)));
  }

  const datiA = { radice: null, sottoraccolte: {} };
  datiA.radice = await parte("barbellDivaAccounts",
    () => leggiDocumento(db.collection("barbellDivaAccounts").doc(uid)));
  for (const sotto of SOTTO_A_BACKUP) {
    datiA.sottoraccolte[sotto] = await parte("barbellDivaAccounts/" + sotto,
      () => leggiRaccolta(db.collection("barbellDivaAccounts").doc(uid).collection(sotto)));
  }

  const checkinGiorni = await parte("checkins/giorni",
    () => leggiRaccolta(db.collection("checkins").doc(uid).collection("giorni")));
  const checkinVecchi = await parte("checkins/vecchi", async () => {
    const snap = await db.collection("checkins").where("uid", "==", uid).get();
    return ((snap && snap.docs) || []).map((d) => ({
      id: String(d.id || ""), dati: serializzaCloud(d.data ? d.data() || {} : {})
    }));
  });

  const seduteTelefono = {
    radice: await parte("seduteTelefono", () => leggiDocumento(db.collection("seduteTelefono").doc(uid))),
    sedute: await parte("seduteTelefono/sedute",
      () => leggiRaccolta(db.collection("seduteTelefono").doc(uid).collection("sedute")))
  };
  const prescrizione = await parte("prescrizioniTelefono",
    () => leggiDocumento(db.collection("prescrizioniTelefono").doc(uid)));

  const documenti = Object.values(conteggi).reduce((a, n) => a + (Number(n) || 0), 0);
  return {
    completo: errori.length === 0,
    documenti,
    conteggi,
    errori,
    cloud: {
      zonaB,
      datiA,
      checkin: { giorni: checkinGiorni || [], vecchi: checkinVecchi || [] },
      seduteTelefono,
      prescrizione
    }
  };
}

export async function esportaBackupCompleto(opz) {
  const o = opz || {};
  const win = o.finestra || (typeof window !== "undefined" ? window : null);
  const doc = o.documento || (win && win.document) || null;
  const stato = doc && doc.querySelector ? doc.querySelector("[data-backup-stato]") : null;
  const scrivi = (t) => { if (stato) stato.textContent = t; };
  const B = win && win.BD_SYNC;
  if (!B || typeof B.collega !== "function") {
    scrivi("Non esportato: sincronizzazione non caricata, riapri l'app e riprova.");
    return { ok: false, motivo: "sync non caricata" };
  }
  scrivi("Leggo i tuoi dati dal cloud… può volerci un po' se il file è grande.");
  try {
    const c = await B.collega(o.sdk || win.firebase, o.config || win.BD_B);
    const raccolto = await raccogliBackupCloud({ db: c.db, uid: c.uid });
    const locali = {};
    try {
      for (let i = 0; i < win.localStorage.length; i += 1) {
        const k = win.localStorage.key(i);
        if (k && (k.indexOf("bd-b.v1.") === 0 || k.indexOf("bd.") === 0)) {
          locali[k] = win.localStorage.getItem(k);
        }
      }
    } catch (e) { /* copie locali assenti: il cloud resta */ }
    const contenuto = JSON.stringify({
      app: "Barbell Diva B",
      tipo: "backup-completo-cloud-e-telefono",
      esportatoIl: new Date().toISOString(),
      build: (win.BD_B && win.BD_B.build) || null,
      completo: raccolto.completo,
      documentiCloud: raccolto.documenti,
      conteggi: raccolto.conteggi,
      errori: raccolto.errori,
      cloud: raccolto.cloud,
      dati: locali
    }, null, 2);
    const blob = new Blob([contenuto], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = doc.createElement("a");
    const oggi = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = "barbell-diva-backup-completo-" + oggi + ".json";
    doc.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    try { win.localStorage.setItem("bd-b.v1.ultimoBackupFile", oggi); } catch (e) {}
    const ultimo = doc.querySelector("[data-backup-ultimo]");
    if (ultimo) ultimo.textContent = "ultimo file: " + oggi;
    scrivi(raccolto.completo
      ? "✓ Backup completo esportato: " + raccolto.documenti + " documenti dal cloud (programmi, sedute, check-in, misure, alimentazione) + copie locali del telefono. Tienilo al sicuro: contiene i tuoi dati."
      : "⚠ Backup esportato ma PARZIALE: " + raccolto.documenti + " documenti letti, " +
        raccolto.errori.length + " parti non lette (" +
        raccolto.errori.map((e) => e.parte).join(", ") + "). Il file lo dichiara dentro.");
    return { ok: true, completo: raccolto.completo, documenti: raccolto.documenti, errori: raccolto.errori };
  } catch (e) {
    scrivi("Non esportato: " + ((e && e.message) || "errore sconosciuto"));
    return { ok: false, motivo: String((e && e.message) || e) };
  }
}

if (typeof globalThis !== "undefined") {
  globalThis.BD_BACKUP_CLOUD = { raccogliBackupCloud, esportaBackupCompleto, serializzaCloud, SOTTO_B_BACKUP, SOTTO_A_BACKUP };
}

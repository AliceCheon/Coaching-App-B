/* Barbell Diva · telefono — la scheda della settimana, prescritta dal PC (passo 64).
 *
 * Legge `prescrizioniTelefono/{uid intero}` (ripiego temporaneo sul vecchio
 * documento di 8 caratteri finché il PC non ripubblica col codice lungo) con
 * l'accoppiamento che il telefono ha
 * già (la sessione anonima di mobile/sync.js) e mette il PRESCRITTO accanto al
 * FATTO nella schermata Live:
 *
 *   Panca piana — prescritto 3×8 · 60 kg
 *   oggi 3×8 · 62,5 kg · +2,5
 *
 * Se il PC non ha pubblicato niente, la card lo dice: «nessuna scheda
 * pubblicata: segna libero». Non si inventa una scheda.
 *
 * Il «fatto» sono i numeri scritti negli input della Live, in locale: questo
 * modulo non scrive sul cloud (lo fa sync.js per i check-in), non tocca
 * l'accesso e non crea sessioni.
 */

import { codiceCorto, codiceLungo, istanteDi } from "../comune/checkin-telefono.js?v=b2.59-passo128-audit-dashboard-20261223";
import { COLLEZIONE, confrontoSettimana, testoPrescritto } from "../comune/prescrizione-giorno.js?v=b2.59-passo128-audit-dashboard-20261223";

const NON = "—";

/* Il collegamento al cloud lo fa sync.js (unico scrittore del telefono): qui lo
 * si chiama da window, così questo modulo non importa chi lo importa. */
function collegaAlCloud(sdk, config, win) {
  const B = (win && win.BD_SYNC) || (typeof window !== "undefined" ? window.BD_SYNC : null);
  if (!B || typeof B.collega !== "function") return Promise.reject(new Error("cloud non collegato"));
  return B.collega(sdk, config);
}

/* Legge il documento. Stato: letto · vuoto · errore. Non lancia mai: la Live
 * deve funzionare anche con il cloud che non risponde. */
export async function leggiPrescrizione(opz) {
  const o = opz || {};
  const esito = await leggiDocumento(o);
  if (esito.stato !== "letto") return esito;
  const dati = esito.dati;
  if (!dati || !Array.isArray(dati.esercizi) || !dati.esercizi.length) {
    return { stato: "vuoto", codice: esito.codice, fonte: esito.fonte };
  }
  return { stato: "letto", codice: esito.codice, fonte: esito.fonte, dati };
}

/* --- passo 78: le schede della settimana -------------------------------- */

/* I codici delle schede che il PC ha pubblicato davvero, in ordine A→D. Se il
 * campo `schede` non c'è (PC vecchio) l'elenco è vuoto: chi chiama sa che deve
 * restare com'era. */
export function schedeDi(dati) {
  const s = (dati && dati.schede) || null;
  if (!s || typeof s !== "object") return [];
  return ["A", "B", "C", "D"].filter((c) => {
    const x = s[c] || s[c.toLowerCase()];
    return !!x && Array.isArray(x.esercizi) && x.esercizi.length > 0;
  });
}

/* Le righe della scheda scelta. Senza `schede` si torna al campo `esercizi`
 * (che è la scheda della rotazione, come prima); una scheda che non c'è non
 * inventa righe: restituisce un elenco vuoto. */
export function eserciziDellaScheda(dati, codice) {
  const d = dati || {};
  const cod = String(codice || "").toUpperCase();
  const s = d.schede && typeof d.schede === "object" ? d.schede : null;
  const chiavi = s ? Object.keys(s) : [];
  if (!chiavi.length) return Array.isArray(d.esercizi) ? d.esercizi : [];
  const proprie = s[cod] || s[String(cod).toLowerCase()] || null;
  if (proprie && Array.isArray(proprie.esercizi)) return proprie.esercizi;
  const pubblicata = String(d.scheda || "").toUpperCase();
  if (cod && cod === pubblicata && Array.isArray(d.esercizi)) return d.esercizi;
  return [];
}

/* Lo stesso esito, con l'elenco della scheda scelta dentro `dati.esercizi`:
 * tutto quello che legge la Live (serie, note, «Prossimo») segue da qui. */
export function esitoPerScheda(esito, codice) {
  if (!esito || esito.stato !== "letto") return esito;
  const dati = esito.dati || {};
  const righe = eserciziDellaScheda(dati, codice);
  if (!Array.isArray(righe)) return esito;
  /* Passo 79d — `scheda` dice quale scheda stanno guardando: la Live la scrive
   * nell'intestazione, così si vede subito se ha preso quella scelta. */
  return { stato: esito.stato, codice: esito.codice, scheda: String(codice || "").toUpperCase(), dati: Object.assign({}, dati, { esercizi: righe }) };
}

/* Il numero scritto all'italiana: 62.5 → «62,5». */
export function numeroIt(n) {
  const x = Number(n);
  if (!Number.isFinite(x)) return "";
  return String(Math.round(x * 100) / 100).replace(".", ",");
}

/* Il «fatto» letto dagli input della Live: quante serie complete, che carico,
 * e di quanto si scosta dal prescritto. Se non c'è niente scritto, tutto null:
 * la riga «oggi …» non compare. */
export function fattoDaSchermo(doc) {
  const kg = Array.from((doc || { querySelectorAll: () => [] }).querySelectorAll('[data-ls="kg"]'))
    .map((i) => Number(String(i.value || "").replace(",", ".")))
    .filter((n) => Number.isFinite(n) && n > 0);
  const rip = Array.from((doc || { querySelectorAll: () => [] }).querySelectorAll('[data-ls="rip"]'))
    .map((i) => Number(String(i.value || "").replace(",", ".")))
    .filter((n) => Number.isFinite(n) && n > 0);
  const serie = Math.min(kg.length, rip.length);
  return { serie, kg: kg.length ? Math.max.apply(null, kg) : null, rip: rip.length ? Math.max.apply(null, rip) : null };
}

/* Il confronto con il prescritto, in una riga sola. */
export function testoFatto(fatto, riga) {
  if (!fatto || (!fatto.serie && fatto.kg == null)) return "";
  const serie = fatto.serie || NON;
  const rip = fatto.rip == null ? NON : fatto.rip;
  const kg = fatto.kg == null ? "" : " · " + numeroIt(fatto.kg) + " kg";
  let delta = "";
  const prescrittoKg = Number(String((riga && riga.kg) || "").replace(",", "."));
  if (fatto.kg != null && Number.isFinite(prescrittoKg) && prescrittoKg > 0) {
    const d = Math.round((fatto.kg - prescrittoKg) * 100) / 100;
    delta = d === 0 ? " · uguale al prescritto" : " · " + (d > 0 ? "+" : "") + numeroIt(d);
  }
  return "oggi " + serie + "×" + rip + kg + delta;
}

/* La card della settimana. `vuoto` e `errore` dicono il vero, non fingono. */
export function htmlPrescrizione(esito, opz) {
  const o = opz || {};
  const settimanaSegnata = o.settimana;
  if (!esito || esito.stato === "vuoto") {
    return '<div class="card"><div class="ch"><b style="font-size:15px">📋 scheda della settimana</b><span class="pill">—</span></div>' +
      '<div class="sub">nessuna scheda pubblicata: segna libero</div></div>';
  }
  if (esito.stato === "errore") {
    return '<div class="card"><div class="ch"><b style="font-size:15px">📋 scheda della settimana</b><span class="pill">—</span></div>' +
      '<div class="sub">la scheda non si legge: ' + String(esito.motivo || "errore") + ' · segna libero</div></div>';
  }
  const d = esito.dati || {};
  const righe = Array.isArray(d.esercizi) ? d.esercizi : [];
  const confronto = confrontoSettimana(d.settimana, settimanaSegnata);
  const avviso = confronto.testo ? '<div class="sub" style="color:#ffb454">⚠ ' + confronto.testo + '</div>' : "";
  const elenco = righe.map((r, i) => {
    const prescritto = testoPrescritto(r);
    /* Superserie: badge A1/A2 anche nell'elenco di oggi (legame `sup`). */
    const sup = String((r && r.sup) || "").trim();
    const inGruppo = !!sup && (String((righe[i - 1] || {}).sup || "").trim() === sup ||
      String((righe[i + 1] || {}).sup || "").trim() === sup);
    let badge = "";
    if (inGruppo) {
      let inizio = i;
      while (inizio > 0 && String((righe[inizio - 1] || {}).sup || "").trim() === sup) inizio -= 1;
      const visti = [];
      for (let k = 0; k < inizio; k += 1) {
        const v = String((righe[k] || {}).sup || "").trim();
        if (v && v !== String((righe[k - 1] || {}).sup || "").trim() &&
          String((righe[k + 1] || {}).sup || "").trim() === v) visti.push(v);
      }
      badge = ' <span class="ss-badge">SUPERSERIE ' +
        String.fromCharCode(65 + Math.min(25, visti.length)) + (i - inizio + 1) + '</span>';
    }
    return '<div style="display:flex;flex-direction:column;gap:2px;padding:8px 0;border-top:1px solid #ffffff14" data-prescr-esercizio="' + i + '">' +
      '<b style="font-size:13px">' + String(r.nome || NON) + badge + '</b>' +
      '<span class="sub" style="font-size:12px">prescritto ' + prescritto + '</span>' +
      '<span class="sub" style="font-size:12px" data-prescr-fatto="' + i + '"></span></div>';
  }).join("");
  return '<div class="card"><div class="ch"><b style="font-size:15px">📋 scheda della settimana</b>' +
    '<span class="pill pink">' + String(d.scheda || NON) + ' · S' + String(d.settimana || NON) + '</span></div>' +
    avviso + elenco +
    '<div class="sub">Tocca un esercizio per portarlo in Live: i numeri sono quelli della scheda, tu cambi solo quello che fai.</div></div>';
}

/* Il montaggio: aggancia cloud e codice, disegna la card, collega i tasti.
 * Va chiamato dopo ogni `vai("live")` perché la schermata si ridisegna. */
export async function monta(opz) {
  const o = opz || {};
  const doc = o.documento || document;
  const win = o.finestra || window;
  const piazza = doc.querySelector("[data-prescrivo]");
  if (!piazza) return null;
  piazza.innerHTML = '<div class="card"><div class="ch"><b style="font-size:15px">📋 scheda della settimana</b><span class="pill">…</span></div><div class="sub">leggo la scheda del PC…</div></div>';
  let codice = "";
  try {
    const c = await collegaAlCloud(o.sdk || win.firebase, o.config || win.BD_B, win);
    codice = codiceLungo(c.uid);
    piazza.innerHTML = "";
    const esito = await leggiPrescrizione({ db: c.db, codice, uid: c.uid });
    const settimana = (win.BD_TELEFONO && win.BD_TELEFONO.DATI && win.BD_TELEFONO.DATI.allenamento)
      ? win.BD_TELEFONO.DATI.allenamento.settimana : null;
    piazza.innerHTML = htmlPrescrizione(esito, { settimana });
    if (esito.stato === "letto") {
      const righe = esito.dati.esercizi;
      /* il «fatto» accanto al prescritto: gli input sono in pagina, sotto */
      righe.forEach((r, i) => {
        const cella = piazza.querySelector('[data-prescr-fatto="' + i + '"]');
        if (!cella) return;
        const t = testoFatto(fattoDaSchermo(doc), r);
        cella.textContent = t;
      });
      piazza.querySelectorAll("[data-prescr-esercizio]").forEach((nodo) => {
        nodo.addEventListener("click", () => {
          const i = Number(nodo.getAttribute("data-prescr-esercizio"));
          const riga = righe[i];
          if (!riga || !win.BD_TELEFONO) return;
          win.BD_TELEFONO.DATI.allenamento.esercizio = String(riga.nome || "");
          if (win.BD_TELEFONO.stato) win.BD_TELEFONO.stato.esercizio = i + 1;
          win.BD_TELEFONO.vai("live");
        });
      });
    }
    /* Se la schermata si ridisegna (un cambio di vista, l'hash che torna), la
     * card si rimette da sola: la Live non resta mai senza scheda. */
    if (!o.senzaGuardia) {
      const guardia = setInterval(() => {
        const ora = doc.querySelector("[data-prescrivo]");
        if (!ora) { clearInterval(guardia); return; }
        if (!ora.querySelector(".card")) {
          clearInterval(guardia);
          monta(Object.assign({}, o, { senzaGuardia: true })).catch(() => {});
        }
        if (!document.body.contains(ora)) clearInterval(guardia);
      }, 300);
      setTimeout(() => clearInterval(guardia), 15000);
    }
    return esito;
  } catch (e) {
    piazza.innerHTML = htmlPrescrizione({ stato: "errore", motivo: (e && e.message) || "cloud non collegato" }, {});
    return { stato: "errore", motivo: (e && e.message) || "cloud non collegato", codice };
  }
}

/* Passo 65 — i numeri veri, con la stessa lettura del prescritto. */
/* Il documento intero, anche senza esercizi: i numeri veri (passo 65) ci sono
 * pure quando il PC non ha una scheda attiva — e senza questa lettura la
 * Dashboard restava bloccata sui valori d'esempio per una scheda che manca. */
export async function leggiDocumento(opz) {
  const o = opz || {};
  const uid = codiceLungo(o.uid || (String(o.codice || "").trim().length >= 20 ? o.codice : ""));
  const codice = String(o.codice || "").trim();
  if (!uid && !codice) return { stato: "vuoto", motivo: "il telefono non è ancora accoppiato: manca il codice" };
  if (!o.db || typeof o.db.collection !== "function") return { stato: "errore", motivo: "cloud non collegato" };
  /* Prima il documento col codice lungo; se il PC non ha ancora ripubblicato
   * così, ripiego temporaneo sul vecchio documento di 8 caratteri. Il ripiego
   * si dichiara in `fonte`, così gli stati restano onesti. */
  const tentativi = [];
  if (uid) tentativi.push({ codice: uid, fonte: "lungo" });
  const vecchio = codiceCorto(uid || codice);
  if (vecchio && vecchio !== uid) tentativi.push({ codice: vecchio, fonte: "vecchio" });
  if (!uid && codice && codice !== vecchio) tentativi.push({ codice, fonte: "lungo" });
  let ultimoErrore = null;
  const trovati = [];
  for (const t of tentativi) {
    try {
      const snap = await o.db.collection(COLLEZIONE).doc(t.codice).get();
      const esiste = snap && (typeof snap.exists === "boolean" ? snap.exists : true);
      const dati = esiste && snap.data ? snap.data() : null;
      if (dati) trovati.push({ stato: "letto", codice: t.codice, fonte: t.fonte, dati });
    } catch (e) { ultimoErrore = e; }
  }
  if (trovati.length) {
    const punteggio = (x) => {
      const d=x.dati||{}; const quando=istanteDi(d.aggiornato); const fatte=d.numeri&&d.numeri.allenamento&&d.numeri.allenamento.settimaneFatte;
      const celle=fatte?Object.values(fatte).flat().length:0;
      return { tempo: quando?quando.getTime():0, celle, lungo: x.fonte==="lungo"?1:0 };
    };
    trovati.sort((a,b)=>{const pa=punteggio(a),pb=punteggio(b);return pb.tempo-pa.tempo||pb.celle-pa.celle||pb.lungo-pa.lungo;});
    return trovati[0];
  }
  if (ultimoErrore) return { stato: "errore", motivo: (ultimoErrore && (ultimoErrore.message || ultimoErrore.code)) || "errore sconosciuto" };
  return { stato: "vuoto", motivo: "il PC non ha ancora pubblicato niente per questo telefono: incolla il codice lungo in Impostazioni › Dati dal telefono e ripubblica" };
}

/* Passo 78 — legge quali schede ha pubblicato il PC. Una lettura sola, la
 * stessa del prescritto: nessuna scrittura, nessun accesso nuovo. */
export async function schedePubblicate(opz) {
  const o = opz || {};
  const win = o.finestra || window;
  let db = o.db || null;
  let codice = String(o.codice || "").trim();
  if (!db) {
    try {
      const c = await collegaAlCloud(o.sdk || win.firebase, o.config || win.BD_B, win);
      db = c.db;
      codice = codice || codiceLungo(c.uid);
      o.uid = o.uid || c.uid;
    } catch (e) {
      return { stato: "errore", motivo: "cloud non collegato: " + ((e && (e.message || e.code)) || "errore") };
    }
  }
  const esito = await leggiDocumento({ db: db, codice: codice, uid: o.uid });
  if (esito.stato !== "letto") return esito;
  const dati = esito.dati || {};
  const quando = istanteDi(dati.aggiornato);
  return { stato: "letto", codice: codice, fonte: esito.fonte, dati: dati, schede: schedeDi(dati),
    scheda: String(dati.scheda || "").toUpperCase(),
    programma: dati.programma || null,
    messaggioAtleta: String(dati.messaggioAtleta || dati.messaggio || "").trim(),
    pubblicatoIl: quando ? quando.toISOString() : null, diagnostica: dati.diagnostica || null };
}

export async function caricaNumeri(opz) {
  const o = opz || {};
  const win = o.finestra || window;
  let c = null;
  try {
    c = await collegaAlCloud(o.sdk || win.firebase, o.config || win.BD_B, win);
  } catch (e) {
    return { stato: "errore", motivo: "cloud non collegato: " + ((e && (e.message || e.code)) || "errore") };
  }
  const codice = codiceLungo(c.uid);
  const esito = await leggiDocumento({ db: c.db, codice, uid: c.uid });
  if (esito.stato !== "letto") return { stato: esito.stato, motivo: esito.motivo };
  const n = esito.dati && esito.dati.numeri;
  if (!n || typeof n !== "object") {
    return { stato: "vuoto", motivo: "il PC ha pubblicato la scheda ma non i numeri: ripubblica da «Pubblica sul telefono»" };
  }
  /* Fase 2 — quando il PC ha pubblicato davvero (campo aggiornato del
   * documento), così il telefono può dirlo invece di fingere «tutto ok». */
  const quando = istanteDi(esito.dati && esito.dati.aggiornato);
  return { stato: "letto", numeri: n, dati: esito.dati, fonte: esito.fonte, diagnostica: esito.dati.diagnostica || null,
    messaggioAtleta: String((esito.dati && (esito.dati.messaggioAtleta || esito.dati.messaggio)) || "").trim(),
    pubblicatoIl: quando ? quando.toISOString() : null };
}

/* Ascolto in tempo reale: quando il PC pubblica, il telefono riceve senza
 * riaprire la schermata. Solo documento Google/lungo; niente scritture. */
export async function ascoltaDocumento(opz) {
  const o = opz || {}; const win = o.finestra || window;
  let stop = null; let uidAscoltato = "";
  const aggancia = async () => {
    const c = await collegaAlCloud(o.sdk || win.firebase, o.config || win.BD_B, win);
    const uid = codiceLungo(c.uid); if (!uid || uid === uidAscoltato) return;
    if (typeof stop === "function") stop();
    uidAscoltato = uid;
    const ref = c.db.collection(COLLEZIONE).doc(uid);
    if (!ref || typeof ref.onSnapshot !== "function") return;
    stop = ref.onSnapshot((snap) => {
      const dati = snap && snap.exists && snap.data ? snap.data() : null;
      if (dati && typeof o.suDati === "function") o.suDati(dati);
    }, (e) => { if (typeof o.suErrore === "function") o.suErrore(e); });
  };
  await aggancia();
  const suIdentita = () => { aggancia().catch((e)=>{ if(typeof o.suErrore==="function") o.suErrore(e); }); };
  try { win.addEventListener("bd-identita-telefono", suIdentita); } catch(e) {}
  return () => { if (typeof stop === "function") stop(); try { win.removeEventListener("bd-identita-telefono", suIdentita); } catch(e) {} };
}

if (typeof window !== "undefined") {
  window.BD_PRESCRIZIONE = { monta, leggiPrescrizione, leggiDocumento, htmlPrescrizione, testoFatto, fattoDaSchermo, caricaNumeri, schedePubblicate, schedeDi, esitoPerScheda, ascoltaDocumento };
}

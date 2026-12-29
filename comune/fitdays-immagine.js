/* comune/fitdays-immagine.js — dal report Fitdays (foto/screenshot) alle
 * circonferenze dell'app (v2.90, Alice 29/12/2026).
 *
 * Alice: «il metro Fitdays mi genera un file immagine con le circonferenze:
 * voglio che l'app prenda quel file e trascriva le misure dentro Misure
 * circonferenze, con la data che c'e' scritta dentro».
 *
 * Qui la parte PURA: entra il testo letto dall'OCR (plugin Android TestoDiva
 * via mobile/testo-immagine.js), esce data, ora e misure con le chiavi della
 * schermata. Niente DOM, niente rete, niente numeri inventati: una voce che
 * non si legge resta fuori. Il report Fitdays da' braccio/coscia/polpaccio
 * divisi L e R, mentre l'app ha un campo solo: si mette la MEDIA dei due lati
 * e i valori originali restano nel messaggio, cosi' Alice puo' correggere.
 *
 * Righe tipiche del report («Dati misurati»):
 *   Alice 24/12/2026 15:24
 *   Spalla 50.3 cm · Petto 85.8 cm · Vita 74.2 cm · Fianchi 104.1 cm
 *   L Braccio 50.3 cm · R Braccio 32.4 cm · L Coscia 56.9 cm · R Coscia 60.3 cm
 *   L Polpaccio 36.6 cm · R Polpaccio 37.3 cm · WHR 0.71 · Punteggio 14
 */

export const NOMI = Object.freeze({
  collo: "Collo", spalle: "Spalle", torace: "Torace",
  braccio_rilassato: "Braccio rilassato", braccio_contratto: "Braccio contratto",
  avambraccio: "Avambraccio", polso: "Polso", vita: "Vita", fianchi: "Fianchi",
  glutei: "Glutei", coscia: "Coscia", radice_coscia_dx: "Radice coscia DX",
  radice_coscia_sx: "Radice coscia SX", caviglia: "Caviglia", polpaccio: "Polpaccio",
  polpaccio_dx: "Polpaccio DX", polpaccio_sx: "Polpaccio SX"
});

const SEMPLICI = ["collo", "spalle", "torace", "vita", "fianchi", "glutei", "avambraccio", "polso", "caviglia", "radice_coscia_dx", "radice_coscia_sx"];

/* Le voci che Fitdays da' a destra e a sinistra: [base OCR, chiave media,
 * etichetta, chiave SX, chiave DX]. v2.93: coscia non c'e' piu' nella app,
 * e il polpaccio ha anche i due campi DX e SX. */
const COPPIE = [
  ["braccio", "braccio_rilassato", "Braccio rilassato", null, null],
  ["polpaccio", null, "Polpaccio", "polpaccio_sx", "polpaccio_dx"]
];

function pulisci(valore) {
  return String(valore == null ? "" : valore)
    .replace(/\u00a0/g, " ")
    .replace(/[\u2013\u2014\u2212]/g, "-")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function latoDi(parola) {
  if (/^(l|sx|sinistra|sinistro|left)$/.test(parola)) return "sx";
  if (/^(r|dx|destra|destro|right)$/.test(parola)) return "dx";
  return "";
}

/* L'etichetta Fitdays -> la chiave della schermata. Null = non e' una circonferenza.
 * v2.92 (Alice, 29/12/2026): l'OCR attacca spesso icone e numeri davanti
 * all'etichetta («2% Spalla 50.3cm», «(Gz3) L Braccio 50.3cms», «Rcoscia»):
 * qui si cerca l'etichetta DENTRO le parole della riga, ignorando il resto. */
function baseDi(p) {
  if (!p) return "";
  if (/^collo$/.test(p)) return "collo";
  if (/^spall[ae]$/.test(p)) return "spalle";
  if (/^(petto|torace)$/.test(p)) return "torace";
  if (/^vita$/.test(p)) return "vita";
  if (/^(fianchi|fianco|bacino)$/.test(p)) return "fianchi";
  if (/^glutei$/.test(p)) return "glutei";
  if (/^avambracc?io$/.test(p)) return "avambraccio";
  if (/^polso$/.test(p)) return "polso";
  if (/^caviglia$/.test(p)) return "caviglia";
  if (/^(braccio|braccia|bicipite)$/.test(p)) return "braccio";
  if (/^coscia$/.test(p)) return "coscia";
  if (/^(polpaccio|polpacci|gamba)$/.test(p)) return "polpaccio";
  return "";
}

const BASE_SINGOLE = Object.freeze({
  collo: "collo", spalle: "spalle", torace: "torace", vita: "vita", fianchi: "fianchi",
  glutei: "glutei", avambraccio: "avambraccio", polso: "polso", caviglia: "caviglia"
});
const BASE_DOPPIE = Object.freeze({ braccio: "braccio", coscia: "coscia", polpaccio: "polpaccio" });

export function voceDaEtichetta(grezza) {
  const parole = pulisci(grezza).replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  if (!parole.length) return null;
  const intero = parole.join(" ");
  if (/\b(whr|punteggio|score|bmi|peso|eta|metabolica|grasso|acqua|muscolo)\b/.test(intero)) return null;
  for (let i = 0; i < parole.length; i += 1) {
    let parola = parole[i];
    let lato = "";
    /* «Rcoscia» / «lbraccio»: il lato attaccato alla parola. */
    const attaccato = /^(l|r|sx|dx)([a-z]+)$/.exec(parola);
    if (attaccato && baseDi(attaccato[2])) { lato = latoDi(attaccato[1]) || attaccato[1]; parola = attaccato[2]; }
    if (parola === "radice" && baseDi(parole[i + 1] || "") === "coscia") {
      const coda = latoDi(parole[i + 2] || "");
      return coda ? { chiave: "radice_coscia_" + coda } : null;
    }
    if (!lato) {
      const prima = latoDi(parola);
      if (prima && baseDi(parole[i + 1] || "")) { lato = prima; parola = parole[i + 1]; }
    }
    const base = baseDi(parola);
    if (!base) continue;
    if (BASE_SINGOLE[base]) return { chiave: BASE_SINGOLE[base] };
    if (BASE_DOPPIE[base]) return { chiave: lato ? base + "_" + lato : base };
  }
  return null;
}

function cmPlausibile(valore) {
  return typeof valore === "number" && Number.isFinite(valore) && valore >= 10 && valore <= 300;
}

function numeriDi(testo) {
  const out = [];
  const re = /(\d{1,3}(?:[.,]\d{1,2})?)\s*(cm)?/gi;
  let m = re.exec(testo);
  while (m) {
    const n = Number(String(m[1]).replace(",", "."));
    if (cmPlausibile(n)) out.push(n);
    m = re.exec(testo);
  }
  return out;
}

/* La data scritta nel report: gg/mm/aaaa -> aaaa-mm-gg. Solo date vere. */
export function dataDi(testo) {
  const t = pulisci(testo);
  const m = /\b(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})\b/.exec(t);
  if (!m) return null;
  const g = Number(m[1]); const me = Number(m[2]); const a = Number(m[3]);
  if (me < 1 || me > 12 || g < 1 || g > 31) return null;
  const d = new Date(Date.UTC(a, me - 1, g));
  if (d.getUTCFullYear() !== a || d.getUTCMonth() !== me - 1 || d.getUTCDate() !== g) return null;
  return a + "-" + String(me).padStart(2, "0") + "-" + String(g).padStart(2, "0");
}

export function oraDi(testo) {
  const senzaData = pulisci(testo).replace(/\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{4}/g, " ");
  const m = /\b(\d{1,2})[:.](\d{2})\b/.exec(senzaData);
  if (!m) return null;
  const h = Number(m[1]); const mi = Number(m[2]);
  if (h < 0 || h > 23 || mi < 0 || mi > 59) return null;
  return String(h).padStart(2, "0") + ":" + String(mi).padStart(2, "0");
}

/* v2.91 (Alice, 29/12/2026) — le righe visive.
 * ML Kit restituisce il testo a blocchi: nel report Fitdays l'etichetta
 * («Spalla») e il numero («50.3 cm») sono in due colonne, e capita che
 * arrivino prima tutte le etichette e poi tutti i numeri. Qui, se le righe
 * portano le coordinate (x, y, alto), si ricostruisce la riga VISIVA:
 * gruppi con y vicina, ordinati per x, uniti in «Spalla 50.3 cm». Senza
 * coordinate ritorna null e si resta sul testo semplice. */
export function righeVisive(righe) {
  if (!Array.isArray(righe)) return null;
  const voci = righe.map((r) => {
    const testo = String((r && (r.testo || r.text)) == null ? "" : (r && (r.testo || r.text))).replace(/\s+/g, " ").trim();
    const x = Number(r && r.x);
    const y = Number(r && r.y);
    const alto = Number(r && r.alto);
    return { testo: testo, x: Number.isFinite(x) ? x : null, y: Number.isFinite(y) ? y : null, alto: Number.isFinite(alto) && alto > 0 ? alto : 0 };
  }).filter((r) => r.testo);
  if (!voci.length) return null;
  const conPos = voci.filter((r) => r.x != null && r.y != null);
  if (conPos.length < Math.max(2, Math.ceil(voci.length * 0.6))) return null;
  const ordinate = conPos.slice().sort((a, b) => a.y - b.y || a.x - b.x);
  const gruppi = [];
  for (const r of ordinate) {
    const u = gruppi[gruppi.length - 1];
    const tolleranza = Math.max(u ? (u.alto || 0) * 0.6 : 0, r.alto * 0.6, 6);
    if (u && Math.abs(r.y - u.y) <= tolleranza) {
      u.voci.push(r);
      u.alto = Math.max(u.alto, r.alto);
    } else {
      gruppi.push({ y: r.y, alto: r.alto, voci: [r] });
    }
  }
  return gruppi.map((g) => g.voci.sort((a, b) => a.x - b.x).map((v) => v.testo).join(" ").trim()).filter(Boolean);
}

/* Ripiego per il testo “a due blocchi” (nessuna coordinata): un gruppo di
 * righe-etichetta seguite dallo stesso numero di righe-numero si accoppiano
 * in ordine, come appaiono nel report. */
function coppieDiColonna(righe) {
  const soloNumero = (t) => /^\d{1,3}(?:[.,]\d{1,2})?\s*(cm)?$/i.test(String(t || "").trim());
  const valore = (t) => Number(String(t).replace(",", ".").replace(/[^\d.].*$/, ""));
  const out = [];
  let i = 0;
  while (i < righe.length) {
    const etichette = [];
    while (i < righe.length && !soloNumero(righe[i])) {
      const v = voceDaEtichetta(righe[i]);
      if (!v) break;
      etichette.push({ chiave: v.chiave, riga: i });
      i += 1;
    }
    if (etichette.length >= 2) {
      const numeri = [];
      let j = i;
      while (j < righe.length && soloNumero(righe[j])) { numeri.push(valore(righe[j])); j += 1; }
      if (numeri.length === etichette.length) {
        etichette.forEach((e, k) => out.push({ chiave: e.chiave, valore: numeri[k] }));
        i = j;
        continue;
      }
      i = etichette[etichette.length - 1].riga + 1;
      continue;
    }
    i += 1;
  }
  return out;
}

/* Dal testo OCR alle misure. Non lancia mai: ritorna sempre un esito leggibile. */
export function leggiFitdays(testoGrezzo) {
  const testo = String(testoGrezzo == null ? "" : testoGrezzo);
  const righe = testo.split(/\r?\n/).map((r) => r.trim()).filter(Boolean);
  const voci = {};
  const righeLette = [];
  for (let i = 0; i < righe.length; i += 1) {
    const riga = righe[i];
    const voce = voceDaEtichetta(riga);
    if (!voce) continue;
    let valore = null;
    const stessa = numeriDi(riga);
    if (stessa.length) valore = stessa[0];
    else {
      for (let j = i + 1; j < Math.min(righe.length, i + 3); j += 1) {
        const prossima = righe[j];
        if (voceDaEtichetta(prossima)) break;
        const ns = numeriDi(prossima);
        if (ns.length) { valore = ns[0]; break; }
      }
    }
    if (valore == null) continue;
    if (voci[voce.chiave] == null) voci[voce.chiave] = valore;
    righeLette.push({ chiave: voce.chiave, valore: valore });
  }

  /* v2.91 — il testo a due colonne (etichette in fila, poi numeri in fila):
   * se c'e' un blocco di etichette seguito dallo stesso numero di numeri,
   * quei valori vincono su cio' che il giro normale ha letto per sbaglio
   * (l'ultima etichetta aggancia il primo numero della colonna accanto). */
  const colonne = coppieDiColonna(righe);
  if (colonne.length >= 2) {
    for (const c of colonne) {
      voci[c.chiave] = c.valore;
      righeLette.push({ chiave: c.chiave, valore: c.valore, colonna: true });
    }
  }

  const misure = {};
  SEMPLICI.forEach((k) => { if (voci[k] != null) misure[k] = voci[k]; });
  const compositi = [];
  COPPIE.forEach((c) => {
    const base = c[0]; const chiave = c[1]; const etichetta = c[2];
    const chiaveSx = c[3]; const chiaveDx = c[4];
    const sx = voci[base + "_sx"]; const dx = voci[base + "_dx"];
    if (sx != null && dx != null) {
      const media = Math.round(((sx + dx) / 2) * 100) / 100;
      if (chiave) misure[chiave] = media;
      if (chiaveSx) misure[chiaveSx] = sx;
      if (chiaveDx) misure[chiaveDx] = dx;
      compositi.push({ chiave: chiave || base, etichetta: etichetta, media: media, sx: sx, dx: dx });
    } else if (sx != null || dx != null) {
      const solo = sx != null ? sx : dx;
      if (chiave) misure[chiave] = solo;
      if (sx != null && chiaveSx) misure[chiaveSx] = sx;
      if (dx != null && chiaveDx) misure[chiaveDx] = dx;
      compositi.push({ chiave: chiave || base, etichetta: etichetta, media: solo, sx: sx, dx: dx, lato: sx != null ? "sx" : "dx" });
    } else if (voci[base] != null && chiave) {
      misure[chiave] = voci[base];
      compositi.push({ chiave: chiave, etichetta: etichetta, media: voci[base], sx: null, dx: null });
    }
  });

  const data = dataDi(testo);
  const ora = oraDi(testo);
  if (!Object.keys(misure).length) {
    const estratto = testo.replace(/\s+/g, " ").trim().slice(0, 200);
    return {
      ok: false, data: data, ora: ora, voci: voci, misure: {}, compositi: [],
      estratto: estratto,
      motivo: "Nel testo dell'immagine non ho trovato circonferenze Fitdays: usa lo screenshot del report «Dati misurati» con le righe in cm." +
        (estratto ? " Ho letto questo: «" + estratto + "»." : "")
    };
  }
  return {
    ok: true, data: data, ora: ora, voci: voci, misure: misure, compositi: compositi, righe: righeLette,
    estratto: testo.replace(/\s+/g, " ").trim().slice(0, 160)
  };
}

function uno(valore) {
  const n = Number(valore);
  if (!Number.isFinite(n)) return "";
  return String(Math.round(n * 100) / 100).replace(".", ",");
}

function dataBreve(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
  return m ? m[3] + "/" + m[2] + "/" + m[1] : "";
}

/* Il messaggio per Alice, dopo la lettura: cosa ha trovato e cosa controllare. */
export function testoFitdays(esito) {
  const e = esito || {};
  if (!e.ok) return "Non importato: " + (e.motivo || "non ho letto nessuna circonferenza");
  const pezzi = Object.keys(e.misure).map((k) => (NOMI[k] || k) + " " + uno(e.misure[k]));
  const media = (e.compositi || []).filter((c) => c.sx != null && c.dx != null)
    .map((c) => c.etichetta + " = media di L " + uno(c.sx) + " e R " + uno(c.dx));
  const quando = e.data ? (" del " + dataBreve(e.data)) : " (data non trovata: resta quella nel campo Data)";
  return "✓ Fitdays" + quando + (e.ora ? " " + e.ora : "") + ": " + pezzi.join(" · ") + " cm" +
    (media.length ? ". " + media.join("; ") : "") + ". Controlla i campi e premi «Salva circonferenze»." +
    (e.estratto ? " [letto: «" + e.estratto + "»]" : "");
}

/* v2.91 — dal risultato del plugin (testo + righe con coordinate) alle misure:
 * prima si ricostruiscono le righe visive (etichetta + numero vicini per y),
 * poi si passa al lettore di sempre. Se le coordinate non ci sono o non
 * bastano, si ripiega sul testo semplice. */
export function leggiFitdaysDaRighe(righe, testo) {
  const visive = righeVisive(righe);
  if (visive && visive.length) {
    const daVisive = leggiFitdays(visive.join("\n"));
    if (daVisive.ok) return daVisive;
  }
  return leggiFitdays(testo || "");
}

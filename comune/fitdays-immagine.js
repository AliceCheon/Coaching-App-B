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
  radice_coscia_sx: "Radice coscia SX", caviglia: "Caviglia", polpaccio: "Polpaccio"
});

const SEMPLICI = ["collo", "spalle", "torace", "vita", "fianchi", "glutei", "avambraccio", "polso", "caviglia", "radice_coscia_dx", "radice_coscia_sx"];

/* I tre che Fitdays da' a destra e a sinistra: [base OCR, chiave app, etichetta]. */
const COPPIE = [
  ["braccio", "braccio_rilassato", "Braccio rilassato"],
  ["coscia", "coscia", "Coscia"],
  ["polpaccio", "polpaccio", "Polpaccio"]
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

/* L'etichetta Fitdays -> la chiave della schermata. Null = non e' una circonferenza. */
export function voceDaEtichetta(grezza) {
  let parole = pulisci(grezza).replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  if (!parole.length) return null;
  const intero = parole.join(" ");
  if (/\b(whr|punteggio|score|bmi|peso|eta|metabolica|grasso|acqua|muscolo)\b/.test(intero)) return null;
  let lato = latoDi(parole[0]);
  if (lato) parole = parole.slice(1);
  if (!lato && parole.length > 1) {
    const ultimo = latoDi(parole[parole.length - 1]);
    if (ultimo) { lato = ultimo; parole = parole.slice(0, -1); }
  }
  const resto = parole.join(" ");
  if (!resto) return null;
  if (/^radice\b/.test(resto)) {
    if (lato) return { chiave: "radice_coscia_" + lato };
    if (/\b(dx|destra)\b/.test(resto)) return { chiave: "radice_coscia_dx" };
    if (/\b(sx|sinistra)\b/.test(resto)) return { chiave: "radice_coscia_sx" };
    return null;
  }
  if (/^collo$/.test(resto)) return { chiave: "collo" };
  if (/^spall[ae]$/.test(resto)) return { chiave: "spalle" };
  if (/^(petto|torace)$/.test(resto)) return { chiave: "torace" };
  if (/^vita$/.test(resto)) return { chiave: "vita" };
  if (/^(fianchi|fianco|bacino)$/.test(resto)) return { chiave: "fianchi" };
  if (/^glutei$/.test(resto)) return { chiave: "glutei" };
  if (/^avambracc?io$/.test(resto)) return { chiave: "avambraccio" };
  if (/^polso$/.test(resto)) return { chiave: "polso" };
  if (/^caviglia$/.test(resto)) return { chiave: "caviglia" };
  if (/^(braccio|braccia|bicipite)$/.test(resto)) return { chiave: lato ? "braccio_" + lato : "braccio" };
  if (/^coscia$/.test(resto)) return { chiave: lato ? "coscia_" + lato : "coscia" };
  if (/^(polpaccio|polpacci|gamba)$/.test(resto)) return { chiave: lato ? "polpaccio_" + lato : "polpaccio" };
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

/* Dal testo OCR alle misure. Non lancia mai: ritorna sempre un esito leggibile. */
export function leggiFitdays(testoGrezzo) {
  const testo = String(testoGrezzo == null ? "" : testoGrezzo);
  const righe = testo.split(/\r?\n/).map((r) => r.trim()).filter(Boolean);
  const voci = {};
  const righeLette = [];
  for (let i = 0; i < righe.length; i += 1) {
    const riga = righe[i];
    const senzaCoda = riga.replace(/\s+\d{1,3}(?:[.,]\d{1,2})?\s*(cm)?\s*$/i, "").trim();
    const tentativi = senzaCoda && senzaCoda !== riga ? [riga, senzaCoda] : [riga];
    let voce = null; let usata = "";
    for (const t of tentativi) {
      const v = voceDaEtichetta(t);
      if (v) { voce = v; usata = t; break; }
    }
    if (!voce) continue;
    let valore = null;
    const dopo = riga.indexOf(usata) === 0 ? riga.slice(usata.length) : (usata === riga ? "" : riga);
    const stessaRiga = numeriDi(dopo);
    if (stessaRiga.length) valore = stessaRiga[0];
    else {
      for (let j = i + 1; j < Math.min(righe.length, i + 3); j += 1) {
        const prossima = righe[j];
        const prossimaSenzaCoda = prossima.replace(/\s+\d{1,3}(?:[.,]\d{1,2})?\s*(cm)?\s*$/i, "").trim();
        if (/^[a-z]/i.test(prossima) && (voceDaEtichetta(prossima) || voceDaEtichetta(prossimaSenzaCoda))) break;
        const ns = numeriDi(prossima);
        if (ns.length) { valore = ns[0]; break; }
      }
    }
    if (valore == null) continue;
    if (voci[voce.chiave] == null) voci[voce.chiave] = valore;
    righeLette.push({ chiave: voce.chiave, valore: valore });
  }

  const misure = {};
  SEMPLICI.forEach((k) => { if (voci[k] != null) misure[k] = voci[k]; });
  const compositi = [];
  COPPIE.forEach((c) => {
    const base = c[0]; const chiave = c[1]; const etichetta = c[2];
    const sx = voci[base + "_sx"]; const dx = voci[base + "_dx"];
    if (sx != null && dx != null) {
      const media = Math.round(((sx + dx) / 2) * 100) / 100;
      misure[chiave] = media;
      compositi.push({ chiave: chiave, etichetta: etichetta, media: media, sx: sx, dx: dx });
    } else if (sx != null || dx != null) {
      const solo = sx != null ? sx : dx;
      misure[chiave] = solo;
      compositi.push({ chiave: chiave, etichetta: etichetta, media: solo, sx: sx, dx: dx, lato: sx != null ? "sx" : "dx" });
    } else if (voci[base] != null) {
      misure[chiave] = voci[base];
      compositi.push({ chiave: chiave, etichetta: etichetta, media: voci[base], sx: null, dx: null });
    }
  });

  const data = dataDi(testo);
  const ora = oraDi(testo);
  if (!Object.keys(misure).length) {
    return {
      ok: false, data: data, ora: ora, voci: voci, misure: {}, compositi: [],
      motivo: "Nel testo dell'immagine non ho trovato circonferenze Fitdays: usa lo screenshot del report «Dati misurati» con le righe in cm."
    };
  }
  return { ok: true, data: data, ora: ora, voci: voci, misure: misure, compositi: compositi, righe: righeLette };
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
    (media.length ? ". " + media.join("; ") : "") + ". Controlla i campi e premi «Salva circonferenze».";
}

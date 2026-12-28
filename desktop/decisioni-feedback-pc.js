/* Barbell Diva B — v2.34: «Cosa fare questa settimana» in stile C Minimale elegante scelto da Alice (prima v2.32), Storico decisioni e
 * Feedback post-allenamento collegati ai dati veri.
 *
 * Prima: la card diceva «motore non attivo / Da costruire», lo Storico
 * «nessun registro» e il Feedback leggeva solo il journal di un backup
 * importato (0 voci anche con 119 sedute vere). Ora:
 *  - Feedback: voci dalle sedute vere (feedback telefono pump/fatica/dolore/
 *    energia/RPE + journal importato), RPE medio dichiarato con la fonte;
 *  - Cosa fare: decisione onesta da check-in recenti + RPE ultime sedute,
 *    con confidenza e fonti; nessun deload inventato senza segnali;
 *  - Storico: ricostruito settimana per settimana dalle sedute registrate,
 *    dichiarato come ricostruzione (non un registro del coach).
 * Sola lettura: nessun dato scritto, nessuna grafica ridisegnata (classi
 * esistenti ck-*), Sparki nota in docs/app-android-apk.md.
 */

const num = (v) => { if (v == null || v === "") return null; const n = Number(String(v).replace(",", ".")); return Number.isFinite(n) ? n : null; };
const esc = (v) => String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const itn = (n, d) => Number(n).toLocaleString("it-IT", { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 });

export function dataISO(v) {
  const t = String(v || "").trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
  if (m) return m[1] + "-" + m[2] + "-" + m[3];
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(t);
  if (m) return m[3] + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0");
  return "";
}
export function dataIt(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
  return m ? m[3] + "/" + m[2] + "/" + m[1] : "—";
}
const giorniFa = (iso, oggi) => {
  if (!iso || !oggi) return null;
  return Math.round((new Date(oggi + "T12:00:00") - new Date(iso + "T12:00:00")) / 86400000);
};

/* RPE di una seduta: feedback telefono, journal importato, o media serie. */
export function rpeSeduta(s) {
  const f = (s && s.feedback) || {};
  const diretto = num(f.rpe != null ? f.rpe : (s && s.jr ? s.jr.r : null));
  if (diretto != null && diretto >= 1 && diretto <= 10) return { valore: diretto, fonte: f.rpe != null ? "feedback" : "journal" };
  const serie = [];
  ((s && s.ex) || []).forEach((e) => ((e && e.cs) || []).forEach((st) => {
    const r = num(Array.isArray(st) ? st[2] : st && st.rpe);
    if (r != null && r >= 1 && r <= 10) serie.push(r);
  }));
  if (!serie.length) return null;
  return { valore: Math.round((serie.reduce((a, b) => a + b, 0) / serie.length) * 10) / 10, fonte: "serie" };
}

/* Voci feedback vere, dalla più recente. */
export function vociFeedback(sedute) {
  return (Array.isArray(sedute) ? sedute : []).map((s) => {
    const f = (s && s.feedback) || {};
    const jr = (s && s.jr) || {};
    const rpe = rpeSeduta(s);
    const voce = {
      data: dataISO(s && (s.d || s.data)),
      scheda: String((s && (s.sc || s.sessionCode)) || "").toUpperCase(),
      rpe: rpe ? rpe.valore : null,
      fonteRpe: rpe ? rpe.fonte : null,
      energia: num(f.energia != null ? f.energia : jr.e),
      pump: num(f.pump), fatica: num(f.fatica), dolore: num(f.dolore),
      nota: String((s && s.notaSeduta) || jr.nt || "").trim() || null
    };
    const ha = voce.rpe != null || voce.energia != null || voce.pump != null ||
      voce.fatica != null || voce.dolore != null || voce.nota;
    return ha && voce.data ? voce : null;
  }).filter(Boolean).sort((a, b) => b.data.localeCompare(a.data));
}

export function normalizzaCheckin(elenco) {
  return (Array.isArray(elenco) ? elenco : []).map((d) => {
    const x = (d && d.dato) || d || {};
    const v = x.valori || x;
    const data = dataISO(x.data || x.giorno || (d && d.id));
    if (!data) return null;
    const c = { data, energia: num(v.energia), sonno: num(v.sonno), doms: num(v.doms), stress: num(v.stress), fame: num(v.fame), mobilita: num(v.mobilita) };
    return [c.energia, c.sonno, c.doms, c.stress, c.fame, c.mobilita].some((n) => n != null) ? c : null;
  }).filter(Boolean).sort((a, b) => b.data.localeCompare(a.data));
}

/* La decisione della settimana: segnali veri, confidenza dichiarata. */
export function decisioneSettimana(sedute, checkin, oggiISO) {
  const oggi = dataISO(oggiISO) || new Date().toISOString().slice(0, 10);
  const voci = vociFeedback(sedute);
  const ck = normalizzaCheckin(checkin);
  const recenti = ck.filter((c) => { const g = giorniFa(c.data, oggi); return g != null && g >= 0 && g <= 3; });
  const ultimo = recenti[0] || null;
  const ultimeRpe = voci.filter((v) => v.rpe != null).slice(0, 3);
  const rpeMedio = ultimeRpe.length ? Math.round((ultimeRpe.reduce((a, v) => a + v.rpe, 0) / ultimeRpe.length) * 10) / 10 : null;
  const sedute7 = (Array.isArray(sedute) ? sedute : []).filter((s) => {
    const g = giorniFa(dataISO(s && (s.d || s.data)), oggi);
    return g != null && g >= 0 && g < 7;
  }).length;
  const fonti = [];
  if (ultimo) fonti.push("check-in " + dataIt(ultimo.data) +
    (ultimo.energia != null ? " · energia " + ultimo.energia + "/5" : "") +
    (ultimo.stress != null ? " · stress " + ultimo.stress + "/5" : "") +
    (ultimo.doms != null ? " · DOMS " + ultimo.doms + "/5" : ""));
  if (rpeMedio != null) fonti.push("RPE medio ultime " + ultimeRpe.length + " sedute: " + itn(rpeMedio, 1));
  fonti.push(sedute7 + (sedute7 === 1 ? " seduta" : " sedute") + " negli ultimi 7 giorni");
  const confidenza = ultimo && rpeMedio != null ? "alta" : (ultimo || rpeMedio != null ? "media" : "bassa");
  let titolo, testo;
  if (!ultimo && rpeMedio == null && !sedute7) {
    titolo = "Mi mancano i tuoi segnali";
    testo = "Nessun check-in recente e nessuna seduta con RPE: non invento niente. Fai il check-in sul telefono o chiudi una seduta col feedback, e qui compare la lettura vera.";
  } else if (ultimo && ((ultimo.energia != null && ultimo.energia <= 2) || (ultimo.stress != null && ultimo.stress >= 4))) {
    titolo = "Oggi più leggera";
    testo = "Il recupero è basso: tieni la scheda, tecnica pulita e niente carichi nuovi. Se serve, togli una serie agli esercizi pesanti.";
  } else if (ultimo && ultimo.doms != null && ultimo.doms >= 4) {
    titolo = "Recupero prima di tutto";
    testo = "DOMS " + ultimo.doms + "/5 nel check-in recente: sposta il distretto più indolenzito o togli una serie, poi rivaluta al prossimo check-in.";
  } else if (rpeMedio != null && rpeMedio >= 9) {
    titolo = "Mantieni, non forzare";
    testo = "RPE medio " + itn(rpeMedio, 1) + " sulle ultime sedute: stessi carichi e volume questa settimana, la progressione riparte quando l'RPE scende.";
  } else if (sedute7 >= 3) {
    titolo = "Continua così";
    testo = "La scheda sta funzionando: " + sedute7 + " sedute negli ultimi 7 giorni, nessun segnale di stop. Nessuna modifica necessaria questa settimana.";
  } else {
    titolo = "Continua così";
    testo = "Nessun segnale che dica di fermarti. Registra feedback e check-in, così la prossima lettura è più precisa.";
  }
  return { titolo, testo, fonti, confidenza, rpeMedio, sedute7, ultimoCheckin: ultimo };
}

/* Storico ricostruito per settimana ISO dalle sedute registrate. */
export function storicoDecisioni(sedute) {
  const perSettimana = new Map();
  (Array.isArray(sedute) ? sedute : []).forEach((s) => {
    const iso = dataISO(s && (s.d || s.data));
    if (!iso) return;
    const d = new Date(iso + "T12:00:00");
    const lunedi = new Date(d); lunedi.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    const chiave = lunedi.toISOString().slice(0, 10);
    if (!perSettimana.has(chiave)) perSettimana.set(chiave, []);
    perSettimana.get(chiave).push(s);
  });
  return Array.from(perSettimana.entries()).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 6).map(([lunedi, lista]) => {
    const rpe = lista.map(rpeSeduta).filter(Boolean);
    const medio = rpe.length ? Math.round((rpe.reduce((a, r) => a + r.valore, 0) / rpe.length) * 10) / 10 : null;
    const decisione = medio != null && medio >= 9 ? "RPE alto"
      : lista.length >= 3 ? "3+ sedute" : "poche sedute";
    return { settimanaDal: lunedi, sedute: lista.length, rpeMedio: medio, decisione };
  });
}

export function pittaDecisioniFeedback(doc, dati) {
  if (!doc || !doc.querySelector) return { pittato: false };
  const sedute = (dati && dati.sedute) || [];
  const checkin = (dati && dati.checkin) || [];
  const oggi = (dati && dati.oggi) || new Date().toISOString().slice(0, 10);
  let pittati = 0;

  /* Feedback post-allenamento */
  const p = doc.querySelector("#ck-fed-p");
  const ul = doc.querySelector("#ck-giorn");
  const voci = vociFeedback(sedute);
  const conRpe = voci.filter((v) => v.rpe != null);
  const media = conRpe.length ? Math.round((conRpe.reduce((a, v) => a + v.rpe, 0) / conRpe.length) * 10) / 10 : null;
  if (p) {
    p.innerHTML = voci.length
      ? voci.length + " voci compilate · RPE medio <b>" + (media == null ? "—" : itn(media, 1)) + "</b> su " + conRpe.length +
        " sedute · da " + esc(sedute.length) + " sedute registrate"
      : "0 voci compilate su " + esc(sedute.length) + " sedute registrate: il feedback si compila a fine workout sul telefono (pump, fatica, dolore, energia, RPE).";
    pittati += 1;
  }
  if (ul) {
    ul.innerHTML = voci.slice(0, 8).map((v) =>
      "<li><span class=\"ck-jd\">" + esc(dataIt(v.data).slice(0, 5)) + (v.scheda ? " " + esc(v.scheda) : "") + "</span>" +
      "<span class=\"ck-jb\">RPE <b>" + (v.rpe == null ? "—" : itn(v.rpe, 1)) + "</b></span>" +
      (v.energia != null ? "<span class=\"ck-jb\">Energia <b>" + esc(v.energia) + "</b></span>" : "") +
      (v.pump != null ? "<span class=\"ck-jb\">Pump <b>" + esc(v.pump) + "</b></span>" : "") +
      (v.dolore != null ? "<span class=\"ck-jb\">Dolore <b>" + esc(v.dolore) + "</b></span>" : "") +
      (v.nota ? "<em>«" + esc(v.nota) + "»</em>" : "") + "</li>").join("");
    pittati += 1;
  }

  /* Cosa fare questa settimana */
  const dec = decisioneSettimana(sedute, checkin, oggi);
  const tit = doc.querySelector("[data-decisione-titolo]");
  const txt = doc.querySelector("[data-decisione-testo]");
  const pill = doc.querySelector("[data-decisione-pill]");
  const nota = doc.querySelector("[data-decisione-nota]");
  const salute = doc.querySelector("[data-decisione-salute]");
  if (tit) { tit.innerHTML = "<span class=\"ck-fare-spark\">✦</span> " + esc(dec.titolo); pittati += 1; }
  /* v2.36: niente sticker in questa card (copriva le scritte, detto da Alice);
     lo sticker corona resta solo nel popup PR del workout. */
  const pills = doc.querySelector("[data-decisione-pills]");
  if (pills) {
    pills.innerHTML = "<span class=\"ck-tag\">" + esc(dec.sedute7) + (dec.sedute7 === 1 ? " seduta" : " sedute") + " · 7 giorni</span>" +
      "<span class=\"ck-tag\">confidenza " + esc(dec.confidenza) + "</span>" +
      (dec.rpeMedio == null ? "" : "<span class=\"ck-tag\">RPE " + itn(dec.rpeMedio, 1) + "</span>");
  }
  if (txt) { txt.textContent = dec.testo; pittati += 1; }
  if (pill) {
    const insufficienti = dec.confidenza === "bassa" && !dec.ultimoCheckin && dec.rpeMedio == null && !dec.sedute7;
    pill.textContent = insufficienti ? "dati insufficienti" : "aggiornata";
    pill.className = insufficienti ? "ck-pill mute" : "ck-pill ok";
  }
  const pillFeedback = doc.querySelector("[data-feedback-pill]");
  if (pillFeedback) {
    pillFeedback.textContent = voci.length ? "aggiornato" : "nessun feedback";
    pillFeedback.className = voci.length ? "ck-pill ok" : "ck-pill mute";
  }
  if (nota) nota.textContent = dec.fonti.join(" · ") + " — lettura dai tuoi dati, la decisione resta tua.";
  if (salute) salute.textContent = dec.ultimoCheckin
    ? "Readiness " + (dec.ultimoCheckin.energia == null ? "—" : dec.ultimoCheckin.energia + "/5") + " · " + dataIt(dec.ultimoCheckin.data)
    : "Readiness non registrato";

  /* Storico decisioni */
  const storico = doc.querySelector("[data-storico-decisioni]");
  if (storico) {
    const righe = storicoDecisioni(sedute);
    storico.innerHTML = righe.length
      ? righe.map((r) =>
        "<div class=\"ck-storico-riga\"><span class=\"ck-storico-data\">" + esc(dataIt(r.settimanaDal).slice(0, 5)) + "</span>" +
        "<span class=\"ck-storico-meta\">" + esc(r.sedute) + (r.sedute === 1 ? " seduta" : " sedute") +
        (r.rpeMedio == null ? "" : " · RPE " + itn(r.rpeMedio, 1)) + "</span>" +
        "<span class=\"ck-storico-stato\">" + esc(r.decisione) + "</span></div>").join("") +
        "<p class=\"ck-piede-card\">Dalle sedute registrate, settimana per settimana.</p>"
      : "<div class=\"ck-vuoto-c\"><span class=\"ck-ic-vuoto\">!</span><div><b>Nessuna seduta registrata</b>" +
        "<p>Lo storico nasce dalle sedute vere: appena ne chiudi una sul telefono, qui compare la settimana.</p></div></div>";
    pittati += 1;
  }
  return { pittato: pittati > 0, voci: voci.length, decisione: dec.titolo };
}

/* Avvio: ascolta sedute e check-in già letti dalle altre card, senza
 * letture nuove. Signature per non ridipingere a vuoto. */
export function avviaDecisioniFeedback(opz) {
  const o = opz || {};
  const doc = o.documento || (typeof document !== "undefined" ? document : null);
  const win = o.finestra || (typeof window !== "undefined" ? window : null);
  if (!doc || !win) return null;
  let elencoCheckin = [];
  let firma = "";
  const ridipingi = () => {
    const sedute = (win.BD_LB && win.BD_LB.sedute) || [];
    const f = sedute.length + "|" + elencoCheckin.length + "|" +
      (sedute[0] ? String(sedute[0].d || sedute[0].data || "") : "") + "|" +
      vociFeedback(sedute).length;
    if (f === firma) return;
    firma = f;
    try { pittaDecisioniFeedback(doc, { sedute, checkin: elencoCheckin }); } catch (e) { /* pagina resta com'è */ }
  };
  win.addEventListener("bd-schermate-telefono", (e) => {
    if (e && e.detail && Array.isArray(e.detail.elenco)) elencoCheckin = e.detail.elenco;
    ridipingi();
  });
  win.addEventListener("bd-sedute", ridipingi);
  ridipingi();
  const timer = win.setInterval ? win.setInterval(ridipingi, 3000) : null;
  return { ridipingi, ferma: () => { if (timer && win.clearInterval) win.clearInterval(timer); } };
}

if (typeof document !== "undefined" && typeof window !== "undefined") {
  window.BD_DECISIONI_PC = { pittaDecisioniFeedback, decisioneSettimana, storicoDecisioni, vociFeedback, avviaDecisioniFeedback };
  avviaDecisioniFeedback();
}

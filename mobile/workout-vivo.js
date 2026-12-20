/* Barbell Diva · telefono — v2.20 «workout vivo» (richieste dopo la prova in
 * palestra): spunta «fatto» per serie con timer recupero automatico,
 * metronomo TUT vero, tastiera numerica in-app (niente tastiera del
 * telefono sui kg/reps/RPE/RIR, note leggibili mentre scrive), Diva Bot
 * attiva e spostabile durante l'allenamento, popup PR con fuochi
 * d'artificio, «Condividi allenamento» vero.
 *
 * Vive accanto a telefono.js (che non importa): si aggancia con listener
 * propri in cattura per i tasti che prima erano finti (data-salva
 * metronomo / condividi / timer recupero) e legge sessione/storico dalle
 * prese globali. Le funzioni pure in testa sono quelle provate dai test.
 */

import { secondiRecupero, testoSecondi, suonaFine } from "./sessione.js";
import { markupSticker } from "../comune/diva-sticker.js";

const t = (v) => (v == null ? "" : String(v).trim());
export const RECUPERO_SERIE_DEFAULT = 90; /* dichiarato in UI se la scheda non ha REC */
export const TUT_DEFAULT = "2-0-2"; /* dichiarato in UI se la scheda non ha TUT */

export function numeroDi(v) {
  const n = Number(String(v == null ? "" : v).replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

/* --- metronomo TUT -------------------------------------------------------- */
/* «2-0-2» → eccentrica 2s, pausa 0 (saltata), concentrica 2s. «3-1-2-1»
 * aggiunge la pausa in alto. Separatore anche / o spazio. Senza TUT
 * leggibile si torna al default dichiarato, mai un tempo inventato di
 * nascosto: `daScheda:false` lo dice alla UI. */
const NOMI_FASI = ["Scendi (eccentrica)", "Pausa in basso", "Sali (concentrica)", "Pausa in alto"];
export function fasiTut(tut) {
  const grezzo = t(tut);
  const pezzi = grezzo.split(/[-/\s]+/).map((p) => numeroDi(p)).filter((n) => n != null && n >= 0 && n <= 30);
  if (pezzi.length < 2 || pezzi.every((n) => n === 0)) {
    return { daScheda: false, testo: TUT_DEFAULT, fasi: fasiTut(TUT_DEFAULT).fasi };
  }
  const fasi = pezzi.slice(0, 4)
    .map((secondi, i) => ({ nome: NOMI_FASI[i] || "Fase " + (i + 1), secondi }))
    .filter((f) => f.secondi > 0);
  return { daScheda: true, testo: grezzo, fasi };
}

/* --- timer recupero tra serie -------------------------------------------- */
export function durataRecuperoSerie(riga) {
  const rec = riga && t(riga.rec != null ? riga.rec : riga.REC);
  if (rec) return { secondi: secondiRecupero(riga), daScheda: true, testo: "REC " + rec + " dalla scheda" };
  return { secondi: RECUPERO_SERIE_DEFAULT, daScheda: false, testo: "default " + testoSecondi(RECUPERO_SERIE_DEFAULT) + " (scheda senza REC)" };
}

/* --- PR ------------------------------------------------------------------- */
export function chiaveStorico(nome) {
  return String(nome || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/\b\d+\s*[x×]\s*\d*\b/g, " ").replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
}
const ALIAS_PR = { "pendulum glutei": "pendulum focus glutei", "pendulum focus gluteo": "pendulum focus glutei", "squat jump": "jump squat", "pendaly row": "pendlay row", "tapins roulant": "tapis roulant" };

/* Il meglio storico dell'esercizio dalle occorrenze pubblicate dal PC:
 * carico massimo e, a quel carico, le ripetizioni massime; più le
 * ripetizioni massime in assoluto (per esercizi a corpo libero). */
export function meglioStorico(storico, nome) {
  const chiave = chiaveStorico(nome);
  const voce = storico && (storico[ALIAS_PR[chiave] || chiave] || storico[chiave]);
  const occ = voce && Array.isArray(voce.occorrenze) ? voce.occorrenze : [];
  let kg = null, ripAlKg = null, rip = null;
  occ.forEach((o) => (Array.isArray(o.serie) ? o.serie : []).forEach((x) => {
    const k = numeroDi(x && x.kg), r = numeroDi(x && (x.reps != null ? x.reps : x.rip));
    if (r != null && r > 0 && (rip == null || r > rip)) rip = r;
    if (k != null && k > 0) {
      if (kg == null || k > kg) { kg = k; ripAlKg = r; }
      else if (k === kg && r != null && (ripAlKg == null || r > ripAlKg)) ripAlKg = r;
    }
  }));
  if (kg == null && rip == null) return null;
  return { kg, ripAlKg, rip, nome: (voce && voce.nome) || nome };
}

/* PR vero solo contro uno storico vero: più carico, oppure stesso carico
 * con più ripetizioni, oppure (senza carichi storici) più ripetizioni. */
export function eRecord(meglio, kg, rip) {
  if (!meglio) return null;
  const k = numeroDi(kg), r = numeroDi(rip);
  if (k != null && k > 0 && meglio.kg != null) {
    if (k > meglio.kg) return { tipo: "carico", testo: String(k).replace(".", ",") + " kg (prima " + String(meglio.kg).replace(".", ",") + " kg)" };
    if (k === meglio.kg && r != null && meglio.ripAlKg != null && r > meglio.ripAlKg)
      return { tipo: "ripetizioni", testo: String(k).replace(".", ",") + " kg × " + r + " (prima × " + meglio.ripAlKg + ")" };
    return null;
  }
  if ((k == null || k <= 0) && meglio.kg == null && r != null && meglio.rip != null && r > meglio.rip)
    return { tipo: "ripetizioni", testo: r + " ripetizioni (prima " + meglio.rip + ")" };
  return null;
}

/* --- condividi ------------------------------------------------------------ */
export function testoRiepilogo(snap, info) {
  const i = info || {};
  const esercizi = snap && Array.isArray(snap.esercizi) ? snap.esercizi : [];
  const righe = ["💜 Barbell Diva — allenamento" +
    (i.scheda ? " · Scheda " + i.scheda : "") + (i.settimana ? " · S" + i.settimana : "") +
    (i.giorno ? " · " + i.giorno : "")];
  let serieFatte = 0, serieScritte = 0;
  esercizi.forEach((e) => {
    const serie = (Array.isArray(e.righe) ? e.righe : [])
      .map((r) => {
        const scritta = [r.kg, r.rip, r.rpe, r.rir].some((v) => t(v));
        if (scritta) serieScritte += 1;
        if (r.fatto) serieFatte += 1;
        if (!scritta && !r.fatto) return "";
        return (r.fatto ? "✓ " : "") + [t(r.kg) ? t(r.kg) + " kg" : "", t(r.rip) ? "× " + t(r.rip) : "",
          t(r.rpe) ? "RPE " + t(r.rpe) : "", t(r.rir) ? "RIR " + t(r.rir) : ""].filter(Boolean).join(" ");
      }).filter(Boolean);
    if (serie.length || t(e.nota)) {
      righe.push("", "🏋️ " + (e.nome || "Esercizio"));
      serie.forEach((s, n) => righe.push("  S" + (n + 1) + " " + s));
      if (t(e.nota)) righe.push("  📝 " + t(e.nota));
    }
  });
  righe.push("", serieFatte + " serie spuntate ✓ · " + serieScritte + " serie scritte", "Lift. Slay. Repeat. 💪");
  return righe.join("\n");
}

/* Web Share se c'è, altrimenti copia negli appunti, altrimenti lo dice.
 * Mai «condiviso» finto: l'esito dice la via vera o il motivo. */
export async function condividiTesto(testo, nav) {
  const n = nav || (typeof navigator !== "undefined" ? navigator : null);
  if (!t(testo)) return { ok: false, motivo: "niente da condividere: scrivi almeno una serie" };
  if (n && typeof n.share === "function") {
    try { await n.share({ title: "Barbell Diva — allenamento", text: testo }); return { ok: true, via: "share" }; }
    catch (e) {
      if (e && e.name === "AbortError") return { ok: false, annullato: true, motivo: "condivisione annullata" };
      /* share fallita: si prova la copia prima di arrendersi */
    }
  }
  if (n && n.clipboard && typeof n.clipboard.writeText === "function") {
    try { await n.clipboard.writeText(testo); return { ok: true, via: "appunti" }; }
    catch (e) { return { ok: false, motivo: "copia negli appunti non riuscita" }; }
  }
  return { ok: false, motivo: "questo browser non offre condivisione né copia" };
}

/* --- frasi Diva Bot contestuali ------------------------------------------ */
export const FRASI_DIVA = {
  inizio: ["Si parte, diva! Prima serie pulita e poi si vola 💜", "Scheda in mano, cattiveria pronta 😈💪", "Oggi si costruisce, una serie alla volta ✨"],
  serie: ["Serie fatta! Segnata ✓ Ora respira, te lo sei guadagnato 💜", "Brava! Una in meno, muscoli in più 🍑", "Così si fa, diva! ✓ Prossima quando sei pronta", "Spuntata! Il recupero parte da solo, tu pensa a respirare 🌸"],
  recupero: ["Respira… il timer ti chiama lui ⏱💜", "Recupero sacro: acqua, aria, sguardo cattivo 😈", "Non scappare, diva: tra poco si riparte 💪"],
  meta: ["Metà scheda, diva! Il più è fatto 💜🔥", "Sei a metà e ancora bellissima. Continua così ✨"],
  ultimo: ["Ultimo esercizio! Chiudilo da regina 👑💜", "Ultimo sforzo, diva: poi gloria e doccia 🚿✨"],
  pr: ["BRAVAAA! Nuovo record personale! 🎆👑💜", "PR! Te l'avevo detto che sei una diva vera 🎆💪"]
};
export function fraseDiva(contesto, giro) {
  const elenco = FRASI_DIVA[contesto] || FRASI_DIVA.inizio;
  return elenco[Math.abs(Math.round(Number(giro) || 0)) % elenco.length];
}
export function contestoDiva(snap) {
  const esercizi = snap && Array.isArray(snap.esercizi) ? snap.esercizi : [];
  const corrente = snap ? Number(snap.corrente) || 1 : 1;
  if (esercizi.length > 1 && corrente >= esercizi.length) return "ultimo";
  if (esercizi.length > 2 && corrente >= Math.ceil(esercizi.length / 2)) return "meta";
  return "inizio";
}

/* --- tastiera: logica dei tasti ------------------------------------------ */
export function applicaTasto(valore, tasto, campo) {
  let v = t(valore);
  if (tasto === "cancella") return v.slice(0, -1);
  if (tasto === "svuota") return "";
  if (tasto === ",") {
    if (campo !== "kg" || v.includes(",") || v.includes(".")) return v;
    return (v || "0") + ",";
  }
  if (/^\d$/.test(tasto)) {
    if (v.replace(",", "").length >= 6) return v;
    return v === "0" ? tasto : v + tasto;
  }
  if (/^[+-]/.test(tasto)) {
    const delta = numeroDi(tasto);
    const base = numeroDi(v) || 0;
    const nuovo = Math.max(0, Math.round((base + delta) * 100) / 100);
    return String(nuovo).replace(".", ",");
  }
  return v;
}

/* ============================================================================
   DOM — overlay dentro #telefono (cover piena, niente banda sotto).
   ============================================================================ */
const doc = () => (typeof document !== "undefined" ? document : null);
const win = () => (typeof window !== "undefined" ? window : {});
const telefonoEl = () => { const d = doc(); return d ? (d.getElementById("telefono") || d.body) : null; };
const sessione = () => win().BD_SESSIONE || null;
const botSvg = (x) => { const T = win().BD_TELEFONO; return T && T.botDiva ? T.botDiva(x) : ""; };
const esc = (v) => String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function toastVivo(msg) {
  const d = doc(); if (!d) return;
  let n = d.querySelector("[data-vivo-toast]");
  if (!n) { n = d.createElement("div"); n.className = "toast"; n.setAttribute("data-vivo-toast", "1"); d.body.appendChild(n); }
  n.textContent = msg; n.classList.add("on");
  clearTimeout(n._tm); n._tm = setTimeout(() => n.classList.remove("on"), 3000);
}

/* --- Diva Bot spostabile -------------------------------------------------- */
const CHIAVE_POS_DIVA = "bd-b.v1.divaPos";
let divaEl = null, giroFrase = 0, timerFrasi = null;
function posDivaSalvata() {
  try { const p = JSON.parse(localStorage.getItem(CHIAVE_POS_DIVA) || "null"); if (p && isFinite(p.x) && isFinite(p.y)) return p; } catch (e) {}
  return null;
}
export function limitaPosDiva(x, y, larghezza, altezza, wEl, hEl) {
  return {
    x: Math.max(4, Math.min(Math.max(4, larghezza - wEl - 4), x)),
    y: Math.max(4, Math.min(Math.max(4, altezza - hEl - 72), y)) /* mai sopra la nav */
  };
}
function piazzaDiva() {
  if (!divaEl) return;
  const box = telefonoEl(); if (!box) return;
  const p = posDivaSalvata();
  const r = box.getBoundingClientRect();
  const w = divaEl.offsetWidth || 220, h = divaEl.offsetHeight || 84;
  const pos = p
    ? limitaPosDiva(p.x * r.width, p.y * r.height, r.width, r.height, w, h)
    : limitaPosDiva(r.width - w - 8, r.height - h - 84, r.width, r.height, w, h);
  divaEl.style.left = pos.x + "px"; divaEl.style.top = pos.y + "px";
  divaEl.style.right = "auto"; divaEl.style.bottom = "auto";
}
export function parlaDiva(contesto, frase) {
  if (!divaEl) montaDiva();
  if (!divaEl) return false;
  giroFrase += 1;
  const bolla = divaEl.querySelector("[data-diva-frase]");
  if (bolla) bolla.textContent = frase || fraseDiva(contesto, giroFrase);
  const bot = divaEl.querySelector("[data-diva-bot]");
  if (bot) bot.innerHTML = botSvg(contesto === "pr" || contesto === "serie" ? "happy" : contesto === "recupero" ? "idle" : "focus");
  divaEl.classList.remove("diva-pop", "diva-solo-bot"); void divaEl.offsetWidth; divaEl.classList.add("diva-pop");
  /* Il fumetto si ritira dopo 7s: resta solo la robottina, così non copre
   * spunte e pulsanti critici; alla prossima frase ricompare. */
  clearTimeout(divaEl._nascondi);
  divaEl._nascondi = setTimeout(() => { if (divaEl) { divaEl.classList.add("diva-solo-bot"); piazzaDiva(); } }, 7000);
  return true;
}
function montaDiva() {
  const d = doc(); const box = telefonoEl();
  if (!d || !box) return null;
  if (divaEl && divaEl.isConnected) { piazzaDiva(); return divaEl; }
  divaEl = d.createElement("div");
  divaEl.className = "diva-viva";
  divaEl.setAttribute("data-diva-viva", "1");
  divaEl.innerHTML = '<div class="diva-bolla" data-diva-frase role="status" aria-live="polite"></div>' +
    '<div class="diva-bot" data-diva-bot title="Trascinami dove vuoi" aria-label="Diva Bot: trascina per spostarla">' + botSvg("focus") + '</div>';
  box.appendChild(divaEl);
  /* drag touch+mouse con Pointer Events; posizione ricordata in frazioni
   * dello schermo, così cover→aperto non la perde fuori campo. */
  let drag = null;
  divaEl.addEventListener("pointerdown", (ev) => {
    const r = divaEl.getBoundingClientRect();
    drag = { dx: ev.clientX - r.left, dy: ev.clientY - r.top, mosso: false };
    try { divaEl.setPointerCapture(ev.pointerId); } catch (e) {}
  });
  divaEl.addEventListener("pointermove", (ev) => {
    if (!drag) return;
    const boxR = telefonoEl().getBoundingClientRect();
    const pos = limitaPosDiva(ev.clientX - boxR.left - drag.dx, ev.clientY - boxR.top - drag.dy,
      boxR.width, boxR.height, divaEl.offsetWidth, divaEl.offsetHeight);
    if (Math.abs(ev.movementX || 0) + Math.abs(ev.movementY || 0) > 0) drag.mosso = true;
    divaEl.style.left = pos.x + "px"; divaEl.style.top = pos.y + "px";
  });
  const fineDrag = () => {
    if (!drag) return;
    const boxR = telefonoEl().getBoundingClientRect();
    try {
      localStorage.setItem(CHIAVE_POS_DIVA, JSON.stringify({
        x: (parseFloat(divaEl.style.left) || 0) / Math.max(1, boxR.width),
        y: (parseFloat(divaEl.style.top) || 0) / Math.max(1, boxR.height)
      }));
    } catch (e) {}
    drag = null;
  };
  divaEl.addEventListener("pointerup", fineDrag);
  divaEl.addEventListener("pointercancel", fineDrag);
  piazzaDiva();
  return divaEl;
}
function smontaDiva() {
  if (timerFrasi) { clearInterval(timerFrasi); timerFrasi = null; }
  if (divaEl) { divaEl.remove(); divaEl = null; }
}

/* --- pannello timer recupero serie + metronomo ---------------------------- */
let pannello = null, timerSerie = null, metronomo = null;
function chiudiPannello() {
  if (timerSerie) { clearInterval(timerSerie); timerSerie = null; }
  fermaMetronomo();
  if (pannello) { pannello.remove(); pannello = null; }
}
/* Pannello/tastiera in basso non devono coprire la Diva: sale sopra. */
function sollevaDiva(sopraEl) {
  if (!divaEl || !sopraEl) return;
  const boxR = telefonoEl().getBoundingClientRect();
  const r = sopraEl.getBoundingClientRect();
  const y = r.top - boxR.top - (divaEl.offsetHeight || 84) - 8;
  if (y > 70) divaEl.style.top = y + "px";
}
function apriPannello(html) {
  const d = doc(); const box = telefonoEl();
  if (!d || !box) return null;
  chiudiPannello();
  pannello = d.createElement("div");
  pannello.className = "vivo-pannello";
  pannello.setAttribute("data-vivo-pannello", "1");
  pannello.innerHTML = html;
  box.appendChild(pannello);
  sollevaDiva(pannello);
  return pannello;
}

export function avviaTimerSerie(opz) {
  const o = opz || {};
  const durata = o.secondi != null ? { secondi: o.secondi, daScheda: !!o.daScheda, testo: o.testo || "" }
    : durataRecuperoSerie(o.riga);
  let resto = Math.max(1, Math.round(durata.secondi));
  const el = apriPannello(
    '<div class="vivo-testa"><b>⏱ Recupero tra serie</b><span class="sub">' + esc(durata.testo) + '</span>' +
    '<button type="button" class="vivo-x" data-vivo-chiudi aria-label="Chiudi timer">✕</button></div>' +
    '<div class="vivo-count" data-vivo-count>' + testoSecondi(resto) + '</div>' +
    '<div class="vivo-barra"><i data-vivo-barra style="width:0%"></i></div>' +
    '<div class="row"><button type="button" class="btn sec" data-vivo-piu30>+30s</button>' +
    '<button type="button" class="btn sec" data-vivo-annulla>Annulla</button></div>');
  if (!el) return null;
  if (!o.silenzioso) parlaDiva("recupero");
  const totale0 = resto;
  const disegna = () => {
    const c = el.querySelector("[data-vivo-count]"); if (c) c.textContent = testoSecondi(resto);
    const b = el.querySelector("[data-vivo-barra]");
    if (b) b.style.width = Math.min(100, Math.round(((totale0 - resto) / Math.max(1, totale0)) * 100)) + "%";
  };
  disegna();
  timerSerie = setInterval(() => {
    resto -= 1;
    if (resto <= 0) {
      clearInterval(timerSerie); timerSerie = null;
      const c = el.querySelector("[data-vivo-count]"); if (c) c.textContent = "VIA! 💪";
      suonaFine({ finestra: win() });
      parlaDiva("serie", "Recupero finito, diva: prossima serie! 💪💜");
      setTimeout(() => { if (pannello === el) chiudiPannello(); }, 2500);
      return;
    }
    disegna();
  }, 1000);
  el.querySelector("[data-vivo-piu30]").addEventListener("click", () => { resto += 30; disegna(); });
  el.querySelector("[data-vivo-annulla]").addEventListener("click", chiudiPannello);
  el.querySelector("[data-vivo-chiudi]").addEventListener("click", chiudiPannello);
  return { resto: () => resto, chiudi: chiudiPannello };
}

function fermaMetronomo() {
  if (metronomo) { clearInterval(metronomo.id); metronomo = null; }
}
export function avviaMetronomo(opz) {
  const o = opz || {};
  const S = sessione();
  const e = S && S.esercizio ? S.esercizio() : null;
  const tut = o.tut != null ? o.tut : (e && e.riga ? e.riga.tut : "");
  const info = fasiTut(tut);
  const el = apriPannello(
    '<div class="vivo-testa"><b>🎵 Metronomo TUT ' + esc(info.testo) + '</b>' +
    '<span class="sub">' + (info.daScheda ? "dalla scheda" : "default dichiarato: scheda senza TUT") + '</span>' +
    '<button type="button" class="vivo-x" data-vivo-chiudi aria-label="Chiudi metronomo">✕</button></div>' +
    '<div class="vivo-fase" data-metro-fase>Pronta?</div>' +
    '<div class="vivo-count" data-metro-count>▶</div>' +
    '<div class="sub" data-metro-giro style="text-align:center"></div>' +
    '<div class="row"><button type="button" class="btn" data-metro-toggle>▶ Avvia</button>' +
    '<button type="button" class="btn sec" data-vivo-chiudi>Chiudi</button></div>');
  if (!el) return null;
  let fase = 0, secondo = 0, giro = 0, attivo = false;
  const faseEl = el.querySelector("[data-metro-fase]");
  const countEl = el.querySelector("[data-metro-count]");
  const giroEl = el.querySelector("[data-metro-giro]");
  const toggle = el.querySelector("[data-metro-toggle]");
  const mostra = () => {
    const f = info.fasi[fase % info.fasi.length];
    faseEl.textContent = f.nome;
    countEl.textContent = String(Math.ceil(f.secondi - secondo));
    giroEl.textContent = "ripetizione " + (giro + 1) + " · " + info.fasi.map((x) => x.secondi).join("-");
  };
  const passo = () => {
    const f = info.fasi[fase % info.fasi.length];
    secondo += 1;
    if (secondo >= f.secondi) {
      secondo = 0; fase += 1;
      if (fase % info.fasi.length === 0) giro += 1;
      suonaFine({ finestra: win(), note: [[1318, 0, 0.14]], vibra: [60] }); /* cambio fase: bip alto */
    } else {
      suonaFine({ finestra: win(), note: [[880, 0, 0.08]], vibra: [25] });
    }
    mostra();
  };
  toggle.addEventListener("click", () => {
    attivo = !attivo;
    toggle.textContent = attivo ? "■ Ferma" : "▶ Avvia";
    if (attivo) { mostra(); suonaFine({ finestra: win(), note: [[1318, 0, 0.12]], vibra: [40] }); metronomo = { id: setInterval(passo, 1000) }; }
    else fermaMetronomo();
  });
  el.querySelectorAll("[data-vivo-chiudi]").forEach((b) => b.addEventListener("click", chiudiPannello));
  if (o.avviaSubito) toggle.click();
  return { fasi: info.fasi, daScheda: info.daScheda, chiudi: chiudiPannello };
}

/* --- popup PR ------------------------------------------------------------- */
export function mostraPr(nome, record) {
  const d = doc(); const box = telefonoEl();
  if (!d || !box) return false;
  chiudiPr();
  const velo = d.createElement("div");
  velo.className = "mo mo-messaggio pr-velo";
  velo.setAttribute("data-pr-popup", "1");
  velo.setAttribute("role", "dialog"); velo.setAttribute("aria-modal", "true");
  const fuochi = Array.from({ length: 36 }, (_, i) =>
    '<i style="left:' + ((i * 29) % 100) + '%;top:' + ((i * 41) % 70) + '%;background:' +
    ["#ff4fa3", "#a855f7", "#ffd166", "#7be0a8", "#8fd3ff"][i % 5] +
    ';animation-delay:' + ((i % 9) * 0.13) + 's"></i>').join("");
  velo.innerHTML = '<div class="modal messaggio-atleta pr-carta"><div class="pr-fuochi" aria-hidden="true">' + fuochi + '</div>' +
    '<div class="messaggio-testa"><div class="bubble messaggio-fumetto">' + esc(fraseDiva("pr", giroFrase + 1)) + '</div>' +
    '<div class="bot messaggio-bot">' + botSvg("cele") + '</div></div>' +
    '<div class="pr-sticker" aria-hidden="true">' + markupSticker("cele") + '</div>' +
    '<div class="eyebrow">🎆 Nuovo record personale</div>' +
    '<h3 style="font-size:22px">' + esc(nome) + '</h3>' +
    '<p class="messaggio-testo">' + esc(record && record.testo ? record.testo : "") + '</p>' +
    '<button type="button" class="btn" data-pr-chiudi>Grazie Diva! 💜</button></div>';
  box.appendChild(velo); /* sopra pannello timer e Diva (z-index .pr-velo) */
  velo.querySelector("[data-pr-chiudi]").addEventListener("click", chiudiPr);
  velo.addEventListener("click", (ev) => { if (ev.target === velo) chiudiPr(); });
  suonaFine({ finestra: win(), note: [[880, 0, 0.15], [1174, 0.18, 0.15], [1568, 0.36, 0.3]], vibra: [120, 60, 120, 60, 220] });
  parlaDiva("pr");
  return true;
}
export function chiudiPr() {
  const d = doc(); if (!d) return false;
  const n = d.querySelector("[data-pr-popup]");
  if (n) { n.remove(); return true; }
  return false;
}

/* --- tastiera in-app ------------------------------------------------------ */
let tastiera = null; /* {el, input, campo, tipo:'numeri'|'testo'} */
export function tastieraAperta() { return !!tastiera; }
export function chiudiTastiera() {
  if (!tastiera) return false;
  tastiera.el.remove();
  tastiera = null;
  const schermo = doc() && doc().getElementById("schermo");
  if (schermo) schermo.classList.remove("con-tastiera");
  return true;
}
function aggiornaCampo(input) {
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
  const anteprima = tastiera && tastiera.el.querySelector("[data-tastiera-valore]");
  if (anteprima) anteprima.textContent = input.value || input.placeholder || "—";
}
function apriTastieraNumeri(input) {
  const d = doc(); const box = telefonoEl();
  if (!d || !box) return;
  chiudiTastiera();
  const campo = input.dataset.ls || "kg";
  const etichette = { kg: "Chilogrammi", rip: "Ripetizioni", rpe: "RPE (1-10)", rir: "RIR (rip. in riserva)" };
  const el = d.createElement("div");
  el.className = "tastiera-viva";
  el.setAttribute("data-tastiera-viva", campo);
  const passi = campo === "kg" ? ["-2,5", "-1", "+1", "+2,5"] : ["-1", "+1"];
  el.innerHTML =
    '<div class="tastiera-testa"><span>' + esc(etichette[campo] || campo) + '</span>' +
    '<b data-tastiera-valore>' + esc(input.value || input.placeholder || "—") + '</b>' +
    '<button type="button" class="vivo-x" data-tasto-chiudi aria-label="Chiudi tastiera">✕</button></div>' +
    '<div class="tastiera-passi">' + passi.map((p) =>
      '<button type="button" data-tasto="' + p + '">' + p.replace("-", "−") + '</button>').join("") +
    '<button type="button" data-tasto="svuota">C</button></div>' +
    '<div class="tastiera-griglia">' +
    ["1", "2", "3", "4", "5", "6", "7", "8", "9", ",", "0", "cancella"].map((k) =>
      '<button type="button" data-tasto="' + k + '"' + (k === "," && campo !== "kg" ? " disabled" : "") + '>' +
      (k === "cancella" ? "⌫" : k) + '</button>').join("") + '</div>' +
    '<div class="row"><button type="button" class="btn sec" data-tasto-prossimo>Prossimo campo ›</button>' +
    '<button type="button" class="btn" data-tasto-fatto>✓ Fatto</button></div>';
  box.appendChild(el);
  sollevaDiva(el);
  tastiera = { el, input, campo, tipo: "numeri" };
  const schermo = d.getElementById("schermo");
  if (schermo) schermo.classList.add("con-tastiera");
  try { input.scrollIntoView({ block: "center", behavior: "smooth" }); } catch (e) {}
  el.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-tasto],[data-tasto-chiudi],[data-tasto-fatto],[data-tasto-prossimo]");
    if (!b) return;
    ev.preventDefault();
    if (b.hasAttribute("data-tasto-chiudi") || b.hasAttribute("data-tasto-fatto")) { chiudiTastiera(); return; }
    if (b.hasAttribute("data-tasto-prossimo")) {
      const campi = Array.from(d.querySelectorAll("[data-ls]"));
      const prossimo = campi[campi.indexOf(input) + 1];
      if (prossimo) apriTastieraNumeri(prossimo); else chiudiTastiera();
      return;
    }
    input.value = applicaTasto(input.value, b.dataset.tasto, campo);
    aggiornaCampo(input);
  });
}
/* Note: tastiera lettere compatta con anteprima grande in testa — il testo
 * si legge mentre si scrive e il campo resta sopra la tastiera (layout
 * spostato con .con-tastiera), niente tastiera del telefono a coprire. */
function apriTastieraTesto(input) {
  const d = doc(); const box = telefonoEl();
  if (!d || !box) return;
  chiudiTastiera();
  const el = d.createElement("div");
  el.className = "tastiera-viva tastiera-testo";
  el.setAttribute("data-tastiera-viva", "nota");
  const righe = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
  el.innerHTML =
    '<div class="tastiera-testa"><span>📝 Nota</span>' +
    '<button type="button" class="vivo-x" data-tasto-chiudi aria-label="Chiudi tastiera">✕</button></div>' +
    '<div class="tastiera-anteprima" data-tastiera-valore>' + esc(input.value || "scrivi la nota…") + '</div>' +
    righe.map((r) => '<div class="tastiera-riga">' + r.split("").map((k) =>
      '<button type="button" data-lettera="' + k + '">' + k + '</button>').join("") + '</div>').join("") +
    '<div class="tastiera-riga"><button type="button" data-lettera=" " style="flex:3">spazio</button>' +
    '<button type="button" data-lettera="cancella">⌫</button>' +
    '<button type="button" data-lettera="punto">.</button>' +
    '<button type="button" class="tastiera-ok" data-tasto-fatto>✓ Fatto</button></div>';
  box.appendChild(el);
  sollevaDiva(el);
  tastiera = { el, input, campo: "nota", tipo: "testo" };
  const schermo = d.getElementById("schermo");
  if (schermo) schermo.classList.add("con-tastiera");
  try { input.scrollIntoView({ block: "center", behavior: "smooth" }); } catch (e) {}
  el.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-lettera],[data-tasto-chiudi],[data-tasto-fatto]");
    if (!b) return;
    ev.preventDefault();
    if (b.hasAttribute("data-tasto-chiudi") || b.hasAttribute("data-tasto-fatto")) { chiudiTastiera(); return; }
    const k = b.dataset.lettera;
    if (k === "cancella") input.value = String(input.value || "").slice(0, -1);
    else if (k === "punto") input.value = String(input.value || "") + ".";
    else input.value = String(input.value || "") + k;
    const anteprima = el.querySelector("[data-tastiera-valore]");
    if (anteprima) anteprima.textContent = input.value || "scrivi la nota…";
    aggiornaCampo(input);
    if (anteprima) anteprima.textContent = input.value || "scrivi la nota…";
  });
}

/* --- spunta serie --------------------------------------------------------- */
function suSpunta(bottone) {
  const S = sessione();
  const rigaEl = bottone.closest(".sr");
  const bl = bottone.closest(".setblk");
  if (!rigaEl || !bl || !S) return;
  const indiceSerie = Array.from(bl.querySelectorAll(".sr")).indexOf(rigaEl) + 1;
  const n = S.corrente ? S.corrente() : 1;
  const prima = bottone.getAttribute("aria-pressed") === "true";
  const fatto = !prima;
  bottone.setAttribute("aria-pressed", String(fatto));
  bottone.classList.toggle("on", fatto);
  bottone.textContent = fatto ? "✓" : "";
  rigaEl.classList.toggle("sr-fatta", fatto);
  if (S.scrivi) S.scrivi(n, indiceSerie, "fatto", fatto);
  /* bozza subito: la spunta sopravvive a chiusura/unfold */
  const T = win().BD_TELEFONO;
  if (T && T.salvaBozzaLive) { try { T.salvaBozzaLive(); } catch (e) {} }
  if (!fatto) return;
  const e = S.esercizio ? S.esercizio(n) : null;
  const riga = e && e.righe ? e.righe[indiceSerie - 1] : null;
  /* PR: una volta per esercizio/seduta, contro lo storico vero del PC */
  const storico = T && T.DATI ? T.DATI.storicoEsercizi : null;
  const nome = e ? e.nome : (bl.dataset.esercizio || "");
  const record = riga ? eRecord(meglioStorico(storico, nome), riga.kg, riga.rip) : null;
  if (record && S.segnaPr && S.segnaPr(n)) {
    mostraPr(nome, record);
  } else {
    const snap = S.snapshot ? S.snapshot() : null;
    parlaDiva(contestoDiva(snap) === "ultimo" ? "ultimo" : "serie");
  }
  /* timer recupero tra serie: parte da solo, annullabile/+30s */
  avviaTimerSerie({ riga: e ? e.riga : null, silenzioso: !!record });
}

/* --- condividi vero ------------------------------------------------------- */
async function suCondividi() {
  const S = sessione();
  const T = win().BD_TELEFONO;
  const snap = S && S.snapshot ? S.snapshot() : null;
  const al = T && T.DATI ? T.DATI.allenamento : {};
  const testo = testoRiepilogo(snap, { scheda: al.scheda, settimana: al.settimana, giorno: new Date().toLocaleDateString("it-IT") });
  const esito = await condividiTesto(testo, win().navigator);
  if (esito.ok && esito.via === "appunti") toastVivo("📋 Riepilogo copiato: incollalo dove vuoi 💜");
  else if (esito.ok) toastVivo("📷 Allenamento condiviso 💜");
  else if (!esito.annullato) toastVivo("Non condiviso: " + esito.motivo);
  return esito;
}

/* --- agganci globali ------------------------------------------------------ */
export function suVista(vista) {
  if (["live", "recupero", "salva"].indexOf(vista) >= 0) {
    montaDiva();
    const S = sessione();
    parlaDiva(contestoDiva(S && S.snapshot ? S.snapshot() : null));
    if (timerFrasi) clearInterval(timerFrasi);
    timerFrasi = setInterval(() => {
      const T = win().BD_TELEFONO;
      if (!T || ["live", "recupero", "salva"].indexOf(T.vista()) < 0) { smontaDiva(); return; }
      parlaDiva(T.vista() === "recupero" ? "recupero" : contestoDiva(S && S.snapshot ? S.snapshot() : null));
    }, 45000);
  } else {
    smontaDiva(); chiudiPannello(); chiudiTastiera();
  }
}

if (typeof document !== "undefined") {
  document.addEventListener("click", (ev) => {
    const target = ev.target;
    if (!target || !target.closest) return;
    const spunta = target.closest("[data-fatto-serie]");
    if (spunta) { ev.preventDefault(); ev.stopPropagation(); suSpunta(spunta); return; }
    const campo = target.closest("[data-ls]");
    if (campo) { ev.preventDefault(); apriTastieraNumeri(campo); return; }
    const nota = target.closest("[data-nota]");
    if (nota && nota.tagName === "TEXTAREA") { ev.preventDefault(); apriTastieraTesto(nota); return; }
    const salva = target.closest("[data-salva]");
    if (salva && salva.dataset.salva === "metronomo") { ev.preventDefault(); ev.stopPropagation(); avviaMetronomo({ avviaSubito: false }); return; }
    if (salva && salva.dataset.salva === "condividi allenamento") { ev.preventDefault(); ev.stopPropagation(); suCondividi(); return; }
    if (salva && salva.dataset.salva === "timer recupero") {
      ev.preventDefault(); ev.stopPropagation();
      const S = sessione(); const e = S && S.esercizio ? S.esercizio() : null;
      avviaTimerSerie({ riga: e ? e.riga : null }); return;
    }
  }, true);
  window.addEventListener("resize", () => { if (divaEl) piazzaDiva(); });
}

/* Il modulo arriva dopo il primo disegno: se siamo già in Live, la Diva
 * compare subito senza aspettare il prossimo cambio schermata. */
if (typeof document !== "undefined") {
  const T0 = win().BD_TELEFONO;
  if (T0 && T0.vista && ["live", "recupero", "salva"].indexOf(T0.vista()) >= 0) suVista(T0.vista());
}
if (typeof globalThis !== "undefined") {
  globalThis.BD_WORKOUT_VIVO = {
    suVista, parlaDiva, avviaTimerSerie, avviaMetronomo, mostraPr, chiudiPr,
    chiudiTastiera, tastieraAperta, condividi: suCondividi,
    fasiTut, durataRecuperoSerie, eRecord, meglioStorico, testoRiepilogo, fraseDiva
  };
}

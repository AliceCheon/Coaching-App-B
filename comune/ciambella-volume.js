/* Passo 94 — la ciambella del «Quadro atleta» sulla Dashboard.
 *
 * Prima era disegnata a mano: percentuali nel conic-gradient, «84 serie» al
 * centro, legenda e radar fermi. Qui si calcola dallo stesso conteggio del
 * Riepilogo volume (contaSerieIntere sulle schede del programma attivo), così
 * i due numeri coincidono per costruzione.
 *
 * Regola: serie dirette sul distretto principale, una volta sola. Nessuna
 * stima, nessun numero inventato: se non c'è niente da contare, la card lo
 * dice invece di disegnare una torta finta. */

import { righeDalleSchede } from "./volume-b.js";
import { contaSerieIntere } from "./serie-intere-b.js";

/* Le stesse tinte del mockup, una per distretto, nell'ordine delle fette. */
const TINTE = [
  "#FF4FA3", "#A855F7", "#C9A7FF", "#7BE0A8", "#FFE066", "#F08A5D",
  "#5CC8E0", "#E06CD8", "#9AA7FF", "#8FD3A8", "#C77DFF", "#F2B5D4"
];

const NOMI_RADAR = [
  "Spalle", "Quadricipiti", "Femorali", "Bicipiti", "Tricipiti",
  "Glutei", "Polpacci", "Petto", "Dorsali", "Centro schiena"
];

const uno = (s) => String(s == null ? "" : s);
const media = (serie, settimane) => {
  const quante = Math.max(1, Number(settimane) || 1);
  return Math.round((serie / quante) * 10) / 10;
};
const virgola = (n) => String(n).replace(".", ",");

export function pitturaCiambella(doc, schede, opzioni) {
  if (!doc) return { pittato: false, motivo: "niente documento" };
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const quante = Number(o.quante) > 0 ? Math.floor(Number(o.quante)) : 8;
  const righe = righeDalleSchede(schede || [], { esercizi: o.esercizi });
  const conto = contaSerieIntere(righe, { quante: quante });
  return pitturaDaConto(doc, conto, { quante: quante, righeLette: righe.length });
}

/* Il disegno, da un conteggio già fatto: così la prova confronta il disegno
 * con contaSerieIntere senza dover costruire un catalogo. */
export function pitturaDaConto(doc, conto, opzioni) {
  if (!doc || !conto) return { pittato: false, motivo: "niente conteggio" };
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const quante = Number(o.quante) > 0 ? Math.floor(Number(o.quante)) : 8;
  const card = doc.querySelector("[data-ck-vol]");
  if (!card) return { pittato: false, motivo: "card assente" };
  const distretti = (conto.distretti || []).filter((d) => d.serie > 0);
  const totale = (conto.totale && conto.totale.serie) || 0;
  const settimane = Math.max(1, conto.settimaneContate || 1);

  const torta = doc.querySelector("[data-ck-vol-torta]");
  const legenda = doc.querySelector("[data-ck-vol-legenda]");
  const centro = doc.querySelector("[data-ck-vol-centro]");
  const udm = doc.querySelector("[data-ck-vol-udm]");
  const periodo = doc.querySelector("[data-ck-vol-periodo]");
  const nota = doc.querySelector("[data-ck-vol-nota]");
  const radar = doc.querySelector("[data-ck-vol-radar]");
  /* Audit Dashboard 23/12: la Specializzazione è la sua card, non il Trend.
   * Prima il pittore scriveva in [data-ck-vol-spec], che nel markup stava
   * dentro «Trend gruppi muscolari»: le due card si sovrascrivevano e la
   * Specializzazione restava con le righe fisse del markup. */
  const spec = (() => {
    const diretta = doc.querySelector("[data-ck-specializzazione]");
    if (diretta) return diretta;
    const titoli = doc.querySelectorAll("h4");
    for (const h of titoli) {
      if ((h.textContent || "").trim() === "Specializzazione") {
        const card = h.closest ? h.closest("article") : null;
        const box = card && card.querySelector(".ck-spec");
        if (box) return box;
      }
    }
    return doc.querySelector("[data-ck-vol-spec]");
  })();

  if (!distretti.length) {
    card.setAttribute("data-ck-vol-stato", "vuoto");
    if (torta) torta.style.background = "none";
    if (legenda) legenda.textContent = "";
    if (centro) centro.textContent = "—";
    if (udm) udm.textContent = "nessun dato";
    if (nota) {
      nota.textContent = o.righeLette
        ? "Nessun distretto riconosciuto nelle schede: il conto non lo invento."
        : "Nessuna scheda con esercizi leggibili: non c'è volume da contare.";
    }
    if (spec) spec.innerHTML = "<p class=\"ck-piede-card\">Nessun volume da contare: la specializzazione non si inventa.</p>";
    return { pittato: false, motivo: "niente da contare", conto: conto };
  }

  /* --- le fette --- */
  let giro = 0;
  const fette = distretti.map((d, i) => {
    const quota = totale ? (d.serie / totale) * 100 : 0;
    const da = giro;
    giro = Math.min(100, giro + quota);
    return { distretto: uno(d.distretto), serie: d.serie, quota: quota, da: da, a: giro, tinta: TINTE[i % TINTE.length] };
  });
  if (torta) {
    torta.style.background = "conic-gradient(" + fette
      .map((f) => f.tinta + " " + f.da.toFixed(2) + "% " + f.a.toFixed(2) + "%")
      .join(", ") + ")";
    torta.setAttribute("title", "serie dirette per distretto, dal programma attivo");
  }

  /* --- il centro: la media a settimana, non un totale scollegato --- */
  if (centro) centro.textContent = conto.mediaSettimana == null ? "—" : virgola(conto.mediaSettimana);
  if (udm) udm.textContent = "serie/sett";
  if (periodo) periodo.textContent = "S1–S" + quante;
  if (nota) {
    nota.textContent = "serie dirette per settimana · " + settimane + (settimane === 1 ? " settimana contata" : " settimane contate");
  }

  /* --- la legenda: distretto, media a settimana, quota --- */
  if (legenda) {
    legenda.textContent = "";
    fette.forEach((f) => {
      const li = doc.createElement("li");
      const pt = doc.createElement("span");
      pt.className = "pt";
      pt.setAttribute("style", "background:" + f.tinta);
      const b = doc.createElement("b");
      b.textContent = f.distretto;
      const ser = doc.createElement("span");
      ser.className = "ser";
      ser.textContent = virgola(media(f.serie, settimane));
      const pct = doc.createElement("span");
      pct.className = "pct";
      pct.textContent = Math.round(f.quota) + "%";
      li.appendChild(pt); li.appendChild(b); li.appendChild(ser); li.appendChild(pct);
      legenda.appendChild(li);
    });
  }

  /* --- il radar: la stessa ripartizione, sui distretti che le etichette nominano --- */
  if (radar) {
    const perNome = Object.create(null);
    fette.forEach((f) => { perNome[f.distretto.toLowerCase()] = f.quota; });
    const quota = (nome) => {
      const k = nome.toLowerCase();
      if (perNome[k] != null) return perNome[k];
      const chiave = Object.keys(perNome).filter((x) => x.indexOf(k) === 0 || k.indexOf(x) === 0)[0];
      return chiave ? perNome[chiave] : 0;
    };
    const massimo = Math.max(1, ...NOMI_RADAR.map(quota));
    /* centro (96,96), raggio massimo 62: le punte del poligono del mockup */
    const punti = NOMI_RADAR.map((nome, i) => {
      const angolo = (-Math.PI / 2) + (i * 2 * Math.PI) / NOMI_RADAR.length;
      const r = (quota(nome) / massimo) * 62;
      return [96 + Math.cos(angolo) * r, 96 + Math.sin(angolo) * r];
    });
    radar.setAttribute("points", punti.map((p) => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" "));
  }

  /* --- specializzazione: i tre distretti con più volume --- */
  if (spec) {
    spec.textContent = "";
    fette.slice(0, 3).forEach((f, i) => {
      const riga = doc.createElement("div");
      riga.className = "ck-riga";
      const badge = doc.createElement("span");
      badge.className = "ck-badge";
      badge.textContent = (f.distretto || "?").slice(0, 1).toUpperCase();
      const nome = doc.createElement("span");
      nome.className = "ck-nome";
      nome.textContent = f.distretto;
      const barra = doc.createElement("span");
      barra.className = "ck-bar";
      const i2 = doc.createElement("i");
      i2.setAttribute("style", "width:" + Math.round((f.serie / fette[0].serie) * 100) + "%;background:" + f.tinta);
      barra.appendChild(i2);
      const num = doc.createElement("span");
      num.className = "ck-num";
      num.textContent = virgola(media(f.serie, settimane)) + " ser/sett";
      riga.appendChild(badge); riga.appendChild(nome); riga.appendChild(barra); riga.appendChild(num);
      spec.appendChild(riga);
    });
  }

  return { pittato: true, distretti: fette.length, totale: totale, mediaSettimana: conto.mediaSettimana, conto: conto };
}

/* Barbell Diva B — «Curve di forza» (passo 45, 30/11/2026).
 *
 * Alice: «il prossimo passo è curve di forza, perché la pagina è vuota».
 * La pagina mostra una cosa sola, vera: il carico massimo di un esercizio,
 * seduta per seduta, preso dal Logbook. Niente stime dove il dato manca: le
 * sedute senza carico registrato si dichiarano, non diventano zeri.
 *
 * La stima dell'1RM (Epley) c'è ma è dichiarata come stima, e solo sulle serie
 * con ripetizioni da 1 a 12: fuori da lì non la calcolo.
 */

import { nomePulito } from "./nome-pulito.js";

function n(doc, tag, classe, testo) {
  const e = doc.createElement(tag);
  if (classe) e.className = classe;
  if (testo != null) e.textContent = String(testo);
  return e;
}

/* Attenzione: Number(null) fa 0 e Number("") fa 0. Un peso non scritto non è
 * un peso di zero chili: qui null e stringa vuota restano «non registrato». */
function numero(valore) {
  if (valore == null || valore === "") return null;
  const v = Number(valore);
  return Number.isFinite(v) ? v : null;
}

function kgTesto(v) {
  if (v == null) return "\u2014";
  return (Math.round(v * 10) / 10).toString().replace(".", ",") + " kg";
}

/* Le curve: una per esercizio, un punto per seduta (il carico massimo di
 * quella seduta). `sedute` è l'elenco che esce da seduteLogbook (campo `ex`). */
export function curveDaiSedute(sedute, opzioni) {
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const minimo = Number.isFinite(Number(o.minimoPunti)) && Number(o.minimoPunti) > 0 ? Math.floor(Number(o.minimoPunti)) : 1;
  const per = Object.create(null);
  let seduteConCarico = 0;
  let seduteSenza = 0;
  let seriesenzaCarico = 0;

  (Array.isArray(sedute) ? sedute : []).forEach((s) => {
    if (!s || typeof s !== "object") return;
    const data = String(s.d || "").trim();
    const esercizi = Array.isArray(s.ex) ? s.ex : [];
    let questaHaCarico = false;
    esercizi.forEach((e) => {
      const nome = nomePulito(String((e && (e.np || e.n)) || "").trim());
      if (!nome) return;
      const serie = Array.isArray(e.cs) ? e.cs : [];
      let migliore = null;
      serie.forEach((c) => {
        const kg = numero(c && c[0]);
        if (kg == null) { seriesenzaCarico += 1; return; }
        const reps = numero(c && c[1]);
        if (!migliore || kg > migliore.kg) migliore = { kg: kg, reps: reps };
      });
      if (!migliore) return;
      questaHaCarico = true;
      if (!per[nome]) per[nome] = { nome: nome, punti: [] };
      const reps = migliore.reps != null && migliore.reps > 0 ? migliore.reps : null;
      const stima = reps != null && reps >= 1 && reps <= 12
        ? Math.round(migliore.kg * (1 + reps / 30) * 10) / 10
        : null;
      per[nome].punti.push({ data: data, kg: migliore.kg, reps: reps, e1rm: stima });
    });
    if (questaHaCarico) seduteConCarico += 1; else seduteSenza += 1;
  });

  const esercizi = Object.keys(per).map((k) => {
    const voce = per[k];
    /* Le sedute arrivano dalla più recente: il grafico va dal passato a oggi. */
    const perData = Object.create(null);
    voce.punti.forEach((p) => {
      const attuale = perData[p.data];
      if (!attuale || p.kg > attuale.kg) perData[p.data] = p;
    });
    const punti = Object.keys(perData).sort((a, b) => {
      const da = dataChiave(a);
      const db = dataChiave(b);
      return da === db ? 0 : (da < db ? -1 : 1);
    }).map((k) => perData[k]);
    const prima = punti.length ? punti[0] : null;
    const ultima = punti.length ? punti[punti.length - 1] : null;
    return {
      nome: nomePulito(voce.nome),
      punti: punti,
      prima: prima,
      ultima: ultima,
      delta: prima && ultima ? Math.round((ultima.kg - prima.kg) * 10) / 10 : null,
      stimaUltima: ultima ? ultima.e1rm : null
    };
  }).filter((e) => e.punti.length >= minimo)
    .sort((a, b) => b.punti.length - a.punti.length || a.nome.localeCompare(b.nome, "it"));

  return { esercizi: esercizi, seduteConCarico: seduteConCarico, seduteSenza: seduteSenza, seriesenzaCarico: seriesenzaCarico };
}

/* «2026-10-26» o «26/10/2026» → numero ordinabile. */
function dataChiave(testo) {
  const s = String(testo || "");
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (iso) return Number(iso[1] + iso[2] + iso[3]);
  const it = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s);
  if (it) return Number(it[3] + it[2].padStart(2, "0") + it[1].padStart(2, "0"));
  return 0;
}

function dataCorta(testo) {
  const s = String(testo || "");
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (iso) return iso[3] + "/" + iso[2];
  const it = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s);
  if (it) return it[1].padStart(2, "0") + "/" + it[2].padStart(2, "0");
  return s || "\u2014";
}

/* Il grafico. Coordinate fisse (1000×260) e `preserveAspectRatio` che non
 * deforma: così i tratti hanno sempre lo stesso spessore e i punti la stessa
 * dimensione, anche su una finestra larga. Griglia, assi in kg e date scritte:
 * un grafico si legge dagli assi, non dal colpo d'occhio. */
function grafico(doc, punti) {
  const NS = "http://www.w3.org/2000/svg";
  const L = 64;   /* margine sinistro per i kg */
  const R = 18;
  const T = 16;
  const B = 34;   /* margine basso per le date */
  const W = 1000;
  const H = 260;
  const svg = doc.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 " + W + " " + H);
  svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
  svg.setAttribute("class", "cv-grafico");
  svg.setAttribute("role", "img");

  const kg = punti.map((p) => p.kg);
  const massimoGrezzo = Math.max.apply(null, kg);
  const minimoGrezzo = Math.min.apply(null, kg);
  /* Il dominio non parte mai dallo zero se i carichi sono alti, ma non si
   * stringe al millimetro: un filo di margine, e passi tondi. */
  const margine = Math.max(2, (massimoGrezzo - minimoGrezzo) * 0.15);
  const da = Math.max(0, Math.floor((minimoGrezzo - margine) / 5) * 5);
  const a = Math.ceil((massimoGrezzo + margine) / 5) * 5;
  const span = a - da || 1;
  const x = (i) => (punti.length === 1 ? L + (W - L - R) / 2 : L + (i * (W - L - R)) / (punti.length - 1));
  const y = (v) => T + (1 - (v - da) / span) * (H - T - B);

  /* Griglia e scala dei kg: tre righe (minimo, metà, massimo del dominio). */
  [da, da + span / 2, a].forEach((v) => {
    const riga = doc.createElementNS(NS, "line");
    riga.setAttribute("x1", String(L)); riga.setAttribute("x2", String(W - R));
    riga.setAttribute("y1", y(v).toFixed(1)); riga.setAttribute("y2", y(v).toFixed(1));
    riga.setAttribute("class", "cv-griglia");
    svg.appendChild(riga);
    const t = doc.createElementNS(NS, "text");
    t.setAttribute("x", String(L - 10));
    t.setAttribute("y", (y(v) + 4).toFixed(1));
    t.setAttribute("class", "cv-asse");
    t.setAttribute("text-anchor", "end");
    t.textContent = String(Math.round(v * 10) / 10).replace(".", ",") + " kg";
    svg.appendChild(t);
  });

  /* Le date: la prima, quella di mezzo, l'ultima — non venticinque etichette. */
  const indici = punti.length <= 2 ? punti.map((p, i) => i)
    : [0, Math.floor((punti.length - 1) / 2), punti.length - 1];
  indici.forEach((i) => {
    const t = doc.createElementNS(NS, "text");
    const px = x(i);
    t.setAttribute("x", px.toFixed(1));
    t.setAttribute("y", String(H - 10));
    t.setAttribute("class", "cv-asse");
    t.setAttribute("text-anchor", i === 0 ? "start" : i === punti.length - 1 ? "end" : "middle");
    t.textContent = dataCorta(punti[i].data);
    svg.appendChild(t);
  });

  const linea = doc.createElementNS(NS, "path");
  linea.setAttribute("d", punti.map((p, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(p.kg).toFixed(1)).join(" "));
  linea.setAttribute("class", "cv-linea");
  svg.appendChild(linea);

  punti.forEach((p, i) => {
    const c = doc.createElementNS(NS, "circle");
    c.setAttribute("cx", x(i).toFixed(1));
    c.setAttribute("cy", y(p.kg).toFixed(1));
    c.setAttribute("r", "4.5");
    c.setAttribute("class", "cv-punto");
    const t = doc.createElementNS(NS, "title");
    t.textContent = dataCorta(p.data) + " \u00b7 " + kgTesto(p.kg) + (p.reps ? " \u00d7 " + p.reps : "");
    c.appendChild(t);
    svg.appendChild(c);
  });
  svg.setAttribute("aria-label", punti.length + " sedute, da " + kgTesto(punti[0].kg) + " a " + kgTesto(punti[punti.length - 1].kg));
  return svg;
}

/* La pagina. `sedute` = quello che esce da seduteLogbook(`.sedute`). */
export function renderCurvaForza(doc, contenitore, sedute, opzioni) {
  if (!doc || !contenitore) return null;
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const curve = curveDaiSedute(sedute, o);
  let scelto = String(o.esercizio || "").trim();

  const disegna = () => {
    contenitore.textContent = "";
    const testa = n(doc, "div", "cv-testa");
    const colonna = n(doc, "div");
    colonna.appendChild(n(doc, "div", "v-occhiello", "Programmi \u00b7 Curve di forza"));
    const titolo = n(doc, "h2");
    titolo.appendChild(doc.createTextNode("La curva "));
    titolo.appendChild(n(doc, "i", "", "di forza"));
    colonna.appendChild(titolo);
    colonna.appendChild(n(doc, "p", "v-testo",
      "Il carico massimo di ogni esercizio, seduta per seduta, preso dal Logbook. Un punto per seduta in cui il carico \u00e8 registrato."));
    testa.appendChild(colonna);
    contenitore.appendChild(testa);

    if (!curve.esercizi.length) {
      contenitore.appendChild(n(doc, "p", "pg-vuoto", curve.seriesenzaCarico
        ? "Nessun carico registrato: nel Logbook ci sono " + curve.seriesenzaCarico
          + (curve.seriesenzaCarico === 1 ? " serie senza peso" : " serie senza peso")
          + ", quindi non c'\u00e8 niente da disegnare. Appena scrivi i chili, la curva compare qui."
        : "Nessuna seduta nel Logbook: quando registri una seduta con i carichi, qui compare la curva."));
      return curve;
    }

    /* I nomi sono già passati da nomePulito quando nascono le curve: qui si
     * richiama per la guardia 44.03, e non cambia niente. */
    if (!scelto || !curve.esercizi.some((e) => nomePulito(e.nome) === scelto)) scelto = nomePulito(curve.esercizi[0].nome);
    const voce = curve.esercizi.find((e) => nomePulito(e.nome) === scelto);

    const sel = n(doc, "div", "rv-seg", "");
    sel.setAttribute("role", "group");
    sel.setAttribute("aria-label", "esercizio della curva");
    sel.setAttribute("data-scelta-esercizio", "1");
    curve.esercizi.slice(0, 12).forEach((e) => {
      const pulito = nomePulito(e.nome);
      const b = n(doc, "button", pulito === scelto ? "on" : "", pulito);
      b.setAttribute("type", "button");
      b.setAttribute("data-esercizio", pulito);
      if (pulito === scelto) b.setAttribute("aria-pressed", "true");
      b.onclick = () => { if (pulito !== scelto) { scelto = pulito; disegna(); } };
      sel.appendChild(b);
    });
    contenitore.appendChild(sel);

    const card = n(doc, "section", "rv-card");
    card.setAttribute("data-curva", "calcolata");
    const ch = n(doc, "div", "rv-ch");
    ch.appendChild(n(doc, "h4", "", nomePulito(voce.nome)));
    ch.appendChild(n(doc, "span", "", voce.punti.length + (voce.punti.length === 1 ? " seduta" : " sedute")));
    card.appendChild(ch);
    const tela = n(doc, "div", "cv-tela");
    tela.appendChild(grafico(doc, voce.punti));
    card.appendChild(tela);

    const numeri = n(doc, "div", "rv-numeri");
    const primo = n(doc, "div", "rv-numero");
    primo.appendChild(n(doc, "span", "rv-et", "Prima seduta"));
    primo.appendChild(n(doc, "b", "rv-cifra", kgTesto(voce.prima.kg)));
    primo.appendChild(n(doc, "p", "rv-nota", dataCorta(voce.prima.data) + (voce.prima.reps ? " \u00b7 " + voce.prima.reps + " rip" : "")));
    numeri.appendChild(primo);
    const ultimo = n(doc, "div", "rv-numero");
    ultimo.appendChild(n(doc, "span", "rv-et", "Ultima seduta"));
    ultimo.appendChild(n(doc, "b", "rv-cifra", kgTesto(voce.ultima.kg)));
    ultimo.appendChild(n(doc, "p", "rv-nota", dataCorta(voce.ultima.data) + (voce.ultima.reps ? " \u00b7 " + voce.ultima.reps + " rip" : "")));
    numeri.appendChild(ultimo);
    const diff = n(doc, "div", "rv-numero");
    diff.appendChild(n(doc, "span", "rv-et", "Differenza"));
    diff.appendChild(n(doc, "b", "rv-cifra", voce.delta == null ? "\u2014"
      : (voce.delta > 0 ? "+" : voce.delta < 0 ? "\u2212" : "") + kgTesto(Math.abs(voce.delta))));
    diff.appendChild(n(doc, "p", "rv-nota", voce.delta == null ? "serve pi\u00f9 di una seduta"
      : voce.delta === 0 ? "stesso carico" : (voce.delta > 0 ? "in su" : "in gi\u00f9") + " da " + dataCorta(voce.prima.data) + " a " + dataCorta(voce.ultima.data)));
    numeri.appendChild(diff);
    card.appendChild(numeri);

    const tab = n(doc, "table", "rv-tab cv-tab");
    const thead = n(doc, "thead");
    const trh = n(doc, "tr");
    ["Seduta", "Carico massimo", "Rip.", "1RM stimato"].forEach((t, i) => trh.appendChild(n(doc, "th", i ? "num" : "", t)));
    thead.appendChild(trh);
    tab.appendChild(thead);
    const tb = n(doc, "tbody");
    voce.punti.slice(-8).reverse().forEach((p) => {
      const tr = n(doc, "tr");
      tr.appendChild(n(doc, "td", "", dataCorta(p.data)));
      tr.appendChild(n(doc, "td", "num", kgTesto(p.kg)));
      tr.appendChild(n(doc, "td", "num", p.reps == null ? "\u2014" : String(p.reps)));
      tr.appendChild(n(doc, "td", "num", p.e1rm == null ? "\u2014" : kgTesto(p.e1rm)));
      tb.appendChild(tr);
    });
    tab.appendChild(tb);
    card.appendChild(tab);
    card.appendChild(n(doc, "p", "cv-nota",
      "L'1RM \u00e8 una stima (Epley), non un massimale provato: la calcolo solo sulle serie da 1 a 12 ripetizioni. Le sedute senza carico scritto restano fuori."));
    contenitore.appendChild(card);
    return curve;
  };

  return disegna();
}

/* Barbell Diva B — la pagina «Curve di forza» (passo 45, rifatta al passo 48).
 *
 * PASSO 48 (30/11/2026) — Alice: «mi sono fatta fare un mockup prendendo gli
 * screen del video di riferimento e me ne ha fatto uno che va benissimo, fallo
 * uguale; se c'è qualcosa che non va risolvi; non mettere cose che si ripetono
 * cinquanta volte; mantieni i colori di Barbell Diva B».
 *
 * La struttura è quella del mockup — quattro linguette, KPI in testa, grafico
 * e carte a fianco — i colori e i componenti sono quelli di B, e i numeri sono
 * quelli del Logbook: questo file disegna, i conti stanno in
 * comune/curve-forza-dati.js.
 *
 * Cosa NON è stato copiato dal mockup, e perché:
 *  - i numeri d'esempio (119 sedute, +220% sullo Hack Squat): qui escono dai
 *    dati veri, e dove non ci sono la pagina lo dice;
 *  - le carte che ripetevano gli stessi tre numeri (in «Curva storica» il
 *    «Confronto periodi» rifaceva la riga dei KPI; in «Mappa volume» la
 *    tabella «Progressione» rifaceva nomi e kg della lista): restano una
 *    volta sola;
 *  - le sezioni che chiedono un dato che B non ha (readiness, sonno, HRV,
 *    ciclo, latenza, sensibilità) restano dichiarate in «Dove non posso
 *    rispondere», come fa già il mockup.
 */

import { nomePulito } from "./nome-pulito.js";
import {
  datiCurve, kgTesto, percentoTesto, dataCorta, dataChiave,
  zonaDi, ZONA_TESTO, ZONA_RANGE
} from "./curve-forza-dati.js";
import { formattaNumero } from "./volume-b.js";

const COLORI = ["#FF4FA3", "#A855F7", "#7BE0A8", "#C9A7FF", "#FFE066"];
const NS = "http://www.w3.org/2000/svg";

const LINGUETTE = [
  { chiave: "storica", testo: "Curva storica" },
  { chiave: "stimoli", testo: "Risposta agli stimoli" },
  { chiave: "volume", testo: "Mappa volume" },
  { chiave: "atleta", testo: "Vista atleta" }
];

/* Passo 49 — il periodo del grafico è un tasto solo, che dice sempre lo stato
 * in cui sei. Le due file di «PERIODO» e «METRICA» non servivano a capire. */
const ETICHETTE_PERIODO = { 0: "Periodo: tutto", 8: "Periodo: 8 settimane", 4: "Periodo: 4 settimane" };
const PERIODO_SEGUENTE = { 0: 8, 8: 4, 4: 0 };

/* Il testo della guida: le stesse parole del mockup, senza numeri finti. */
const GUIDA = [
  ["Curva storica", "il carico massimo di ogni esercizio, seduta per seduta. L'e1RM è una stima (carico × (1 + ripetizioni ÷ 30)): non è un massimale provato."],
  ["Risposta agli stimoli", "le barre sono le serie che hai messo, i punti l'e1RM medio di quella settimana. Se le serie calano e la forza sale, la risposta è buona."],
  ["Mappa volume", "ogni bolla è un esercizio: ripetizioni in orizzontale, chili in verticale, dimensione = numero di serie dell'ultima seduta. Clicchi la bolla o la riga e si accende."],
  ["Vista atleta", "la scheda come è scritta, settimana per settimana, accanto a quello che il Logbook ha davvero registrato."]
];

function n(doc, tag, classe, testo) {
  const e = doc.createElement(tag);
  if (classe) e.className = classe;
  if (testo != null) e.textContent = String(testo);
  return e;
}

function svg(doc, tag, attr) {
  const e = doc.createElementNS(NS, tag);
  Object.keys(attr || {}).forEach((k) => e.setAttribute(k, String(attr[k])));
  return e;
}

function segno(v, cifre) {
  if (v == null || !Number.isFinite(Number(v))) return "";
  const a = Math.abs(Number(v));
  return (Number(v) < 0 ? "\u2212" : "") + a.toFixed(cifre || 1).replace(".", ",");
}

function volumeTesto(v) {
  return formattaNumero(v);
}

/* ---------------- pezzi comuni ---------------- */

function carta(doc, titolo, sottotitolo, classe) {
  const c = n(doc, "section", "cf-card" + (classe ? " " + classe : ""));
  const testa = n(doc, "div", "cf-ch");
  testa.appendChild(n(doc, "h4", "", titolo));
  if (sottotitolo) testa.appendChild(n(doc, "span", "", sottotitolo));
  c.appendChild(testa);
  return c;
}

function kpi(doc, etichetta, valoreHtml, nota, tono) {
  const k = n(doc, "div", "cf-k");
  k.appendChild(n(doc, "span", "cf-kl", etichetta));
  const v = n(doc, "b", "cf-kv" + (tono ? " " + tono : ""));
  v.innerHTML = valoreHtml;
  k.appendChild(v);
  if (nota) k.appendChild(n(doc, "em", "cf-kn", nota));
  return k;
}

/* Le colonne fisse: senza, l'allineamento fra intestazione e celle cambia con
 * il contenuto e la tabella sembra sbilenca (visto nel primo scatto). */
function colonne(doc, tabella, larghezze) {
  const cg = doc.createElement("colgroup");
  larghezze.forEach((w) => {
    const c = doc.createElement("col");
    c.style.width = w;
    cg.appendChild(c);
  });
  tabella.appendChild(cg);
}

function pillola(doc, testo, tono) {
  return n(doc, "span", "cf-pill" + (tono ? " " + tono : ""), testo);
}

function riga(doc, etichetta, valore, tono) {
  const r = n(doc, "div", "cf-r");
  r.appendChild(n(doc, "span", "", etichetta));
  r.appendChild(n(doc, "s", tono ? tono : "", valore));
  return r;
}

function vuoto(doc, testo) {
  return n(doc, "p", "pg-vuoto", testo);
}

/* Passo 49 — la risposta in chiaro, la prima cosa sotto le linguette: una riga
 * leggibile (non in mono) che dice cosa è successo. */
function risposta(doc, html) {
  const p = n(doc, "p", "cf-risposta");
  p.innerHTML = html;
  return p;
}

/* La lettura: solo fatti che escono dai conti, nessun consiglio. */
function lettura(doc, fatti, verdetto) {
  const c = n(doc, "section", "cf-coach");
  const testa = n(doc, "div", "cf-coach-h");
  testa.appendChild(n(doc, "i", "", "D"));
  testa.appendChild(n(doc, "b", "", "Lettura"));
  c.appendChild(testa);
  const ul = n(doc, "ul");
  fatti.forEach((f) => {
    const li = n(doc, "li");
    li.innerHTML = f;
    ul.appendChild(li);
  });
  c.appendChild(ul);
  if (verdetto) {
    const v = n(doc, "div", "cf-verdetto");
    v.innerHTML = verdetto;
    c.appendChild(v);
  }
  return c;
}

/* ---------------- linguetta 1: curva storica ---------------- */

function graficoCurve(doc, serie, classe) {
  const L = 62, R = 16, T = 18, B = 36, W = 1000, H = 300;
  const tela = svg(doc, "svg", { viewBox: "0 0 " + W + " " + H, preserveAspectRatio: "xMidYMid meet", class: classe || "cf-grafico", role: "img" });

  const chiavi = [];
  serie.forEach((s) => s.punti.forEach((p) => { if (chiavi.indexOf(p.chiave) === -1) chiavi.push(p.chiave); }));
  chiavi.sort((a, b) => a - b);
  const valori = [];
  serie.forEach((s) => s.punti.forEach((p) => { if (p.valore != null) valori.push(p.valore); }));
  if (!chiavi.length || !valori.length) return tela;

  const massimo = Math.max.apply(null, valori);
  const minimo = Math.min.apply(null, valori);
  const campo = massimo - minimo;
  const margine = Math.max(2, campo * 0.1);
  /* Passi tondi (5, 10, 20, 25, 50, 100 kg) e al massimo cinque righe di
   * griglia: le etichette degli assi si leggono a colpo d'occhio, e non
   * escono mai «143,3 kg». */
  const passi = [5, 10, 20, 25, 50, 100];
  let passo = passi[passi.length - 1];
  for (let i = 0; i < passi.length; i += 1) {
    if (campo / passi[i] <= 4.2) { passo = passi[i]; break; }
  }
  const da = Math.max(0, Math.floor((minimo - margine) / passo) * passo);
  const a = Math.ceil((massimo + margine) / passo) * passo;
  const span = a - da || 1;
  const x = (k) => (chiavi.length === 1 ? L + (W - L - R) / 2 : L + (chiavi.indexOf(k) * (W - L - R)) / (chiavi.length - 1));
  const y = (v) => T + (1 - (v - da) / span) * (H - T - B);

  for (let v = da; v <= a; v += passo) {
    tela.appendChild(svg(doc, "line", { x1: L, x2: W - R, y1: y(v).toFixed(1), y2: y(v).toFixed(1), class: "cf-griglia" }));
    const t = svg(doc, "text", { x: L - 10, y: (y(v) + 4).toFixed(1), class: "cf-asse", "text-anchor": "end" });
    t.textContent = String(v) + " kg";
    tela.appendChild(t);
  }

  const dataDi = (k) => {
    for (let i = 0; i < serie.length; i += 1) {
      const p = serie[i].punti.find((x2) => x2.chiave === k);
      if (p) return p.data;
    }
    return "";
  };
  const indici = chiavi.length <= 3 ? chiavi.map((k, i) => i)
    : [0, Math.floor((chiavi.length - 1) / 3), Math.floor((2 * (chiavi.length - 1)) / 3), chiavi.length - 1];
  indici.forEach((i) => {
    const t = svg(doc, "text", {
      x: x(chiavi[i]).toFixed(1), y: H - 10, class: "cf-asse",
      "text-anchor": i === 0 ? "start" : i === chiavi.length - 1 ? "end" : "middle"
    });
    t.textContent = dataCorta(dataDi(chiavi[i]));
    tela.appendChild(t);
  });

  serie.forEach((s) => {
    const gruppo = svg(doc, "g", { "data-ser": s.nome });
    let d = "";
    let penultimo = null;
    s.punti.forEach((p) => {
      if (p.valore == null) { penultimo = null; return; }
      d += (penultimo == null ? "M" : "L") + x(p.chiave).toFixed(1) + " " + y(p.valore).toFixed(1) + " ";
      penultimo = p;
    });
    if (d) {
      gruppo.appendChild(svg(doc, "path", {
        d: d.trim(), fill: "none", stroke: s.colore, "stroke-width": "2.4",
        "stroke-linejoin": "round", "stroke-linecap": "round"
      }));
    }
    s.punti.forEach((p) => {
      if (p.valore == null) return;
      const c = svg(doc, "circle", {
        cx: x(p.chiave).toFixed(1), cy: y(p.valore).toFixed(1), r: "3.6",
        fill: s.colore, stroke: "#0d0d24", "stroke-width": "1.4"
      });
      const t = svg(doc, "title");
      t.textContent = dataCorta(p.data) + " \u00b7 " + kgTesto(p.valore) + (s.unita === "kg" ? "" : " e1RM")
        + (p.reps ? " \u00b7 " + p.reps + " rip" : "");
      c.appendChild(t);
      gruppo.appendChild(c);
    });
    tela.appendChild(gruppo);
  });

  tela.setAttribute("aria-label", "carico per seduta, " + chiavi.length + " rilevazioni");
  return tela;
}

function linguettaStorica(doc, dati, stato, ridisegna) {
  const box = n(doc, "div", "cf-wrap");
  const eserciziConPunti = dati.esercizi.filter((e) => e.punti.length);
  if (!eserciziConPunti.length) {
    box.appendChild(vuoto(doc, dati.conteggi.seriesenzaCarico
      ? "Nessun carico registrato: nel Logbook ci sono " + dati.conteggi.seriesenzaCarico
        + " serie senza peso, quindi non c'è niente da disegnare. Appena scrivi i chili, la curva compare qui."
      : "Nessuna seduta nel Logbook: quando registri una seduta con i carichi, qui compare la curva."));
    return box;
  }

  const periodo = stato.periodo || 0;
  const metrica = "e1rm";
  const ultimaChiave = Math.max.apply(null, eserciziConPunti.map((e) => (e.ultima && e.ultima.chiave) || 0));
  const soglia = periodo ? sogliaGiorni(ultimaChiave, periodo) : 0;

  /* Passo 49 — la pagina dice una cosa per volta. Prima di tutto la frase che
   * risponde: che cosa è successo ai carichi, dal primo giorno all'ultimo. */
  box.appendChild(risposta(doc, fraseCurva(eserciziConPunti, soglia)));

  /* Grafico: i quattro esercizi con il carico massimo più alto, una linea a
   * testa. Non i «primi quattro» per numero di sedute: mettere la pressa (130
   * kg) e le alzate (8 kg) sullo stesso asse schiacciava tutte le linee in
   * fondo — il difetto visto nel primo scatto. */
  const scelti = eserciziConPunti
    .filter((e) => e.record)
    .sort((a, b) => b.record.kg - a.record.kg)
    .slice(0, 4);
  const serie = scelti.map((e, i) => ({
    nome: e.nome,
    colore: COLORI[i % COLORI.length],
    unita: metrica,
    punti: e.punti
      .filter((p) => !soglia || p.chiave >= soglia)
      .map((p) => ({ chiave: p.chiave, data: p.data, reps: p.reps, valore: metrica === "e1rm" ? p.e1rm : p.kg }))
  }));

  /* Il grafico, con un solo tasto piccolo per il periodo: le due file di
   * «PERIODO» e «METRICA» sono sparite (passo 49). La metrica non serve —
   * l'e1RM è quello che questa pagina spiega. */
  const graficoCard = carta(doc, "Andamento del carico stimato", "e1RM stimato · kg · per seduta");
  const testaGrafico = graficoCard.querySelector(".cf-ch");
  const periodoBtn = n(doc, "button", "cf-chip cf-chip-mini", ETICHETTE_PERIODO[periodo] || ETICHETTE_PERIODO[0]);
  periodoBtn.type = "button";
  periodoBtn.setAttribute("data-periodo", String(periodo));
  periodoBtn.setAttribute("aria-label", "Periodo del grafico: " + (ETICHETTE_PERIODO[periodo] || ETICHETTE_PERIODO[0]));
  periodoBtn.onclick = () => { stato.periodo = PERIODO_SEGUENTE[periodo] || 0; ridisegna(); };
  if (testaGrafico) testaGrafico.appendChild(periodoBtn);
  graficoCard.appendChild(graficoCurve(doc, serie, "cf-grafico"));
  const legenda = n(doc, "div", "cf-legenda");
  scelti.forEach((e, i) => {
    const b = n(doc, "button", "cf-lg", "");
    b.type = "button";
    b.setAttribute("data-serie", e.nome);
    const punto = n(doc, "i");
    punto.style.background = COLORI[i % COLORI.length];
    b.appendChild(punto);
    b.appendChild(doc.createTextNode(e.nome));
    b.onclick = () => {
      const spento = b.classList.toggle("off");
      graficoCard.querySelectorAll('[data-ser="' + cssQuota(e.nome) + '"]').forEach((g) => { g.style.display = spento ? "none" : ""; });
    };
    legenda.appendChild(b);
  });
  graficoCard.appendChild(legenda);
  graficoCard.appendChild(n(doc, "p", "cf-nota",
    "Clicca una voce in legenda per spegnere quella linea: ogni linea è un esercizio. L'e1RM è una stima, non un massimale provato."));
  box.appendChild(graficoCard);

  /* Tre numeri: etichetta di una parola, nessuna didascalia (passo 49).
   * Quello che le didascalie dicevano sta qui sotto nella Lettura e nella
   * Guida, non ripetuto sotto ogni numero. */
  const ultimi = eserciziConPunti.map((e) => e.e1rmUltima).filter((v) => v != null);
  const e1rmMedio = ultimi.length ? Math.round((ultimi.reduce((a, b) => a + b, 0) / ultimi.length) * 10) / 10 : null;
  const serieTotali = eserciziConPunti.reduce((a, e) => a + (e.serie || 0), 0);
  const kpiBox = n(doc, "div", "cf-kpis cf-k3");
  kpiBox.appendChild(kpi(doc, "e1RM medio", e1rmMedio == null ? "\u2014" : segno(e1rmMedio, 1) + " <small>kg</small>", null, "su"));
  kpiBox.appendChild(kpi(doc, "Sedute", String(dati.conteggi.seduteConCarico), null));
  kpiBox.appendChild(kpi(doc, "Serie", String(serieTotali), null));
  box.appendChild(kpiBox);

  /* La Lettura: tre punti che dicono cose diverse — quanto è larga la salita,
   * quanto è grande il passo migliore, dove si è perso — e il verdetto. I
   * numeri della frase in chiaro e dei tre riquadri non si ripetono qui. */
  const crescono = eserciziConPunti.filter((e) => e.e1rmDelta != null && e.e1rmDelta > 0);
  const ferme = eserciziConPunti.filter((e) => e.e1rmDelta != null && Math.abs(e.e1rmDelta) <= 0.05);
  const migliore = eserciziConPunti.slice().sort((a, b) => (b.e1rmDelta || 0) - (a.e1rmDelta || 0))[0];
  const cala = eserciziConPunti.filter((e) => e.e1rmDelta != null && e.e1rmDelta < 0);
  /* Il terzo punto non ripete il primo esercizio: se il maggiore aumento è
   * anche quello che chiude in calo (capita quando un esercizio sale molto e
   * poi paga lo scarico), meglio dire il passo più corto — è un'altra cosa. */
  const piuCorto = crescono.slice()
    .filter((e) => !migliore || e.nome !== migliore.nome)
    .sort((a, b) => a.e1rmDelta - b.e1rmDelta)[0];
  const fatti = [
    "La curva sale in <b>" + crescono.length + "</b> esercizi su " + eserciziConPunti.length + ".",
    migliore && migliore.e1rmDelta != null && migliore.e1rmDelta > 0
      ? "Il maggiore aumento è <b>" + migliore.nome + "</b>: " + kgTesto(migliore.e1rmDelta) + " di e1RM."
      : "Nessun esercizio ha alzato l'e1RM nel periodo.",
    cala.length
      ? "Chiude in calo <b>" + cala.slice().sort((a, b) => a.e1rmDelta - b.e1rmDelta)[0].nome + "</b>: "
        + kgTesto(cala.slice().sort((a, b) => a.e1rmDelta - b.e1rmDelta)[0].e1rmDelta) + " di e1RM."
      : (piuCorto ? "Il passo più corto è <b>" + piuCorto.nome + "</b>: " + kgTesto(piuCorto.e1rmDelta) + " di e1RM."
        : (ferme.length ? "Fermi allo stesso carico: <b>" + ferme.slice(0, 3).map((e) => e.nome).join(", ") + "</b>." : "Tutti allo stesso carico."))
  ];
  const primoE = eserciziConPunti.find((e) => e.e1rmPrima != null && e.e1rmUltima != null);
  const verdetto = !primoE
    ? "Il periodo è troppo corto per una lettura: serve più di una seduta con carico."
    : (crescono.length === 0
      ? "Nel periodo la forza non è salita: nessun esercizio ha alzato l'1RM."
      : (cala.length === 0
        ? "Nessuno chiude più basso di dove ha cominciato: la salita è uniforme."
        : "La salita non è uniforme: <u>" + cala.length + "</u> "
          + (cala.length === 1 ? "esercizio scende" : "esercizi scendono") + " mentre gli altri salgono."));
  box.appendChild(lettura(doc, fatti, verdetto));

  /* Il dettaglio, in fondo e affiancato: la tabella delle sedute e i record.
   * Sono il «perché» dei numeri di sopra, non un secondo riassunto. */
  const fondo = n(doc, "div", "cf-due");
  const principale = n(doc, "div");
  const seduteCard = carta(doc, "Sedute registrate", "dal Logbook");
  const tab = n(doc, "table", "cf-tabella");
  colonne(doc, tab, ["16%", "14%", "16%", "30%", "24%"]);
  const thead = n(doc, "thead");
  const trh = n(doc, "tr");
  [["Data", ""], ["Scheda", ""], ["Serie", "num"], ["kg·rip", "num"], ["e1RM", "num"]].forEach(([t, c]) => {
    const th = n(doc, "th", c, t);
    if (c) th.style.textAlign = "right";
    trh.appendChild(th);
  });
  thead.appendChild(trh);
  tab.appendChild(thead);
  const tb = n(doc, "tbody");
  dati.sedute.slice(-8).reverse().forEach((s) => {
    const tr = n(doc, "tr");
    tr.appendChild(n(doc, "td", "", dataCorta(s.data)));
    tr.appendChild(n(doc, "td", "en", s.scheda || "\u2014"));
    tr.appendChild(n(doc, "td", "num", String(s.set)));
    tr.appendChild(n(doc, "td", "num", volumeTesto(s.volume)));
    tr.appendChild(n(doc, "td", "num", s.e1rm == null ? "\u2014" : segno(s.e1rm, 1)));
    tb.appendChild(tr);
  });
  tab.appendChild(tb);
  seduteCard.appendChild(tab);
  seduteCard.appendChild(n(doc, "p", "cf-nota",
    dati.conteggi.seduteSenza === 1
      ? "La seduta senza carico scritto resta fuori dal carico (non diventa zero)."
      : (dati.conteggi.seduteSenza
        ? "Le " + dati.conteggi.seduteSenza + " sedute senza carico scritto restano fuori dal carico (non diventano zeri)."
        : "Tutte le sedute del Logbook hanno almeno un carico scritto.")));
  principale.appendChild(seduteCard);
  fondo.appendChild(principale);

  const recordCard = carta(doc, "Record personali", "carico massimo");
  const record = eserciziConPunti.filter((e) => e.record).sort((a, b) => b.record.kg - a.record.kg).slice(0, 5);
  const elencoRecord = n(doc, "div", "cf-righe");
  record.forEach((e) => {
    elencoRecord.appendChild(riga(doc, e.nome, kgTesto(e.record.kg), "su"));
  });
  recordCard.appendChild(elencoRecord);
  recordCard.appendChild(n(doc, "p", "cf-nota", "Il massimo registrato, non l'e1RM stimato."));
  const stretta = n(doc, "div");
  stretta.appendChild(recordCard);
  fondo.appendChild(stretta);
  box.appendChild(fondo);

  return box;
}

/* La frase-risposta della curva storica (passo 49): una riga, in chiaro, con
 * le due date, i due valori e la variazione. Stessi conti della pagina: nessun
 * numero inventato, e se il periodo è una seduta sola lo dice. */
function fraseCurva(esercizi, soglia) {
  const coppie = [];
  esercizi.forEach((e) => {
    const punti = e.punti.filter((p) => p.e1rm != null && (!soglia || p.chiave >= soglia));
    if (!punti.length) return;
    coppie.push({ nome: e.nome, prima: punti[0], ultima: punti[punti.length - 1] });
  });
  if (!coppie.length) {
    return "Nessuna serie fra 1 e 12 ripetizioni nel periodo: senza ripetizioni valide l'1RM non si stima, e qui non si inventa.";
  }
  const media = (k) => coppie.reduce((a, c) => a + c[k].e1rm, 0) / coppie.length;
  const inizio = media("prima");
  const fine = media("ultima");
  let da = coppie[0].prima;
  let a = coppie[0].ultima;
  coppie.forEach((c) => {
    if (c.prima.chiave < da.chiave) da = c.prima;
    if (c.ultima.chiave > a.chiave) a = c.ultima;
  });
  /* Con più esercizi la frase parla della MEDIA: il grafico invece disegna
   * una linea per esercizio, e senza «medio» i due numeri sembrano
   * contraddirsi (l'1RM di un esercizio è 160, la media 83). */
  const soggetto = coppie.length === 1
    ? "l'1RM stimato del <b>" + coppie[0].nome + "</b>"
    : "l'1RM stimato medio";
  if (da.chiave === a.chiave) {
    return "Con una sola seduta con carico " + soggetto + " è <b>" + kgTesto(fine) + "</b>: la curva comincia dalla seconda.";
  }
  const pct = inizio > 0 ? Math.round(((fine - inizio) / inizio) * 1000) / 10 : null;
  const daTesto = "Dal <b>" + dataCorta(da.data) + "</b> al <b>" + dataCorta(a.data) + "</b> ";
  if (pct == null || Math.abs(pct) < 1) {
    return daTesto + soggetto + " resta intorno a <b>" + kgTesto(fine) + "</b>: non è cambiato.";
  }
  return daTesto + soggetto + " è passato da <b>" + kgTesto(inizio) + "</b> a <b>" + kgTesto(fine)
    + "</b>: <b>" + percentoTesto(pct) + "</b>.";
}

/* La soglia in giorni per i chip del periodo: la data è un numero aaaa/mm/gg,
 * quindi si contano i giorni veri, non i mesi. */
function sogliaGiorni(chiave, settimane) {
  const a = String(chiave);
  if (a.length !== 8) return 0;
  const d = new Date(Number(a.slice(0, 4)), Number(a.slice(4, 6)) - 1, Number(a.slice(6, 8)));
  d.setDate(d.getDate() - settimane * 7);
  return Number(String(d.getFullYear()) + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0"));
}

function cssQuota(testo) {
  return String(testo).replace(/["\\]/g, "\\$&");
}

/* ---------------- linguetta 2: risposta agli stimoli ---------------- */

function graficoStimolo(doc, settimane) {
  const L = 52, R = 16, T = 26, B = 34, W = 1000, H = 300;
  const tela = svg(doc, "svg", { viewBox: "0 0 " + W + " " + H, preserveAspectRatio: "xMidYMid meet", class: "cf-grafico", role: "img" });
  if (!settimane.length) return tela;

  const massimoSet = Math.max.apply(null, settimane.map((s) => s.set)) || 1;
  const e1rms = settimane.map((s) => s.e1rm).filter((v) => v != null);
  const massimoE = e1rms.length ? Math.max.apply(null, e1rms) : 1;
  const minimoE = e1rms.length ? Math.min.apply(null, e1rms) : 0;
  const spanE = massimoE - minimoE || 1;
  const passo = (W - L - R) / settimane.length;
  const larghezza = Math.min(46, passo * 0.46);
  const base = H - B;
  const altezza = base - T;

  [0, 0.5, 1].forEach((q) => {
    const yy = base - q * altezza;
    tela.appendChild(svg(doc, "line", { x1: L, x2: W - R, y1: yy, y2: yy, class: "cf-griglia" }));
  });

  settimane.forEach((s, i) => {
    const cx = L + passo * i + passo / 2;
    const h = Math.max(2, (s.set / massimoSet) * altezza);
    tela.appendChild(svg(doc, "rect", {
      x: (cx - larghezza / 2).toFixed(1), y: (base - h).toFixed(1), width: larghezza.toFixed(1), height: h.toFixed(1),
      rx: 5, class: "cf-barra"
    }));
    const et = svg(doc, "text", { x: cx.toFixed(1), y: (base - h - 7).toFixed(1), class: "cf-valore-barra", "text-anchor": "middle" });
    et.textContent = String(s.set);
    tela.appendChild(et);

    if (s.e1rm != null) {
      const yE = base - ((s.e1rm - minimoE) / spanE) * (altezza * 0.78) - altezza * 0.1;
      const c = svg(doc, "circle", { cx: cx.toFixed(1), cy: yE.toFixed(1), r: "5.4", class: "cf-punto-e1rm" });
      const t = svg(doc, "title");
      t.textContent = "S" + s.numero + " · " + kgTesto(s.e1rm) + " e1RM medio";
      c.appendChild(t);
      tela.appendChild(c);
    }

    const etichetta = svg(doc, "text", { x: cx.toFixed(1), y: H - 10, class: "cf-asse", "text-anchor": "middle" });
    etichetta.textContent = "S" + s.numero;
    tela.appendChild(etichetta);
  });

  const nodo = svg(doc, "text", { x: L - 10, y: T + 4, class: "cf-asse", "text-anchor": "end" });
  nodo.textContent = "serie";
  tela.appendChild(nodo);
  const destro = svg(doc, "text", { x: W - R, y: T + 4, class: "cf-asse", "text-anchor": "end" });
  destro.textContent = "e1RM";
  tela.appendChild(destro);
  tela.setAttribute("aria-label", "serie ed e1RM per settimana, " + settimane.length + " settimane");
  return tela;
}

function linguettaStimoli(doc, dati) {
  const box = n(doc, "div", "cf-wrap");
  if (!dati.settimane.length) {
    box.appendChild(vuoto(doc, dati.conteggi.seduteConCarico
      ? "Le sedute del Logbook non portano la settimana del blocco: i conti per settimana non si possono fare. Il grafico per seduta resta in «Curva storica»."
      : "Nessuna seduta con carico nel Logbook: non c'è né stimolo né risposta da confrontare."));
    return box;
  }
  const settimane = dati.settimane;
  const conE = settimane.filter((s) => s.e1rm != null);
  const e1rmInizio = conE.length ? conE[0].e1rm : null;
  const e1rmFine = conE.length ? conE[conE.length - 1].e1rm : null;
  const variazione = e1rmInizio && e1rmFine ? Math.round(((e1rmFine - e1rmInizio) / e1rmInizio) * 1000) / 10 : null;

  /* Passo 49 — la fila di cinque riquadri è sparita: la risposta sta in una
   * frase, e i numeri di serie e volume stanno dentro quella frase. */
  box.appendChild(risposta(doc, fraseStimoli(settimane, conE)));

  const graficoCard = carta(doc, "Stimolo vs risposta", "barre = serie · punti = e1RM medio");
  graficoCard.appendChild(graficoStimolo(doc, settimane));
  const legenda = n(doc, "div", "cf-legenda");
  const voceBarra = n(doc, "span", "cf-lg-statico");
  const quadrato = n(doc, "i");
  quadrato.style.background = "#A855F7";
  voceBarra.appendChild(quadrato);
  voceBarra.appendChild(doc.createTextNode("Serie della settimana"));
  legenda.appendChild(voceBarra);
  const vocePunto = n(doc, "span", "cf-lg-statico");
  const cerchio = n(doc, "i");
  cerchio.style.background = "#FF2D95";
  cerchio.style.borderRadius = "50%";
  vocePunto.appendChild(cerchio);
  vocePunto.appendChild(doc.createTextNode("e1RM medio della settimana"));
  legenda.appendChild(vocePunto);
  graficoCard.appendChild(legenda);
  graficoCard.appendChild(n(doc, "p", "cf-nota", "Se le serie calano e l'e1RM sale, il carico lavora più delle ripetizioni."));
  box.appendChild(graficoCard);

  const due = n(doc, "div", "cf-due");
  const principale = n(doc, "div");

  /* il distretto: serie spese e risposta dei carichi. Solo esercizi che il
   * catalogo sa collocare — gli altri sono dichiarati nella nota. */
  const distrettiCard = carta(doc, "Dose-risposta per distretto", "serie del periodo → Δ e1RM");
  const tab = n(doc, "table", "cf-tabella");
  colonne(doc, tab, ["32%", "26%", "14%", "14%", "14%"]);
  const thead = n(doc, "thead");
  const trh = n(doc, "tr");
  [["Distretto", ""], ["Serie", "num"], ["Esercizi", "num"], ["Risposta", "num"], ["Verdetto", ""]].forEach(([t, c]) => {
    const th = n(doc, "th", c, t);
    if (c) th.style.textAlign = "right";
    trh.appendChild(th);
  });
  thead.appendChild(trh);
  tab.appendChild(thead);
  const tb = n(doc, "tbody");
  const massimoSet = Math.max.apply(null, dati.distretti.map((d) => d.set)) || 1;
  dati.distretti.forEach((d) => {
    const tr = n(doc, "tr");
    tr.appendChild(n(doc, "td", "en", d.nome));
    const cSet = n(doc, "td", "num");
    cSet.appendChild(n(doc, "b", "", String(d.set)));
    const barra = n(doc, "div", "cf-gauge");
    const pieno = n(doc, "i");
    pieno.style.width = Math.max(4, Math.round((d.set / massimoSet) * 100)) + "%";
    barra.appendChild(pieno);
    cSet.appendChild(barra);
    tr.appendChild(cSet);
    tr.appendChild(n(doc, "td", "num", String(d.esercizi)));
    tr.appendChild(n(doc, "td", "num " + (d.esito === "sale" ? "su" : d.esito === "cala" ? "giu" : ""), d.risposta == null ? "\u2014" : percentoTesto(d.risposta)));
    const cV = n(doc, "td");
    cV.appendChild(d.esito === "ignoto"
      ? pillola(doc, "non calcolabile", "lv")
      : pillola(doc, d.esito === "sale" ? "risponde" : d.esito === "cala" ? "non risponde" : "stabile",
        d.esito === "sale" ? "ok" : d.esito === "cala" ? "no" : "lv"));
    tr.appendChild(cV);
    tb.appendChild(tr);
  });
  tab.appendChild(tb);
  distrettiCard.appendChild(tab);
  const senzaDistretto = (dati.nonRiconosciuti || []).length;
  const nomiIgnoti = (dati.nonRiconosciuti || []).slice(0, 8).join(", ");
  const altriIgnoti = Math.max(0, senzaDistretto - 8);
  distrettiCard.appendChild(n(doc, "p", "cf-nota",
    "Risposta = media dei Δ e1RM degli esercizi del distretto, dal primo all'ultimo punto. Il catalogo ne riconosce "
    + (dati.esercizi.length - senzaDistretto) + " su " + dati.esercizi.length
    + (senzaDistretto
      ? ". I nomi che non conosce restano fuori ("
        + nomiIgnoti + (altriIgnoti ? " e altri " + altriIgnoti : "")
        + "): aggiungili o correggine il nome nel Database esercizi e rientrano qui."
      : ".")));
  principale.appendChild(distrettiCard);
  due.appendChild(principale);

  const stretta = n(doc, "div");
  const migliore = dati.distretti.slice().sort((a, b) => (b.risposta || -999) - (a.risposta || -999))[0];
  const peggiore = dati.distretti.slice().sort((a, b) => (a.risposta == null ? 999 : a.risposta) - (b.risposta == null ? 999 : b.risposta))[0];
  const totaleSerie = settimane.reduce((a, s) => a + s.set, 0);
  const fatti = [
    migliore
      ? "Risponde meglio <b>" + migliore.nome + "</b> (" + (migliore.risposta == null ? "\u2014" : percentoTesto(migliore.risposta)) + ")."
      : "Nessun distretto riconosciuto: la risposta non si può attribuire.",
    peggiore && peggiore !== migliore
      ? "Risponde meno <b>" + peggiore.nome + "</b> (" + (peggiore.risposta == null ? "\u2014" : percentoTesto(peggiore.risposta)) + ")."
      : "Un distretto solo: il confronto fra distretti non c'è.",
    "In tutto <b>" + totaleSerie + "</b> serie in " + (settimane.length === 1 ? "una settimana." : settimane.length + " settimane.")
  ].filter(Boolean);
  const verdetto = variazione == null
    ? "Serve un'altra settimana con carichi validi per dire se la risposta c'è."
    : (variazione > 1 ? "La forza è salita: lo stimolo del blocco è bastato."
      : variazione < -1 ? "La forza scende: il blocco chiede più recupero."
        : "La forza è ferma: lo stimolo non è bastato a muoverla.");
  stretta.appendChild(lettura(doc, fatti, verdetto));

  /* Passo 49 — i segnali che B non ha, dichiarati in una riga sola invece che
   * in una tabella di sei righe. */
  const nonRispondo = n(doc, "p", "cf-nota cf-nonrispondo");
  nonRispondo.appendChild(n(doc, "b", "", "Dove non posso rispondere: "));
  nonRispondo.appendChild(doc.createTextNode(
    "Readiness, sonno, HRV, ciclo, latenza e sensibilità non sono nel Logbook: la lettura resta sui carichi, senza inventare."));
  stretta.appendChild(nonRispondo);
  due.appendChild(stretta);

  box.appendChild(due);
  return box;
}

/* La frase-risposta della seconda linguetta (passo 49): serie e forza, con i
 * due numeri che contano, e in una riga la risposta. */
function fraseStimoli(settimane, conE) {
  const prima = settimane[0];
  const ultima = settimane[settimane.length - 1];
  const serieTesto = settimane.length === 1
    ? "Nella prima settimana sono <b>" + prima.set + "</b> serie"
    : "Da S" + prima.numero + " a S" + ultima.numero + " le serie sono passate da <b>" + prima.set + "</b> a <b>" + ultima.set + "</b> a settimana";
  if (conE.length < 2) {
    return serieTesto + "; manca più di una settimana con e1RM per dire se la forza ha risposto.";
  }
  const a = conE[0];
  const b = conE[conE.length - 1];
  const forzaTesto = "l'1RM medio della settimana è passato da <b>" + kgTesto(a.e1rm) + "</b> a <b>" + kgTesto(b.e1rm) + "</b>";
  const serieGiu = ultima.set < prima.set;
  const serieSu = ultima.set > prima.set;
  const forzaSu = b.e1rm > a.e1rm * 1.01;
  const forzaGiu = b.e1rm < a.e1rm * 0.99;
  const esito = forzaSu
    ? (serieGiu ? "la risposta è buona" : (serieSu ? "la risposta c'è, ma è salito anche il volume" : "la risposta c'è"))
    : (forzaGiu
      ? (serieGiu ? "volume e forza calano insieme: è il momento di scaricare" : "più serie e meno forza: lo stimolo non è bastato")
      : (serieSu ? "più serie e forza ferma: lo stimolo non si è trasformato in carico" : "la forza è ferma"));
  return serieTesto + " e " + forzaTesto + ": " + esito + ".";
}

/* ---------------- linguetta 3: mappa volume ---------------- */

function mappaBolle(doc, esercizi, zonaScelta, scelto, onScegli) {
  const L = 54, R = 18, T = 30, B = 44, W = 880, H = 306;
  const tela = svg(doc, "svg", { viewBox: "0 0 " + W + " " + H, preserveAspectRatio: "xMidYMid meet", class: "cf-mappa", role: "img" });
  const punti = esercizi.filter((e) => e.ultima && e.ultima.reps != null && e.ultima.kg > 0);
  if (!punti.length) return tela;

  const maxReps = Math.max(20, Math.ceil(Math.max.apply(null, punti.map((e) => e.ultima.reps)) / 5) * 5);
  const maxKg = Math.max(50, Math.ceil((Math.max.apply(null, punti.map((e) => e.ultima.kg)) * 1.08) / 10) * 10);
  const x = (r) => L + (Math.min(maxReps, r) / maxReps) * (W - L - R);
  const y = (kg) => H - B - (kg / maxKg) * (H - T - B);

  const zone = [
    { chiave: "forza", da: 0, a: 6, colore: "#FFE066" },
    { chiave: "ipertrofia", da: 6, a: 12, colore: "#C9A7FF" },
    { chiave: "resistenza", da: 12, a: maxReps, colore: "#7BE0A8" }
  ];
  zone.forEach((z) => {
    tela.appendChild(svg(doc, "rect", {
      x: x(z.da).toFixed(1), y: T, width: (x(z.a) - x(z.da)).toFixed(1), height: H - T - B,
      fill: z.colore, "fill-opacity": zonaScelta && zonaScelta !== z.chiave ? "0.02" : "0.06"
    }));
    const t = svg(doc, "text", { x: ((x(z.da) + x(z.a)) / 2).toFixed(1), y: T - 8, class: "cf-zona-t", "text-anchor": "middle" });
    t.textContent = ZONA_TESTO[z.chiave].toUpperCase() + " · " + ZONA_RANGE[z.chiave];
    t.setAttribute("fill", z.colore);
    tela.appendChild(t);
  });

  /* Righe tonde anche qui: 0/50/100/150, non 0/37,5/75/112,5. */
  const passoKg = maxKg <= 100 ? 20 : (maxKg <= 200 ? 50 : 100);
  for (let kg = 0; kg <= maxKg; kg += passoKg) {
    tela.appendChild(svg(doc, "line", { x1: L, x2: W - R, y1: y(kg).toFixed(1), y2: y(kg).toFixed(1), class: "cf-griglia" }));
    const t = svg(doc, "text", { x: L - 10, y: (y(kg) + 4).toFixed(1), class: "cf-asse", "text-anchor": "end" });
    t.textContent = String(kg);
    tela.appendChild(t);
  }
  [0, 6, 12, maxReps].forEach((r) => {
    tela.appendChild(svg(doc, "line", { x1: x(r).toFixed(1), x2: x(r).toFixed(1), y1: T, y2: H - B, class: "cf-griglia-punteggiata" }));
    const t = svg(doc, "text", { x: x(r).toFixed(1), y: H - 18, class: "cf-asse", "text-anchor": "middle" });
    t.textContent = String(r);
    tela.appendChild(t);
  });
  const asse = svg(doc, "text", { x: (L + W - R) / 2, y: H - 2, class: "cf-asse", "text-anchor": "middle" });
  asse.textContent = "ripetizioni per serie";
  tela.appendChild(asse);

  const massimoSet = Math.max.apply(null, punti.map((e) => e.ultima.serie || 1));
  const COLORE_ZONA = { forza: "#FFE066", ipertrofia: "#C9A7FF", resistenza: "#7BE0A8" };
  punti.forEach((e) => {
    const z = zonaDi(e.ultima.reps);
    const spento = zonaScelta && zonaScelta !== z;
    const colore = COLORE_ZONA[z] || "#FF4FA3";
    const r = 5 + Math.round(((e.ultima.serie || 1) / massimoSet) * 7);
    const cerchio = svg(doc, "circle", {
      cx: x(e.ultima.reps).toFixed(1), cy: y(e.ultima.kg).toFixed(1), r: r,
      fill: colore, "fill-opacity": spento ? "0.08" : "0.5", stroke: colore, "stroke-width": e.nome === scelto ? "3.4" : "1.8",
      "data-bolla": e.nome, style: "cursor:pointer" + (spento ? ";opacity:.28" : "")
    });
    const t = svg(doc, "title");
    t.textContent = e.nome + " · " + e.ultima.reps + " rip · " + kgTesto(e.ultima.kg) + " · " + (e.ultima.serie || 0) + " serie";
    cerchio.appendChild(t);
    cerchio.addEventListener("click", () => onScegli(e.nome === scelto ? "" : e.nome));
    tela.appendChild(cerchio);
  });
  tela.setAttribute("aria-label", punti.length + " esercizi sulla mappa volume");
  return tela;
}

function linguettaVolume(doc, dati, stato, ridisegna) {
  const box = n(doc, "div", "cf-wrap");
  const conUltima = dati.esercizi.filter((e) => e.ultima && e.ultima.reps != null && e.ultima.kg > 0);
  if (!conUltima.length) {
    box.appendChild(vuoto(doc, "Nessun esercizio con ripetizioni e carico registrati: la mappa non si disegna. Appena il Logbook porta una serie completa, compare qui."));
    return box;
  }
  const zona = stato.zona || "";

  const chips = n(doc, "div", "cf-chips");
  chips.appendChild(n(doc, "span", "cf-lb", "Zona"));
  [["Tutte", ""], ["Forza 1-6", "forza"], ["Ipertrofia 7-12", "ipertrofia"], ["Resistenza 13+", "resistenza"]].forEach(([testo, val]) => {
    const b = n(doc, "button", "cf-chip" + (zona === val ? " on" : ""), testo);
    b.type = "button";
    b.setAttribute("data-zona", val || "tutte");
    b.onclick = () => { stato.zona = val; ridisegna(); };
    chips.appendChild(b);
  });
  chips.appendChild(n(doc, "span", "cf-cnt", conUltima.length + " esercizi · " + conUltima.reduce((a, e) => a + (e.ultima.serie || 0), 0) + " serie nell'ultima seduta"));
  box.appendChild(chips);

  const due = n(doc, "div", "cf-due");
  const principale = n(doc, "div");

  const mappaCard = carta(doc, "Distribuzione carico × ripetizioni", "bolla grande = più serie");

  /* Passo 49 — all'apertura si accende da sola l'esercizio con più serie:
   * prima il riquadro diceva «Nessun esercizio scelto» e la carta sembrava
   * vuota. Chi vuole spegnerla lo fa cliccando la bolla o la riga. */
  if (!conUltima.some((e) => e.nome === stato.esercizio)) {
    const piuSerie = conUltima.slice().sort((a, b) => (b.ultima.serie || 0) - (a.ultima.serie || 0)
      || (b.ultima.kg || 0) - (a.ultima.kg || 0))[0];
    stato.esercizio = piuSerie ? piuSerie.nome : "";
  }
  const cornice = n(doc, "div", "cf-mappa-box");

  cornice.appendChild(mappaBolle(doc, conUltima, zona, stato.esercizio, (nome) => { stato.esercizio = nome; ridisegna(); }));
  mappaCard.appendChild(cornice);

  const scelto = conUltima.find((e) => e.nome === stato.esercizio);
  const info = n(doc, "div", "cf-info");
  if (scelto) {
    info.appendChild(n(doc, "b", "", scelto.nome));
    const griglia = n(doc, "div", "cf-info-g");
    [["Ripetizioni", String(scelto.ultima.reps)], ["Carico", kgTesto(scelto.ultima.kg)],
      ["Serie", String(scelto.ultima.serie || 0)], ["Zona", ZONA_TESTO[zonaDi(scelto.ultima.reps)] || "\u2014"]].forEach(([a, b]) => {
      const d = n(doc, "div");
      d.appendChild(doc.createTextNode(a));
      d.appendChild(n(doc, "u", "", b));
      griglia.appendChild(d);
    });
    info.appendChild(griglia);
  } else {
    info.appendChild(n(doc, "b", "", "Nessun esercizio scelto"));
    const griglia = n(doc, "div", "cf-info-g");
    const d = n(doc, "div");
    d.appendChild(doc.createTextNode("Clicca una bolla o una riga qui sotto"));
    d.appendChild(n(doc, "u", "", "\u2014"));
    griglia.appendChild(d);
    info.appendChild(griglia);
  }
  mappaCard.appendChild(info);
  mappaCard.appendChild(n(doc, "p", "cf-nota", "Ogni esercizio è preso dalla sua ultima seduta registrata: la bolla è un'istantanea, non una media."));
  principale.appendChild(mappaCard);

  /* una tabella sola: nome, distretto, ripetizioni, carico, serie e la
   * differenza dal primo punto. La lista e la «Progressione» del mockup
   * dicevano le stesse cose due volte: qui stanno insieme, e le righe si
   * cliccano. */
  const tabCard = carta(doc, "Esercizi", "clic per accendere la bolla · Δ dal primo all'ultimo punto");
  const tab = n(doc, "table", "cf-tabella cf-tabella-righe");
  colonne(doc, tab, ["28%", "18%", "10%", "14%", "12%", "18%"]);
  const thead = n(doc, "thead");
  const trh = n(doc, "tr");
  [["Esercizio", ""], ["Distretto", ""], ["Rip.", "num"], ["Carico", "num"], ["Serie", "num"], ["Δ e1RM", "num"]].forEach(([t, c]) => {
    const th = n(doc, "th", c, t);
    if (c) th.style.textAlign = "right";
    trh.appendChild(th);
  });
  thead.appendChild(trh);
  tab.appendChild(thead);
  const tb = n(doc, "tbody");
  const ordinate = conUltima.slice().sort((a, b) => (b.ultima.kg || 0) - (a.ultima.kg || 0));
  ordinate.forEach((e) => {
    const tr = n(doc, "tr");
    if (e.nome === stato.esercizio) tr.className = "sel";
    tr.setAttribute("data-esercizio", e.nome);
    tr.onclick = () => { stato.esercizio = e.nome === stato.esercizio ? "" : e.nome; ridisegna(); };
    tr.appendChild(n(doc, "td", "en", e.nome));
    tr.appendChild(n(doc, "td", "", e.distretto || "\u2014"));
    tr.appendChild(n(doc, "td", "num", String(e.ultima.reps)));
    tr.appendChild(n(doc, "td", "num", kgTesto(e.ultima.kg)));
    tr.appendChild(n(doc, "td", "num", String(e.ultima.serie || 0)));
    tr.appendChild(n(doc, "td", "num " + (e.e1rmDeltaPct > 0 ? "su" : e.e1rmDeltaPct < 0 ? "giu" : ""),
      e.e1rmDeltaPct == null ? "\u2014" : percentoTesto(e.e1rmDeltaPct)));
    tb.appendChild(tr);
  });
  tab.appendChild(tb);
  tabCard.appendChild(tab);
  tabCard.appendChild(n(doc, "p", "cf-nota", "La dimensione della bolla è il numero di serie, non il carico. Il Δ è sul carico stimato (e1RM)."));
  principale.appendChild(tabCard);
  due.appendChild(principale);

  const stretta = n(doc, "div");
  const zoneCard = carta(doc, "Zone", "dove sei adesso");
  const righeZone = n(doc, "div", "cf-righe");
  [["forza", "#FFE066"], ["ipertrofia", "#C9A7FF"], ["resistenza", "#7BE0A8"]].forEach(([z, colore]) => {
    const r = n(doc, "div", "cf-r");
    const s = n(doc, "span");
    const punto = n(doc, "i", "cf-punto");
    punto.style.background = colore;
    s.appendChild(punto);
    s.appendChild(doc.createTextNode(ZONA_TESTO[z] + " " + ZONA_RANGE[z]));
    r.appendChild(s);
    r.appendChild(n(doc, "s", "", dati.zone[z].esercizi + (dati.zone[z].esercizi === 1 ? " esercizio" : " esercizi")
      + " · " + dati.zone[z].set + (dati.zone[z].set === 1 ? " serie" : " serie")));
    righeZone.appendChild(r);
  });
  zoneCard.appendChild(righeZone);
  stretta.appendChild(zoneCard);

  const inIpertrofia = dati.zone.ipertrofia.esercizi;
  const inForza = dati.zone.forza.esercizi;
  const fatti = [
    "<b>" + inIpertrofia + "</b> esercizi su " + conUltima.length + " stanno in zona ipertrofia.",
    inForza ? "<b>" + inForza + "</b> in zona forza." : "In zona forza non c'è quasi nulla.",
    dati.zone.resistenza.esercizi ? "<b>" + dati.zone.resistenza.esercizi + "</b> in resistenza (13 ripetizioni o più)." : "Nessun esercizio in zona resistenza."
  ];
  stretta.appendChild(lettura(doc, fatti, "Ipertrofia piena, forza vuota: è il disegno del blocco, non un giudizio."));
  due.appendChild(stretta);
  box.appendChild(due);
  return box;
}

/* ---------------- linguetta 4: vista atleta ---------------- */

function linguettaAtleta(doc, dati, stato, opzioni, ridisegna) {
  const box = n(doc, "div", "cf-wrap");
  const schede = Array.isArray(opzioni.schede) ? opzioni.schede.filter((s) => s && s.esercizi && s.esercizi.length) : [];
  if (!schede.length) {
    box.appendChild(vuoto(doc, "Nessuna scheda leggibile nel programma attivo: la vista atleta mostra le schede, e qui non ce ne sono. I carichi restano nelle altre linguette."));
    return box;
  }
  const indice = Math.max(0, schede.findIndex((s) => s.codice === stato.scheda));
  const scheda = schede[indice] || schede[0];
  if (!stato.scheda) stato.scheda = scheda.codice;

  const settimaneScheda = scheda.esercizi.reduce((a, e) => {
    const el = e.prescrizione && Array.isArray(e.prescrizione.elencoSettimane) ? e.prescrizione.elencoSettimane.length : 0;
    return Math.max(a, el);
  }, 0);
  const quante = Math.max(8, Number(opzioni.settimane) || 0, settimaneScheda);
  const settimana = Number(stato.settimana) || 0;

  const testa = n(doc, "div", "cf-atleta-testa");
  testa.appendChild(n(doc, "b", "", "Vista atleta · " + nomePulito(scheda.nome || "scheda " + scheda.codice)));
  testa.appendChild(n(doc, "span", "cf-atleta-legenda", "prescritto: serie × ripetizioni"));
  box.appendChild(testa);

  const selettore = n(doc, "div", "cf-schede");
  schede.forEach((s) => {
    const b = n(doc, "button", "cf-sch" + (s.codice === scheda.codice ? " on" : ""), "Scheda " + s.codice);
    b.type = "button";
    b.setAttribute("data-scheda", s.codice);
    b.onclick = () => { stato.scheda = s.codice; stato.settimana = 0; ridisegna(); };
    selettore.appendChild(b);
  });
  box.appendChild(selettore);

  const sett = n(doc, "div", "cf-settimane");
  sett.appendChild(n(doc, "span", "cf-sett-lab", "Settimana"));
  const voci = [{ numero: 0, testo: "Tutte" }];
  for (let i = 1; i <= quante; i += 1) voci.push({ numero: i, testo: "S" + i });
  voci.forEach((v) => {
    const b = n(doc, "button", "cf-sett" + (settimana === v.numero ? " on" : ""), v.testo);
    b.type = "button";
    b.setAttribute("data-settimana", String(v.numero));
    b.onclick = () => { stato.settimana = v.numero; ridisegna(); };
    sett.appendChild(b);
  });
  box.appendChild(sett);

  /* le sedute di questa scheda: l'ultima è quella che si mostra */
  const seduteScheda = dati.sedute.filter((s) => String(s.scheda || "").toUpperCase() === String(scheda.codice || "").toUpperCase());
  const ultima = seduteScheda.length ? seduteScheda[seduteScheda.length - 1] : null;

  if (ultima) {
    const striscia = n(doc, "div", "cf-ultima");
    striscia.appendChild(n(doc, "b", "", "Ultima seduta " + dataCorta(ultima.data)
      + (ultima.settimana ? " · S" + ultima.settimana : "") + " · " + ultima.set + " serie · " + volumeTesto(ultima.volume) + " kg·rip"));
    if (ultima.nota) striscia.appendChild(n(doc, "p", "cf-nota", "Nota della seduta: " + ultima.nota));
    striscia.appendChild(n(doc, "p", "cf-nota", "Le note del Logbook sono per seduta, non per esercizio: per questo stanno qui, una volta, e non sotto ogni esercizio."));
    box.appendChild(striscia);
  } else {
    box.appendChild(n(doc, "p", "cf-nota", "Nessuna seduta del Logbook con la scheda " + scheda.codice + ": di questa scheda si legge solo il prescritto."));
  }

  /* L'intestazione S1…S8 una volta sola, sulle stesse colonne delle righe:
   * il mockup la ripete dentro ogni esercizio, ma otto etichette per blocco
   * sono proprio le cose che si ripetono. La settimana scelta si accende. */
  const testaSett = n(doc, "div", "cf-sett-testa");
  for (let i = 1; i <= quante; i += 1) {
    const c = n(doc, "u", settimana === i ? "now" : "", "S" + i);
    c.setAttribute("title", "settimana " + i);
    testaSett.appendChild(c);
  }
  box.appendChild(testaSett);

  scheda.esercizi.forEach((e) => {
    const blocco = n(doc, "section", "cf-exb");
    const testaE = n(doc, "div", "cf-exh");
    testaE.appendChild(n(doc, "i", "cf-lettera", String(scheda.codice || "?")));
    testaE.appendChild(n(doc, "b", "", nomePulito(e.nome || "\u2014")));
    const fatto = ultima && ultima.esercizi.find((x) => x.nome === nomePulito(e.nome));
    testaE.appendChild(n(doc, "s", "", fatto ? kgTesto(fatto.kg) : "non registrato"));
    blocco.appendChild(testaE);

    const corpo = n(doc, "div", "cf-exbody");
    const risposta = dati.esercizi.find((x) => x.nome === nomePulito(e.nome));
    if (risposta && risposta.e1rmDeltaPct != null) {
      blocco.className += " " + (risposta.e1rmDeltaPct > 1 ? "cresce" : risposta.e1rmDeltaPct < -1 ? "cala" : "fermo");
      const badge = n(doc, "span", "cf-badge " + (risposta.e1rmDeltaPct > 1 ? "g" : risposta.e1rmDeltaPct < -1 ? "o" : "p"),
        (risposta.e1rmDeltaPct > 1 ? "Progressione · " : risposta.e1rmDeltaPct < -1 ? "Ricalibrazione · " : "Costante · ")
        + "e1RM " + kgTesto(risposta.e1rmPrima) + " → " + kgTesto(risposta.e1rmUltima) + " · " + percentoTesto(risposta.e1rmDeltaPct));
      corpo.appendChild(badge);
    } else {
      corpo.appendChild(n(doc, "span", "cf-badge p", "Numero di sedute insufficiente per una progressione"));
    }

    /* il prescritto, settimana per settimana (la riga del mockup) */
    const elenco = e.prescrizione && Array.isArray(e.prescrizione.elencoSettimane) ? e.prescrizione.elencoSettimane : [];
    const riga = n(doc, "div", "cf-riga-sett");
    for (let i = 1; i <= quante; i += 1) {
      const w = elenco.find((x) => x && Number(x.numero) === i) || null;
      const cella = n(doc, "u", "");
      if (settimana === i) cella.className = "now";
      cella.setAttribute("title", "settimana " + i);
      if (w && w.registrata) {
        cella.textContent = (w.serie ? w.serie : "\u2014") + "\u00d7" + (w.ripetizioni ? w.ripetizioni : "\u2014");
      } else {
        cella.textContent = "\u2014";
        cella.className += " vuota";
      }
      riga.appendChild(cella);
    }
    corpo.appendChild(riga);

    /* il fatto, se c'è */
    const atteggiamento = n(doc, "div", "cf-fatto");
    if (fatto) {
      const serieFatte = ultima.esercizi.filter((x) => x.nome === nomePulito(e.nome));
      const testo = serieFatte.length > 1
        ? serieFatte.map((x) => (x.reps == null ? "?" : x.reps)).join("+")
        : (serieFatte[0].reps == null ? "\u2014" : String(serieFatte[0].reps));
      atteggiamento.textContent = "Fatto nell'ultima seduta: " + (fatto.serie || 1) + " serie · " + testo + " rip · " + kgTesto(fatto.kg);
    } else {
      atteggiamento.textContent = "Il Logbook non ha serie di questo esercizio nell'ultima seduta della scheda.";
    }
    corpo.appendChild(atteggiamento);
    blocco.appendChild(corpo);
    box.appendChild(blocco);
  });

  box.appendChild(n(doc, "p", "cf-nota",
    "Il prescritto viene dalla scheda (" + (scheda.esercizi.length) + " esercizi); il fatto, dal Logbook. Dove l'uno o l'altro manca, resta il trattino: niente numeri inventati."));
  return box;
}

/* ---------------- la pagina ---------------- */

export function renderCurvaForza(doc, contenitore, sedute, opzioni) {
  if (!doc || !contenitore) return null;
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  /* Passo 50 — il catalogo vivo (colore del Database): categorie cambiate a
   * mano e esercizi custom valgono anche qui. Se non c'è, i conti usano la
   * mappa dei muscoli come prima. */
  const win = doc.defaultView || (typeof window !== "undefined" ? window : null);
  const vivo = win && Array.isArray(win.BD_CATALOGO) ? win.BD_CATALOGO : null;
  const dati = datiCurve(sedute, vivo && vivo.length ? Object.assign({}, o, { catalogo: vivo }) : o);
  const stato = {
    tab: "storica",
    periodo: 0,
    metrica: "e1rm",
    zona: "",
    esercizio: "",
    scheda: "",
    settimana: 0
  };

  const disegna = () => {
    contenitore.textContent = "";
    contenitore.setAttribute("data-curva", "calcolata");
    contenitore.setAttribute("data-linguetta", stato.tab);

    const testa = n(doc, "div", "cf-testa");
    const colonna = n(doc, "div");
    colonna.appendChild(n(doc, "div", "v-occhiello", "Programmi \u00b7 Curve di forza"));
    const titolo = n(doc, "h2");
    titolo.appendChild(doc.createTextNode("La curva "));
    titolo.appendChild(n(doc, "i", "", "di forza"));
    colonna.appendChild(titolo);
    let sotto = "Il carico massimo di ogni esercizio, seduta per seduta, preso dal Logbook.";
    if (o.programma) {
      sotto = nomePulito(o.programma) + (o.settimana ? " \u00b7 settimana " + o.settimana : "") + " \u00b7 "
        + dati.conteggi.seduteConCarico + (dati.conteggi.seduteConCarico === 1 ? " seduta con carico" : " sedute con carico")
        + " nel Logbook";
    }
    colonna.appendChild(n(doc, "p", "v-testo", sotto));
    testa.appendChild(colonna);

    const tasti = n(doc, "div", "cf-azioni");
    const guidaBtn = n(doc, "button", "cf-btn", "Guida");
    guidaBtn.type = "button";
    guidaBtn.onclick = () => {
      const g = contenitore.querySelector(".cf-guida");
      if (g) g.classList.toggle("aperta");
      guidaBtn.setAttribute("aria-expanded", g && g.classList.contains("aperta") ? "true" : "false");
    };
    tasti.appendChild(guidaBtn);
    testa.appendChild(tasti);
    contenitore.appendChild(testa);

    const tabs = n(doc, "div", "cf-tabbar");
    tabs.setAttribute("role", "tablist");
    LINGUETTE.forEach((l) => {
      const b = n(doc, "button", "cf-tab" + (stato.tab === l.chiave ? " on" : ""), l.testo);
      b.type = "button";
      b.setAttribute("role", "tab");
      b.setAttribute("data-tab", l.chiave);
      b.setAttribute("aria-selected", stato.tab === l.chiave ? "true" : "false");
      b.onclick = () => { stato.tab = l.chiave; disegna(); };
      tabs.appendChild(b);
    });
    contenitore.appendChild(tabs);

    const guida = n(doc, "div", "cf-guida");
    guida.appendChild(n(doc, "b", "", "Come leggere questa pagina"));
    GUIDA.forEach(([titolo2, testo]) => {
      const p = n(doc, "p");
      p.appendChild(n(doc, "b", "", titolo2 + " \u2014 "));
      p.appendChild(doc.createTextNode(testo));
      guida.appendChild(p);
    });
    contenitore.appendChild(guida);

    if (!dati.esercizi.length && stato.tab !== "atleta") {
      contenitore.appendChild(vuoto(doc, dati.conteggi.seriesenzaCarico
        ? "Nessun carico registrato: nel Logbook ci sono " + dati.conteggi.seriesenzaCarico
          + " serie senza peso, quindi non c'è niente da disegnare. Appena scrivi i chili, la curva compare qui."
        : "Nessuna seduta nel Logbook: quando registri una seduta con i carichi, qui compare la curva."));
      sistemaDiva(doc);
      return dati;
    }

    if (stato.tab === "stimoli") contenitore.appendChild(linguettaStimoli(doc, dati));
    else if (stato.tab === "volume") contenitore.appendChild(linguettaVolume(doc, dati, stato, disegna));
    else if (stato.tab === "atleta") contenitore.appendChild(linguettaAtleta(doc, dati, stato, o, disegna));
    else contenitore.appendChild(linguettaStorica(doc, dati, stato, disegna));
    sistemaDiva(doc);
    return dati;
  };

  return disegna();
}

/* Passo 49 — il fumetto della Diva si era posizionato quando la pagina era
 * ancora vuota: finiva sopra la colonna di destra, cioè sopra la Lettura. Ora
 * la pagina curva richiama il posizionamento quando ha finito di disegnare e a
 * ogni cambio di linguetta. Se il posto libero non c'è, `sistema` chiude il
 * fumetto da solo: è il comportamento giusto su una pagina piena. */
function sistemaDiva(doc) {
  const win = doc && doc.defaultView;
  if (!win) return;
  const bot = win.BDDIVA;
  if (bot && typeof bot.sistema === "function") bot.sistema(false);
}

/* Retrocompatibilità con il passo 45 (guardia 194 e la pagina la leggono
 * ancora): la stessa forma di prima, ora presa dai conti nuovi. */
export function curveDaiSedute(sedute, opzioni) {
  const d = datiCurve(sedute, opzioni);
  return {
    esercizi: d.esercizi,
    seduteConCarico: d.conteggi.seduteConCarico,
    seduteSenza: d.conteggi.seduteSenza,
    seriesenzaCarico: d.conteggi.seriesenzaCarico
  };
}

export { dataChiave, dataCorta };

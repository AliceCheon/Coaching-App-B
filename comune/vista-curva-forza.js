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
  ["Risposta agli stimoli", "sei numeri in testa: il verdetto segue una regola scritta (sopra +2% continua, fra −2% e +2% mantieni, sotto −2% scarica o cambia stimolo), e l'accordo dice quanti esercizi vanno nella stessa direzione. Sotto, esercizio per esercizio: il carico di prima e di dopo, il Δ dell'1RM stimato e i gettoni di quello che è cambiato. Stress e sostenibilità non sono nel Logbook: non ci sono."],
  ["Mappa volume", "le serie per distretto: barra piena = serie dirette, tratteggiata = indirette. Gli omini colorano i muscoli secondo il carico (freddo poco, caldo molto); clicchi un distretto e si apre il dettaglio con i ruoli. Indiretto e stabilizzatore non sono nella mappa dei muscoli di B, quindi non si mostrano."],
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

/* Passo 51 — la linguetta rifatta sugli scatti del video di riferimento
 * («Curva di Forza Atleta»): sei numeri in testa, poi la progressione esercizio
 * per esercizio con i gettoni, e a destra la Lettura e la prossima
 * progressione. Quello che B non misura (stress, sostenibilità, sonno) si
 * dichiara: non si inventa un numero. */

/* La riga di un esercizio: pallino, nome, distretto · scheda · settimane ·
 * serie/sett, kg×rip → kg×rip, barra, percentuale e i quattro gettoni. */
function rigaProgressione(doc, e) {
  const r = n(doc, "div", "cf-prog");
  r.setAttribute("data-esercizio", e.nome);
  const segnoClasse = e.e1rmDeltaPct > 0.5 ? "su" : e.e1rmDeltaPct < -0.5 ? "giu" : "fermo";

  const punto = n(doc, "i", "cf-punto-s " + segnoClasse);
  r.appendChild(punto);

  const nome = n(doc, "div", "cf-prog-nome");
  nome.appendChild(n(doc, "b", "", e.nome));
  const sotto = [];
  if (e.distretto) sotto.push(e.distretto);
  if (e.scheda) sotto.push("Scheda " + e.scheda);
  if (e.settimane) sotto.push(e.settimane + (e.settimane === 1 ? " settimana" : " settimane"));
  if (e.serieSettimana != null) sotto.push(segno(e.serieSettimana, 1) + " serie/sett");
  nome.appendChild(n(doc, "span", "cf-prog-sub", sotto.join(" \u00b7 ") || "dati insufficienti"));
  r.appendChild(nome);

  const cifre = n(doc, "div", "cf-prog-cifre");
  cifre.appendChild(n(doc, "s", segnoClasse, e.e1rmDeltaPct == null ? "\u2014" : percentoTesto(e.e1rmDeltaPct)));
  if (e.e1rmDeltaPct != null) {
    const barra = n(doc, "div", "cf-gauge");
    const pieno = n(doc, "i", segnoClasse);
    pieno.style.width = Math.max(4, Math.min(100, Math.round(Math.abs(e.e1rmDeltaPct)))) + "%";
    barra.appendChild(pieno);
    cifre.appendChild(barra);
  }
  r.appendChild(cifre);

  const kg = n(doc, "div", "cf-prog-kg");
  const prima = e.primaAlMax || e.prima;
  const ultima = e.ultimaAlMax || e.ultima;
  if (prima && ultima) {
    const a = kgTesto(prima.kg) + " \u00d7 " + (prima.reps == null ? "?" : prima.reps);
    const b = kgTesto(ultima.kg) + " \u00d7 " + (ultima.reps == null ? "?" : ultima.reps);
    kg.appendChild(doc.createTextNode(a + " \u2192 "));
    kg.appendChild(n(doc, "b", "", b));
  } else {
    kg.textContent = "nessuna serie con carico";
  }
  r.appendChild(kg);

  const gettoni = n(doc, "div", "cf-prog-tok");
  [["e1rm", "1RM"], ["volume", "Vol"], ["reps", "Reps"], ["serie", "Set"]].forEach(([chiave, testo]) => {
    const tono = (e.tokens && e.tokens[chiave]) || "fermo";
    const t = n(doc, "span", "cf-tok " + tono, "+" + testo);
    t.setAttribute("data-gettone", testo);
    t.setAttribute("title", tono === "fermo"
      ? testo + ": non cambia fra la prima e l'ultima seduta"
      : testo + ": " + (tono === "su" ? "cresce" : "cala") + " fra la prima e l'ultima seduta");
    gettoni.appendChild(t);
  });
  r.appendChild(gettoni);
  return r;
}

/* La regola della prossima progressione, in chiaro. Tre casi soli, sui dati
 * che ci sono: e1RM che sale e ripetizioni sotto 12, e1RM che sale con
 * ripetizioni al limite, e tutto il resto (fermo o in calo). */
function propostaCarico(e) {
  const ultima = e.ultimaAlMax || e.ultima;
  if (!ultima || ultima.reps == null || ultima.kg == null) return null;
  const pct = e.e1rmDeltaPct;
  if (pct == null) return null;
  if (pct > 1.5 && ultima.reps < 12) {
    return {
      tono: "su", gettone: "+1 rip", regola: "e1RM in salita e meno di 12 ripetizioni",
      da: kgTesto(ultima.kg) + " \u00d7 " + ultima.reps,
      a: kgTesto(ultima.kg) + " \u00d7 " + (ultima.reps + 1)
    };
  }
  if (pct > 1.5 && ultima.reps >= 12) {
    const nuovo = Math.round(ultima.kg * 1.025 * 2) / 2;
    return {
      tono: "su", gettone: "+2,5%", regola: "e1RM in salita e ripetizioni al limite alto",
      da: kgTesto(ultima.kg) + " \u00d7 " + ultima.reps,
      a: kgTesto(nuovo) + " \u00d7 10"
    };
  }
  return {
    tono: "fermo", gettone: "Mantieni", regola: pct < -1.5 ? "e1RM in calo: prima si consolida" : "e1RM fermo",
    da: kgTesto(ultima.kg) + " \u00d7 " + ultima.reps,
    a: kgTesto(ultima.kg) + " \u00d7 " + ultima.reps
  };
}

function linguettaStimoli(doc, dati, stato, ridisegna) {
  const box = n(doc, "div", "cf-wrap");
  const s = dati.stimoli;
  if (!dati.esercizi.length) {
    box.appendChild(vuoto(doc, dati.conteggi.seduteConCarico
      ? "Le sedute del Logbook non portano la settimana del blocco: i conti per settimana non si possono fare. Il grafico per seduta resta in \u00abCurva storica\u00bb."
      : "Nessuna seduta con carico nel Logbook: non c'\u00e8 n\u00e9 stimolo n\u00e9 risposta da confrontare."));
    return box;
  }

  /* La frase che risponde, con il PERCH\u00c9 del verdetto: la regola \u00e8
   * scritta, non \u00e8 un giudizio nascosto. */
  box.appendChild(risposta(doc, fraseStimoli(dati, s)));

  const kpiBox = n(doc, "div", "cf-kpis cf-k6");
  kpiBox.appendChild(kpi(doc, "Verdetto",
    "<span class=\"cf-verd " + s.verdetto.chiave + "\">" + s.verdetto.testo + "</span>",
    "soglia \u00b12% \u00b7 accordo " + s.accordo + " su " + s.eserciziConDelta, s.verdetto.chiave === "su" ? "su" : s.verdetto.chiave === "giu" ? "giu" : ""));
  kpiBox.appendChild(kpi(doc, "Totale", s.totale == null ? "\u2014" : percentoTesto(s.totale),
    "media su " + s.eserciziConDelta + (s.eserciziConDelta === 1 ? " esercizio" : " esercizi"), s.totale > 0 ? "su" : s.totale < 0 ? "giu" : ""));
  const schedeDi = (classe) => {
    const viste = [];
    dati.esercizi.forEach((e) => { if (e.classe === classe && e.scheda && viste.indexOf(e.scheda) === -1) viste.push(e.scheda); });
    return viste.length ? "schede " + viste.join(", ") : "senza scheda";
  };
  kpiBox.appendChild(kpi(doc, "Upper body", s.alto == null ? "\u2014" : percentoTesto(s.alto),
    s.alto == null ? "nessun esercizio" : schedeDi("alto"), s.alto != null && s.alto > 0 ? "su" : s.alto != null && s.alto < 0 ? "giu" : ""));
  kpiBox.appendChild(kpi(doc, "Lower body", s.basso == null ? "\u2014" : percentoTesto(s.basso),
    s.basso == null ? "nessun esercizio" : schedeDi("basso"), s.basso != null && s.basso > 0 ? "su" : s.basso != null && s.basso < 0 ? "giu" : ""));
  kpiBox.appendChild(kpi(doc, "In crescita",
    String(s.eserciziInCrescita) + " <small>su " + s.eserciziConDelta + "</small>",
    "rispetto alla prima seduta"));
  kpiBox.appendChild(kpi(doc, "Settimane coperte",
    s.settimaneCoperte ? String(s.settimaneCoperte) : "\u2014",
    s.settimaneCoperte
      ? (s.settimaneCoperte === 1 ? "settimana con sedute" : "settimane con sedute")
      : "le sedute non portano la settimana"));
  box.appendChild(kpiBox);

  /* Le due file di tasti: per met\u00e0 del corpo e per ordine, come nel video. */
  const filtri = n(doc, "div", "cf-filtri");
  const gruppoM = n(doc, "div", "cf-chips");
  gruppoM.appendChild(n(doc, "span", "cf-lb", "Esercizi"));
  const conta = { tutti: s.eserciziConDelta, alto: dati.esercizi.filter((e) => e.classe === "alto" && e.e1rmDeltaPct != null).length,
    basso: dati.esercizi.filter((e) => e.classe === "basso" && e.e1rmDeltaPct != null).length,
    altro: dati.esercizi.filter((e) => e.classe === "altro" && e.e1rmDeltaPct != null).length };
  [["tutti", "Tutti"], ["alto", "Upper"], ["basso", "Lower"], ["altro", "Other"]].forEach(([val, testo]) => {
    const b = n(doc, "button", "cf-chip" + ((stato.meta || "tutti") === val ? " on" : ""), testo + " " + conta[val]);
    b.type = "button";
    b.setAttribute("data-meta", val);
    b.onclick = () => { stato.meta = val; ridisegna(); };
    gruppoM.appendChild(b);
  });
  filtri.appendChild(gruppoM);
  const gruppoO = n(doc, "div", "cf-chips");
  gruppoO.appendChild(n(doc, "span", "cf-lb", "Ordine"));
  [["migliori", "Migliori"], ["peggiori", "Peggiori"], ["volume", "Volume"]].forEach(([val, testo]) => {
    const b = n(doc, "button", "cf-chip" + ((stato.ordine || "migliori") === val ? " on" : ""), testo);
    b.type = "button";
    b.setAttribute("data-ordine", val);
    b.onclick = () => { stato.ordine = val; ridisegna(); };
    gruppoO.appendChild(b);
  });
  filtri.appendChild(gruppoO);
  box.appendChild(filtri);

  const due = n(doc, "div", "cf-due");
  const principale = n(doc, "div");
  const elenco = n(doc, "div");
  const esibiti = dati.esercizi
    .filter((e) => e.e1rmDeltaPct != null)
    .filter((e) => (stato.meta || "tutti") === "tutti" || e.classe === stato.meta)
    .slice()
    .sort((a, b) => {
      if ((stato.ordine || "migliori") === "peggiori") return a.e1rmDeltaPct - b.e1rmDeltaPct;
      if (stato.ordine === "volume") return (b.ultima.volume || 0) - (a.ultima.volume || 0);
      return b.e1rmDeltaPct - a.e1rmDeltaPct;
    });

  const lista = carta(doc, "Progressione per esercizio",
    esibiti.length + (esibiti.length === 1 ? " esercizio" : " esercizi") + " \u00b7 kg\u00d7rip \u2192 kg\u00d7rip");
  const corpoLista = n(doc, "div", "cf-prog-lista");
  if (!esibiti.length) {
    corpoLista.appendChild(n(doc, "p", "cf-nota", "Nessun esercizio in questa met\u00e0 del corpo: cambia il tasto \u00abTutti\u00bb."));
  }
  esibiti.forEach((e) => corpoLista.appendChild(rigaProgressione(doc, e)));
  lista.appendChild(corpoLista);
  lista.appendChild(n(doc, "p", "cf-nota",
    "La percentuale \u00e8 il \u0394 dell'1RM stimato (Epley, 1\u201312 ripetizioni). I gettoni dicono cosa \u00e8 cambiato fra la prima e l'ultima seduta: verde cresce, rosa cala, grigio non cambia."));
  elenco.appendChild(lista);
  principale.appendChild(elenco);
  due.appendChild(principale);

  /* La colonna di destra: la Lettura, la proposta di carico, e i segnali che
   * B non ha — dichiarati, non finti. */
  const stretta = n(doc, "div");
  const fatti = letturaStimoli(dati, s);
  stretta.appendChild(lettura(doc, fatti, null));

  const props = dati.esercizi
    .filter((e) => e.e1rmDeltaPct != null)
    .slice()
    .sort((a, b) => b.e1rmDeltaPct - a.e1rmDeltaPct)
    .map((e) => ({ e: e, p: propostaCarico(e) }))
    .filter((x) => x.p);
  const prox = carta(doc, "Prossima progressione di carico", "proposta, non piano deciso");
  const listaProx = n(doc, "div", "cf-prox-lista");
  props.slice(0, 5).forEach((x) => {
    const r = n(doc, "div", "cf-prox-r");
    const h = n(doc, "div", "cf-prox-h");
    h.appendChild(n(doc, "b", "", x.e.nome));
    h.appendChild(n(doc, "span", "cf-tok " + x.p.tono, x.p.gettone));
    r.appendChild(h);
    r.appendChild(n(doc, "p", "", x.p.da + " \u2192 " + x.p.a));
    r.appendChild(n(doc, "em", "", "regola: " + x.p.regola));
    listaProx.appendChild(r);
  });
  if (!props.length) listaProx.appendChild(n(doc, "p", "cf-nota", "Nessun esercizio con confronto valido: non c'\u00e8 una proposta da fare."));
  prox.appendChild(listaProx);
  prox.appendChild(n(doc, "p", "cf-nota",
    "Regola scritta: e1RM in salita e sotto 12 ripetizioni \u2192 +1 ripetizione nella prima serie del carico; a 12 ripetizioni \u2192 +2,5% e riparti da 10; e1RM fermo o in calo \u2192 mantieni. \u00c8 una proposta sui dati, non un piano deciso."));
  stretta.appendChild(prox);

  const nonRispondo = n(doc, "p", "cf-nota cf-nonrispondo");
  nonRispondo.appendChild(n(doc, "b", "", "Dove non posso rispondere: "));
  nonRispondo.appendChild(doc.createTextNode(
    "stress percepito e sostenibilit\u00e0 non sono nel Logbook: non misurabili qui. Anche readiness, sonno, HRV, ciclo, latenza e sensibilit\u00e0 mancano: la lettura resta sui carichi, senza inventare."));
  stretta.appendChild(nonRispondo);
  due.appendChild(stretta);

  box.appendChild(due);
  return box;
}

/* La frase-risposta della seconda linguetta: che cosa \u00e8 cambiato e perch\u00e9
 * il verdetto \u00e8 quello che \u00e8. */
function fraseStimoli(dati, s) {
  if (s.eserciziConDelta < 1) {
    return "Nel Logbook non c'\u00e8 ancora un esercizio con due sedute confrontabili: senza un prima e un dopo la risposta non si calcola.";
  }
  const sett = s.settimaneCoperte;
  const varTesto = s.totale == null ? "nessuna variazione calcolabile"
    : "l'1RM stimato \u00e8 " + (s.totale > 0 ? "salito" : s.totale < 0 ? "sceso" : "rimasto") + " del <b>"
      + percentoTesto(s.totale).replace("+", "").replace("\u2212", "") + "</b>";
  const teste = "Su <b>" + s.eserciziConDelta + "</b> esercizi con un prima e un dopo, in "
    + sett + (sett === 1 ? " settimana" : " settimane") + ", " + varTesto + ".";
  const perche = s.verdetto.chiave === "su"
    ? " Sopra la soglia del <b>+2%</b>: la regola dice \u00abcontinua semplice\u00bb."
    : s.verdetto.chiave === "giu"
      ? " Sotto la soglia del <b>\u22122%</b>: la regola dice \u00abscarica o cambia stimolo\u00bb."
      : " Fra <b>\u22122% e +2%</b>: la regola dice \u00abmantieni\u00bb.";
  return teste + perche;
}

/* Tre punti che dicono tre cose diverse: il passo migliore, quello pi\u00f9
 * indietro (mai lo stesso esercizio) e il distretto che risponde meglio. */
function letturaStimoli(dati, s) {
  const conDelta = dati.esercizi.filter((e) => e.e1rmDeltaPct != null);
  const perDelta = conDelta.slice().sort((a, b) => b.e1rmDeltaPct - a.e1rmDeltaPct);
  const migliore = perDelta[0] || null;
  const peggiore = perDelta.length > 1 ? perDelta[perDelta.length - 1] : null;
  const distretti = (dati.distretti || []).filter((d) => d.noto && d.risposta != null);
  const distretto = distretti.slice().sort((a, b) => b.risposta - a.risposta)[0] || null;
  const fatti = [];
  fatti.push(migliore
    ? "Il passo pi\u00f9 lungo \u00e8 <b>" + migliore.nome + "</b>: " + kgTesto(migliore.e1rmPrima) + " \u2192 " + kgTesto(migliore.e1rmUltima) + " di e1RM stimato."
    : "Nessun esercizio ha due sedute confrontabili.");
  fatti.push(peggiore && peggiore.e1rmDeltaPct < 0
    ? "Quello pi\u00f9 indietro \u00e8 <b>" + peggiore.nome + "</b>: " + kgTesto(peggiore.e1rmPrima) + " \u2192 " + kgTesto(peggiore.e1rmUltima) + "."
    : (peggiore ? "Nessun esercizio chiude sotto il punto di partenza." : "Un esercizio solo: non c'\u00e8 un confronto."));
  fatti.push(distretto
    ? "Il distretto che risponde meglio \u00e8 <b>" + distretto.nome + "</b> (" + percentoTesto(distretto.risposta)
      + " di media su " + distretto.conRisposta + (distretto.conRisposta === 1 ? " esercizio)." : " esercizi).")
    : "Nessun distretto con una risposta calcolabile: i nomi degli esercizi non sono nel catalogo.");
  return fatti;
}

/* ---------------- linguetta 3: mappa volume ---------------- */

/* La scala dell'intensit\u00e0: dal freddo (poco carico) al caldo (molto), nei
 * colori di B. Un distretto senza serie resta spento, non colorato a zero. */
const SCALA_CALDO = ["#5B8DEF", "#A855F7", "#FF4FA3", "#FF8A3D", "#FFD166"];

function mescolaColore(a, b, f) {
  const da = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const a2 = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const c = da.map((v, i) => Math.round(v + (a2[i] - v) * f));
  return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
}

export function coloreIntensita(t) {
  /* La scala non è lineare: con i distretti tutti fra metà e fondo scala, il
   * lineare lasciava tutto giallo e il freddo non si vedeva mai. L'esponente
   * stende i valori bassi verso il blu e tiene il giallo per chi è davvero in
   * cima. */
  const grezzo = Math.max(0, Math.min(1, Number(t) || 0));
  const x = Math.pow(grezzo, 1.6) * (SCALA_CALDO.length - 1);
  const i = Math.min(SCALA_CALDO.length - 2, Math.floor(x));
  return mescolaColore(SCALA_CALDO[i], SCALA_CALDO[i + 1], x - i);
}

/* Le regioni dei due omini. `x` \u00e8 lo scostamento della figura (frontale a
 * sinistra, posteriore a destra): le forme sono le stesse, cambia dove stanno. */
function regioniCorpo(doc, dx, dietro, onHover) {
  const g = svg(doc, "g", { transform: "translate(" + dx + ",0)" });
  const R = (tag, attr, muscolo) => {
    const e = svg(doc, tag, attr);
    e.setAttribute("class", "cf-musc spento");
    e.setAttribute("data-muscolo", muscolo);
    e.addEventListener("mouseenter", () => onHover(muscolo, e));
    e.addEventListener("mouseleave", () => onHover("", e));
    g.appendChild(e);
    return e;
  };
  const el = (cx, cy, rx, ry, muscolo, rot) => {
    const a = { cx: cx, cy: cy, rx: rx, ry: ry };
    if (rot) a.transform = "rotate(" + rot + " " + cx + " " + cy + ")";
    return R("ellipse", a, muscolo);
  };
  /* spalle: davanti e dietro sono lo stesso distretto */
  el(31, 52, 7, 7.5, "Spalle");
  el(89, 52, 7, 7.5, "Spalle");
  if (dietro) {
    el(29, 78, 6, 11, "Tricipiti", -6);
    el(91, 78, 6, 11, "Tricipiti", 6);
    /* dorsali: due ali */
    R("path", { d: "M46,56 Q33,72 42,96 Q56,92 54,62 Z" }, "Dorsali");
    R("path", { d: "M74,56 Q87,72 78,96 Q64,92 66,62 Z" }, "Dorsali");
    R("rect", { x: 55, y: 48, width: 10, height: 46, rx: 4 }, "Centro schiena");
    el(50, 122, 10, 9.5, "Glutei");
    el(70, 122, 10, 9.5, "Glutei");
    el(51, 154, 8.5, 21, "Femorali", 3);
    el(69, 154, 8.5, 21, "Femorali", -3);
  } else {
    el(29, 78, 6, 11, "Bicipiti", -6);
    el(91, 78, 6, 11, "Bicipiti", 6);
    el(49, 59, 10, 8, "Pettorali", -6);
    el(71, 59, 10, 8, "Pettorali", 6);
    R("rect", { x: 52, y: 72, width: 16, height: 26, rx: 5 }, "Addominali");
    el(51, 142, 9, 24, "Quadricipiti", 2);
    el(69, 142, 9, 24, "Quadricipiti", -2);
  }
  el(27, 104, 5.5, 12, "Avambracci", -4);
  el(93, 104, 5.5, 12, "Avambracci", 4);
  el(52, 196, 7, 16, "Polpacci", 2);
  el(68, 196, 7, 16, "Polpacci", -2);
  return g;
}

/* La sagoma, disegnata una volta: testa, collo, busto, braccia, gambe. Non \u00e8
 * un disegno anatomico, \u00e8 una figura che si legge: le zone colorate sono
 * quello che conta. */
function sagoma(doc, dx) {
  const g = svg(doc, "g", { transform: "translate(" + dx + ",0)", class: "cf-sagoma" });
  const forma = (tag, attr) => { g.appendChild(svg(doc, tag, attr)); };
  forma("circle", { cx: 60, cy: 20, r: 12 });
  forma("rect", { x: 55, y: 31, width: 10, height: 8, rx: 3 });
  forma("path", { d: "M44,40 Q60,34 76,40 L80,56 Q82,72 78,88 L76,102 Q79,114 74,120 L46,120 Q41,114 44,102 L42,88 Q38,72 40,56 Z" });
  forma("rect", { x: 23, y: 48, width: 13, height: 44, rx: 6.5, transform: "rotate(6 30 48)" });
  forma("rect", { x: 84, y: 48, width: 13, height: 44, rx: 6.5, transform: "rotate(-6 90 48)" });
  forma("rect", { x: 20, y: 88, width: 12, height: 42, rx: 6, transform: "rotate(4 26 88)" });
  forma("rect", { x: 88, y: 88, width: 12, height: 42, rx: 6, transform: "rotate(-4 94 88)" });
  forma("rect", { x: 44, y: 116, width: 14, height: 62, rx: 7 });
  forma("rect", { x: 62, y: 116, width: 14, height: 62, rx: 7 });
  forma("rect", { x: 45, y: 176, width: 12, height: 52, rx: 6 });
  forma("rect", { x: 63, y: 176, width: 12, height: 52, rx: 6 });
  forma("rect", { x: 45, y: 226, width: 14, height: 8, rx: 3 });
  forma("rect", { x: 61, y: 226, width: 14, height: 8, rx: 3 });
  return g;
}

/* La mappa anatomica: due omini, la scala e la riga dei dettagli. Il fumetto
 * non si muove col mouse: sta in fondo alla carta, cos\u00ec non copre niente. */
function mappaAnatomica(doc, distretti, modalita, grande) {
  const tela = svg(doc, "svg", {
    viewBox: "0 0 260 250", preserveAspectRatio: "xMidYMid meet",
    class: "cf-corpo" + (grande ? " cf-corpo-grande" : ""), role: "img"
  });
  const indice = Object.create(null);
  distretti.forEach((d) => { indice[d.nome] = d; });
  const massimo = distretti.reduce((a, d) => Math.max(a, modalita === "diretto" ? d.dirette : d.totale), 0) || 1;

  const tip = n(doc, "p", "cf-anat-tip", "Passa il mouse su un muscolo per dettagli");
  const accendi = (muscolo, regione) => {
    /* Spegnere tutte e riaccendere solo quelle del muscolo: due figure hanno
     * lo stesso distretto (spalle, polpacci, avambracci) e si accendono insieme. */
    tela.querySelectorAll(".cf-musc").forEach((x) => x.classList.remove("on"));
    if (muscolo) tela.querySelectorAll('.cf-musc[data-muscolo="' + muscolo + '"]').forEach((x) => x.classList.add("on"));
    if (!muscolo) {
      tip.textContent = "Passa il mouse su un muscolo per dettagli";
      tip.className = "cf-anat-tip";
      return;
    }
    const d = indice[muscolo];
    const serie = d ? (modalita === "diretto" ? d.dirette : d.totale) : 0;
    tip.className = "cf-anat-tip on";
    tip.textContent = !d || serie === 0
      ? muscolo + " \u00b7 nessuna serie nel Logbook"
      : muscolo + " \u00b7 " + serie + " serie \u00b7 "
        + d.esercizi + (d.esercizi === 1 ? " esercizio" : " esercizi");
    if (regione) tip.setAttribute("data-muscolo", muscolo);
  };

  tela.appendChild(sagoma(doc, 6));
  tela.appendChild(sagoma(doc, 134));
  tela.appendChild(regioniCorpo(doc, 6, false, accendi));
  tela.appendChild(regioniCorpo(doc, 134, true, accendi));

  const lf = svg(doc, "text", { x: 66, y: 246, class: "cf-anat-lab", "text-anchor": "middle" });
  lf.textContent = "\u25c0 FRONTALE";
  tela.appendChild(lf);
  const lp = svg(doc, "text", { x: 194, y: 246, class: "cf-anat-lab", "text-anchor": "middle" });
  lp.textContent = "POSTERIORE \u25b6";
  tela.appendChild(lp);
  tela.setAttribute("aria-label", "mappa anatomica: due omini, intensit\u00e0 per distretto");

  /* I colori: quelli caldi per chi ha serie, spento per chi non ne ha. */
  tela.querySelectorAll("[data-muscolo]").forEach((r) => {
    const d = indice[r.getAttribute("data-muscolo")];
    const serie = d ? (modalita === "diretto" ? d.dirette : d.totale) : 0;
    if (!serie) {
      r.classList.add("spento");
      r.classList.remove("acceso");
      r.removeAttribute("fill");
      return;
    }
    r.classList.remove("spento");
    r.classList.add("acceso");
    r.setAttribute("fill", coloreIntensita(serie / massimo));
  });

  const scala = n(doc, "div", "cf-anat-scala");
  scala.appendChild(n(doc, "span", "", "Basso"));
  const barra = n(doc, "i");
  barra.style.background = "linear-gradient(90deg," + SCALA_CALDO.join(",") + ")";
  scala.appendChild(barra);
  scala.appendChild(n(doc, "span", "", "Alto"));
  return { tela: tela, scala: scala, tip: tip };
}

/* La riga della lista per distretto: pallino, nome, barra piena (dirette) e
 * tratteggiata (indirette), il totale e la freccia del dettaglio. */
function rigaDistretto(doc, d, massimo, modalita, aperto, onApri) {
  const riga2 = n(doc, "div", "cf-dist" + (aperto ? " aperto" : ""));
  riga2.setAttribute("data-distretto", d.nome);
  const serie = modalita === "diretto" ? d.dirette : d.totale;
  const colore = serie ? coloreIntensita(serie / (massimo || 1)) : "var(--linea)";

  const testa = n(doc, "div", "cf-dist-testa");
  testa.setAttribute("role", "button");
  testa.setAttribute("tabindex", "0");
  const punto = n(doc, "i", "cf-dist-punto");
  punto.style.background = colore;
  testa.appendChild(punto);
  const nome = n(doc, "div", "cf-dist-nome");
  nome.appendChild(n(doc, "b", "", d.nome));
  nome.appendChild(n(doc, "span", "", (d.esercizi || 0) + (d.esercizi === 1 ? " esercizio" : " esercizi")));
  testa.appendChild(nome);

  const barra = n(doc, "div", "cf-dist-barra");
  const tot = massimo || 1;
  const piena = n(doc, "u");
  piena.style.width = Math.max(d.dirette ? 2 : 0, Math.round((d.dirette / tot) * 100)) + "%";
  piena.style.backgroundColor = colore;
  barra.appendChild(piena);
  if (modalita !== "diretto" && d.indirette) {
    const tratteggio = n(doc, "s");
    tratteggio.style.width = Math.max(2, Math.round((d.indirette / tot) * 100)) + "%";
    tratteggio.style.backgroundColor = colore;
    barra.appendChild(tratteggio);
  }
  testa.appendChild(barra);
  testa.appendChild(n(doc, "em", "cf-dist-tot", String(serie)));
  testa.appendChild(n(doc, "span", "cf-freccia", "\u25be"));
  riga2.appendChild(testa);

  const cifre = n(doc, "div", "cf-dist-cifre");
  cifre.appendChild(n(doc, "span", "", d.dirette + (d.dirette === 1 ? " diretta" : " dirette")));
  if (modalita !== "diretto" && d.indirette) cifre.appendChild(n(doc, "span", "", "+" + d.indirette + (d.indirette === 1 ? " indiretta" : " indirette")));
  riga2.appendChild(cifre);

  if (aperto) {
    const det = n(doc, "div", "cf-det");
    const griglia = n(doc, "div", "cf-det-g");
    const gruppo = (titolo, elenco, tono) => {
      const c = n(doc, "div", "cf-det-ruolo");
      const h = n(doc, "h5", tono, titolo + " ");
      h.appendChild(n(doc, "s", "", String(elenco.length)));
      c.appendChild(h);
      if (!elenco.length) {
        c.appendChild(n(doc, "p", "cf-nota", "Nessuno in questo ruolo."));
      } else {
        const ul = n(doc, "ul");
        elenco.forEach((x) => {
          const li = n(doc, "li");
          li.appendChild(n(doc, "b", "", x.nome));
          li.appendChild(n(doc, "s", "", x.serie + " serie" + (x.scheda ? " \u00b7 " + x.scheda : "")));
          ul.appendChild(li);
        });
        c.appendChild(ul);
      }
      return c;
    };
    griglia.appendChild(gruppo("Primario", d.primario, "primario"));
    griglia.appendChild(gruppo("Sinergico", d.sinergico, "sinergico"));
    det.appendChild(griglia);
    riga2.appendChild(det);
  }

  testa.onclick = onApri;
  return riga2;
}

/* Le schede dei ruoli (vista «Ruoli»): un riquadro per distretto, con le
 * pillole dei ruoli che la mappa dei muscoli ha davvero. */
function schedeRuoli(doc, distretti, massimo) {
  const griglia = n(doc, "div", "cf-ruoli");
  distretti.filter((d) => d.noto).forEach((d) => {
    const c = n(doc, "div", "cf-ruolo");
    c.setAttribute("data-distretto", d.nome);
    const h = n(doc, "div", "cf-ruolo-h");
    h.appendChild(n(doc, "b", "", d.nome.toLowerCase()));
    h.appendChild(n(doc, "span", "", "carico totale " + d.totale));
    c.appendChild(h);
    const p = n(doc, "div", "cf-ruolo-p");
    p.appendChild(pillola(doc, "Primario " + d.primario.length, d.primario.length ? "ok" : "lv"));
    p.appendChild(pillola(doc, "Sinergico " + d.sinergico.length, d.sinergico.length ? "lv" : "no"));
    c.appendChild(p);
    const barra = n(doc, "div", "cf-gauge");
    const pieno = n(doc, "i");
    pieno.style.width = Math.max(4, Math.round((d.totale / (massimo || 1)) * 100)) + "%";
    barra.appendChild(pieno);
    c.appendChild(barra);
    griglia.appendChild(c);
  });
  return griglia;
}

function linguettaVolume(doc, dati, stato, ridisegna) {
  const box = n(doc, "div", "cf-wrap");
  const m = dati.mappa;
  const noti = m.distretti.filter((d) => d.noto);
  if (!noti.length) {
    box.appendChild(vuoto(doc, "Nessun esercizio con serie e un distretto riconosciuto: la mappa non si disegna. Appena il Logbook porta serie di esercizi del catalogo, compare qui."));
    return box;
  }
  const modalita = stato.modalita || "tutto";
  const vista = stato.vista || "tutto";

  /* I sei numeri, tutti somme di serie intere. */
  const kpiBox = n(doc, "div", "cf-kpis cf-k6");
  kpiBox.appendChild(kpi(doc, "Set diretti", String(m.setDiretti), "sul distretto principale"));
  kpiBox.appendChild(kpi(doc, "Set effettivi", String(m.setEffettivi), "con i secondari dentro"));
  kpiBox.appendChild(kpi(doc, "% indiretto", m.percIndiretto + "%", "quanto pesano le sinergie"));
  kpiBox.appendChild(kpi(doc, "Distretti", String(m.distrettiConSerie), "con almeno una serie"));
  kpiBox.appendChild(kpi(doc, "Top distretto",
    m.top ? "<span class=\"cf-verd cf-verd-nome\">" + m.top.nome + "</span>" : "\u2014",
    m.top ? m.top.totale + " serie" : "nessun dato"));
  kpiBox.appendChild(kpi(doc, "Esercizi", String(m.esercizi), "con serie nel Logbook"));
  box.appendChild(kpiBox);

  /* Le due file di tasti: modalit\u00e0 e vista. */
  const filtri = n(doc, "div", "cf-filtri");
  const gruppoM = n(doc, "div", "cf-chips");
  gruppoM.appendChild(n(doc, "span", "cf-lb", "Modalit\u00e0"));
  [["diretto", "Solo diretto"], ["tutto", "Diretto + indiretti"]].forEach(([val, testo]) => {
    const b = n(doc, "button", "cf-chip" + (modalita === val ? " on" : ""), testo);
    b.type = "button";
    b.setAttribute("data-modalita", val);
    b.onclick = () => { stato.modalita = val; ridisegna(); };
    gruppoM.appendChild(b);
  });
  filtri.appendChild(gruppoM);
  const gruppoV = n(doc, "div", "cf-chips");
  gruppoV.appendChild(n(doc, "span", "cf-lb", "Vista"));
  [["tutto", "Tutto"], ["barre", "Barre"], ["corpo", "Mappa corpo"], ["ruoli", "Ruoli"]].forEach(([val, testo]) => {
    const b = n(doc, "button", "cf-chip" + (vista === val ? " on" : ""), testo);
    b.type = "button";
    b.setAttribute("data-vista", val);
    b.onclick = () => { stato.vista = val; ridisegna(); };
    gruppoV.appendChild(b);
  });
  filtri.appendChild(gruppoV);
  box.appendChild(filtri);

  const massimo = noti.reduce((a, d) => Math.max(a, modalita === "diretto" ? d.dirette : d.totale), 0) || 1;

  if (vista === "ruoli") {
    const carta2 = carta(doc, "Ruoli muscolari", noti.length + " distretti \u00b7 carico totale");
    carta2.appendChild(schedeRuoli(doc, noti, massimo));
    carta2.appendChild(n(doc, "p", "cf-nota",
      "I ruoli sono quelli della mappa dei muscoli di B: primario e sinergico, con le serie intere. \u00abIndiretto\u00bb e \u00abstabilizzatore\u00bb non ci sono in quella mappa, quindi qui non si mostrano."));
    box.appendChild(carta2);
    return box;
  }

  const due = n(doc, "div", "cf-vol-due" + (vista === "barre" ? " solo-barra" : vista === "corpo" ? " solo-corpo" : ""));

  if (vista !== "corpo") {
    const lista = carta(doc, "Volume per distretto", noti.length + " distretti \u00b7 clicca per il dettaglio");
    const elenco = n(doc, "div", "cf-dist-lista");
    const aperto = stato.aperto || "";
    noti.forEach((d) => {
      elenco.appendChild(rigaDistretto(doc, d, massimo, modalita, aperto === d.nome, () => {
        stato.aperto = aperto === d.nome ? "" : d.nome;
        ridisegna();
      }));
    });
    lista.appendChild(elenco);
    if (m.distretti.some((d) => !d.noto)) {
      const ignoti = m.distretti.filter((d) => !d.noto);
      const nota = n(doc, "p", "cf-nota");
      nota.appendChild(n(doc, "b", "", (dati.nonRiconosciuti || []).length + " esercizi senza distretto: "));
      nota.appendChild(doc.createTextNode("restano fuori dai distretti e dalla mappa \u2014 "
        + (dati.nonRiconosciuti || []).slice(0, 6).join(", ")
        + ((dati.nonRiconosciuti || []).length > 6 ? " e altri" : "") + ". Correggine il nome nel Database e rientrano qui."
        + " (" + ignoti[0].dirette + " serie in tutto: quelle s\u00ec, contate a parte.)"));
      lista.appendChild(nota);
    }
    lista.appendChild(n(doc, "p", "cf-nota",
      "Una serie conta intera sul distretto principale e i secondari si contano a parte, interi: sono le barre tratteggiate. Nessun mezzo punto."));
    lista.appendChild(n(doc, "p", "cf-nota",
      "I ruoli sono quelli della mappa dei muscoli di B: primario e sinergico. \u00abIndiretto\u00bb e \u00abstabilizzatore\u00bb non ci sono in quella mappa, quindi non si mostrano."));
    due.appendChild(lista);
  }

  if (vista !== "barre") {
    const anat = carta(doc, "Mappa anatomica", "intensit\u00e0 = serie del distretto");
    const pezzi = mappaAnatomica(doc, noti, modalita, vista === "corpo");
    const cornice = n(doc, "div", "cf-anat-box");
    cornice.appendChild(pezzi.tela);
    anat.appendChild(cornice);
    anat.appendChild(pezzi.scala);
    anat.appendChild(pezzi.tip);
    due.appendChild(anat);
  }

  box.appendChild(due);
  box.appendChild(n(doc, "p", "cf-nota",
    "Il colore va dal freddo (poco carico) al caldo (molto): un muscolo senza serie resta spento, non \u00e8 zero lavoro. Le schede con i ruoli sono nella vista \u00abRuoli\u00bb."));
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
    settimana: 0,
    /* Passo 51 — le due linguette rifatte hanno i loro tasti: modalità e vista
     * della mappa, metà del corpo e ordine della progressione. */
    modalita: "tutto",
    vista: "tutto",
    aperto: "",
    meta: "tutti",
    ordine: "migliori"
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

    if (stato.tab === "stimoli") contenitore.appendChild(linguettaStimoli(doc, dati, stato, disegna));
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

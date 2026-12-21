/* Barbell Diva B — la pagina «Curve di forza» (passo 45; rifatta ai passi 48,
 * 51 e 52; passo 53, 1/12/2026 — da cruscotto a tre domande).
 *
 * Alice: «Sostituisci le quattro linguette con TRE, ognuna con una domanda come
 * titolo e una frase-risposta in chiaro come primo elemento». Le tre domande
 * sono quelle che una persona si fa davanti ai suoi carichi: sto migliorando,
 * dove, e cosa faccio adesso. Il resto — indirette, percentuali, ruoli — sta
 * dietro il tasto «Dettagli»: in prima fila resta una cosa sola, la risposta.
 *
 * Questo file disegna, i conti stanno in comune/curve-forza-dati.js. La mappa
 * volume e gli omini del passo 51-52 non sono stati ridisegnati: sono stati
 * spostati dentro la seconda scheda, come chiesto.
 */

import { nomePulito } from "./nome-pulito.js";
import { datiCurve, kgTesto, percentoTesto, dataCorta, dataChiave } from "./curve-forza-dati.js";
import { formattaNumero } from "./volume-b.js";
import { normalizzaNome } from "./riconoscimento-esercizio.js";

const NS = "http://www.w3.org/2000/svg";

/* I dodici distretti di casa, quelli della scheda e del Database: nel menù
 * dei nomi da sistemare non si inventano voci nuove. */
const DISTRETTI_CASA = [
  "Pettorali", "Dorsali", "Centro schiena", "Spalle", "Bicipiti", "Tricipiti",
  "Quadricipiti", "Femorali", "Glutei", "Polpacci", "Adduttori", "Addominali"
];

const LINGUETTE = [
  { chiave: "miglioro", testo: "Sto migliorando?" },
  { chiave: "dove", testo: "Dove?" },
  { chiave: "faccio", testo: "Cosa faccio?" }
];

/* Passo 53 — una riga sotto le linguette dice cosa risponde quella scheda. */
const RIGA_TAB = {
  miglioro: "La risposta sui chili: se il carico sale, su quanti esercizi e di quanto. Il volume \u00e8 un numero in pi\u00f9, non il metro.",
  dove: "Esercizio per esercizio \u2014 o distretto per distretto \u2014 dove il lavoro \u00e8 cambiato davvero.",
  faccio: "La scheda di questa settimana accanto al Logbook, e in fondo una sola proposta."
};

/* La guida riscritta per le tre schede: tre punti (uno per scheda) e cosa la
 * pagina non pu\u00f2 dire. Niente gergo: la guida pu\u00f2 nominarlo, la pagina no. */
const PANNELLO = [
  ["Sto migliorando?",
    "La risposta si basa sui CARICHI: il massimo della prima e dell'ultima seduta di ogni esercizio, pi\u00f9 la stima 1RM. Non si basa sul volume: in una fase di intensit\u00e0 le serie calano mentre i chili salgono, e non \u00e8 un peggioramento. La curva qui sotto \u00e8 il lavoro (kg \u00d7 ripetizioni) e resta come numero in pi\u00f9, dichiarato."],
  ["Dove?",
    "Per esercizio confronta il carico nella fascia di ripetizioni che usi di pi\u00f9 e dice cosa \u00e8 cambiato: chili, ripetizioni, serie, lavoro. Per distretto conta quante serie arrivano al muscolo in una settimana, dirette e con gli aiuti, e le disegna sulla mappa del corpo."],
  ["Cosa faccio?",
    "La scheda di questa settimana accanto a quello che il Logbook ha registrato. In fondo c'\u00e8 una proposta sola, scelta con una regola scritta in pagina: \u00e8 una proposta, non un piano deciso."],
  ["Cosa la pagina non pu\u00f2 dire",
    "Readiness, sonno, HRV, ciclo, stress percepito e sostenibilit\u00e0 non stanno nel Logbook: qui non ci sono e non si inventano. La pagina legge i carichi, non come ti senti."]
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

/* Le etichette dell'asse del lavoro: 43.800 kg\u00b7rip non ci sta in 60 px, e
 * \u00ab43,8k\u00bb s\u00ec. Il valore intero resta nel tooltip del punto. */
function lavoroBreve(v) {
  if (v == null || !Number.isFinite(Number(v))) return "\u2014";
  const x = Number(v);
  if (Math.abs(x) >= 1000) return (Math.round(x / 100) / 10).toString().replace(".", ",") + "k";
  return String(Math.round(x));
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

/* Passo 53 — il numero in prima fila, con la riga in parole SOTTO: un numero
 * che non si spiega non risponde a niente. */
function kpi(doc, etichetta, valoreHtml, nota, tono) {
  const k = n(doc, "div", "cf-k");
  k.appendChild(n(doc, "span", "cf-kl", etichetta));
  const v = n(doc, "b", "cf-kv" + (tono ? " " + tono : ""));
  v.innerHTML = valoreHtml;
  k.appendChild(v);
  if (nota) k.appendChild(n(doc, "em", "cf-kn", nota));
  return k;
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

function nota(doc, testo) {
  return n(doc, "p", "cf-nota", testo);
}

/* La risposta in chiaro: la prima cosa sotto le linguette, e l'unica cosa che
 * deve restare in testa. */
function risposta(doc, html) {
  const p = n(doc, "p", "cf-risposta");
  p.innerHTML = html;
  return p;
}

/* Passo 53 — i numeri secondari stanno dietro un tasto. Chiuso di partenza:
 * in prima fila c'\u00e8 solo ci\u00f2 che risponde alla domanda. */
function dettagli(doc, stato, ridisegna, voci) {
  const box = n(doc, "div", "cf-dettagli-box");
  const b = n(doc, "button", "cf-chip cf-chip-mini", stato.dettagli ? "Dettagli aperti" : "Dettagli");
  b.type = "button";
  b.setAttribute("data-dettagli", stato.dettagli ? "aperti" : "chiusi");
  b.onclick = () => { stato.dettagli = !stato.dettagli; ridisegna(); };
  box.appendChild(b);
  if (stato.dettagli) {
    const c = n(doc, "div", "cf-dettagli");
    voci.forEach((v) => c.appendChild(riga(doc, v[0], v[1])));
    box.appendChild(c);
  }
  return box;
}

/* ---------------- scheda 1: \u00abSto migliorando?\u00bb ---------------- */

/* Una curva sola: il lavoro di ogni settimana (o di ogni seduta). Niente
 * linee multiple, niente legenda: quello che conta \u00e8 la direzione. */
function graficoLavoro(doc, punti, unita) {
  const W = 1000, H = 300, L = 64, R = 16, T = 18, B = 36;
  const tela = svg(doc, "svg", {
    viewBox: "0 0 " + W + " " + H, preserveAspectRatio: "xMidYMid meet",
    class: "cf-grafico", role: "img",
    "aria-label": "lavoro per " + unita + ", " + punti.length + " punti"
  });
  const validi = punti.filter((p) => p.valore != null && p.valore > 0);
  if (!validi.length) return tela;

  const valori = validi.map((p) => p.valore);
  const massimo = Math.max.apply(null, valori);
  const minimo = Math.min.apply(null, valori);
  const campo = Math.max(massimo - minimo, massimo * 0.15, 1);
  const grezzo = campo / 4;
  const potenza = Math.pow(10, Math.floor(Math.log10(grezzo)));
  const scalini = [1, 2, 2.5, 5, 10];
  let passo = scalini[scalini.length - 1] * potenza;
  for (let i = 0; i < scalini.length; i += 1) {
    if (scalini[i] * potenza >= grezzo) { passo = scalini[i] * potenza; break; }
  }
  const da = Math.max(0, Math.floor((minimo - campo * 0.12) / passo) * passo);
  const a = Math.ceil((massimo + campo * 0.12) / passo) * passo;
  const x = (i) => (validi.length === 1 ? L + (W - L - R) / 2 : L + (i * (W - L - R)) / (validi.length - 1));
  const y = (v) => T + (1 - (v - da) / ((a - da) || 1)) * (H - T - B);

  for (let v = da; v <= a + passo / 2; v += passo) {
    tela.appendChild(svg(doc, "line", { x1: L, x2: W - R, y1: y(v).toFixed(1), y2: y(v).toFixed(1), class: "cf-griglia" }));
    const t = svg(doc, "text", { x: L - 10, y: (y(v) + 4).toFixed(1), class: "cf-asse", "text-anchor": "end" });
    t.textContent = lavoroBreve(v);
    tela.appendChild(t);
  }

  let d = "";
  validi.forEach((p, i) => { d += (i === 0 ? "M" : "L") + x(i).toFixed(1) + " " + y(p.valore).toFixed(1) + " "; });
  if (validi.length > 1) {
    tela.appendChild(svg(doc, "path", {
      d: d.trim(), fill: "none", stroke: "#FF4FA3", "stroke-width": "2.6",
      "stroke-linejoin": "round", "stroke-linecap": "round"
    }));
  }
  validi.forEach((p, i) => {
    const c = svg(doc, "circle", {
      cx: x(i).toFixed(1), cy: y(p.valore).toFixed(1), r: "3.8",
      fill: "#FF4FA3", stroke: "#0d0d24", "stroke-width": "1.4"
    });
    const t = svg(doc, "title");
    t.textContent = p.etichetta + " \u00b7 " + volumeTesto(p.valore) + " kg \u00d7 rip";
    c.appendChild(t);
    tela.appendChild(c);
  });

  const indici = validi.length <= 3 ? validi.map((p, i) => i)
    : [0, Math.floor((validi.length - 1) / 3), Math.floor((2 * (validi.length - 1)) / 3), validi.length - 1];
  indici.forEach((i) => {
    const t = svg(doc, "text", {
      x: x(i).toFixed(1), y: H - 10, class: "cf-asse",
      "text-anchor": i === 0 ? "start" : i === validi.length - 1 ? "end" : "middle"
    });
    t.textContent = validi[i].etichetta;
    tela.appendChild(t);
  });
  return tela;
}

/* ---------------- passo 99: il blocco della foto, la stima 1RM ----------------
 *
 * La foto 16 mette in alto un grafico con tre esercizi e in fondo tre card:
 * 1RM stimato adesso, quanto è salito in chili, quanto in percentuale. Il
 * numero c'era già (Epley, 1-12 ripetizioni, `curve-forza-dati.js`): qui si
 * legge nella forma della foto, e il selettore sceglie quante settimane
 * guardare.
 */

const RM_QUANTI = 3;
const RM_INTERVALLI = [
  { chiave: "tutto", testo: "Tutto il Logbook", settimane: 0 },
  { chiave: "8", testo: "Ultime 8 settimane", settimane: 8 },
  { chiave: "4", testo: "Ultime 4 settimane", settimane: 4 }
];
/* I colori delle tre curve: i nostri token, non tre colori nuovi. */
const RM_COLORE = ["var(--pink)", "var(--purple)", "var(--lav)"];

/* Un decimale, all'italiana: la stessa regola dei conti, senza importarla. */
function arrotonda1(v) {
  return Math.round(Number(v) * 10) / 10;
}

/* Le tre curve: gli esercizi con più sedute che portano una stima, il più
 * pesante per primo a parità. Un esercizio con un punto solo non è una curva
 * e resta fuori — e la pagina dice quanti sono rimasti fuori. */
export function curveRm(dati, intervallo) {
  const scelto = String(intervallo || "tutto");
  const voce = RM_INTERVALLI.filter((i) => i.chiave === scelto)[0] || RM_INTERVALLI[0];
  const esercizi = Array.isArray(dati && dati.esercizi) ? dati.esercizi : [];
  const conPunti = esercizi
    .map((e) => {
      const punti = (e.punti || []).filter((p) => p && p.e1rm != null);
      return { nome: e.nome, punti: punti, ultimo: e.e1rmUltima, primo: e.e1rmPrima,
        delta: e.e1rmDelta, pct: e.e1rmDeltaPct };
    })
    .filter((e) => e.punti.length >= 1);
  /* Una curva con un punto solo non è una curva: chi ne ha uno resta fuori e
   * lo si conta a parte, se no la nota direbbe una cosa per due. */
  const conStima = conPunti.filter((e) => e.punti.length >= 2);
  conStima.sort((a, b) => (b.punti.length - a.punti.length) || ((b.ultimo || 0) - (a.ultimo || 0)));

  /* L'intervallo taglia le settimane: se i punti non portano la settimana, non
   * si taglia niente e lo si dice (invece di indovinare un ordine). */
  const conSettimana = conStima.length && conStima.every((e) => e.punti.every((p) => p.settimana != null));
  let serie = conStima.slice(0, RM_QUANTI);
  let tagliato = false;
  if (voce.settimane > 0 && conSettimana) {
    const tutte = conStima.reduce((a, e) => a.concat(e.punti.map((p) => p.settimana)), []);
    const ultima = Math.max.apply(null, tutte);
    const da = ultima - voce.settimane + 1;
    serie = serie.map((e) => {
      const punti = e.punti.filter((p) => p.settimana >= da);
      if (!punti.length) return e;
      tagliato = true;
      return Object.assign({}, e, { punti: punti, primo: punti[0].e1rm, ultimo: punti[punti.length - 1].e1rm });
    }).map((e) => Object.assign({}, e, {
      delta: e.primo != null && e.ultimo != null ? arrotonda1(e.ultimo - e.primo) : null,
      pct: e.primo != null && e.ultimo != null && e.primo > 0
        ? arrotonda1(((e.ultimo - e.primo) / e.primo) * 100) : null
    }));
  }
  return { serie: serie, intervallo: voce.chiave, tagliato: tagliato,
    conSettimana: Boolean(conSettimana),
    fuori: conPunti.length - conStima.length,
    oltre: Math.max(conStima.length - serie.length, 0) };
}

/* Tre linee su un grafico solo: la scala è la stessa per tutte, se no il
 * confronto fra le curve è una bugia. */
function graficoRm(doc, serie) {
  const W = 1000, H = 300, L = 60, R = 18, T = 18, B = 34;
  const tela = svg(doc, "svg", {
    viewBox: "0 0 " + W + " " + H, preserveAspectRatio: "xMidYMid meet",
    /* `data-grafico` distingue questo grafico da quello del lavoro: sono due
     * disegni diversi nella stessa pagina (passo 99b), e chi li legge — anche
     * una prova — non deve contarli come se fossero lo stesso. */
    class: "cf-grafico", "data-grafico": "rm", role: "img",
    "aria-label": "stima 1RM degli ultimi esercizi, " + serie.length + " curve"
  });
  const tutti = serie.reduce((a, s) => a.concat(s.punti.map((p) => p.e1rm)), []).filter((v) => v != null);
  if (!tutti.length) return tela;
  const massimo = Math.max.apply(null, tutti);
  const minimo = Math.min.apply(null, tutti);
  const campo = Math.max(massimo - minimo, massimo * 0.12, 5);
  const grezzo = campo / 4;
  const potenza = Math.pow(10, Math.floor(Math.log10(grezzo)));
  const scalini = [1, 2, 2.5, 5, 10];
  let passo = scalini[scalini.length - 1] * potenza;
  for (let i = 0; i < scalini.length; i += 1) {
    if (scalini[i] * potenza >= grezzo) { passo = scalini[i] * potenza; break; }
  }
  const da = Math.max(0, Math.floor((minimo - campo * 0.12) / passo) * passo);
  const a = Math.ceil((massimo + campo * 0.12) / passo) * passo;
  const quanti = Math.max.apply(null, serie.map((s) => s.punti.length));
  const x = (i) => (quanti === 1 ? L + (W - L - R) / 2 : L + (i * (W - L - R)) / (quanti - 1));
  const y = (v) => T + (1 - (v - da) / ((a - da) || 1)) * (H - T - B);

  for (let v = da; v <= a + passo / 2; v += passo) {
    tela.appendChild(svg(doc, "line", { x1: L, x2: W - R, y1: y(v).toFixed(1), y2: y(v).toFixed(1), class: "cf-griglia" }));
    const t = svg(doc, "text", { x: L - 10, y: (y(v) + 4).toFixed(1), class: "cf-asse", "text-anchor": "end" });
    t.textContent = String(Math.round(v));
    tela.appendChild(t);
  }

  serie.forEach((s, j) => {
    const colore = RM_COLORE[j % RM_COLORE.length];
    let d = "";
    s.punti.forEach((p, i) => { d += (i === 0 ? "M" : "L") + x(i).toFixed(1) + " " + y(p.e1rm).toFixed(1) + " "; });
    if (s.punti.length > 1) {
      const tratto = svg(doc, "path", {
        d: d.trim(), "stroke-width": "2.6",
        "stroke-linejoin": "round", "stroke-linecap": "round"
      });
      tratto.style.fill = "none";
      tratto.style.stroke = colore;
      tela.appendChild(tratto);
    }
    s.punti.forEach((p, i) => {
      const c = svg(doc, "circle", {
        cx: x(i).toFixed(1), cy: y(p.e1rm).toFixed(1), r: "3.6", "stroke-width": "1.3"
      });
      c.style.fill = colore;
      c.style.stroke = "var(--card-2)";
      const t = svg(doc, "title");
      t.textContent = s.nome + " · " + (p.settimana != null ? "settimana " + p.settimana + " · " : "")
        + (p.d || "") + " · " + String(p.e1rm).replace(".", ",") + " kg stimati";
      c.appendChild(t);
      tela.appendChild(c);
    });
  });

  const primaSerie = serie[0];
  const indici = primaSerie.punti.length <= 4 ? primaSerie.punti.map((p, i) => i)
    : [0, Math.floor((primaSerie.punti.length - 1) / 3), Math.floor((2 * (primaSerie.punti.length - 1)) / 3), primaSerie.punti.length - 1];
  indici.forEach((i) => {
    const t = svg(doc, "text", {
      x: x(i).toFixed(1), y: H - 9, class: "cf-asse",
      "text-anchor": i === 0 ? "start" : i === primaSerie.punti.length - 1 ? "end" : "middle"
    });
    const p = primaSerie.punti[i];
    t.textContent = p && p.settimana != null ? "S" + p.settimana : (p && p.d ? dataCorta(p.d) : "");
    tela.appendChild(t);
  });
  return tela;
}

/* Il blocco della foto: titolo, legenda e selettore in testa, il grafico, e in
 * fondo le tre card. `stato.rm` tiene l'intervallo scelto fra un disegno e
 * l'altro, come le linguette. */
function bloccoRm(doc, dati, stato, ridisegna) {
  const conto = curveRm(dati, stato.rm);
  if (!conto.serie.length) {
    return vuoto(doc, "Per la stima 1RM servono almeno due sedute con i chili e le ripetizioni scritte sullo stesso esercizio: con una sola non c'è una curva, e un punto solo non si disegna.");
  }
  const card = carta(doc, "Stima 1RM (kg)", "il massimo di ogni settimana, stimato dalle ripetizioni vere");
  const testa = card.querySelector(".cf-ch");
  const legenda = n(doc, "div", "cf-rm-leg");
  conto.serie.forEach((s, j) => {
    const v = n(doc, "span", "cf-rm-legv");
    const i = n(doc, "i");
    i.style.background = RM_COLORE[j % RM_COLORE.length];
    v.appendChild(i);
    v.appendChild(doc.createTextNode(String(s.nome).toUpperCase()));
    legenda.appendChild(v);
  });
  testa.appendChild(legenda);
  if (conto.conSettimana) {
    const sel = n(doc, "div", "rv-seg cf-rm-sel");
    sel.setAttribute("data-scelta-intervallo", "1");
    RM_INTERVALLI.forEach((opt) => {
      const b = n(doc, "button", stato.rm === opt.chiave ? "on" : "", opt.testo);
      b.type = "button";
      b.setAttribute("data-intervallo", opt.chiave);
      b.onclick = () => { if (stato.rm !== opt.chiave) { stato.rm = opt.chiave; ridisegna(); } };
      sel.appendChild(b);
    });
    testa.appendChild(sel);
  }
  card.appendChild(graficoRm(doc, conto.serie));
  card.appendChild(nota(doc, conto.conSettimana
    ? "La stima è Epley (kg × (1 + ripetizioni/30)) e vale solo per serie da 1 a 12 ripetizioni. Ogni punto è il massimo di quella settimana, non la media: una settimana scarica non abbassa la curva."
    : "Le sedute non portano la settimana del blocco: le curve vanno seduta per seduta e il selettore dell'intervallo non compare — invece di tagliare a un numero inventato."));
  return card;
}

function cardRm(doc, conto) {
  const riga3 = n(doc, "div", "cf-rm-cards");
  riga3.setAttribute("data-cards-rm", "1");
  conto.serie.forEach((s, j) => {
    const c = n(doc, "div", "cf-rm-card");
    const capo = n(doc, "div", "cf-rm-capo");
    const i = n(doc, "i");
    i.style.background = RM_COLORE[j % RM_COLORE.length];
    capo.appendChild(i);
    capo.appendChild(n(doc, "span", "", String(s.nome).toUpperCase()));
    c.appendChild(capo);
    const val = n(doc, "b", "cf-rm-val");
    val.textContent = s.ultimo == null ? "—" : String(s.ultimo).replace(".", ",");
    val.appendChild(n(doc, "small", "", " kg"));
    c.appendChild(val);
    const sotto = n(doc, "span", "cf-rm-sotto");
    if (s.delta == null) {
      sotto.textContent = "un punto solo: senza un prima non c'è un delta";
    } else {
      sotto.textContent = (s.delta > 0 ? "+" : s.delta < 0 ? "−" : "") + Math.abs(s.delta).toFixed(1).replace(".", ",")
        + " kg | " + (s.pct == null ? "—" : (s.pct > 0 ? "+" : s.pct < 0 ? "−" : "") + Math.abs(s.pct).toFixed(1).replace(".", ",") + "%");
    }
    c.appendChild(sotto);
    riga3.appendChild(c);
  });
  return riga3;
}

/* Passo 108 — la risposta in chiaro, rifatta sui CARICHI.
 *
 * Prima la frase nasceva dal LAVORO (kg × ripetizioni, cioè il volume):
 * poteva dire «No, hai spostato il 12% di lavoro in meno» mentre i chili
 * salivano. In una fase di intensità il volume scende e i carichi salgono:
 * non è un peggioramento, ed è esattamente il caso che Alice ha visto.
 *
 * Adesso il verdetto si fa sui chili (carico massimo della prima e
 * dell'ultima seduta di ogni esercizio) e sulla stima 1RM; il volume compare
 * solo come numero in più, dichiarato. La frase dice sempre SU COSA si
 * basa, e non dice mai «no» quando i carichi salgono.
 */
function fraseMiglioro(dati) {
  const l = dati.lavoro;
  if (!l.conCarico || l.sedute < 2) {
    return "Non c'è ancora un prima e un dopo sui <b>carichi</b>: serve almeno un esercizio con i chili scritti in due sedute diverse. "
      + "Il miglioramento lo leggo dai chili (e dalla stima 1RM), non dal volume.";
  }
  const sett = l.settimane;
  const quando = sett ? "in <b>" + sett + (sett === 1 ? " settimana" : " settimane") + "</b>" : "fra la prima e l'ultima seduta";
  const su = l.caricoSalito;
  const giu = l.caricoGiu;
  const fermo = l.caricoFermo;
  const con = l.conCarico;
  const quanti = (n2) => (n2 === 1 ? "esercizio" : "esercizi");

  /* Il metro, scritto nella frase: chili e stima 1RM. */
  const metro = "Il metro sono i <b>chili</b>"
    + (l.conE1rm ? " e la <b>stima 1RM</b> (" + l.e1rmSu + " su " + l.conE1rm + (l.e1rmSu === 1 ? " sale" : " salgono") + ")" : "")
    + ", non il volume.";

  /* Il volume in più, dichiarato e mai usato per il verdetto. */
  const pct = percentoTesto(l.pct);
  const volume = l.pct == null ? ""
    : (l.volumeGiuCarichiSu
      ? " Il volume è sceso del <b>" + percentoTesto(Math.abs(l.pct)).replace("+", "") + "</b>: con più carico si fanno meno serie, e questo <b>non è</b> un peggioramento."
      : " Il volume è cambiato di <b>" + pct + "</b>.");

  const saliti = "<b>" + su + "</b> " + quanti(su) + " su <b>" + con + "</b>";
  if (su > giu) {
    return "<b>Sì</b>: " + quando + " il carico è salito su " + saliti
      + (giu ? " (sceso su " + giu + ", fermo su " + fermo + ")" : (fermo ? " (fermo su " + fermo + ")" : ""))
      + ". " + metro + volume;
  }
  if (giu > su) {
    return "<b>No</b>, sui carichi: " + quando + " il carico è sceso su <b>" + giu + "</b> " + quanti(giu)
      + " su <b>" + con + "</b>" + (su ? " (salito su " + su + ")" : "") + ". " + metro + volume;
  }
  return "<b>Più o meno</b>: " + quando + " i carichi sono quasi fermi — salgono su " + su
    + " " + quanti(su) + ", scendono su " + giu + ", restano uguali su " + fermo + " (su " + con + "). "
    + metro + volume;
}

function linguettaMiglioro(doc, dati, stato, ridisegna) {
  const box = n(doc, "div", "cf-wrap");
  if (!dati.esercizi.length) {
    box.appendChild(vuoto(doc, dati.conteggi.seriesenzaCarico
      ? "Nessun carico registrato: nel Logbook ci sono " + dati.conteggi.seriesenzaCarico
        + " serie senza peso, quindi non c'\u00e8 niente da disegnare. Appena scrivi i chili, la curva compare qui."
      : "Nessuna seduta registrata dal telefono: i carichi arrivano solo da l\u00ec (le sedute si registrano sul telefono), quindi senza sedute non c'\u00e8 niente da disegnare. Appena ne salvi una con i chili, la curva compare qui."));
    return box;
  }

  box.appendChild(risposta(doc, fraseMiglioro(dati)));

  /* Il blocco della foto 16: le tre curve con la loro stima, e in fondo le tre
   * card. Sta sopra il lavoro a settimana, che è la curva che il mockup non ha. */
  const contoRm = curveRm(dati, stato.rm);
  if (contoRm.serie.length) {
    box.appendChild(bloccoRm(doc, dati, stato, ridisegna));
    box.appendChild(cardRm(doc, contoRm));
    if (contoRm.fuori) {
      box.appendChild(nota(doc, contoRm.fuori + (contoRm.fuori === 1 ? " altro esercizio resta" : " altri esercizi restano")
        + " fuori dal grafico: " + (contoRm.fuori === 1 ? "ha" : "hanno") + " meno di due sedute con la stima, e una curva con un punto solo non dice niente. Il numero sta nella linguetta «Dove?»."));
    }
  }

  /* Una curva sola: se le sedute portano la settimana, il punto \u00e8 la
   * settimana; se non la portano, \u00e8 la seduta \u2014 e la pagina lo dice. */
  const settimane = (dati.settimane || []).filter((s) => s.volume > 0);
  const aSettimana = settimane.length >= 2;
  const punti = aSettimana
    ? settimane.map((s) => ({ etichetta: "S" + s.numero, valore: s.volume }))
    : (dati.sedute || []).map((s) => ({ etichetta: dataCorta(s.data), valore: s.volume }));

  const card = carta(doc, aSettimana ? "Lavoro a settimana" : "Lavoro a seduta",
    "kg \u00d7 ripetizioni \u00b7 dal Logbook");
  card.appendChild(graficoLavoro(doc, punti, aSettimana ? "settimana" : "seduta"));
  card.appendChild(nota(doc, aSettimana
    ? "Ogni punto \u00e8 il lavoro di una settimana: la somma di kg \u00d7 ripetizioni di tutte le serie con le ripetizioni scritte. Un punto in alto vuol dire pi\u00f9 lavoro spostato, non per forza pi\u00f9 chili."
    : "Le sedute del Logbook non portano la settimana del blocco: la curva va seduta per seduta, e i conti per settimana non si fanno \u2014 invece di dividerli per un numero inventato."));
  box.appendChild(card);

  const l = dati.lavoro;
  const kpiBox = n(doc, "div", "cf-kpis cf-k2");
  kpiBox.appendChild(kpi(doc, "Lavoro in pi\u00f9",
    l.pct == null ? "\u2014" : percentoTesto(l.pct),
    l.pct == null ? "serve un prima e un dopo"
      : "da " + volumeTesto(l.prima) + " a " + volumeTesto(l.ultima) + " kg\u00d7rip, prima e ultima seduta",
    l.pct != null && l.pct > 0 ? "su" : l.pct != null && l.pct < 0 ? "giu" : ""));
  kpiBox.appendChild(kpi(doc, "Esercizi migliorati",
    l.migliorati + " <small>su " + l.eserciziConConfronto + "</small>",
    "hanno spostato pi\u00f9 lavoro di quando hanno cominciato"));
  box.appendChild(kpiBox);

  box.appendChild(dettagli(doc, stato, ridisegna, [
    ["Sedute con carico", String(dati.conteggi.seduteConCarico)],
    ["Settimane coperte", l.settimane ? String(l.settimane) : "\u2014"],
    ["Esercizi con un prima e un dopo", String(l.eserciziConConfronto)],
    ["Sedute senza carico scritto", dati.conteggi.seduteSenza
      ? dati.conteggi.seduteSenza + " (restano fuori, non diventano zeri)" : "nessuna"]
  ]));
  return box;
}

/* ---------------- scheda 2: \u00abDove?\u00bb ---------------- */

function fraseDove(dati) {
  const noti = (dati.distretti || []).filter((d) => d.noto && d.risposta != null);
  const conDelta = dati.esercizi.filter((e) => e.lavoroPct != null);
  if (!conDelta.length) {
    return "Nessun esercizio ha due sedute confrontabili: senza un prima e un dopo non c'\u00e8 un \u00abdove\u00bb da indicare.";
  }
  if (!noti.length) {
    return "Il lavoro \u00e8 cambiato in <b>" + conDelta.length + "</b> esercizi, ma nessuno ha un distretto riconosciuto: qui sotto ci sono gli esercizi, uno per uno.";
  }
  const perRisposta = noti.slice().sort((a, b) => b.risposta - a.risposta);
  const meglio = perRisposta[0];
  const peggio = perRisposta[perRisposta.length - 1];
  if (perRisposta.length === 1) {
    return "Tutto passa da un distretto solo, <b>" + meglio.nome + "</b>: il lavoro l\u00ec \u00e8 cambiato di <b>"
      + percentoTesto(meglio.risposta) + "</b>.";
  }
  const coda = peggio.risposta < -0.5
    ? ", mentre <b>" + peggio.nome + "</b> chiude a <b>" + percentoTesto(peggio.risposta) + "</b>"
    : ", e <b>" + peggio.nome + "</b> \u00e8 quello che si muove meno (<b>" + percentoTesto(peggio.risposta) + "</b>)";
  return "Il lavoro sale di pi\u00f9 su <b>" + meglio.nome + "</b> (<b>" + percentoTesto(meglio.risposta) + "</b>)" + coda + ".";
}

/* La riga di un esercizio: nome, distretto, kg \u00d7 rip \u2192 kg \u00d7 rip, il
 * meglio nella fascia pi\u00f9 usata, la barra del miglioramento e quattro
 * gettoni. Tutto quello che serve per dire \u00abdove\u00bb, senza percentuali di
 * distretto in prima fila. */
function rigaDove(doc, e, massimo) {
  const r = n(doc, "div", "cf-dove");
  r.setAttribute("data-esercizio", e.nome);
  const tono = e.lavoroPct == null ? "fermo" : e.lavoroPct > 0.5 ? "su" : e.lavoroPct < -0.5 ? "giu" : "fermo";

  const testa = n(doc, "div", "cf-dove-h");
  testa.appendChild(n(doc, "b", "", e.nome));
  testa.appendChild(n(doc, "span", "cf-dove-dist", e.distretto || "distretto non in catalogo"));
  r.appendChild(testa);

  const a = e.bandaPrima;
  const b = e.bandaUltima;
  const kg = n(doc, "div", "cf-dove-kg");
  if (a && b) {
    kg.appendChild(doc.createTextNode(kgTesto(a.kg) + " \u00d7 " + (a.reps == null ? "?" : a.reps)));
    kg.appendChild(n(doc, "i", "cf-freccia", "\u2192"));
    kg.appendChild(n(doc, "b", "", kgTesto(b.kg) + " \u00d7 " + (b.reps == null ? "?" : b.reps)));
  } else {
    kg.textContent = "nessuna serie con le ripetizioni scritte: il confronto non si fa";
  }
  r.appendChild(kg);

  const meglio = n(doc, "p", "cf-dove-migl");
  if (a && b && e.fascia) {
    meglio.textContent = "il tuo meglio in " + e.fascia.testo + " rip: "
      + kgTesto(a.kg) + " \u2192 " + kgTesto(b.kg);
  } else if (a && b) {
    meglio.textContent = "il tuo meglio: " + kgTesto(a.kg) + " \u2192 " + kgTesto(b.kg) + " (fascia di ripetizioni non determinabile)";
  } else {
    meglio.textContent = "senza ripetizioni scritte non c'\u00e8 un \u00abmeglio\u00bb da confrontare.";
  }
  r.appendChild(meglio);

  const barra = n(doc, "div", "cf-dove-barra");
  if (e.lavoroPct != null) {
    const gauge = n(doc, "div", "cf-gauge");
    const pieno = n(doc, "i", tono);
    const quota = massimo > 0 ? Math.round((Math.abs(e.lavoroPct) / massimo) * 100) : 0;
    pieno.style.width = Math.max(3, Math.min(100, quota)) + "%";
    gauge.appendChild(pieno);
    barra.appendChild(gauge);
    const cifra = n(doc, "s", "cf-dove-pct " + tono, percentoTesto(e.lavoroPct));
    cifra.setAttribute("title", "variazione del lavoro fra la prima e l'ultima seduta");
    barra.appendChild(cifra);
  } else {
    barra.appendChild(n(doc, "em", "cf-dove-no", "una seduta sola: non c'\u00e8 una variazione da disegnare"));
  }
  r.appendChild(barra);

  const gettoni = n(doc, "div", "cf-prog-tok");
  [["kg", "kg"], ["reps", "Reps"], ["serie", "Set"], ["volume", "Vol"]].forEach((coppia) => {
    const stato2 = (e.tokens && e.tokens[coppia[0]]) || "fermo";
    const t = n(doc, "span", "cf-tok " + stato2, "+" + coppia[1]);
    t.setAttribute("data-gettone", coppia[1]);
    t.setAttribute("title", stato2 === "fermo"
      ? coppia[1] + ": non cambia fra la prima e l'ultima seduta"
      : coppia[1] + ": " + (stato2 === "su" ? "cresce" : "cala") + " fra la prima e l'ultima seduta");
    gettoni.appendChild(t);
  });
  r.appendChild(gettoni);
  return r;
}

function elencoDove(doc, dati) {
  const esibiti = dati.esercizi
    .filter((e) => e.lavoroPct != null || e.punti.length)
    .slice()
    .sort((a, b) => (b.lavoroPct == null ? -999 : b.lavoroPct) - (a.lavoroPct == null ? -999 : a.lavoroPct)
      || a.nome.localeCompare(b.nome, "it"));
  const massimo = esibiti.reduce((m, e) => Math.max(m, Math.abs(e.lavoroPct || 0)), 0);
  const card = carta(doc, "Esercizio per esercizio",
    esibiti.length + (esibiti.length === 1 ? " esercizio" : " esercizi") + " \u00b7 la barra \u00e8 il miglioramento");
  if (!esibiti.length) {
    card.appendChild(nota(doc, "Nessun esercizio con carico nel Logbook."));
    return card;
  }
  const lista = n(doc, "div", "cf-dove-lista");
  esibiti.forEach((e) => lista.appendChild(rigaDove(doc, e, massimo)));
  card.appendChild(lista);
  card.appendChild(nota(doc, "La barra \u00e8 lunga quanto il miglioramento del lavoro: confronto fra la prima e l'ultima seduta, nella fascia di ripetizioni che usi di pi\u00f9. I gettoni dicono cosa \u00e8 cambiato: verde cresce, rosa cala, grigio resta."));
  return card;
}

function linguettaDove(doc, dati, stato, ridisegna, salvaDistretto, categorie) {
  const box = n(doc, "div", "cf-wrap");
  if (!dati.esercizi.length) {
    box.appendChild(vuoto(doc, dati.conteggi.seriesenzaCarico
      ? "Nessun carico registrato: nel Logbook ci sono " + dati.conteggi.seriesenzaCarico
        + " serie senza peso. Senza chili non c'\u00e8 un \u00abdove\u00bb da mostrare."
      : "Nessuna seduta nel Logbook: quando registri i carichi, qui compare esercizio per esercizio."));
    return box;
  }

  box.appendChild(risposta(doc, fraseDove(dati)));

  /* L'interruttore a due voci: per esercizio (predefinito) o per distretto. */
  const sw = n(doc, "div", "cf-switch");
  sw.setAttribute("role", "tablist");
  [["esercizio", "Per esercizio"], ["distretto", "Per distretto"]].forEach((coppia) => {
    const attivo = (stato.dove || "esercizio") === coppia[0];
    const b = n(doc, "button", "cf-sw" + (attivo ? " on" : ""), coppia[1]);
    b.type = "button";
    b.setAttribute("role", "tab");
    b.setAttribute("data-dove", coppia[0]);
    b.setAttribute("aria-selected", attivo ? "true" : "false");
    b.onclick = () => { stato.dove = coppia[0]; ridisegna(); };
    sw.appendChild(b);
  });
  box.appendChild(sw);

  if ((stato.dove || "esercizio") === "distretto") {
    /* La mappa volume del passo 52, spostata e non ridisegnata. */
    box.appendChild(linguettaVolume(doc, dati, stato, ridisegna, salvaDistretto, categorie));
  } else {
    box.appendChild(elencoDove(doc, dati));
  }
  return box;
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
  const valoreDi = (d) => !d ? 0 : (modalita === "diretto" ? d.diretteSettimana : d.totaleSettimana) || 0;
  const massimo = distretti.reduce((a, d) => Math.max(a, valoreDi(d)), 0) || 1;

  const tip = n(doc, "p", "cf-anat-tip", "Passa il mouse su un muscolo per dettagli");
  const accendi = (muscolo, regione) => {
    tela.querySelectorAll(".cf-musc").forEach((x) => x.classList.remove("on"));
    if (muscolo) tela.querySelectorAll('.cf-musc[data-muscolo="' + muscolo + '"]').forEach((x) => x.classList.add("on"));
    if (!muscolo) {
      tip.textContent = "Passa il mouse su un muscolo per dettagli";
      tip.className = "cf-anat-tip";
      return;
    }
    const d = indice[muscolo];
    const serie = valoreDi(d);
    tip.className = "cf-anat-tip on";
    tip.textContent = !d || serie === 0
      ? muscolo + " \u00b7 nessuna serie nel Logbook"
      : muscolo + " \u00b7 " + segno(serie, 1) + " serie/sett \u00b7 "
        + d.esercizi + (d.esercizi === 1 ? " esercizio diretto" : " esercizi diretti");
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

  tela.querySelectorAll("[data-muscolo]").forEach((r) => {
    const serie = valoreDi(indice[r.getAttribute("data-muscolo")]);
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
  const dirette = d.diretteSettimana == null ? 0 : d.diretteSettimana;
  const totSett = d.totaleSettimana == null ? 0 : d.totaleSettimana;
  const serie = modalita === "diretto" ? dirette : totSett;
  const colore = serie ? coloreIntensita(serie / (massimo || 1)) : "var(--linea)";

  const testa = n(doc, "div", "cf-dist-testa");
  testa.setAttribute("role", "button");
  testa.setAttribute("tabindex", "0");
  const punto = n(doc, "i", "cf-dist-punto");
  punto.style.background = colore;
  testa.appendChild(punto);
  const nome = n(doc, "div", "cf-dist-nome");
  nome.appendChild(n(doc, "b", "", d.nome));
  const pezzi = [d.esercizi + (d.esercizi === 1 ? " esercizio" : " esercizi")];
  if (d.sinergici) pezzi.push(d.sinergici + " sinergici");
  nome.appendChild(n(doc, "span", "", pezzi.join(" \u00b7 ")));
  testa.appendChild(nome);

  const barra = n(doc, "div", "cf-dist-barra");
  const tot = massimo || 1;
  const piena = n(doc, "u");
  piena.style.width = Math.max(dirette ? 2 : 0, Math.round((dirette / tot) * 100)) + "%";
  piena.style.backgroundColor = colore;
  barra.appendChild(piena);
  if (modalita !== "diretto" && d.indiretteSettimana) {
    const tratteggio = n(doc, "s");
    tratteggio.style.width = Math.max(2, Math.round((d.indiretteSettimana / tot) * 100)) + "%";
    tratteggio.style.backgroundColor = colore;
    barra.appendChild(tratteggio);
  }
  testa.appendChild(barra);
  testa.appendChild(n(doc, "em", "cf-dist-tot", segno(serie, 1)));
  testa.appendChild(n(doc, "span", "cf-freccia", "\u25be"));
  riga2.appendChild(testa);

  const cifre = n(doc, "div", "cf-dist-cifre");
  cifre.appendChild(n(doc, "span", "", segno(dirette, 1) + " dir./sett"));
  if (modalita !== "diretto" && d.indiretteSettimana) cifre.appendChild(n(doc, "span", "", "+" + segno(d.indiretteSettimana, 1) + " indir./sett"));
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
          li.appendChild(n(doc, "s", "", x.serie + " serie in tutto" + (x.scheda ? " \u00b7 " + x.scheda : "")));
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
    h.appendChild(n(doc, "span", "", segno(d.totaleSettimana, 1) + " serie/sett"));
    c.appendChild(h);
    const p = n(doc, "div", "cf-ruolo-p");
    p.appendChild(pillola(doc, "Primario " + d.primario.length, d.primario.length ? "ok" : "lv"));
    p.appendChild(pillola(doc, "Sinergico " + d.sinergico.length, d.sinergico.length ? "lv" : "no"));
    c.appendChild(p);
    const barra = n(doc, "div", "cf-gauge");
    const pieno = n(doc, "i");
    pieno.style.width = Math.max(4, Math.round(((d.totaleSettimana || 0) / (massimo || 1)) * 100)) + "%";
    barra.appendChild(pieno);
    c.appendChild(barra);
    griglia.appendChild(c);
  });
  return griglia;
}

/* Passo 54 — «Nomi da sistemare (N)»: i nomi del Logbook che nessuno dei
 * tre livelli conosce (catalogo vivo, categorie assegnate, mappa dei muscoli).
 * Si apre, si sceglie il distretto, si salva: al ritorno la pagina si
 * ridisegna e il nome è nel suo distretto con le sue serie.
 *
 * Gli esercizi DAVVERO nuovi non si creano qui: per quelli c'è il Database
 * esercizi, e il tasto in fondo apre quella pagina. */
function pannelloNomi(doc, dati, stato, ridisegna, salvaDistretto, categorie) {
  const nomi = (dati.esercizi || []).filter((e) => !e.distretto);
  const box = n(doc, "section", "cf-nomi");
  const testa = n(doc, "button", "cf-nomi-testa", "Nomi da sistemare (" + nomi.length + ")");
  testa.type = "button";
  testa.setAttribute("data-nomi", stato.nomiAperti ? "aperti" : "chiusi");
  testa.setAttribute("aria-expanded", stato.nomiAperti ? "true" : "false");
  testa.onclick = () => { stato.nomiAperti = !stato.nomiAperti; ridisegna(); };
  box.appendChild(testa);
  if (!stato.nomiAperti) return box;

  const corpo = n(doc, "div", "cf-nomi-corpo");
  const avviso = n(doc, "p", "cf-nomi-msg", "");
  if (!nomi.length) {
    corpo.appendChild(n(doc, "p", "cf-nota", "Nessun nome da sistemare: tutti gli esercizi del Logbook hanno un distretto."));
  }
  nomi.forEach((e) => {
    const r = n(doc, "div", "cf-nome-r");
    r.setAttribute("data-nome", e.nome);
    const et = n(doc, "div", "cf-nome-et");
    et.appendChild(n(doc, "b", "", e.nome));
    et.appendChild(n(doc, "span", "", e.serie + (e.serie === 1 ? " serie registrata" : " serie registrate")
      + (e.settimane ? " in " + e.settimane + (e.settimane === 1 ? " settimana" : " settimane") : "")));
    r.appendChild(et);

    const sel = doc.createElement("select");
    sel.className = "cf-nome-sel";
    sel.setAttribute("data-scelta", e.nome);
    const vuota = doc.createElement("option");
    vuota.value = "";
    vuota.textContent = "Scegli il distretto";
    sel.appendChild(vuota);
    DISTRETTI_CASA.forEach((d) => {
      const opzione = doc.createElement("option");
      opzione.value = d;
      opzione.textContent = d;
      sel.appendChild(opzione);
    });
    r.appendChild(sel);

    const salva = n(doc, "button", "cf-btn cf-btn-mini", "Salva");
    salva.type = "button";
    salva.setAttribute("data-salva", e.nome);
    salva.onclick = () => {
      const scelto = String((sel && sel.value) || "").trim();
      if (!scelto) {
        avviso.textContent = "Scegli un distretto prima di salvare.";
        return;
      }
      if (typeof salvaDistretto !== "function") {
        avviso.textContent = "Da questa pagina non posso salvare: il nome si sistema dal Database esercizi.";
        return;
      }
      salva.disabled = true;
      avviso.textContent = "Salvo " + e.nome + " in " + scelto + "…";
      let attesa = null;
      try {
        attesa = salvaDistretto(e.nome, scelto);
      } catch (err) {
        attesa = Promise.reject(err);
      }
      Promise.resolve(attesa).then(() => {
        categorie[normalizzaNome(e.nome)] = scelto;
        ridisegna();
      }, (err) => {
        avviso.textContent = "Non ho salvato: " + (err && err.message ? err.message : "errore");
        salva.disabled = false;
      });
    };
    r.appendChild(salva);
    corpo.appendChild(r);
  });

  const nota = n(doc, "p", "cf-nota cf-nomi-nota");
  nota.appendChild(doc.createTextNode("Se è un esercizio nuovo, aggiungilo dal Database esercizi. "));
  const vai = n(doc, "button", "cf-btn cf-btn-mini", "Apri Database esercizi");
  vai.type = "button";
  vai.setAttribute("data-vai", "database-esercizi");
  nota.appendChild(vai);
  corpo.appendChild(nota);
  corpo.appendChild(avviso);
  box.appendChild(corpo);
  return box;
}

function linguettaVolume(doc, dati, stato, ridisegna, salvaDistretto, categorie) {
  const box = n(doc, "div", "cf-wrap");
  const m = dati.mappa;
  const noti = m.distretti.filter((d) => d.noto);
  if (!noti.length) {
    box.appendChild(vuoto(doc, "Nessun esercizio con serie e un distretto riconosciuto: la mappa non si disegna. Appena il Logbook porta serie di esercizi del catalogo, compare qui."));
    return box;
  }
  const modalita = stato.modalita || "tutto";
  const vista = stato.vista || "tutto";
  const dettagli = Boolean(stato.dettagli);

  /* Passo 52 — i sei numeri in unità per settimana: il valore non cresce con
   * le settimane, quindi si può confrontare. */
  /* Passo 53 — in prima fila un numero solo, con la riga in parole SOTTO;
   * gli altri (serie con gli aiuti, % indiretto, ruoli) stanno dietro
   * «Dettagli». La mappa, le barre e gli omini restano quelli del passo 52:
   * qui sono solo spostati. */
  const rigaPrimo = n(doc, "div", "cf-primario-riga");
  const primo = n(doc, "div", "cf-primario");
  primo.appendChild(n(doc, "b", "cf-primario-v", segno(m.serieEffettiveSettimana, 1)));
  primo.appendChild(n(doc, "span", "cf-primario-l", "serie a settimana, su tutto il corpo"));
  primo.appendChild(n(doc, "p", "cf-primario-spiega", segno(m.serieEffettiveSettimana, 1) + " serie a settimana: "
    + segno(m.serieDiretteSettimana, 1) + " dirette + " + segno(m.serieIndiretteSettimana, 1)
    + " dove il muscolo aiuta un altro esercizio."));
  rigaPrimo.appendChild(primo);
  const detBtn = n(doc, "button", "cf-chip cf-chip-mini", dettagli ? "Dettagli aperti" : "Dettagli");
  detBtn.type = "button";
  detBtn.setAttribute("data-dettagli", dettagli ? "aperti" : "chiusi");
  detBtn.onclick = () => { stato.dettagli = !dettagli; ridisegna(); };
  rigaPrimo.appendChild(detBtn);
  box.appendChild(rigaPrimo);

  if (dettagli) {
    const detBox = n(doc, "div", "cf-dettagli");
    const kpiBox = n(doc, "div", "cf-kpis cf-k6");
    kpiBox.appendChild(kpi(doc, "Serie dir./sett", segno(m.serieDiretteSettimana, 1), "sul distretto principale"));
    kpiBox.appendChild(kpi(doc, "Serie eff./sett", segno(m.serieEffettiveSettimana, 1), "con i secondari dentro"));
    kpiBox.appendChild(kpi(doc, "% indiretto", m.percIndiretto + "%", "quanto pesano le sinergie"));
    kpiBox.appendChild(kpi(doc, "Distretti", String(m.distrettiConSerie), "con serie dirette"));
    kpiBox.appendChild(kpi(doc, "Top distretto",
      m.top ? "<span class=\"cf-verd cf-verd-nome\">" + m.top.nome + "</span>" : "—",
      m.top ? segno(m.top.totaleSettimana, 1) + " serie/sett" : "nessun dato"));
    kpiBox.appendChild(kpi(doc, "Esercizi", String(m.eserciziDistinti), "con serie dirette"));
    detBox.appendChild(kpiBox);
    detBox.appendChild(n(doc, "p", "cf-nota cf-didascalia",
      m.settimane
        ? "Media a settimana su " + m.settimane + (m.settimane === 1 ? " settimana coperta" : " settimane coperte")
          + ": un periodo lungo non gonfia il numero. Gli esercizi sono quelli che hanno il distretto come primario, contati una volta; i sinergici sono a parte."
        : "Le sedute non portano la settimana del blocco: i numeri sono totali, non medie a settimana — e questo si dichiara invece di dividere per un numero inventato."));
    box.appendChild(detBox);
  }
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
  const vociVista = [["tutto", "Tutto"], ["barre", "Barre"], ["corpo", "Mappa corpo"]];
  if (dettagli) vociVista.push(["ruoli", "Ruoli"]);
  vociVista.forEach(([val, testo]) => {
    const b = n(doc, "button", "cf-chip" + (vista === val ? " on" : ""), testo);
    b.type = "button";
    b.setAttribute("data-vista", val);
    b.onclick = () => { stato.vista = val; ridisegna(); };
    gruppoV.appendChild(b);
  });
  filtri.appendChild(gruppoV);
  box.appendChild(filtri);

  const massimo = noti.reduce((a, d) => Math.max(a,
    modalita === "diretto" ? (d.diretteSettimana || 0) : (d.totaleSettimana || 0)), 0) || 1;

  if (vista === "ruoli") {
    const carta2 = carta(doc, "Ruoli muscolari", noti.length + " distretti \u00b7 serie a settimana");
    carta2.appendChild(schedeRuoli(doc, noti, massimo));
    carta2.appendChild(n(doc, "p", "cf-nota",
      "I ruoli sono quelli della mappa dei muscoli di B: primario e sinergico. \u00abIndiretto\u00bb e \u00abstabilizzatore\u00bb non ci sono in quella mappa, quindi qui non si mostrano."));
    box.appendChild(carta2);
    return box;
  }

  const due = n(doc, "div", "cf-vol-due" + (vista === "barre" ? " solo-barra" : vista === "corpo" ? " solo-corpo" : ""));

  if (vista !== "corpo") {
    const lista = carta(doc, "Volume per distretto", noti.length + " distretti \u00b7 serie a settimana \u00b7 clicca per il dettaglio");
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
      lista.appendChild(pannelloNomi(doc, dati, stato, ridisegna, salvaDistretto, categorie));
    }
    lista.appendChild(n(doc, "p", "cf-nota",
      "Nessun mezzo punto: una serie conta intera sul distretto principale e i secondari si contano a parte, interi (le barre tratteggiate). Nel dettaglio le serie sono il totale del periodo, qui sopra è la media a settimana."));
    lista.appendChild(n(doc, "p", "cf-nota",
      "I ruoli sono quelli della mappa dei muscoli di B: primario e sinergico. \u00abIndiretto\u00bb e \u00abstabilizzatore\u00bb non ci sono in quella mappa, quindi non si mostrano."));
    due.appendChild(lista);
  }

  if (vista !== "barre") {
    const anat = carta(doc, "Mappa anatomica", "intensit\u00e0 = serie del distretto a settimana");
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
    if (risposta && risposta.lavoroPct != null) {
      const tonoP = risposta.lavoroPct > 1 ? "g" : risposta.lavoroPct < -1 ? "o" : "p";
      blocco.className += " " + (risposta.lavoroPct > 1 ? "cresce" : risposta.lavoroPct < -1 ? "cala" : "fermo");
      const dove = risposta.bandaPrima && risposta.bandaUltima
        ? " \u00b7 " + kgTesto(risposta.bandaPrima.kg) + " \u2192 " + kgTesto(risposta.bandaUltima.kg) : "";
      const badge = n(doc, "span", "cf-badge " + tonoP,
        (risposta.lavoroPct > 1 ? "Progressione \u00b7 " : risposta.lavoroPct < -1 ? "Ricalibrazione \u00b7 " : "Costante \u00b7 ")
        + "lavoro " + percentoTesto(risposta.lavoroPct) + dove);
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

/* ---------------- scheda 3: \u00abCosa faccio?\u00bb ---------------- */

function fraseFaccio(dati) {
  const p = dati.proposta;
  if (!p || p.tipo === "nulla") {
    return "Nessun esercizio \u00e8 fermo: tutto in crescita, <b>mantieni la scheda com'\u00e8</b>. In fondo trovi la regola con cui l'ho deciso.";
  }
  const azione = p.tipo === "kg"
    ? "<b>+2,5 kg</b> sul " + "<b>" + p.esercizio + "</b>"
    : "<b>1 serie in pi\u00f9 a settimana per due settimane</b> su <b>" + p.esercizio + "</b>";
  return "La proposta \u00e8 una sola: " + azione + " \u2014 \u00e8 fermo da <b>" + p.settimaneFerme
    + "</b> settimane e il lavoro settimanale non sale. In fondo c'\u00e8 la regola, scritta.";
}

/* La proposta, una sola, con la regola per esteso sotto: \u00e8 una proposta sui
 * dati, e la pagina lo dice due volte \u2014 nel sottotitolo e nella nota. */
function cartaProposta(doc, dati) {
  const p = dati.proposta;
  const c = carta(doc, "La proposta", "proposta, non piano deciso", "cf-proposta");
  if (!p || p.tipo === "nulla") {
    c.appendChild(n(doc, "p", "cf-proposta-testo",
      "Nessun esercizio ha due o pi\u00f9 settimane di fila senza un nuovo carico massimo con il lavoro fermo: non c'\u00e8 niente da cambiare. Tutto in crescita, mantieni."));
  } else {
    const testa = n(doc, "div", "cf-proposta-h");
    testa.appendChild(n(doc, "b", "", p.esercizio));
    if (p.distretto) testa.appendChild(n(doc, "span", "cf-dove-dist", p.distretto));
    testa.appendChild(n(doc, "span", "cf-tok su", p.tipo === "kg" ? "+2,5 kg" : "+1 serie"));
    c.appendChild(testa);

    const testo = n(doc, "p", "cf-proposta-testo");
    if (p.tipo === "kg") {
      testo.innerHTML = "Porta il carico da <b>" + kgTesto(p.ultima ? p.ultima.kg : null) + "</b> a <b>"
        + kgTesto(p.kgNuovo) + "</b>, stesse serie e stesse ripetizioni"
        + (p.ultima && p.ultima.reps != null ? " (" + p.ultima.reps + " ripetizioni)" : "") + ".";
    } else {
      testo.innerHTML = "Aggiungi <b>1 serie a settimana</b> per due settimane, senza toccare il carico"
        + (p.ultima && p.ultima.kg != null ? ": resta " + kgTesto(p.ultima.kg) : "") + ".";
    }
    c.appendChild(testo);

    c.appendChild(n(doc, "p", "cf-proposta-perche",
      "Perch\u00e9: " + p.settimaneFerme + (p.settimaneFerme === 1 ? " settimana" : " settimane")
      + " di fila senza un nuovo carico massimo (su " + p.settimane + " settimane registrate) e il lavoro dell'ultima settimana non supera quello della settimana prima."));
  }

  const regola = n(doc, "p", "cf-proposta-regola");
  regola.innerHTML = "<b>La regola, scritta:</b> si guarda l'esercizio con pi\u00f9 settimane di fila senza un nuovo carico massimo "
    + "e con il lavoro dell'ultima settimana non in salita (tolleranza 2%). "
    + "Se le ripetizioni sono gi\u00e0 al limite alto della fascia \u2192 <b>+2,5 kg</b>; se no \u2192 <b>1 serie in pi\u00f9 a settimana per due settimane</b>. "
    + "Se nessun esercizio \u00e8 fermo \u2192 <b>mantieni</b>.";
  c.appendChild(regola);
  c.appendChild(nota(doc, "\u00c8 una proposta sui dati del Logbook, non un piano deciso: la scheda la cambi tu (o Genny), e questa pagina non tocca il programma."));
  return c;
}

function linguettaFaccio(doc, dati, stato, opzioni, ridisegna, salvaDistretto, categorie) {
  const box = n(doc, "div", "cf-wrap");
  box.appendChild(risposta(doc, fraseFaccio(dati)));
  box.appendChild(linguettaAtleta(doc, dati, stato, opzioni, ridisegna));
  box.appendChild(cartaProposta(doc, dati));
  return box;
}

/* ---------------- la pagina ---------------- */

export function renderCurvaForza(doc, contenitore, sedute, opzioni) {
  if (!doc || !contenitore) return null;
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  /* Passo 50 \u2014 il catalogo vivo (colore del Database): categorie cambiate a
   * mano e esercizi custom valgono anche qui. Se non c'\u00e8, i conti usano la
   * mappa dei muscoli come prima. */
  const win = doc.defaultView || (typeof window !== "undefined" ? window : null);
  const vivo = win && Array.isArray(win.BD_CATALOGO) ? win.BD_CATALOGO : null;
  /* Passo 54 — le categorie assegnate a mano: arrivano dall'opzione (o da
   * `BD_CATEGORIE`, che la pagina Database pubblica accanto al catalogo vivo).
   * Non sono una lettura nuova: è lo stesso documento del catalogo. */
  const categorie = Object.assign(Object.create(null),
    (o.categorie && typeof o.categorie === "object" ? o.categorie : null)
    || (win && win.BD_CATEGORIE && typeof win.BD_CATEGORIE === "object" ? win.BD_CATEGORIE : null)
    || null);
  const salvaDistretto = typeof o.salvaDistretto === "function" ? o.salvaDistretto : null;
  /* I conti si rifanno a ogni disegno: dopo un salvataggio il nome deve
   * sparire dai da-sistemare e comparire nel distretto scelto. */
  const calcola = () => datiCurve(sedute, Object.assign({}, o,
    vivo && vivo.length ? { catalogo: vivo } : null, { categorie: categorie }));
  const stato = {
    tab: "miglioro",
    /* Passo 99 — quante settimane guarda il grafico delle stime. */
    rm: "tutto",
    /* Passo 53 \u2014 lo stato delle tre schede: l'interruttore di \u00abDove?\u00bb, i
     * Dettagli chiusi di partenza, e i tasti della mappa (che restano quelli
     * del passo 52). */
    dove: "esercizio",
    dettagli: false,
    scheda: "",
    settimana: 0,
    modalita: "tutto",
    vista: "tutto",
    aperto: "",
    nomiAperti: false
  };

  const disegna = () => {
    const dati = calcola();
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
    let sotto = "Tre domande sui tuoi carichi, con i numeri del Logbook.";
    if (o.programma) {
      sotto = nomePulito(o.programma) + (o.settimana ? " \u00b7 settimana " + o.settimana : "") + " \u00b7 "
        + dati.conteggi.seduteConCarico + (dati.conteggi.seduteConCarico === 1 ? " seduta con carico" : " sedute con carico")
        + " nel Logbook";
    }
    colonna.appendChild(n(doc, "p", "v-testo", sotto));
    testa.appendChild(colonna);

    const tasti = n(doc, "div", "cf-azioni");
    const guidaBtn = n(doc, "button", "cf-btn", "Come funziona");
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
    contenitore.appendChild(n(doc, "p", "cf-riga-tab", RIGA_TAB[stato.tab] || ""));

    const guida = n(doc, "div", "cf-guida");
    guida.appendChild(n(doc, "b", "", "Come funziona questa pagina"));
    PANNELLO.forEach((voce) => {
      const p = n(doc, "p");
      p.appendChild(n(doc, "b", "", voce[0] + " \u2014 "));
      p.appendChild(doc.createTextNode(voce[1]));
      guida.appendChild(p);
    });
    contenitore.appendChild(guida);

    if (!dati.esercizi.length && stato.tab !== "faccio") {
      contenitore.appendChild(vuoto(doc, dati.conteggi.seriesenzaCarico
        ? "Nessun carico registrato: nel Logbook ci sono " + dati.conteggi.seriesenzaCarico
          + " serie senza peso, quindi non c'\u00e8 niente da disegnare. Appena scrivi i chili, la curva compare qui."
        : "Nessuna seduta nel Logbook: quando registri una seduta con i carichi, qui compare la curva."));
      sistemaDiva(doc);
      return dati;
    }

    if (stato.tab === "dove") contenitore.appendChild(linguettaDove(doc, dati, stato, disegna, salvaDistretto, categorie));
    else if (stato.tab === "faccio") contenitore.appendChild(linguettaFaccio(doc, dati, stato, o, disegna, salvaDistretto, categorie));
    else contenitore.appendChild(linguettaMiglioro(doc, dati, stato, disegna));
    sistemaDiva(doc);
    return dati;
  };

  const primo = disegna();
  /* Le categorie stanno nel documento del catalogo: se chi monta la pagina sa
   * come leggerle, le chiede una volta sola e poi ridisegna. Senza, valgono
   * quelle arrivate dall'opzione. */
  if (typeof o.caricaCategorie === "function") {
    let risposta = null;
    try {
      risposta = o.caricaCategorie();
    } catch (e) {
      risposta = null;
    }
    Promise.resolve(risposta).then((mappa) => {
      if (!mappa || typeof mappa !== "object") return;
      Object.assign(categorie, mappa);
      disegna();
    }, () => {});
  }
  return primo;
}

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

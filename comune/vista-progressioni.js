/* Barbell Diva B — la pagina «Progressioni» (passo 107, 21/12/2026).
 *
 * La struttura è quella della foto 13, con lo stile di Barbell Diva:
 *   1. LA LINEA DEI BLOCCHI in cima — un segmento per blocco, il nome dentro,
 *      sotto i mesi ricavati dalla data d'inizio, e il tratteggio sui confini;
 *   2. VOLUME SETTIMANALE E INTENSITÀ — le barre delle serie per settimana (lo
 *      stesso conto del Riepilogo volume, `contaSerieIntere`) e la linea
 *      dell'intensità, che qui si legge in RM: 6, 8, 10, 12 ripetizioni.
 *
 * Le tre cose che questa pagina NON fa, perché sono le tre regole del brief:
 *  - non c'è la percentuale del carico massimo da nessuna parte: né in pagina, né in
 *    legenda, né in un titolo, né nell'asse. L'intensità sono le ripetizioni;
 *  - non ci sono mesocicli con un nome inventato: i blocchi sono i programmi
 *    veri, e una riga in pagina dice che i nomi dei mesocicli non sono nel dato;
 *  - non c'è un secondo conto del volume: le settimane del blocco in corso
 *    escono identiche al Riepilogo volume perché è la stessa funzione sulle
 *    stesse righe.
 *
 * Una settimana senza ripetizioni interrompe la linea (due tratti, non uno che
 * scende a zero): lo decide `segmentiIntensita` in comune/progressioni-dati.js.
 *
 * Sotto, la libreria delle progressioni resta com'era: questa pagina si monta
 * sopra, in `#pv-vivo`, e non tocca i nodi della libreria.
 */

import {
  blocchiDellaLinea, segmentiIntensita, scalaCarico, scalaSerie, periodoDellaLinea,
  FRASE_MESOCICLI, FRASE_CARICO, FRASE_RM, SETTIMANE_BLOCCO
} from "./progressioni-dati.js";

const LARGHEZZA = 960;
const ALTEZZA = 330;
const MARGINE = { sopra: 16, sotto: 44, sinistra: 46, destra: 46 };

function n(doc, tag, classe, testo) {
  const e = doc.createElement(tag);
  if (classe) e.className = classe;
  if (testo != null) e.textContent = String(testo);
  return e;
}

/* Un nodo SVG. `attributi` sono già coppie nome/valore: nessun colore scritto a
 * mano, solo gettoni del tema (--purple, --pink, --testo…). */
function s(doc, tag, attributi, testo) {
  const e = doc.createElementNS("http://www.w3.org/2000/svg", tag);
  Object.keys(attributi || {}).forEach((k) => { e.setAttribute(k, String(attributi[k])); });
  if (testo != null) e.textContent = String(testo);
  return e;
}

function numeroScritto(valore) {
  const n2 = Number(valore);
  if (!Number.isFinite(n2)) return "\u2014";
  return String(Math.round(n2 * 10) / 10).replace(".", ",");
}

function due(n2) {
  return (n2 < 10 ? "0" : "") + n2;
}

/* ===========================================================================
 * 1. La linea dei blocchi.
 * =========================================================================== */

function cartaBlocchi(doc, dati) {
  const card = n(doc, "section", "pv-card pv-blocchi");
  card.setAttribute("data-linea-blocchi", "1");
  const testa = n(doc, "div", "pv-ch");
  testa.appendChild(n(doc, "h3", "", "Blocchi"));
  const quanti = dati.blocchi.length;
  testa.appendChild(n(doc, "span", "pv-ch-sotto", quanti === 1
    ? "1 blocco letto"
    : quanti + " blocchi letti"));
  card.appendChild(testa);

  const linea = n(doc, "div", "pv-linea");
  linea.setAttribute("role", "list");
  dati.blocchi.forEach((b, i) => {
    const pezzo = n(doc, "div", "pv-blocco" + (b.attivo ? " on" : ""));
    pezzo.setAttribute("role", "listitem");
    pezzo.setAttribute("data-blocco", b.id || b.nome);
    pezzo.setAttribute("data-settimane", String(b.settimane.length));
    pezzo.style.setProperty("flex", String(b.settimane.length) + " 1 0");
    const dentro = n(doc, "div", "pv-blocco-t");
    const nome = n(doc, "b", "", b.nome);
    nome.title = b.nome + " \u00b7 " + b.settimane.length
      + (b.settimane.length === 1 ? " settimana" : " settimane")
      + (b.attivo ? " \u00b7 blocco in corso" : " \u00b7 blocco chiuso");
    dentro.appendChild(nome);
    dentro.appendChild(n(doc, "span", "pv-blocco-stato", b.attivo ? "in corso" : "chiuso"));
    pezzo.appendChild(dentro);
    linea.appendChild(pezzo);
    /* Il trattino fra un blocco e l'altro: è il confine vero, quello che la
     * foto disegna come separatore fra i mesocicli. */
    if (i < dati.blocchi.length - 1) {
      const sep = n(doc, "div", "pv-sep");
      sep.setAttribute("data-separatore", "1");
      linea.appendChild(sep);
    }
  });
  card.appendChild(linea);

  /* I mesi, sotto i blocchi, ognuno dove comincia: la riga è una sola e le
   * etichette stanno alla colonna della loro prima settimana, così nessuna
   * finisce tagliata sul bordo del blocco. */
  const riga = n(doc, "div", "pv-mesi");
  riga.setAttribute("data-mesi", "1");
  const totale = Math.max(1, Number(dati.quanteSettimane) || 1);
  let ultima = null;
  dati.blocchi.forEach((b) => {
    if (!b.mesi.length) {
      const muto = n(doc, "span", "pv-mese muto", "data non registrata");
      muto.title = "Questo blocco non dichiara la data d'inizio: i mesi non si ricavano.";
      muto.style.setProperty("left", "calc(14px + (100% - 14px) * " + ((b.da - 1) / totale).toFixed(4) + ")");
      ultima = b.da - 1;
      riga.appendChild(muto);
      return;
    }
    b.mesi.forEach((m) => {
      /* Un mese che comincia a una settimana dal precedente non ci sta: la
       * sua etichetta si salta (l'altra dice già dove siamo), invece di
       * accavallarsi. */
      const colonna = b.da - 1 + m.da - 1;
      if (ultima != null && colonna - ultima < 3) return;
      ultima = colonna;
      const et = n(doc, "span", "pv-mese", m.mese + " '" + m.anno);
      et.setAttribute("data-mese", m.mese);
      et.setAttribute("data-da-settimana", String(b.da + m.da - 1));
      et.title = m.mese + " 20" + m.anno + " \u00b7 dalla settimana " + m.da + " di questo blocco";
      et.style.setProperty("left", "calc(14px + (100% - 14px) * " + (colonna / totale).toFixed(4) + ")");
      riga.appendChild(et);
    });
  });
  card.appendChild(riga);

  const nota = n(doc, "p", "pv-nota");
  nota.appendChild(n(doc, "b", "", "I blocchi sono quelli veri:"));
  nota.appendChild(doc.createTextNode(" " + FRASE_MESOCICLI));
  card.appendChild(nota);

  if (dati.fuori.length) {
    const fuori = n(doc, "p", "pv-nota");
    fuori.setAttribute("data-blocchi-fuori", String(dati.fuori.length));
    fuori.appendChild(n(doc, "b", "", "Fuori dalla linea:"));
    fuori.appendChild(doc.createTextNode(" " + dati.fuori.map((f) => f.nome + " (" + f.motivo + ")").join(" \u00b7 ")));
    card.appendChild(fuori);
  }
  return card;
}

/* ===========================================================================
 * 2. Il grafico: barre del volume, linea dell'intensità.
 * =========================================================================== */

function grafico(doc, dati) {
  const settimane = dati.settimane;
  const quante = settimane.length;
  const larghezza = LARGHEZZA;
  const altezza = ALTEZZA;
  const base = altezza - MARGINE.sotto;
  const cima = MARGINE.sopra;
  const piano = base - cima;
  const sinistra = MARGINE.sinistra;
  const destra = larghezza - MARGINE.destra;
  const largaColonna = quante ? (destra - sinistra) / quante : 0;

  const volume = scalaSerie(settimane.map((x) => x.serie));
  const intensita = scalaCarico(settimane.map((x) => x.kg));
  const massimoSerie = volume.massimo || 1;

  const svg = s(doc, "svg", {
    viewBox: "0 0 " + larghezza + " " + altezza,
    class: "pv-svg",
    role: "img",
    "aria-label": "Volume settimanale in serie e intensità in ripetizioni, settimana per settimana"
  });

  /* Le linee guida del volume, da sinistra a destra. */
  volume.tacche.forEach((t) => {
    const y = base - (t / massimoSerie) * piano;
    svg.appendChild(s(doc, "line", {
      x1: sinistra, x2: destra, y1: y, y2: y,
      stroke: "var(--linea)", "stroke-width": t === 0 ? 1.2 : 0.7,
      "stroke-dasharray": t === 0 ? "0" : "3 5", opacity: t === 0 ? 0.9 : 0.5
    }));
    const et = s(doc, "text", {
      x: sinistra - 8, y: y + 4, "text-anchor": "end", class: "pv-asse-num",
      "data-asse": "serie", "data-valore": String(t)
    }, String(t));
    svg.appendChild(et);
  });

  /* La linea dell'intensità vive in una fascia dentro il grafico (dal 10% al
   * 90% dell'altezza): il suo punto più basso non si appoggia sulla riga dello
   * zero delle serie, che è un'altra grandezza. L'asse è quello dei chili:
   * più carico, più in alto. */
  const yCarico = (kg) => cima + piano * (0.10 + 0.80 * ((intensita.max - kg) / (intensita.max - intensita.min)));

  /* Le tacche dell'intensità a destra: chili. Se l'asse non ha valori, resta
   * muto. */
  intensita.tacche.forEach((t) => {
    const y = yCarico(t);
    svg.appendChild(s(doc, "line", {
      x1: destra, x2: destra + 6, y1: y, y2: y,
      stroke: "var(--lav)", "stroke-width": 1, opacity: 0.6
    }));
    svg.appendChild(s(doc, "text", {
      x: destra + 10, y: y + 4, "text-anchor": "start", class: "pv-asse-num rm",
      "data-asse": "kg", "data-valore": String(t)
    }, String(t)));
  });

  /* I separatori fra i blocchi: tratteggio verticale sul confine. */
  dati.blocchi.forEach((b, i) => {
    if (i === 0) return;
    const x = sinistra + (b.da - 1) * largaColonna;
    svg.appendChild(s(doc, "line", {
      x1: x, x2: x, y1: cima - 4, y2: base, class: "pv-divisore",
      "data-divisore": "1", stroke: "var(--lav)", "stroke-width": 1,
      "stroke-dasharray": "4 4", opacity: 0.55
    }));
  });

  /* Le barre: una per settimana, con il numero sotto. */
  const largaBarra = Math.max(4, Math.min(26, largaColonna * 0.46));
  settimane.forEach((sett, i) => {
    const centro = sinistra + largaColonna * (i + 0.5);
    const gruppo = s(doc, "g", { "data-col": String(i + 1) });
    const h = (sett.serie / massimoSerie) * piano;
    const barra = s(doc, "rect", {
      x: centro - largaBarra / 2, y: base - h, width: largaBarra, height: Math.max(0, h),
      rx: 3, class: "pv-barra", "data-barra": String(sett.serie),
      fill: "var(--pink)", opacity: sett.serie > 0 ? 0.92 : 0
    });
    const titolo = s(doc, "title", {}, "Settimana " + due(sett.numero) + ": "
      + sett.serie + (sett.serie === 1 ? " serie" : " serie")
      + (sett.kg != null ? " \u00b7 " + numeroScritto(sett.kg) + " kg di carico medio" : " \u00b7 carichi non registrati"));
    barra.appendChild(titolo);
    gruppo.appendChild(barra);
    gruppo.appendChild(s(doc, "text", {
      x: centro, y: base + 17, "text-anchor": "middle", class: "pv-asse-num",
      "data-etichetta-settimana": String(sett.numero)
    }, due(sett.numero)));
    svg.appendChild(gruppo);
  });

  /* La linea dell'intensità: un tratto per ogni segmento continuo. Un buco nei
   * dati fa due tratti, non una discesa a zero. */
  const segmenti = segmentiIntensita(settimane);
  const yDi = yCarico;
  segmenti.forEach((segmento, indice) => {
    const punti = segmento.map((p) => {
      const centro = sinistra + largaColonna * (p.numero - 0.5);
      return centro.toFixed(2) + "," + yDi(p.kg).toFixed(2);
    });
    if (punti.length > 1) {
      svg.appendChild(s(doc, "polyline", {
        points: punti.join(" "), fill: "none", stroke: "var(--lav)",
        "stroke-width": 2.4, "stroke-linejoin": "round", "stroke-linecap": "round",
        class: "pv-tratta", "data-linea": String(indice + 1)
      }));
    }
    segmento.forEach((p) => {
      const centro = sinistra + largaColonna * (p.numero - 0.5);
      const punto = s(doc, "circle", {
        cx: centro, cy: yDi(p.kg), r: 3.1, fill: "var(--lav)", class: "pv-punto",
        "data-punto": String(p.numero)
      });
      punto.appendChild(s(doc, "title", {}, "Settimana " + due(p.numero) + ": " + numeroScritto(p.kg) + " kg di carico medio"));
      svg.appendChild(punto);
    });
  });

  /* Le due didascalie degli assi. */
  svg.appendChild(s(doc, "text", { x: sinistra, y: cima - 6, class: "pv-asse-tit" }, "Serie"));
  svg.appendChild(s(doc, "text", {
    x: destra, y: cima - 6, "text-anchor": "end", class: "pv-asse-tit"
  }, "Intensit\u00e0 (kg)"));
  svg.appendChild(s(doc, "text", {
    x: (sinistra + destra) / 2, y: altezza - 6, "text-anchor": "middle", class: "pv-asse-tit"
  }, "Settimane"));
  return svg;
}

function legenda(doc) {
  const riga = n(doc, "div", "pv-legenda");
  riga.setAttribute("data-legenda", "1");
  const v = n(doc, "span", "pv-leg-voce");
  const quad = n(doc, "i", "pv-leg-quad");
  v.appendChild(quad);
  v.appendChild(doc.createTextNode("Volume (serie)"));
  riga.appendChild(v);
  const i = n(doc, "span", "pv-leg-voce");
  const tratto = n(doc, "i", "pv-leg-linea");
  i.appendChild(tratto);
  i.appendChild(doc.createTextNode("Intensit\u00e0 (kg per serie)"));
  riga.appendChild(i);
  return riga;
}

function cartaGrafico(doc, dati) {
  const card = n(doc, "section", "pv-card pv-grafico");
  card.setAttribute("data-grafico-progressioni", "1");
  const testa = n(doc, "div", "pv-ch");
  const t = n(doc, "div");
  t.appendChild(n(doc, "h3", "", "Volume settimanale e intensit\u00e0"));
  t.appendChild(n(doc, "span", "pv-ch-sotto",
    "Il volume sono le serie intere del Riepilogo volume; l'intensit\u00e0 sono i chili delle sedute"));
  testa.appendChild(t);
  const somma = Number(dati.totaleSerie) || 0;
  testa.appendChild(n(doc, "span", "pv-tot", somma + (somma === 1 ? " serie in tutto" : " serie in tutto")));
  card.appendChild(testa);

  card.appendChild(grafico(doc, dati));
  card.appendChild(legenda(doc));

  /* La prescrizione: le ripetizioni restano il contesto, non la linea. */
  const attivo = dati.attivo;
  if (attivo && attivo.settimaneConRm) {
    const contesto = n(doc, "p", "pv-contesto-rm");
    contesto.setAttribute("data-prescrizione-rm", String(attivo.settimaneConRm));
    contesto.appendChild(n(doc, "b", "", "Prescrizione della scheda, " + (attivo.attivo ? "blocco in corso" : "blocco") + ": "));
    const valori = attivo.settimane
      .filter((s) => s.rm != null)
      .map((s) => "S" + s.numero + " " + s.rm + " RM")
      .join(" \u00b7 ");
    contesto.appendChild(doc.createTextNode(valori + "."));
    card.appendChild(contesto);
  }

  /* Le due regole che rendono leggibili i numeri, scritte dove si guardano. */
  const notaCarico = n(doc, "p", "pv-nota");
  notaCarico.setAttribute("data-piede", "carico");
  notaCarico.appendChild(n(doc, "b", "", "L'intensit\u00e0 \u00e8 il carico:"));
  notaCarico.appendChild(doc.createTextNode(" " + FRASE_CARICO));
  card.appendChild(notaCarico);

  const notaRm = n(doc, "p", "pv-nota");
  notaRm.setAttribute("data-piede", "rm");
  notaRm.appendChild(n(doc, "b", "", "Le ripetizioni sono la prescrizione, non l\u2019intensit\u00e0:"));
  notaRm.appendChild(doc.createTextNode(" " + FRASE_RM));
  card.appendChild(notaRm);

  const notaVolume = n(doc, "p", "pv-nota");
  notaVolume.setAttribute("data-piede", "serie-intere");
  notaVolume.appendChild(n(doc, "b", "", "Il volume sono le serie:"));
  notaVolume.appendChild(doc.createTextNode(" una serie conta una volta, intera, sul distretto principale dell'esercizio \u2014 lo stesso conto del Riepilogo volume, non un secondo conto."));
  card.appendChild(notaVolume);

  /* Il secchio dichiarato: le serie di esercizi senza un gruppo riconosciuto.
   * Entrano nella barra della settimana (mai una settimana a zero quando c'è
   * lavoro), non in un distretto. Qui la pagina dice quante sono e di chi. */
  if (dati.nonRiconosciuto && dati.nonRiconosciuto.serie > 0) {
    const notaIgnoto = n(doc, "p", "pv-nota");
    notaIgnoto.setAttribute("data-non-riconosciuto", String(dati.nonRiconosciuto.serie));
    notaIgnoto.appendChild(n(doc, "b", "", "Serie senza gruppo riconosciuto: " + dati.nonRiconosciuto.serie + "."));
    notaIgnoto.appendChild(doc.createTextNode(" Sono esercizi che la scheda non sa attribuire a un distretto ("
      + dati.nonRiconosciuto.esercizi.join(", ")
      + "): contano nella settimana e nel totale, in un distretto no, perché il gruppo non si inventa."));
    card.appendChild(notaIgnoto);
  }

  const buchi = dati.settimane.filter((x) => x.kg == null).length;
  if (buchi) {
    const nota = n(doc, "p", "pv-nota");
    nota.setAttribute("data-settimane-senza-carico", String(buchi));
    /* Passo 108 — Alice: «le sedute si registrano solo dal telefono», quindi se
     * i chili non arrivano la linea è vuota perché manca il DATO, non perché il
     * conto sbaglia. Con TUTTE le settimane senza carico lo si dice così. */
    nota.textContent = buchi === dati.settimane.length
      ? "Nessuna seduta registrata dal telefono: i carichi arrivano solo dalle sedute salvate sul telefono, quindi l'intensit\u00e0 resta vuota finché il ponte non le porta qui."
      : (buchi === 1
        ? "Una settimana non ha carichi registrati: la linea si interrompe l\u00ec, non scende a zero."
        : buchi + " settimane non hanno carichi registrati: la linea si interrompe l\u00ec, non scende a zero.");
    card.appendChild(nota);
  }
  return card;
}

/* ===========================================================================
 * La pagina.
 * =========================================================================== */

/* Entra il contenitore `#pv-vivo` e l'elenco dei gruppi (un blocco per
 * programma: nome, data d'inizio, durata dichiarata, schede, e `attivo` sul
 * programma in corso). Esce quello che ha disegnato, per chi vuole contarlo. */
export function renderProgressioni(doc, contenitore, gruppi, opzioni) {
  if (!doc || !contenitore) return null;
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const dati = blocchiDellaLinea(gruppi, {
    blocchiMassimi: o.blocchiMassimi,
    settimaneMassime: o.settimaneMassime,
    esercizi: o.esercizi,
    /* I carichi vengono dalle sedute del Logbook, le stesse che la pagina ha
     * già letto per il volume: nessuna lettura nuova. */
    sedute: Array.isArray(o.sedute) ? o.sedute : []
  });
  const programma = String(o.programma == null ? "" : o.programma).trim();
  const corrente = Number.isFinite(Number(o.settimanaCorrente)) && Number(o.settimanaCorrente) > 0
    ? Number(o.settimanaCorrente) : null;
  const periodo = periodoDellaLinea(dati.blocchi);

  contenitore.textContent = "";
  const wrap = n(doc, "div", "pv-wrap");

  const testa = n(doc, "header", "pv-testa");
  const colonna = n(doc, "div");
  colonna.appendChild(n(doc, "div", "v-occhiello", "Programmi \u00b7 Progressioni"));
  const titolo = n(doc, "h2");
  titolo.appendChild(doc.createTextNode("Come "));
  titolo.appendChild(n(doc, "i", "", "sale"));
  titolo.appendChild(doc.createTextNode(" il blocco"));
  colonna.appendChild(titolo);
  colonna.appendChild(n(doc, "p", "v-testo",
    "Le settimane del blocco, una accanto all\u2019altra: quante serie prescrive e con quanto carico le hai fatte \u2014 il volume e l\u2019intensit\u00e0 che stai facendo."));
  const dove = n(doc, "div", "pv-contesto");
  dove.appendChild(n(doc, "span", "", programma ? "Programma \u00ab" + programma + "\u00bb" : "Nessun programma letto"));
  dove.appendChild(n(doc, "span", "pv-viso", "\u00b7"));
  dove.appendChild(n(doc, "span", "", dati.blocchi.length
    ? (dati.blocchi.length === 1 ? "1 blocco sulla linea" : dati.blocchi.length + " blocchi sulla linea")
    : "nessun blocco da mettere sulla linea"));
  if (periodo) {
    dove.appendChild(n(doc, "span", "pv-viso", "\u00b7"));
    dove.appendChild(n(doc, "span", "", periodo.da + " \u2192 " + periodo.a));
  }
  if (corrente) {
    dove.appendChild(n(doc, "span", "pv-viso", "\u00b7"));
    dove.appendChild(n(doc, "span", "", "Settimana " + corrente + " del blocco in corso"));
  }
  colonna.appendChild(dove);
  testa.appendChild(colonna);
  wrap.appendChild(testa);

  if (!dati.blocchi.length) {
    const vuoto = n(doc, "p", "pv-vuoto");
    vuoto.setAttribute("data-pagina-vuota", "1");
    vuoto.textContent = dati.fuori.length
      ? "Nessun blocco da disegnare: " + dati.fuori.map((f) => f.nome + " (" + f.motivo + ")").join(" \u00b7 ") + "."
      : "Nessun programma letto: senza un blocco non ci sono settimane da contare, e la pagina non le inventa.";
    wrap.appendChild(vuoto);
    contenitore.appendChild(wrap);
    return dati;
  }

  wrap.appendChild(cartaBlocchi(doc, dati));
  wrap.appendChild(cartaGrafico(doc, dati));

  const nota = n(doc, "p", "pv-piede");
  nota.setAttribute("data-conteggio", String(dati.quanteSettimane));
  nota.textContent = "Ogni blocco si legge su " + SETTIMANE_BLOCCO
    + " settimane al massimo, le stesse S1\u2013S8 del Riepilogo volume: "
    + dati.quanteSettimane + (dati.quanteSettimane === 1 ? " settimana in tutto" : " settimane in tutto") + ".";
  wrap.appendChild(nota);

  contenitore.appendChild(wrap);
  return dati;
}

/* Barbell Diva B — la tab «Misure & plicometria» nella forma della foto 04.
 *
 * PASSO 105 (15/12/2026). La foto (mockup-16/04-misure-plicometria.png) ha:
 *   - in testa il titolo e, a destra, il selettore della data con le due frecce;
 *   - a sinistra due tabelle: MISURE CIRCONFERENZIALI (distretto | valore (cm) |
 *     delta | tendenza | data) e PLICOMETRIA (piega | valore (mm) | delta |
 *     data), con in fondo la riga evidenziata della somma;
 *   - a destra una carta con le due sagome, FRONTE e DIETRO, e i distretti
 *     accesi;
 *   - in fondo la riga che dice a cosa si riferiscono i delta.
 * Questa pagina fa le stesse quattro cose, con i numeri veri dell'archivio
 * della tab (telefono + PC + importati) e i colori e i font di Barbell Diva.
 *
 * LA SAGOMA NON È MUTA (la richiesta della foto, portata fino in fondo): le
 * figure sono quelle di `comune/sagoma/` (le stesse di Specializzazione e
 * Riepilogo volume) e accendono i distretti che in QUELLA rilevazione hanno una
 * misura. Il disegno ha gruppi muscolari, non metri da sarta: per vita,
 * fianchi, coscia e polpaccio il pezzo acceso è quello più vicino, e i
 * distretti senza pezzo (collo, braccia, avambraccio, polso, caviglia) restano
 * in tabella con la loro riga — la legenda lo dice, non si accende il muscolo
 * sbagliato.
 *
 * PASSO 127 (22/12/2026, le quattro cose di Alice):
 *  1. LE RIGHE SONO QUELLE CHE SI MISURANO. «Braccio rilassato» e «Braccio
 *     contratto» hanno la loro riga (prima c'erano solo Braccio DX/SX, sempre
 *     col trattino), e così avambraccio, coscia, polpaccio: una riga sola per
 *     misura, col nome della misura, perché il telefono la registra senza lato.
 *  2. LE RIGHE VUOTE NON SI MOSTRANO. Una riga senza NESSUN valore in tutto lo
 *     storico non sta in tabella (il filtro è `distrettiPresenti`, che guarda
 *     tutte le rilevazioni, non solo quella scelta): una misura che c'è a marzo
 *     e manca oggi resta, col trattino di oggi.
 *  3. LE ZONE DELLA SAGOMA SI CLICCANO. Un clic (o Tab + Invio) su una zona
 *     accesa seleziona la riga della tabella che le corrisponde, la evidenzia e
 *     la porta in vista; la zona resta segnata. Solo le zone che hanno una
 *     misura in quella rilevazione sono cliccabili: una zona spenta non è un
 *     bottone finto, e i distretti senza pezzo nel disegno (collo, braccia,
 *     avambraccio, polso, caviglia) non diventano bottoni.
 *  4. IL BLOCCO «REGISTRA / IMPORTA / STORICO» NON C'È PIÙ. I dati arrivano dal
 *     telefono e questa vista li mostra: la pagina non ha più il modulo sotto.
 *
 * I conti stanno in `comune/misure-rilevazioni.js`: qui c'è solo il disegno.
 * Lo stato arriva dall'archivio della pagina (`window.BDM`, lo script della
 * tab), quindi non c'è nessuna lettura nuova.
 */

import { figura, accendi } from "./sagoma-corpo.js";
import {
  PLICHE,
  PLICHE_FOTO,
  TITOLO_SOMMA,
  sommaQuattro,
  deltaSommaQuattro,
  rilevazioni,
  deltaCirc,
  serieTendenza,
  medianaPlica,
  sommaPliche,
  distrettiAccesi,
  distrettiPresenti,
  distrettiSenzaForma,
  righeDiForma,
  dataGiorno,
  dataLunga,
  testoNumero
} from "./misure-rilevazioni.js";

const TRATTINO = "\u2014";

function n(doc, tag, classe, testo) {
  const e = doc.createElement(tag);
  if (classe) e.className = classe;
  if (testo != null) e.textContent = String(testo);
  return e;
}

function svg(doc, tag, classe) {
  const e = doc.createElementNS("http://www.w3.org/2000/svg", tag);
  if (classe) e.setAttribute("class", classe);
  return e;
}

/* «-0,2» con la freccia: il colore lo dà la classe (su/giu/pari). */
function cellaDelta(doc, delta, verso) {
  const td = n(doc, "td", "mv-delta " + (verso || ""));
  if (delta == null) {
    td.textContent = TRATTINO;
    td.setAttribute("aria-label", "nessun confronto con la rilevazione precedente");
    return td;
  }
  const segno = delta > 0 ? "+" : delta < 0 ? "\u2212" : "";
  td.appendChild(n(doc, "span", "mv-d-val", segno + testoNumero(Math.abs(delta))));
  td.appendChild(n(doc, "span", "mv-d-freccia", verso === "su" ? "\u2191" : verso === "giu" ? "\u2193" : "\u2014"));
  return td;
}

/* La mini-linea delle ultime rilevazioni. Da due punti in su; con un punto
 * solo resta il trattino (una linea a un punto sarebbe una bugia). */
function cellaTendenza(doc, punti) {
  const td = n(doc, "td", "mv-tend");
  if (!punti || punti.length < 2) {
    td.textContent = TRATTINO;
    td.setAttribute("data-punti", String((punti || []).length));
    return td;
  }
  const W = 66;
  const H = 20;
  const pad = 3;
  const valori = punti.map((p) => p.valore);
  const mn = Math.min.apply(null, valori);
  const mx = Math.max.apply(null, valori);
  const X = (i) => pad + (i * (W - 2 * pad)) / (punti.length - 1);
  const Y = (v) => (mx === mn ? H / 2 : pad + (H - 2 * pad) * (1 - (v - mn) / (mx - mn)));
  const s = svg(doc, "svg", "mv-spark");
  s.setAttribute("viewBox", "0 0 " + W + " " + H);
  s.setAttribute("width", String(W));
  s.setAttribute("height", String(H));
  s.setAttribute("role", "img");
  s.setAttribute("data-tendenza", "1");
  s.setAttribute("data-punti", String(punti.length));
  s.setAttribute("aria-label",
    "tendenza su " + punti.length + " rilevazioni, dal " + dataGiorno(punti[0].data) +
    " al " + dataGiorno(punti[punti.length - 1].data));
  const linea = svg(doc, "polyline");
  linea.setAttribute("points", punti.map((p, i) => X(i).toFixed(1) + "," + Y(p.valore).toFixed(1)).join(" "));
  linea.setAttribute("fill", "none");
  linea.setAttribute("stroke", "var(--lav)");
  linea.setAttribute("stroke-width", "1.4");
  linea.setAttribute("stroke-linejoin", "round");
  linea.setAttribute("stroke-linecap", "round");
  s.appendChild(linea);
  punti.forEach((p, i) => {
    const c = svg(doc, "circle");
    const ultimo = i === punti.length - 1;
    c.setAttribute("cx", X(i).toFixed(1));
    c.setAttribute("cy", Y(p.valore).toFixed(1));
    c.setAttribute("r", ultimo ? "2.6" : "1.7");
    c.setAttribute("fill", ultimo ? "var(--pink)" : "var(--lav)");
    s.appendChild(c);
  });
  td.appendChild(s);
  return td;
}

/* Il pallino davanti al nome: stesso colore del delta (rosa sale, verde
 * scende), muto quando non c'è un confronto. */
function pallino(doc, verso) {
  const i = n(doc, "i", "mv-pallino " + (verso || ""));
  i.setAttribute("aria-hidden", "true");
  return i;
}

/* La testata: il titolo e il selettore della data con le due frecce. */
function testata(doc, elenco, scelta, o) {
  const t = n(doc, "div", "mv-testa");
  const h = n(doc, "h2", "mv-tit");
  h.appendChild(n(doc, "span", "", "Misure "));
  h.appendChild(n(doc, "i", "", "& plicometria"));
  const primaColonna = n(doc, "div", "mv-testa-sx");
  primaColonna.appendChild(h);
  if (elenco.length) {
    const da = dataGiorno(elenco[0].data);
    const a = dataGiorno(elenco[elenco.length - 1].data);
    primaColonna.appendChild(n(doc, "span", "mv-sotto",
      elenco.length + (elenco.length === 1 ? " rilevazione" : " rilevazioni") + " · dal " + da + " al " + a));
  } else {
    primaColonna.appendChild(n(doc, "span", "mv-sotto", "nessuna rilevazione in archivio"));
  }
  t.appendChild(primaColonna);

  const box = n(doc, "div", "mv-data");
  box.setAttribute("data-selettore-data", "1");
  if (!elenco.length) {
    box.appendChild(n(doc, "span", "mv-data-vuota", "nessuna data"));
    t.appendChild(box);
    return t;
  }
  const indietro = n(doc, "button", "mv-freccia", "\u2039");
  indietro.type = "button";
  indietro.setAttribute("data-data-prev", "1");
  indietro.setAttribute("aria-label", "rilevazione precedente");
  indietro.disabled = scelta <= 0;
  indietro.onclick = () => { if (scelta > 0 && o.onScegli) o.onScegli(scelta - 1); };

  const pillola = n(doc, "span", "mv-pillola");
  pillola.appendChild(n(doc, "span", "mv-pill-ico", "\u25a6"));
  const sel = doc.createElement("select");
  sel.className = "mv-sel";
  sel.setAttribute("data-data-scelta", "1");
  sel.setAttribute("aria-label", "data della rilevazione");
  elenco.forEach((s, i) => {
    const op = doc.createElement("option");
    op.value = s.data;
    op.textContent = dataLunga(s.data);
    if (i === scelta) op.selected = true;
    sel.appendChild(op);
  });
  sel.onchange = () => {
    const i = elenco.findIndex((s) => s.data === sel.value);
    if (i >= 0 && o.onScegli) o.onScegli(i);
  };
  pillola.appendChild(sel);

  const avanti = n(doc, "button", "mv-freccia", "\u203a");
  avanti.type = "button";
  avanti.setAttribute("data-data-next", "1");
  avanti.setAttribute("aria-label", "rilevazione successiva");
  avanti.disabled = scelta >= elenco.length - 1;
  avanti.onclick = () => { if (scelta < elenco.length - 1 && o.onScegli) o.onScegli(scelta + 1); };

  box.appendChild(indietro);
  box.appendChild(pillola);
  box.appendChild(avanti);
  t.appendChild(box);
  return t;
}

/* La card di una tabella: intestazione, tabella, piede. */
function card(doc, chiave, titolo, sottotitolo) {
  const c = n(doc, "div", "rv-card mv-card");
  c.setAttribute("data-blocco", chiave);
  const ch = n(doc, "div", "mv-ch");
  const t = n(doc, "div", "mv-ch-t");
  t.appendChild(n(doc, "h3", "mv-h3", titolo));
  if (sottotitolo) t.appendChild(n(doc, "span", "mv-ch-sotto", sottotitolo));
  ch.appendChild(t);
  c.appendChild(ch);
  return c;
}

/* La tabella con le larghezze dichiarate: senza, l'intestazione e i numeri
 * scivolano l'uno rispetto all'altro (colonne automatiche). */
function tabella(doc, chiave, colonne) {
  const tab = doc.createElement("table");
  tab.className = "mv-tab";
  tab.setAttribute("data-tabella", chiave);
  const gruppo = doc.createElement("colgroup");
  colonne.forEach((c) => {
    const col = doc.createElement("col");
    if (c.larghezza) col.style.width = c.larghezza + "px";
    gruppo.appendChild(col);
  });
  tab.appendChild(gruppo);
  const thead = doc.createElement("thead");
  const tr = doc.createElement("tr");
  colonne.forEach((c) => tr.appendChild(n(doc, "th", c.classe || "", c.testo)));
  thead.appendChild(tr);
  tab.appendChild(thead);
  const tbody = doc.createElement("tbody");
  tab.appendChild(tbody);
  return { tab, tbody };
}

/* ---------- blocco 1: le misure circonferenziali ------------------------- */
function bloccoCirconferenze(doc, elenco, scelta, righe) {
  const c = card(doc, "circonferenze", "Misure circonferenziali", "cm");
  if (!elenco.length) {
    c.appendChild(n(doc, "p", "mv-vuoto",
      "Nessuna rilevazione in archivio. Le misure arrivano dal telefono (Corpo \u203a Misure)."));
    return c;
  }
  if (!righe.length) {
    /* Ci sono rilevazioni ma senza circonferenze (solo pliche): la tabella non
     * si disegna con righe di trattini, si dice che è vuota. */
    c.appendChild(n(doc, "p", "mv-vuoto",
      "Le rilevazioni in archivio non hanno circonferenze: la tabella resta vuota invece di mostrare righe di trattini."));
    return c;
  }
  const { tab, tbody } = tabella(doc, "circonferenze", [
    { testo: "Distretto" },
    { testo: "Valore (cm)", classe: "mv-num", larghezza: 96 },
    { testo: "Delta", classe: "mv-num", larghezza: 100 },
    { testo: "Tendenza", larghezza: 84 },
    { testo: "Data", classe: "mv-num", larghezza: 96 }
  ]);
  /* Passo 127 — le righe sono quelle che hanno almeno un valore in tutto lo
   * storico (`righe` arriva da `distrettiPresenti`): «Braccio rilassato» e
   * «Braccio contratto» hanno la loro riga coi numeri veri, e le righe che non
   * hanno mai un dato non stanno in tabella. Nella data scelta una riga può
   * comunque essere un trattino: la misura c'è nello storico, non quel giorno. */
  righe.forEach((d) => {
    const r = deltaCirc(elenco, scelta, d.chiave);
    const tr = doc.createElement("tr");
    tr.setAttribute("data-distretto", d.chiave);
    /* La forma serve al clic sulla sagoma: la zona sa quale riga portare in
     * vista. Un distretto senza pezzo nel disegno non ha `data-forma`. */
    if (d.forma) tr.setAttribute("data-forma", d.forma);
    const nome = n(doc, "td", "mv-nome");
    nome.appendChild(pallino(doc, r.verso));
    nome.appendChild(n(doc, "span", "mv-nome-t", d.nome));
    tr.appendChild(nome);
    const val = n(doc, "td", "mv-val", testoNumero(r.valore));
    if (r.valore == null) {
      val.classList.add("vuoto");
      val.title = "nessuna misura di " + d.nome + " in questa rilevazione";
    }
    tr.appendChild(val);
    tr.appendChild(cellaDelta(doc, r.delta, r.verso));
    tr.appendChild(cellaTendenza(doc, serieTendenza(elenco, scelta, d.chiave)));
    tr.appendChild(n(doc, "td", "mv-data-cella", dataGiorno(elenco[scelta].data)));
    tbody.appendChild(tr);
  });
  c.appendChild(tab);
  c.appendChild(n(doc, "p", "mv-piede-blocco",
    "Il delta è la differenza con la rilevazione precedente; la tendenza sono le ultime rilevazioni che hanno quel distretto. " +
    "Le misure che il telefono registra senza lato (braccio rilassato e contratto, avambraccio, coscia, polpaccio) hanno una riga sola, col nome della misura. " +
    "Una misura che non compare in nessuna rilevazione non ha una riga: la tabella mostra solo quello che è stato misurato."));
  return c;
}

/* ---------- blocco 2: la plicometria (le quattro pieghe della foto, passo 117) ---------- */
function bloccoPlicometria(doc, elenco, scelta) {
  const c = card(doc, "plicometria", "Plicometria", "mm \u00b7 quattro pieghe");
  if (!elenco.length) {
    c.appendChild(n(doc, "p", "mv-vuoto",
      "Nessuna rilevazione in archivio. Le pieghe arrivano dal telefono (Corpo \u203a Pliche)."));
    return c;
  }
  const sess = elenco[scelta];
  const { tab, tbody } = tabella(doc, "plicometria", [
    { testo: "Piega cutanea" },
    { testo: "Valore (mm)", classe: "mv-num", larghezza: 96 },
    { testo: "Delta", classe: "mv-num", larghezza: 100 },
    { testo: "Data", classe: "mv-num", larghezza: 96 }
  ]);
  let quante = 0;
  PLICHE_FOTO.forEach((p) => {
    const ora = medianaPlica(sess, p.chiave);
    if (ora != null) quante += 1;
    const prima = scelta > 0 ? medianaPlica(elenco[scelta - 1], p.chiave) : null;
    let delta = null;
    let verso = null;
    if (ora != null && prima != null) {
      delta = Math.round((ora - prima) * 10) / 10;
      verso = delta > 0.049 ? "su" : delta < -0.049 ? "giu" : "pari";
    }
    const tr = doc.createElement("tr");
    tr.setAttribute("data-piega", p.chiave);
    const nome = n(doc, "td", "mv-nome");
    nome.appendChild(pallino(doc, verso));
    nome.appendChild(n(doc, "span", "mv-nome-t", p.nome));
    tr.appendChild(nome);
    const val = n(doc, "td", "mv-val", testoNumero(ora));
    if (ora == null) val.classList.add("vuoto");
    tr.appendChild(val);
    tr.appendChild(cellaDelta(doc, delta, verso));
    tr.appendChild(n(doc, "td", "mv-data-cella", dataGiorno(sess.data)));
    tbody.appendChild(tr);
  });
  /* La riga evidenziata: la somma delle QUATTRO pieghe della foto. */
  const somma = sommaQuattro(sess);
  const dSomma = deltaSommaQuattro(elenco, scelta);
  const trs = doc.createElement("tr");
  trs.className = "mv-somma";
  trs.setAttribute("data-somma", "1");
  const cellaNome = n(doc, "td", "mv-nome");
  cellaNome.appendChild(n(doc, "span", "mv-nome-t", TITOLO_SOMMA.toUpperCase()));
  if (somma && !somma.completo) {
    cellaNome.appendChild(n(doc, "em", "mv-somma-parziale", somma.quanti + " siti su " + PLICHE_FOTO.length));
  }
  trs.appendChild(cellaNome);
  const cellaSomma = n(doc, "td", "mv-val", somma ? testoNumero(somma.somma) : TRATTINO);
  if (!somma) cellaSomma.classList.add("vuoto");
  trs.appendChild(cellaSomma);
  trs.appendChild(cellaDelta(doc, dSomma.delta, dSomma.verso));
  trs.appendChild(n(doc, "td", "mv-data-cella", dataGiorno(sess.data)));
  tbody.appendChild(trs);
  c.appendChild(tab);
  /* Le altre tre pieghe del telefono: ci sono in archivio, la foto ne mostra
   * quattro. Si nominano col loro valore, e la somma a 7 resta dichiarata. */
  const altre = PLICHE.filter((p) => !PLICHE_FOTO.some((f) => f.chiave === p.chiave));
  const presenti = altre.map((p) => ({ nome: p.nome, valore: medianaPlica(sess, p.chiave) })).filter((x) => x.valore != null);
  const sette = sommaPliche(sess);
  let piede = quante
    ? "La somma \u00e8 delle quattro pieghe della foto (pettorale, addominale, coscia, tricipite); il delta confronta due somme complete."
    : "Questa rilevazione non ha le pieghe della foto: le righe restano con il trattino, la somma non si inventa.";
  if (presenti.length) {
    piede += " Il telefono registra anche " + presenti.map((x) => x.nome.toLowerCase() + " " + testoNumero(x.valore)).join(", ") +
      (sette && sette.completo ? " (somma delle 7 = " + testoNumero(sette.somma) + " mm)." : ".");
  }
  c.appendChild(n(doc, "p", "mv-piede-blocco", piede));
  return c;
}

/* ---------- blocco 3: le due sagome, con i distretti accesi -------------- */
function bloccoSagoma(doc, sess, o) {
  const opz = o && typeof o === "object" ? o : {};
  const c = n(doc, "div", "rv-card mv-card mv-card-sagoma");
  c.setAttribute("data-blocco", "sagoma");
  const ch = n(doc, "div", "mv-ch");
  ch.appendChild(n(doc, "h3", "mv-h3", "Sul corpo"));
  ch.appendChild(n(doc, "span", "mv-ch-sotto", sess ? dataLunga(sess.data) : "nessuna rilevazione"));
  c.appendChild(ch);

  /* Passo 127 — le zone si cliccano. `apribile` esiste solo se chi disegna sa
   * cosa fare del clic (`o.seleziona`): senza, la figura resta quella di prima
   * — nessun bottone finto. `accendi` accende solo le zone con una misura in
   * questa rilevazione e solo quelle entrano nel giro del Tab: una zona spenta
   * non è un tasto, un distretto senza pezzo nel disegno non è una zona. */
  const cliccabile = typeof opz.seleziona === "function";
  const tela = n(doc, "div", "mv-sagome");
  tela.setAttribute("data-sagome", "1");
  ["fronte", "retro"].forEach((vista) => {
    tela.appendChild(figura(doc, vista, {
      larghezza: 146,
      etichetta: vista === "retro" ? "DIETRO" : "FRONTE",
      apribile: cliccabile ? (codice) => opz.seleziona(codice) : null,
      etichettaZona: typeof opz.etichettaZona === "function" ? opz.etichettaZona : null
    }));
  });
  c.appendChild(tela);

  const accesi = distrettiAccesi(sess);
  accendi(tela, accesi);
  tela.setAttribute("data-accesi", Object.keys(accesi).sort().join(","));
  tela.setAttribute("data-cliccabile", cliccabile ? "1" : "");

  const legenda = n(doc, "div", "mv-legenda");
  const voce = n(doc, "span", "mv-voce");
  voce.setAttribute("data-voce-acceso", "1");
  const pall = n(doc, "i", "mv-pallino su");
  pall.setAttribute("aria-hidden", "true");
  voce.appendChild(pall);
  voce.appendChild(n(doc, "span", "", "Distretto con una misura in questa rilevazione"));
  legenda.appendChild(voce);
  c.appendChild(legenda);

  /* Una riga sola: cosa resta spento e perché, e quale pezzo è il più vicino al
   * distretto misurato. Il disegno ha gruppi muscolari, non metri da sarta:
   * dirlo qui è meglio che accendere il muscolo sbagliato. Passo 127 — si
   * nominano solo le righe che la tabella mostra davvero, e si dice che le zone
   * accese si cliccano (le zone senza pezzo non lo diventano). */
  const senzaForma = distrettiSenzaForma(Array.isArray(opz.righe) ? opz.righe : null);
  let nota = "Restano spenti i distretti che in questa rilevazione non hanno una misura";
  if (senzaForma.length) {
    nota += " e quelli che nel disegno non hanno un pezzo — " + senzaForma.join(", ") + " — che però restano in tabella";
  }
  nota += ". Le zone accese si possono cliccare: portano alla riga della tabella e la evidenziano. " +
    "Il pezzo acceso è il più vicino al distretto misurato: vita → addominali, fianchi e glutei → glutei, coscia → quadricipiti, polpaccio → polpacci.";
  c.appendChild(n(doc, "p", "mv-nota-sagoma", nota));
  return c;
}

/* Il disegno completo. `opzioni.scelta` è l'indice della rilevazione scelta,
 * `opzioni.onScegli(i)` cambia la scelta (la pagina ridisegna). */
export function renderMisure(doc, contenitore, stato, opzioni) {
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  if (!doc || !contenitore) return null;
  const elenco = rilevazioni(stato && stato.sessioni);
  let scelta = -1;
  if (elenco.length) {
    scelta = Number.isInteger(o.scelta) && o.scelta >= 0 && o.scelta < elenco.length ? o.scelta : elenco.length - 1;
  }
  const sess = scelta >= 0 ? elenco[scelta] : null;
  /* Passo 127 — le righe della tabella: solo le misure che hanno almeno un
   * valore in tutto lo storico. Vuoto quando l'archivio è vuoto. */
  const righe = elenco.length ? distrettiPresenti(elenco) : [];

  contenitore.textContent = "";
  contenitore.appendChild(testata(doc, elenco, scelta, o));

  /* Passo 127 — il clic su una zona della sagoma. Si lavora sul DOM già
   * disegnato, senza ridisegnare: la riga prende la classe che la evidenzia
   * (`mv-riga-scelta`), la zona resta segnata (`sg-m-scelto`) e la riga si
   * porta in vista. Se un distretto non ha una riga in tabella (non è mai
   * stato misurato) non succede niente: non c'è niente da mostrare. */
  const seleziona = (codice) => {
    const candidate = righeDiForma(righe, codice, sess);
    if (!candidate.length) return null;
    const chiave = candidate[0].chiave;
    const tr = contenitore.querySelector('[data-distretto="' + chiave + '"]');
    if (!tr) return null;
    contenitore.querySelectorAll("[data-distretto]").forEach((r) => {
      r.classList.remove("mv-riga-scelta");
      r.removeAttribute("data-scelta-riga");
    });
    tr.classList.add("mv-riga-scelta");
    tr.setAttribute("data-scelta-riga", "1");
    contenitore.querySelectorAll("[data-sagome] .sg-m").forEach((m) => {
      m.classList.remove("sg-m-scelto");
      if (m.getAttribute("data-cod") === String(codice)) m.classList.add("sg-m-scelto");
    });
    if (typeof tr.scrollIntoView === "function") {
      try { tr.scrollIntoView({ block: "center" }); } catch (e) { /* la riga è comunque evidenziata */ }
    }
    return tr;
  };

  const blocchi = n(doc, "div", "mv-blocchi");
  const sinistra = n(doc, "div", "mv-sinistra");
  sinistra.appendChild(bloccoCirconferenze(doc, elenco, scelta, righe));
  sinistra.appendChild(bloccoPlicometria(doc, elenco, scelta));
  blocchi.appendChild(sinistra);
  blocchi.appendChild(bloccoSagoma(doc, sess, {
    righe,
    seleziona,
    /* L'etichetta della zona dice dove porta (il lettore di schermo legge la
     * riga, non il nome del muscolo). */
    etichettaZona: (codice, nome) => {
      const prima = righeDiForma(righe, codice, sess)[0];
      return "Porta alla riga di " + (prima ? prima.nome : nome);
    }
  }));
  contenitore.appendChild(blocchi);

  /* La riga della foto, identica: i delta sono rispetto alla rilevazione
   * precedente, non a un tempo qualunque. */
  const piede = n(doc, "p", "mv-piede", "I valori del delta si riferiscono alla rilevazione precedente.");
  piede.setAttribute("data-piede", "delta");
  contenitore.appendChild(piede);
  /* La seconda differenza dalla foto, scritta dove si legge: le nostre pieghe
   * sono sette, e le righe sono quelle che si misurano davvero. */
  contenitore.appendChild(n(doc, "p", "mv-piede2",
    "La plicometria mostra le quattro pieghe della foto; il telefono ne registra sette, e le altre tre sono nominate sotto la tabella. " +
    "Le misure senza lato (braccio rilassato e contratto, avambraccio, coscia, polpaccio) hanno una riga sola: il telefono non registra DX e SX, e non si scrive lo stesso numero sotto due lati."));

  contenitore.setAttribute("data-rilevazioni", String(elenco.length));
  contenitore.setAttribute("data-scelta", sess ? sess.data : "");
  return { elenco, scelta, sessione: sess, righe };
}

/* L'aggancio della pagina: legge l'archivio della tab (`window.BDM`) e
 * disegna. Si chiama qui al caricamento e da `window.BD_MISURE.pitta()` ogni
 * volta che l'archivio cambia (arrivano le misure del telefono: passo 127, il
 * PC non ha più il modulo che le scriveva a mano). */
export function collegaMisure(win, opzioni) {
  const w = win && win.document ? win : (typeof window !== "undefined" ? window : null);
  if (!w || !w.document) return null;
  const doc = w.document;
  const contenitore = doc.querySelector("#mv-vivo");
  if (!contenitore) return null;
  const base = opzioni && typeof opzioni === "object" ? opzioni : {};
  /* `eraUltima`: l'utente stava guardando la rilevazione più recente. Se ne
   * arriva una nuova (il telefono manda il giorno) la scelta la segue; se invece
   * si era spostato indietro a guardare una data vecchia, resta lì. */
  const memoria = { data: null, eraUltima: true };

  const leggi = () => {
    const B = w.BDM;
    if (!B || typeof B.all !== "function") return { sessioni: [] };
    const tutto = B.all();
    return { sessioni: (tutto && tutto.sessioni) || [], config: (tutto && tutto.config) || null };
  };

  const pitta = (stato) => {
    const st = stato && Array.isArray(stato.sessioni) ? stato : leggi();
    const elenco = rilevazioni(st.sessioni);
    let scelta = elenco.length - 1;
    if (memoria.data) {
      const k = elenco.findIndex((s) => s.data === memoria.data);
      if (k >= 0) scelta = memoria.eraUltima ? elenco.length - 1 : k;
    }
    if (scelta >= 0) memoria.data = elenco[scelta].data;
    memoria.eraUltima = elenco.length ? scelta === elenco.length - 1 : true;
    return renderMisure(doc, contenitore, st, Object.assign({}, base, {
      scelta,
      onScegli: (i) => {
        const ora = rilevazioni(leggi().sessioni);
        if (!ora[i]) return;
        memoria.data = ora[i].data;
        memoria.eraUltima = i === ora.length - 1;
        pitta();
      }
    }));
  };

  w.BD_MISURE = { pitta, memoria };
  return pitta();
}

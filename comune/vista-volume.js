/* Barbell Diva B — la schermata «Riepilogo volume» (B.14, passo 43).
 *
 * Il conto sta in comune/serie-intere-b.js; qui c'e' solo il disegno. Nessun
 * numero scritto a mano: se il conto dice «non registrato», la pagina dice lo
 * stesso.
 *
 * PASSO 43 — Alice (30/11/2026): «dentro riepilogo volume non mi piace che
 * escono numeri assurdi, io voglio solo le serie a settimana non calcoli
 * strani». Via i mezzi punti (1 al bersaglio, 0,5 ai secondari: 22,5 · 7,5 ·
 * 25): una serie conta UNA volta, sul distretto principale dell'esercizio; i
 * secondari si mostrano a parte, dichiarati «coinvolto come secondario».
 * L'unico numero derivato e' la media di serie a settimana.
 *
 * La pagina dice anche SU COSA sta contando: il nome del programma e le schede
 * (o la scheda scelta nel selettore). Lo stress NON passa da qui: Stress e
 * articolazioni continuano a usare contaVolume, con i numeri gia' confermati.
 */

import { righeDalleSchede, formattaNumero } from "./volume-b.js";
import { contaSerieIntere, etichettaSchede, schedeScelte, testoMedia } from "./serie-intere-b.js";

function n(doc, tag, classe, testo) {
  const e = doc.createElement(tag);
  if (classe) e.className = classe;
  if (testo != null) e.textContent = String(testo);
  return e;
}

/* La riga «su cosa sto contando»: nome del programma e schede (o la scheda
 * scelta). La stessa dicitura va in testa alla carta dei distretti. */
function rigaScheda(doc, opzioni) {
  const e = etichettaSchede(opzioni);
  const p = n(doc, "p", "v-testo", e.testo);
  p.setAttribute("data-scheda-etichetta", "1");
  return p;
}

/* Il selettore della scheda: Tutte / A / B... Si vede solo se le schede sono
 * piu' d'una, e dice sempre quale e' scelta (`.on`). */
function selettoreScheda(doc, codici, scelta, onScegli) {
  if (!Array.isArray(codici) || codici.length < 2) return null;
  const box = n(doc, "div", "rv-seg");
  box.setAttribute("role", "group");
  box.setAttribute("aria-label", "scheda da contare");
  box.setAttribute("data-scelta-scheda", "1");
  const voci = [{ chiave: "", testo: "Tutte" }].concat(codici.map((c) => ({ chiave: c, testo: "Scheda " + c })));
  voci.forEach((v) => {
    const b = n(doc, "button", scelta === v.chiave ? "on" : "", v.testo);
    b.setAttribute("type", "button");
    b.setAttribute("data-scheda", v.chiave || "tutte");
    if (scelta === v.chiave) b.setAttribute("aria-pressed", "true");
    b.onclick = () => { if (scelta !== v.chiave) onScegli(v.chiave); };
    box.appendChild(b);
  });
  return box;
}

/* PASSO 11: le frasi del vuoto, in un posto solo. La pagina di diagnosi degli
 * esercizi le rilegge da qui (e non le riscrive). */
export const FRASI_VUOTO_VOLUME = Object.freeze({
  nessunaRiga: "Nessuna riga da contare: le schede di questo programma non portano esercizi leggibili. Non si mettono zeri al posto loro.",
  nessunDistretto: "Nessun distretto riconosciuto: il documento non porta il gruppo muscolare e la mappa non conosce questi nomi. Il conto non lo inventa.",
  nessunaSettimana: "Nessuna settimana scritta: le righe hanno nome e distretto, ma la scheda non porta l'elenco delle settimane. Il conto non lo inventa.",
  nienteMappa: "Niente da disegnare: nessun distretto attribuito."
});

/* ---------------------------------------------------------------------------
 * PASSO 44 (30/11/2026) — il disegno del mockup di Alice.
 * Una pagina, una domanda: QUANTO e DOVE. La distribuzione settimana per
 * settimana sta in testa (selettore S1…S8), i distretti sono barre, i
 * secondari restano a parte. L'ordine dei distretti è nell'altra pagina.
 * ------------------------------------------------------------------------- */

function barra(doc, nome, serie, massimo) {
  const riga = n(doc, "div", "rv-barra");
  riga.setAttribute("data-barra", nome);
  riga.setAttribute("data-serie", String(serie));
  riga.appendChild(n(doc, "span", "rv-bnome", nome));
  const binario = n(doc, "div", "rv-bin");
  const pieno = n(doc, "i");
  pieno.style.width = massimo > 0 ? Math.round((serie / massimo) * 100) + "%" : "0%";
  binario.appendChild(pieno);
  riga.appendChild(binario);
  const q = n(doc, "span", "rv-bnum");
  q.appendChild(n(doc, "b", "", formattaNumero(serie)));
  q.appendChild(n(doc, "span", "", serie === 1 ? "serie" : "serie"));
  riga.appendChild(q);
  return riga;
}

function colonneSettimane(doc, conto, quante, corrente) {
  const box = n(doc, "div", "rv-colonne");
  const per = Object.create(null);
  (conto.settimane || []).forEach((s) => { per[s.numero] = s.serie; });
  let massimo = 0;
  for (let w = 1; w <= quante; w += 1) if ((per[w] || 0) > massimo) massimo = per[w] || 0;
  if (!massimo) massimo = 1;
  for (let w = 1; w <= quante; w += 1) {
    const v = per[w] || 0;
    const col = n(doc, "div", "rv-col" + (corrente === w ? " oggi" : ""));
    col.setAttribute("data-col", "S" + w);
    col.setAttribute("data-serie", String(v));
    col.appendChild(n(doc, "span", "rv-colval", v ? formattaNumero(v) : "\u2014"));
    const torre = n(doc, "div", "rv-coltorre");
    const pieno = n(doc, "i");
    pieno.style.height = v ? Math.max(6, Math.round((v / massimo) * 100)) + "%" : "0%";
    torre.appendChild(pieno);
    col.appendChild(torre);
    col.appendChild(n(doc, "span", "rv-colet", "S" + w));
    col.title = "S" + w + " \u00b7 " + (v ? v + " serie" : "niente di scritto");
    box.appendChild(col);
  }
  return box;
}

/* Il selettore di settimana: S1…S8 + «Tutte». Dice sempre qual è scelta. */
function selettoreSettimana(doc, quante, scelta, onScegli) {
  const box = n(doc, "div", "rv-seg rv-seg-sett");
  box.setAttribute("role", "group");
  box.setAttribute("aria-label", "settimana da mostrare");
  box.setAttribute("data-scelta-settimana", "1");
  const voci = [{ chiave: 0, testo: "Tutte" }];
  for (let w = 1; w <= quante; w += 1) voci.push({ chiave: w, testo: "S" + w });
  voci.forEach((v) => {
    const b = n(doc, "button", scelta === v.chiave ? "on" : "", v.testo);
    b.setAttribute("type", "button");
    b.setAttribute("data-settimana", String(v.chiave));
    if (scelta === v.chiave) b.setAttribute("aria-pressed", "true");
    b.onclick = () => { if (scelta !== v.chiave) onScegli(v.chiave); };
    box.appendChild(b);
  });
  return box;
}

function vaiAlla(doc, id) {
  const w = doc && doc.defaultView;
  if (w && typeof w.BDVAI === "function") { w.BDVAI(id); return true; }
  return false;
}

/* ---------------------------------------------------------------------------
 * PASSO 93 (11/12/2026) — «Riepilogo volume completo», come lo chiede Alice:
 * «non voglio impazzire a capire cosa sto facendo». La tabella sta sempre
 * aperta: righe = distretti, colonne = S1…S8 + media + totale. Il selettore
 * delle settimane resta solo per il grafico a barre.
 *
 * Tre modi di contare, dichiarati sotto la tabella:
 *   principali — una serie conta una volta, sul distretto principale;
 *   anche      — le stesse serie contate anche sul secondario, accanto al
 *                principale (numero chiaro, con il «+»);
 *   solo       — soltanto il contributo indiretto (i secondari).
 * Nessun ricalcolo: i numeri vengono tutti da contaSerieIntere.
 * ------------------------------------------------------------------------- */

export const MODI_SINERGICI = Object.freeze([
  { chiave: "principali", testo: "Principali" },
  { chiave: "anche", testo: "Anche sinergici" },
  { chiave: "solo", testo: "Solo sinergici" }
]);

/* La regola in una riga: senza, i numeri sembrano sbagliati. */
export function testoRegolaVolume(modo) {
  if (modo === "anche") {
    return "Le serie principali contano sul distretto principale; accanto, in chiaro con il +, le stesse serie quando quel distretto è secondario. Una serie può comparire in due righe: è lo stesso lavoro visto dai due lati.";
  }
  if (modo === "solo") {
    return "Si conta soltanto il contributo indiretto: le serie degli esercizi che hanno quel distretto tra i muscoli secondari. Il distretto principale resta fuori.";
  }
  return "Una serie conta una volta sola, sul distretto principale dell'esercizio; i muscoli secondari non entrano in questi numeri (li vedi con «Anche sinergici»).";
}

/* I dati della tabella, già in ordine: righe per distretto dalla media più
 * alta alla più bassa, colonne S1…S8, poi media e totale. */
export function datiTabellaVolume(conto, opzioni) {
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const quante = Number.isFinite(Number(o.quante)) && Number(o.quante) > 0 ? Math.floor(Number(o.quante)) : 8;
  const modo = MODI_SINERGICI.some((m) => m.chiave === o.modo) ? o.modo : "principali";
  const settimaneContate = Number(conto && conto.settimaneContate) > 0 ? Number(conto.settimaneContate) : 0;
  const media = (totale) => (settimaneContate ? Math.round((totale / settimaneContate) * 10) / 10 : null);
  const per = (mappa, d) => {
    const elenco = mappa && mappa[d] ? mappa[d] : [];
    const out = Object.create(null);
    elenco.forEach((x) => { if (x && Number.isFinite(Number(x.numero))) out[Number(x.numero)] = interoValore(x.serie); });
    return out;
  };
  const principi = (conto && conto.perDistrettoSettimana) || Object.create(null);
  const secondi = (conto && conto.perSecondarioSettimana) || Object.create(null);
  const nomi = modo === "solo" ? [] : Object.keys(principi).slice();
  if (modo !== "principali") {
    Object.keys(secondi).forEach((d) => { if (nomi.indexOf(d) === -1) nomi.push(d); });
  }

  const righe = nomi.map((d) => {
    const pp = per(principi, d);
    const ss = per(secondi, d);
    const celle = [];
    let totale = 0;
    for (let w = 1; w <= quante; w += 1) {
      const p = pp[w] || 0;
      const s = ss[w] || 0;
      const serie = modo === "principali" ? p : (modo === "anche" ? p + s : s);
      totale += serie;
      celle.push({ numero: w, serie: serie, principale: p, sinergico: s });
    }
    return { distretto: d, celle: celle, totale: totale, media: media(totale) };
  }).sort((a, b) => {
    const ma = a.media == null ? -1 : a.media;
    const mb = b.media == null ? -1 : b.media;
    return mb - ma || b.totale - a.totale || a.distretto.localeCompare(b.distretto, "it");
  });

  const totaliCelle = [];
  let totale = 0;
  for (let w = 1; w <= quante; w += 1) {
    const v = righe.reduce((somma, r) => somma + (r.celle[w - 1] ? r.celle[w - 1].serie : 0), 0);
    totaliCelle.push({ numero: w, serie: v });
    totale += v;
  }

  return {
    modo: modo,
    quante: quante,
    settimane: Array.from({ length: quante }, (_, i) => i + 1),
    righe: righe,
    totali: { celle: totaliCelle, totale: totale, media: media(totale) }
  };
}

function selettoreSinergici(doc, modo, onScegli) {
  const box = n(doc, "div", "rv-seg rv-seg-sin");
  box.setAttribute("role", "group");
  box.setAttribute("aria-label", "come contare i muscoli sinergici");
  box.setAttribute("data-scelta-sinergici", "1");
  MODI_SINERGICI.forEach((m) => {
    const b = n(doc, "button", modo === m.chiave ? "on" : "", m.testo);
    b.setAttribute("type", "button");
    b.setAttribute("data-modo", m.chiave);
    if (modo === m.chiave) b.setAttribute("aria-pressed", "true");
    b.onclick = () => { if (modo !== m.chiave) onScegli(m.chiave); };
    box.appendChild(b);
  });
  return box;
}

function interoValore(valore) {
  const n = Number(valore);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.round(n);
}

/* Una cella della tabella. `o` dice i tre numeri veri (principale, sinergico,
 * serie del modo) e `mostra` cosa scrivere:
 *   principale — il numero del distretto principale;
 *   entrambi   — principale in pieno, sinergico accanto in chiaro («+2»);
 *   sinergico  — solo il contributo indiretto;
 *   testo      — una stringa già pronta (media, totali).
 * Gli attributi data-* portano sempre il principale e il sinergico veri, cosi'
 * la prova puo' confrontarli con il conteggio in tutti e tre i modi.
 * Zero serie = trattino tenue, mai uno «0» che sembra un errore. */
function cellaTabella(doc, o, attributi) {
  const c = o && typeof o === "object" ? o : {};
  const td = n(doc, "td", "rv-tnum");
  Object.keys(attributi || {}).forEach((k) => td.setAttribute(k, String(attributi[k])));
  const principale = interoValore(c.principale);
  const sinergico = interoValore(c.sinergico);
  const serie = interoValore(c.serie != null ? c.serie : principale + sinergico);
  td.setAttribute("data-serie", String(serie));
  td.setAttribute("data-principale", String(principale));
  td.setAttribute("data-sinergico", String(sinergico));
  if (!serie) {
    td.appendChild(n(doc, "span", "rv-zero", "\u2013"));
    return td;
  }
  if (c.testo != null) { td.appendChild(n(doc, "b", "", c.testo)); return td; }
  if (c.mostra === "sinergico") {
    td.appendChild(n(doc, "b", "", formattaNumero(sinergico)));
    return td;
  }
  if (principale > 0) td.appendChild(n(doc, "b", "", formattaNumero(principale)));
  if (c.mostra === "entrambi" && sinergico > 0) td.appendChild(n(doc, "i", "rv-sin", "+" + formattaNumero(sinergico)));
  /* Una cella che porta solo la serie del modo (i totali) scrive il numero. */
  if (!principale && !(c.mostra === "entrambi" && sinergico > 0)) td.appendChild(n(doc, "b", "", formattaNumero(serie)));
  return td;
}

function cellaMedia(doc, valore, attributi) {
  const arrotondato = Number(valore);
  if (!Number.isFinite(arrotondato)) return cellaTabella(doc, {}, attributi);
  return cellaTabella(doc, { testo: testoMedia(arrotondato), serie: arrotondato, principale: 0, sinergico: 0 }, attributi);
}

/* La tabella completa: sempre aperta, scorre in orizzontale dentro la card. */
/* Passo 94 — da dove arrivano i sinergici: per ogni distretto principale,
 * quali muscoli lavorano con lui e da quali esercizi. Stesse serie del
 * principale: si legge il lavoro da due lati, non si conta due volte. */
export function sezioneSinergie(doc, conto, modo) {
  if (modo === "principali") return null;
  const card = n(doc, "section", "rv-card rv-card-sinergie");
  card.setAttribute("data-sinergie", "1");
  const ch = n(doc, "div", "rv-ch");
  ch.appendChild(n(doc, "h3", "", "Da dove arrivano i sinergici"));
  ch.appendChild(n(doc, "span", "rv-chnota", (conto.coppie || []).length + " distretti con secondari"));
  card.appendChild(ch);
  card.appendChild(n(doc, "p", "rv-spiega",
    "Per ogni distretto, i muscoli che lavorano con lui (i secondari dell'esercizio nel catalogo), sulle stesse serie del principale: per questo una serie compare in due righe. I numeri sono la media a settimana."));
  const coppie = conto.coppie || [];
  if (!coppie.length) {
    card.appendChild(n(doc, "p", "pg-vuoto",
      "Nessun esercizio della scheda porta i muscoli secondari: non c'è nessuna coppia da mostrare."));
    return card;
  }
  const media = (v) => String(Math.round((v / Math.max(1, conto.settimaneContate)) * 10) / 10).replace(".", ",");
  const lista = n(doc, "div", "rv-sinergie");
  coppie.forEach((p) => {
    const riga = n(doc, "div", "rv-sinergia");
    riga.setAttribute("data-sinergia", p.distretto);
    const t = n(doc, "div", "rv-sin-t");
    t.appendChild(n(doc, "b", "", p.distretto));
    t.appendChild(n(doc, "span", "rv-sin-freccia", "\u2190"));
    t.appendChild(n(doc, "span", "rv-sin-elenco", p.con.map((c) => c.distretto + " " + media(c.serie)).join(" \u00b7 ")));
    riga.appendChild(t);
    const det = n(doc, "details", "rv-sin-dett");
    det.appendChild(n(doc, "summary", "", "gli esercizi"));
    p.con.forEach((c) => {
      const r = n(doc, "div", "rv-sin-ese");
      r.appendChild(n(doc, "span", "", c.esercizi.length ? c.esercizi.join(", ") : "esercizio senza nome"));
      r.appendChild(n(doc, "b", "", "\u2192 " + c.distretto + " " + media(c.serie)));
      det.appendChild(r);
    });
    riga.appendChild(det);
    lista.appendChild(riga);
  });
  card.appendChild(lista);
  return card;
}

function tabellaCompleta(doc, conto, quante, modo, onCambiaModo) {
  const card = n(doc, "section", "rv-card rv-card-tabella");
  card.setAttribute("data-tabella-volume", "1");
  card.setAttribute("data-modo", modo);
  const ch = n(doc, "div", "rv-ch");
  ch.appendChild(n(doc, "h3", "", "Tutte le settimane in una tabella"));
  ch.appendChild(n(doc, "span", "rv-chnota", "serie intere · " + conto.settimaneContate + (conto.settimaneContate === 1 ? " settimana contata" : " settimane contate")));
  card.appendChild(ch);
  card.appendChild(n(doc, "p", "rv-spiega",
    "Righe: distretti, dal più allenato in media. Colonne: le otto settimane, la media e il totale del distretto. Una cella a zero è un trattino, non un numero."));
  const rigaSel = n(doc, "div", "rv-selriga");
  rigaSel.appendChild(selettoreSinergici(doc, modo, onCambiaModo));
  card.appendChild(rigaSel);

  const dati = datiTabellaVolume(conto, { quante: quante, modo: modo });
  if (!dati.righe.length) {
    card.appendChild(n(doc, "p", "pg-vuoto",
      "Nessun esercizio della scheda ha i muscoli secondari scritti: non c'è contributo indiretto da mostrare. La scheda non lo inventa."));
    return card;
  }
  const scroll = n(doc, "div", "rv-tabscroll");
  const tab = n(doc, "table", "rv-tab rv-tab-volume");
  const thead = n(doc, "thead");
  const trh = n(doc, "tr");
  trh.appendChild(n(doc, "th", "rv-tlab", "Distretto"));
  dati.settimane.forEach((w) => trh.appendChild(n(doc, "th", "rv-tnum", "S" + w)));
  const thMedia = n(doc, "th", "rv-tnum", "Media");
  thMedia.title = "media per settimana sulle settimane contate";
  trh.appendChild(thMedia);
  const thTot = n(doc, "th", "rv-tnum", "Totale");
  thTot.title = "tutte le serie del distretto sulle otto settimane";
  trh.appendChild(thTot);
  thead.appendChild(trh);
  tab.appendChild(thead);

  const tbody = n(doc, "tbody");
  dati.righe.forEach((r) => {
    const tr = n(doc, "tr", "rv-tr");
    tr.setAttribute("data-distretto", r.distretto);
    const th = n(doc, "th", "rv-tlab", r.distretto);
    th.setAttribute("scope", "row");
    tr.appendChild(th);
    r.celle.forEach((c) => {
      const mostra = modo === "anche" ? "entrambi" : (modo === "solo" ? "sinergico" : "principale");
      const serie = modo === "anche" ? c.principale + c.sinergico : (modo === "solo" ? c.sinergico : c.principale);
      tr.appendChild(cellaTabella(doc, { principale: c.principale, sinergico: c.sinergico, serie: serie, mostra: mostra },
        { "data-tcol": "S" + c.numero }));
    });
    tr.appendChild(cellaMedia(doc, r.media, { "data-tcol": "media" }));
    tr.appendChild(cellaTabella(doc, { serie: r.totale }, { "data-tcol": "totale" }));
    tbody.appendChild(tr);
  });
  tab.appendChild(tbody);

  const tfoot = n(doc, "tfoot");
  const trf = n(doc, "tr", "rv-tr-tot");
  const tht = n(doc, "th", "rv-tlab", "Totale");
  tht.setAttribute("scope", "row");
  trf.appendChild(tht);
  dati.totali.celle.forEach((c) => {
    trf.appendChild(cellaTabella(doc, { serie: c.serie }, { "data-ttot": "S" + c.numero }));
  });
  trf.appendChild(cellaMedia(doc, dati.totali.media, { "data-ttot": "media" }));
  trf.appendChild(cellaTabella(doc, { serie: dati.totali.totale }, { "data-ttot": "totale" }));
  tfoot.appendChild(trf);
  tab.appendChild(tfoot);

  scroll.appendChild(tab);
  card.appendChild(scroll);

  const regola = n(doc, "p", "rv-regola");
  regola.setAttribute("data-regola-volume", modo);
  regola.textContent = testoRegolaVolume(modo);
  card.appendChild(regola);
  if (conto.righeSenzaSecondari) {
    card.appendChild(n(doc, "p", "rv-nota",
      "Gli esercizi senza i muscoli secondari scritti nella scheda non aggiungono niente: quelli mancano e basta, non si mettono a occhio."));
  }
  return card;
}

/* I conteggi delle righe: una riga sola, sempre la stessa, in fondo. */
function rigaConteggi(doc, conto) {
  const nota = n(doc, "p", "rv-nota");
  nota.appendChild(n(doc, "b", "", conto.righeLette + " righe lette"));
  nota.appendChild(doc.createTextNode(" \u00b7 " + conto.righeSenzaNome + " senza nome \u00b7 "
    + conto.fuoriVolume + " fuori volume \u00b7 " + conto.righeContate + " contate."));
  return nota;
}

export function renderVolume(doc, contenitore, schede, opzioni) {
  if (!doc || !contenitore) return null;
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const quante = Number.isFinite(Number(o.quante)) && Number(o.quante) > 0 ? Math.floor(Number(o.quante)) : 8;
  const programma = String(o.programma == null ? "" : o.programma).trim();
  const corrente = Number.isFinite(Number(o.settimanaCorrente)) && Number(o.settimanaCorrente) > 0
    ? Number(o.settimanaCorrente) : null;
  let scelta = String(o.scheda == null ? "" : o.scheda).trim();
  /* Passo 93 — come contare i sinergici nella tabella. La scelta resta finche'
   * si cambia scheda o settimana: la pagina non torna da sola al primo modo. */
  let modoSin = MODI_SINERGICI.some((m) => m.chiave === o.modoSinergici) ? o.modoSinergici : "principali";
  /* La settimana mostrata: quella corrente se il programma la dichiara,
   * altrimenti l'ultima con serie scritte, altrimenti la prima. */
  let settimana = corrente;

  const disegna = () => {
    const usate = schedeScelte(schede, scelta);
    if (scelta && usate.length && String(usate[0].codice || "").trim() !== scelta) scelta = "";
    const etichetta = etichettaSchede({ programma: programma, schede: usate, scelta: scelta });
    const righe = righeDalleSchede(usate, { esercizi: o.esercizi });
    const conto = contaSerieIntere(righe, { quante: quante });
    contenitore.textContent = "";

    if (settimana == null) {
      const conSerie = (conto.settimane || []).filter((s) => s.serie > 0);
      settimana = conSerie.length ? conSerie[conSerie.length - 1].numero : 1;
    }

    const wrap = n(doc, "div", "rv-wrap");
    const testa = n(doc, "header", "rv-testa");
    const colonna = n(doc, "div");
    colonna.appendChild(n(doc, "div", "v-occhiello", "Programmi \u00b7 Riepilogo volume"));
    const titolo = n(doc, "h2");
    titolo.appendChild(doc.createTextNode("Quanto "));
    titolo.appendChild(n(doc, "i", "", "lavoro"));
    titolo.appendChild(doc.createTextNode(" fai"));
    colonna.appendChild(titolo);
    colonna.appendChild(n(doc, "p", "v-testo",
      "Le serie che fai in una settimana, distretto per distretto. Conti interi: la tabella dice sotto, in una riga, come sono contate."));
    const dove = n(doc, "div", "rv-contesto");
    const chi = n(doc, "span", "", etichetta.testo);
    chi.setAttribute("data-scheda-etichetta", "1");
    dove.appendChild(chi);
    dove.appendChild(n(doc, "span", "rv-viso", "\u00b7"));
    dove.appendChild(n(doc, "span", "", corrente
      ? "Settimana " + corrente
      : "Settimana corrente non registrata: guarda quella che scegli"));
    const via = n(doc, "button", "rv-link", "vedi l'ordine dei distretti \u2192");
    via.setAttribute("type", "button");
    via.setAttribute("data-vai-specializzazione", "1");
    via.onclick = () => { vaiAlla(doc, "specializzazione"); };
    dove.appendChild(via);
    colonna.appendChild(dove);
    testa.appendChild(colonna);
    const selScheda = selettoreScheda(doc, etichetta.schede, scelta, (k) => { scelta = k; disegna(); });
    if (selScheda) testa.appendChild(selScheda);
    wrap.appendChild(testa);

    if (!conto.righeUtili) {
      const frase = conto.righeSenzaNome
        ? "Nessuna riga da contare: " + conto.righeSenzaNome
          + (conto.righeSenzaNome === 1 ? " riga letta non porta" : " righe lette non portano")
          + " il nome dell'esercizio, e senza nome il distretto non si riconosce. Il conto non lo inventa."
        : FRASI_VUOTO_VOLUME.nessunaRiga;
      wrap.appendChild(n(doc, "p", "pg-vuoto", frase));
      wrap.appendChild(rigaConteggi(doc, conto));
      contenitore.appendChild(wrap);
      return conto;
    }

    /* --- i tre numeri --- */
    const perSettimana = Object.create(null);
    (conto.settimane || []).forEach((s) => { perSettimana[s.numero] = s.serie; });
    const serieSettimana = settimana ? (perSettimana[settimana] || 0) : conto.totale.serie;
    const distrettiConSerie = conto.distretti.filter((d) => d.serie > 0).length;
    const numeri = n(doc, "div", "rv-numeri");
    const uno = n(doc, "div", "rv-numero");
    uno.setAttribute("data-numero", "settimana");
    uno.appendChild(n(doc, "span", "rv-et", settimana ? "Serie in S" + settimana : "Serie in tutto"));
    uno.appendChild(n(doc, "b", "rv-cifra", formattaNumero(serieSettimana)));
    uno.appendChild(n(doc, "p", "rv-nota", settimana
      ? "Tutte le serie della settimana " + settimana + ", sommate."
      : "Tutte le serie del blocco, sommate."));
    numeri.appendChild(uno);
    const due = n(doc, "div", "rv-numero");
    due.setAttribute("data-numero", "media");
    due.appendChild(n(doc, "span", "rv-et", "Media per distretto"));
    due.appendChild(n(doc, "b", "rv-cifra", distrettiConSerie
      ? (Math.round((serieSettimana / distrettiConSerie) * 10) / 10).toString().replace(".", ",")
      : "\u2014"));
    due.appendChild(n(doc, "p", "rv-nota", distrettiConSerie
      ? formattaNumero(serieSettimana) + " serie divise in " + distrettiConSerie + " distretti."
      : "Nessun distretto da dividere."));
    numeri.appendChild(due);
    const tre = n(doc, "div", "rv-numero");
    tre.setAttribute("data-numero", "distretti");
    tre.appendChild(n(doc, "span", "rv-et", "Distretti allenati"));
    tre.appendChild(n(doc, "b", "rv-cifra", distrettiConSerie + " su " + conto.distretti.length));
    tre.appendChild(n(doc, "p", "rv-nota", distrettiConSerie === conto.distretti.length
      ? "Nessuno a zero."
      : (conto.distretti.length - distrettiConSerie) + (conto.distretti.length - distrettiConSerie === 1 ? " distretto a zero." : " distretti a zero.")));
    numeri.appendChild(tre);
    wrap.appendChild(numeri);

    /* --- la tabella completa, sempre aperta --- */
    wrap.appendChild(tabellaCompleta(doc, conto, quante, modoSin, (m) => { modoSin = m; disegna(); }));
    const sezSin = sezioneSinergie(doc, conto, modoSin);
    if (sezSin) wrap.appendChild(sezSin);

    /* --- dove va il lavoro --- */
    const cardBarre = n(doc, "section", "rv-card");
    const chB = n(doc, "div", "rv-ch");
    chB.appendChild(n(doc, "h3", "", "Dove va il lavoro"));
    cardBarre.appendChild(chB);
    cardBarre.appendChild(n(doc, "p", "rv-spiega", settimana
      ? "Una barra per distretto: le serie di quella settimana, contate sul distretto principale dell'esercizio."
      : "Una barra per distretto: tutte le serie del blocco, contate sul distretto principale dell'esercizio."));
    const rigaSel = n(doc, "div", "rv-selriga");
    rigaSel.appendChild(selettoreSettimana(doc, quante, settimana, (w) => { settimana = w; disegna(); }));
    cardBarre.appendChild(rigaSel);
    const valori = conto.distretti.map((d) => {
      if (!settimana) return d.serie;
      const c = (d.settimane || []).find((x) => x.numero === settimana);
      return c ? c.serie : 0;
    });
    let massimo = 0;
    valori.forEach((v) => { if (v > massimo) massimo = v; });
    if (conto.distretti.length) {
      conto.distretti.forEach((d, idx) => {
        const riga = barra(doc, d.distretto, valori[idx], massimo);
        const c = settimana ? (d.settimane || []).find((x) => x.numero === settimana) : null;
        const nomi = c && Array.isArray(c.esercizi) ? c.esercizi : (d.esercizi || []);
        riga.title = d.distretto + (settimana ? " \u00b7 S" + settimana : " \u00b7 tutte le settimane")
          + ": " + valori[idx] + " serie" + (nomi.length ? " \u2014 " + nomi.join(" + ") : "");
        cardBarre.appendChild(riga);
      });
      const asse = n(doc, "div", "rv-asse");
      asse.appendChild(n(doc, "span", "", "0"));
      asse.appendChild(n(doc, "span", "", formattaNumero(massimo) + " serie"));
      cardBarre.appendChild(asse);
    } else {
      cardBarre.appendChild(n(doc, "p", "pg-vuoto", conto.righeSenzaSettimane
        ? FRASI_VUOTO_VOLUME.nessunaSettimana
        : FRASI_VUOTO_VOLUME.nessunDistretto));
    }
    wrap.appendChild(cardBarre);

    /* --- settimana per settimana --- */
    const cardSett = n(doc, "section", "rv-card");
    const chS = n(doc, "div", "rv-ch");
    chS.appendChild(n(doc, "h3", "", "Settimana per settimana"));
    chS.appendChild(n(doc, "span", "rv-chnota", corrente ? "la S" + corrente + " è quella che stai facendo" : "le settimane non scritte restano vuote"));
    cardSett.appendChild(chS);
    cardSett.appendChild(colonneSettimane(doc, conto, quante, corrente));
    const prime = (conto.settimane || []).filter((s) => s.serie > 0);
    if (prime.length > 1) {
      const da = prime[0];
      const a = prime[prime.length - 1];
      const diff = a.serie - da.serie;
      const frase = n(doc, "p", "rv-spiega");
      frase.appendChild(doc.createTextNode("Da S" + da.numero + " a S" + a.numero + " passi da "));
      frase.appendChild(n(doc, "b", "", formattaNumero(da.serie) + " a " + formattaNumero(a.serie) + " serie"));
      frase.appendChild(doc.createTextNode(diff === 0
        ? ": uguale, il carico non sale."
        : (diff > 0 ? ": " + formattaNumero(diff) + " in più." : ": " + formattaNumero(-diff) + " in meno.")));
      cardSett.appendChild(frase);
    }
    wrap.appendChild(cardSett);

    const ponte = n(doc, "div", "rv-ponte");
    const p1 = n(doc, "p");
    p1.appendChild(n(doc, "b", "", "Il totale è questo."));
    p1.appendChild(doc.createTextNode(" Se vuoi sapere chi sta davanti e chi resta indietro, c'è l'altra pagina."));
    ponte.appendChild(p1);
    const vai = n(doc, "button", "rv-vai", "Vai a Specializzazione \u2192");
    vai.setAttribute("type", "button");
    vai.setAttribute("data-vai-specializzazione", "1");
    vai.onclick = () => { vaiAlla(doc, "specializzazione"); };
    ponte.appendChild(vai);
    wrap.appendChild(ponte);

    wrap.appendChild(rigaConteggi(doc, conto));

    contenitore.appendChild(wrap);
    return conto;
  };

  return disegna();
}

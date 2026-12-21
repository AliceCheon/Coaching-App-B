/* Barbell Diva B — la schermata «Riepilogo volume».
 *
 * PASSO 104 (15/12/2026) — la struttura della foto 14, i colori e i font di
 * Barbell Diva. La foto ha tre blocchi e questa pagina li ha tutti e tre:
 *   1. REGISTRO SEDUTE — data, scheda, durata, volume (numero e barra), RPE,
 *      stato; e un menu per riga;
 *   2. VOLUME PER GRUPPI MUSCOLARI — tre colonne di GRUPPO | VOLUME | Δ%, con
 *      la barra, dal volume piu' alto, e il confronto con il periodo prima;
 *   3. MAPPA MUSCOLARE — le due sagome fronte e retro, i due tasti della vista,
 *      i muscoli colorati per intensita' di volume e la legenda.
 * Sotto i tre, il blocco che la foto non ha e che Alice tiene: le SERIE PER
 * SETTIMANA S1-S8, con le sue regole (contaSerieIntere, principali/sinergici,
 * trattino sui vuoti).
 *
 * DUE CONTI, DICHIARATI OGNUNO NEL PIE' DEL SUO BLOCCO
 *  - il volume (registro, gruppi, mappa) e' kg x ripetizioni x carico, letto
 *    dal Logbook: `comune/volume-carichi.js`;
 *  - le serie per settimana sono SERIE INTERE delle schede:
 *    `comune/serie-intere-b.js`.
 * Non si confondono: una serie senza carico non entra nel volume (e la pagina
 * lo dice), e una serie intera non si pesa con i chili.
 *
 * Il conto delle serie sta in comune/serie-intere-b.js, il conto dei chili in
 * comune/volume-carichi.js: qui c'e' solo il disegno. Nessun numero scritto a
 * mano: se il conto dice «non registrato», la pagina dice lo stesso.
 *
 * PASSO 43 — Alice (30/11/2026): «dentro riepilogo volume non mi piace che
 * escono numeri assurdi, io voglio solo le serie a settimana non calcoli
 * strani». Via i mezzi punti (1 al bersaglio, 0,5 ai secondari): una serie
 * conta UNA volta, sul distretto principale dell'esercizio; i secondari si
 * mostrano a parte, dichiarati. L'unico numero derivato e' la media.
 */

import { righeDalleSchede, formattaNumero } from "./volume-b.js";
import { contaSerieIntere, etichettaSchede, schedeScelte, testoMedia } from "./serie-intere-b.js";
import {
  registroSedute, volumePerGruppi, bandePerFigura, PASSI_BARRA, SETTIMANE_PERIODO, LEGENDA_MAPPA
} from "./volume-carichi.js";
import { sagoma, SENZA_FORMA, FORME } from "./sagoma-corpo.js";
import { SOGLIA } from "./fasce-volume.js";
import { NOMI_DISTRETTI } from "./distretti-b.js";

function n(doc, tag, classe, testo) {
  const e = doc.createElement(tag);
  if (classe) e.className = classe;
  if (testo != null) e.textContent = String(testo);
  return e;
}

/* Un numero con un decimale al massimo, virgola italiana. */
function numeroUno(valore) {
  if (valore == null || !Number.isFinite(Number(valore))) return "\u2014";
  const arrotondato = Math.round(Number(valore) * 10) / 10;
  return (Math.abs(arrotondato - Math.round(arrotondato)) < 0.05
    ? String(Math.round(arrotondato))
    : arrotondato.toFixed(1).replace(".", ","));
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
 * PASSO 44 (30/11/2026) — il disegno del mockup di Alice: una barra per
 * distretto sul grafico delle serie.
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
  q.appendChild(n(doc, "span", "", "serie"));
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
 * PASSO 93 (11/12/2026) — «Riepilogo volume completo»: righe = distretti,
 * colonne = S1…S8 + media + totale. Tre modi di contare, dichiarati sotto la
 * tabella: principali / anche sinergici / solo sinergici.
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

  /* PASSO 109 — le serie senza gruppo riconosciuto: una riga sua, in fondo,
   * dichiarata. Non è un distretto e non si mescola ai distretti; entra nel
   * totale perché è lavoro che c'è. Nel modo «solo sinergici» non ha senso. */
  const ignoto = conto && conto.nonRiconosciuto ? conto.nonRiconosciuto : null;
  if (ignoto && ignoto.serie > 0 && modo !== "solo") {
    const perS = Object.create(null);
    (ignoto.settimane || []).forEach((x) => { perS[Number(x.numero)] = interoValore(x.serie); });
    const celle = [];
    let totaleIgnoto = 0;
    for (let w = 1; w <= quante; w += 1) {
      const serie = perS[w] || 0;
      totaleIgnoto += serie;
      celle.push({ numero: w, serie: serie, principale: serie, sinergico: 0 });
    }
    righe.push({
      distretto: "Gruppo non riconosciuto",
      celle: celle,
      totale: totaleIgnoto,
      media: media(totaleIgnoto),
      nonRiconosciuto: true,
      esercizi: (ignoto.esercizi || []).slice()
    });
  }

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

/* Passo 94 — da dove arrivano i sinergici: per ogni distretto principale,
 * quali muscoli lavorano con lui e da quali esercizi. Stesse serie del
 * principale: si legge il lavoro da due lati, non si conta due volte. */
export function sezioneSinergie(doc, conto, modo) {
  if (modo === "principali") return null;
  const card = n(doc, "div", "rv-card-sinergie");
  card.setAttribute("data-sinergie", "1");
  const ch = n(doc, "div", "rv-ch");
  ch.appendChild(n(doc, "h5", "vv-h5", "Da dove arrivano i sinergici"));
  ch.appendChild(n(doc, "span", "rv-chnota", (conto.coppie || []).length + " distretti con secondari"));
  card.appendChild(ch);
  card.appendChild(n(doc, "p", "rv-spiega",
    "Per ogni distretto, i muscoli che lavorano con lui (i secondari dell'esercizio nel catalogo), sulle stesse serie del principale: per questo una serie compare in due righe. I numeri sono la media a settimana."));
  const coppie = conto.coppie || [];
  if (!coppie.length) {
    card.appendChild(n(doc, "p", "vv-vuoto",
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
  const card = n(doc, "div", "vv-tabella");
  card.setAttribute("data-tabella-volume", "1");
  card.setAttribute("data-modo", modo);
  const ch = n(doc, "div", "rv-ch");
  ch.appendChild(n(doc, "h4", "vv-h4", "Tutte le settimane in una tabella"));
  ch.appendChild(n(doc, "span", "rv-chnota", "serie intere · " + conto.settimaneContate + (conto.settimaneContate === 1 ? " settimana contata" : " settimane contate")));
  card.appendChild(ch);
  card.appendChild(n(doc, "p", "rv-spiega",
    "Righe: distretti, dal più allenato in media. Colonne: le otto settimane, la media e il totale del distretto. Una cella a zero è un trattino, non un numero."));
  const rigaSel = n(doc, "div", "rv-selriga");
  rigaSel.appendChild(selettoreSinergici(doc, modo, onCambiaModo));
  card.appendChild(rigaSel);

  const dati = datiTabellaVolume(conto, { quante: quante, modo: modo });
  if (!dati.righe.length) {
    card.appendChild(n(doc, "p", "vv-vuoto",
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
    const tr = n(doc, "tr", r.nonRiconosciuto ? "rv-tr rv-tr-ignoto" : "rv-tr");
    tr.setAttribute("data-distretto", r.nonRiconosciuto ? "non-riconosciuto" : r.distretto);
    const th = n(doc, "th", "rv-tlab", r.distretto);
    th.setAttribute("scope", "row");
    if (r.nonRiconosciuto) {
      tr.setAttribute("data-riga-non-riconosciuto", String(r.totale));
      th.title = "Esercizi senza un gruppo riconosciuto: " + (r.esercizi.length ? r.esercizi.join(", ") : "senza nome")
        + ". Le serie entrano nel totale, non in un distretto: il gruppo non si mette a occhio.";
    }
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
  if (conto.nonRiconosciuto && conto.nonRiconosciuto.serie > 0) {
    const nota = n(doc, "p", "rv-nota");
    nota.setAttribute("data-non-riconosciuto", String(conto.nonRiconosciuto.serie));
    nota.textContent = formattaNumero(conto.nonRiconosciuto.serie)
      + (conto.nonRiconosciuto.serie === 1 ? " serie ha" : " serie hanno")
      + " un esercizio senza gruppo riconosciuto (" + conto.nonRiconosciuto.esercizi.join(", ")
      + "): contano nella settimana e nel totale, nella riga «Gruppo non riconosciuto»; in un distretto no, perché il gruppo non si inventa.";
    card.appendChild(nota);
  }
  return card;
}

/* I conteggi delle righe: una riga sola, sempre la stessa, in fondo. */
function rigaConteggi(doc, conto) {
  const nota = n(doc, "p", "rv-nota");
  nota.setAttribute("data-conteggi-righe", "1");
  nota.appendChild(n(doc, "b", "", conto.righeLette + " righe lette"));
  nota.appendChild(doc.createTextNode(" \u00b7 " + conto.righeSenzaNome + " senza nome \u00b7 "
    + conto.fuoriVolume + " fuori volume \u00b7 " + conto.righeContate + " contate."));
  return nota;
}

/* ===========================================================================
 * PASSO 104 — i tre blocchi della foto.
 * =========================================================================== */

/* L'icona del titolo: un pallino con la «i», come nel mockup. Non e' un
 * disegno nuovo: e' un carattere dentro un cerchio di bordo. */
function iconaInfo(doc, testo) {
  const i = n(doc, "span", "vv-i", "i");
  i.setAttribute("aria-hidden", "true");
  if (testo) i.title = testo;
  return i;
}

function testataBlocco(doc, titolo, sotto, extra) {
  const ch = n(doc, "div", "vv-ch");
  const t = n(doc, "div", "vv-ch-t");
  t.appendChild(n(doc, "h3", "", titolo));
  if (sotto) t.appendChild(n(doc, "span", "vv-ch-sotto", sotto));
  ch.appendChild(t);
  if (extra) ch.appendChild(extra);
  return ch;
}

/* La barra a segmenti della foto: `PASSI_BARRA` trattini, accesi in
 * proporzione al massimo. Il numero accanto dice il valore vero: la barra e'
 * un colpo d'occhio, non una misura. */
function barraSegmenti(doc, valore, massimo, classe) {
  const barra = n(doc, "span", "vv-bar" + (classe ? " " + classe : ""));
  barra.setAttribute("aria-hidden", "true");
  const pieni = massimo > 0 && valore > 0
    ? Math.max(1, Math.round((valore / massimo) * PASSI_BARRA)) : 0;
  for (let i = 0; i < PASSI_BARRA; i += 1) {
    barra.appendChild(n(doc, "i", i < pieni ? "on" : ""));
  }
  return barra;
}

/* Le sedute del registro, con il loro volume. `nomiScheda` traduce il codice
 * della scheda nel nome che Alice legge nel programma. */
function cartaRegistro(doc, sedute, opzioni) {
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const dati = registroSedute(sedute, { nomiScheda: o.nomiScheda, quante: o.quanteSedute });
  const card = n(doc, "section", "rv-card vv-reg");
  card.setAttribute("data-registro-sedute", "1");
  card.appendChild(testataBlocco(doc, "Registro sedute",
    "le sedute del Logbook, dalla più recente",
    n(doc, "span", "vv-conta", dati.tutte + (dati.tutte === 1 ? " seduta" : " sedute"))));

  if (!dati.righe.length) {
    card.appendChild(n(doc, "p", "vv-vuoto",
      "Nessuna seduta nel Logbook: quando ne registri una, qui compare con la sua durata, il volume che ha mosso e lo stato. Non si mettono zeri al posto loro."));
    card.appendChild(n(doc, "p", "rv-nota", "Il volume è serie × ripetizioni × carico (kg)."));
    return card;
  }

  const scroll = n(doc, "div", "vv-scroll");
  const tab = n(doc, "table", "vv-tab");
  const thead = n(doc, "thead");
  const trh = n(doc, "tr");
  ["Data", "Scheda", "Durata"].forEach((t) => trh.appendChild(n(doc, "th", "vv-thl", t)));
  const thVol = n(doc, "th", "vv-thv", "Volume");
  thVol.title = "Volume = serie × ripetizioni × carico (kg). Una serie senza carico scritto non entra.";
  thVol.appendChild(iconaInfo(doc, "Volume = serie × ripetizioni × carico (kg). Una serie senza carico scritto non entra."));
  trh.appendChild(thVol);
  const thRpe = n(doc, "th", "vv-thr", "RPE");
  thRpe.title = "L'RPE di seduta, quello del diario: solo se è registrato.";
  thRpe.appendChild(iconaInfo(doc, "L'RPE di seduta, quello del diario: solo se è registrato."));
  trh.appendChild(thRpe);
  trh.appendChild(n(doc, "th", "vv-ths", "Stato"));
  trh.appendChild(n(doc, "th", "vv-thm", ""));
  thead.appendChild(trh);
  tab.appendChild(thead);

  const tbody = n(doc, "tbody");
  dati.righe.forEach((r) => {
    const tr = n(doc, "tr", "vv-tr");
    tr.setAttribute("data-seduta", r.id || r.data);
    tr.setAttribute("data-stato", r.stato.chiave);
    tr.appendChild(n(doc, "td", "vv-td vv-data", r.data || "\u2014"));
    const tdScheda = n(doc, "td", "vv-td vv-scheda", r.scheda.testo);
    if (r.scheda.codice) tdScheda.title = "Scheda " + r.scheda.codice;
    tr.appendChild(tdScheda);
    tr.appendChild(n(doc, "td", "vv-td vv-dur", r.durata.testo));
    const tdVol = n(doc, "td", "vv-td vv-vol");
    tdVol.setAttribute("data-volume", String(r.volume));
    if (r.volume > 0) {
      tdVol.appendChild(n(doc, "b", "", formattaNumero(r.volume)));
      tdVol.appendChild(barraSegmenti(doc, r.volume, dati.massimo));
    } else {
      tdVol.appendChild(n(doc, "span", "vv-zero", "\u2014"));
      tdVol.appendChild(barraSegmenti(doc, 0, dati.massimo));
    }
    if (r.serieSenzaCarico) {
      tdVol.title = r.serieSenzaCarico + (r.serieSenzaCarico === 1 ? " serie senza carico scritto" : " serie senza carico scritto")
        + ": resta fuori dal volume";
    }
    tr.appendChild(tdVol);
    tr.appendChild(n(doc, "td", "vv-td vv-rpe", r.rpeTesto));
    const tdStato = n(doc, "td", "vv-td vv-stato");
    tdStato.appendChild(n(doc, "span", "vv-pallino " + r.stato.chiave));
    tdStato.appendChild(n(doc, "span", "", r.stato.parola));
    if (r.stato.scritto && r.stato.parola === "Non registrato") tdStato.title = "stato scritto: " + r.stato.scritto;
    tr.appendChild(tdStato);
    const tdMenu = n(doc, "td", "vv-td vv-menu");
    const det = n(doc, "details", "vv-menu-d");
    const sum = n(doc, "summary", "vv-kebab", "\u22ee");
    sum.setAttribute("aria-label", "Menu della seduta del " + (r.data || "giorno non registrato"));
    det.appendChild(sum);
    const voci = n(doc, "div", "vv-voci");
    const vai = n(doc, "button", "vv-voce", "Vedi nel Logbook");
    vai.setAttribute("type", "button");
    vai.setAttribute("data-vai-logbook", "1");
    vai.onclick = () => { vaiAlla(doc, "overview-atleta"); };
    voci.appendChild(vai);
    det.appendChild(voci);
    tdMenu.appendChild(det);
    tr.appendChild(tdMenu);
    tbody.appendChild(tr);
  });
  tab.appendChild(tbody);
  scroll.appendChild(tab);
  card.appendChild(scroll);

  /* Il piede: quale delle due cose sta guardando questo blocco. */
  const nota = n(doc, "p", "rv-nota");
  nota.setAttribute("data-piede", "volume-kg");
  nota.appendChild(n(doc, "b", "", "Il volume è serie × ripetizioni × carico (kg)."));
  nota.appendChild(doc.createTextNode(" Le serie senza carico scritto restano fuori dal conto"
    + (dati.serieSenzaCarico ? " (" + dati.serieSenzaCarico + (dati.serieSenzaCarico === 1 ? " in queste sedute" : " in queste sedute") + ")" : "")
    + ": un carico che manca non diventa zero chili. La durata e l'RPE si leggono solo se registrati, altrimenti il trattino. Lo stato è quello che la seduta porta: «Non registrato» vuol dire che nessuno l'ha chiusa (o che non ha uno stato), non che non ci sia il volume."));
  card.appendChild(nota);
  if (dati.tutte > dati.mostrate) {
    card.appendChild(n(doc, "p", "vv-nota2",
      "Qui le ultime " + dati.mostrate + " di " + dati.tutte + " sedute; i conti dei due blocchi sotto usano tutte quelle del periodo."));
  }
  if (dati.senzaData) {
    card.appendChild(n(doc, "p", "vv-nota2",
      dati.senzaData + (dati.senzaData === 1 ? " seduta non porta la data" : " sedute non portano la data")
      + ": resta in fondo e non entra nei periodi, perché senza giorno non si sa dove metterla."));
  }
  return card;
}

/* La griglia dei gruppi: tre colonne di coppie GRUPPO | VOLUME | Δ%, dal
 * volume più alto. Il numero di righe per colonna è quello che serve. */
function cartaGruppi(doc, dati) {
  const card = n(doc, "section", "rv-card vv-gru");
  card.setAttribute("data-volume-gruppi", "1");
  card.appendChild(testataBlocco(doc, "Volume per gruppi muscolari",
    "confronto con il periodo precedente",
    n(doc, "span", "vv-conta", dati.finestre ? dati.finestre.etichetta : "periodo non registrato")));

  if (!dati.gruppi.length) {
    card.appendChild(n(doc, "p", "vv-vuoto",
      "Nessun volume da attribuire: nessuna seduta del Logbook porta un carico scritto nel periodo di "
      + SETTIMANE_PERIODO + " settimane. Il conto non lo inventa."));
    card.appendChild(n(doc, "p", "rv-nota", "Il volume è calcolato come serie × ripetizioni × carico (kg)."));
    return card;
  }

  const quante = 3;
  const perColonna = Math.ceil(dati.gruppi.length / quante);
  const griglia = n(doc, "div", "vv-griglia-gru");
  for (let c = 0; c < quante; c += 1) {
    const colonna = n(doc, "div", "vv-col-gru");
    const testa = n(doc, "div", "vv-int");
    testa.appendChild(n(doc, "span", "vv-int-n", "Gruppo muscolare"));
    testa.appendChild(n(doc, "span", "vv-int-b", ""));
    testa.appendChild(n(doc, "span", "vv-int-v", "Volume"));
    testa.appendChild(n(doc, "span", "vv-int-d", "\u0394%"));
    colonna.appendChild(testa);
    dati.gruppi.slice(c * perColonna, (c + 1) * perColonna).forEach((g) => {
      const riga = n(doc, "div", "vv-riga");
      riga.setAttribute("data-gruppo", g.nome);
      riga.setAttribute("data-volume", String(g.volume));
      riga.setAttribute("data-delta", g.deltaPct == null ? "" : String(g.deltaPct));
      riga.setAttribute("data-banda", g.banda);
      riga.appendChild(n(doc, "span", "vv-nome", g.nome));
      const bin = n(doc, "span", "vv-gbin");
      const pieno = n(doc, "i");
      pieno.style.width = dati.massimo > 0 ? Math.round((g.volume / dati.massimo) * 100) + "%" : "0%";
      bin.appendChild(pieno);
      riga.appendChild(bin);
      riga.appendChild(n(doc, "span", "vv-num", formattaNumero(g.volume)));
      const delta = n(doc, "span", "vv-delta "
        + (g.deltaPct == null ? "fermo" : g.deltaPct > 0 ? "su" : g.deltaPct < 0 ? "giu" : "fermo"), g.deltaTesto);
      if (g.deltaPct == null) {
        delta.title = g.precedente > 0
          ? "il periodo precedente non ha volume per questo gruppo"
          : "nessun volume registrato nel periodo precedente";
      }
      riga.appendChild(delta);
      if (g.esercizi.length) riga.title = g.nome + ": " + g.esercizi.slice(0, 5).join(", ")
        + (g.esercizi.length > 5 ? " e altri" : "");
      colonna.appendChild(riga);
    });
    griglia.appendChild(colonna);
  }
  card.appendChild(griglia);

  const senza = dati.gruppi.filter((g) => g.deltaPct == null && g.volume > 0).length;
  const nota = n(doc, "p", "rv-nota");
  nota.setAttribute("data-piede", "volume-kg");
  nota.appendChild(n(doc, "b", "", "Il volume è calcolato come serie × ripetizioni × carico (kg)."));
  nota.appendChild(doc.createTextNode(" Il periodo è di " + SETTIMANE_PERIODO + " settimane, ancorato all'ultima seduta registrata"
    + (dati.finestre ? " (" + dati.finestre.etichetta + ")" : "")
    + "; la variazione confronta le stesse " + SETTIMANE_PERIODO + " settimane prima"
    + (dati.finestre ? " (" + dati.finestre.precedente.etichetta + ")" : "") + "."));
  card.appendChild(nota);
  if (senza) {
    card.appendChild(n(doc, "p", "vv-nota2",
      senza + (senza === 1 ? " gruppo non ha" : " gruppi non hanno") + " volume nel periodo precedente: la variazione resta un trattino, non un +100%."));
  }
  if (dati.corpoLibero && dati.corpoLibero.serie) {
    card.appendChild(n(doc, "p", "vv-nota2",
      dati.corpoLibero.distretti.join(", ") + ": " + dati.corpoLibero.serie
      + (dati.corpoLibero.serie === 1 ? " serie a corpo libero" : " serie a corpo libero")
      + ", 0 kg. Il volume in chili non le conta, quindi il gruppo non ha una riga: non è un gruppo a zero di allenamento."));
  }
  if (dati.serieSenzaCarico) {
    card.appendChild(n(doc, "p", "vv-nota2",
      dati.serieSenzaCarico + (dati.serieSenzaCarico === 1 ? " serie del periodo non porta" : " serie del periodo non portano")
      + " il carico scritto: resta fuori dal volume, non diventa zero chili."));
  }
  if (dati.senzaDistretto && dati.senzaDistretto.esercizi.length) {
    card.appendChild(n(doc, "p", "vv-nota2",
      dati.senzaDistretto.esercizi.length + (dati.senzaDistretto.esercizi.length === 1 ? " esercizio non ha" : " esercizi non hanno")
      + " un distretto riconosciuto (" + formattaNumero(Math.round(dati.senzaDistretto.volume)) + " kg): resta fuori dai gruppi, non si mette a occhio. Sono: "
      + dati.senzaDistretto.esercizi.slice(0, 6).join(", ") + (dati.senzaDistretto.esercizi.length > 6 ? " e altri" : "") + "."));
  }
  return card;
}

/* Le due sagome con le tre fasce, i due tasti della vista e il dettaglio
 * della vista scelta. Le figure sono quelle della Specializzazione
 * (`comune/sagoma-corpo.js`), le fasce quelle di `comune/fasce-volume.js`:
 * qui non si disegna una scala nuova. */
function cartaMappa(doc, dati, vista, onVista) {
  const card = n(doc, "section", "rv-card vv-map");
  card.setAttribute("data-mappa-muscolare", "1");
  card.appendChild(testataBlocco(doc, "Mappa muscolare", "volume totale per gruppo muscolare"));

  const tasti = n(doc, "div", "vv-viste");
  tasti.setAttribute("role", "group");
  tasti.setAttribute("aria-label", "vista della mappa");
  tasti.setAttribute("data-vista-mappa", "1");
  [{ chiave: "fronte", testo: "Vista frontale" }, { chiave: "retro", testo: "Vista dorsale" }].forEach((v) => {
    const b = n(doc, "button", "vv-vista" + (vista === v.chiave ? " on" : ""), v.testo);
    b.setAttribute("type", "button");
    b.setAttribute("data-vista", v.chiave);
    b.setAttribute("aria-pressed", vista === v.chiave ? "true" : "false");
    b.onclick = () => { if (vista !== v.chiave) onVista(v.chiave); };
    tasti.appendChild(b);
  });
  card.appendChild(tasti);

  const accesi = bandePerFigura(dati.gruppi);
  const quanti = Object.keys(accesi).length;
  if (!quanti) {
    card.appendChild(n(doc, "p", "vv-vuoto",
      "Nessun gruppo ha volume nel periodo: la figura resta senza colore e non si inventa un'intensità."));
    return card;
  }
  const tela = sagoma(doc, accesi, {
    larghezza: 118,
    testoSopra: LEGENDA_MAPPA.sopra,
    testoLinea: LEGENDA_MAPPA.linea,
    testoSotto: LEGENDA_MAPPA.sotto
  });
  tela.className += " vv-sagome";
  /* Il valore di ogni muscolo, nel titolo: la figura dice il colore, il
   * numero sta scritto sopra il muscolo. */
  (dati.gruppi || []).forEach((g) => {
    if (!g.codice || g.codice === "\u2014") return;
    tela.querySelectorAll('.sg-m[data-cod="' + g.codice + '"]').forEach((m) => {
      if (m.getAttribute("src") == null) return;
      const parola = g.banda === "sopra" ? "volume alto" : g.banda === "sotto" ? "volume basso" : "volume medio";
      m.title = g.nome + " \u00b7 " + formattaNumero(g.volume) + " kg \u00b7 " + parola
        + (g.deltaPct == null ? "" : " \u00b7 " + g.deltaTesto + " sul periodo prima");
    });
  });
  /* La vista scelta si vede: la figura giusta prende l'anello, e sotto si
   * legge che cosa c'è in quella vista. Le due figure restano tutte e due. */
  const scatola = tela.querySelector('.sg-fig[data-vista="' + vista + '"]');
  if (scatola) scatola.classList.add("vv-scelta");
  card.appendChild(tela);

  const codiciVista = Object.keys(FORME).filter((c) => FORME[c].vista === vista);
  const dentro = (dati.gruppi || []).filter((g) => codiciVista.indexOf(g.codice) !== -1 && g.volume > 0);
  const dett = n(doc, "p", "vv-dett");
  dett.setAttribute("data-dettaglio-vista", vista);
  if (!dentro.length) {
    dett.appendChild(doc.createTextNode((vista === "retro" ? "Vista dorsale" : "Vista frontale")
      + ": nessun gruppo di questa vista ha volume nel periodo."));
  } else {
    dett.appendChild(n(doc, "b", "", (vista === "retro" ? "Vista dorsale" : "Vista frontale") + ": "));
    dentro.forEach((g, i) => {
      if (i) dett.appendChild(doc.createTextNode(" \u00b7 "));
      dett.appendChild(doc.createTextNode(g.nome + " " + formattaNumero(g.volume) + " kg"));
      dett.appendChild(doc.createTextNode(" "));
      dett.appendChild(n(doc, "span", "vv-banda " + g.banda,
        g.banda === "sopra" ? "alto" : g.banda === "sotto" ? "basso" : "medio"));
    });
  }
  card.appendChild(dett);

  const nota = n(doc, "p", "rv-nota");
  nota.setAttribute("data-piede", "volume-kg");
  nota.appendChild(n(doc, "b", "", "L'intensità del colore è il volume relativo del muscolo:"));
  nota.appendChild(doc.createTextNode(" ogni gruppo è colorato rispetto alla media dei gruppi che hanno volume"
    + (dati.media ? " (" + formattaNumero(Math.round(dati.media)) + " kg)" : "")
    + " — rosa da +" + SOGLIA + "% in su, verde in linea, giallo da \u2212" + SOGLIA + "% in giù, le stesse tre fasce della Specializzazione. I due tasti scelgono la vista di cui leggi i numeri; le due figure restano tutte e due."));
  card.appendChild(nota);
  if (SENZA_FORMA.length) {
    card.appendChild(n(doc, "p", "vv-nota2",
      senzaFigura() + " " + (SENZA_FORMA.length === 1 ? "resta" : "restano")
      + " fuori dalla figura (nel disegno il deltoide copre tutto il braccio): il loro volume sta nella griglia qui accanto."));
  }
  return card;
}

function senzaFigura() {
  return SENZA_FORMA.map((c) => (NOMI_DISTRETTI[c] || c).toLowerCase()).join(" e ");
}

/* Le serie per settimana: il blocco che la foto non ha e che Alice tiene.
 * Stesse regole di prima — serie intere, principali/sinergici, trattino sui
 * vuoti — e il conto è sempre `contaSerieIntere`. */
function cartaSerie(doc, conto, quante, corrente, stato) {
  const card = n(doc, "section", "rv-card vv-serie");
  card.setAttribute("data-serie-settimana", "1");
  const ch = n(doc, "div", "vv-ch");
  const t = n(doc, "div", "vv-ch-t");
  t.appendChild(n(doc, "h3", "", "Serie per settimana, S1\u2013S" + quante));
  t.appendChild(n(doc, "span", "vv-ch-sotto", "serie intere, una volta sul distretto principale"));
  ch.appendChild(t);
  const destra = n(doc, "div", "vv-ch-dx");
  const selScheda = selettoreScheda(doc, stato.codici, stato.scelta, stato.onScheda);
  if (selScheda) destra.appendChild(selScheda);
  const filtro = n(doc, "p", "vv-filtro");
  filtro.setAttribute("data-filtro-scheda", stato.scelta || "tutte");
  filtro.textContent = (stato.programma ? "Programma \u00ab" + stato.programma + "\u00bb \u00b7 " : "")
    + (stato.scelta ? "scheda " + stato.scelta : "tutte le schede") + " \u00b7 "
    + formattaNumero(conto.totale.serie) + " serie nel blocco";
  destra.appendChild(filtro);
  ch.appendChild(destra);
  card.appendChild(ch);

  /* I tre numeri: le serie della settimana, la media per distretto, i
   * distretti allenati. Sono SERIE, non chili: il piede del blocco lo dice. */
  const perSettimana = Object.create(null);
  (conto.settimane || []).forEach((s) => { perSettimana[s.numero] = s.serie; });
  const serieSettimana = corrente ? (perSettimana[corrente] || 0) : conto.totale.serie;
  const distrettiConSerie = conto.distretti.filter((d) => d.serie > 0).length;
  const numeri = n(doc, "div", "rv-numeri");
  const uno = n(doc, "div", "rv-numero");
  uno.setAttribute("data-numero", "settimana");
  uno.appendChild(n(doc, "span", "rv-et", corrente ? "Serie in S" + corrente : "Serie in tutto"));
  uno.appendChild(n(doc, "b", "rv-cifra", formattaNumero(serieSettimana)));
  uno.appendChild(n(doc, "p", "rv-nota", corrente
    ? "Tutte le serie della settimana " + corrente + ", sommate."
    : "Tutte le serie del blocco, sommate."));
  numeri.appendChild(uno);
  const due = n(doc, "div", "rv-numero");
  due.setAttribute("data-numero", "media");
  due.appendChild(n(doc, "span", "rv-et", "Media per distretto"));
  due.appendChild(n(doc, "b", "rv-cifra", distrettiConSerie
    ? numeroUno(serieSettimana / distrettiConSerie) : "\u2014"));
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
  card.appendChild(numeri);

  card.appendChild(colonneSettimane(doc, conto, quante, corrente));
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
    card.appendChild(frase);
  }

  /* Dove va il lavoro: le stesse serie, una barra per distretto. */
  const bloccoBarre = n(doc, "div", "vv-sotto");
  bloccoBarre.setAttribute("data-dove-va", "1");
  bloccoBarre.appendChild(n(doc, "h4", "vv-h4", "Dove va il lavoro"));
  bloccoBarre.appendChild(n(doc, "p", "rv-spiega", stato.settimana
    ? "Una barra per distretto: le serie di quella settimana, contate sul distretto principale dell'esercizio."
    : "Una barra per distretto: tutte le serie del blocco, contate sul distretto principale dell'esercizio."));
  const rigaSel = n(doc, "div", "rv-selriga");
  rigaSel.appendChild(selettoreSettimana(doc, quante, stato.settimana, stato.onSettimana));
  bloccoBarre.appendChild(rigaSel);
  const valori = conto.distretti.map((d) => {
    if (!stato.settimana) return d.serie;
    const c = (d.settimane || []).find((x) => x.numero === stato.settimana);
    return c ? c.serie : 0;
  });
  let massimo = 0;
  valori.forEach((v) => { if (v > massimo) massimo = v; });
  if (conto.distretti.length) {
    conto.distretti.forEach((d, idx) => {
      const riga = barra(doc, d.distretto, valori[idx], massimo);
      const c = stato.settimana ? (d.settimane || []).find((x) => x.numero === stato.settimana) : null;
      const nomi = c && Array.isArray(c.esercizi) ? c.esercizi : (d.esercizi || []);
      riga.title = d.distretto + (stato.settimana ? " \u00b7 S" + stato.settimana : " \u00b7 tutte le settimane")
        + ": " + valori[idx] + " serie" + (nomi.length ? " \u2014 " + nomi.join(" + ") : "");
      bloccoBarre.appendChild(riga);
    });
    const asse = n(doc, "div", "rv-asse");
    asse.appendChild(n(doc, "span", "", "0"));
    asse.appendChild(n(doc, "span", "", formattaNumero(massimo) + " serie"));
    bloccoBarre.appendChild(asse);
  } else {
    bloccoBarre.appendChild(n(doc, "p", "vv-vuoto", conto.righeSenzaSettimane
      ? FRASI_VUOTO_VOLUME.nessunaSettimana
      : FRASI_VUOTO_VOLUME.nessunDistretto));
  }
  card.appendChild(bloccoBarre);

  /* La tabella completa, sempre aperta. */
  card.appendChild(tabellaCompleta(doc, conto, quante, stato.modo, stato.onModo));
  const sezSin = sezioneSinergie(doc, conto, stato.modo);
  if (sezSin) card.appendChild(sezSin);

  const nota = n(doc, "p", "rv-nota");
  nota.setAttribute("data-piede", "serie-intere");
  nota.appendChild(n(doc, "b", "", "Qui si contano le serie, non i chili:"));
  nota.appendChild(doc.createTextNode(" una serie conta una volta, intera, sul distretto principale dell'esercizio. Il volume in kg della seduta sta nei blocchi qui sopra."));
  card.appendChild(nota);

  card.appendChild(rigaConteggi(doc, conto));
  return card;
}

/* ===========================================================================
 * La pagina.
 * =========================================================================== */

export function renderVolume(doc, contenitore, schede, opzioni) {
  if (!doc || !contenitore) return null;
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const quante = Number.isFinite(Number(o.quante)) && Number(o.quante) > 0 ? Math.floor(Number(o.quante)) : 8;
  const programma = String(o.programma == null ? "" : o.programma).trim();
  const corrente = Number.isFinite(Number(o.settimanaCorrente)) && Number(o.settimanaCorrente) > 0
    ? Number(o.settimanaCorrente) : null;
  const sedute = Array.isArray(o.sedute) ? o.sedute : [];
  let scelta = String(o.scheda == null ? "" : o.scheda).trim();
  /* Passo 93 — come contare i sinergici nella tabella. La scelta resta finche'
   * si cambia scheda o settimana: la pagina non torna da sola al primo modo. */
  let modoSin = MODI_SINERGICI.some((m) => m.chiave === o.modoSinergici) ? o.modoSinergici : "principali";
  /* La settimana mostrata: quella corrente se il programma la dichiara,
   * altrimenti l'ultima con serie scritte, altrimenti la prima. */
  let settimana = corrente;
  /* Passo 104 — quale vista della mappa si sta leggendo. */
  let vista = o.vista === "retro" ? "retro" : "fronte";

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

    /* I nomi delle schede per il registro: il codice della seduta tradotto nel
     * nome che Alice legge nel programma. */
    const nomiScheda = Object.create(null);
    (Array.isArray(schede) ? schede : []).forEach((s) => {
      const codice = String((s && s.codice) || "").trim();
      if (codice) nomiScheda[codice] = String((s && s.nome) || "").trim();
    });
    const gruppi = volumePerGruppi(sedute, {
      distrettoDi: typeof o.distrettoDi === "function" ? o.distrettoDi : null,
      settimane: SETTIMANE_PERIODO
    });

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
      "Quello che hai registrato: le sedute con il volume in chili che hanno mosso, i gruppi muscolari sulla mappa, e sotto le serie a settimana del blocco."));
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
    wrap.appendChild(testa);

    if (!conto.righeUtili) {
      const frase = conto.righeSenzaNome
        ? "Nessuna riga da contare: " + conto.righeSenzaNome
          + (conto.righeSenzaNome === 1 ? " riga letta non porta" : " righe lette non portano")
          + " il nome dell'esercizio, e senza nome il distretto non si riconosce. Il conto non lo inventa."
        : FRASI_VUOTO_VOLUME.nessunaRiga;
      wrap.appendChild(n(doc, "p", "vv-vuoto", frase));
      wrap.appendChild(rigaConteggi(doc, conto));
      contenitore.appendChild(wrap);
      return conto;
    }

    /* --- i tre blocchi della foto, nell'ordine della foto --- */
    const griglia = n(doc, "div", "vv-blocchi");
    griglia.appendChild(cartaRegistro(doc, sedute, {
      nomiScheda: nomiScheda,
      quanteSedute: o.quanteSedute
    }));
    griglia.appendChild(cartaGruppi(doc, gruppi));
    griglia.appendChild(cartaMappa(doc, gruppi, vista, (v) => { vista = v; disegna(); }));
    wrap.appendChild(griglia);

    /* --- le serie per settimana: il blocco che la foto non ha --- */
    wrap.appendChild(cartaSerie(doc, conto, quante, corrente, {
      codici: etichetta.schede,
      scelta: scelta,
      programma: programma,
      settimana: settimana,
      modo: modoSin,
      onScheda: (k) => { scelta = k; disegna(); },
      onSettimana: (w) => { settimana = w; disegna(); },
      onModo: (m) => { modoSin = m; disegna(); }
    }));

    const ponte = n(doc, "div", "rv-ponte");
    const p1 = n(doc, "p");
    p1.appendChild(n(doc, "b", "", "Ti serve il numero secco delle serie?"));
    p1.appendChild(doc.createTextNode(" Le stesse serie, distretto per distretto, stanno in ordine nella Specializzazione."));
    ponte.appendChild(p1);
    const vai = n(doc, "button", "rv-vai", "Vai a Specializzazione \u2192");
    vai.setAttribute("type", "button");
    vai.setAttribute("data-vai-specializzazione", "1");
    vai.onclick = () => { vaiAlla(doc, "specializzazione"); };
    ponte.appendChild(vai);
    wrap.appendChild(ponte);

    contenitore.appendChild(wrap);
    return conto;
  };

  return disegna();
}

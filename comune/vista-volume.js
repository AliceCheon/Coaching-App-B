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

function cartaKpi(doc, etichetta, valore, sotto) {
  const k = n(doc, "div", "rv-k");
  k.appendChild(n(doc, "span", "", etichetta));
  k.appendChild(n(doc, "b", "", valore));
  if (sotto) k.appendChild(n(doc, "em", "", sotto));
  return k;
}

function tabella(doc, intestazioni, righe) {
  const t = n(doc, "table", "rv-tab");
  const thead = n(doc, "thead");
  const trh = n(doc, "tr");
  intestazioni.forEach((voce, i) => trh.appendChild(n(doc, "th", i ? "num" : "", voce)));
  thead.appendChild(trh);
  t.appendChild(thead);
  const tb = n(doc, "tbody");
  righe.forEach((celle) => {
    const tr = n(doc, "tr");
    celle.forEach((voce, i) => {
      const td = n(doc, "td", i ? "num" : "");
      if (i === 0) td.appendChild(n(doc, "b", "", voce));
      else td.textContent = String(voce);
      tr.appendChild(td);
    });
    tb.appendChild(tr);
  });
  t.appendChild(tb);
  return t;
}

function numeroOTrattino(valore) {
  return valore == null ? "\u2014" : formattaNumero(valore);
}

/* La settimana 0 non e' «S0»: e' il secchio di chi la settimana non la porta. */
function nomeSettimana(numero) {
  return numero > 0 ? "S" + numero : "senza sett.";
}

/* La scala dei colori della mappa: rosa con trasparenza crescente, cosi' legge
 * bene sia sul tema scuro sia su quello chiaro. */
function tintaPeso(quota) {
  const q = Math.max(0, Math.min(1, Number(quota) || 0));
  if (q === 0) return "transparent";
  const alpha = (0.10 + q * 0.55).toFixed(2);
  return "rgba(255,79,163," + alpha + ")";
}

/* Mappa distretto x settimana: una riga per distretto, una colonna per
 * settimana, il numero di serie dentro la cella, il totale a fine riga. */
function mappaSettimane(doc, conto, quante) {
  const distretti = conto.distretti.map((d) => d.distretto);
  const settimane = [];
  for (let w = 1; w <= quante; w += 1) settimane.push(w);
  const griglia = n(doc, "div", "rv-heat");
  griglia.appendChild(n(doc, "div"));
  settimane.forEach((w) => griglia.appendChild(n(doc, "div", "rv-hh", "S" + w)));
  griglia.appendChild(n(doc, "div", "rv-hh", "Totale"));

  let massimo = 0;
  distretti.forEach((d) => {
    const per = conto.perDistrettoSettimana[d] || [];
    per.forEach((c) => { if (c.serie > massimo) massimo = c.serie; });
  });
  if (!massimo) massimo = 1;

  distretti.forEach((d) => {
    griglia.appendChild(n(doc, "div", "rv-hl", d));
    const per = conto.perDistrettoSettimana[d] || [];
    const perNumero = Object.create(null);
    per.forEach((c) => { perNumero[c.numero] = c; });
    settimane.forEach((w) => {
      const c = perNumero[w];
      const v = c ? c.serie : 0;
      const cella = n(doc, "div", "rv-hc" + (v ? "" : " vuoto"), v ? formattaNumero(v) : "\u2014");
      cella.style.background = tintaPeso(v / massimo);
      cella.title = d + " \u00b7 S" + w + " \u00b7 " + (v ? v + (v === 1 ? " serie" : " serie") : "niente di scritto");
      griglia.appendChild(cella);
    });
    const riga = conto.distretti.find((x) => x.distretto === d);
    griglia.appendChild(n(doc, "div", "rv-ht", riga ? formattaNumero(riga.serie) : "\u2014"));
  });
  return griglia;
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

export function renderVolume(doc, contenitore, schede, opzioni) {
  if (!doc || !contenitore) return null;
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const quante = Number.isFinite(Number(o.quante)) && Number(o.quante) > 0 ? Math.floor(Number(o.quante)) : 8;
  const programma = String(o.programma == null ? "" : o.programma).trim();
  /* `let`: il selettore cambia la scheda da contare e la pagina si rifà. */
  let scelta = String(o.scheda == null ? "" : o.scheda).trim();

  const disegna = () => {
    const usate = schedeScelte(schede, scelta);
    if (scelta && usate.length && String(usate[0].codice || "").trim() !== scelta) scelta = "";
    const etichetta = etichettaSchede({ programma: programma, schede: usate, scelta: scelta });
    const righe = righeDalleSchede(usate, { esercizi: o.esercizi });
    const conto = contaSerieIntere(righe, { quante: quante });
    contenitore.textContent = "";

    const testa = n(doc, "div", "rv-testa");
    const colonna = n(doc, "div");
    colonna.appendChild(n(doc, "div", "v-occhiello", "Programmi \u00b7 Riepilogo volume"));
    const titolo = n(doc, "h2");
    titolo.appendChild(doc.createTextNode("Quanto lavoro, "));
    titolo.appendChild(n(doc, "i", "", "dove"));
    colonna.appendChild(titolo);
    colonna.appendChild(rigaScheda(doc, { programma: programma, schede: usate, scelta: scelta }));
    colonna.appendChild(n(doc, "p", "v-testo", "Il volume programmato: le serie scritte nella scheda, per distretto e per settimana. L'eseguito si legge nell'Overview atleta, dove sta il Logbook."));
    testa.appendChild(colonna);
    const selettore = selettoreScheda(doc, etichetta.schede, scelta, (k) => { scelta = k; disegna(); });
    if (selettore) testa.appendChild(selettore);
    contenitore.appendChild(testa);

    const regola = n(doc, "p", "rv-nota");
    regola.appendChild(doc.createTextNode("La regola, una sola: "));
    regola.appendChild(n(doc, "b", "", "una serie conta una volta, sul distretto principale"));
    regola.appendChild(doc.createTextNode(". Niente mezzi punti e niente decimali: i totali sono serie intere. L'unico numero calcolato \u00e8 la media di serie a settimana. I distretti secondari si contano a parte, interi."));
    contenitore.appendChild(regola);

    const kpi = n(doc, "div", "rv-kpi");
    kpi.appendChild(cartaKpi(doc, "Serie in tutto", numeroOTrattino(conto.totale.serie), "serie intere contate"));
    kpi.appendChild(cartaKpi(doc, "Media settimana", testoMedia(conto.mediaSettimana), "serie a settimana, in media"));
    kpi.appendChild(cartaKpi(doc, "Settimane contate", String(conto.settimaneContate), conto.settimaneContate === 1 ? "settimana con serie" : "settimane con serie"));
    kpi.appendChild(cartaKpi(
      doc, "Settimana pi\u00f9 carica",
      conto.piuSettimana ? "S" + conto.piuSettimana.numero : "\u2014",
      conto.piuSettimana ? conto.piuSettimana.serie + " serie" : "nessuna serie scritta"
    ));
    kpi.appendChild(cartaKpi(
      doc, "Distretto in testa",
      conto.distretti.length ? conto.distretti[0].distretto : "\u2014",
      conto.distretti.length ? conto.distretti[0].serie + " serie" : "nessun distretto"
    ));
    contenitore.appendChild(kpi);

    const conteggi = n(doc, "p", "rv-nota");
    conteggi.appendChild(n(doc, "b", "", conto.righeLette + " righe lette"));
    conteggi.appendChild(doc.createTextNode(" \u00b7 " + conto.righeSenzaNome + " senza nome \u00b7 "
      + conto.fuoriVolume + " fuori volume \u00b7 " + conto.righeContate + " contate"));
    contenitore.appendChild(conteggi);

    if (!conto.righeUtili) {
      const frase = conto.righeSenzaNome
        ? "Nessuna riga da contare: " + conto.righeSenzaNome
          + (conto.righeSenzaNome === 1 ? " riga letta non porta" : " righe lette non portano")
          + " il nome dell'esercizio, e senza nome il distretto non si riconosce. Il conto non lo inventa."
        : FRASI_VUOTO_VOLUME.nessunaRiga;
      contenitore.appendChild(n(doc, "p", "pg-vuoto", frase));
      return conto;
    }

    const cardDistretti = n(doc, "div", "rv-card");
    const ch1 = n(doc, "div", "rv-ch");
    ch1.appendChild(n(doc, "h4", "", "Serie per distretto"));
    const sub1 = n(doc, "span", "", etichetta.testo);
    sub1.setAttribute("data-scheda-etichetta", "1");
    ch1.appendChild(sub1);
    cardDistretti.appendChild(ch1);
    if (!conto.distretti.length) {
      const frase = conto.righeSenzaSettimane
        ? FRASI_VUOTO_VOLUME.nessunaSettimana
        : FRASI_VUOTO_VOLUME.nessunDistretto;
      cardDistretti.appendChild(n(doc, "p", "pg-vuoto", frase));
    } else {
      cardDistretti.appendChild(tabella(
        doc,
        ["Distretto", "Serie", "Settimane"],
        conto.distretti.map((d) => [
          d.distretto,
          formattaNumero(d.serie),
          String(d.settimane.length)
        ])
      ));
    }
    contenitore.appendChild(cardDistretti);

    const cardMappa = n(doc, "div", "rv-card");
    const ch2 = n(doc, "div", "rv-ch");
    ch2.appendChild(n(doc, "h4", "", "Mappa settimana \u00d7 distretto"));
    ch2.appendChild(n(doc, "span", "", "serie scritte, distretto principale"));
    cardMappa.appendChild(ch2);
    if (conto.distretti.length) cardMappa.appendChild(mappaSettimane(doc, conto, quante));
    else cardMappa.appendChild(n(doc, "p", "pg-vuoto", FRASI_VUOTO_VOLUME.nienteMappa));
    contenitore.appendChild(cardMappa);

    const cardSettimane = n(doc, "div", "rv-card");
    const ch3 = n(doc, "div", "rv-ch");
    ch3.appendChild(n(doc, "h4", "", "Settimana per settimana"));
    ch3.appendChild(n(doc, "span", "", "le settimane non scritte restano vuote"));
    cardSettimane.appendChild(ch3);
    cardSettimane.appendChild(tabella(
      doc,
      ["Sett.", "Serie"],
      conto.settimane.map((s) => [
        nomeSettimana(s.numero),
        s.serie > 0 ? formattaNumero(s.serie) : "\u2014"
      ])
    ));
    contenitore.appendChild(cardSettimane);

    if (conto.secondari.length) {
      const cardSecondari = n(doc, "div", "rv-card");
      const ch4 = n(doc, "div", "rv-ch");
      ch4.appendChild(n(doc, "h4", "", "Distretti secondari"));
      ch4.appendChild(n(doc, "span", "", "coinvolto come secondario"));
      cardSecondari.appendChild(ch4);
      cardSecondari.appendChild(n(doc, "p", "rv-nota", "Queste serie non si sommano ai totali qui sopra: sono le serie in cui il distretto compare coinvolto come secondario, contate intere (mai mezze)."));
      cardSecondari.appendChild(tabella(
        doc,
        ["Distretto", "Serie in cui compare"],
        conto.secondari.map((s) => [s.distretto, formattaNumero(s.serie)])
      ));
      contenitore.appendChild(cardSecondari);
    }

    const nota = n(doc, "p", "rv-nota");
    nota.appendChild(n(doc, "b", "", conto.righeSenzaSecondari + " esercizi su " + conto.righeContate));
    nota.appendChild(doc.createTextNode(" non hanno i secondari registrati: non compaiono fra i distretti secondari. Il conto non li inventa."));
    contenitore.appendChild(nota);

    return conto;
  };

  return disegna();
}

/* Barbell Diva B — la pagina Specializzazione (B.14k, passo 43).
 *
 * PASSO 43 — stessa regola del Riepilogo volume: SERIE INTERE, una volta, sul
 * distretto principale dell'esercizio; i secondari si contano a parte, interi.
 * Via i mezzi punti, via le quote percentuali, via la soglia del 60%: Alice
 * (30/11/2026) «io voglio solo le serie a settimana non calcoli strani».
 * L'unico numero derivato e' la media di serie a settimana, dichiarata.
 *
 * Il conto sta in comune/serie-intere-b.js: qui c'e' solo la classifica e il
 * disegno. Se il programma attivo non c'e' o non porta esercizi leggibili, la
 * pagina dice «nessun programma attivo» e non mostra numeri.
 *
 * `calcolaSpecializzazione` (sotto) resta il CONTATORE VECCHIO, con la regola
 * 1 / 0,5: non lo usa piu' questa pagina, ma resta esportato perche' e' la
 * storia scritta del conto e le prove del passo B.14k lo leggono. Il conto
 * dello Stress e delle articolazioni non passa da nessuno dei due.
 */

import { contaVolume, righeDalleSchede, formattaNumero } from "./volume-b.js";
import { contaSerieIntere, etichettaSchede, schedeScelte, testoMedia } from "./serie-intere-b.js";

function n(doc, tag, classe, testo) {
  const e = doc.createElement(tag);
  if (classe) e.className = classe;
  if (testo != null) e.textContent = String(testo);
  return e;
}

function cartaKpi(doc, etichetta, valore, sotto) {
  const k = n(doc, "div", "sp-k");
  k.appendChild(n(doc, "span", "", etichetta));
  k.appendChild(n(doc, "b", "", valore));
  if (sotto) k.appendChild(n(doc, "em", "", sotto));
  return k;
}

/* Quota di un distretto sul volume del blocco, in percentuale. Resta per il
 * contatore vecchio (e le sue prove): la pagina non la stampa piu'. */
function quota(distretto, somma) {
  return somma > 0 ? Math.round((distretto / somma) * 1000) / 10 : 0;
}

/* Il conto VECCHIO (regola 1 / 0,5). Non lo usa piu' la pagina: il passo 43 ha
 * portato il conto a serie intere. Resta esportato perche' e' la storia del
 * conto e le prove del passo B.14k lo leggono. */
export function calcolaSpecializzazione(righe, opzioni) {
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const quante = Number.isFinite(Number(o.quante)) && Number(o.quante) > 0 ? Math.floor(Number(o.quante)) : 8;
  const soloDiretto = o.soloDiretto === true;

  const conto = contaVolume(Array.isArray(righe) ? righe : [], { quante, soloDiretto });
  if (!conto.righeContate || !conto.distretti.length) return { vuoto: true, conto };

  const somma = conto.distretti.reduce((a, d) => a + d.totale, 0);
  if (!(somma > 0)) return { vuoto: true, conto };

  const classifica = conto.distretti.slice().sort((a, b) => b.totale - a.totale);
  const mediaRaw = somma / classifica.length;
  const media = Math.round(mediaRaw * 10) / 10;
  const soglia = 0.6 * mediaRaw;
  const sotto = conto.distretti.filter((d) => d.totale > 0 && d.totale < soglia);
  const daSinergie = conto.distretti.filter((d) => d.totale > 0 && d.indirette / d.totale > 0.4);

  const leaders = [];
  for (let w = 1; w <= quante; w += 1) {
    let miglior = null;
    conto.distretti.forEach((d) => {
      const cella = (conto.perDistrettoSettimana[d.distretto] || []).find((c) => c.numero === w);
      if (!cella) return;
      const v = soloDiretto ? cella.dirette : cella.totale;
      if (v > 0 && (!miglior || v > miglior.valore)) miglior = { distretto: d.distretto, valore: v };
    });
    if (miglior) leaders.push(Object.assign({ numero: w }, miglior));
  }

  return {
    vuoto: false,
    conto,
    classifica,
    inTesta: classifica[0],
    quotaInTesta: quota(classifica[0].totale, somma),
    somma,
    mediaRaw,
    media,
    sotto,
    daSinergie,
    leaders,
    senzaSecondari: conto.righeSenzaSecondari,
    righeContate: conto.righeContate
  };
}

/* Il conto NUOVO (passo 43): serie intere sul distretto principale. */
export function calcolaSpecializzazioneSerie(righe, opzioni) {
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const quante = Number.isFinite(Number(o.quante)) && Number(o.quante) > 0 ? Math.floor(Number(o.quante)) : 8;
  const conto = contaSerieIntere(Array.isArray(righe) ? righe : [], { quante });
  if (!conto.righeContate || !conto.distretti.length) return { vuoto: true, conto };
  const classifica = conto.distretti.slice();
  if (!(classifica[0].serie > 0)) return { vuoto: true, conto };

  /* Chi guida ogni settimana: sulle serie intere, non sui punti. */
  const leaders = [];
  for (let w = 1; w <= quante; w += 1) {
    let miglior = null;
    conto.distretti.forEach((d) => {
      const cella = (conto.perDistrettoSettimana[d.distretto] || []).find((c) => c.numero === w);
      if (!cella || !(cella.serie > 0)) return;
      if (!miglior || cella.serie > miglior.serie) miglior = { distretto: d.distretto, serie: cella.serie };
    });
    if (miglior) leaders.push({ numero: w, distretto: miglior.distretto, serie: miglior.serie });
  }

  const secondari = conto.secondari;
  const soloSecondari = secondari.length;
  return {
    vuoto: false,
    conto,
    classifica,
    inTesta: classifica[0],
    somma: conto.totale.serie,
    mediaSettimana: conto.mediaSettimana,
    leaders,
    secondari,
    soloSecondari,
    serieSecondarie: conto.serieSecondarie,
    senzaSecondari: conto.righeSenzaSecondari,
    righeContate: conto.righeContate
  };
}

/* La riga «su cosa sto contando», la stessa del Riepilogo volume. */
function rigaScheda(doc, opzioni) {
  const e = etichettaSchede(opzioni);
  const p = n(doc, "p", "v-testo", e.testo);
  p.setAttribute("data-scheda-etichetta", "1");
  return p;
}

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

/* La pagina: il guscio (testata, guida) resta nel markup, qui si riempie
 * #sp-corpo. Nessun numero se non c'e' un programma che ne vale la pena. */
export function renderSpecializzazione(doc, contenitore, schede, opzioni) {
  if (!doc || !contenitore) return null;
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const quante = Number.isFinite(Number(o.quante)) && Number(o.quante) > 0 ? Math.floor(Number(o.quante)) : 8;
  const programma = String(o.programma == null ? "" : o.programma).trim();
  let scelta = String(o.scheda == null ? "" : o.scheda).trim();

  const disegna = () => {
    const usate = schedeScelte(schede, scelta);
    if (scelta && usate.length && String(usate[0].codice || "").trim() !== scelta) scelta = "";
    const etichetta = etichettaSchede({ programma: programma, schede: usate, scelta: scelta });
    const righe = righeDalleSchede(usate, { esercizi: o.esercizi });
    contenitore.textContent = "";

    if (!Array.isArray(righe) || !righe.length) {
      contenitore.appendChild(n(doc, "p", "pg-vuoto", "Nessun programma attivo: quando c'e' un programma in corso, qui si vede dove va il volume. Nessun numero inventato."));
      return null;
    }
    const calcolo = calcolaSpecializzazioneSerie(righe, { quante: quante });
    if (calcolo.vuoto) {
      contenitore.appendChild(n(doc, "p", "pg-vuoto", "Nessun programma attivo con esercizi leggibili: le schede non portano distretti riconoscibili, la pagina non mostra numeri."));
      return calcolo;
    }

    const testa = n(doc, "div", "sp-testa");
    const colonna = n(doc, "div");
    colonna.appendChild(rigaScheda(doc, { programma: programma, schede: usate, scelta: scelta }));
    testa.appendChild(colonna);
    const selettore = selettoreScheda(doc, etichetta.schede, scelta, (k) => { scelta = k; disegna(); });
    if (selettore) testa.appendChild(selettore);
    contenitore.appendChild(testa);

    const regola = n(doc, "p", "rv-nota");
    regola.appendChild(doc.createTextNode("La regola, una sola: "));
    regola.appendChild(n(doc, "b", "", "una serie conta una volta, sul distretto principale"));
    regola.appendChild(doc.createTextNode(". Niente mezzi punti e niente percentuali: i numeri sono serie intere, e la media di serie a settimana \u00e8 l'unico calcolo."));
    contenitore.appendChild(regola);

    const kpi = n(doc, "div", "sp-kpi");
    kpi.appendChild(cartaKpi(doc, "In testa", calcolo.inTesta.distretto, calcolo.inTesta.serie + (calcolo.inTesta.serie === 1 ? " serie" : " serie")));
    kpi.appendChild(cartaKpi(doc, "Serie in tutto", formattaNumero(calcolo.somma), "serie intere contate"));
    kpi.appendChild(cartaKpi(doc, "Media settimana", testoMedia(calcolo.mediaSettimana), "serie a settimana, in media"));
    kpi.appendChild(cartaKpi(doc, "Distretti contati", String(calcolo.classifica.length), "distretti principali"));
    kpi.appendChild(cartaKpi(doc, "Secondari", String(calcolo.soloSecondari), "distretti coinvolti di sponda"));
    contenitore.appendChild(kpi);

    const due = n(doc, "div", "sp-due");

    const cardRank = n(doc, "div", "sp-card");
    const ch1 = n(doc, "div", "sp-ch");
    ch1.appendChild(n(doc, "h4", "", "Classifica per serie"));
    const sub1 = n(doc, "span", "", etichetta.testo);
    sub1.setAttribute("data-scheda-etichetta", "1");
    ch1.appendChild(sub1);
    cardRank.appendChild(ch1);
    const rank = n(doc, "div", "sp-rank");
    calcolo.classifica.forEach((d, i) => {
      const r = n(doc, "div", "sp-r");
      r.setAttribute("data-d", d.distretto);
      r.appendChild(n(doc, "span", "sp-pr", String(i + 1)));
      const nm = n(doc, "div", "sp-nm");
      nm.appendChild(n(doc, "b", "", d.distretto));
      const bt = n(doc, "div", "sp-bt");
      const barra = n(doc, "i");
      barra.style.width = (calcolo.inTesta.serie > 0 ? (d.serie / calcolo.inTesta.serie * 100).toFixed(1) : "0") + "%";
      bt.appendChild(barra);
      nm.appendChild(bt);
      r.appendChild(nm);
      r.appendChild(n(doc, "span", "sp-v", formattaNumero(d.serie)));
      r.appendChild(n(doc, "span", "sp-q", d.settimane.length + (d.settimane.length === 1 ? " sett." : " sett.")));
      rank.appendChild(r);
    });
    cardRank.appendChild(rank);
    cardRank.appendChild(n(doc, "p", "rv-nota", "Conto dichiarato: una serie conta una volta, sul distretto principale dell'esercizio. Stesso conto del Riepilogo volume."));
    due.appendChild(cardRank);

    const cardSettimane = n(doc, "div", "sp-card");
    const ch2 = n(doc, "div", "sp-ch");
    ch2.appendChild(n(doc, "h4", "", "Settimana per settimana"));
    ch2.appendChild(n(doc, "span", "", "chi guida, in serie intere"));
    cardSettimane.appendChild(ch2);
    const focus = n(doc, "div", "sp-focus");
    calcolo.leaders.forEach((l) => {
      const dietro = calcolo.classifica
        .map((d) => {
          const c = (calcolo.conto.perDistrettoSettimana[d.distretto] || []).find((x) => x.numero === l.numero);
          return { distretto: d.distretto, serie: c ? c.serie : 0 };
        })
        .sort((a, b) => b.serie - a.serie)
        .find((x) => x.distretto !== l.distretto && x.serie > 0);
      const riga = n(doc, "div", "sp-f");
      riga.appendChild(n(doc, "b", "", "S" + l.numero));
      riga.appendChild(n(doc, "em", "", l.distretto));
      riga.appendChild(n(doc, "i", "", l.serie + " serie" + (dietro ? " \u00b7 poi " + dietro.distretto + " " + dietro.serie : "")));
      focus.appendChild(riga);
    });
    if (!calcolo.leaders.length) focus.appendChild(n(doc, "p", "rv-nota", "Nessuna settimana con serie scritte."));
    cardSettimane.appendChild(focus);

    const ch3 = n(doc, "div", "sp-ch");
    ch3.style.margin = "16px 0 8px";
    ch3.appendChild(n(doc, "h4", "", "In chiaro"));
    ch3.appendChild(n(doc, "span", "", "fatti, non soglie"));
    cardSettimane.appendChild(ch3);
    const avvisi = n(doc, "ul", "sp-avvisi");
    const liBuono = n(doc, "li", "g");
    liBuono.appendChild(n(doc, "b", "", calcolo.inTesta.distretto));
    liBuono.appendChild(doc.createTextNode(" guida il blocco con " + calcolo.inTesta.serie + (calcolo.inTesta.serie === 1 ? " serie" : " serie") + " contate sul distretto principale."));
    avvisi.appendChild(liBuono);
    if (calcolo.soloSecondari) {
      const li = n(doc, "li", "w");
      li.appendChild(n(doc, "b", "", calcolo.serieSecondarie + (calcolo.serieSecondarie === 1 ? " serie" : " serie")));
      li.appendChild(doc.createTextNode(" arrivano da distretti coinvolti come secondari (" + calcolo.secondari.map((s) => s.distretto).join(", ") + "): si contano a parte, intere."));
      avvisi.appendChild(li);
    } else {
      const li = n(doc, "li");
      li.appendChild(doc.createTextNode("Nessun distretto secondario registrato: ogni esercizio conta solo sul suo principale."));
      avvisi.appendChild(li);
    }
    cardSettimane.appendChild(avvisi);
    due.appendChild(cardSettimane);
    contenitore.appendChild(due);

    if (calcolo.secondari.length) {
      const cardSecondari = n(doc, "div", "sp-card");
      const ch4 = n(doc, "div", "sp-ch");
      ch4.appendChild(n(doc, "h4", "", "Distretti secondari"));
      ch4.appendChild(n(doc, "span", "", "coinvolto come secondario"));
      cardSecondari.appendChild(ch4);
      const tab = n(doc, "table", "rv-tab");
      const thead = n(doc, "thead");
      const trh = n(doc, "tr");
      trh.appendChild(n(doc, "th", "", "Distretto"));
      trh.appendChild(n(doc, "th", "num", "Serie in cui compare"));
      thead.appendChild(trh);
      tab.appendChild(thead);
      const tb = n(doc, "tbody");
      calcolo.secondari.forEach((s) => {
        const tr = n(doc, "tr");
        const td = n(doc, "td");
        td.appendChild(n(doc, "b", "", s.distretto));
        tr.appendChild(td);
        tr.appendChild(n(doc, "td", "num", formattaNumero(s.serie)));
        tb.appendChild(tr);
      });
      tab.appendChild(tb);
      cardSecondari.appendChild(tab);
      contenitore.appendChild(cardSecondari);
    }

    const nota = n(doc, "p", "rv-nota");
    nota.appendChild(n(doc, "b", "", calcolo.senzaSecondari + " esercizi su " + calcolo.righeContate));
    nota.appendChild(doc.createTextNode(" non hanno i secondari registrati: contano solo sul distretto principale. Nessun secondario a occhio."));
    contenitore.appendChild(nota);

    return calcolo;
  };

  return disegna();
}

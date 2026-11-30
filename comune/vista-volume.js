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
      "Le serie che fai in una settimana, distretto per distretto. Conti interi: una serie vale una volta sola, sul distretto principale."));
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

    /* --- contate a parte --- */
    if (conto.secondari.length) {
      const cardSec = n(doc, "section", "rv-card");
      const chSec = n(doc, "div", "rv-ch");
      chSec.appendChild(n(doc, "h3", "", "Contate a parte"));
      cardSec.appendChild(chSec);
      cardSec.appendChild(n(doc, "p", "rv-spiega",
        "Quando un esercizio lavora anche un altro muscolo, quelle serie non entrano nel conteggio principale: stanno qui, intere e separate. Così il numero di sopra resta pulito."));
      const lista = n(doc, "ul", "rv-aparte");
      conto.secondari.forEach((s) => {
        const li = n(doc, "li");
        const cosa = n(doc, "span", "rv-acosa");
        cosa.appendChild(n(doc, "b", "", s.distretto));
        if (s.esercizi && s.esercizi.length) cosa.appendChild(doc.createTextNode(" \u2014 " + s.esercizi.slice(0, 3).join(", ")));
        li.appendChild(cosa);
        li.appendChild(n(doc, "span", "rv-aquanto", "+" + formattaNumero(s.serie) + " serie"));
        lista.appendChild(li);
      });
      cardSec.appendChild(lista);
      cardSec.appendChild(n(doc, "p", "rv-spiega",
        conto.righeSenzaSecondari
          ? "Il resto degli esercizi non ha i muscoli secondari scritti nella scheda. Non li ho messi a occhio: quelli mancano e basta."
          : "Tutti gli esercizi hanno i muscoli secondari scritti nella scheda."));
      wrap.appendChild(cardSec);
    }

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

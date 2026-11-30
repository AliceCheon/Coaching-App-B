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

/* PASSO 44 (30/11/2026) — il disegno del mockup di Alice: la Specializzazione
 * risponde a un'ALTRA domanda del Riepilogo volume. Là «quanto e dove», qui
 * «chi sta davanti e chi resta indietro». Stessi numeri, letti in fila. */
function mediaDeiDistretti(calcolo) {
  const n = calcolo.classifica.length;
  if (!n) return null;
  return calcolo.somma / n;
}

function vaiAlla(doc, id) {
  const w = doc && doc.defaultView;
  if (w && typeof w.BDVAI === "function") { w.BDVAI(id); return true; }
  return false;
}

function numeroUno(valore) {
  if (valore == null || !Number.isFinite(valore)) return "\u2014";
  const arrotondato = Math.round(valore * 10) / 10;
  return (Math.abs(arrotondato - Math.round(arrotondato)) < 0.05
    ? String(Math.round(arrotondato))
    : arrotondato.toFixed(1).replace(".", ","));
}

/* La riga dell'ordine: nome, barra, differenza dalla media, serie. */
function rigaOrdine(doc, voce, massimo, media, fascia, scelto, onScegli) {
  const riga = n(doc, "button", "sp-ord" + (scelto ? " on" : "") + " " + fascia);
  riga.setAttribute("type", "button");
  riga.setAttribute("data-distretto", voce.distretto);
  riga.setAttribute("data-serie", String(voce.serie));
  const nm = n(doc, "span", "sp-ordnome", voce.distretto);
  riga.appendChild(nm);
  const bin = n(doc, "span", "sp-ordbin");
  const pieno = n(doc, "i");
  pieno.style.width = massimo ? Math.round((voce.serie / massimo) * 100) + "%" : "0%";
  bin.appendChild(pieno);
  /* la linea della media */
  const linea = n(doc, "span", "sp-ordmedia");
  linea.style.left = massimo ? Math.round((media / massimo) * 100) + "%" : "0%";
  bin.appendChild(linea);
  riga.appendChild(bin);
  const diff = voce.serie - media;
  const d = n(doc, "span", "sp-orddiff", (diff > 0 ? "+" : diff < 0 ? "\u2212" : "") + numeroUno(Math.abs(diff)));
  riga.appendChild(d);
  riga.appendChild(n(doc, "span", "sp-ordnum", formattaNumero(voce.serie)));
  riga.onclick = () => onScegli(voce.distretto);
  return riga;
}

export function renderSpecializzazione(doc, contenitore, schede, opzioni) {
  if (!doc || !contenitore) return null;
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const quante = Number.isFinite(Number(o.quante)) && Number(o.quante) > 0 ? Math.floor(Number(o.quante)) : 8;
  const programma = String(o.programma == null ? "" : o.programma).trim();
  const corrente = Number.isFinite(Number(o.settimanaCorrente)) && Number(o.settimanaCorrente) > 0
    ? Number(o.settimanaCorrente) : null;
  let scelta = String(o.scheda == null ? "" : o.scheda).trim();
  let aperto = "";

  const disegna = () => {
    const usate = schedeScelte(schede, scelta);
    if (scelta && usate.length && String(usate[0].codice || "").trim() !== scelta) scelta = "";
    const etichetta = etichettaSchede({ programma: programma, schede: usate, scelta: scelta });
    const righe = righeDalleSchede(usate, { esercizi: o.esercizi });
    contenitore.textContent = "";

    if (!Array.isArray(righe) || !righe.length) {
      contenitore.appendChild(n(doc, "p", "pg-vuoto", "Nessun programma attivo: quando c'e' un programma in corso, qui si vede chi sta davanti e chi resta indietro."));
      return null;
    }
    const calcolo = calcolaSpecializzazioneSerie(righe, { quante: quante });
    if (calcolo.vuoto) {
      const senzaDistretti = calcolo.conto && calcolo.conto.righeSenzaDistretto;
      contenitore.appendChild(n(doc, "p", "pg-vuoto", senzaDistretti
        ? "Niente da mettere in fila: le schede non portano distretti riconoscibili, e qui i numeri non si inventano."
        : "Nessun programma attivo con esercizi leggibili: le schede non portano serie scritte, e qui i numeri non si inventano."));
      return calcolo;
    }

    const media = mediaDeiDistretti(calcolo);
    const massimo = calcolo.classifica[0].serie;
    const sogliaAlta = Math.round(media * 1.25);
    const sogliaBassa = Math.round(media * 0.75);
    const fasciaDi = (v) => v >= sogliaAlta ? "spinge" : (v < sogliaBassa ? "indietro" : "in-linea");
    if (!aperto) aperto = calcolo.classifica[0].distretto;

    const wrap = n(doc, "div", "rv-wrap sp-wrap");

    const testa = n(doc, "header", "rv-testa");
    const colonna = n(doc, "div");
    colonna.appendChild(n(doc, "div", "v-occhiello", "Programmi \u00b7 Specializzazione"));
    const titolo = n(doc, "h2");
    titolo.appendChild(doc.createTextNode("Chi "));
    titolo.appendChild(n(doc, "i", "", "spinge"));
    titolo.appendChild(doc.createTextNode(" di pi\u00f9"));
    colonna.appendChild(titolo);
    colonna.appendChild(n(doc, "p", "v-testo",
      "Sono gli stessi numeri dell'altra pagina, messi in fila dal pi\u00f9 allenato al meno. Qui non conta quanto lavori in tutto: conta l'ordine."));
    const dove = n(doc, "div", "rv-contesto");
    const chi = n(doc, "span", "", etichetta.testo);
    chi.setAttribute("data-scheda-etichetta", "1");
    dove.appendChild(chi);
    dove.appendChild(n(doc, "span", "rv-viso", "\u00b7"));
    dove.appendChild(n(doc, "span", "", "Stesse " + formattaNumero(calcolo.somma) + " serie del Riepilogo volume"));
    const indietro = n(doc, "button", "rv-link", "\u2190 torna ai numeri");
    indietro.setAttribute("type", "button");
    indietro.setAttribute("data-vai-volume", "1");
    indietro.onclick = () => { vaiAlla(doc, "riepilogo-volume"); };
    dove.appendChild(indietro);
    colonna.appendChild(dove);
    testa.appendChild(colonna);
    const selScheda = selettoreScheda(doc, etichetta.schede, scelta, (k) => { scelta = k; aperto = ""; disegna(); });
    if (selScheda) testa.appendChild(selScheda);
    wrap.appendChild(testa);

    const regola = n(doc, "p", "rv-nota");
    regola.appendChild(doc.createTextNode("La regola, una sola: "));
    regola.appendChild(n(doc, "b", "", "una serie conta una volta, sul distretto principale"));
    regola.appendChild(doc.createTextNode(". I numeri sono serie intere; l'unico calcolo \u00e8 la differenza dalla media."));
    wrap.appendChild(regola);

    /* --- l'ordine dei distretti --- */
    const cardOrdine = n(doc, "section", "rv-card");
    const chO = n(doc, "div", "rv-ch");
    chO.appendChild(n(doc, "h3", "", "L'ordine dei distretti"));
    chO.appendChild(n(doc, "span", "rv-chnota", "media: " + numeroUno(media) + " serie"));
    cardOrdine.appendChild(chO);
    cardOrdine.appendChild(n(doc, "p", "rv-spiega",
      "La linea in mezzo a ogni barra \u00e8 la media di " + numeroUno(media) + " serie. Chi sta a destra spinge, chi sta a sinistra \u00e8 indietro; il numero a fianco sono le serie in pi\u00f9 o in meno."));
    const fasce = n(doc, "div", "sp-fasce");
    [["spinge", "spinge \u00b7 " + sogliaAlta + " o pi\u00f9"], ["in-linea", "in linea \u00b7 da " + sogliaBassa + " a " + (sogliaAlta - 1)], ["indietro", "indietro \u00b7 meno di " + sogliaBassa]]
      .forEach(([k, t]) => { const s = n(doc, "span", "sp-fascia " + k, t); fasce.appendChild(s); });
    cardOrdine.appendChild(fasce);
    const lista = n(doc, "div", "sp-ordine");
    calcolo.classifica.forEach((voce) => {
      lista.appendChild(rigaOrdine(doc, voce, massimo, media, fasciaDi(voce.serie), voce.distretto === aperto, (nome) => { aperto = nome; disegna(); }));
    });
    cardOrdine.appendChild(lista);
    wrap.appendChild(cardOrdine);

    /* --- il distretto scelto --- */
    const scelto = calcolo.classifica.find((d) => d.distretto === aperto) || calcolo.classifica[0];
    if (scelto) {
      const cardDett = n(doc, "section", "rv-card");
      const chD = n(doc, "div", "rv-ch");
      chD.appendChild(n(doc, "h3", "", scelto.distretto));
      chD.appendChild(n(doc, "span", "rv-chnota", fasciaDi(scelto.serie) === "spinge" ? "spinge" : fasciaDi(scelto.serie) === "indietro" ? "indietro" : "in linea"));
      cardDett.appendChild(chD);
      const tre = n(doc, "div", "rv-numeri");
      [["Serie a settimana", formattaNumero(scelto.serie), "contate sul principale"],
       ["Differenza dalla media", (scelto.serie - media > 0 ? "+" : scelto.serie - media < 0 ? "\u2212" : "") + numeroUno(Math.abs(scelto.serie - media)), "media " + numeroUno(media)],
       ["Serie sul totale", formattaNumero(scelto.serie) + " di " + formattaNumero(calcolo.somma), "niente percentuali"]]
        .forEach(([et, cifra, nota]) => {
          const c = n(doc, "div", "rv-numero");
          c.appendChild(n(doc, "span", "rv-et", et));
          c.appendChild(n(doc, "b", "rv-cifra", cifra));
          c.appendChild(n(doc, "p", "rv-nota", nota));
          tre.appendChild(c);
        });
      cardDett.appendChild(tre);
      if (scelto.esercizi && scelto.esercizi.length) {
        cardDett.appendChild(n(doc, "p", "rv-spiega", "Da dove viene: " + scelto.esercizi.slice(0, 6).join(", ") + (scelto.esercizi.length > 6 ? " e altri." : ".")));
      }
      wrap.appendChild(cardDett);
    }

    /* --- quanto ti costa --- */
    const ultimi = calcolo.classifica.slice(-3).reverse();
    if (ultimi.length >= 2) {
      const cardCosto = n(doc, "section", "rv-card");
      const chC = n(doc, "div", "rv-ch");
      chC.appendChild(n(doc, "h3", "", "Quanto ti costa"));
      cardCosto.appendChild(chC);
      cardCosto.appendChild(n(doc, "p", "rv-spiega",
        "Ogni serie che dai a un distretto la togli a un altro. Questi " + (ultimi.length === 3 ? "tre" : "due") + " sono quelli che restano indietro."));
      const ul = n(doc, "ul", "rv-aparte");
      ultimi.forEach((d) => {
        const li = n(doc, "li");
        const cosa = n(doc, "span", "rv-acosa");
        cosa.appendChild(n(doc, "b", "", d.distretto));
        li.appendChild(cosa);
        li.appendChild(n(doc, "span", "rv-aquanto", formattaNumero(d.serie) + " serie"));
        ul.appendChild(li);
      });
      cardCosto.appendChild(ul);
      const sommaUltimi = ultimi.reduce((a, d) => a + d.serie, 0);
      const frase = n(doc, "p", "rv-spiega");
      frase.appendChild(doc.createTextNode("In " + ultimi.length + " distretti fai "));
      frase.appendChild(n(doc, "b", "", formattaNumero(sommaUltimi) + " serie in tutto"));
      frase.appendChild(doc.createTextNode(". " + calcolo.inTesta.distretto + " da soli ne fanno " + formattaNumero(calcolo.inTesta.serie) + ". Non è un errore: è una scelta. Ma è meglio saperlo."));
      cardCosto.appendChild(frase);
      wrap.appendChild(cardCosto);
    }

    /* --- cosa non so ancora --- */
    const cardSo = n(doc, "section", "rv-card");
    const chSo = n(doc, "div", "rv-ch");
    chSo.appendChild(n(doc, "h3", "", "Cosa non so ancora"));
    chSo.appendChild(n(doc, "span", "rv-chnota", "tre cose che mancano"));
    cardSo.appendChild(chSo);
    const ul = n(doc, "ul", "rv-aparte");
    const punti = [
      corrente
        ? "La settimana che stai facendo è la " + corrente + " di " + quante + ". Con una settimana sola non posso dire se è un ciclo o un'abitudine."
        : "Non so quale settimana stai facendo: il programma non porta la data di inizio, quindi non ti dico «oggi sei alla S4».",
      "Quanto vuoi che cresca ogni distretto: nel programma non c'è scritto. Questa pagina legge quello che fai, non quello che dovresti fare.",
      "Le serie dei secondari: se un esercizio per le spalle carica anche il petto, quel lavoro qui non si vede. Sta nel Riepilogo volume, contato a parte."
    ];
    punti.forEach((t) => {
      const li = n(doc, "li");
      li.appendChild(n(doc, "span", "rv-acosa", t));
      ul.appendChild(li);
    });
    cardSo.appendChild(ul);
    wrap.appendChild(cardSo);

    const ponte = n(doc, "div", "rv-ponte");
    const p1 = n(doc, "p");
    p1.appendChild(n(doc, "b", "", "Ti serve il numero secco?"));
    p1.appendChild(doc.createTextNode(" Le stesse serie, con le settimane una per una, stanno nel Riepilogo volume."));
    ponte.appendChild(p1);
    const vai = n(doc, "button", "rv-vai", "\u2190 Torna al Riepilogo volume");
    vai.setAttribute("type", "button");
    vai.setAttribute("data-vai-volume", "1");
    vai.onclick = () => { vaiAlla(doc, "riepilogo-volume"); };
    ponte.appendChild(vai);
    wrap.appendChild(ponte);

    contenitore.appendChild(wrap);
    return calcolo;
  };

  return disegna();
}

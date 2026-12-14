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

/* PASSO 101 — i tasti delle schede, sempre in vista.
 *
 * Prima il selettore spariva quando si sceglieva una scheda (restava solo
 * «torna ai numeri», che porta al Riepilogo volume) e non c'era piu' modo di
 * tornare all'insieme: difetto trovato da Alice. Adesso la riga dei tasti c'e'
 * sempre, «Tutte» e' la vista d'insieme e si accende quando non hai scelto
 * nulla, e ricliccare la scheda gia' scelta riporta a «Tutte». */
function tastiScheda(doc, codici, scelta, onScegli) {
  const box = n(doc, "div", "rv-seg sp-tasti");
  box.setAttribute("role", "group");
  box.setAttribute("aria-label", "schede: tutte o una");
  box.setAttribute("data-scelta-scheda", "1");
  const voci = [{ chiave: "", testo: "Tutte" }].concat(codici.map((c) => ({ chiave: c, testo: "Scheda " + c })));
  voci.forEach((v) => {
    const acceso = scelta === v.chiave;
    const b = n(doc, "button", acceso ? "on" : "", v.testo);
    b.setAttribute("type", "button");
    b.setAttribute("data-scheda", v.chiave || "tutte");
    b.setAttribute("aria-pressed", acceso ? "true" : "false");
    b.onclick = () => onScegli(v.chiave);
    box.appendChild(b);
  });
  return box;
}


function vaiAlla(doc, id) {
  const w = doc && doc.defaultView;
  if (w && typeof w.BDVAI === "function") { w.BDVAI(id); return true; }
  return false;
}


/* ---- la pagina, nella forma del mockup (passo 99) -------------------------
 *
 * Alice, 14/12: «le tab che mi piacciono devono avere la struttura delle foto
 * del mockup», con i nostri colori e i nostri font. La foto 15 mette: a
 * sinistra l'elenco (icona, nome, barra che parte dallo zero su scala -30/+30,
 * indice, badge), a destra le due figure del corpo con la legenda, e una nota
 * in fondo a sinistra.
 *
 * Il numero non cambia: le serie intere sul distretto principale. Cambia solo
 * come si legge — la differenza dalla media diventa un indice in percentuale,
 * che e' quello che il mockup scrive grande a destra della barra.
 */

import { codiceDistretto, NOMI_DISTRETTI } from "./distretti-b.js";
import { nomePulito } from "./nome-pulito.js";
import { sagoma, accendi, icona, FORME, SENZA_FORMA, formaDi } from "./sagoma-corpo.js";
/* Passo 100 — il pannello di un distretto vive in un modulo suo: qui si apre
 * soltanto. La stessa sagoma sta nel Riepilogo volume e nello Stress, e il
 * pannello e' scritto per essere chiamato da li' con `datiDistretto`: una
 * copia sola, non tre. */
import { datiDistretto, apriPannelloDistretto } from "./distretto-pannello.js";
/* Passo 101 — le tre fasce di volume (e la soglia che le separa) stanno in un
 * modulo solo: la tabella, la figura e il pannello leggono gli stessi numeri e
 * gli stessi colori. */
import { SOGLIA, SCALA, fasciaDi, bandaDi, testoFascia, FASCE } from "./fasce-volume.js";

function numeroUno(valore) {
  if (valore == null || !Number.isFinite(valore)) return "\u2014";
  const arrotondato = Math.round(valore * 10) / 10;
  return (Math.abs(arrotondato - Math.round(arrotondato)) < 0.05
    ? String(Math.round(arrotondato))
    : arrotondato.toFixed(1).replace(".", ","));
}

function conSegno(valore) {
  if (valore == null || !Number.isFinite(valore)) return "\u2014";
  const testo = numeroUno(Math.abs(valore));
  if (Math.abs(valore) < 0.05) return "0%";
  return (valore > 0 ? "+" : "\u2212") + testo + "%";
}

/* L'indice di ogni distretto, con il codice e la fascia: una funzione sola,
 * cosi' la prova e la pagina leggono lo stesso conto. */
export function indiciSpecializzazione(classifica) {
  const elenco = Array.isArray(classifica) ? classifica.filter((v) => v && typeof v === "object") : [];
  if (!elenco.length) return [];
  const somma = elenco.reduce((a, v) => a + (Number(v.serie) || 0), 0);
  const media = somma / elenco.length;
  return elenco.map((voce) => {
    const indice = media > 0 ? Math.round((voce.serie / media - 1) * 1000) / 10 : null;
    return Object.assign({}, voce, {
      indice: indice,
      codice: codiceDistretto(voce.distretto),
      fascia: indice == null ? "zero" : fasciaDi(indice)
    });
  });
}

/* L'elenco dei distretti che il disegno non sa accendere, a parole. */
function senzaFigura() {
  return SENZA_FORMA.map((c) => (NOMI_DISTRETTI[c] || c).toLowerCase()).join(", ");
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

    const quanti = calcolo.classifica.length;
    const media = calcolo.somma / quanti;
    /* L'indice: di quanto un distretto sta sopra o sotto la media del corpo.
     * E' l'unico numero derivato, ed e' dichiarato sotto la lista. */
    const elenco = indiciSpecializzazione(calcolo.classifica);
    /* Ogni distretto ha la sua fascia: non ci sono più gruppi spenti. Chi non
     * ha una forma nel disegno non entra qui — la sua riga resta il modo per
     * aprirlo, e la nota in fondo dice quali sono. */
    const accesi = Object.create(null);
    elenco.forEach((v) => {
      /* Il nome conta: «Q» e' sia quadricipiti sia adduttori, ma la forma nel
       * disegno e' una sola — quella del quadricipite. */
      if (formaDi(v.codice, v.distretto)) accesi[v.codice] = bandaDi(v.indice);
    });
    if (!aperto || !elenco.some((v) => v.distretto === aperto)) aperto = elenco[0].distretto;

    /* Apre il pannello di un distretto. `voce` e' la riga dell'elenco (o null
     * per un muscolo della figura che non e' in classifica: in quel caso il
     * pannello dice che il conto non lo porta). Il fuoco torna al nodo che ha
     * aperto: la riga, o il muscolo. */
    const apriDistretto = (voce, ritorno) => {
      const dati = datiDistretto({
        distretto: voce && voce.distretto ? voce.distretto : "",
        codice: voce && voce.codice ? voce.codice : "",
        haFigura: Boolean(voce && formaDi(voce.codice, voce.distretto)),
        indice: voce ? voce.indice : null,
        fascia: voce ? fasciaDi(voce.indice) : null,
        media: media,
        schede: usate,
        conto: calcolo.conto,
        sedute: o.sedute,
        settimana: corrente,
        rotazione: o.rotazione,
        giorniSettimana: o.giorniSettimana,
        esercizi: o.esercizi,
        quanteSedute: o.quanteSedute
      });
      if (!dati || !dati.distretto) return null;
      return apriPannelloDistretto(doc, dati, { ritornoFocus: ritorno || null });
    };

    /* Dalla figura: arriva il codice del disegno; il nome del distretto e'
     * quello dell'elenco, cosi' i due lati non si chiamano in due modi. */
    const apriDaFigura = (codice) => {
      const voce = elenco.find((v) => v.codice === codice) || null;
      const nodo = contenitore.querySelector('.sg-m[data-cod="' + codice + '"]');
      if (voce) return apriDistretto(voce, nodo);
      const nomeForma = FORME[codice] ? nomePulito(FORME[codice]["nome"]) : "";
      return apriDistretto({ distretto: nomeForma, codice: codice, indice: null }, nodo);
    };

    const wrap = n(doc, "div", "rv-wrap sp-wrap");

    /* --- la testata: titolo, una riga di spiegazione, il selettore a destra --- */
    const testa = n(doc, "header", "rv-testa");
    const colonna = n(doc, "div");
    colonna.appendChild(n(doc, "div", "v-occhiello", "Programmi \u00b7 Specializzazione"));
    const titolo = n(doc, "h2");
    titolo.appendChild(doc.createTextNode("Chi "));
    titolo.appendChild(n(doc, "i", "", "spinge"));
    titolo.appendChild(doc.createTextNode(" di pi\u00f9"));
    colonna.appendChild(titolo);
    colonna.appendChild(n(doc, "p", "v-testo",
      "Quanto ogni distretto sta sopra o sotto la media del corpo. Sopra la barra il numero lo dice in percentuale."));
    const dove = n(doc, "div", "rv-contesto");
    const chi = n(doc, "span", "", etichetta.testo);
    chi.setAttribute("data-scheda-etichetta", "1");
    dove.appendChild(chi);
    /* Il conteggio delle serie sta nella riga sotto i tasti: qui non si ripete. */
    dove.appendChild(n(doc, "span", "rv-viso", "\u00b7"));
    const indietro = n(doc, "button", "rv-link", "\u2190 torna ai numeri");
    indietro.setAttribute("type", "button");
    indietro.setAttribute("data-vai-volume", "1");
    indietro.onclick = () => { vaiAlla(doc, "riepilogo-volume"); };
    dove.appendChild(indietro);
    colonna.appendChild(dove);
    testa.appendChild(colonna);

    const destra = n(doc, "div");

    /* Passo 101 — i tasti delle schede restano SEMPRE in vista, con «Tutte» in
     * testa: scegliendo una scheda i tasti non spariscono piu' (difetto
     * trovato da Alice: restava solo «torna ai numeri»). Riclic sulla scheda
     * gia' scelta = torna a «Tutte». */
    const codiciSchede = (Array.isArray(schede) ? schede : [])
      .map((s) => String((s && s.codice) || "").trim())
      .filter((c) => c && c !== "—");
    destra.appendChild(tastiScheda(doc, codiciSchede, scelta, (k) => {
      scelta = k === scelta ? "" : k;
      aperto = "";
      disegna();
    }));
    /* La riga sotto i tasti: che cosa si sta contando. Se il filtro cambia i
     * numeri, si vede qui — programma, scheda (o tutte), quante serie. */
    const filtro = n(doc, "p", "sp-filtro");
    filtro.setAttribute("data-filtro-scheda", scelta || "tutte");
    filtro.textContent = (programma ? "Programma «" + programma + "» · " : "")
      + (scelta ? "scheda " + scelta : "tutte le schede") + " · "
      + formattaNumero(calcolo.somma) + " serie";
    destra.appendChild(filtro);
    /* Il tasto della guida sta nella pagina (lo lega guide-vive.js): qui si
     * sposta accanto al selettore, dove il mockup mette il suo «i». Spostare
     * il nodo non stacca il clic: la legatura e' sull'elemento. */
    const guida = typeof doc.getElementById === "function" ? doc.getElementById("sp-guida") : null;
    if (guida && guida.parentNode !== destra) destra.appendChild(guida);
    testa.appendChild(destra);
    wrap.appendChild(testa);

    /* --- le due colonne --- */
    const mk = n(doc, "div", "mk");
    const sx = n(doc, "div", "mk-sx");
    const card = n(doc, "section", "mk-card");

    const ch = n(doc, "div", "mk-ch");
    ch.appendChild(n(doc, "h4", "", "Gruppo muscolare"));
    ch.appendChild(n(doc, "span", "", "Indice di specializzazione"));
    card.appendChild(ch);

    const lista = n(doc, "div", "sg-lista");
    elenco.forEach((voce) => {
      const fascia = voce.indice == null ? "zero" : fasciaDi(voce.indice);
      const banda = bandaDi(voce.indice);
      const riga = n(doc, "button", "sg-riga" + (voce.distretto === aperto ? " on" : ""));
      riga.setAttribute("data-banda", banda);
      riga.setAttribute("type", "button");
      riga.setAttribute("data-distretto", voce.distretto);
      riga.setAttribute("data-indice", voce.indice == null ? "" : String(voce.indice));
      riga.setAttribute("aria-pressed", voce.distretto === aperto ? "true" : "false");

      /* Passo 101 — la colonna dell'icona ha una misura sola: il nome parte
       * sempre dallo stesso pixel, anche quando l'icona manca (li' c'e' un
       * cerchio vuoto della stessa misura). Prima la colonna si allargava e si
       * stringeva col disegno, e i nomi uscivano sfalsati. */
      const nome = n(doc, "span", "sg-nome");
      const slot = n(doc, "span", "sg-icona");
      slot.setAttribute("data-icona", voce.codice || "?");
      const ic = formaDi(voce.codice, voce.distretto) ? icona(doc, voce.codice, banda) : null;
      if (ic) slot.appendChild(ic);
      else slot.appendChild(n(doc, "span", "sg-ic vuoto"));
      nome.appendChild(slot);
      nome.appendChild(n(doc, "span", "sg-nomix", nomePulito(voce.distretto)));
      riga.appendChild(nome);

      const cella = n(doc, "span", "sg-barraCella");
      const barra = n(doc, "span", "sg-barra");
      const larghezza = voce.indice == null ? 0 : Math.min(Math.abs(voce.indice), SCALA) / SCALA * 50;
      const pieno = n(doc, "i", fascia === "neg" ? "neg" : "pos");
      if (fascia === "neg") { pieno.style.right = "50%"; } else { pieno.style.left = "50%"; }
      pieno.style.width = larghezza.toFixed(2) + "%";
      if (!larghezza) pieno.style.display = "none";
      barra.appendChild(pieno);
      barra.appendChild(n(doc, "b"));
      cella.appendChild(barra);
      const asse = n(doc, "span", "sg-asse");
      ["\u221230%", "\u221215%", "0", "+15%", "+30%"].forEach((t) => asse.appendChild(n(doc, "i", "", t)));
      cella.appendChild(asse);
      riga.appendChild(cella);

      riga.appendChild(n(doc, "span", "sg-indice " + fascia, conSegno(voce.indice)));
      riga.appendChild(n(doc, "span", "sg-badge " + fascia, testoFascia(fascia)));

      riga.onclick = () => {
        aperto = voce.distretto;
        disegna();
        /* La riga appena disegnata e' quella che riprende il fuoco alla
         * chiusura: quella vecchia non e' piu' nella pagina. */
        const nuove = contenitore.querySelectorAll(".sg-riga");
        let torna = null;
        nuove.forEach((x) => { if (x.getAttribute("data-distretto") === voce.distretto) torna = x; });
        apriDistretto(voce, torna);
      };
      riga.onkeydown = (ev) => {
        const k = ev && ev.key;
        if (k !== "Enter" && k !== " " && k !== "Spacebar") return;
        if (ev.preventDefault) ev.preventDefault();
        riga.onclick();
      };
      riga.setAttribute("aria-haspopup", "dialog");
      lista.appendChild(riga);
    });
    card.appendChild(lista);

    const regola = n(doc, "p", "rv-spiega");
    regola.setAttribute("data-regola-fasce", "1");
    regola.appendChild(doc.createTextNode("L'indice \u00e8 la differenza dalla media del corpo (" + numeroUno(media) + " serie): "));
    regola.appendChild(n(doc, "b", "", "rosa da +" + SOGLIA + "% in su"));
    regola.appendChild(doc.createTextNode(", "));
    regola.appendChild(n(doc, "b", "", "giallo da \u2212" + SOGLIA + "% in gi\u00f9"));
    regola.appendChild(doc.createTextNode(", "));
    regola.appendChild(n(doc, "b", "", "verde in mezzo"));
    regola.appendChild(doc.createTextNode(". La figura prende la stessa fascia del numero."));
    card.appendChild(regola);
    sx.appendChild(card);

    /* la nota in fondo, dove il mockup la mette: resta solo per i gruppi che
     * il disegno non sa dare (passo 101: femorali e addominali sono entrati,
     * bicipiti e tricipiti no) */
    if (SENZA_FORMA.length) {
      const nota = n(doc, "div", "mk-nota");
      nota.setAttribute("data-nota-senza-figura", "1");
      nota.appendChild(n(doc, "span", "mk-nota-ic", "i"));
      const nt = n(doc, "span");
      nt.appendChild(doc.createTextNode("La figura colora tutti i gruppi che il disegno ha. "));
      nt.appendChild(n(doc, "b", "", senzaFigura()));
      nt.appendChild(doc.createTextNode(" restano con il numero e senza colore: nel disegno il deltoide copre tutto il braccio, e un ritaglio del bicipite sarebbe una fascia intorno al braccio, non un muscolo. Si aprono dalla loro riga nell'elenco."));
      nota.appendChild(nt);
      sx.appendChild(nota);
    }

    /* Le cose che questa pagina non sa, chiuse in una riga: il mockup non le
     * ha, ma non saperle e non dirlo sarebbe peggio che averle fuori posto. */
    const piu = n(doc, "details", "mk-piu");
    piu.appendChild(n(doc, "summary", "", "Cosa non so ancora"));
    const el = n(doc, "ul");
    [
      "La regola: una serie conta una volta, sul distretto principale. Le serie dei secondari stanno nel Riepilogo volume, contate a parte.",
      corrente
        ? "La settimana che stai facendo \u00e8 la " + corrente + " di " + quante + "."
        : "Non so quale settimana stai facendo: il programma non porta la data di inizio.",
      "Quanto vuoi che cresca ogni distretto non sta scritto nel programma: qui leggo quello che fai, non quello che dovresti fare."
    ].forEach((t) => el.appendChild(n(doc, "li", "", t)));
    piu.appendChild(el);
    sx.appendChild(piu);

    /* --- la colonna della figura --- */
    const dx = n(doc, "aside", "mk-card mk-figura");
    const tela = sagoma(doc, accesi, {
      larghezza: 126,
      testoSopra: "Sopra la media",
      testoLinea: "In linea",
      testoSotto: "Sotto la media",
      apribile: apriDaFigura
    });
    dx.appendChild(tela);

    /* Il distretto scelto si vede anche sulla figura: se ha una forma, il suo
     * pezzo prende un alone. Chi non ce l'ha resta senza — e la nota in fondo
     * dice perche': il disegno non lo sa accendere. */
    const codiceScelto = (elenco.find((v) => v.distretto === aperto) || {}).codice;
    if (codiceScelto) {
      const pezzoScelto = tela.querySelector('.sg-m[data-cod="' + codiceScelto + '"]');
      if (pezzoScelto) pezzoScelto.classList.add("sg-scelto");
    }

    /* la riga del distretto scelto: sta sotto la legenda, dove il mockup
     * lascia lo spazio — un clic sulla riga la riempie */
    const dett = n(doc, "p", "sg-dett");
    dett.setAttribute("data-dettaglio-distretto", "1");
    const scelto = elenco.find((v) => v.distretto === aperto) || elenco[0];
    const b = n(doc, "b", "", scelto.distretto);
    dett.appendChild(b);
    dett.appendChild(doc.createTextNode(
      " \u00b7 " + formattaNumero(scelto.serie) + " serie nel blocco, media " + numeroUno(media)
      + (scelto.indice == null ? "" : " \u00b7 indice " + conSegno(scelto.indice))));
    if (scelto.esercizi && scelto.esercizi.length) {
      dett.appendChild(doc.createTextNode(" \u00b7 da: " + scelto.esercizi.slice(0, 4).join(", ")
        + (scelto.esercizi.length > 4 ? " e altri" : "") + "."));
    }
    dx.appendChild(dett);

    const quantiAccesi = Object.keys(accesi).filter((c) => FORME[c]).length;
    dx.appendChild(n(doc, "p", "sg-nota", quantiAccesi
      ? "Rosa sopra la media, verde in linea, giallo sotto: " + quantiAccesi + (quantiAccesi === 1 ? " gruppo" : " gruppi")
        + " su " + quanti + " hanno la loro fascia e si aprono col clic"
        + (scelta ? " (si conta la scheda " + scelta + ")" : "") + "."
      : "Nessun distretto ha una forma in questa classifica: la figura resta senza colore, e i numeri stanno nell'elenco."));

    mk.appendChild(sx);
    mk.appendChild(dx);
    wrap.appendChild(mk);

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

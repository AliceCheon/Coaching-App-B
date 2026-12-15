/* Barbell Diva B — la tab «Database esercizi» nella forma della foto 11.
 *
 * PASSO 106 (15/12/2026). La foto (mockup-16/11-database-esercizi.png) ha, in
 * quest'ordine:
 *   - in testa il titolo «DATABASE ESERCIZI» e, a destra, il tasto «Nuovo
 *     esercizio»;
 *   - sotto, il campo di ricerca («cerca esercizio, attrezzo, muscolo…») e il
 *     tasto «Filtri avanzati»;
 *   - la riga dei gruppi, con quello scelto acceso;
 *   - la tabella CODICE · NOME ESERCIZIO · GRUPPO MUSCOLARE · ATTREZZO · SERIE
 *     · ULTIMO CARICO, con le frecce di ordinamento e le righe zebrate;
 *   - a destra la carta «Gruppo muscolare selezionato» con le due sagome
 *     FRONTE/RETRO e il gruppo acceso, e in fondo il suggerimento;
 *   - cliccando una riga si apre il dettaglio dell'esercizio.
 *
 * Cosa disegna questa vista e cosa trova già in pagina: le RIGHE sono la
 * tabella del catalogo scritta in `desktop/index.html` (551 righe: 176 nel
 * corpo e 375 nel blocco `#db-aggiunte`, che qui si aggiungono al primo
 * disegno — prima il progressivo del codice sarebbe stato contato su metà
 * catalogo). La vista non ricostruisce il catalogo: riempie le quattro colonne
 * che nessuno scriveva (codice, attrezzo, serie, ultimo carico), filtra,
 * ordina e disegna la carta di destra. I conti stanno in
 * `comune/database-esercizi.js`; il pannello del dettaglio è quello che c'era
 * (`data-dett` sulla riga), con in più una riga che dice codice, attrezzo,
 * set base e TUT — i due dati che stavano nelle colonne tolte.
 *
 * I dati che non stanno nel catalogo arrivano dal programma attivo (le schede,
 * per le serie prescritte) e dal Logbook (le sedute, per l'ultimo carico):
 * `app-v31.js` li ha già letti e li passa a `pitta()`. Finché non arrivano, le
 * due colonne dicono il trattino — mai uno zero.
 */

import { figura, accendi, FORME } from "./sagoma-corpo.js";
import { codiceDistretto } from "./distretti-b.js";
import { normalizzaNome } from "./riconoscimento-esercizio.js";
import {
  TRATTINO,
  elencoAttrezzi,
  gruppiPresenti,
  indiceCarichi,
  indiceSerie,
  mappaCodici,
  righeDatabase,
  chiaveVoce,
  confrontaColonna,
  testoCarico,
  testoData,
  giorniDa
} from "./database-esercizi.js";

const TUTTI = "";

function n(doc, tag, classe, testo) {
  const e = doc.createElement(tag);
  if (classe) e.className = classe;
  if (testo != null) e.textContent = String(testo);
  return e;
}

/* Il gruppo → il pezzo del disegno. La mappa dei distretti è quella di sempre
 * (`codiceDistretto`), ma «Q» lo portano due gruppi: i quadricipiti (che nel
 * disegno ci sono) e gli adduttori (che non ci sono). Accendere la coscia per
 * un adduttore vorrebbe dire accendere il muscolo sbagliato: meglio la figura
 * spenta e una riga che dice perché. */
function formaDiGruppo(gruppo) {
  const codice = codiceDistretto(gruppo);
  if (!codice || codice === "\u2014") return null;
  if (codice === "Q" && /addut/i.test(String(gruppo || ""))) return null;
  const f = FORME[codice];
  if (!f) return null;
  return { codice, vista: f.vista, nome: f.nome };
}

/* Le ragioni per cui un gruppo non si accende, a parole. Non è una scusa: è
 * la stessa verità del passo 101 (nel disegno il deltoide copre il braccio). */
function percheSpento(gruppo) {
  const codice = codiceDistretto(gruppo);
  if (!codice || codice === "\u2014") {
    return "«" + gruppo + "» non è un muscolo del disegno: la figura resta spenta e la riga della tabella è il modo per vedere il gruppo.";
  }
  if (codice === "Q") {
    return "Nel disegno la coscia è del quadricipite: accendere l'adduttore vorrebbe dire accendere il muscolo sbagliato, quindi la figura resta spenta.";
  }
  return "Nel disegno il deltoide copre tutto il braccio: un ritaglio dei " + String(gruppo).toLowerCase() + " sarebbe una fascia intorno al braccio, non un muscolo. La figura resta spenta e la riga della tabella resta il modo per vedere il gruppo.";
}

/* Aggiunge le righe del blocco `#db-aggiunte` (le 375 voci del passo 32) al
 * corpo della tabella, una volta sola. Torna quante ne ha aggiunte. */
export function aggiungiRigheDalBlocco(doc) {
  if (!doc || !doc.getElementById) return 0;
  const tpl = doc.getElementById("db-aggiunte");
  const corpo = doc.getElementById("db-body");
  if (!tpl || !corpo) return 0;
  if (tpl.getAttribute("data-usato") === "1") return 0;
  const prima = corpo.querySelectorAll("tr.riga").length;
  const testo = String(tpl.textContent || "").replace(/^\s+|\s+$/g, "");
  if (testo) corpo.insertAdjacentHTML("beforeend", "\n" + testo);
  tpl.setAttribute("data-usato", "1");
  return corpo.querySelectorAll("tr.riga").length - prima;
}

/* L'aggancio della pagina. `opzioni.schede` sono le schede del programma
 * attivo, `opzioni.sedute` le sedute del Logbook: le stesse che la pagina ha
 * già letto per il Riepilogo volume, nessuna lettura nuova.
 *
 * Torna `{ pitta, stato, chiudi }`: `pitta(nuovi)` ridisegna (e, se arrivano
 * schede o sedute nuove, rifà i conti), `stato()` legge i filtri, `chiudi()`
 * chiude il dettaglio aperto. */
export function collegaDatabaseEsercizi(win, opzioni) {
  const w = win && win.document ? win : (typeof window !== "undefined" ? window : null);
  if (!w || !w.document) return null;
  const doc = w.document;
  const corpo = doc.querySelector("#db-body");
  if (!corpo) return null;

  const base = opzioni && typeof opzioni === "object" ? opzioni : {};
  const stato = {
    schede: Array.isArray(base.schede) ? base.schede : [],
    sedute: Array.isArray(base.sedute) ? base.sedute : [],
    oggi: base.oggi instanceof Date ? base.oggi : new Date(),
    gruppo: TUTTI,
    mostrato: TUTTI,
    cerca: "",
    attrezzo: TUTTI,
    soloSerie: false,
    soloCarico: false,
    ordine: { chiave: "cod", verso: "su" }
  };
  const nodi = {
    testa: doc.getElementById("db-conteggio-testa"),
    sotto: doc.getElementById("db-sotto"),
    chips: doc.getElementById("db-chips"),
    conta: doc.getElementById("db-conta"),
    leg: doc.getElementById("db-leg"),
    carta: doc.getElementById("db-carta"),
    cerca: doc.getElementById("db-cerca"),
    filtri: doc.getElementById("db-filtri"),
    pannello: doc.getElementById("db-filtri-panello"),
    attrezzo: doc.getElementById("db-filtro-attrezzo"),
    serie: doc.getElementById("db-filtro-serie"),
    carico: doc.getElementById("db-filtro-carico"),
    azzera: doc.getElementById("db-azzera"),
    scroll: doc.getElementById("db-scroll"),
    tabella: doc.getElementById("db-tabella")
  };

  /* --- i dati: una riga di tabella → i quattro valori ---------------------- */

  const righeNodi = () => Array.from(corpo.querySelectorAll("tr.riga"));

  /* Il valore calcolato di ogni riga, per nome+gruppo: si rifà solo quando
   * cambiano le schede, le sedute o il catalogo (mai a ogni tasto). */
  let valori = Object.create(null);
  const ricalcola = () => {
    const nodi2 = righeNodi();
    const voci = nodi2.map((tr) => ({ n: tr.getAttribute("data-n") || "", g: tr.getAttribute("data-g") || "" }));
    const mappa = mappaCodici(voci);
    const calcolate = righeDatabase(voci, {
      mappaCodici: mappa,
      indiceSerie: indiceSerie(stato.schede),
      indiceCarichi: indiceCarichi(stato.sedute),
      oggi: stato.oggi
    });
    valori = Object.create(null);
    calcolate.forEach((v, i) => {
      const chiave = voci[i].n + "|" + voci[i].g;
      valori[chiave] = {
        nome: v.nome,
        gruppo: v.gruppo,
        codice: v.codice,
        attrezzo: v.attrezzo,
        serie: v.serie,
        carico: v.carico,
        /* le chiavi con cui si ordina la tabella */
        cod: v.codice,
        nm: normalizzaNome(v.nome),
        gr: v.gruppo,
        att: v.attrezzo
      };
    });
    return calcolate;
  };

  const di = (tr) => valori[(tr.getAttribute("data-n") || "") + "|" + (tr.getAttribute("data-g") || "")] || null;

  /* --- le quattro colonne ------------------------------------------------- */

  /* Scrive una cella solo se il testo è diverso: il secondo disegno (arrivano
   * le schede e il Logbook) tocca poche righe invece di tutte e 551, ed è la
   * differenza fra una pagina che si disegna e una che si blocca. */
  const scrivi = (nodo, testo) => {
    if (nodo && nodo.textContent !== testo) nodo.textContent = testo;
  };
  const titola = (nodo, testo) => {
    if (!nodo) return;
    if (testo == null) { if (nodo.hasAttribute("title")) nodo.removeAttribute("title"); return; }
    if (nodo.getAttribute("title") !== testo) nodo.setAttribute("title", testo);
  };

  function pittaCelle() {
    righeNodi().forEach((tr) => {
      const v = di(tr);
      if (!v) return;
      scrivi(tr.querySelector("td.cod"), v.codice);
      scrivi(tr.querySelector("td.attr"), v.attrezzo);
      const serie = tr.querySelector("td.serie");
      if (serie) {
        serie.classList.toggle("vuoto", !v.serie);
        scrivi(serie, v.serie ? String(v.serie.serie) : TRATTINO);
        titola(serie, v.serie
          ? "prescritte in scheda " + (v.serie.scheda || "?") + " · " + v.serie.volte + " settimane su " + v.serie.totale
          : "nessuna scheda del programma attivo ha questo esercizio");
      }
      const carico = tr.querySelector("td.carico");
      if (carico) {
        carico.classList.toggle("vuoto", !v.carico);
        const segno = carico.getAttribute("data-valore");
        const ora = v.carico ? testoCarico(v.carico) + "|" + testoData(v.carico.data) : "";
        if (segno !== ora) {
          carico.setAttribute("data-valore", ora);
          carico.textContent = "";
          if (v.carico) {
            carico.appendChild(n(doc, "span", "db-carico-v", testoCarico(v.carico)));
            carico.appendChild(n(doc, "span", "db-carico-d", testoData(v.carico.data)));
          } else {
            carico.textContent = TRATTINO;
          }
        }
        if (v.carico) {
          const giorni = giorniDa(v.carico, stato.oggi);
          titola(carico, "la serie più pesante dell'ultima seduta con questo esercizio"
            + (giorni == null ? "" : giorni === 0 ? " · oggi" : " · " + giorni + (giorni === 1 ? " giorno fa" : " giorni fa")));
        } else {
          titola(carico, "nessuna seduta del Logbook registra un carico per questo esercizio");
        }
      }
    });
  }

  /* --- i gruppi (le pillole) ---------------------------------------------- */

  let gruppiVisti = "";
  function pittaChips(conta) {
    if (!nodi.chips) return;
    const gruppi = gruppiPresenti(righeNodi().map((tr) => ({ g: tr.getAttribute("data-g") || "" })));
    const firma = gruppi.map((g) => g.gruppo + ":" + g.voci).join("|");
    if (firma !== gruppiVisti) {
      gruppiVisti = firma;
      nodi.chips.textContent = "";
      const tutte = n(doc, "button", "db-chip", "Tutti");
      tutte.type = "button";
      tutte.setAttribute("data-gruppo", TUTTI);
      tutte.setAttribute("data-conta", String(conta));
      nodi.chips.appendChild(tutte);
      gruppi.forEach((g) => {
        const b = n(doc, "button", "db-chip", g.gruppo);
        b.type = "button";
        b.setAttribute("data-gruppo", g.gruppo);
        b.appendChild(n(doc, "small", "", String(g.voci)));
        b.title = g.gruppo + " · " + g.voci + (g.voci === 1 ? " esercizio" : " esercizi");
        nodi.chips.appendChild(b);
      });
    }
    Array.from(nodi.chips.querySelectorAll(".db-chip")).forEach((b) => {
      b.classList.toggle("on", (b.getAttribute("data-gruppo") || "") === stato.gruppo);
      b.setAttribute("aria-pressed", (b.getAttribute("data-gruppo") || "") === stato.gruppo ? "true" : "false");
    });
  }

  /* --- la carta del gruppo, con le due sagome ----------------------------- */

  function sagome(accesi) {
    const tela = n(doc, "div", "db-sagome");
    tela.setAttribute("data-sagome", "1");
    tela.appendChild(figura(doc, "fronte", { larghezza: 112, etichetta: "FRONTE" }));
    tela.appendChild(figura(doc, "retro", { larghezza: 112, etichetta: "RETRO" }));
    accendi(tela, accesi || {});
    return tela;
  }

  function suggerimento() {
    const box = n(doc, "div", "db-carta-suggerimento");
    const i = n(doc, "i", "", "i");
    i.setAttribute("aria-hidden", "true");
    box.appendChild(i);
    box.appendChild(n(doc, "span", "",
      "Seleziona un esercizio dalla lista per vedere i dettagli, i muscoli che lavorano e la scheda in cui compare."));
    return box;
  }

  function pittaCarta() {
    if (!nodi.carta) return;
    const carta = nodi.carta;
    carta.textContent = "";
    carta.appendChild(n(doc, "div", "db-carta-occhiello", "Gruppo muscolare selezionato"));

    const gruppo = stato.mostrato;
    const righe = righeNodi();
    if (!gruppo) {
      const vuoto = n(doc, "div", "db-carta-nome vuoto", "Nessun gruppo scelto");
      carta.appendChild(vuoto);
      carta.appendChild(sagome({}));
      carta.appendChild(n(doc, "p", "db-carta-conta",
        "Scegli un gruppo qui sopra (o un esercizio dalla lista): la figura accende quel gruppo."));
      carta.appendChild(suggerimento());
      carta.setAttribute("data-gruppo", "");
      return;
    }

    const nome = n(doc, "div", "db-carta-nome");
    nome.appendChild(n(doc, "i", ""));
    nome.appendChild(n(doc, "span", "", gruppo));
    carta.appendChild(nome);

    const forma = formaDiGruppo(gruppo);
    const accesi = forma ? { [forma.codice]: "sopra" } : {};
    carta.appendChild(sagome(accesi));

    /* I numeri del gruppo, veri: quanti esercizi ha nel catalogo, quanti hanno
     * una serie prescritta e quanti un carico nel Logbook. */
    const suoi = righe.filter((tr) => (tr.getAttribute("data-g") || "") === gruppo);
    let conSerie = 0;
    let conCarico = 0;
    suoi.forEach((tr) => {
      const v = di(tr);
      if (!v) return;
      if (v.serie) conSerie += 1;
      if (v.carico) conCarico += 1;
    });
    carta.appendChild(n(doc, "p", "db-carta-conta",
      suoi.length + (suoi.length === 1 ? " esercizio" : " esercizi") + " nel catalogo · "
      + (conSerie === 1 ? "1 con una serie in scheda" : conSerie + " con una serie in scheda") + " · "
      + (conCarico === 1 ? "1 con un carico nel Logbook" : conCarico + " con un carico nel Logbook")));
    if (!forma) carta.appendChild(n(doc, "p", "db-carta-nota", percheSpento(gruppo)));
    carta.appendChild(suggerimento());
    carta.setAttribute("data-gruppo", gruppo);
    carta.setAttribute("data-acceso", forma ? forma.codice : "");
  }

  /* --- il dettaglio: il pannello di sempre, con la riga dei dati nuovi ----- */

  let aperto = "";
  function chiudi() {
    const gia = corpo.querySelector("tr.det");
    if (gia) gia.remove();
    Array.from(corpo.querySelectorAll("tr.riga.on")).forEach((x) => x.classList.remove("on"));
    aperto = "";
  }

  function apri(tr) {
    const chiave = tr.getAttribute("data-n") || "";
    const suo = aperto === chiave;
    chiudi();
    if (suo) return;
    aperto = chiave;
    tr.classList.add("on");
    const v = di(tr);
    const riga = doc.createElement("tr");
    riga.className = "det";
    const cella = doc.createElement("td");
    cella.colSpan = 6;
    const box = n(doc, "div", "db-dett");
    const dett = tr.getAttribute("data-dett");
    if (dett) box.innerHTML = dett;
    else box.appendChild(n(doc, "b", "", tr.querySelector("td.nm") ? tr.querySelector("td.nm").textContent.replace(/\u270e/g, "") : "Esercizio"));
    /* I due dati che stavano nelle colonne tolte, più i due nuovi: una riga
     * sola, dichiarata, sotto il pannello di sempre. */
    const piede = n(doc, "span", "db-dett-piede");
    const pezzi = ["Codice " + (v ? v.codice : TRATTINO)];
    pezzi.push("Attrezzo " + (v ? v.attrezzo : TRATTINO));
    const bs = tr.getAttribute("data-bs");
    const tut = tr.getAttribute("data-tut");
    if (bs) pezzi.push("Set base " + bs);
    if (tut) pezzi.push("TUT / REC " + tut);
    if (v && v.serie) pezzi.push("Serie in scheda " + v.serie.serie + (v.serie.scheda ? " (scheda " + v.serie.scheda + ")" : ""));
    if (v && v.carico) pezzi.push("Ultimo carico " + testoCarico(v.carico) + " del " + testoData(v.carico.data));
    piede.textContent = pezzi.join(" \u00b7 ");
    box.appendChild(piede);
    cella.appendChild(box);
    riga.appendChild(cella);
    tr.parentNode.insertBefore(riga, tr.nextSibling);
    /* La riga scelta accende il suo gruppo nella carta, senza cambiare il
     * filtro: si guarda un esercizio, non si perde l'elenco. */
    if (v && v.gruppo) {
      stato.mostrato = v.gruppo;
      pittaCarta();
    }
  }

  /* --- l'elenco: filtro, ordine, zebra, conteggi -------------------------- */

  function passa(v, chiaveCerca) {
    if (!v) return false;
    if (stato.gruppo && v.gruppo !== stato.gruppo) return false;
    if (stato.attrezzo && v.attrezzo !== stato.attrezzo) return false;
    if (stato.soloSerie && !v.serie) return false;
    if (stato.soloCarico && !v.carico) return false;
    if (chiaveCerca && normalizzaNome(v.nome + " " + v.gruppo + " " + v.attrezzo).indexOf(chiaveCerca) === -1) return false;
    return true;
  }

  function pittaVista() {
    chiudi();
    const chiaveCerca = normalizzaNome(stato.cerca);
    const nodiRighe = righeNodi();
    const visibili = [];
    nodiRighe.forEach((tr) => {
      const v = di(tr);
      if (passa(v, chiaveCerca)) visibili.push({ tr, v });
    });
    visibili.sort((a, b) => confrontaColonna(stato.ordine.chiave, a.v, b.v, stato.ordine.verso));

    /* L'ordine vero della tabella: le righe si rimettono in fila (i nodi sono
     * gli stessi, quindi le matite e gli ascoltatori restano attaccati). Se
     * l'ordine è già quello giusto non si sposta niente: un disegno che non
     * cambia niente non deve muovere 551 righe. */
    const ordine = visibili.map((x) => x.tr).concat(nodiRighe.filter((tr) => !visibili.some((x) => x.tr === tr)));
    const attuale = Array.from(corpo.children).filter((e) => e.tagName === "TR");
    const uguale = attuale.length === ordine.length && attuale.every((tr, i) => tr === ordine[i]);
    if (!uguale) {
      const frammento = doc.createDocumentFragment();
      ordine.forEach((tr) => frammento.appendChild(tr));
      corpo.appendChild(frammento);
    }
    nodiRighe.forEach((tr) => {
      const mostra = visibili.some((x) => x.tr === tr);
      if ((tr.style.display === "") !== mostra) tr.style.display = mostra ? "" : "none";
    });

    /* Le zebre si contano sulle righe VISIBILI: dopo un filtro le strisce
     * restano alternate, non a buchi. */
    visibili.forEach(({ tr }, i) => {
      tr.style.display = "";
      tr.classList.toggle("db-alt", i % 2 === 1);
    });

    if (nodi.conta) {
      const tot = nodiRighe.length;
      nodi.conta.textContent = visibili.length === tot
        ? tot + (tot === 1 ? " esercizio" : " esercizi")
        : visibili.length + " di " + tot + " esercizi";
    }
    if (nodi.leg) {
      const filtri = [];
      if (stato.gruppo) filtri.push("gruppo " + stato.gruppo);
      if (stato.attrezzo) filtri.push("attrezzo " + stato.attrezzo.toLowerCase());
      if (stato.soloSerie) filtri.push("solo con serie in scheda");
      if (stato.soloCarico) filtri.push("solo con un carico");
      if (stato.cerca) filtri.push("ricerca «" + stato.cerca + "»");
      nodi.leg.textContent = filtri.length ? "filtri: " + filtri.join(" · ") : "nessun filtro: tutto il catalogo";
    }
    /* Le frecce delle intestazioni. */
    Array.from(doc.querySelectorAll(".db-ord")).forEach((b) => {
      const sua = b.getAttribute("data-ord") === stato.ordine.chiave;
      b.classList.toggle("on", sua);
      if (sua) b.setAttribute("data-verso", stato.ordine.verso);
      else b.removeAttribute("data-verso");
      const th = b.closest("th");
      if (th) th.setAttribute("aria-sort", sua ? (stato.ordine.verso === "su" ? "ascending" : "descending") : "none");
    });
    pittaChips(nodiRighe.length);
    pittaCarta();
  }

  /* --- il disegno completo ------------------------------------------------ */

  const pittaSotto = () => {
    if (!nodi.sotto) return;
    const righe = righeNodi();
    let conSerie = 0;
    let conCarico = 0;
    righe.forEach((tr) => {
      const v = di(tr);
      if (!v) return;
      if (v.serie) conSerie += 1;
      if (v.carico) conCarico += 1;
    });
    nodi.sotto.textContent = righe.length + " esercizi nel catalogo · " + conSerie + " con una serie nel programma attivo · "
      + conCarico + " con un carico nel Logbook" + (stato.sedute.length === 0 ? " (il Logbook non è ancora arrivato)" : "");
    if (nodi.testa) nodi.testa.textContent = righe.length + " esercizi";
  };

  const disegna = () => {
    /* Le 375 voci del blocco `#db-aggiunte` entrano qui, al primo disegno:
     * alla lettura del modulo la pagina sta ancora montando e 375 righe in
     * più in quel momento spostano il montaggio di tutto il resto (il codice
     * del progressivo le vuole tutte, quindi vengono prima del conto). */
    aggiungiRigheDalBlocco(doc);
    ricalcola();
    pittaCelle();
    pittaSotto();
    pittaVista();
    return { righe: righeNodi().length, visibili: nodi.conta ? nodi.conta.textContent : "" };
  };
  let inCoda = false;
  /* `pitta(nuovi)`: i dati nuovi si accodano e il disegno parte una volta
   * sola al giro dopo. `pittaOra()` disegna dentro la chiamata (la usa chi
   * deve vedere il risultato subito). */
  const pitta = (nuovi) => {
    if (nuovi && typeof nuovi === "object") {
      if (Array.isArray(nuovi.schede)) stato.schede = nuovi.schede;
      if (Array.isArray(nuovi.sedute)) stato.sedute = nuovi.sedute;
      if (nuovi.oggi instanceof Date) stato.oggi = nuovi.oggi;
    }
    if (inCoda) return null;
    inCoda = true;
    w.setTimeout(() => {
      inCoda = false;
      try { disegna(); } catch (e) { /* la tab resta com'è */ }
    }, 0);
    return null;
  };

  /* --- gli attrezzi nella tendina dei filtri ------------------------------ */

  if (nodi.attrezzo && !nodi.attrezzo.getAttribute("data-pronto")) {
    nodi.attrezzo.setAttribute("data-pronto", "1");
    const tutti = doc.createElement("option");
    tutti.value = TUTTI;
    tutti.textContent = "Tutti";
    nodi.attrezzo.appendChild(tutti);
    elencoAttrezzi().forEach((a) => {
      const o = doc.createElement("option");
      o.value = a;
      o.textContent = a;
      nodi.attrezzo.appendChild(o);
    });
  }

  /* --- gli ascoltatori ---------------------------------------------------- */

  if (nodi.cerca && !nodi.cerca.getAttribute("data-pronto")) {
    nodi.cerca.setAttribute("data-pronto", "1");
    nodi.cerca.addEventListener("input", () => {
      stato.cerca = nodi.cerca.value || "";
      pittaVista();
    });
  }
  if (nodi.chips && !nodi.chips.getAttribute("data-pronto")) {
    nodi.chips.setAttribute("data-pronto", "1");
    nodi.chips.addEventListener("click", (ev) => {
      const b = ev.target && ev.target.closest ? ev.target.closest(".db-chip") : null;
      if (!b) return;
      stato.gruppo = b.getAttribute("data-gruppo") || TUTTI;
      stato.mostrato = stato.gruppo;
      pittaVista();
    });
  }
  if (nodi.filtri && !nodi.filtri.getAttribute("data-pronto")) {
    nodi.filtri.setAttribute("data-pronto", "1");
    nodi.filtri.addEventListener("click", () => {
      const apertoOra = nodi.pannello && !nodi.pannello.hasAttribute("hidden");
      if (nodi.pannello) {
        if (apertoOra) nodi.pannello.setAttribute("hidden", "");
        else nodi.pannello.removeAttribute("hidden");
      }
      nodi.filtri.setAttribute("aria-expanded", apertoOra ? "false" : "true");
      nodi.filtri.classList.toggle("on", !apertoOra);
    });
  }
  if (nodi.attrezzo && !nodi.attrezzo.getAttribute("data-ascolta")) {
    nodi.attrezzo.setAttribute("data-ascolta", "1");
    nodi.attrezzo.addEventListener("change", () => {
      stato.attrezzo = nodi.attrezzo.value || TUTTI;
      pittaVista();
    });
  }
  if (nodi.serie && !nodi.serie.getAttribute("data-pronto")) {
    nodi.serie.setAttribute("data-pronto", "1");
    nodi.serie.addEventListener("change", () => {
      stato.soloSerie = Boolean(nodi.serie.checked);
      pittaVista();
    });
  }
  if (nodi.carico && !nodi.carico.getAttribute("data-pronto")) {
    nodi.carico.setAttribute("data-pronto", "1");
    nodi.carico.addEventListener("change", () => {
      stato.soloCarico = Boolean(nodi.carico.checked);
      pittaVista();
    });
  }
  if (nodi.azzera && !nodi.azzera.getAttribute("data-pronto")) {
    nodi.azzera.setAttribute("data-pronto", "1");
    nodi.azzera.addEventListener("click", () => {
      stato.gruppo = TUTTI;
      stato.mostrato = TUTTI;
      stato.attrezzo = TUTTI;
      stato.soloSerie = false;
      stato.soloCarico = false;
      stato.cerca = "";
      if (nodi.cerca) nodi.cerca.value = "";
      if (nodi.attrezzo) nodi.attrezzo.value = TUTTI;
      if (nodi.serie) nodi.serie.checked = false;
      if (nodi.carico) nodi.carico.checked = false;
      pittaVista();
    });
  }
  if (nodi.tabella && !nodi.tabella.getAttribute("data-pronto")) {
    nodi.tabella.setAttribute("data-pronto", "1");
    nodi.tabella.addEventListener("click", (ev) => {
      const t = ev.target && ev.target.closest ? ev.target.closest(".db-ord") : null;
      if (!t) return;
      const chiave = t.getAttribute("data-ord");
      if (stato.ordine.chiave === chiave) stato.ordine.verso = stato.ordine.verso === "su" ? "giu" : "su";
      else stato.ordine = { chiave, verso: "su" };
      pittaVista();
    });
  }
  if (!corpo.getAttribute("data-pronto")) {
    corpo.setAttribute("data-pronto", "1");
    corpo.addEventListener("click", (ev) => {
      /* La matita dell'editor si gestisce da sé (comune/esercizi-custom-b.js):
       * qui si apre il dettaglio solo se il tocco non è sulla matita. */
      if (ev.target && ev.target.closest && ev.target.closest("[data-matita]")) return;
      const tr = ev.target && ev.target.closest ? ev.target.closest("tr.riga") : null;
      if (!tr) return;
      apri(tr);
    });
  }

  /* `Esc` chiude il dettaglio; il clic fuori dalla tabella non fa niente. */
  if (!doc.documentElement.getAttribute("data-db-esc")) {
    doc.documentElement.setAttribute("data-db-esc", "1");
    doc.addEventListener("keydown", (ev) => {
      if (ev && (ev.key === "Escape" || ev.key === "Esc")) {
        const gira = w.BD_DATABASE;
        if (gira && typeof gira.chiudi === "function") gira.chiudi();
      }
    });
  }

  const api = {
    pitta,
    pittaOra: disegna,
    chiudi,
    stato: () => stato,
    valori: () => valori,
    /* La chiave di una riga: serve all'editor quando cambia il catalogo. */
    chiave: chiaveVoce
  };
  w.BD_DATABASE = api;
  /* La pagina disegna la tab DOPO il resto: al caricamento la tab è nascosta e
   * le schede e il Logbook non sono ancora letti, quindi un disegno subito
   * sarebbe lavoro buttato (e in un test JSDOM sono duecento millisecondi che
   * spostano un'attesa). `pitta()` dalla pagina è sempre differito e
   * accorpato; chi chiama senza `differito` vuole il disegno fatto, e lo ha
   * subito (le prove). */
  if (base.differito) pitta();
  else disegna();
  return api;
}

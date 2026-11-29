/* Barbell Diva B — la pagina «Progressioni» (passo 21).
 *
 * La pagina esisteva dal v31 con tredici schede e i tasti «Applica alla
 * scheda»: quei tasti agivano su una tabella statica, non sulla scheda vera di
 * B. Alice (26/11/2026): «dentro la scheda di progressioni ogni progressione
 * deve essere visualizzabile, modificabile e duplicabile, più il tasto "crea
 * progressione custom"».
 *
 * Qui la pagina diventa la LIBRERIA: le 21 formule della riga, le 13 della
 * scheda e le progressioni custom, tutte con «Vedi» e col tasto principale
 * «Modifica» (passo 26: dentro ci sono «Aggiorna» e «Salva come»; il vecchio
 * «Duplica in custom» non c'è più), e le custom con «Elimina».
 * Passo 31: le custom vivono in una raccolta sola per utente
 * (`bdB_atleti/{uid}/progressioni`), quindi questa pagina mostra le stesse
 * voci da qualunque programma si sia aperto.
 * Applicare resta dove si sa su che riga:
 * «Applica progressione» dentro Programma, o «Applica progressione a tutta la
 * scheda». Così la pagina non finge di scrivere su una tabella che non c'è.
 *
 * Le finestre (tabella, modifica, conferma) sono le stesse del pannello: vivono
 * in vista-programma.js, qui si richiamano soltanto.
 */
import { PROG, PRG, coppieRiga, coppieScheda } from "./progressioni-b.js";
import { coppieCustom, riassuntoCustom } from "./progressioni-custom-b.js";
import { apriTabellaProgressione, apriEditorProgressione, apriModificaVoce, puoModificareVoce, apriConfermaProgressione, apriConfermaFormulaProgressione, apriConfermaRipristinoFormule } from "./vista-programma.js";
import { applicaNascoste, nascostePresenti } from "./progressioni-libreria-b.js";
import { nomePulito } from "./nome-pulito.js";

/* La base d'esempio per le formule della riga: la pagina non sa quale riga
 * guarderà Alice, quindi la tabella parte dal ripiego del v31 (3 × 8-10) e lo
 * DICHIARA. I numeri veri li mostra «Vedi» dalla riga. */
const BASE_ESEMPIO = Object.freeze({ s: 3, r: "8-10" });

function n(doc, tag, classe, testo) {
  const e = doc.createElement(tag);
  if (classe) e.className = classe;
  if (testo != null) e.textContent = String(testo);
  return e;
}

function tasto(doc, classe, testo, titolo, alClic) {
  const b = n(doc, "button", classe, testo);
  b.type = "button";
  if (titolo) b.title = titolo;
  b.addEventListener("click", (ev) => {
    if (ev && ev.preventDefault) ev.preventDefault();
    if (ev && ev.stopPropagation) ev.stopPropagation();
    if (typeof alClic === "function") alClic(ev);
  });
  return b;
}

/* Tutte le voci della libreria: prima le custom (sono di Alice), poi le 21
 * formule della riga, poi le 13 della scheda. Le formule che Alice ha tolto di
 * mezzo (`nascoste`) non entrano nell'elenco; le custom restano sempre tutte. */
export function vociLibreria(custom, nascoste) {
  const voci = [];
  (Array.isArray(custom) ? custom : []).forEach((c) => {
    voci.push({
      id: "custom:" + String(c.id || ""), idCustom: String(c.id || ""),
      nome: nomePulito(c.nome), descrizione: riassuntoCustom(c),
      tipo: "custom", origine: "custom", gruppo: "Custom",
      coppie: coppieCustom(c), custom: c
    });
  });
  PROG.forEach((v) => {
    voci.push({
      id: v[0], nome: v[1], descrizione: v[2],
      tipo: "formula", origine: "riga", gruppo: "Riga",
      coppie: coppieRiga(v[0], BASE_ESEMPIO), esempio: true
    });
  });
  PRG.forEach((v) => {
    voci.push({
      id: v.id, nome: v.n, descrizione: v.d,
      tipo: "formula", origine: "scheda", gruppo: v.g || "Scheda",
      formula: v.d, coppie: v.w ? coppieScheda(v.id, null) : null
    });
  });
  return applicaNascoste(voci, nascoste);
}

/* Il conteggio della barra: solo le voci VISIBILI, più quante formule sono
 * state tolte di mezzo. «N progressioni · X custom · 1 formula nascosta». */
function testoConteggio(quante, quanteCustom, nascoste) {
  return quante + (quante === 1 ? " progressione" : " progressioni") +
    (quanteCustom ? " \u00b7 " + quanteCustom + " custom" : "") +
    (nascoste ? " \u00b7 " + nascoste + (nascoste === 1 ? " formula nascosta" : " formule nascoste") : "");
}

/* Disegna la pagina dentro #pag-progressioni. Ritorna quante voci ha scritto.
 * Si richiama a ogni rilettura: le custom cambiano, la pagina si aggiorna. */
export function montaPaginaProgressioni(doc, opzioni) {
  const o = opzioni || {};
  const pagina = doc && doc.getElementById ? doc.getElementById("pag-progressioni") : null;
  if (!pagina) return 0;
  const griglia = pagina.querySelector(".pr-libgrid");
  const barra = pagina.querySelector(".pr-libbar");
  if (!griglia) return 0;

  /* Lo stato della pagina in questo disegno: le formule che Alice ha tolto di
   * mezzo si possono aggiungere qui (una carta sparisce subito, senza
   * aspettare la rilettura) e si riportano tutte indietro con un tasto solo. */
  const stato = {
    custom: Array.isArray(o.custom) ? o.custom : [],
    nascoste: (Array.isArray(o.nascoste) ? o.nascoste : []).map((x) => String(x == null ? "" : x)).filter(Boolean)
  };
  const opz = {
    idProgramma: String(o.idProgramma || ""),
    custom: stato.custom,
    base: BASE_ESEMPIO,
    baseMancante: null,
    salvaCustom: typeof o.salvaCustom === "function" ? o.salvaCustom : null,
    salvaPreferenze: typeof o.salvaPreferenze === "function" ? o.salvaPreferenze : null,
    /* Quando una formula sparisce davvero, la carta si toglie subito: la
     * finestra di conferma la chiama dopo la scrittura riuscita. */
    cartaSparita: null
  };
  const puoScrivere = Boolean(opz.idProgramma) && typeof opz.salvaCustom === "function";
  const puoNascondere = puoScrivere && typeof opz.salvaPreferenze === "function";

  const disegnaBarra = () => {
    if (!barra) return;
    const tutte = vociLibreria(stato.custom);
    const voci = applicaNascoste(tutte, stato.nascoste);
    const nascosteQui = nascostePresenti(tutte, stato.nascoste);
    while (barra.firstChild) barra.firstChild.remove();
    const conta = n(doc, "span", "pr-libn", testoConteggio(voci.length, stato.custom.length, nascosteQui));
    conta.id = "pr-libn";
    barra.appendChild(conta);
    barra.appendChild(n(doc, "span", "pr-libhint",
      "Ogni voce si vede (le otto settimane) o si modifica; da l\u00ec si aggiorna o si salva con un nome nuovo."));
    /* 29/11/2026 — un tasto solo, in un posto solo, per riportare indietro
     * tutte le formule tolte di mezzo: una scrittura sola. */
    if (nascosteQui > 0) {
      const ripristina = tasto(doc, "pr-btn", "Ripristina formule nascoste (" + nascosteQui + ")",
        "riporta nella libreria tutte le formule che hai tolto di mezzo (chiede conferma)", () => {
          apriConfermaRipristinoFormule(doc, { quante: nascosteQui, nascoste: stato.nascoste.slice() }, opz);
        });
      ripristina.setAttribute("data-lib-ripristina", String(nascosteQui));
      if (!puoNascondere) ripristina.disabled = true;
      barra.appendChild(ripristina);
    }
    const nuova = tasto(doc, "pr-btn pri", "\uff0b Crea progressione custom", "una tabella nuova di otto settimane da compilare a mano", () => {
      apriEditorProgressione(doc, { azione: "crea", nome: "", coppie: [], da: "" }, opz);
    });
    if (!puoScrivere) {
      nuova.disabled = true;
      nuova.title = "apri un programma dalla zona B per salvare una progressione custom";
    }
    barra.appendChild(nuova);
  };

  /* Una formula tolta di mezzo: la sua carta esce dalla griglia SUBITO (la
   * scrittura è già passata), e la barra si riconta. */
  opz.cartaSparita = (id) => {
    const carta = griglia.querySelector('.pr-card[data-lib-id="' + String(id).replace(/"/g, "") + '"]');
    if (carta && carta.parentNode) carta.parentNode.removeChild(carta);
    if (stato.nascoste.indexOf(String(id)) === -1) stato.nascoste.push(String(id));
    disegnaBarra();
  };

  disegnaBarra();

  while (griglia.firstChild) griglia.firstChild.remove();
  const voci = applicaNascoste(vociLibreria(stato.custom), stato.nascoste);
  voci.forEach((v) => {
    const carta = n(doc, "article", "pr-card" + (v.tipo === "custom" ? " custom" : ""));
    carta.setAttribute("data-lib-id", String(v.id));
    const h = n(doc, "h3");
    h.appendChild(n(doc, "span", "", v.tipo === "custom" ? "custom" : v.gruppo));
    h.appendChild(doc.createTextNode(nomePulito(v.nome)));
    carta.appendChild(h);
    carta.appendChild(n(doc, "p", "", nomePulito(v.descrizione)));
    if (v.esempio) {
      carta.appendChild(n(doc, "p", "pr-esempio",
        "Tabella d'esempio su 3 serie \u00d7 8-10: i numeri veri dipendono dalla riga."));
    }
    const piedi = n(doc, "div", "pr-cfoot");
    const vedi = tasto(doc, "pr-btn", "Vedi la tabella", "la tabella delle otto settimane, in sola lettura", () => {
      apriTabellaProgressione(doc, v, opz);
    });
    vedi.setAttribute("data-lib-vedi", v.id);
    piedi.appendChild(vedi);
    /* Passo 26 — il tasto principale è «Modifica»: sulle custom apre quella
     * vera, sulle formule la copia (la formula del v31 non si cambia). Dentro
     * la finestra ci sono «Aggiorna» (salva le modifiche) e «Salva come» (ne
     * fa una nuova): così duplicare nasce dall'editing, non da un tasto a
     * parte. Il vecchio «Duplica in custom» è stato tolto. */
    const modifica = tasto(doc, "pr-btn pri", "Modifica", v.tipo === "custom"
      ? "cambia nome e celle di questa progressione custom"
      : "apre la tabella con questi valori in una progressione custom: la formula non si cambia", () => {
      apriModificaVoce(doc, v, opz);
    });
    modifica.setAttribute("data-lib-modifica", String(v.tipo === "custom" ? (v.idCustom || "") : v.id));
    if (!puoScrivere) {
      modifica.disabled = true;
      modifica.title = "apri un programma dalla zona B per salvare una progressione custom";
    } else if (!puoModificareVoce(v)) {
      modifica.disabled = true;
      modifica.title = "questa voce copia la settimana 1 di ogni riga: modificala dalla riga, in Programma";
    }
    piedi.appendChild(modifica);
    if (v.tipo === "custom") {
      const elimina = tasto(doc, "pr-btn danger", "Elimina", "elimina questa progressione custom (chiede conferma)", () => {
        apriConfermaProgressione(doc, v, opz);
      });
      elimina.setAttribute("data-lib-elimina", v.idCustom);
      if (!puoScrivere) elimina.disabled = true;
      piedi.appendChild(elimina);
    } else {
      /* 29/11/2026 — Alice: «il tasto elimina non c'è» sulle carte delle
       * formule. Ora c'è, con la stessa veste dei tasti pericolosi (leggibile
       * anche nel tema chiaro, passo 40). Non cancella la ricetta: la toglie
       * dalla SUA libreria, e si riporta con «Ripristina». */
      const nascondi = tasto(doc, "pr-btn danger", "Elimina",
        "toglie questa formula dalla tua libreria (chiede conferma): resta fra le ricette di B, e si riporta con Ripristina", () => {
          apriConfermaFormulaProgressione(doc, v, opz);
        });
      nascondi.setAttribute("data-lib-elimina", String(v.id));
      if (!puoNascondere) {
        nascondi.disabled = true;
        nascondi.title = "apri un programma dalla zona B per togliere una formula dalla libreria";
      }
      piedi.appendChild(nascondi);
    }
    piedi.appendChild(n(doc, "span", "pr-cmeta", v.tipo === "custom" ? "nella libreria, tutti i programmi" : "formula del v31"));
    carta.appendChild(piedi);
    griglia.appendChild(carta);
  });
  return voci.length;
}

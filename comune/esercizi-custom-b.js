/* Barbell Diva B — esercizi custom e categorie cambiate (passo 46, 30/11/2026).
 *
 * Alice: «aggiungi "crea esercizio custom" dentro database esercizi e permetti
 * di modificare quelli già esistenti, per esempio di cambiargli di categoria
 * (es. da quadricipiti a glutei), aggiungi una matitina accanto agli esercizi».
 *
 * Dove vivono i dati: nel documento di preferenze che esiste già
 * (`bdB_atleti/{uid}/progressioni/preferenze-libreria`), sotto due campi nuovi.
 * Nessuna collezione nuova, quindi nessuna regola Firestore nuova.
 *
 * Cosa cambia e cosa no: la categoria cambiata vale nel **catalogo** (la
 * pagina Database e il selettore esercizi). Le schede già scritte portano la
 * loro categoria nel documento e non si riscrivono da qui: riscriverle
 * cambierebbe i conti di programmi già fatti, e non è quello che ha chiesto.
 */

import { CATALOGO_ESERCIZI_B } from "./catalogo-esercizi-b.js";
import { coppieDoppioni, chiResta } from "./doppioni-b.js";

const CAMPO_CUSTOM = "eserciziCustom";
const CAMPO_CATEGORIE = "categorieEsercizi";
const CAMPO_EXTRA = "dettagliEsercizi";
/* Passo 55 — doppioni e nomi uguali: `alias` porta i nomi perdenti sul
 * vincente, `doppioniIgnorati` le coppie segnate «Sono diversi». Stanno nello
 * stesso documento del catalogo: nessuna raccolta nuova. */
const CAMPO_ALIAS = "alias";
const CAMPO_IGNORATI = "doppioniIgnorati";

function testo(valore) {
  return valore == null ? "" : String(valore).trim();
}

/* La chiave del nome: minuscole, spazi compattati. Serve a ritrovare la riga
 * del catalogo anche se Alice scrive «Curl  bilanciere» con due spazi. */
export function chiaveEsercizio(nome) {
  return testo(nome).toLowerCase().replace(/\s+/g, " ");
}

/* Le preferenze del catalogo, come stanno nel documento. */
export function leggiEserciziCustom(preferenze) {
  const p = preferenze && typeof preferenze === "object" ? preferenze : {};
  const custom = (Array.isArray(p[CAMPO_CUSTOM]) ? p[CAMPO_CUSTOM] : [])
    .map((v) => ({
      nome: testo(v && v.nome),
      distretto: testo(v && v.distretto),
      nota: testo(v && v.nota)
    }))
    .filter((v) => v.nome && v.distretto);
  const grezze = p[CAMPO_CATEGORIE] && typeof p[CAMPO_CATEGORIE] === "object" ? p[CAMPO_CATEGORIE] : {};
  const categorie = Object.create(null);
  Object.keys(grezze).forEach((k) => {
    const chiave = chiaveEsercizio(k);
    const valore = testo(grezze[k]);
    if (chiave && valore) categorie[chiave] = valore;
  });
  const grezziExtra = p[CAMPO_EXTRA] && typeof p[CAMPO_EXTRA] === "object" ? p[CAMPO_EXTRA] : {};
  const extra = Object.create(null);
  Object.keys(grezziExtra).forEach((k) => {
    const chiave = chiaveEsercizio(k);
    const v = grezziExtra[k];
    if (!chiave || !v || typeof v !== "object") return;
    extra[chiave] = {
      secondari: (Array.isArray(v.secondari) ? v.secondari : []).map(testo).filter(Boolean),
      nota: testo(v.nota),
      tempo: testo(v.tempo),
      recupero: testo(v.recupero)
    };
  });
  /* Passo 55 — i nomi uniti e le coppie chiuse stanno nello stesso documento
   * del catalogo. */
  const grezziAlias = p[CAMPO_ALIAS] && typeof p[CAMPO_ALIAS] === "object" ? p[CAMPO_ALIAS] : {};
  const alias = Object.create(null);
  Object.keys(grezziAlias).forEach((k) => {
    const da = chiaveEsercizio(k);
    const a = chiaveEsercizio(grezziAlias[k]);
    if (da && a && da !== a) alias[da] = a;
  });
  const ignorati = (Array.isArray(p[CAMPO_IGNORATI]) ? p[CAMPO_IGNORATI] : [])
    .map((v) => testo(v).split("|").map(chiaveEsercizio).filter(Boolean).sort().join("|"))
    .filter((v) => v.indexOf("|") !== -1);
  return { custom: custom, categorie: categorie, extra: extra, alias: alias, ignorati: ignorati };
}

/* Il catalogo con le modifiche di Alice sopra: categoria cambiata e custom in
 * cima. `catalogo` è l'elenco di {nome, distretto, ...} del file del catalogo. */
export function catalogoConOverride(catalogo, preferenze) {
  const { custom, categorie, alias } = leggiEserciziCustom(preferenze);
  /* Il catalogo vero ha le chiavi corte (`n` nome, `g` gruppo); altrove si
   * usano `nome`/`distretto`. Qui si tengono tutte e due, così la pagina e il
   * selettore leggono la stessa voce senza convertire niente. */
  const base = (Array.isArray(catalogo) ? catalogo : []).map((v, i) => {
    const nome = testo(v && (v.n || v.nome || v.name));
    const chiave = chiaveEsercizio(nome);
    const distretto = categorie[chiave] || testo(v && (v.distretto || v.muscolo || v.muscle || v.g));
    return Object.assign({}, v, {
      n: nome,
      g: distretto,
      nome: nome,
      distretto: distretto,
      indice: i,
      custom: false,
      categoriaCambiata: Boolean(categorie[chiave])
    });
  }).filter((v) => !alias[chiaveEsercizio(v.nome)]);
  const nomi = Object.create(null);
  base.forEach((v) => { nomi[chiaveEsercizio(v.nome)] = true; });
  const aggiunti = custom
    .filter((c) => !alias[chiaveEsercizio(c.nome)] && !nomi[chiaveEsercizio(c.nome)])
    .map((c, i) => ({
      n: c.nome,
      g: c.distretto,
      nome: c.nome,
      distretto: c.distretto,
      nota: c.nota,
      indice: base.length + i,
      custom: true,
      categoriaCambiata: false
    }));
  return aggiunti.concat(base);
}

/* Il documento del catalogo dentro la raccolta `progressioni`. La lettura
 * della zona B porta già tutti i documenti della raccolta: qui si ritrova
 * quello che porta le modifiche di Alice (`catalogo-esercizi`), senza una
 * seconda lettura. */
export function preferenzeCatalogo(documenti) {
  const doc = (Array.isArray(documenti) ? documenti : [])
    .filter((d) => d && String((d.id != null ? d.id : (d.dati && d.dati.id)) || "") === "catalogo-esercizi")[0] || null;
  const dati = doc && doc.dati && typeof doc.dati === "object" ? doc.dati : {};
  return dati;
}

/* Passo 47 — il catalogo con le modifiche vale per TUTTI quelli che lo
 * leggono: la pagina Database (che è HTML statico e legge
 * `window.BD_CATALOGO`) e il selettore esercizi dei Programmi. Prima
 * `BD_CATALOGO` si aggiornava solo montando la pagina Database: creando o
 * cambiando un esercizio e poi andando in Programmi, il selettore mostrava
 * ancora il catalogo di partenza — l'esercizio nuovo non c'era e quello
 * cambiato restava nel gruppo vecchio (30/11/2026, richiesta di Alice). */
export function pubblicaCatalogo(win, preferenze) {
  const catalogo = catalogoConOverride(CATALOGO_ESERCIZI_B, preferenze);
  if (win && typeof win === "object") {
    win.BD_CATALOGO = catalogo;
    /* Passo 54 — anche le categorie assegnate a mano: la pagina «Curve di
     * forza» le legge da qui, senza aprire una lettura sua. */
    const lette = leggiEserciziCustom(preferenze);
    win.BD_CATEGORIE = lette.categorie;
    /* Passo 55 — anche gli alias: «Curve di forza» li usa per contare le
     * sedute vecchie nel distretto del nome vincente. */
    win.BD_ALIAS = lette.alias;
  }
  return catalogo;
}

/* Il documento da scrivere: parte da quello che c'è e sostituisce i due campi.
 * Non tocca `nascoste` né altro che stia nello stesso documento. */
export function documentoConEsercizi(preferenze, custom, categorie, extraGrezzi, alias, ignorati) {
  if (!extraGrezzi || typeof extraGrezzi !== "object") extraGrezzi = Object.create(null);
  const base = Object.assign({}, preferenze && typeof preferenze === "object" ? preferenze : {});
  base[CAMPO_CUSTOM] = (Array.isArray(custom) ? custom : [])
    .map((v) => ({ nome: testo(v && v.nome), distretto: testo(v && v.distretto), nota: testo(v && v.nota) }))
    .filter((v) => v.nome && v.distretto);
  const pulite = Object.create(null);
  Object.keys(categorie && typeof categorie === "object" ? categorie : {}).forEach((k) => {
    const chiave = chiaveEsercizio(k);
    const valore = testo(categorie[k]);
    if (chiave && valore) pulite[chiave] = valore;
  });
  base[CAMPO_CATEGORIE] = pulite;
  const extra = Object.create(null);
  Object.keys(extraGrezzi).forEach((k) => {
    const chiave = chiaveEsercizio(k);
    if (!chiave) return;
    const v = extraGrezzi[k] || {};
    extra[chiave] = {
      secondari: (Array.isArray(v.secondari) ? v.secondari : []).map(testo).filter(Boolean),
      nota: testo(v.nota),
      tempo: testo(v.tempo),
      recupero: testo(v.recupero)
    };
  });
  base[CAMPO_EXTRA] = extra;

  /* Passo 55 — `alias` e `doppioniIgnorati`. Se non arrivano da fuori si
   * riportano quelli che c'erano nel documento: un salvataggio del Database
   * non deve cancellare le unioni già fatte. */
  const precedenti = preferenze && typeof preferenze === "object" ? preferenze : {};
  const sorgenteAlias = alias == null ? (precedenti[CAMPO_ALIAS] || {}) : alias;
  const aliasPuliti = Object.create(null);
  Object.keys(sorgenteAlias && typeof sorgenteAlias === "object" ? sorgenteAlias : {}).forEach((k) => {
    const da = chiaveEsercizio(k);
    const a = chiaveEsercizio(sorgenteAlias[k]);
    if (da && a && da !== a) aliasPuliti[da] = a;
  });
  base[CAMPO_ALIAS] = aliasPuliti;
  const visti = Object.create(null);
  const ignoratiPuliti = [];
  const elenco = Array.isArray(ignorati) ? ignorati
    : (Array.isArray(precedenti[CAMPO_IGNORATI]) ? precedenti[CAMPO_IGNORATI] : []);
  elenco.forEach((voce) => {
    const pezzi = testo(voce).split("|").map(chiaveEsercizio).filter(Boolean);
    if (pezzi.length !== 2) return;
    const k = pezzi.slice().sort().join("|");
    if (visti[k]) return;
    visti[k] = true;
    ignoratiPuliti.push(k);
  });
  base[CAMPO_IGNORATI] = ignoratiPuliti;
  return base;
}

/* Applica le modifiche al DOM della pagina Database: cambia le celle dei
 * distretti e aggiunge le righe custom in cima. Non ricostruisce la tabella
 * (sono 551 righe statiche): tocca solo quello che serve. */
export function applicaEserciziAlDom(doc, preferenze) {
  if (!doc || !doc.querySelector) return 0;
  const { custom, categorie, alias } = leggiEserciziCustom(preferenze);
  const corpo = doc.querySelector("#db-body");
  if (!corpo) return 0;
  let toccate = 0;

  Array.from(corpo.querySelectorAll("tr.riga")).forEach((tr) => {
    const nome = tr.getAttribute("data-n") || "";
    const chiave = chiaveEsercizio(nome);
    /* Passo 55 — un nome unito a un altro non esce più nel Database: la riga
     * si toglie (la voce resta nel file base e nei dati vecchi). */
    if (alias[chiave]) { tr.remove(); return; }
    const nuova = categorie[chiave];
    if (!nuova) return;
    const vecchia = tr.getAttribute("data-g") || "";
    if (vecchia === nuova) return;
    tr.setAttribute("data-g", nuova);
    /* Il pannello che si apre cliccando la riga legge `data-dett`, che porta
     * il distretto scritto dentro: senza riscriverlo, la riga diceva «Glutei»
     * e il pannello continuava a dire «Quadricipiti» (30/11/2026). */
    const dett = tr.getAttribute("data-dett");
    if (dett && vecchia) {
      const cambiata = dett
        .split("distretto " + vecchia).join("distretto " + nuova)
        .split("Diretto: " + vecchia).join("Diretto: " + nuova);
      if (cambiata !== dett) tr.setAttribute("data-dett", cambiata);
    }
    tr.setAttribute("data-dist", nuova.toLowerCase());
    const cella = tr.querySelector("td .db-dist");
    if (cella) cella.textContent = nuova;
    const span = tr.querySelector("td.nm span");
    if (span) span.textContent = nuova;
    tr.setAttribute("data-categoria-cambiata", "1");
    toccate += 1;
  });

  Array.from(corpo.querySelectorAll('tr[data-custom="1"]')).forEach((tr) => tr.remove());
  custom.slice().reverse().forEach((c) => {
    if (alias[chiaveEsercizio(c.nome)]) return;
    const tr = doc.createElement("tr");
    tr.className = "riga custom";
    tr.setAttribute("data-custom", "1");
    tr.setAttribute("data-n", c.nome.toLowerCase());
    tr.setAttribute("data-g", c.distretto);
    tr.setAttribute("data-dist", c.distretto.toLowerCase());
    /* Passo 106 — la riga ha le sei colonne della tabella (prima erano tre:
     * la tabella era un'altra). Codice, attrezzo, serie e carico li scrive
     * comune/vista-database-esercizi.js al primo disegno: qui restano vuoti,
     * come per le righe del catalogo. */
    const cod = doc.createElement("td");
    cod.className = "cod";
    tr.appendChild(cod);
    const td1 = doc.createElement("td");
    td1.className = "nm";
    td1.appendChild(doc.createTextNode(c.nome));
    const span = doc.createElement("span");
    span.textContent = c.distretto;
    td1.appendChild(span);
    tr.appendChild(td1);
    const td2 = doc.createElement("td");
    td2.className = "dist";
    const dist = doc.createElement("span");
    dist.className = "db-dist";
    dist.textContent = c.distretto;
    td2.appendChild(dist);
    tr.appendChild(td2);
    const attr = doc.createElement("td");
    attr.className = "attr";
    tr.appendChild(attr);
    const serie = doc.createElement("td");
    serie.className = "num serie";
    serie.textContent = "\u2014";
    tr.appendChild(serie);
    const carico = doc.createElement("td");
    carico.className = "num carico";
    carico.textContent = "\u2014";
    tr.appendChild(carico);
    corpo.insertBefore(tr, corpo.firstChild);
  });
  /* Passo 106 — il catalogo è cambiato: la vista del Database rifà i conti
   * (codici, gruppi, attrezzi) invece di restare indietro. */
  const finestra = doc.defaultView;
  if (finestra && finestra.BD_DATABASE && typeof finestra.BD_DATABASE.pitta === "function") {
    try { finestra.BD_DATABASE.pitta(); } catch (e) { /* la tab resta com'è */ }
  }
  return toccate + custom.length;
}

/* ---------------------------------------------------------------------------
 * La parte a schermo: il tasto «+ Crea esercizio», la matitina su ogni riga e
 * una finestrella per cambiare nome/distretto. Tutto dentro la pagina Database
 * che esiste già; niente pagina nuova.
 * ------------------------------------------------------------------------- */

const DISTRETTI = ["Addominali", "Bicipiti", "Cardio", "Centro schiena", "Dorsali", "Femorali",
  "Glutei", "Pettorali", "Polpacci", "Quadricipiti", "Spalle", "Tricipiti"];

function el(doc, tag, classe, testo) {
  const e = doc.createElement(tag);
  if (classe) e.className = classe;
  if (testo != null) e.textContent = String(testo);
  return e;
}

/* La pagina dell'esercizio — come in Barbell Diva A: si apre dalla matitina
 * (o dal tasto «+ Crea esercizio») e mostra tutti i campi, non solo il
 * distretto. Qui stanno quelli che il catalogo di B sa leggere: nome,
 * distretto principale, distretti secondari, tempo sotto tensione, recupero,
 * nota tecnica. Si salva con una scrittura sola. */
function apriPaginaEsercizio(doc, voci, alSalva, alElimina) {
  const vecchia = doc.querySelector(".ec-velo");
  if (vecchia) vecchia.remove();
  const velo = el(doc, "div", "ec-velo");
  const pagina = el(doc, "div", "ec-pagina");
  const testa = el(doc, "div", "ec-pagtesta");
  testa.appendChild(el(doc, "div", "v-occhiello", voci.nuovo ? "Database · nuovo esercizio" : "Database · esercizio"));
  const titolo = el(doc, "h2", "", voci.nuovo ? "Nuovo esercizio" : voci.nome);
  testa.appendChild(titolo);
  if (!voci.nuovo) testa.appendChild(el(doc, "p", "v-testo", "Il nome è la chiave dell'esercizio: cambiarlo vorrebbe dire un esercizio nuovo. Qui si cambiano distretto e dettagli."));
  pagina.appendChild(testa);

  const corpo = el(doc, "div", "ec-corpo");
  if (voci.nuovo) {
    const blocco = el(doc, "div", "ec-campo");
    blocco.appendChild(el(doc, "label", "ec-et", "Nome dell'esercizio"));
    const nome = el(doc, "input", "ec-input");
    nome.type = "text";
    nome.setAttribute("data-campo", "nome");
    nome.placeholder = "es. Curl cavo basso";
    blocco.appendChild(nome);
    corpo.appendChild(blocco);
  }

  const riga1 = el(doc, "div", "ec-campo");
  riga1.appendChild(el(doc, "label", "ec-et", "Distretto principale"));
  const sel = doc.createElement("select");
  sel.className = "ec-input";
  sel.setAttribute("data-campo", "distretto");
  DISTRETTI.forEach((d) => {
    const o = doc.createElement("option");
    o.value = d;
    o.textContent = d;
    if (d === voci.distretto) o.selected = true;
    sel.appendChild(o);
  });
  riga1.appendChild(sel);
  corpo.appendChild(riga1);

  const riga2 = el(doc, "div", "ec-campo");
  riga2.appendChild(el(doc, "label", "ec-et", "Distretti secondari (facoltativo)"));
  const chips = el(doc, "div", "ec-chips");
  (voci.secondari || []).forEach((d) => {
    const c = el(doc, "button", "ec-chip on", d);
    c.type = "button";
    c.setAttribute("data-secondario", d);
    c.onclick = () => { c.classList.toggle("on"); };
    chips.appendChild(c);
  });
  if (!(voci.secondari || []).length) {
    const vuoto = el(doc, "span", "ec-vuoto", "Nessun secondario registrato: scegline dalla riga sotto.");
    chips.appendChild(vuoto);
  }
  riga2.appendChild(chips);
  const aggiungi = el(doc, "div", "ec-chips");
  DISTRETTI.filter((d) => d !== voci.distretto).forEach((d) => {
    if ((voci.secondari || []).indexOf(d) !== -1) return;
    const c = el(doc, "button", "ec-chip", "+ " + d);
    c.type = "button";
    c.onclick = () => { c.classList.toggle("on", true); c.setAttribute("data-secondario", d); };
    aggiungi.appendChild(c);
  });
  riga2.appendChild(aggiungi);
  corpo.appendChild(riga2);

  const riga3 = el(doc, "div", "ec-due");
  [["tempo", "Tempo sotto tensione", voci.tempo || "", "es. 3-1-1"],
   ["recupero", "Recupero", voci.recupero || "", "es. 90\""]].forEach(([campo, etichetta, valore, suggerimento]) => {
    const b = el(doc, "div", "ec-campo");
    b.appendChild(el(doc, "label", "ec-et", etichetta));
    const input = el(doc, "input", "ec-input");
    input.type = "text";
    input.value = valore;
    input.placeholder = suggerimento;
    input.setAttribute("data-campo", campo);
    b.appendChild(input);
    riga3.appendChild(b);
  });
  corpo.appendChild(riga3);

  const riga4 = el(doc, "div", "ec-campo");
  riga4.appendChild(el(doc, "label", "ec-et", "Nota tecnica (facoltativa)"));
  const nota = el(doc, "textarea", "ec-input ec-nota");
  nota.rows = 3;
  nota.value = voci.nota || "";
  nota.placeholder = "come si esegue, dove si sente, cosa evitare";
  nota.setAttribute("data-campo", "nota");
  riga4.appendChild(nota);
  corpo.appendChild(riga4);
  pagina.appendChild(corpo);

  const piedi = el(doc, "div", "ec-piedi");
  if (!voci.nuovo && voci.custom) {
    const via = el(doc, "button", "pr-btn danger", "Elimina");
    via.type = "button";
    via.setAttribute("data-azione", "elimina");
    via.onclick = () => { velo.remove(); alElimina(voci.nome); };
    piedi.appendChild(via);
  }
  const chiudi = el(doc, "button", "pr-btn", "Annulla");
  chiudi.type = "button";
  chiudi.setAttribute("data-azione", "chiudi");
  chiudi.onclick = () => velo.remove();
  piedi.appendChild(chiudi);
  const salva = el(doc, "button", "rv-vai", voci.nuovo ? "Crea esercizio" : "Salva");
  salva.type = "button";
  salva.setAttribute("data-azione", "salva");
  salva.onclick = () => {
    const nome = voci.nuovo ? String((pagina.querySelector('[data-campo="nome"]') || {}).value || "").trim() : voci.nome;
    const distretto = String((pagina.querySelector('[data-campo="distretto"]') || {}).value || "").trim();
    if (!nome || !distretto) return;
    const secondari = Array.from(pagina.querySelectorAll("[data-secondario].on")).map((c) => c.getAttribute("data-secondario"));
    const valore = (campo) => String((pagina.querySelector('[data-campo="' + campo + '"]') || {}).value || "").trim();
    velo.remove();
    alSalva({ nome: nome, distretto: distretto, secondari: secondari, tempo: valore("tempo"), recupero: valore("recupero"), nota: valore("nota") });
  };
  piedi.appendChild(salva);
  pagina.appendChild(piedi);
  velo.appendChild(pagina);
  velo.onclick = (ev) => { if (ev.target === velo) velo.remove(); };
  doc.body.appendChild(velo);
  return pagina;
}

/* Monta i comandi. `opzioni.leggi()` → promise `{dati, versione}`,
 * `opzioni.salva(dati, versione)` → promise.
 *
 * I comandi si riattaccano da soli quando la tabella viene ridisegnata (i
 * filtri e le pagine la ricostruiscono): un `MutationObserver` sul corpo della
 * tabella rimette le matite. Senza questo, dopo un filtro sparivano — ed è
 * quello che è successo appena pubblicato.
 */
export function montaEditorCatalogo(doc, opzioni) {
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  if (!doc || !doc.querySelector) return null;
  /* Passo 106 — la barra e la riga dei gruppi non stanno più dentro
   * `#db-pan-db`: la testata della foto mette «Nuovo esercizio» a destra del
   * titolo e le pillole dei gruppi sotto la ricerca. I due punti di aggancio
   * si cercano dove sono adesso, e il ripiego vecchio resta per le prove che
   * montano solo il pezzo di pagina del v31. */
  const barra = doc.querySelector(".db-bar") || doc.querySelector("#db-pan-db .db-bar");
  const corpo = doc.querySelector("#db-body");
  if (!barra || !corpo) return null;
  let stato = { custom: [], categorie: Object.create(null), extra: Object.create(null), alias: Object.create(null), ignorati: [] };
  let versione = 0;
  /* Passo 55 — il catalogo vivo (per le coppie) e le coppie a schermo. */
  let ultimoCatalogo = [];
  let coppieOra = [];
  /* Chiuso di partenza: le righe si costruiscono solo all'apertura (192
   * coppie sul catalogo base non servono a nessuno finché non si guardano). */
  let apertoDop = false;

  const documento = (custom, categorie, extra, alias, ignorati) => {
    const base = documentoConEsercizi({ tipo: "preferenze", id: "catalogo-esercizi" }, custom, categorie, extra,
      alias === undefined ? stato.alias : alias, ignorati === undefined ? stato.ignorati : ignorati);
    base.versione = versione + 1;
    base.aggiornatoIl = new Date().toISOString();
    return base;
  };
  const pubblica = (dati) => {
    /* La finestra della pagina: in browser coincide con `window`, nei test
     * con il JSDOM. Senza finestra (modulo usato per i soli dati) non si fa
     * niente. */
    const win = (doc && doc.defaultView) || null;
    if (win) {
      const cat = pubblicaCatalogo(win, dati);
      ultimoCatalogo = Array.isArray(cat) ? cat : [];
      return cat;
    }
    return null;
  };

  let applica = () => { applicaEserciziAlDom(doc, documento(stato.custom, stato.categorie, stato.extra)); };

  const scrivi = (custom, categorie, extra) => {
    stato = { custom: custom, categorie: categorie, extra: extra, alias: stato.alias, ignorati: stato.ignorati };
    const dati = documento(custom, categorie, extra);
    applica();
    disegnaDoppioni();
    /* Il catalogo nuovo esce subito, senza aspettare la scrittura: se Alice
     * crea un esercizio e va in Programmi, il selettore lo vede. */
    pubblica(dati);
    if (typeof o.salva === "function") {
      const attesa = versione;
      Promise.resolve(o.salva(dati, attesa)).then((esito) => {
        versione = attesa + 1;
        if (esito && Number.isFinite(Number(esito.versione))) versione = Number(esito.versione);
        if (esito && esito.dati && typeof esito.dati === "object") stato = leggiEserciziCustom(esito.dati);
      }).catch(() => {});
    }
    return dati;
  };

  /* Passo 55 — «Doppioni e nomi uguali». Sta sopra la tabella, chiuso di
   * partenza: dice quante coppie ci sono e si apre al clic. */
  const vecchioPannello = doc.querySelector("#db-dop");
  if (vecchioPannello) vecchioPannello.remove();
  const pannello = el(doc, "div", "db-dop");
  pannello.id = "db-dop";
  const testaDop = el(doc, "button", "db-dop-testa");
  testaDop.type = "button";
  testaDop.setAttribute("data-dop", "testa");
  testaDop.appendChild(el(doc, "span", "db-dop-titolo", "Doppioni e nomi uguali (0)"));
  testaDop.appendChild(el(doc, "i", "db-dop-freccia", "apri"));
  pannello.appendChild(testaDop);
  const corpoDop = el(doc, "div", "db-dop-corpo");
  pannello.appendChild(corpoDop);
  const ancoraPannello = doc.querySelector("#db-chips") || doc.querySelector("#db-pan-db .db-chips") || barra;
  ancoraPannello.parentNode.insertBefore(pannello, ancoraPannello.nextSibling);
  testaDop.onclick = () => {
    apertoDop = !apertoDop;
    pannello.classList.toggle("on", apertoDop);
    const freccia = testaDop.querySelector(".db-dop-freccia");
    if (freccia) freccia.textContent = apertoDop ? "chiudi" : "apri";
    disegnaDoppioni();
  };

  const messaggioDop = (ok, errore) => {
    let m = corpoDop.querySelector(".db-dop-msg");
    if (!m) {
      m = el(doc, "p", "db-dop-msg");
      corpoDop.appendChild(m);
    }
    m.className = "db-dop-msg" + (errore ? " errore" : (ok ? " ok" : ""));
    m.textContent = errore || ok || "";
  };

  /* Salva alias e coppie chiuse nello stesso documento, con la versione letta.
   * Se la scrittura non riesce non si tocca niente: l'elenco resta com'è. */
  const salvaDoppioni = (alias, ignorati, ok) => {
    const dati = documento(stato.custom, stato.categorie, stato.extra, alias, ignorati);
    const attesa = versione;
    const fatto = () => {
      stato = { custom: stato.custom, categorie: stato.categorie, extra: stato.extra, alias: alias, ignorati: ignorati };
      applica();
      pubblica(dati);
      disegnaDoppioni();
      messaggioDop(ok, "");
    };
    if (typeof o.salva !== "function") { fatto(); return Promise.resolve(); }
    return Promise.resolve(o.salva(dati, attesa)).then((esito) => {
      versione = attesa + 1;
      if (esito && Number.isFinite(Number(esito.versione))) versione = Number(esito.versione);
      fatto();
    }).catch((e) => {
      const perche = e && e.message ? e.message : "la progressione è cambiata nel frattempo";
      messaggioDop("", "Non ho salvato: " + perche + ". Le coppie restano qui: riprova.");
    });
  };

  function rigaDoppione(c) {
    const r = el(doc, "div", "db-dop-r");
    r.setAttribute("data-coppia", c.chiave);
    r.setAttribute("data-a", c.a.nome);
    r.setAttribute("data-b", c.b.nome);
    const nomi = el(doc, "div", "db-dop-nomi");
    nomi.appendChild(el(doc, "b", "", c.a.nome));
    nomi.appendChild(el(doc, "span", "db-dop-o", "\u00b7"));
    nomi.appendChild(el(doc, "b", "", c.b.nome));
    r.appendChild(nomi);
    const meta = el(doc, "div", "db-dop-meta");
    meta.textContent = (c.a.distretto || "senza distretto") + " \u00b7 Logbook " + c.usoA.logbook
      + " \u00b7 Schede " + c.usoA.schede + "  \u2014  " + (c.b.distretto || "senza distretto")
      + " \u00b7 Logbook " + c.usoB.logbook + " \u00b7 Schede " + c.usoB.schede;
    r.appendChild(meta);
    const azioni = el(doc, "div", "db-dop-az");
    const stesso = el(doc, "button", "db-btn-mini", "Sono lo stesso");
    stesso.type = "button";
    stesso.setAttribute("data-unisci", "1");
    azioni.appendChild(stesso);
    const diversi = el(doc, "button", "db-btn-mini piatto", "Sono diversi");
    diversi.type = "button";
    diversi.setAttribute("data-diversi", "1");
    azioni.appendChild(diversi);
    r.appendChild(azioni);

    diversi.onclick = () => {
      salvaDoppioni(stato.alias, stato.ignorati.concat([c.chiave]),
        "Segnata come diversa: non ve la propongo pi\u00f9.");
    };

    stesso.onclick = () => {
      if (r.querySelector(".db-dop-scelta")) return;
      const scelta = el(doc, "div", "db-dop-scelta");
      scelta.appendChild(el(doc, "p", "db-dop-domanda", "Quale nome resta?"));
      const scelto = chiResta(c.a.nome, c.b.nome, o.usi);
      [c.a, c.b].forEach((v) => {
        const b = el(doc, "button", "db-dop-vince" + (v.nome === scelto.vince ? " on" : ""));
        b.type = "button";
        b.setAttribute("data-vince", v.nome);
        b.appendChild(el(doc, "b", "", v.nome));
        if (v.nome === scelto.vince) b.appendChild(el(doc, "i", "", scelto.perche));
        scelta.appendChild(b);
      });
      const conferma = el(doc, "button", "rv-vai", "Unisci questi due");
      conferma.type = "button";
      conferma.setAttribute("data-conferma", "1");
      conferma.onclick = () => {
        const on = scelta.querySelector(".db-dop-vince.on");
        const vince = on ? on.getAttribute("data-vince") : scelto.vince;
        const perdente = vince === c.a.nome ? c.b.nome : c.a.nome;
        const alias = Object.assign(Object.create(null), stato.alias);
        alias[chiaveEsercizio(perdente)] = chiaveEsercizio(vince);
        salvaDoppioni(alias, stato.ignorati,
          "Unito: \u00ab" + perdente + "\u00bb non esce pi\u00f9 dal catalogo, conta come \u00ab" + vince + "\u00bb.");
      };
      scelta.appendChild(conferma);
      r.appendChild(scelta);
      /* Il tasto scelto si sposta solo qui dentro: niente checkbox, niente
       * gergo, si vede subito quale nome resta. */
      scelta.addEventListener("click", (ev) => {
        const b = ev.target && ev.target.closest ? ev.target.closest("[data-vince]") : null;
        if (!b) return;
        Array.from(scelta.querySelectorAll(".db-dop-vince")).forEach((x) => {
          x.classList.toggle("on", x === b);
        });
      });
    };
    return r;
  }

  function disegnaDoppioni() {
    const win = (doc && doc.defaultView) || null;
    const vivo = ultimoCatalogo.length ? ultimoCatalogo : ((win && win.BD_CATALOGO) || []);
    coppieOra = coppieDoppioni(vivo, { alias: stato.alias, ignorati: stato.ignorati, usi: o.usi });
    const titolo = testaDop.querySelector(".db-dop-titolo");
    if (titolo) {
      const conta = (t) => coppieOra.filter((c) => c.tipo === t).length;
      const parti = [];
      if (conta("esatto")) parti.push(conta("esatto") + " identici");
      if (conta("vicino")) parti.push(conta("vicino") + " quasi uguali");
      if (conta("dentro")) parti.push(conta("dentro") + " varianti");
      titolo.textContent = "Doppioni e nomi uguali (" + coppieOra.length + (parti.length ? " · " + parti.join(", ") : "") + ")";
    }
    corpoDop.innerHTML = "";
    corpoDop.appendChild(el(doc, "p", "db-dop-nota",
      "Sono proposte: nessuna unione parte da sola. \u00abSono lo stesso\u00bb fa sparire il nome perdente dal catalogo (i dati restano); \u00abSono diversi\u00bb chiude la coppia per sempre."));
    if (!apertoDop) return;
    if (!coppieOra.length) {
      corpoDop.appendChild(el(doc, "p", "db-dop-vuoto", "Nessuna coppia da rivedere."));
      return;
    }
    /* Passo 55 — tre gruppi, non un elenco unico: gli identici e i quasi
     * uguali sono pochi e si leggono, le «varianti» (uno dentro l'altro) sono
     * centinaia e quasi sempre sono esercizi diversi: stanno chiuse. */
    const gruppi = [
      ["esatto", "Identici", "lo stesso nome scritto in due modi"],
      ["vicino", "Quasi uguali", "differenza di una o due lettere: quasi sempre un refuso"],
      ["dentro", "Varianti (uno dentro l'altro)", "di solito sono esercizi diversi: aprili solo se vuoi"]
    ];
    gruppi.forEach(([tipo, nomeGruppo, notaGruppo]) => {
      const lista = coppieOra.filter((c) => c.tipo === tipo);
      if (!lista.length) return;
      const sezione = el(doc, "div", "db-dop-sez");
      const gruppo = el(doc, "button", "db-dop-gruppo", nomeGruppo + " (" + lista.length + ")");
      gruppo.type = "button";
      const corpoGruppo = el(doc, "div", "db-dop-gruppo-corpo");
      const chiuso = tipo === "dentro";
      corpoGruppo.hidden = chiuso;
      gruppo.setAttribute("aria-expanded", chiuso ? "false" : "true");
      gruppo.onclick = () => {
        corpoGruppo.hidden = !corpoGruppo.hidden;
        gruppo.setAttribute("aria-expanded", corpoGruppo.hidden ? "false" : "true");
      };
      sezione.appendChild(gruppo);
      sezione.appendChild(corpoGruppo);
      if (notaGruppo) corpoGruppo.appendChild(el(doc, "p", "db-dop-nota", notaGruppo));
      lista.forEach((c) => corpoGruppo.appendChild(rigaDoppione(c)));
      corpoDop.appendChild(sezione);
    });
  }

  const bottone = el(doc, "button", "db-btn", "Nuovo esercizio");
  bottone.type = "button";
  bottone.id = "ec-crea";
  bottone.onclick = () => {
    apriPaginaEsercizio(doc, { nuovo: true, distretto: DISTRETTI[0], secondari: [] }, (dati) => {
      const chiave = chiaveEsercizio(dati.nome);
      if (stato.custom.some((c) => chiaveEsercizio(c.nome) === chiave)) return;
      const extra = Object.assign({}, stato.extra);
      extra[chiave] = { secondari: dati.secondari, nota: dati.nota, tempo: dati.tempo, recupero: dati.recupero };
      scrivi(stato.custom.concat([{ nome: dati.nome, distretto: dati.distretto, nota: dati.nota }]), stato.categorie, extra);
    }, () => {});
  };
  if (!barra.querySelector("#ec-crea")) barra.appendChild(bottone);

  const dettagliDi = (nome) => {
    const e = stato.extra[chiaveEsercizio(nome)] || {};
    return { secondari: e.secondari || [], nota: e.nota || "", tempo: e.tempo || "", recupero: e.recupero || "" };
  };

  const apri = (nome, custom) => {
    const row = doc.querySelector('tr[data-n="' + nome + '"]');
    const distretto = row ? (row.getAttribute("data-g") || "") : "";
    const det = dettagliDi(nome);
    apriPaginaEsercizio(doc, Object.assign({ nuovo: false, nome: nome, custom: custom, distretto: distretto }, det), (dati) => {
      const categoria = Object.assign({}, stato.categorie);
      const extra = Object.assign({}, stato.extra);
      categoria[chiaveEsercizio(dati.nome)] = dati.distretto;
      extra[chiaveEsercizio(dati.nome)] = { secondari: dati.secondari, nota: dati.nota, tempo: dati.tempo, recupero: dati.recupero };
      if (custom) {
        scrivi(stato.custom.map((c) => (chiaveEsercizio(c.nome) === chiaveEsercizio(dati.nome)
          ? { nome: c.nome, distretto: dati.distretto, nota: dati.nota } : c)), categoria, extra);
      } else {
        scrivi(stato.custom, categoria, extra);
      }
    }, () => {
      scrivi(stato.custom.filter((c) => chiaveEsercizio(c.nome) !== chiaveEsercizio(nome)), stato.categorie, stato.extra);
    });
  };

  /* Delegazione: una sola volta, sul contenitore che non viene ricostruito. */
  if (!corpo.getAttribute("data-ec-delegato")) {
    corpo.setAttribute("data-ec-delegato", "1");
    corpo.addEventListener("click", (ev) => {
      const b = ev.target && ev.target.closest ? ev.target.closest("[data-matita]") : null;
      if (!b) return;
      ev.preventDefault();
      ev.stopPropagation();
      const tr = b.closest("tr.riga");
      if (!tr) return;
      apri(tr.getAttribute("data-n") || "", tr.getAttribute("data-custom") === "1");
    });
  }

  const matite = () => {
    Array.from(corpo.querySelectorAll("tr.riga")).forEach((tr) => {
      if (tr.querySelector("[data-matita]")) return;
      const cella = tr.querySelector("td.nm");
      if (!cella) return;
      const nome = tr.getAttribute("data-n") || "";
      const b = el(doc, "button", "ec-matita", "\u270e");
      b.type = "button";
      b.setAttribute("data-matita", "1");
      b.setAttribute("aria-label", "apri " + nome);
      b.title = "apri la pagina dell'esercizio";
      cella.appendChild(b);
    });
  };

  const carica = () => {
    if (typeof o.leggi !== "function") { applica(); matite(); return Promise.resolve(); }
    return Promise.resolve(o.leggi()).then((letto) => {
      const dati = letto && letto.dati && typeof letto.dati === "object" ? letto.dati : {};
      versione = Number(letto && (letto.versione || (letto.dati && letto.dati.versione))) || 0;
      stato = leggiEserciziCustom(dati);
      pubblica(dati);
      applica();
      disegnaDoppioni();
      matite();
    }, () => { applica(); matite(); });
  };

  /* L'osservatore serve solo a rimettere le matite dopo un ridisegno: si
   * spegne mentre siamo noi a toccare la tabella, o si richiamerebbe da solo
   * all'infinito. */
  if (doc.defaultView && typeof doc.defaultView.MutationObserver === "function") {
    let osservatore = null;
    let zitto = false;
    const conCalma = (azione) => {
      if (zitto) return;
      zitto = true;
      if (osservatore) osservatore.disconnect();
      azione();
      if (osservatore) osservatore.observe(corpo, { childList: true });
      zitto = false;
    };
    osservatore = new doc.defaultView.MutationObserver(() => { if (!zitto) conCalma(matite); });
    osservatore.observe(corpo, { childList: true });
    const applicaOsservata = applica;
    applica = () => { if (zitto) { applicaOsservata(); return; } zitto = true; if (osservatore) osservatore.disconnect(); applicaOsservata(); matite(); if (osservatore) osservatore.observe(corpo, { childList: true }); zitto = false; };
  }

  carica();
  return { applica: applica, matite: matite, stato: () => stato, doppioni: () => coppieOra };
}

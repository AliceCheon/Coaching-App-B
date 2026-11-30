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

const CAMPO_CUSTOM = "eserciziCustom";
const CAMPO_CATEGORIE = "categorieEsercizi";
const CAMPO_EXTRA = "dettagliEsercizi";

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
  return { custom: custom, categorie: categorie, extra: extra };
}

/* Il catalogo con le modifiche di Alice sopra: categoria cambiata e custom in
 * cima. `catalogo` è l'elenco di {nome, distretto, ...} del file del catalogo. */
export function catalogoConOverride(catalogo, preferenze) {
  const { custom, categorie } = leggiEserciziCustom(preferenze);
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
  });
  const nomi = Object.create(null);
  base.forEach((v) => { nomi[chiaveEsercizio(v.nome)] = true; });
  const aggiunti = custom
    .filter((c) => !nomi[chiaveEsercizio(c.nome)])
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
    win.BD_CATEGORIE = leggiEserciziCustom(preferenze).categorie;
  }
  return catalogo;
}

/* Il documento da scrivere: parte da quello che c'è e sostituisce i due campi.
 * Non tocca `nascoste` né altro che stia nello stesso documento. */
export function documentoConEsercizi(preferenze, custom, categorie, extraGrezzi) {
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
  return base;
}

/* Applica le modifiche al DOM della pagina Database: cambia le celle dei
 * distretti e aggiunge le righe custom in cima. Non ricostruisce la tabella
 * (sono 551 righe statiche): tocca solo quello che serve. */
export function applicaEserciziAlDom(doc, preferenze) {
  if (!doc || !doc.querySelector) return 0;
  const { custom, categorie } = leggiEserciziCustom(preferenze);
  const corpo = doc.querySelector("#db-body");
  if (!corpo) return 0;
  let toccate = 0;

  Array.from(corpo.querySelectorAll("tr.riga")).forEach((tr) => {
    const nome = tr.getAttribute("data-n") || "";
    const chiave = chiaveEsercizio(nome);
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
    const tr = doc.createElement("tr");
    tr.className = "riga custom";
    tr.setAttribute("data-custom", "1");
    tr.setAttribute("data-n", c.nome.toLowerCase());
    tr.setAttribute("data-g", c.distretto);
    tr.setAttribute("data-dist", c.distretto.toLowerCase());
    const td1 = doc.createElement("td");
    td1.className = "nm";
    td1.appendChild(doc.createTextNode(c.nome));
    const span = doc.createElement("span");
    span.textContent = c.distretto;
    td1.appendChild(span);
    tr.appendChild(td1);
    const td2 = doc.createElement("td");
    const dist = doc.createElement("span");
    dist.className = "db-dist";
    dist.textContent = c.distretto;
    td2.appendChild(dist);
    tr.appendChild(td2);
    const td3 = doc.createElement("td");
    td3.className = "db-custom-etichetta";
    td3.textContent = "custom";
    tr.appendChild(td3);
    corpo.insertBefore(tr, corpo.firstChild);
  });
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
  const barra = doc.querySelector("#db-pan-db .db-bar");
  const corpo = doc.querySelector("#db-body");
  if (!barra || !corpo) return null;
  let stato = { custom: [], categorie: Object.create(null), extra: Object.create(null) };
  let versione = 0;

  const documento = (custom, categorie, extra) => {
    const base = documentoConEsercizi({ tipo: "preferenze", id: "catalogo-esercizi" }, custom, categorie, extra);
    base.versione = versione + 1;
    base.aggiornatoIl = new Date().toISOString();
    return base;
  };
  const pubblica = (dati) => {
    /* La finestra della pagina: in browser coincide con `window`, nei test
     * con il JSDOM. Senza finestra (modulo usato per i soli dati) non si fa
     * niente. */
    const win = (doc && doc.defaultView) || null;
    if (win) pubblicaCatalogo(win, dati);
  };

  let applica = () => { applicaEserciziAlDom(doc, documento(stato.custom, stato.categorie, stato.extra)); };

  const scrivi = (custom, categorie, extra) => {
    stato = { custom: custom, categorie: categorie, extra: extra };
    const dati = documento(custom, categorie, extra);
    applica();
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

  const bottone = el(doc, "button", "db-btn", "+ Crea esercizio");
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
  return { applica: applica, matite: matite, stato: () => stato };
}

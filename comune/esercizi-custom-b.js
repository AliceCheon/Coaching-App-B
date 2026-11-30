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

const CAMPO_CUSTOM = "eserciziCustom";
const CAMPO_CATEGORIE = "categorieEsercizi";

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
  return { custom: custom, categorie: categorie };
}

/* Il catalogo con le modifiche di Alice sopra: categoria cambiata e custom in
 * cima. `catalogo` è l'elenco di {nome, distretto, ...} del file del catalogo. */
export function catalogoConOverride(catalogo, preferenze) {
  const { custom, categorie } = leggiEserciziCustom(preferenze);
  const base = (Array.isArray(catalogo) ? catalogo : []).map((v, i) => {
    const nome = testo(v && (v.nome || v.name));
    const chiave = chiaveEsercizio(nome);
    const distretto = categorie[chiave] || testo(v && (v.distretto || v.muscolo || v.muscle));
    return Object.assign({}, v, {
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
      nome: c.nome,
      distretto: c.distretto,
      nota: c.nota,
      indice: base.length + i,
      custom: true,
      categoriaCambiata: false
    }));
  return aggiunti.concat(base);
}

/* Il documento da scrivere: parte da quello che c'è e sostituisce i due campi.
 * Non tocca `nascoste` né altro che stia nello stesso documento. */
export function documentoConEsercizi(preferenze, custom, categorie) {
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
    if (tr.getAttribute("data-g") === nuova) return;
    tr.setAttribute("data-g", nuova);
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

/* La finestrella: un nome (solo per i custom nuovi) e il distretto. */
function apriFinestra(doc, voci, alSalva, alElimina) {
  const vecchia = doc.querySelector(".ec-velo");
  if (vecchia) vecchia.remove();
  const velo = el(doc, "div", "ec-velo");
  const scatola = el(doc, "div", "ec-box");
  scatola.appendChild(el(doc, "h3", "", voci.nuovo ? "Nuovo esercizio" : "Cambia categoria"));
  if (voci.nuovo) {
    const et = el(doc, "label", "ec-et", "Nome dell'esercizio");
    scatola.appendChild(et);
    const nome = el(doc, "input", "ec-input");
    nome.type = "text";
    nome.value = "";
    nome.setAttribute("data-campo", "nome");
    scatola.appendChild(nome);
  } else {
    const nome = el(doc, "p", "ec-nome", voci.nome);
    scatola.appendChild(nome);
  }
  const et2 = el(doc, "label", "ec-et", "Distretto");
  scatola.appendChild(et2);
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
  scatola.appendChild(sel);

  const piedi = el(doc, "div", "ec-piedi");
  const salva = el(doc, "button", "rv-vai", voci.nuovo ? "Crea esercizio" : "Salva");
  salva.type = "button";
  salva.setAttribute("data-azione", "salva");
  salva.onclick = () => {
    const nome = voci.nuovo ? String((scatola.querySelector('[data-campo="nome"]') || {}).value || "").trim() : voci.nome;
    const distretto = String((scatola.querySelector('[data-campo="distretto"]') || {}).value || "").trim();
    if (!nome) { nome && null; velo.remove(); alSalva({ nome: "", distretto: distretto, errore: "il nome manca" }); return; }
    velo.remove();
    alSalva({ nome: nome, distretto: distretto });
  };
  piedi.appendChild(salva);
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
  scatola.appendChild(piedi);
  velo.appendChild(scatola);
  velo.onclick = (ev) => { if (ev.target === velo) velo.remove(); };
  doc.body.appendChild(velo);
  return scatola;
}

/* Monta i comandi. `opzioni.leggi()` → promise `{dati, versione}`,
 * `opzioni.salva(dati, versione)` → promise. La pagina non aspetta la lettura:
 * i comandi compaiono subito e si riempiono quando i dati arrivano. */
export function montaEditorCatalogo(doc, opzioni) {
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  if (!doc || !doc.querySelector) return null;
  const barra = doc.querySelector("#db-pan-db .db-bar");
  const corpo = doc.querySelector("#db-body");
  if (!barra || !corpo) return null;
  let stato = { custom: [], categorie: Object.create(null) };
  let versione = 0;
  let caricato = false;

  const documento = (custom, categorie) => {
    const base = documentoConEsercizi({ tipo: "preferenze", id: "catalogo-esercizi" }, custom, categorie);
    base.versione = versione + 1;
    base.aggiornatoIl = new Date().toISOString();
    return base;
  };

  const applica = () => { applicaEserciziAlDom(doc, documento(stato.custom, stato.categorie)); };

  const scrivi = (custom, categorie) => {
    stato = { custom: custom, categorie: categorie };
    const dati = documento(custom, categorie);
    applica();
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
    apriFinestra(doc, { nuovo: true, distretto: DISTRETTI[0] }, ({ nome, distretto }) => {
      if (!nome) return;
      const chiave = chiaveEsercizio(nome);
      if (stato.custom.some((c) => chiaveEsercizio(c.nome) === chiave)) return;
      scrivi(stato.custom.concat([{ nome: nome, distretto: distretto }]), stato.categorie);
    }, () => {});
  };
  if (!barra.querySelector("#ec-crea")) barra.appendChild(bottone);

  const matite = () => {
    Array.from(corpo.querySelectorAll("tr.riga")).forEach((tr) => {
      if (tr.querySelector("[data-matita]")) return;
      const cella = tr.querySelector("td.nm");
      if (!cella) return;
      const nome = tr.getAttribute("data-n") || "";
      const b = el(doc, "button", "ec-matita", "\u270e");
      b.type = "button";
      b.setAttribute("data-matita", "1");
      b.setAttribute("aria-label", "modifica " + nome);
      b.onclick = (ev) => {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        const custom = tr.getAttribute("data-custom") === "1";
        apriFinestra(doc, {
          nuovo: false, nome: nome, custom: custom,
          distretto: tr.getAttribute("data-g") || ""
        }, ({ distretto }) => {
          if (!distretto) return;
          if (custom) {
            scrivi(stato.custom.map((c) => (chiaveEsercizio(c.nome) === chiaveEsercizio(nome)
              ? { nome: c.nome, distretto: distretto, nota: c.nota } : c)), stato.categorie);
          } else {
            const categorie = Object.assign({}, stato.categorie);
            categorie[chiaveEsercizio(nome)] = distretto;
            scrivi(stato.custom, categorie);
          }
        }, () => {
          scrivi(stato.custom.filter((c) => chiaveEsercizio(c.nome) !== chiaveEsercizio(nome)), stato.categorie);
        });
      };
      cella.appendChild(b);
    });
  };

  const carica = () => {
    if (typeof o.leggi !== "function") { applica(); matite(); return Promise.resolve(); }
    return Promise.resolve(o.leggi()).then((letto) => {
      const dati = letto && letto.dati && typeof letto.dati === "object" ? letto.dati : (letto && letto.dati ? letto.dati : {});
      versione = Number(letto && (letto.versione || (letto.dati && letto.dati.versione))) || 0;
      stato = leggiEserciziCustom(dati);
      caricato = true;
      applica();
      matite();
    }, () => { applica(); matite(); });
  };

  carica();
  return { applica: applica, matite: matite, stato: () => stato, caricato: () => caricato };
}

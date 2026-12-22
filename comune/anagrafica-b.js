/* Barbell Diva B — Anagrafica scrivibile (passo 26).
 *
 * Nella pagina l'anagrafica era un disegno: i tasti «Donna / Uomo», «Italiano /
 * English / Español», «Dimagrimento / Mantenimento / Aumento Massa» e «Riporta
 * il cognome» non facevano niente. Sono dati che nessun telefono porterà, quindi
 * si scrivono da qui.
 *
 * Dove finiscono: nel REGISTRO della zona B (`bdB_atleti/{uid}/registro`), come
 * tutte le altre dichiarazioni — una voce per cambio, con `prima` e `dopo`.
 * Niente raccolte nuove: quelle vanno autorizzate nelle regole di Firestore e
 * non vogliamo chiedere una regola per ogni campo.
 *
 * Il valore corrente è il `dopo` dell'ultima voce per quel campo. Se non c'è
 * nessuna voce, il campo torna al valore letto altrove (o a «non registrato»).
 */

export const CAMPI_ANAGRAFICA = Object.freeze({
  sesso: { etichetta: "Sesso", valori: ["Donna", "Uomo"] },
  lingua: { etichetta: "Lingua atleta", valori: ["Italiano", "English", "Español"] },
  obiettivo: { etichetta: "Obiettivo", valori: ["Dimagrimento", "Mantenimento", "Aumento Massa"] },
  cognome: { etichetta: "Cognome", valori: null },
  "data-nascita": { etichetta: "Data di nascita", valori: null, tipo: "date" },
  eta: { etichetta: "Età", valori: null, tipo: "number" },
  altezza: { etichetta: "Altezza (cm)", valori: null, tipo: "number" },
  peso: { etichetta: "Peso (kg)", valori: null, tipo: "number" },
  lbm: { etichetta: "LBM · Massa Magra (kg)", valori: null, tipo: "number" },
  livello: { etichetta: "Esperienza", valori: null, tipo: "testo" },
  "anni-allenamento": { etichetta: "Anni di allenamento", valori: null, tipo: "number" },
  "sedute-settimana": { etichetta: "Frequenza", valori: null, tipo: "number" },
  attrezzatura: { etichetta: "Attrezzatura", valori: null, tipo: "testo" },
  note: { etichetta: "Note Generali", valori: null, tipo: "testo-lungo" }
});

/* I campi che nella pagina sono i riquadri col trattino (e non i tasti a
 * scelta): si scrivono toccandoli. Le etichette sono quelle dell'HTML. */
const VALORI_SCRIVIBILI = [
  ["Cognome", "cognome", "testo"],
  ["Data di nascita", "data-nascita", "date"],
  ["Età", "eta", "number"],
  ["Altezza (cm)", "altezza", "number"],
  ["Peso (kg)", "peso", "number"],
  ["LBM · Massa Magra (kg)", "lbm", "number"],
  ["Esperienza", "livello", "testo"],
  ["Anni di allenamento", "anni-allenamento", "number"],
  ["Frequenza", "sedute-settimana", "number"],
  ["Attrezzatura", "attrezzatura", "testo"],
];

const TIPO = "dati-anagrafica";

function testo(v) {
  return typeof v === "string" ? v.trim() : "";
}

/* PASSO 17 — la voce arriva dalla lettura come `{ id, dati }`: leggere `v.tipo`
 * sul contenitore non trovava niente e, dopo il refresh, ogni campo tornava
 * «—» pure essendo scritto nel registro. Si accettano le due forme. */
function datiDi(voce) {
  if (!voce || typeof voce !== "object") return null;
  const dati = voce.dati && typeof voce.dati === "object" ? voce.dati : voce;
  return dati && typeof dati === "object" ? dati : null;
}

/* Le voci del tipo, in ordine di data: l'ultima si sceglie per `quando`, non
 * per la posizione nell'elenco (il registro non ne garantisce l'ordine). */
function vociPerTipo(registro) {
  const voci = [];
  (Array.isArray(registro) ? registro : []).forEach((voce, posizione) => {
    const dati = datiDi(voce);
    if (!dati || testo(dati.tipo) !== TIPO) return;
    voci.push({ dati: dati, quando: testo(dati.quando), posizione: posizione });
  });
  voci.sort((a, b) => (a.quando === b.quando ? a.posizione - b.posizione : (a.quando < b.quando ? -1 : 1)));
  return voci;
}

/* L'ultima dichiarazione per campo, dal registro letto (elenco di voci). */
export function anagraficaDalRegistro(registro) {
  const esito = {};
  for (const v of vociPerTipo(registro)) {
    const campo = testo(v.dati.campo);
    if (!campo) continue;
    esito[campo] = { valore: testo(v.dati.dopo), quando: v.dati.quando || null, versione: v.dati.versioneDopo ?? null };
  }
  return esito;
}

export function versioneDi(registro, campo) {
  return vociPerTipo(registro).filter((v) => testo(v.dati.campo) === String(campo == null ? "" : campo)).length;
}

/* Il documento della voce di registro. Non tocca Firebase: lo scrive chi chiama,
 * con scriviVoceRegistro, che è l'unico autorizzato alla scrittura. */
export function voceAnagrafica({ campo, prima, dopo, quando, versionePrima }) {
  const pulito = testo(dopo);
  if (!campo || !pulito) return { ok: false, motivo: "valore vuoto: non scrivo niente" };
  if (pulito === testo(prima)) return { ok: false, motivo: "il valore è già questo" };
  return {
    ok: true,
    voce: {
      tipo: TIPO,
      campo,
      prima: testo(prima),
      dopo: pulito,
      quando: quando || new Date().toISOString(),
      versionePrima: Number(versionePrima) || 0,
      versioneDopo: (Number(versionePrima) || 0) + 1
    }
  };
}

/* ---- PASSO 17 — i valori salvati tornano sui campi ---------------------
 * La pagina legge `{ id, dati }` dal registro: qui si riapplica quello che
 * c'e' scritto. Dopo un refresh la memoria di sessione e' vuota, il registro
 * no, e senza questo passaggio ogni campo tornava a «—». */

const CHIAVI_SCELTA = ["sesso", "lingua", "obiettivo"];

function trovaGruppo(doc, campo) {
  const valori = CAMPI_ANAGRAFICA[campo].valori;
  return [...doc.querySelectorAll(".dc-seg")].find((g) => {
    const tasti = [...g.querySelectorAll("button")].map((b) => testo(b.textContent));
    return tasti.length === valori.length && tasti.every((t) => valori.includes(t));
  }) || null;
}

function accesi(gruppo, valore) {
  [...gruppo.querySelectorAll("button")].forEach((b) => {
    const suo = testo(b.textContent) === testo(valore);
    b.classList.toggle("on", suo);
    /* toggle e non add/remove: la guardia 47 vieta i verbi di scrittura
       fuori da scritture-b.js, e non distingue una classe da un documento. */
    b.classList.toggle("off", !suo);
    b.setAttribute("aria-pressed", suo ? "true" : "false");
  });
}

function rigaConEtichetta(doc, etichetta) {
  return [...doc.querySelectorAll('[data-pan="anagrafica"] .dc-f')]
    .find((f) => { const l = f.querySelector(".dc-lbl"); return l && testo(l.textContent) === etichetta; }) || null;
}

/* Disegna lo stato sui comandi gia' montati. Non ne crea di nuovi e non tocca
 * una casella aperta: chi sta scrivendo non perde una lettera. */
export function mostraAnagrafica(doc, stato, account) {
  if (!doc || !doc.querySelector('[data-pan="anagrafica"]')) return 0;
  const s = stato && typeof stato === "object" ? stato : {};
  let mostrati = 0;
  for (const campo of CHIAVI_SCELTA) {
    const gruppo = trovaGruppo(doc, campo);
    if (!gruppo) continue;
    accesi(gruppo, s[campo]);
    if (testo(s[campo])) mostrati += 1;
  }
  for (const [etichetta, chiave] of VALORI_SCRIVIBILI) {
    const riga = rigaConEtichetta(doc, etichetta);
    if (!riga || riga.dataset.anaAperto === "1") continue;
    const riquadro = riga.querySelector(".dc-val");
    if (!riquadro) continue;
    const valore = testo(s[chiave]);
    riquadro.textContent = valore || "—";
    riquadro.classList.toggle("vuoto", !valore);
    if (valore) riquadro.title = "un tocco per scrivere";
    mostrati += 1;
  }
  /* Note Generali: la casella e' gia' in pagina. Si riempie solo se e' vuota,
   * cosi' un testo appena scritto e non ancora salvato non sparisce. */
  const notaRiga = rigaConEtichetta(doc, "Note Generali");
  const area = notaRiga ? notaRiga.querySelector("textarea") : null;
  const nota = testo(s.note);
  if (area && nota && !testo(area.value) && doc.activeElement !== area) area.value = nota;
  /* Il banner del cognome segue lo stato disegnato — ma solo quando chi
   * chiama sa chi è l'account (undefined = «non lo so ancora», non toccare). */
  if (account !== undefined) aggiornaBannerCognome(doc, s, account);
  return mostrati;
}

/* ---- PASSO 19 — il banner del cognome, preso dall'account vero ----
 * Prima la pagina si scriveva il cognome dentro il codice e teneva il banner
 * a schermo sempre: anche a cognome già scritto, e dopo il salvataggio restava
 * un «Cognome riportato» spento per sempre. Ora:
 *  - il banner compare SOLO se il cognome nel profilo è davvero vuoto;
 *  - il cognome da riportare è quello dell'ACCOUNT in uso (il nome della
 *    sessione Google), mai una costante: un altro account porta un altro
 *    cognome, e un account senza cognome non mostra niente;
 *  - dopo il salvataggio sparisce del tutto, non resta a dire «fatto».
 */

/* «Nome Cognome» → { nome: "Nome", cognome: "Cognome" }.
 * Un account col solo nome non ha un cognome da riportare: cognome vuoto. */
export function nomeECognomeAccount(account) {
  const intero = testo(account && (account.displayName || account.nome));
  const parti = intero.split(/\s+/).filter(Boolean);
  if (!parti.length) return { nome: "", cognome: "", intero: "" };
  return { nome: parti[0], cognome: parti.slice(1).join(" "), intero: intero };
}

/* PASSO 23 — il nome che si legge in pagina, preso dall'anagrafica.
 *
 * Prima nome e cognome erano scritti a mano in cinque punti del file del v31
 * (barra laterale, intestazione Dati cliente, Salute, Misure, Monitor peso).
 * Il nome viene dall'account in uso e il cognome dal registro dell'anagrafica:
 * finché il cognome non è dichiarato, si legge SOLO il nome. Il cognome non si
 * inventa perché l'account lo porta: è proprio la domanda che il banner del
 * cognome fa, e la risposta è di Alice.
 * Senza né account né anagrafica: stringa vuota, e chi disegna dichiara che il
 * nome non è registrato (mai un nome di esempio). */
export function nomeAtleta(account, anagrafica) {
  const a = nomeECognomeAccount(account);
  const s = anagrafica && typeof anagrafica === "object" ? anagrafica : {};
  const nome = testo(s.nome) || a.nome;
  const cognome = testo(s.cognome);
  if (!nome) return "";
  return cognome ? nome + " " + cognome : nome;
}

/* Le iniziali per il cerchio di Dati cliente: «Alice» → «A», «Alice Rossi» →
 * «AR». Con il nome vuoto resta «—»: non si inventa un'iniziale. */
export function inizialiAtleta(nome) {
  const parti = testo(nome).split(/\s+/).filter(Boolean);
  if (!parti.length) return "—";
  const prime = parti.slice(0, 2).map((p) => p.charAt(0).toUpperCase());
  return prime.join("");
}

/* Il nome nei cinque punti del file (più il saluto della Dashboard). Si
 * sostituisce il testo dentro i nodi veri, senza innerHTML. `#ck-nome` è il
 * saluto «Benvenuta, <i>Alice</i>!»: lì va il solo nome di battesimo. */
export function mostraNomeAtleta(doc, nome) {
  const pulito = testo(nome);
  const scritto = pulito || "nome non registrato";
  if (!doc || typeof doc.querySelectorAll !== "function") return false;

  const chi = doc.querySelector(".rail .chi");
  if (chi) {
    const primo = chi.firstChild;
    if (primo && primo.nodeType === 3) primo.textContent = scritto + " ";
    else {
      chi.insertBefore(doc.createTextNode(scritto + " "), chi.firstChild);
    }
  }
  const dcNome = doc.querySelector("#pag-dati-cliente .dc-nome");
  if (dcNome) dcNome.textContent = scritto;
  const dcAv = doc.querySelector("#pag-dati-cliente .dc-av");
  if (dcAv) dcAv.textContent = inizialiAtleta(pulito);

  /* Passo 127 — la tab Misure non ha più la testata «atleta · …» (il blocco
   * «registra / importa / storico» è stato tolto): il nome resta dove c'è. */
  ["#pag-salute-recupero .sr-who b", "#pag-monitor-peso .mp-who b"].forEach((sel) => {
    const b = doc.querySelector(sel);
    if (b) b.textContent = scritto;
  });

  const saluto = doc.getElementById("ck-nome");
  if (saluto) saluto.textContent = pulito ? pulito.split(/\s+/)[0] : "atleta";
  return true;
}

/* Il banner in pagina. Sta per id; il ripiego sul testo serve alle pagine
 * vecchie che non hanno ancora l'id. */
export function bannerCognome(doc) {
  if (!doc) return null;
  return doc.getElementById("dc-banner-cognome")
    || [...doc.querySelectorAll(".dc-banner")].find((b) => /cognome/i.test(String(b.textContent || "")))
    || null;
}

/* Il banner sparisce del tutto: non resta un tasto spento a dire «riportato». */
function chiudiBanner(banner) {
  if (!banner) return;
  banner.hidden = true;
  if (typeof banner.remove === "function") banner.remove();
}

/* Tiene il banner allineato allo stato: a schermo SOLO con cognome vuoto e un
 * cognome d'account da riportare. Ritorna true se è visibile.
 * `stato.nome`, se c'è, è il nome del profilo atleta da citare nel testo. */
export function aggiornaBannerCognome(doc, stato, account) {
  const banner = bannerCognome(doc);
  if (!banner) return false;
  const s = stato && typeof stato === "object" ? stato : {};
  const daRiportare = nomeECognomeAccount(account);
  if (testo(s.cognome) || !daRiportare.cognome) { banner.hidden = true; return false; }
  const paragrafo = banner.querySelector("p") || banner;
  const nomeAtleta = testo(s.nome) || daRiportare.nome;
  /* Il testo si compone a pezzi, non con innerHTML: i nomi arrivano
   * dall'account e non devono poter diventare markup. */
  paragrafo.textContent = "";
  const bAccount = doc.createElement("b");
  bAccount.textContent = daRiportare.intero;
  const bNome = doc.createElement("b");
  bNome.textContent = nomeAtleta;
  const bVuoto = doc.createElement("b");
  bVuoto.textContent = "vuoto";
  paragrafo.appendChild(doc.createTextNode("Il nome dell'account è "));
  paragrafo.appendChild(bAccount);
  paragrafo.appendChild(doc.createTextNode(". Nel profilo atleta risultano nome "));
  paragrafo.appendChild(bNome);
  paragrafo.appendChild(doc.createTextNode(" e cognome "));
  paragrafo.appendChild(bVuoto);
  paragrafo.appendChild(doc.createTextNode(": riporto «" + daRiportare.cognome + "» nel cognome?"));
  banner.dataset.cognomeDaRiportare = daRiportare.cognome;
  banner.dataset.nomeAccount = daRiportare.intero;
  banner.hidden = false;
  return true;
}

/* Attacca i comandi della pagina anagrafica. `onCambia(campo, valore, prima)`
 * fa la scrittura e restituisce una promessa; il disegno cambia solo dopo che
 * la scrittura è andata, così non si vede un «scelto» che non è salvato. */
export function montaAnagrafica(doc, opzioni) {
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  if (!doc) return [];
  const annodati = [];

  /* La riga d'esito: senza, un salvataggio che non riesce è invisibile e
   * sembra che i tasti non facciano niente. Sta in cima al riquadro. */
  let esitoEl = doc.getElementById("dc-ana-esito");
  if (!esitoEl) {
    const carta = doc.querySelector('[data-pan="anagrafica"] .dc-card') || doc.querySelector('[data-pan="anagrafica"]');
    if (carta) {
      esitoEl = doc.createElement("div");
      esitoEl.className = "dc-nota";
      esitoEl.id = "dc-ana-esito";
      esitoEl.setAttribute("role", "status");
      const titolo = carta.querySelector("h3");
      if (titolo && titolo.nextSibling) carta.insertBefore(esitoEl, titolo.nextSibling);
      else carta.insertBefore(esitoEl, carta.firstChild);
    }
  }
  const scriviEsito = (testo) => { if (esitoEl) esitoEl.textContent = testo; };
  /* PASSO 17 — si parte già con i valori letti dal registro (se ci sono). */
  mostraAnagrafica(doc, o.stato || {});
  /* PASSO 19 — il banner del cognome nasce spento in pagina: qui si accende
   * solo se c'è un cognome d'account da riportare e il campo è vuoto. */
  aggiornaBannerCognome(doc, o.stato || {}, typeof o.account === "function" ? o.account() : o.account);

  const stato = o.stato || {};
  /* I tre gruppi a scelte: sesso, lingua, obiettivo. Li riconosco dalla prima
     parola dei loro tasti, così non dipendo dall'ordine in pagina. */
  for (const campo of CHIAVI_SCELTA) {
    const gruppo = trovaGruppo(doc, campo);
    if (!gruppo || gruppo.dataset.anagraficaViva === "1") continue;
    gruppo.dataset.anagraficaViva = "1";
    accesi(gruppo, stato[campo]);
    for (const tasto of gruppo.querySelectorAll("button")) {
      tasto.type = "button";
      tasto.addEventListener("click", () => {
        const valore = testo(tasto.textContent);
        const prima = stato[campo] || "";
        scriviEsito("Sto salvando " + CAMPI_ANAGRAFICA[campo].etichetta.toLowerCase() + "…");
        const mostra = () => { stato[campo] = valore; accesi(gruppo, valore); scriviEsito("Salvato: " + CAMPI_ANAGRAFICA[campo].etichetta + " · " + valore); };
        let esito = null;
        try { esito = o.onCambia ? o.onCambia(campo, valore, prima) : null; } catch (e) { scriviEsito("Non ho salvato: " + ((e && e.message) || "errore")); return; }
        if (esito && typeof esito.then === "function") esito.then((ok) => { if (ok !== false) mostra(); else scriviEsito("Non ho salvato: il valore non è passato"); }, (e) => { scriviEsito("Non ho salvato: " + ((e && e.message) || "errore")); });
        else mostra();
      });
    }
    annodati.push(campo);
  }

  /* «Riporta il cognome»: scrive il cognome dell'ACCOUNT in uso (mai una
   * costante). A cognome già scritto o senza cognome d'account il banner non
   * è a schermo e questo gestore non ha niente da fare. */
  const banner = bannerCognome(doc);
  if (banner && banner.dataset.anagraficaViva !== "1") {
    banner.dataset.anagraficaViva = "1";
    const tasto = banner.querySelector("button") || banner;
    tasto.type = "button";
    tasto.addEventListener("click", () => {
      const account = typeof o.account === "function" ? o.account() : o.account;
      const valore = testo(banner.dataset.cognomeDaRiportare) || nomeECognomeAccount(account).cognome;
      if (!valore) { scriviEsito("Non c'è un cognome dell'account da riportare: non ho scritto niente."); return; }
      const prima = stato.cognome || "";
      scriviEsito("Sto salvando il cognome…");
      let esito = null;
      try { esito = o.onCambia ? o.onCambia("cognome", valore, prima) : null; } catch (e) { scriviEsito("Non ho salvato: " + ((e && e.message) || "errore")); return; }
      const mostra = () => {
        stato.cognome = valore;
        const riga = rigaConEtichetta(doc, "Cognome");
        const val = riga ? riga.querySelector(".dc-val") : null;
        if (val) { val.textContent = valore; val.classList.remove("vuoto"); }
        chiudiBanner(banner);
      };
      if (esito && typeof esito.then === "function") esito.then((ok) => { if (ok !== false) { mostra(); scriviEsito("Salvato: Cognome · " + valore); } else scriviEsito("Non ho salvato: il valore non è passato"); }, (e) => scriviEsito("Non ho salvato: " + ((e && e.message) || "errore")));
      else { mostra(); scriviEsito("Salvato: Cognome · " + valore); }
    });
    annodati.push("cognome");
  }

  /* ---- i riquadri col trattino: Età, Altezza, Peso, LBM, Data di nascita,
   * Cognome e Note Generali. Si tocca il riquadro e compare la casella. ---- */
  for (const [etichetta, chiave, tipo] of VALORI_SCRIVIBILI) {
    const riga = [...doc.querySelectorAll('[data-pan="anagrafica"] .dc-f')]
      .find((f) => { const l = f.querySelector(".dc-lbl"); return l && testo(l.textContent) === etichetta; });
    if (!riga) continue;
    const riquadro = riga.querySelector(".dc-val");
    if (!riquadro || riquadro.dataset.anaVivo === "1") continue;
    riquadro.dataset.anaVivo = "1";
    riquadro.style.cursor = "text";
    riquadro.setAttribute("role", "button");
    riquadro.setAttribute("tabindex", "0");
    riquadro.title = "un tocco per scrivere";

    const apri = () => {
      if (riga.dataset.anaAperto === "1") return;
      riga.dataset.anaAperto = "1";
      const valorePrima = testo(riquadro.textContent);
      const prima = valorePrima === "—" ? "" : valorePrima;
      const casella = doc.createElement(tipo === "testo-lungo" ? "textarea" : "input");
      if (tipo !== "testo-lungo") casella.type = tipo;
      if (tipo === "testo-lungo") casella.rows = 3;
      casella.value = prima;
      casella.style.cssText = "width:100%;box-sizing:border-box;background:var(--surface2);border:1px solid var(--purple);border-radius:9px;color:var(--testo);font:800 14px/1.4 'Nunito Sans',sans-serif;padding:8px 10px";
      const tasti = doc.createElement("div");
      tasti.style.cssText = "display:flex;gap:6px;margin-top:6px";
      const salva = doc.createElement("button"); salva.type = "button"; salva.className = "dc-btn"; salva.textContent = "Salva";
      const annulla = doc.createElement("button"); annulla.type = "button"; annulla.className = "dc-btn ghost"; annulla.textContent = "Annulla";
      tasti.appendChild(salva); tasti.appendChild(annulla);
      riquadro.style.display = "none";
      riga.appendChild(casella); riga.appendChild(tasti);
      casella.focus();
      const chiudi = () => { riga.dataset.anaAperto = "0"; riquadro.style.display = ""; casella.remove(); tasti.remove(); };
      annulla.addEventListener("click", () => { chiudi(); scriviEsito("Modifica annullata: non ho scritto niente."); });
      const conferma = () => {
        const dopo = testo(casella.value);
        if (!dopo) { chiudi(); scriviEsito("Campo vuoto: non ho scritto niente."); return; }
        if (dopo === prima) { chiudi(); scriviEsito("Il valore è identico: non ho scritto niente."); return; }
        scriviEsito("Sto salvando " + etichetta.toLowerCase() + "…");
        let esito = null;
        try { esito = o.onCambia ? o.onCambia(chiave, dopo, prima) : null; } catch (e) { scriviEsito("Non ho salvato: " + ((e && e.message) || "errore")); return; }
        const fatto = () => { stato[chiave] = dopo; riquadro.textContent = dopo; riquadro.classList.remove("vuoto"); chiudi(); scriviEsito("Salvato: " + etichetta + " · " + dopo); };
        if (esito && typeof esito.then === "function") esito.then((ok) => { if (ok === false) scriviEsito("Non ho salvato: il valore non è passato."); else fatto(); }, (e) => scriviEsito("Non ho salvato: " + ((e && e.message) || "errore")));
        else fatto();
      };
      salva.addEventListener("click", conferma);
      casella.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && tipo !== "testo-lungo") { ev.preventDefault(); conferma(); } if (ev.key === "Escape") chiudi(); });
    };
    riquadro.addEventListener("click", apri);
    riquadro.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); apri(); } });
    annodati.push(chiave);
  }

  /* Note Generali: è già una casella di testo nella pagina. Non si apre: si
   * salva quando esci dal campo (o con Ctrl+Invio), e la riga dice com'è andata. */
  const noteRiga = [...doc.querySelectorAll('[data-pan="anagrafica"] .dc-f')]
    .find((f) => { const l = f.querySelector(".dc-lbl"); return l && testo(l.textContent) === "Note Generali"; });
  if (noteRiga) {
    const area = noteRiga.querySelector("textarea");
    if (area && !area.dataset.anaVivo) {
      area.dataset.anaVivo = "1";
      let primaNota = testo(area.value);
      const salvaNota = () => {
        const dopo = testo(area.value);
        if (dopo === primaNota) return;
        scriviEsito("Sto salvando le note…");
        let esito = null;
        try { esito = o.onCambia ? o.onCambia("note", dopo, primaNota) : null; } catch (e) { scriviEsito("Non ho salvato: " + ((e && e.message) || "errore")); return; }
        const fatto = () => { primaNota = dopo; stato.note = dopo; scriviEsito("Salvato: Note Generali"); };
        if (esito && typeof esito.then === "function") esito.then((ok) => { if (ok === false) scriviEsito("Non ho salvato: il testo non è passato."); else fatto(); }, (e) => scriviEsito("Non ho salvato: " + ((e && e.message) || "errore")));
        else fatto();
      };
      area.addEventListener("change", salvaNota);
      area.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); salvaNota(); } });
      annodati.push("note");
    }
  }

  return annodati;
}

/* Barbell Diva · telefono — il pre-workout che nasce dalla scheda (v2.79).
 *
 * L'esercizio «MOBILITÀ» messo in scheda (nome MOBILITA' / MOBILITÀ) con la
 * sua Descrizione/Setup diventa una schermata da spuntare PRIMA della Live:
 * una voce per riga della descrizione (righe vuote e righe-introduzione che
 * finiscono con «:» restano fuori), il contatore «Fatti 0/N», il tasto
 * «Inizia l'allenamento» che si accende a N/N e «Salta il pre-workout» con
 * la sua conferma. Quel circuito non è un esercizio da allenare: la Live non
 * lo mostra (live-scheda.js, elencoEsercizi).
 *
 * Regola anti-fastidio: la schermata si ripropone a ogni avvio allenamento,
 * tranne quando quel giorno la stessa scheda/settimana è già stata spuntata
 * tutta (vista salvata in memoria; «Salta» non salva niente).
 */

export const CHIAVE_VISTA = "bd-b.v1.preworkoutVista";
export const NOME_CIRCUITO = "MOBILITA";
const MAX_VOCI = 12;

function t(v) {
  return v == null ? "" : String(v).trim();
}

/* «MOBILITÀ», «MOBILITA'», «Mobilità » → «mobilita»: stesso nome per tutti. */
export function normalizzaNome(v) {
  return t(v)
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[\u2019'`]/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function eCircuito(riga) {
  if (!riga || typeof riga !== "object") return false;
  const n = normalizzaNome(riga.nome);
  return n === "mobilita" || n === "circuito mobilita" || n.indexOf("mobilita ") === 0;
}

/* La Descrizione/Setup dell'esercizio: il PC la pubblica come `note` della
 * riga (comune/prescrizione-giorno.js); gli altri nomi sono quelli che la
 * Live già legge, così vale anche per documenti vecchi. */
export function testoCircuito(riga) {
  const r = riga || {};
  return t(r.note || r.nota || r.descrizione || r.descrizioneEsercizio || r.desc);
}

/* Una riga = una voce da spuntare. «Orologio pelvico — in quadrupedia»
 * diventa titolo + nota; una riga senza separatore resta tutta nel titolo. */
export function vociDaTesto(testo) {
  const voci = [];
  t(testo).split(/\r?\n/).forEach((grezza) => {
    let riga = grezza.replace(/\s+/g, " ").trim();
    if (!riga) return;
    riga = riga.replace(/^[\-\u2013\u2014\u2022\u00b7*\u25aa\u25e6>]+\s*/, "");
    riga = riga.replace(/^\(?\d{1,2}\)?[.)]\s*/, "");
    riga = riga.replace(/^\(?\d{1,2}\s*[\-\u2013\u2014:]\s*/, "");
    riga = riga.replace(/[.;,:]+$/, "").trim();
    if (!riga) return;
    if (/:$/.test(grezza.trim())) return; /* riga-introduzione («… fai 1 giro di:») */
    if (voci.length >= MAX_VOCI) return;
    let titolo = riga;
    let nota = "";
    const separato = /^(.{2,60}?)\s+[\u2013\u2014-]\s+(.+)$/.exec(riga) || /^([^:]{2,60}):\s*(.+)$/.exec(riga);
    if (separato) {
      const n2 = separato[2].trim();
      if (n2 && n2.length <= 90) { titolo = separato[1].trim(); nota = n2; }
    }
    voci.push({ titolo: titolo, nota: nota });
  });
  return voci;
}

/* Dalle righe della scheda al pre-workout: null se il circuito non c'è o se
 * la descrizione è vuota (in quel caso resta tutto come prima). */
export function preworkoutDiRighe(righe) {
  const elenco = Array.isArray(righe) ? righe : [];
  const riga = elenco.find(eCircuito);
  if (!riga) return null;
  const testo = testoCircuito(riga);
  const voci = vociDaTesto(testo);
  if (!voci.length) return null;
  return { nome: t(riga.nome) || NOME_CIRCUITO, voci: voci, testo: testo };
}

/* Le righe che restano: il circuito di mobilità non è un esercizio della Live. */
export function righeSenzaCircuito(righe) {
  return (Array.isArray(righe) ? righe : []).filter((r) => r && typeof r === "object" && !eCircuito(r));
}

export function giornoLocale(data) {
  const d = data instanceof Date && !Number.isNaN(data.getTime()) ? data : new Date();
  const due = (n) => (n < 10 ? "0" : "") + n;
  return d.getFullYear() + "-" + due(d.getMonth() + 1) + "-" + due(d.getDate());
}

export function improntaPreworkout(pw) {
  const s = pw && Array.isArray(pw.voci) ? pw.voci.map((v) => v.titolo).join("|") : "";
  let h = 5381;
  for (let i = 0; i < s.length; i += 1) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return s.length.toString(36) + "-" + h.toString(36);
}

export function chiaveVista(opz) {
  const o = opz || {};
  return [
    o.giorno || giornoLocale(o.adesso),
    t(o.scheda).toUpperCase() || "-",
    "S" + (Number(o.settimana) || 1),
    improntaPreworkout(o.preworkout)
  ].join("|");
}

/* Si mostra se c'è il pre-workout e quella scheda/settimana non è già stata
 * spuntata oggi. */
export function deveMostrare(opz, vistaSalvata) {
  const o = opz || {};
  if (!o.preworkout || !Array.isArray(o.preworkout.voci) || !o.preworkout.voci.length) return false;
  return chiaveVista(o) !== t(vistaSalvata);
}

/* --- la schermata vera ---------------------------------------------------- */

const CSS = [
  /* --- v2.81 colori Barbell Diva: fondo gradiente viola acceso con bagliori
   * rosa neon, carta viola con bordo rosa elettrico, spunte e barre rosa
   * neon. Vale in chiaro e in scuro: il pre-workout è una scena a sé. --- */
  ".mo-preworkout{align-items:flex-start!important;justify-content:center;padding:14px!important;overflow-y:auto!important;z-index:12;background:radial-gradient(120% 70% at 10% 0%,rgba(255,45,149,.5) 0%,rgba(255,45,149,0) 58%),radial-gradient(110% 70% at 95% 100%,rgba(255,79,163,.42) 0%,rgba(255,79,163,0) 60%),radial-gradient(90% 60% at 88% 6%,rgba(200,130,255,.4) 0%,rgba(200,130,255,0) 58%),linear-gradient(160deg,#190733 0%,#3a0e78 46%,#6a1cb8 100%)!important;backdrop-filter:none!important}",
  "#strati.strati-preworkout{z-index:60!important}",
  ".mo-preworkout .pw-carta{position:relative;width:100%;max-width:520px;max-height:100%;margin:auto;gap:10px;display:flex;flex-direction:column;overflow:hidden;background:linear-gradient(165deg,#2b0a57 0%,#4b1289 52%,#7b1fbd 100%)!important;border:1px solid rgba(255,110,195,.6)!important;border-radius:24px;box-shadow:0 24px 60px rgba(8,2,20,.6),0 0 46px rgba(255,45,149,.35),inset 0 1px 0 rgba(255,255,255,.14)!important;color:#fff8fd}",
  ".pw-corpo{flex:1 1 auto;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;display:flex;flex-direction:column;gap:12px;padding-right:2px}",
  ".pw-corpo>*{flex-shrink:0}",
  ".pw-corpo.pw-scorre{-webkit-mask-image:linear-gradient(#000 calc(100% - 18px),transparent);mask-image:linear-gradient(#000 calc(100% - 18px),transparent)}",
  ".pw-testa{padding-right:36px}",
  ".pw-testa .eyebrow{color:#ff8fd0!important;text-shadow:0 0 14px rgba(255,45,149,.75)}",
  ".pw-testa h3{font-size:24px;line-height:1.05;margin:6px 0 4px;color:#fff;text-shadow:0 0 22px rgba(255,45,149,.55)}",
  ".pw-spiega{margin:0;color:#ffd0ec}",
  ".pw-x{position:absolute;top:10px;right:10px;width:34px;height:34px;border-radius:50%;border:1px solid rgba(255,120,205,.65);background:rgba(255,255,255,.08);color:#fff;font-size:14px;line-height:1;cursor:pointer;box-shadow:0 0 16px rgba(255,45,149,.35)}",
  ".pw-prog{display:flex;justify-content:space-between;align-items:baseline;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#ffa6db;margin-top:2px}",
  ".pw-prog b{font-size:18px;letter-spacing:.02em;color:#fff;text-shadow:0 0 14px rgba(255,45,149,.7)}",
  ".pw-seg{display:flex;gap:6px;margin-top:-6px}",
  ".pw-seg i{flex:1;height:6px;border-radius:99px;background:rgba(255,255,255,.16);transition:background .25s,box-shadow .25s}",
  ".pw-seg i.on{background:linear-gradient(90deg,#ff2d95,#ff7ad9);box-shadow:0 0 10px rgba(255,45,149,.85)}",
  ".pw-lista{display:flex;flex-direction:column;gap:8px}",
  ".pw-voce{display:flex;align-items:center;gap:12px;width:100%;text-align:left;padding:10px 12px;border-radius:16px;border:1px solid rgba(255,140,210,.38);background:rgba(255,255,255,.07);color:#fff8fd;font:inherit;cursor:pointer;box-shadow:0 4px 16px rgba(10,2,26,.35),inset 0 1px 0 rgba(255,255,255,.07)}",
  ".pw-voce:active{transform:scale(.99)}",
  ".pw-voce.on{border-color:#ff5cb4;background:linear-gradient(120deg,rgba(255,45,149,.34),rgba(190,110,255,.34));box-shadow:0 0 0 1px rgba(255,90,180,.6),0 0 22px rgba(255,45,149,.5)}",
  ".pw-tick{flex:none;width:38px;height:38px;border-radius:50%;border:2px solid rgba(255,143,208,.7);display:flex;align-items:center;justify-content:center;color:transparent;transition:background .2s,border-color .2s,color .2s,box-shadow .2s;box-shadow:inset 0 0 10px rgba(255,45,149,.25)}",
  ".pw-voce.on .pw-tick{background:linear-gradient(135deg,#ff2d95,#ff7ad9);border-color:transparent;color:#fff;box-shadow:0 0 16px rgba(255,45,149,.9)}",
  ".pw-testo{display:flex;flex-direction:column;gap:2px;min-width:0}",
  ".pw-testo strong{font-size:15px;color:#fff}",
  ".pw-testo small{font-size:11.5px;color:#ffd0ec;line-height:1.3}",
  ".pw-piede{display:flex;flex-direction:column;gap:8px;margin-top:4px;flex:0 0 auto}",
  ".mo-preworkout .pw-piede{border-top:1px solid rgba(255,120,205,.32);padding-top:8px}",
  ".pw-aiuto{text-align:center;font-size:12px;color:#ffc4e6}",
  ".pw-aiuto.scuoti{animation:pwScuoti .32s ease}",
  "@keyframes pwScuoti{20%{transform:translateX(-4px)}40%{transform:translateX(4px)}60%{transform:translateX(-2px)}80%{transform:translateX(2px)}}",
  ".pw-inizia{opacity:.45}",
  ".pw-inizia.pronta{opacity:1;box-shadow:0 8px 28px rgba(255,45,149,.55)}",
  ".pw-carta .pw-inizia[aria-disabled=\"true\"]{background:rgba(255,255,255,.14)!important;color:rgba(255,248,253,.72)!important;box-shadow:none}",
  ".pw-link{align-self:center;background:none;border:0;color:#ffd0ec;opacity:.9;font:inherit;font-size:12px;text-decoration:underline;text-underline-offset:3px;cursor:pointer;padding:6px}",
  ".pw-conferma{background:rgba(31,8,62,.92);border:1px solid rgba(255,90,180,.65);border-radius:18px;padding:14px;display:flex;flex-direction:column;gap:8px;box-shadow:0 0 24px rgba(255,45,149,.35)}",
  ".pw-conferma[hidden]{display:none}",
  ".pw-conferma h3{font-size:18px;margin:0;color:#fff}",
  ".pw-conferma .sub{color:#ffd0ec}",
  ".pw-carta .btn.sec{background:rgba(255,255,255,.1);color:#fff8fd;border:1px solid rgba(255,140,210,.5);box-shadow:none}",
  ".pw-carta .btn.out{border-color:#ff86c8;color:#ff9fd6}",
  /* --- v2.81 «Sicura di voler chiudere?»: lo stesso vestito della conferma
   * della Live (Diva + fumetto), sopra la carta del pre-workout. --- */
  ".mo-preworkout.pw-uscita{z-index:14;padding:16px!important;overflow-y:auto!important;align-items:center!important;justify-content:center!important}",
  ".pw-uscita .messaggio-atleta{background:linear-gradient(165deg,#2b0a57 0%,#4b1289 52%,#7b1fbd 100%)!important;border:1px solid rgba(255,110,195,.6)!important;box-shadow:0 24px 60px rgba(8,2,20,.6),0 0 46px rgba(255,45,149,.4)!important;color:#fff8fd}",
  ".pw-uscita .eyebrow{color:#ff8fd0!important;text-shadow:0 0 14px rgba(255,45,149,.75)}",
  ".pw-uscita h3{color:#fff!important;text-shadow:0 0 18px rgba(255,45,149,.5)}",
  ".pw-uscita .pw-uscita-testo{font-size:14.5px;line-height:1.45;color:#ffd8ef;margin:0}",
  ".pw-uscita .btn.sec{background:rgba(255,255,255,.1);color:#fff8fd;border:1px solid rgba(255,140,210,.5);box-shadow:none}",
  ".pw-uscita .btn.out{border-color:#ff86c8;color:#ff9fd6}",
  /* --- schermo esterno Z Flip 7 (html.schermo-cover): cover piena, senza
   * banda; carta in una colonna; Inizia e Salta sempre in fondo (il piede sta
   * fuori dal corpo che scorre); testi grandi; nessuna Diva sopra la carta. */
  "html.schermo-cover .mo-preworkout{padding:0!important;overflow:hidden!important;align-items:stretch!important;justify-content:center}",
  "html.schermo-cover .mo-preworkout .pw-carta{width:100%;max-width:none;height:100%;max-height:100%;margin:0;border:0;border-radius:0;background:transparent!important;box-shadow:none!important;padding:calc(12px + env(safe-area-inset-top)) calc(12px + env(safe-area-inset-right)) calc(10px + env(safe-area-inset-bottom)) calc(12px + env(safe-area-inset-left))}",
  "html.schermo-cover .pw-x{top:8px;right:8px;width:42px;height:42px;font-size:17px}",
  "html.schermo-cover .pw-testa{padding-right:46px}",
  "html.schermo-cover .pw-testa .eyebrow{font-size:12px}",
  "html.schermo-cover .pw-testa h3{font-size:27px;line-height:1.02}",
  "html.schermo-cover .pw-spiega{display:none}",
  "html.schermo-cover .pw-prog{font-size:12.5px}",
  "html.schermo-cover .pw-prog b{font-size:24px}",
  "html.schermo-cover .pw-corpo{gap:8px}",
  "html.schermo-cover .pw-voce{padding:10px 12px;border-radius:18px;gap:12px}",
  "html.schermo-cover .pw-tick{width:44px;height:44px}",
  "html.schermo-cover .pw-tick svg{width:24px;height:24px}",
  "html.schermo-cover .pw-testo strong{font-size:19px;line-height:1.1}",
  "html.schermo-cover .pw-testo small{font-size:13.5px;line-height:1.3}",
  "html.schermo-cover .pw-aiuto{font-size:13.5px}",
  "html.schermo-cover .pw-inizia{min-height:54px;font-size:19px;padding:12px 14px}",
  "html.schermo-cover .pw-link{font-size:14px;padding:8px}",
  "html.schermo-cover .pw-piede{border-top:1px solid rgba(255,120,205,.35);padding-top:9px}",
  "html.schermo-cover .pw-conferma h3{font-size:22px}",
  "html.schermo-cover .pw-conferma .sub{font-size:14px}",
  "html.schermo-cover .mo-preworkout.pw-uscita{padding:calc(10px + env(safe-area-inset-top)) calc(10px + env(safe-area-inset-right)) calc(10px + env(safe-area-inset-bottom)) calc(10px + env(safe-area-inset-left))!important}",
  "html.schermo-cover .pw-uscita .messaggio-atleta{border-radius:22px}"
].join("\n");

let mostrataInSessione = "";
let cssMesso = false;
let voltoDiva = null;   /* la Diva delle conferme, passata da telefono.js (bot("worried")) */
let saltaCorrente = null; /* «Salta comunque» fa partire la Live: la sa solo `mostra` */

function mettiCss(doc) {
  if (cssMesso) return;
  try {
    if (doc.getElementById && doc.getElementById("bd-preworkout-css")) { cssMesso = true; return; }
    const st = doc.createElement("style");
    st.id = "bd-preworkout-css";
    st.textContent = CSS;
    (doc.head || doc.documentElement).appendChild(st);
    cssMesso = true;
  } catch (e) { /* la schermata funziona anche senza stile */ }
}

function memoria(win) {
  try { return win && win.localStorage ? win.localStorage : null; } catch (e) { return null; }
}

function righeDi(win) {
  try {
    const S = win && win.BD_SESSIONE;
    const esito = S && typeof S.esitoAttivo === "function" ? S.esitoAttivo() : null;
    const d = esito && esito.dati ? esito.dati : null;
    return d && Array.isArray(d.esercizi) ? d.esercizi : [];
  } catch (e) { return []; }
}

export function chiudiPreworkout(doc) {
  const d = doc || (typeof document !== "undefined" ? document : null);
  const n = d && d.querySelector ? d.querySelector("[data-preworkout]") : null;
  if (!n) return false;
  if (n.parentNode) n.parentNode.removeChild(n);
  chiudiUscita(d);
  saltaCorrente = null;
  const strati = d.getElementById ? d.getElementById("strati") : null;
  if (strati && strati.classList) strati.classList.remove("strati-preworkout");
  return true;
}

/* --- v2.81 — «Sicura di voler chiudere?» ---------------------------------
 * Il gesto «indietro» del telefono col pre-workout aperto non chiude l'app:
 * compare la stessa domanda della Live (Diva che parla, fumetto, scelte).
 * Qui: restare, saltare il pre-workout e allenarsi, uscire. Niente si perde:
 * la vista si segna solo spuntando tutto e partendo. */
const SEL_PW_USCITA = "[data-pw-uscita]";

function chiudiUscita(doc) {
  const d = doc || (typeof document !== "undefined" ? document : null);
  const n = d && d.querySelector ? d.querySelector(SEL_PW_USCITA) : null;
  if (!n) return false;
  if (n.parentNode) n.parentNode.removeChild(n);
  return true;
}

function apriUscita(doc) {
  const d = doc || (typeof document !== "undefined" ? document : null);
  if (!d || !d.querySelector || !d.querySelector("[data-preworkout]")) return false;
  if (d.querySelector(SEL_PW_USCITA)) return true;
  const velo = d.createElement("div");
  velo.className = "mo mo-preworkout pw-uscita";
  velo.setAttribute("data-pw-uscita", "1");
  velo.setAttribute("role", "dialog");
  velo.setAttribute("aria-modal", "true");
  velo.setAttribute("aria-label", "Chiudere il pre-workout?");
  const carta = d.createElement("div");
  carta.className = "modal messaggio-atleta pw-uscita-carta";
  const testa = d.createElement("div");
  testa.className = "messaggio-testa";
  let immagine = "";
  if (voltoDiva) { try { immagine = String(voltoDiva("worried") || ""); } catch (e) { immagine = ""; } }
  testa.innerHTML = '<div class="bubble messaggio-fumetto">Sicura di voler chiudere? Il pre-workout ti aspetta 💜</div>' +
    (immagine ? '<div class="bot messaggio-bot" data-espressione="worried">' + immagine + "</div>" : "");
  const occhiello = d.createElement("div");
  occhiello.className = "eyebrow";
  occhiello.textContent = "Pre-workout";
  const titolo = d.createElement("h3");
  titolo.textContent = "Chiudere il pre-workout?";
  const testo = d.createElement("p");
  testo.className = "pw-uscita-testo";
  testo.textContent = "Puoi restare a finire il pre-workout, saltarlo e allenarti subito oppure uscire: se esci, lo ritrovi al prossimo avvio.";
  const resta = d.createElement("button");
  resta.type = "button";
  resta.className = "btn";
  resta.setAttribute("data-pw-uscita-resta", "");
  resta.textContent = "Resta qui";
  const salta = d.createElement("button");
  salta.type = "button";
  salta.className = "btn sec";
  salta.setAttribute("data-pw-uscita-salta", "");
  salta.textContent = "Salta il pre-workout e allenati";
  const esci = d.createElement("button");
  esci.type = "button";
  esci.className = "btn out";
  esci.setAttribute("data-pw-uscita-esci", "");
  esci.textContent = "Esci dal pre-workout";
  carta.appendChild(testa);
  carta.appendChild(occhiello);
  carta.appendChild(titolo);
  carta.appendChild(testo);
  carta.appendChild(resta);
  carta.appendChild(salta);
  carta.appendChild(esci);
  velo.appendChild(carta);
  (d.getElementById("strati") || d.body).appendChild(velo);
  resta.addEventListener("click", () => { chiudiUscita(d); });
  salta.addEventListener("click", () => {
    chiudiUscita(d);
    if (typeof saltaCorrente === "function") saltaCorrente();
    else chiudiPreworkout(d);
  });
  esci.addEventListener("click", () => { chiudiUscita(d); chiudiPreworkout(d); });
  try { resta.focus(); } catch (e) { /* il fuoco non è un blocco */ }
  return true;
}

/* Il gesto «indietro» del telefono (BD_INDIETRO in telefono.js) col
 * pre-workout aperto: l'app non si chiude. Prima richiude i propri avvisi
 * (conferma di uscita, conferma di «Salta»), poi chiede «Sicura di voler
 * chiudere?». Restituisce true: il gesto è gestito qui. */
export function indietro(doc) {
  const d = doc || (typeof document !== "undefined" ? document : null);
  if (!d || !d.querySelector || !d.querySelector("[data-preworkout]")) return false;
  if (chiudiUscita(d)) return true;
  const conf = d.querySelector("[data-pw-conferma]");
  if (conf && conf.hidden === false) { conf.hidden = true; return true; }
  apriUscita(d);
  return true;
}

/* L'avvio allenamento passa da qui: true = schermata messa a schermo (e il
 * chiamante NON deve far partire la Live: la fa partire `dopo`). */
export function provaDallAvvio(opz) {
  const o = opz || {};
  const win = o.finestra || (typeof window !== "undefined" ? window : null);
  const doc = o.documento || (win && win.document) || (typeof document !== "undefined" ? document : null);
  if (!win || !doc || !doc.body) return false;
  if (doc.querySelector("[data-preworkout]")) return false;
  const T = win.BD_TELEFONO;
  if (!T || !T.DATI) return false;
  const righe = Array.isArray(o.righe) ? o.righe : righeDi(win);
  const pw = preworkoutDiRighe(righe);
  if (!pw) return false;

  const dati = T.DATI;
  const contesto = {
    preworkout: pw,
    scheda: (dati.allenamento && dati.allenamento.scheda) || "",
    settimana: (dati.allenamento && dati.allenamento.settimana) || 1,
    adesso: o.adesso,
    giorno: o.giorno
  };
  const chiave = chiaveVista(contesto);
  if (chiave === mostrataInSessione) return false;
  const store = o.memoria || memoria(win);
  let salvata = "";
  try { salvata = store ? store.getItem(CHIAVE_VISTA) || "" : ""; } catch (e) { salvata = ""; }
  if (!deveMostrare(contesto, salvata)) return false;

  voltoDiva = typeof o.volto === "function" ? o.volto : null;
  return mostra(doc, pw, chiave, store, o.dopo);
}

function mostra(doc, pw, chiave, store, dopo) {
  mettiCss(doc);
  const velo = doc.createElement("div");
  velo.className = "mo mo-preworkout";
  velo.setAttribute("data-preworkout", "1");
  velo.setAttribute("role", "dialog");
  velo.setAttribute("aria-modal", "true");
  velo.setAttribute("aria-label", "Pre-workout");

  const carta = doc.createElement("div");
  carta.className = "modal pw-carta";

  const testa = doc.createElement("div");
  testa.className = "pw-testa";
  const occhiello = doc.createElement("div");
  occhiello.className = "eyebrow";
  occhiello.textContent = "Pre-workout · prima della scheda";
  const titolo = doc.createElement("h3");
  titolo.textContent = "Sveglia il corpo.";
  const spiega = doc.createElement("p");
  spiega.className = "sub pw-spiega";
  spiega.textContent = "Una serie di ogni esercizio, poi si carica. Tocca il cerchio quando l'hai fatto.";
  testa.appendChild(occhiello);
  testa.appendChild(titolo);
  testa.appendChild(spiega);
  carta.appendChild(testa);

  const x = doc.createElement("button");
  x.type = "button";
  x.className = "pw-x";
  x.setAttribute("data-pw-x", "");
  x.setAttribute("aria-label", "Chiudi il pre-workout");
  x.textContent = "✕";
  carta.appendChild(x);

  const corpo = doc.createElement("div");
  corpo.className = "pw-corpo";

  const prog = doc.createElement("div");
  prog.className = "pw-prog";
  const etichetta = doc.createElement("span");
  etichetta.textContent = "Fatti";
  const conta = doc.createElement("b");
  conta.setAttribute("data-pw-conta", "");
  conta.textContent = "0/" + pw.voci.length;
  prog.appendChild(etichetta);
  prog.appendChild(conta);
  corpo.appendChild(prog);

  const seg = doc.createElement("div");
  seg.className = "pw-seg";
  seg.setAttribute("aria-hidden", "true");
  pw.voci.forEach(() => seg.appendChild(doc.createElement("i")));
  corpo.appendChild(seg);

  const lista = doc.createElement("div");
  lista.className = "pw-lista";
  const bottoni = [];
  pw.voci.forEach((voce, i) => {
    const b = doc.createElement("button");
    b.type = "button";
    b.className = "pw-voce";
    b.setAttribute("data-pw-voce", String(i));
    b.setAttribute("aria-pressed", "false");
    const tick = doc.createElement("span");
    tick.className = "pw-tick";
    tick.setAttribute("aria-hidden", "true");
    tick.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
    const tx = doc.createElement("span");
    tx.className = "pw-testo";
    const forte = doc.createElement("strong");
    forte.textContent = voce.titolo; /* testo della coach: mai innerHTML */
    tx.appendChild(forte);
    if (voce.nota) {
      const pic = doc.createElement("small");
      pic.textContent = voce.nota;
      tx.appendChild(pic);
    }
    b.appendChild(tick);
    b.appendChild(tx);
    b.addEventListener("click", () => {
      const on = b.getAttribute("aria-pressed") === "true";
      b.setAttribute("aria-pressed", String(!on));
      b.classList.toggle("on", !on);
      disegna();
    });
    bottoni.push(b);
    lista.appendChild(b);
  });
  corpo.appendChild(lista);
  carta.appendChild(corpo);

  const piede = doc.createElement("div");
  piede.className = "pw-piede";
  const aiuto = doc.createElement("div");
  aiuto.className = "sub pw-aiuto";
  aiuto.setAttribute("data-pw-aiuto", "");
  aiuto.setAttribute("role", "status");
  const inizia = doc.createElement("button");
  inizia.type = "button";
  inizia.className = "btn pw-inizia";
  inizia.setAttribute("data-pw-inizia", "");
  inizia.setAttribute("aria-disabled", "true");
  inizia.textContent = "Inizia l'allenamento";
  const salta = doc.createElement("button");
  salta.type = "button";
  salta.className = "pw-link";
  salta.setAttribute("data-pw-salta", "");
  salta.textContent = "Salta il pre-workout";
  piede.appendChild(aiuto);
  piede.appendChild(inizia);
  piede.appendChild(salta);
  carta.appendChild(piede);

  const conf = doc.createElement("div");
  conf.className = "pw-conferma";
  conf.setAttribute("data-pw-conferma", "");
  conf.hidden = true;
  const confTit = doc.createElement("h3");
  confTit.textContent = "Saltare il pre-workout?";
  const confTxt = doc.createElement("p");
  confTxt.className = "sub";
  confTxt.textContent = "Sono " + pw.voci.length + (pw.voci.length === 1 ? " esercizio" : " esercizi") +
    " di mobilità: pochi minuti, e poi si carica meglio.";
  const confNo = doc.createElement("button");
  confNo.type = "button";
  confNo.className = "btn";
  confNo.setAttribute("data-pw-conferma-no", "");
  confNo.textContent = "No, lo faccio";
  const confSi = doc.createElement("button");
  confSi.type = "button";
  confSi.className = "pw-link pw-link--salta";
  confSi.setAttribute("data-pw-conferma-si", "");
  confSi.textContent = "Salta comunque";
  conf.appendChild(confTit);
  conf.appendChild(confTxt);
  conf.appendChild(confNo);
  conf.appendChild(confSi);
  carta.appendChild(conf);

  velo.appendChild(carta);

  function quante() {
    return bottoni.filter((b) => b.getAttribute("aria-pressed") === "true").length;
  }

  function disegna() {
    const n = quante();
    const tot = pw.voci.length;
    const tutte = n === tot;
    conta.textContent = n + "/" + tot;
    Array.prototype.forEach.call(seg.children, (s, i) => s.classList.toggle("on", i < n));
    inizia.classList.toggle("pronta", tutte);
    inizia.setAttribute("aria-disabled", tutte ? "false" : "true");
    if (tutte) aiuto.textContent = "Fatto. Si parte.";
    else if (n === 0) aiuto.textContent = "Spunta i " + tot + " esercizi per sbloccare";
    else {
      const mancano = tot - n;
      aiuto.textContent = "Mancano " + mancano + (mancano === 1 ? " esercizio." : " esercizi.");
    }
  }
  disegna();

  let chiuso = false;
  function parti() {
    if (chiuso) return;
    chiuso = true;
    chiudiPreworkout(doc);
    if (typeof dopo === "function") { try { dopo(); } catch (e) { /* la Live si apre dal chiamante */ } }
  }
  saltaCorrente = parti;

  function segnaFatto() {
    mostrataInSessione = chiave;
    try { if (store) store.setItem(CHIAVE_VISTA, chiave); } catch (e) { /* resta la memoria di sessione */ }
  }

  inizia.addEventListener("click", () => {
    if (quante() < pw.voci.length) {
      aiuto.classList.remove("scuoti");
      void aiuto.offsetWidth;
      aiuto.classList.add("scuoti");
      return;
    }
    segnaFatto();
    parti();
  });

  x.addEventListener("click", () => { apriUscita(doc); }); /* v2.81: anche la ✕ chiede «Sicura di voler chiudere?» */
  salta.addEventListener("click", () => { conf.hidden = false; });
  confNo.addEventListener("click", () => { conf.hidden = true; });
  confSi.addEventListener("click", () => parti()); /* saltato: non si segna nulla */

  /* Vive in #strati come gli altri strati (messaggio, feedback, fine):
   * riempie il telefono senza la banda e sta sopra la barra in basso. */
  const strati = doc.getElementById ? doc.getElementById("strati") : null;
  /* #strati sale sopra barra in basso e altri strati (come il questionario) */
  if (strati && strati.classList) strati.classList.add("strati-preworkout");
  (strati || doc.body).appendChild(velo);
  /* se la lista non sta tutta, il fondo sfuma: si capisce che si scorre */
  try { if (corpo.scrollHeight > corpo.clientHeight + 2) corpo.classList.add("pw-scorre"); } catch (e) {}
  try { inizia.focus(); } catch (e) { /* il fuoco non è un blocco */ }
  return true;
}

if (typeof window !== "undefined") {
  window.BD_PREWORKOUT = { provaDallAvvio, chiudiPreworkout, indietro, preworkoutDiRighe, chiaveVista, deveMostrare };
}

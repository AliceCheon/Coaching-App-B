/* desktop/diva-pc.js — la Diva flottante parla lei (passo 67).
 *
 * Fino al passo 66 questa Diva viveva nella carta della Dashboard. Ora vive
 * dove sta sempre: la robottina in basso a destra (#bd-diva), presente in ogni
 * pagina. Qui le si dà una cosa sola per volta, e una sola volta:
 *  - il fumetto: #dv-testo col consiglio principale e la riga delle fonti,
 *    #dv-where col nome della pagina in cui sei;
 *  - il viso: un attributo data-faccia con uno dei sette nomi di
 *    comune/diva-facce.js. Le sette <g> si iniettano qui, dentro
 *    #dv-ava .diva-bot-face: nell'HTML non c'è nessun SVG duplicato.
 *  - la voce: il suonatore di comune/diva-suoni.js, sullo stesso interruttore
 *    (#dv-suono, chiave bd.diva.muto). Nessun secondo interruttore e nessun
 *    suono prima di un gesto.
 *
 * Gli altri due consigli restano nella card della Dashboard (#db-consigli),
 * che ora è solo un elenco: niente robottina, niente fumetto.
 *
 * Da dove vengono i numeri: window.BD_DIVA_DATI (per le prove), altrimenti i
 * dati veri già in pagina — BD_NUMERI, i documenti del telefono, l'archivio
 * Misure (BDM), le pesate (BDPesoB), la settimana (BD_SETTIMANA), lo scheletro
 * in costruzione. I suggerimenti sono divisi TAB PER TAB (comune/
 * diva-tab-suggerimenti.js): se una tab non ha niente da dire il fumetto non
 * compare, e la faccia segue il contesto invece di restare sempre studiosa.
 */

import { iniettaFacce, ETICHETTE_DIVA, ESPRESSIONI_DIVA } from "../comune/diva-facce.js";
import { creaSuonatore } from "../comune/diva-suoni.js";
import { consigli, segnaVisti } from "../comune/diva-consigli.js";
import { suggerimentiDiPagina, espressioneDiPagina, chiavePg } from "../comune/diva-tab-suggerimenti.js";
import { schermateDaDocumenti, storicoCheckin, leggiDettagli } from "../comune/checkin-telefono.js";

const CHIAVE_VISTI = "bd.diva.visti";

/* ---------- dati già in pagina → snapshot della Diva ---------- */

function seduteDaNumeri(numeri) {
  /* Passo 70 — la storia vera: fino a 20 sedute dal PC. Se c'è, vince sul
   * riassunto di `allenamento` (che porta solo l'ultima). */
  const recenti = numeri && numeri.seduteRecenti;
  if (Array.isArray(recenti) && recenti.length) {
    return recenti
      .map(function (s) {
        return s && s.giorno
          ? { giorno: s.giorno, data: s.giorno, codice: s.codice || "", volume: s.volume == null ? null : s.volume }
          : null;
      })
      .filter(Boolean);
  }
  const a = numeri && numeri.allenamento;
  if (!a) return [];
  if (Array.isArray(a)) return a;
  if (Array.isArray(a.sedute)) return a.sedute;
  if (Array.isArray(a.elenco)) return a.elenco;
  const una = a.ultima || a.ultimaSeduta;
  return una && (una.data || una.giorno) ? [una] : [];
}

/** I check-in veri per la Diva: tutti quelli della storia, non solo l'ultimo. */
export function checkinDaNumeri(numeri) {
  const n = numeri || {};
  const storico = Array.isArray(n.storicoCheckin) ? n.storicoCheckin : [];
  if (storico.length) {
    return storico.map(function (c) {
      const v = (c && c.valori) || c || {};
      return {
        giorno: (c && (c.giorno || c.data)) || "",
        valori: { energia: v.energia, sonno: v.sonno, doms: v.doms, stress: v.stress, fame: v.fame, mobilita: v.mobilita }
      };
    });
  }
  /* Senza storia resta il comportamento di prima: l'ultimo check-in, se c'è. */
  if (n.recupero) {
    return [{
      giorno: n.recupero.data || (n.oggi && n.oggi.iso) || "",
      valori: {
        energia: n.recupero.energia,
        sonno: n.recupero.sonno,
        doms: n.recupero.doms,
        stress: n.recupero.stress,
        fame: n.recupero.fame,
        mobilita: n.recupero.mobilita
      }
    }];
  }
  return [];
}

/** Lo snapshot della Diva a partire dai numeri pubblicati dal PC. */
export function snapshotDaNumeri(numeri, adesso) {
  const n = numeri || {};
  const out = { adesso: adesso || new Date(), checkin: checkinDaNumeri(n), sedute: seduteDaNumeri(n) };
  if (n.recupero) {
    out.readiness = n.recupero.readiness != null ? n.recupero.readiness : n.recupero.energia;
  }
  if (n.aderenza && typeof n.aderenza === "object") out.aderenza = n.aderenza;
  return out;
}

/* ---------- i dati veri per i suggerimenti, tab per tab ---------- */

function numero(v) {
  if (v == null || v === "") return null;
  const n = typeof v === "string" ? Number(v.replace(",", ".")) : Number(v);
  return Number.isFinite(n) ? n : null;
}

/* I nomi delle pliche del telefono → nomi del PC (quelli di BDM). */
const PL_PC = Object.freeze({
  tricipite: "tricipite", sottoscapolare: "subscapolare", pettorale: "petto",
  ascellare: "ascella", soprailiaca: "soprailiaca", addome: "addome", coscia: "coscia"
});
/* Circonferenze del telefono → chiavi del PC. */
const CIRC_PC = Object.freeze({
  collo: "collo", spalle: "spalle", torace: "torace",
  braccio_rilassato: "braccioRil", braccio_contratto: "braccioCon",
  avambraccio: "avambraccio", polso: "polso", vita: "vita",
  fianchi: "fianchi", glutei: "glutei", coscia: "coscia",
  radice_coscia_dx: "radiceDx", radice_coscia_sx: "radiceSx",
  caviglia: "caviglia", polpaccio: "polpacci"
});

/* Le misure lette dai documenti del telefono (stessa forma di BDM: circ/pl7).
 * Si usano solo quando l'archivio della page (`BDM`) non le ha ancora. */
export function misureDaDocumenti(elenco) {
  const fuori = [];
  (Array.isArray(elenco) ? elenco : []).forEach(function (d) {
    const dato = (d && d.dato) || d || {};
    const det = leggiDettagli(dato);
    const data = String(dato.data || dato.giorno || (d && d.id) || "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return;
    const pl7 = {};
    if (det.pliche && typeof det.pliche === "object") {
      Object.keys(det.pliche).forEach(function (k) {
        const tgt = PL_PC[String(k).toLowerCase()];
        if (!tgt) return;
        const grezzo = det.pliche[k];
        const lista = (Array.isArray(grezzo) ? grezzo : grezzo == null ? [] : [grezzo])
          .map(numero).filter(function (x) { return x != null && x > 0; });
        if (lista.length) pl7[tgt] = lista;
      });
    }
    const circ = {};
    if (det.circonferenze && typeof det.circonferenze === "object") {
      Object.keys(det.circonferenze).forEach(function (k) {
        const tgt = CIRC_PC[String(k).toLowerCase()];
        const v = numero(det.circonferenze[k]);
        if (tgt && v != null) circ[tgt] = v;
      });
    }
    if (!Object.keys(pl7).length && !Object.keys(circ).length) return;
    fuori.push({ data: data, fonte: "telefono", pl7: pl7, circ: circ,
      peso: det.peso && numero(det.peso.kg) != null ? numero(det.peso.kg) : null });
  });
  return fuori;
}

function checkinFlat(elenco) {
  const visti = Object.create(null);
  return (Array.isArray(elenco) ? elenco : [])
    .map(function (c) {
      if (!c) return null;
      const v = c.valori || c;
      const giorno = String(c.giorno || c.data || "").trim();
      if (!giorno) return null;
      const riga = {
        giorno: giorno,
        energia: numero(v.energia), sonno: numero(v.sonno), doms: numero(v.doms),
        stress: numero(v.stress), fame: numero(v.fame), mobilita: numero(v.mobilita)
      };
      return [riga.energia, riga.sonno, riga.doms, riga.stress, riga.fame, riga.mobilita].some(function (x) { return x != null; }) ? riga : null;
    })
    .filter(function (c) { if (!c || visti[c.giorno]) return false; visti[c.giorno] = true; return true; })
    .sort(function (a, b) { return b.giorno.localeCompare(a.giorno); });
}

/** I dati veri della Diva a partire dai numeri del PC (e dai documenti del telefono). */
export function datiDaNumeri(numeri, adesso, extra) {
  const n = numeri && typeof numeri === "object" ? numeri : {};
  const e = extra || {};
  const documenti = Array.isArray(e.documenti) ? e.documenti : [];
  const schermate = documenti.length ? schermateDaDocumenti(documenti) : null;

  let checkin = [];
  if (Array.isArray(n.storicoCheckin) && n.storicoCheckin.length) checkin = checkinFlat(n.storicoCheckin);
  else if (documenti.length) checkin = checkinFlat(storicoCheckin(documenti, 14));
  else if (n.checkin) checkin = checkinFlat([n.checkin]);

  const sedute = seduteDaNumeri(n);

  let pesate = [];
  if (n.peso && Array.isArray(n.peso.giorni)) {
    pesate = n.peso.giorni.map(function (p) {
      return { data: String((p && (p.data || p.giorno)) || ""), kg: numero(p && p.kg) };
    }).filter(function (p) { return /^\d{4}-\d{2}-\d{2}$/.test(p.data) && p.kg != null; });
  }
  if (!pesate.length && e.peso && Array.isArray(e.peso.pesate)) {
    pesate = e.peso.pesate.map(function (p) {
      return { data: String((p && (p.data || p.giorno)) || ""), kg: numero(p && p.kg) };
    }).filter(function (p) { return /^\d{4}-\d{2}-\d{2}$/.test(p.data) && p.kg != null; });
  }
  pesate.sort(function (a, b) { return a.data.localeCompare(b.data); });

  let sonno = null;
  const salute = n.salute && typeof n.salute === "object" ? n.salute : null;
  const schSonno = schermate && schermate.sonno ? schermate.sonno : null;
  if (salute && numero(salute.oreSonno) != null) {
    sonno = { oreSonno: numero(salute.oreSonno), qualita: numero(salute.qualitaSonno), data: salute.sonnoData || "" };
  } else if (schSonno && numero(schSonno.oreSonno) != null) {
    sonno = { oreSonno: numero(schSonno.oreSonno), qualita: numero(schSonno.qualita), data: schSonno.data || "" };
  }

  const fase = n.faseAlimentazione || (schermate && schermate.faseAlimentazione) || null;
  const macro = n.macro || (schermate && schermate.macro) || null;
  const alimentazione = n.alimentazione || (schermate && schermate.alimentazione) || null;

  const elencoInt = Array.isArray(n.integratori) ? n.integratori
    : (schermate && schermate.integratoriElenco && Array.isArray(schermate.integratoriElenco.voci) ? schermate.integratoriElenco.voci : null);
  const spunteGrezze = n.integratoriSpunte || (schermate && schermate.integratoriSpunte) || null;
  let spunte = null;
  if (spunteGrezze && Array.isArray(spunteGrezze.voci)) {
    spunte = { data: spunteGrezze.data || "", voci: spunteGrezze.voci };
  } else if (Array.isArray(spunteGrezze)) {
    spunte = { data: "", voci: spunteGrezze };
  }

  /* Scelta Alice 23/12: i dolori/limitazioni dichiarati (telefono e
     anamnesi) devono arrivare alla Diva, altrimenti la sua regola sul
     dolore non scatta mai e nessun consiglio parla di riposo/volume. */
  const lim = (schermate && schermate.limitazioni) || n.limitazioniTelefono || null;
  const dolori = [];
  if (lim && typeof lim === "object") {
    (Array.isArray(lim.distretti) ? lim.distretti : []).forEach((d) => { if (d) dolori.push({ distretto: String(d), quando: lim.data || null }); });
    (Array.isArray(lim.voci) ? lim.voci : []).forEach((d) => { if (d) dolori.push({ distretto: String(d), quando: lim.data || null }); });
  }
  /* Dolori un posto solo (23/12): anche le patologie dichiarate in
   * anamnesi dal telefono arrivano alla Diva, non solo le limitazioni. */
  const anamTel = (schermate && schermate.anamnesiTelefono) || n.anamnesiTelefono || null;
  const patologieTel = anamTel && anamTel.risposte ? String(anamTel.risposte.patologie || "").trim() : "";
  if (patologieTel) dolori.push({ distretto: patologieTel, quando: anamTel.data || null });

  return {
    adesso: adesso || new Date(),
    checkin: checkin,
    sedute: sedute,
    dolori: dolori,
    peso: { pesate: pesate },
    obiettivo: (n.atleta && n.atleta.obiettivo) || (n.profiloTelefono && n.profiloTelefono.obiettivo) || "",
    allenamento: n.allenamento || null,
    progresso: Array.isArray(n.progresso) ? n.progresso : [],
    nutrizione: { fase: fase, macro: macro, alimentazione: alimentazione },
    integratori: (elencoInt || spunte) ? { elenco: elencoInt || [], spunte: spunte } : null,
    misure: Array.isArray(e.misure) ? e.misure : [],
    sonno: sonno,
    settimana: e.settimana || null,
    scheletro: e.scheletro || null,
    monitorAnnuale: e.monitorAnnuale || null
  };
}

/** Dati della Diva presi da quello che la pagina ha già in mano. */
export function datiDaFinestra(win, adesso, opzioni) {
  const o = opzioni || {};
  const n = win && win.BD_NUMERI && typeof win.BD_NUMERI === "object" ? win.BD_NUMERI : null;
  const documenti = Array.isArray(o.documenti) ? o.documenti
    : (win && Array.isArray(win.BD_DIVA_DOCUMENTI) ? win.BD_DIVA_DOCUMENTI : []);
  let misure = [];
  try {
    if (win && win.BDM && typeof win.BDM.all === "function") {
      const tutto = win.BDM.all();
      if (tutto && Array.isArray(tutto.sessioni)) misure = tutto.sessioni;
    }
  } catch (e) { /* senza archivio misure si usa quello dei documenti */ }
  if (!misure.length && documenti.length) misure = misureDaDocumenti(documenti);
  let peso = null;
  try { if (win && win.BDPesoB && typeof win.BDPesoB.leggiPeso === "function") peso = win.BDPesoB.leggiPeso(); } catch (e) { /* niente */ }
  let scheletro = null;
  if (o.scheletro !== undefined) scheletro = o.scheletro;
  else if (typeof globalThis !== "undefined" && typeof globalThis.BD_COSTRUTTORE_SCHELETRI === "function") {
    try { scheletro = globalThis.BD_COSTRUTTORE_SCHELETRI(); } catch (e) { scheletro = null; }
  }
  /* Monitor annuale (scelta 4A): la Diva parla di allenamenti dal Logbook
   * intero già in pagina e dall'anno scelto con le frecce, non dal peso. */
  let monitorAnnuale = null;
  try {
    const LB = win && win.BD_LB;
    const letto = !!(LB && (win.BD_LB_SEED || LB.fonte) && Array.isArray(LB.sedute));
    if (letto) {
      const anno = win.BD_MONITOR_ANNUALE && typeof win.BD_MONITOR_ANNUALE.anno === "function"
        ? win.BD_MONITOR_ANNUALE.anno() : null;
      monitorAnnuale = { sedute: LB.sedute, anno: anno };
    }
  } catch (e) { /* senza logbook letto la Diva su questa tab tace */ }
  return datiDaNumeri(n || {}, adesso, {
    documenti: documenti,
    misure: misure,
    peso: peso,
    monitorAnnuale: monitorAnnuale,
    settimana: o.settimana !== undefined ? o.settimana : (win && win.BD_SETTIMANA ? win.BD_SETTIMANA : null),
    scheletro: scheletro
  });
}

function datiDaSnapshot(s) {
  const base = {
    adesso: s && s.adesso ? s.adesso : new Date(),
    checkin: checkinFlat(s && s.checkin),
    sedute: Array.isArray(s && s.sedute) ? s.sedute : [],
    carichi: s && s.carichi ? s.carichi : null,
    dolori: s && s.dolori ? s.dolori : [],
    aderenza: s && s.aderenza ? s.aderenza : null
  };
  ["peso", "allenamento", "progresso", "nutrizione", "integratori", "misure", "sonno", "settimana", "scheletro", "obiettivo"].forEach(function (k) {
    if (s && s[k] !== undefined) base[k] = s[k];
  });
  return base;
}

function leggiVisti(win) {
  try {
    const testo = win.localStorage.getItem(CHIAVE_VISTI);
    const dati = testo ? JSON.parse(testo) : null;
    return dati && typeof dati === "object" ? dati : {};
  } catch (_) {
    return {};
  }
}

function scriviVisti(win, visti) {
  try {
    win.localStorage.setItem(CHIAVE_VISTI, JSON.stringify(visti));
  } catch (_) {
    /* senza storage i consigli tornano ogni volta: meglio dei numeri finti */
  }
}

/* ---------- la pagina in cui sei ---------- */

const ETICHETTE_PAGINA = Object.freeze({
  dashboard: "Dashboard",
  "dati-cliente": "Dati cliente",
  "salute-recupero": "Salute e recupero",
  misure: "Misure",
  "reset-bulk-cut": "Reset / Bulk / Cut",
  "monitor-annuale": "Monitor annuale",
  "monitor-peso": "Monitor peso",
  integratori: "Integratori",
  "overview-atleta": "Overview atleta",
  logbook: "Logbook",
  pianificazione: "Pianificazione",
  "database-esercizi": "Database esercizi",
  scheletri: "Scheletri",
  progressioni: "Progressioni",
  "programma-1": "Programma",
  "programma-2": "Programma 2",
  "programma-3": "Programma 3",
  "riepilogo-volume": "Riepilogo volume",
  specializzazione: "Specializzazione",
  "curve-forza": "Curve di forza",
  "programma-corsa": "Programma corsa",
  archivio: "Archivio programmi",
  "study-time": "Study time",
  checkin: "Check-in",
  nutrizione: "Nutrizione"
});

/** Il nome leggibile di una pagina: la mappa, altrimenti l'id con le maiuscole. */
export function etichettaPagina(id) {
  const chiave = String(id || "").replace(/^pag-/, "");
  if (Object.prototype.hasOwnProperty.call(ETICHETTE_PAGINA, chiave)) return ETICHETTE_PAGINA[chiave];
  if (!chiave) return "Dashboard";
  return chiave.replace(/-/g, " ").replace(/^./, function (c) { return c.toUpperCase(); });
}

/** Il nome della pagina visibile adesso. */
export function paginaDaId(doc) {
  const p = doc.querySelector(".voce-pag.on") || doc.querySelector(".voce-pag");
  return etichettaPagina(p && p.id ? p.id : "dashboard");
}

/* ---------- la carta della Dashboard: solo l'elenco ---------- */

const CSS =
  "#pag-dashboard{font-size:15px}" +
  "#pag-dashboard .ck-h h4{font-size:18px!important}" +
  "#pag-dashboard .ck-frase{font-size:17px!important}" +
  ".db-diva-carta-c{display:flex;gap:20px;align-items:center;background:linear-gradient(90deg,rgba(80,25,82,.92),rgba(24,20,58,.92));border:1px solid rgba(255,79,163,.65);border-radius:18px;padding:18px 22px;margin:0 0 16px}" +
  ".db-diva-originale{flex:0 0 136px;width:136px;height:118px;display:grid;place-items:center}" +
  ".db-diva-originale svg{width:136px;height:118px;overflow:visible}" +
  /* Alice 23/12: solo faccia, piu grande, niente corpo e niente nero in alto. */ +
  ".db-diva-originale .diva-bot-body,.db-diva-originale .diva-bot-arm,.db-diva-originale .diva-bot-barbell{display:none}" +
  /* Il clone sta fuori da #bd-diva: senza questi colori il corpo nasce nero
     e le sette facce si vedono tutte insieme (screenshot Alice 23/12). */
  ".db-diva-originale .diva-bot-shell{fill:#fdfbff!important;fill-opacity:1!important;opacity:1!important;stroke:#b9a6d0;stroke-width:3}" +
  ".db-diva-originale .db-diva-sfondo-testa{fill:#fdfbff!important;fill-opacity:1!important;opacity:1!important;stroke:none}" +
  ".db-diva-originale .diva-bot-joint{fill:#efe6f7!important;fill-opacity:1!important;opacity:1!important;stroke:#b9a6d0;stroke-width:3}" +
  ".db-diva-originale .diva-bot-screen{fill:#3a2144!important;fill-opacity:1!important;opacity:1!important}" +
  ".db-diva-originale .diva-bot-screen-glint{fill:#6b3a7d;opacity:.45}" +
  ".db-diva-originale .diva-bot-heart-shape{fill:#ff72c2}" +
  ".db-diva-originale .diva-bot-face{display:block}" +
  ".db-diva-originale .diva-bot-face>g{display:none}" +
  ".db-diva-originale[data-faccia=\"felice\"] .diva-bot-face-felice,.db-diva-originale[data-faccia=\"arrabbiata\"] .diva-bot-face-arrabbiata,.db-diva-originale[data-faccia=\"assonnata\"] .diva-bot-face-assonnata,.db-diva-originale[data-faccia=\"triste\"] .diva-bot-face-triste,.db-diva-originale[data-faccia=\"carica\"] .diva-bot-face-carica,.db-diva-originale[data-faccia=\"studiosa\"] .diva-bot-face-studiosa,.db-diva-originale[data-faccia=\"concentrata\"] .diva-bot-face-concentrata{display:block}" +
  ".db-diva-originale .fs{fill:none;stroke:#ff9ad5;stroke-width:6;stroke-linecap:round;stroke-linejoin:round}" +
  ".db-diva-originale .fp{fill:#ff9ad5}.db-diva-originale .fr{fill:none;stroke:#ff9ad5;stroke-width:4}" +
  ".db-diva-originale .gu{fill:#ff72c2;opacity:.55}.db-diva-originale .sc{fill:none;stroke:#ffd36e;stroke-width:5;stroke-linecap:round;stroke-linejoin:round}" +
  ".db-diva-originale .zz{fill:#ff72c2;font:800 20px sans-serif}" +
  ".db-diva-testi{min-width:0;flex:1}" +
  ".db-diva-kicker{font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#ffb3d3;font-weight:bold}" +
  ".db-diva-frase{font-size:21px;line-height:1.35;margin:5px 0 12px}" +
  ".db-diva-azioni{display:flex;gap:10px;flex-wrap:wrap}" +
  ".db-diva-azioni button{font:inherit;font-size:15px;border-radius:999px;padding:8px 16px;cursor:pointer;border:1px solid #c9a7ff;background:transparent;color:inherit}" +
  ".db-diva-azioni button:first-child{background:#ff4fa3;border-color:#ff4fa3;color:white;font-weight:bold}" +
  ".db-consigli{display:block;margin:14px 0 0;background:rgba(255,255,255,.04);border:1px solid var(--linea);border-radius:14px;padding:12px 14px}" +
  ".db-consigli[hidden]{display:none}" +
  ".db-consigli-testa{font-size:11px;letter-spacing:.09em;text-transform:uppercase;color:var(--testo-2,#8d7fa3);margin-bottom:8px}" +
  ".db-cons{display:block;width:100%;text-align:left;background:transparent;border:0;border-top:1px solid var(--linea);padding:10px 2px;cursor:pointer;font:inherit;color:inherit}" +
  ".db-cons:first-of-type{border-top:0}" +
  ".db-cons:hover,.db-cons:focus-visible{background:rgba(255,79,163,.07)}" +
  ".db-cons b{display:block;font-size:12px;letter-spacing:.05em;text-transform:uppercase;margin-bottom:3px;color:#FF9AD1}" +
  ".db-cons span{display:block;font-size:14px;line-height:1.4}" +
  ".db-cons em{display:block;margin-top:5px;font-style:normal;font-size:12px;color:var(--testo-2,#8d7fa3)}";

function iniettaStile(doc) {
  if (doc.getElementById("diva-pc-css")) return;
  const stile = doc.createElement("style");
  stile.id = "diva-pc-css";
  stile.textContent = CSS;
  if (doc.head) doc.head.appendChild(stile);
}

/* ---------- la flottante ---------- */

/* I testi dei dati non diventano mai markup: si mettono dentro con questa. */
function fuggi(v) {
  return String(v == null ? "" : v)
    .split("&").join("&amp;").split("<").join("&lt;").split(">").join("&gt;")
    .split('"').join("&quot;").split("'").join("&#39;");
}

/**
 * Scrive il consiglio nella Diva flottante: fumetto, fonti, nome pagina, faccia.
 * Restituisce l'espressione usata (o null se la Diva non c'è).
 */
export function parla(doc, consiglio, pagina) {
  const diva = doc.getElementById("bd-diva");
  if (!diva || !consiglio) return null;
  const espressione = ESPRESSIONI_DIVA.indexOf(consiglio.espressione) >= 0 ? consiglio.espressione : "studiosa";
  const where = doc.getElementById("dv-where");
  if (where) where.textContent = pagina || paginaDaId(doc);
  const testo = doc.getElementById("dv-testo");
  if (testo) {
    const fonti = Array.isArray(consiglio.fonti) ? consiglio.fonti.filter(Boolean).join(" · ") : "";
    testo.innerHTML =
      "<b>" + fuggi(ETICHETTE_DIVA[espressione] || espressione) + ".</b> " + fuggi(consiglio.testo) +
      (fonti ? '<span class="dv-fonti">' + fuggi(fonti) + "</span>" : "");
  }
  diva.setAttribute("data-faccia", espressione);
  return espressione;
}

/** Bolla C scelta da Alice: Diva originale, frase breve e azioni rapide.
 * La figura e' clonata dall'SVG originale #dv-ava: nessun robot/emoji sostitutivo.
 * Sotto restano gli altri consigli veri; la bolla non resta mai vuota. */
export function coda(doc, elenco, corrente, suScegli) {
  iniettaStile(doc);
  const carta = doc.getElementById("db-diva-carta");
  if (!carta) return null;
  carta.hidden = false;
  carta.innerHTML = "";
  const consiglio = elenco[corrente] || elenco[0] || null;
  const riga = doc.createElement("div");
  riga.className = "db-diva-carta-c";
  const figura = doc.createElement("div");
  figura.className = "db-diva-originale";
  figura.setAttribute("aria-hidden", "true");
  const originale = doc.querySelector("#dv-ava svg.diva-bot, #bd-diva svg.diva-bot");
  if (originale) {
    const clone = originale.cloneNode(true);
    clone.setAttribute("viewBox", "18 0 204 180"); /* solo testa/faccia originale */
    clone.classList.add("db-diva-solo-faccia");
    /* Alice 23/12: niente corpo e niente nero dietro. Non basta il CSS
       (cache/specificita' possono lasciarla nera): tolgo i nodi del corpo
       e imposto i colori originali direttamente sugli elementi. */
    clone.querySelectorAll(".diva-bot-body,.diva-bot-arm,.diva-bot-barbell").forEach(function (n) { n.remove(); });
    /* Alice 23/12: dietro la testa deve esserci il suo sfondo bianco pieno,
       mai trasparente. L'attributo fill da solo perde contro qualunque CSS:
       metto una sagoma bianca opaca dietro la testa e imposto bianco e
       opacita' inline con !important, cosi' niente la rende trasparente. */
    const testa = clone.querySelector(".diva-bot-head .diva-bot-shell");
    if (testa && testa.parentNode) {
      const sfondo = testa.cloneNode(false);
      sfondo.setAttribute("class", "db-diva-sfondo-testa");
      sfondo.setAttribute("fill", "#fdfbff");
      sfondo.setAttribute("fill-opacity", "1");
      sfondo.setAttribute("opacity", "1");
      sfondo.setAttribute("stroke", "none");
      sfondo.style.setProperty("fill", "#fdfbff", "important");
      sfondo.style.setProperty("fill-opacity", "1", "important");
      sfondo.style.setProperty("opacity", "1", "important");
      testa.parentNode.insertBefore(sfondo, testa);
    }
    clone.querySelectorAll(".diva-bot-shell").forEach(function (n) {
      n.setAttribute("fill", "#fdfbff"); n.setAttribute("fill-opacity", "1"); n.setAttribute("opacity", "1");
      n.setAttribute("stroke", "#b9a6d0"); n.setAttribute("stroke-width", "3");
      n.style.setProperty("fill", "#fdfbff", "important");
      n.style.setProperty("fill-opacity", "1", "important");
      n.style.setProperty("opacity", "1", "important");
    });
    clone.querySelectorAll(".diva-bot-joint").forEach(function (n) {
      n.setAttribute("fill", "#efe6f7"); n.setAttribute("fill-opacity", "1"); n.setAttribute("opacity", "1");
      n.setAttribute("stroke", "#b9a6d0"); n.setAttribute("stroke-width", "3");
      n.style.setProperty("fill", "#efe6f7", "important");
      n.style.setProperty("fill-opacity", "1", "important");
      n.style.setProperty("opacity", "1", "important");
    });
    clone.querySelectorAll(".diva-bot-screen").forEach(function (n) {
      n.setAttribute("fill", "#3a2144"); n.setAttribute("fill-opacity", "1"); n.setAttribute("opacity", "1");
      n.style.setProperty("fill", "#3a2144", "important");
      n.style.setProperty("fill-opacity", "1", "important");
      n.style.setProperty("opacity", "1", "important");
    });
    clone.querySelectorAll(".diva-bot-screen-glint").forEach(function (n) { n.setAttribute("fill", "#6b3a7d"); n.setAttribute("opacity", ".45"); });
    clone.querySelectorAll(".diva-bot-heart-shape").forEach(function (n) { n.setAttribute("fill", "#ff72c2"); });
    figura.appendChild(clone);
  }
  iniettaFacce(figura); /* se il clone nasce prima dell'iniezione, la faccia c'e' lo stesso */
  figura.setAttribute("data-faccia",
    consiglio && ESPRESSIONI_DIVA.indexOf(consiglio.espressione) >= 0 ? consiglio.espressione : "studiosa");
  const testi = doc.createElement("div");
  testi.className = "db-diva-testi";
  const kicker = doc.createElement("div");
  kicker.className = "db-diva-kicker";
  kicker.textContent = "Diva Bot dice";
  const frase = doc.createElement("div");
  frase.className = "db-diva-frase";
  frase.textContent = consiglio ? consiglio.testo : "Oggi guardiamo i tuoi dati con calma e decidiamo insieme il prossimo passo.";
  const azioni = doc.createElement("div");
  azioni.className = "db-diva-azioni";
  function azione(etichetta, fn) {
    const b = doc.createElement("button");
    b.type = "button"; b.textContent = etichetta;
    b.addEventListener("click", function (e) { e.stopPropagation(); fn(); });
    azioni.appendChild(b);
  }
  /* Niente tasto che promette un "di piu'" che non c'e' (Alice 23/12):
     * con un solo consiglio il tasto non compare; con piu' consigli dice
     * quanti sono e passa visibilmente al prossimo nella bolla. */
  if (elenco.length > 1) {
    azione("Altro consiglio (" + (corrente + 1) + " di " + elenco.length + ")", function () {
      suScegli((corrente + 1) % elenco.length);
    });
  }
  azione("Anamnesi", function () {
    const nodi = Array.from(doc.querySelectorAll("#pag-dashboard button, #pag-dashboard a"));
    const rimando = nodi.find(function (n) { return /dolori e articolazioni dichiarate|dolori e carico/i.test(n.textContent || ""); });
    if (rimando) rimando.click();
  });
  azione("Carico articolazioni", function () {
    const titoli = Array.from(doc.querySelectorAll("#pag-dashboard h3, #pag-dashboard h4"));
    const t = titoli.find(function (n) { return /Carico sulle articolazioni/i.test(n.textContent || ""); });
    if (t && t.scrollIntoView) t.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  testi.appendChild(kicker); testi.appendChild(frase); testi.appendChild(azioni);
  riga.appendChild(figura); riga.appendChild(testi); carta.appendChild(riga);
  const altri = elenco.filter(function (_c, i) { return i !== corrente; });
  if (altri.length) {
    const box = doc.createElement("div");
    box.id = "db-consigli"; box.className = "db-consigli";
    const testa = doc.createElement("div");
    testa.className = "db-consigli-testa"; testa.textContent = "Consigli di oggi";
    box.appendChild(testa);
    altri.forEach(function (c) {
      const bottone = doc.createElement("button");
      bottone.type = "button"; bottone.className = "db-cons";
      bottone.setAttribute("data-regola", c.chiave || c.regola || "");
      const bolla = doc.createElement("b");
      bolla.textContent = ETICHETTE_DIVA[c.espressione] || c.espressione;
      const testo = doc.createElement("span"); testo.textContent = c.testo;
      const fonti = doc.createElement("em"); fonti.textContent = (c.fonti || []).join(" · ");
      bottone.appendChild(bolla); bottone.appendChild(testo); bottone.appendChild(fonti);
      bottone.addEventListener("click", function (e) { e.stopPropagation(); suScegli(elenco.indexOf(c)); });
      box.appendChild(bottone);
    });
    carta.appendChild(box);
    return box;
  }
  return carta;
}

/**
 * Monta la Diva flottante. `opzioni.snapshot` per i test, `opzioni.finestra`
 * per un DOM diverso dal browser vero.
 */
export function monta(opzioni) {
  const o = opzioni || {};
  const win = o.finestra || (typeof window !== "undefined" ? window : null);
  if (!win || !win.document) return false;
  const doc = win.document;
  const diva = doc.getElementById("bd-diva");
  if (!diva) return false;

  iniettaStile(doc);
  iniettaFacce(diva); /* le sette <g>, una volta sola */

  const suonatore = o.suonatore || creaSuonatore(win, { forza: !!o.forzaSuono });
  win.BD_SUONI_DIVA = suonatore; /* i due ponti del fumetto usano questo */
  const adesso = o.adesso || new Date();

  let documentiTelefono = Array.isArray(o.documenti) ? o.documenti
    : (Array.isArray(win.BD_DIVA_DOCUMENTI) ? win.BD_DIVA_DOCUMENTI : []);

  function paginaCorrente() {
    const p = doc.querySelector(".voce-pag.on") || doc.querySelector(".voce-pag");
    return chiavePg(p && p.id ? p.id : "dashboard");
  }

  function dati() {
    if (o.dati) return o.dati;
    if (win.BD_DIVA_DATI && typeof win.BD_DIVA_DATI === "object") return win.BD_DIVA_DATI;
    if (o.snapshot) return datiDaSnapshot(o.snapshot);
    return datiDaFinestra(win, adesso, { documenti: documentiTelefono });
  }

  function chiusaPerPagina(id) {
    try { return win.sessionStorage.getItem("bd.diva.chiusa." + id) === "1"; } catch (e) { return false; }
  }
  function dimenticaChiusura(id) {
    try { win.sessionStorage.removeItem("bd.diva.chiusa." + id); } catch (e) { /* niente */ }
  }

  let elenco = [];
  let corrente = 0;
  let faccia = null;
  let paginaVista = null;

  function mostraSuggerimento(suona) {
    if (!elenco.length) return false;
    const id = paginaVista || paginaCorrente();
    const c = elenco[corrente];
    const bub = doc.getElementById("dv-fumetto");
    if (bub) bub.classList.remove("off");
    const espressione = parla(doc, c, etichettaPagina(id));
    const piu = doc.getElementById("dv-piu");
    if (piu) {
      if (elenco.length > 1) {
        piu.style.display = "";
        piu.textContent = "Un altro suggerimento (" + (corrente + 1) + " di " + elenco.length + ")";
      } else {
        piu.style.display = "none";
      }
    }
    if (id === "dashboard") {
      coda(doc, elenco, corrente, function (i) { corrente = i; mostraSuggerimento(true); });
    }
    if (win.BDDIVA && typeof win.BDDIVA.sistema === "function") {
      try { win.BDDIVA.sistema(false); } catch (e) { /* la posizione resta quella del foglio */ }
    }
    if (espressione && espressione !== faccia) {
      if (suona) suonatore.suona(espressione);
      faccia = espressione;
    }
    return espressione;
  }

  function disegnaPagina(opzioniPagina) {
    const op = opzioniPagina || {};
    const esplicito = op.esplicito === true;
    const id = paginaCorrente();
    const etichetta = etichettaPagina(id);
    if (esplicito) dimenticaChiusura(id);
    if (id !== paginaVista) { paginaVista = id; corrente = 0; }
    const d = dati();
    elenco = suggerimentiDiPagina(id, d);
    const where = doc.getElementById("dv-where");
    if (where) where.textContent = etichetta;
    const elencoDashboard = id === "dashboard" ? elenco : suggerimentiDiPagina("dashboard", d);
    /* La card della Dashboard resta l'elenco dei consigli: c'è anche quando
     * questa tab non ne ha (resta nascosta, nessun testo inventato). */
    coda(doc, elencoDashboard, id === "dashboard" ? corrente : 0, function (i) {
      if (id !== "dashboard") return;
      corrente = i;
      mostraSuggerimento(true);
    });

    const bub = doc.getElementById("dv-fumetto");
    if (!elenco.length) {
      /* Niente da dire su questa tab: il fumetto non compare. La faccia però
       * segue il contesto (non resta più sempre studiosa). */
      if (bub) bub.classList.add("off");
      const esp = espressioneDiPagina(id, []);
      diva.setAttribute("data-faccia", esp);
      const piu = doc.getElementById("dv-piu");
      if (piu) piu.style.display = "none";
      const testoEl = doc.getElementById("dv-testo");
      if (testoEl) {
        const ripiego = elencoDashboard[0];
        if (ripiego) {
          const fonti = Array.isArray(ripiego.fonti) ? ripiego.fonti.filter(Boolean).join(" · ") : "";
          testoEl.innerHTML = "<b>" + (ETICHETTE_DIVA[ripiego.espressione] || ripiego.espressione) + ".</b> " +
            fuggi(ripiego.testo) + (fonti ? '<span class="dv-fonti">' + fuggi(fonti) + "</span>" : "");
        } else {
          testoEl.textContent = "";
        }
      }
      if (op.suona && esp !== faccia) { suonatore.suona(esp); faccia = esp; }
      return false;
    }
    if (!esplicito && chiusaPerPagina(id)) {
      if (bub) bub.classList.add("off");
      /* Anche da chiuso il fumetto deve gia' contenere il consiglio vero e
       * il tasto giusto: riaprendolo non deve restare il testo statico con
       * "Clicca qui per saperne di piu'" che non porta da nessuna parte. */
      corrente = ((corrente % elenco.length) + elenco.length) % elenco.length;
      parla(doc, elenco[corrente], etichetta);
      const piuChiuso = doc.getElementById("dv-piu");
      if (piuChiuso) {
        if (elenco.length > 1) {
          piuChiuso.style.display = "";
          piuChiuso.textContent = "Un altro suggerimento (" + (corrente + 1) + " di " + elenco.length + ")";
        } else {
          piuChiuso.style.display = "none";
        }
      }
      return false;
    }
    corrente = ((corrente % elenco.length) + elenco.length) % elenco.length;
    return Boolean(mostraSuggerimento(op.suona === true));
  }

  function mostra(indice, suona) {
    if (!elenco.length) {
      elenco = suggerimentiDiPagina(paginaCorrente(), dati());
      paginaVista = paginaCorrente();
    }
    if (!elenco.length) return false;
    corrente = ((indice % elenco.length) + elenco.length) % elenco.length;
    return Boolean(mostraSuggerimento(suona === true));
  }

  function prossimo() {
    if (elenco.length <= 1) return false;
    corrente = (corrente + 1) % elenco.length;
    return Boolean(mostraSuggerimento(true));
  }

  function aggiorna(nuovo) {
    if (nuovo) {
      if (o.dati) o.dati = nuovo;
      else o.snapshot = nuovo;
    }
    corrente = 0;
    return disegnaPagina({ esplicito: false });
  }

  function mostraPagina(esplicito) {
    return disegnaPagina({ esplicito: esplicito === true, suona: false });
  }

  /* Un solo tasto per la voce: lo stato è bd.diva.muto, dentro diva-suoni.js. */
  const tasto = doc.getElementById("dv-suono");
  function aggiornaTasto() {
    if (!tasto) return;
    const acceso = suonatore.voceAccesa();
    if (tasto.classList) tasto.classList.toggle("off", !acceso);
    tasto.textContent = acceso ? "\uD83D\uDD0A" : "\uD83D\uDD07";
    tasto.setAttribute("aria-pressed", acceso ? "true" : "false");
    tasto.setAttribute("aria-label", acceso ? "Spegni i suoni della Diva" : "Accendi i suoni della Diva");
  }
  if (tasto) {
    aggiornaTasto();
    tasto.addEventListener("click", function (e) {
      e.stopPropagation();
      suonatore.impostaVoce(suonatore.voceAccesa());
      aggiornaTasto();
      if (suonatore.voceAccesa()) suonatore.suona(faccia || espressioneDiPagina(paginaCorrente(), []));
    });
  }

  /* Primo disegno: subito, senza suono (nessun gesto, nessun autoplay). */
  disegnaPagina({ esplicito: false, suona: false });
  scriviVisti(win, segnaVisti(elenco.length ? elenco : suggerimentiDiPagina("dashboard", dati()), leggiVisti(win), adesso));

  /* I numeri, le sedute, i check-in e le misure arrivano dopo: quando ci
   * sono, la Diva si rifà il trucco sulla tab in cui sei. */
  win.addEventListener("bd-diva-dati", function (e) {
    aggiorna(e && e.detail ? e.detail : null);
  });
  win.addEventListener("bd-schermate-telefono", function (e) {
    if (e && e.detail && Array.isArray(e.detail.elenco)) {
      documentiTelefono = e.detail.elenco;
      win.BD_DIVA_DOCUMENTI = documentiTelefono;
    }
    aggiorna(null);
  });
  ["bd-numeri", "bd-sedute", "bd-settimana", "bd-peso-pc", "bd-misure-pc-salvate", "bd-monitor-anno"].forEach(function (evento) {
    win.addEventListener(evento, function () { aggiorna(null); });
  });
  [900, 2500, 6000].forEach(function (ms) {
    win.setTimeout(function () {
      if (!o.snapshot && !o.dati && (win.BD_DIVA_DATI || win.BD_NUMERI || documentiTelefono.length)) aggiorna(null);
    }, ms);
  });

  /* Cambio pagina: si ricalcolano i suggerimenti della tab nuova (e il nome
   * in #dv-where). La voce del modulo decide se il fumetto si apre o no. */
  doc.addEventListener("click", function (e) {
    const voce = e.target && e.target.closest ? e.target.closest(".voce[data-vista]") : null;
    if (!voce) return;
    win.setTimeout(function () { disegnaPagina({ esplicito: false, suona: false }); }, 520);
  }, true);
  /* Anche i cambi pagina fatti per codice (BDVAI dai rimandi interni) devono
   * portare con sé la tab nuova: si avvolge una volta sola, senza cambiare
   * il ritorno dell'originale. */
  if (typeof win.BDVAI === "function" && !win.BDVAI.__conDiva) {
    const vaiOriginale = win.BDVAI;
    const conDiva = function () {
      const esito = vaiOriginale.apply(this, arguments);
      win.setTimeout(function () { disegnaPagina({ esplicito: false, suona: false }); }, 60);
      return esito;
    };
    conDiva.__conDiva = true;
    win.BDVAI = conDiva;
  }

  return {
    /* Per compatibilità l'elenco esposto è quello della tab; se la tab non
     * ha niente da dire resta l'elenco della Dashboard (che è quello vecchio
     * usato da chi leggeva solo il primo consiglio). Il fumetto però non si
     * apre lo stesso: decide `elenco` interno. */
    elenco: elenco.length ? elenco : suggerimentiDiPagina("dashboard", dati()),
    mostra: mostra,
    prossimo: prossimo,
    aggiorna: aggiorna,
    mostraPagina: mostraPagina,
    visibile: function () {
      const bub = doc.getElementById("dv-fumetto");
      return Boolean(bub && !bub.classList.contains("off") && elenco.length);
    },
    suonatore: suonatore
  };
}

if (typeof window !== "undefined" && window.document) {
  const via = function () { window.BD_DIVA_PC = monta(); };
  if (window.document.readyState === "loading") {
    window.document.addEventListener("DOMContentLoaded", via, { once: true });
  } else {
    via();
  }
}

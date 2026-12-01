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
 * Da dove vengono i numeri, in ordine: window.BD_DIVA_DATI (snapshot intero),
 * poi window.BD_NUMERI (i numeri che il PC pubblica sul telefono). Se non c'è
 * niente, la Diva lo dice: studiosa, «mi servono ancora X check-in». Nessun
 * numero inventato, nemmeno per fare scena.
 */

import { iniettaFacce, ETICHETTE_DIVA, ESPRESSIONI_DIVA } from "../comune/diva-facce.js";
import { creaSuonatore } from "../comune/diva-suoni.js";
import { consigli, segnaVisti } from "../comune/diva-consigli.js";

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
        valori: { energia: v.energia, sonno: v.sonno, doms: v.doms, stress: v.stress, fame: v.fame }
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
        fame: n.recupero.fame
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
  ".db-consigli{display:block;margin:0 0 16px;background:var(--surface2);border:1px solid var(--linea);border-radius:14px;padding:12px 14px}" +
  ".db-consigli[hidden]{display:none}" +
  ".db-consigli-testa{font-size:11px;letter-spacing:.09em;text-transform:uppercase;color:var(--testo-2,#8d7fa3);margin-bottom:8px}" +
  ".db-cons{display:block;width:100%;text-align:left;background:transparent;border:0;border-top:1px solid var(--linea);padding:10px 2px;cursor:pointer;font:inherit;color:inherit}" +
  ".db-cons:first-of-type{border-top:0}" +
  ".db-cons:hover,.db-cons:focus-visible{background:rgba(255,79,163,.07)}" +
  ".db-cons b{display:block;font-size:12px;letter-spacing:.05em;text-transform:uppercase;margin-bottom:3px;color:#FF9AD1}" +
  ".db-cons span{display:block;font-size:13px;line-height:1.4}" +
  ".db-cons em{display:block;margin-top:5px;font-style:normal;font-size:11px;color:var(--testo-2,#8d7fa3)}";

function iniettaStile(doc) {
  if (doc.getElementById("diva-pc-css")) return;
  const stile = doc.createElement("style");
  stile.id = "diva-pc-css";
  stile.textContent = CSS;
  if (doc.head) doc.head.appendChild(stile);
}

/* ---------- la flottante ---------- */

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
      "<b>" + (ETICHETTE_DIVA[espressione] || espressione) + ".</b> " + consiglio.testo +
      (fonti ? '<span class="dv-fonti">' + fonti + "</span>" : "");
  }
  diva.setAttribute("data-faccia", espressione);
  return espressione;
}

/** I consigli che non stanno nel fumetto, elencati nella card della Dashboard. */
export function coda(doc, elenco, corrente, suScegli) {
  const carta = doc.getElementById("db-diva-carta");
  if (!carta) return null;
  let box = doc.getElementById("db-consigli");
  if (!box) {
    box = doc.createElement("div");
    box.id = "db-consigli";
    box.className = "db-consigli";
    carta.appendChild(box);
  }
  const altri = elenco.filter(function (_c, i) { return i !== corrente; });
  box.innerHTML = "";
  if (!altri.length) {
    box.hidden = true;
    return box;
  }
  box.hidden = false;
  const testa = doc.createElement("div");
  testa.className = "db-consigli-testa";
  testa.textContent = "Consigli di oggi";
  box.appendChild(testa);
  altri.forEach(function (c) {
    const bottone = doc.createElement("button");
    bottone.type = "button";
    bottone.className = "db-cons";
    bottone.setAttribute("data-regola", c.chiave || c.regola || "");
    const bolla = doc.createElement("b");
    bolla.textContent = ETICHETTE_DIVA[c.espressione] || c.espressione;
    const testo = doc.createElement("span");
    testo.textContent = c.testo;
    const fonti = doc.createElement("em");
    fonti.textContent = (c.fonti || []).join(" · ");
    bottone.appendChild(bolla);
    bottone.appendChild(testo);
    bottone.appendChild(fonti);
    bottone.addEventListener("click", function (e) {
      e.stopPropagation();
      suScegli(elenco.indexOf(c));
    });
    box.appendChild(bottone);
  });
  return box;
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

  function snapshot() {
    if (o.snapshot) return o.snapshot;
    if (win.BD_DIVA_DATI) return win.BD_DIVA_DATI;
    if (win.BD_NUMERI) return snapshotDaNumeri(win.BD_NUMERI, adesso);
    return { adesso: adesso, checkin: [], sedute: [] };
  }

  let elenco = consigli(snapshot());
  let corrente = 0;
  let faccia = null;

  function mostra(indice, suona) {
    if (!elenco.length) elenco = consigli(snapshot());
    if (!elenco.length) return false;
    corrente = ((indice % elenco.length) + elenco.length) % elenco.length;
    const c = elenco[corrente];
    const espressione = parla(doc, c, paginaDaId(doc));
    coda(doc, elenco, corrente, function (i) { mostra(i, true); });
    /* Il tono una volta sola, e solo se la faccia è cambiata davvero. */
    if (espressione && espressione !== faccia) {
      if (suona) suonatore.suona(espressione);
      faccia = espressione;
    }
    return true;
  }

  function prossimo() {
    return mostra(corrente + 1, true);
  }

  function aggiorna(nuovo) {
    if (nuovo) o.snapshot = nuovo;
    elenco = consigli(snapshot());
    corrente = 0;
    return mostra(0, false);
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
      if (suonatore.voceAccesa()) suonatore.suona(faccia || "studiosa");
    });
  }

  /* Primo disegno: subito, senza suono (nessun gesto, nessun autoplay). */
  mostra(0, false);
  scriviVisti(win, segnaVisti(elenco, leggiVisti(win), adesso));

  /* I numeri del PC arrivano dopo: quando ci sono, la Diva si rifà il trucco. */
  ["bd-diva-dati", "bd-numeri"].forEach(function (evento) {
    win.addEventListener(evento, function (e) {
      aggiorna(e && e.detail ? e.detail : null);
    });
  });
  [900, 2500, 6000].forEach(function (ms) {
    win.setTimeout(function () {
      if (!o.snapshot && (win.BD_DIVA_DATI || win.BD_NUMERI)) aggiorna(null);
    }, ms);
  });

  /* Cambio pagina: il nome in #dv-where deve seguirla, il consiglio resta. */
  doc.addEventListener("click", function (e) {
    const voce = e.target && e.target.closest ? e.target.closest(".voce[data-vista]") : null;
    if (!voce) return;
    win.setTimeout(function () { mostra(corrente, false); }, 520);
  }, true);

  return { elenco: elenco, mostra: mostra, prossimo: prossimo, aggiorna: aggiorna, suonatore: suonatore };
}

if (typeof window !== "undefined" && window.document) {
  const via = function () { window.BD_DIVA_PC = monta(); };
  if (window.document.readyState === "loading") {
    window.document.addEventListener("DOMContentLoaded", via, { once: true });
  } else {
    via();
  }
}

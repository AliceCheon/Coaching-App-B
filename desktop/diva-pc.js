/* desktop/diva-pc.js — la Diva in Dashboard: sette facce, voce, consigli veri.
 *
 * Prende il posto che la Dashboard le ha già dato (`#db-diva-carta`, in alto a
 * destra nel banner di benvenuto) e lo riempie: la robottina con l'espressione
 * del giorno, il fumetto col consiglio principale, e sotto la card
 * «Consigli di oggi» con gli altri due e la riga delle fonti. Tocco sulla Diva
 * → consiglio successivo, col suo suono.
 *
 * Da dove vengono i numeri, in ordine: `window.BD_DIVA_DATI` (snapshot intero,
 * se qualcuno lo mette), poi `window.BD_NUMERI` (i numeri che il PC pubblica
 * sul telefono). Se non c'è niente, la Diva lo dice: studiosa, «mi servono
 * ancora X check-in». Nessun numero inventato, nemmeno per fare scena.
 */

import { faccia, ETICHETTE_DIVA, ESPRESSIONI_DIVA } from "../comune/diva-facce.js";
import { creaSuonatore } from "../comune/diva-suoni.js";
import { consigli, segnaVisti } from "../comune/diva-consigli.js";

const CHIAVE_VISTI = "bd.diva.visti";

/* ---------- dati già in pagina → snapshot della Diva ---------- */

function seduteDaNumeri(numeri) {
  const a = numeri && numeri.allenamento;
  if (!a) return [];
  if (Array.isArray(a)) return a;
  if (Array.isArray(a.sedute)) return a.sedute;
  if (Array.isArray(a.elenco)) return a.elenco;
  const una = a.ultima || a.ultimaSeduta;
  return una && (una.data || una.giorno) ? [una] : [];
}

/** Lo snapshot della Diva a partire dai numeri pubblicati dal PC. */
export function snapshotDaNumeri(numeri, adesso) {
  const n = numeri || {};
  const out = { adesso: adesso || new Date(), checkin: [], sedute: seduteDaNumeri(n) };
  if (n.recupero) {
    out.readiness = n.recupero.readiness != null ? n.recupero.readiness : n.recupero.energia;
    out.checkin.push({
      giorno: n.recupero.data || (n.oggi && n.oggi.iso),
      valori: {
        energia: n.recupero.energia,
        sonno: n.recupero.sonno,
        doms: n.recupero.doms,
        stress: n.recupero.stress,
        fame: n.recupero.fame
      }
    });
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

/* ---------- disegno ---------- */

const CSS =
  "#db-diva-carta .db-balloon p{margin:0}" +
  "#db-diva-carta .db-fonti{display:block;margin-top:7px;font-size:11px;line-height:1.35;color:var(--testo-2,#8d7fa3)}" +
  "#db-diva-carta .dv-gravita{display:inline-block;margin-left:6px;padding:1px 7px;border-radius:999px;font-size:10px;letter-spacing:.06em;text-transform:uppercase;border:1px solid rgba(255,79,163,.45);color:#ff4fa3}" +
  "#db-diva-carta .dv-gravita.stop{border-color:#ff6b6b;color:#ff6b6b}" +
  "#db-diva-carta .dv-gravita.attenzione{border-color:#ffb347;color:#ffb347}" +
  ".db-consigli{margin:0 0 16px;background:var(--surface2);border:1px solid var(--linea);border-radius:14px;padding:12px 14px}" +
  ".db-consigli[hidden]{display:none}" +
  ".db-consigli-testa{font-size:11px;letter-spacing:.09em;text-transform:uppercase;color:var(--testo-2,#8d7fa3);margin-bottom:8px}" +
  ".db-cons{display:block;width:100%;text-align:left;background:transparent;border:0;border-top:1px solid var(--linea);padding:10px 2px;cursor:pointer;font:inherit;color:inherit}" +
  ".db-cons:first-of-type{border-top:0}" +
  ".db-cons:hover,.db-cons:focus-visible{background:rgba(255,79,163,.07)}" +
  ".db-cons b{display:block;font-size:13px;margin-bottom:3px}" +
  ".db-cons span{display:block;font-size:13px;line-height:1.4}" +
  ".db-cons em{display:block;margin-top:5px;font-style:normal;font-size:11px;color:var(--testo-2,#8d7fa3)}";

function iniettaStile(doc, win) {
  if (doc.getElementById("diva-pc-css")) return;
  const stile = doc.createElement("style");
  stile.id = "diva-pc-css";
  stile.textContent = CSS;
  if (doc.head) doc.head.appendChild(stile);
}

function etichettaGravita(gravita) {
  if (gravita === "stop") return "oggi si cambia";
  if (gravita === "attenzione") return "da guardare";
  return "in ordine";
}

/**
 * Mostra un consiglio sulla carta della Dashboard. Restituisce true se ha
 * disegnato davvero (serve ai test e a chi chiama).
 */
export function disegna(doc, consiglio) {
  const carta = doc.getElementById("db-diva-carta");
  if (!carta || !consiglio) return false;
  const espressione = ESPRESSIONI_DIVA.indexOf(consiglio.espressione) >= 0 ? consiglio.espressione : "studiosa";

  const robot = carta.querySelector(".db-robot");
  if (robot) robot.innerHTML = faccia(espressione);

  const titolo = carta.querySelector(".db-balloon .db-titolo");
  if (titolo) {
    titolo.textContent = "Il consiglio di oggi · " + (ETICHETTE_DIVA[espressione] || espressione);
  }
  const par = carta.querySelector(".db-balloon p");
  if (par) {
    const fonti = Array.isArray(consiglio.fonti) && consiglio.fonti.length
      ? '<span class="db-fonti">' + consiglio.fonti.join(" · ") + "</span>"
      : "";
    par.innerHTML = consiglio.testo +
      '<span class="dv-gravita ' + (consiglio.gravita || "info") + '">' +
      etichettaGravita(consiglio.gravita) + "</span>" + fonti;
  }
  carta.setAttribute("data-espressione", espressione);
  carta.setAttribute("aria-label", "Diva " + (ETICHETTE_DIVA[espressione] || "") + ": " + consiglio.testo);
  return true;
}

function disegnaCoda(doc, elenco, corrente, suScegli) {
  const hero = doc.getElementById("db-diva-carta");
  if (!hero) return null;
  let carta = doc.getElementById("db-consigli");
  if (!carta) {
    carta = doc.createElement("div");
    carta.id = "db-consigli";
    carta.className = "db-consigli";
    const contenitore = hero.closest(".db-hero") || hero;
    if (contenitore.parentNode) contenitore.parentNode.insertBefore(carta, contenitore.nextSibling);
    else return null;
  }
  const altri = elenco.filter(function (_c, i) { return i !== corrente; });
  carta.innerHTML = "";
  if (!altri.length) {
    carta.hidden = true;
    return carta;
  }
  carta.hidden = false;
  const testa = doc.createElement("div");
  testa.className = "db-consigli-testa";
  testa.textContent = "Consigli di oggi";
  carta.appendChild(testa);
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
    carta.appendChild(bottone);
  });
  return carta;
}

/**
 * Monta la Diva nella Dashboard. `opzioni.snapshot` per i test, altrimenti
 * legge quello che la pagina ha in mano.
 */
export function monta(opzioni) {
  const o = opzioni || {};
  const win = o.finestra || (typeof window !== "undefined" ? window : null);
  if (!win || !win.document) return false;
  const doc = win.document;
  const carta = doc.getElementById("db-diva-carta");
  if (!carta) return false;

  iniettaStile(doc, win);
  const suonatore = o.suonatore || creaSuonatore(win, { forza: !!o.forzaSuono });
  const adesso = o.adesso || new Date();

  function snapshot() {
    if (o.snapshot) return o.snapshot;
    if (win.BD_DIVA_DATI) return win.BD_DIVA_DATI;
    if (win.BD_NUMERI) return snapshotDaNumeri(win.BD_NUMERI, adesso);
    return { adesso: adesso, checkin: [], sedute: [] };
  }

  let elenco = consigli(snapshot());
  let corrente = 0;

  function mostra(indice, suona) {
    if (!elenco.length) elenco = consigli(snapshot());
    if (!elenco.length) return false;
    corrente = ((indice % elenco.length) + elenco.length) % elenco.length;
    const c = elenco[corrente];
    disegna(doc, c);
    disegnaCoda(doc, elenco, corrente, function (i) {
      mostra(i, true);
    });
    if (suona) suonatore.suona(c.espressione);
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

  /* Primo disegno: subito, senza suono (nessun gesto, nessun autoplay). */
  mostra(0, false);
  scriviVisti(win, segnaVisti(elenco, leggiVisti(win), adesso));

  carta.addEventListener("click", function () { prossimo(); });
  carta.addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
      e.preventDefault();
      prossimo();
    }
  });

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

/* Barbell Diva B — «Questionari di check-in» nella forma della foto 01 (passo 114).
 *
 * La Dashboard di Alice non si rifà: si AGGIUNGE questa tabella. Le colonne
 * sono quelle della foto — GIORNO · SONNO · ORE · STRESS · DOLORI · STATO —
 * con i puntini colorati e il ⋮ di ogni riga per il dettaglio.
 *
 * I numeri vengono dai check-in veri del telefono (`checkins/{uid}/giorni` e
 * lo storico vecchio), niente è scritto a mano:
 *  - una riga per ogni giorno con un check-in 1-5 valido; i giorni senza
 *    check-in non compaiono (non sono righe vuote «inventate»);
 *  - SONNO, STRESS, DOLORI sono i voti del check-in (1-5): il puntino è
 *    verde quando il segnale è buono (sonno 4-5; stress e dolori 1-2),
 *    giallo a 3, rosso quando è da attenzione;
 *  - ORE è `dettagli.oreSonno` del documento del giorno, se c'è; altrimenti
 *    un trattino, mai uno zero;
 *  - STATO è la Readiness dai cinque segnali del check-in (le stesse soglie
 *    della Diva: 65-100 ottimale, 40-64 accettabile, sotto 40 critico). Con
 *    un segnale mancante la Readiness non si calcola e la cella lo dice.
 *
 * Sola lettura, come il resto del PC: qui si disegna, non si scrive.
 */

import { leggiCheckin, leggiDettagli } from "./checkin-telefono.js";

export const MESI_BREVE = ["Gen", "Feb", "Mar", "Apr", "Mag", "Giu", "Lug", "Ago", "Set", "Ott", "Nov", "Dic"];
export const GIORNI_BREVE = ["Dom", "Lun", "Mar", "Mer", "Gio", "Ven", "Sab"];
export const QUANTI_GIORNI = 14;

/* «2026-05-20» → «Mer 20 Mag», come la colonna GIORNO della foto. */
export function giornoLungo(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
  if (!m) return String(iso || "\u2014");
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (isNaN(d.getTime())) return String(iso);
  return GIORNI_BREVE[d.getDay()] + " " + Number(m[3]) + " " + MESI_BREVE[Number(m[2]) - 1];
}

function voto(v) {
  const x = Number(v);
  return Number.isInteger(x) && x >= 1 && x <= 5 ? x : null;
}

/* Il puntino del sonno: più alto è meglio. */
export function classeSonno(v) {
  const x = voto(v);
  if (x == null) return null;
  return x >= 4 ? "ok" : x === 3 ? "mid" : "low";
}

/* Stress e dolori: più basso è meglio. */
export function classeNegativo(v) {
  const x = voto(v);
  if (x == null) return null;
  return x <= 2 ? "ok" : x === 3 ? "mid" : "low";
}

/* Lo stato: la Readiness dai cinque segnali, con la stessa media e le stesse
 * soglie della Diva (comune/vista-dashboard.js e comune/checkin-b.js: media
 * dei cinque voti 1-5, punteggio su 100; >=65 buono, >=40 medio, sotto 40
 * basso). Non è una formula nuova: è quella che la Dashboard già usa. */
export function statoDaValori(valori) {
  const v = valori || {};
  const chiavi = ["energia", "sonno", "doms", "stress", "fame"];
  const mancanti = chiavi.filter((k) => voto(v[k]) == null);
  if (mancanti.length) {
    return {
      chiave: null,
      etichetta: "\u2014",
      punteggio: null,
      motivo: "mancano " + mancanti.length + (mancanti.length === 1 ? " segnale" : " segnali") +
        " su 5: la Readiness non si calcola e lo stato resta un trattino"
    };
  }
  const somma = voto(v.energia) + voto(v.sonno) + voto(v.doms) + voto(v.stress) + voto(v.fame);
  const punteggio = Math.round((somma / 5 / 5) * 100);
  const chiave = punteggio >= 65 ? "ok" : punteggio >= 40 ? "mid" : "low";
  const etichetta = chiave === "ok" ? "Ottimale" : chiave === "mid" ? "Accettabile" : "Critico";
  return { chiave, etichetta, punteggio, motivo: null };
}

/* Una riga per giorno con un check-in valido, dal più recente. I giorni doppi
 * entrano una volta sola (vince il documento più recente per `aggiornato`). */
export function righeCheckin(documenti, opzioni) {
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const limite = Number(o.quanti) > 0 ? Math.round(Number(o.quanti)) : QUANTI_GIORNI;
  const perGiorno = Object.create(null);
  (documenti || []).forEach((d) => {
    const dato = d && d.dato ? d.dato : d || {};
    const ck = leggiCheckin(dato);
    if (!ck.esiste) return;
    const giorno = ck.giorno || (d && d.id) || "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(giorno))) return;
    const det = leggiDettagli(dato);
    const precedente = perGiorno[giorno];
    const quando = ck.quando ? ck.quando.getTime() : 0;
    if (precedente && precedente.quando >= quando) return;
    perGiorno[giorno] = {
      giorno,
      quando,
      valori: Object.assign({}, ck.valori),
      ore: Number.isFinite(Number(ck.dettagli && ck.dettagli.oreSonno)) && ck.dettagli.oreSonno > 0 ? Number(ck.dettagli.oreSonno) : null,
      registrate: ck.registrate
    };
  });
  return Object.keys(perGiorno)
    .sort((a, b) => b.localeCompare(a))
    .slice(0, limite)
    .map((g) => {
      const r = perGiorno[g];
      return {
        giorno: r.giorno,
        data: giornoLungo(r.giorno),
        valori: r.valori,
        ore: r.ore,
        stato: statoDaValori(r.valori)
      };
    });
}

function n(doc, tag, classe, testo) {
  const e = doc.createElement(tag);
  if (classe) e.className = classe;
  if (testo != null) e.textContent = String(testo);
  return e;
}

function punto(doc, classe, motivo) {
  const i = n(doc, "i", "qk-dot" + (classe ? " " + classe : ""));
  i.setAttribute("aria-hidden", "true");
  if (motivo) i.title = motivo;
  return i;
}

function oreTesto(v) {
  return v == null ? "\u2014" : String(v).replace(".", ",");
}

/* Il dettaglio dietro il ⋮: i cinque segnali e la Readiness, quelli veri. */
function testoDettaglio(riga) {
  const v = riga.valori || {};
  const voto = (k) => (v[k] == null ? "\u2014" : v[k] + "/5");
  const pezzi = [
    "Energia " + voto("energia"),
    "Sonno " + voto("sonno"),
    "DOMS " + voto("doms"),
    "Stress " + voto("stress"),
    "Fame " + voto("fame"),
    "Readiness " + (riga.stato.punteggio == null ? "\u2014" : riga.stato.punteggio + "/100")
  ];
  return pezzi.join(" \u00b7 ") + (riga.stato.motivo ? " \u00b7 " + riga.stato.motivo : "");
}

export function renderTabellaCheckin(doc, contenitore, documenti, opzioni) {
  if (!doc || !contenitore) return { righe: 0 };
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const righe = righeCheckin(documenti, o);
  contenitore.textContent = "";
  if (!righe.length) {
    contenitore.appendChild(n(doc, "p", "qk-vuoto",
      o.vuoto || "Nessun check-in dal telefono: la tabella si riempie quando compili il check-in nell'app (Home \u203a Check-in di oggi). Il codice si incolla in Impostazioni \u203a Dati dal telefono."));
    return { righe: 0 };
  }

  const tabella = n(doc, "table", "qk-tab");
  tabella.setAttribute("data-tabella-checkin", "1");
  const thead = n(doc, "thead");
  const trh = n(doc, "tr");
  ["Giorno", "Sonno", "Ore", "Stress", "Dolori", "Stato"].forEach((t) => trh.appendChild(n(doc, "th", "", t)));
  trh.appendChild(n(doc, "th", "qk-th-punti", ""));
  thead.appendChild(trh);
  tabella.appendChild(thead);

  const corpo = n(doc, "tbody");
  righe.forEach((riga) => {
    const tr = n(doc, "tr", "qk-riga");
    tr.setAttribute("data-giorno", riga.giorno);
    tr.appendChild(n(doc, "td", "qk-giorno", riga.data));

    const sonno = n(doc, "td");
    sonno.appendChild(punto(doc, classeSonno(riga.valori.sonno),
      riga.valori.sonno == null ? "sonno non registrato nel check-in" : "Sonno " + riga.valori.sonno + "/5 dal check-in"));
    tr.appendChild(sonno);

    const ore = n(doc, "td", "qk-ore", oreTesto(riga.ore));
    if (riga.ore == null) {
      ore.className += " qk-none";
      ore.title = "ore di sonno non registrate in questo check-in";
    } else {
      ore.title = oreTesto(riga.ore) + " ore dal check-in";
    }
    tr.appendChild(ore);

    const stress = n(doc, "td");
    stress.appendChild(punto(doc, classeNegativo(riga.valori.stress),
      riga.valori.stress == null ? "stress non registrato nel check-in" : "Stress " + riga.valori.stress + "/5 dal check-in"));
    tr.appendChild(stress);

    const dolori = n(doc, "td");
    dolori.appendChild(punto(doc, classeNegativo(riga.valori.doms),
      riga.valori.doms == null ? "dolori non registrati nel check-in" : "DOMS " + riga.valori.doms + "/5 dal check-in"));
    tr.appendChild(dolori);

    const stato = n(doc, "td");
    const c = n(doc, "span", "qk-cella");
    c.appendChild(punto(doc, riga.stato.chiave, riga.stato.motivo || "Readiness " + riga.stato.punteggio + "/100 dal check-in"));
    if (riga.stato.punteggio != null) c.appendChild(n(doc, "span", "", riga.stato.etichetta));
    c.title = riga.stato.motivo || "Stato dalla Readiness del check-in: " + riga.stato.punteggio + "/100";
    stato.appendChild(c);
    tr.appendChild(stato);

    const tdPunti = n(doc, "td", "qk-td-punti");
    const bottone = n(doc, "button", "qk-punti", "\u22ee");
    bottone.type = "button";
    bottone.setAttribute("aria-expanded", "false");
    bottone.setAttribute("aria-label", "Dettaglio del check-in del " + riga.data);
    bottone.title = "Dettaglio del check-in";
    tdPunti.appendChild(bottone);
    tr.appendChild(tdPunti);
    corpo.appendChild(tr);

    const det = n(doc, "tr", "qk-det");
    det.hidden = true;
    det.setAttribute("data-dettaglio", riga.giorno);
    const td = n(doc, "td");
    td.colSpan = 7;
    const box = n(doc, "div", "qk-det-box");
    box.appendChild(n(doc, "b", "", riga.data + " \u00b7 check-in del telefono"));
    box.appendChild(n(doc, "span", "", " \u2014 " + testoDettaglio(riga)));
    td.appendChild(box);
    det.appendChild(td);
    corpo.appendChild(det);

    bottone.addEventListener("click", () => {
      det.hidden = !det.hidden;
      bottone.setAttribute("aria-expanded", det.hidden ? "false" : "true");
    });
  });
  tabella.appendChild(corpo);
  contenitore.appendChild(tabella);

  const nota = n(doc, "p", "qk-nota",
    "Solo i giorni con un check-in compilato sul telefono. Puntini: verde quando il segnale \u00e8 buono (sonno 4-5; stress e dolori 1-2), giallo a 3, rosa quando chiede attenzione. " +
    "Stato = Readiness dai cinque segnali: 65-100 Ottimale, 40-64 Accettabile, sotto 40 Critico; con un segnale mancante resta un trattino.");
  contenitore.appendChild(nota);
  return { righe: righe.length };
}

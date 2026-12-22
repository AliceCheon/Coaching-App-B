/* Barbell Diva B — «Monitor annuale» nella forma della foto 06 (passo 119).
 *
 * La foto ha: il titolo, una griglia dell'anno (Lun–Dom in riga, gen–dic in
 * colonna, una cella per giorno accesa se quel giorno ha una seduta) e in
 * fondo quattro numeri: Streak, Settimana attuale x/5, Sedute nell'anno,
 * Migliore mese.
 *
 * I numeri vengono dal logbook vero (`window.BD_LB.sedute`, date gg/mm/aaaa):
 *  - la griglia accende solo i giorni in cui UNA data è davvero registrata
 *    (più sedute nello stesso giorno = cella più chiara);
 *  - lo streak sono i giorni di fila con una seduta, fino a oggi o ieri: se
 *    l'ultima seduta è più vecchia, è zero e la card lo dice;
 *  - la settimana attuale conta le sedute da lunedì a oggi; il totale («/ 5»)
 *    è quello che il programma dice (gg/sett). Senza quel dato il numero
 *    resta da solo, col motivo;
 *  - il migliore mese è quello con più sedute dell'anno;
 *  - senza logbook letto, griglia e numeri dicono perché sono vuoti.
 *
 * Nessuna lettura nuova: si legge il logbook che la pagina ha già.
 */

export const GIORNI = ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"];
export const MESI = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];
export const TRATTINO = "\u2014";

function due(x) { return (x < 10 ? "0" : "") + x; }
function iso(d) { return d.getFullYear() + "-" + due(d.getMonth() + 1) + "-" + due(d.getDate()); }

/* "gg/mm/aaaa" (la data delle sedute del logbook) → Date, o null. */
export function dataSeduta(d) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(d || "").trim());
  if (m) return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  const n = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || "").trim());
  return n ? new Date(Number(n[1]), Number(n[2]) - 1, Number(n[3])) : null;
}

/* Quante sedute per giorno: chiave "AAAA-MM-GG" → numero di sedute. */
export function sedutePerGiorno(sedute) {
  const per = Object.create(null);
  (Array.isArray(sedute) ? sedute : []).forEach((s) => {
    const d = dataSeduta(s && s.d);
    if (!d) return;
    const k = iso(d);
    per[k] = (per[k] || 0) + 1;
  });
  return per;
}

/* La griglia dell'anno: una colonna per settimana (da lunedì a domenica),
 * dal lunedì della settimana del 1° gennaio alla domenica della settimana del
 * 31 dicembre. Le celle fuori dall'anno non si accendono. */
export function grigliaAnno(sedute, anno, oggi) {
  const per = sedutePerGiorno(sedute);
  const primo = new Date(anno, 0, 1);
  const ultimo = new Date(anno, 11, 31);
  const lun = (d) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
  const inizio = lun(primo);
  const fine = new Date(lun(ultimo).getTime());
  fine.setDate(fine.getDate() + 6);
  const settimane = Math.round((fine - inizio) / (7 * 86400000)) + 1;
  const celle = [];
  for (let i = 0; i < settimane * 7; i += 1) {
    const d = new Date(inizio.getFullYear(), inizio.getMonth(), inizio.getDate() + i);
    const dentro = d.getFullYear() === anno;
    const k = iso(d);
    const n = dentro ? (per[k] || 0) : 0;
    celle.push({ iso: k, dentro, riga: i % 7, colonna: Math.floor(i / 7), sedute: n, livello: n === 0 ? 0 : n >= 2 ? 2 : 1 });
  }
  const mesi = [];
  for (let m = 0; m < 12; m += 1) {
    const dm = new Date(anno, m, 1);
    const col = Math.floor((dm - inizio) / (7 * 86400000));
    mesi.push({ mese: m, nome: MESI[m], colonna: col });
  }
  return { anno, settimane, celle, mesi, perGiorno: per };
}

/* I giorni di fila con una seduta, fino a oggi (o a ieri se oggi non c'è
 * ancora una seduta). */
export function streak(sedute, oggi) {
  const per = sedutePerGiorno(sedute);
  const base = oggi instanceof Date && !isNaN(oggi) ? oggi : new Date();
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  if (!per[iso(d)]) d.setDate(d.getDate() - 1);
  let n = 0;
  while (per[iso(d)]) { n += 1; d.setDate(d.getDate() - 1); }
  return n;
}

/* Le sedute fra lunedì e domenica della settimana di `oggi`. */
export function settimanaAttuale(sedute, oggi) {
  const per = sedutePerGiorno(sedute);
  const base = oggi instanceof Date && !isNaN(oggi) ? oggi : new Date();
  const lun = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  lun.setDate(lun.getDate() - ((lun.getDay() + 6) % 7));
  let fatte = 0;
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(lun.getFullYear(), lun.getMonth(), lun.getDate() + i);
    fatte += per[iso(d)] || 0;
  }
  return { fatte, da: iso(lun), a: iso(new Date(lun.getFullYear(), lun.getMonth(), lun.getDate() + 6)) };
}

export function seduteAnno(sedute, anno) {
  const per = sedutePerGiorno(sedute);
  return Object.keys(per).filter((k) => k.slice(0, 4) === String(anno)).reduce((a, k) => a + per[k], 0);
}

export function miglioreMese(sedute, anno) {
  const per = sedutePerGiorno(sedute);
  const perMese = new Array(12).fill(0);
  Object.keys(per).forEach((k) => {
    if (k.slice(0, 4) !== String(anno)) return;
    perMese[Number(k.slice(5, 7)) - 1] += per[k];
  });
  let max = 0;
  let idx = -1;
  perMese.forEach((n, i) => { if (n > max) { max = n; idx = i; } });
  return idx < 0 ? null : { mese: idx, nome: MESI[idx], sedute: max };
}

export function contiMonitorAnnuale(opzioni) {
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const oggi = o.oggi instanceof Date ? o.oggi : new Date();
  if (!Array.isArray(o.sedute)) {
    return { letto: false, motivo: o.motivo || "logbook non ancora letto", griglia: null, streak: null,
      settimana: null, anno: null, migliore: null, previste: null };
  }
  const anno = Number(o.anno) > 0 ? Number(o.anno) : oggi.getFullYear();
  const previste = Number(o.giorniSettimana) > 0 ? Math.round(Number(o.giorniSettimana)) : null;
  return {
    letto: true,
    motivo: null,
    anno,
    griglia: grigliaAnno(o.sedute, anno, oggi),
    streak: streak(o.sedute, oggi),
    settimana: settimanaAttuale(o.sedute, oggi),
    previste,
    annoSedute: seduteAnno(o.sedute, anno),
    migliore: miglioreMese(o.sedute, anno)
  };
}

function n(doc, tag, classe, testo) {
  const e = doc.createElement(tag);
  if (classe) e.className = classe;
  if (testo != null) e.textContent = String(testo);
  return e;
}

/* Disegna griglia e quattro numeri dentro [data-ma-monitor]. */
export function pittaMonitorAnnuale(doc, opzioni) {
  if (!doc || !doc.querySelector) return { pittato: false };
  const blocco = doc.querySelector("[data-ma-monitor]");
  if (!blocco) return { pittato: false };
  const c = contiMonitorAnnuale(opzioni);

  const griglia = blocco.querySelector("[data-ma-griglia-vivo]");
  if (griglia) {
    griglia.textContent = "";
    if (!c.letto) {
      griglia.appendChild(n(doc, "p", "p7-note2", "Il logbook non è ancora stato letto: la griglia si riempie quando arrivano le sedute."));
    } else {
      const g = c.griglia;
      griglia.setAttribute("data-anno", String(g.anno));
      griglia.style.setProperty("--ma-sett", String(g.settimane));
      const mesi = n(doc, "div", "ma-mesi");
      g.mesi.forEach((m) => {
        const s = n(doc, "span", "", m.nome);
        s.style.gridColumn = (m.colonna + 1) + " / span 2";
        mesi.appendChild(s);
      });
      griglia.appendChild(mesi);
      const corpo = n(doc, "div", "ma-corpo");
      const gg = n(doc, "div", "ma-giorni");
      GIORNI.forEach((x) => gg.appendChild(n(doc, "span", "", x)));
      corpo.appendChild(gg);
      const celle = n(doc, "div", "ma-celle");
      g.celle.forEach((x) => {
        const cel = n(doc, "i", "ma-c" + (x.dentro ? " l" + x.livello : " fuori"));
        cel.style.gridColumn = String(x.colonna + 1);
        cel.style.gridRow = String(x.riga + 1);
        if (x.dentro) {
          cel.setAttribute("data-data", x.iso);
          cel.title = x.iso.split("-").reverse().join("/") + " \u00b7 " +
            (x.sedute ? x.sedute + (x.sedute === 1 ? " seduta" : " sedute") : "nessuna seduta registrata");
        }
        celle.appendChild(cel);
      });
      corpo.appendChild(celle);
      griglia.appendChild(corpo);
      griglia.appendChild(n(doc, "p", "ma-leg",
        "Ogni colonna è una settimana (da lunedì a domenica), ogni riga un giorno. Una cella accesa è un giorno con una seduta nel logbook: qui nessun giorno si accende a stima."));
    }
  }

  const card = (chiave) => blocco.querySelector('[data-ma-k="' + chiave + '"]');
  const scrivi = (chiave, valore, motivo) => {
    const c1 = card(chiave);
    if (!c1) return;
    const v = c1.querySelector("[data-ma-val]");
    const m = c1.querySelector("[data-ma-motivo]");
    const barra = c1.querySelector("[data-ma-barra] i");
    if (v) v.textContent = valore;
    if (m) m.textContent = motivo || "";
    if (barra) barra.style.width = String(c1.__percento != null ? c1.__percento : 0) + "%";
    c1.setAttribute("data-stato", valore === TRATTINO ? "vuoto" : "letto");
  };

  if (c.letto) {
    scrivi("streak", String(c.streak), c.streak > 0 ? "giorni di fila" : "nessuna seduta oggi o ieri: lo streak riparte dalla prossima");
    const cs = card("settimana");
    if (cs) { cs.__percento = c.previste ? Math.min(100, Math.round((c.settimana.fatte / c.previste) * 100)) : 0; }
    scrivi("settimana", c.settimana.fatte + (c.previste ? " / " + c.previste : ""),
      c.previste
        ? "sedute completate (" + c.settimana.da.split("-").reverse().join("/") + " \u2013 " + c.settimana.a.split("-").reverse().join("/") + ")"
        : "sedute questa settimana: il programma non dice quante a settimana");
    scrivi("anno", String(c.annoSedute), "sedute registrate nel " + c.anno);
    scrivi("migliore", c.migliore ? c.migliore.nome : TRATTINO,
      c.migliore ? c.migliore.sedute + (c.migliore.sedute === 1 ? " seduta" : " sedute") + " nel mese" : "nessuna seduta registrata nel " + c.anno);
  } else {
    ["streak", "settimana", "anno", "migliore"].forEach((k) => scrivi(k, TRATTINO, c.motivo));
  }
  return { pittato: true, conti: c };
}

/* Aggancio della tab: legge il logbook della pagina e ridipinge quando
 * arrivano le sedute o la settimana del programma. */
export function collegaMonitorAnnuale(win, opzioni) {
  const w = win && win.document ? win : (typeof window !== "undefined" ? window : null);
  if (!w || !w.document) return null;
  const doc = w.document;
  if (!doc.querySelector("[data-ma-monitor]")) return null;
  const base = opzioni && typeof opzioni === "object" ? opzioni : {};

  const giorniSettimana = () => {
    const ov = w.__BDOV_ULTIMO;
    if (ov && ov.programma && Number(ov.programma.giorni) > 0) return Number(ov.programma.giorni);
    return null;
  };
  const pitta = () => {
    const LB = w.BD_LB;
    const letto = !!(LB && (w.BD_LB_SEED || LB.fonte));
    return pittaMonitorAnnuale(doc, {
      sedute: letto ? (LB.sedute || []) : null,
      oggi: base.oggi instanceof Date ? base.oggi : new Date(),
      giorniSettimana: giorniSettimana(),
      motivo: letto ? null : "il logbook non è ancora stato letto"
    });
  };
  w.BD_MONITOR_ANNUALE = { pitta };
  pitta();
  if (!w.__BD_MA_AGGANCIATO) {
    w.__BD_MA_AGGANCIATO = true;
    ["bd-sedute", "bd-settimana"].forEach((ev) => w.addEventListener(ev, () => { try { pitta(); } catch (e) { /* niente */ } }));
    if (w.BD_LB && typeof w.BD_LB.tutto === "function") {
      const prima = w.BD_LB.tutto;
      w.BD_LB.tutto = function () {
        const r = prima.apply(this, arguments);
        try { pitta(); } catch (e) { /* niente */ }
        return r;
      };
    }
  }
  return { stato: "agganciato" };
}

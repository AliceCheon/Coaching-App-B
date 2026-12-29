/* Barbell Diva B — «Monitor annuale»: griglia dell'anno scelto e quattro numeri.
 *
 * Scelte di Alice (29/12/2026, opzioni 1A–7A):
 *  - frecce ‹ anno ›: griglia, sedute dell'anno e migliore mese seguono
 *    l'anno scelto (il 2026 resta raggiungibile anche nel 2027); settimane
 *    di fila e settimana attuale restano di adesso;
 *  - settimane di fila, non giorni: una settimana (lun–dom) con almeno una
 *    seduta continua la serie, i giorni di riposo non la rompono; la
 *    settimana corrente ancora vuota non la azzera finché non finisce;
 *  - un rosa solo nella griglia: giorno con seduta = giorno acceso, il
 *    numero di sedute resta nel tooltip;
 *  - contano solo le sedute fatte: bozza/cancellata/annullata esplicite
 *    restano fuori, lo storico vecchio senza stato resta dentro;
 *  - il «/ N» della settimana viene dal programma (gg/sett) letto anche
 *    direttamente dal selettore, così non sparisce se l'Overview si
 *    ridipinge dopo il Monitor;
 *  - nessuna frase di spiegazione: solo etichette corte.
 *
 * I numeri vengono dal logbook vero (`window.BD_LB.sedute`, date gg/mm/aaaa).
 * Nessuna lettura nuova: si legge il logbook che la pagina ha già.
 */

export const GIORNI = ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"];
export const MESI = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];
export const MESI_LUNGHI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno",
  "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
export const TRATTINO = "\u2014";

function due(x) { return (x < 10 ? "0" : "") + x; }
function iso(d) { return d.getFullYear() + "-" + due(d.getMonth() + 1) + "-" + due(d.getDate()); }
function lunediDi(d) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
}

/* "gg/mm/aaaa" (la data delle sedute del logbook) → Date, o null. */
export function dataSeduta(d) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(d || "").trim());
  if (m) return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  const n = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || "").trim());
  return n ? new Date(Number(n[1]), Number(n[2]) - 1, Number(n[3])) : null;
}

/* Stati espliciti che NON sono una seduta fatta. Lo stato arriva in `st`
 * (zona B, da statoDi in comune/logbook.js: status, oppure done
 * true→completed / false→bozza, oppure vuoto) o in `status`/`stato`.
 * Senza stato la seduta conta: lo storico vecchio senza status/done non
 * deve sparire in silenzio. */
const STATI_NON_FATTA = Object.freeze([
  "bozza", "draft", "cancellata", "cancellato", "annullata", "annullato",
  "cancelled", "canceled", "deleted", "eliminata", "eliminato"
]);

export function sedutaContata(s) {
  if (!s || typeof s !== "object") return false;
  let stato = String(s.st != null && s.st !== "" ? s.st
    : (s.status != null && s.status !== "" ? s.status : (s.stato || ""))).trim().toLowerCase();
  if (!stato && s.done === false) stato = "bozza";
  if (STATI_NON_FATTA.indexOf(stato) >= 0) return false;
  const cancellataIl = String(s.deletedAt || s.cancellataIl || "").trim();
  if (cancellataIl) {
    const completataIl = String(s.completedAt || "").trim();
    if (!completataIl || completataIl <= cancellataIl) return false;
  }
  return true;
}

/* Quante sedute fatte per giorno: chiave "AAAA-MM-GG" → numero di sedute. */
export function sedutePerGiorno(sedute) {
  const per = Object.create(null);
  (Array.isArray(sedute) ? sedute : []).forEach((s) => {
    if (!sedutaContata(s)) return;
    const d = dataSeduta(s && (s.d || s.data || s.giorno));
    if (!d) return;
    const k = iso(d);
    per[k] = (per[k] || 0) + 1;
  });
  return per;
}

/* La griglia dell'anno: una colonna per settimana (da lunedì a domenica),
 * dal lunedì della settimana del 1° gennaio alla domenica della settimana del
 * 31 dicembre. Le celle fuori dall'anno non si accendono. Un rosa solo:
 * livello 1 se quel giorno ha almeno una seduta, altrimenti 0. */
export function grigliaAnno(sedute, anno, oggi) {
  const per = sedutePerGiorno(sedute);
  const primo = new Date(anno, 0, 1);
  const ultimo = new Date(anno, 11, 31);
  const inizio = lunediDi(primo);
  const fine = lunediDi(ultimo);
  fine.setDate(fine.getDate() + 6);
  const settimane = Math.round((fine - inizio) / (7 * 86400000)) + 1;
  const celle = [];
  for (let i = 0; i < settimane * 7; i += 1) {
    const d = new Date(inizio.getFullYear(), inizio.getMonth(), inizio.getDate() + i);
    const dentro = d.getFullYear() === anno;
    const k = iso(d);
    const n = dentro ? (per[k] || 0) : 0;
    celle.push({ iso: k, dentro, riga: i % 7, colonna: Math.floor(i / 7), sedute: n, livello: n > 0 ? 1 : 0 });
  }
  const mesi = [];
  for (let m = 0; m < 12; m += 1) {
    const dm = new Date(anno, m, 1);
    const col = Math.floor((dm - inizio) / (7 * 86400000));
    mesi.push({ mese: m, nome: MESI[m], colonna: col });
  }
  return { anno, settimane, celle, mesi, perGiorno: per };
}

/* Settimane di fila con almeno una seduta, fino alla settimana corrente.
 * Se la settimana corrente è ancora vuota non azzera: si parte dalla scorsa,
 * come prima «oggi o ieri» per i giorni. Una settimana intera vuota chiude
 * la serie. */
export function settimaneDiFila(sedute, oggi) {
  const per = sedutePerGiorno(sedute);
  const base = oggi instanceof Date && !isNaN(oggi) ? oggi : new Date();
  const conSeduta = (lun) => {
    for (let i = 0; i < 7; i += 1) {
      const d = new Date(lun.getFullYear(), lun.getMonth(), lun.getDate() + i);
      if (per[iso(d)]) return true;
    }
    return false;
  };
  let lun = lunediDi(base);
  if (!conSeduta(lun)) lun.setDate(lun.getDate() - 7);
  let n = 0;
  while (conSeduta(lun)) { n += 1; lun.setDate(lun.getDate() - 7); }
  return n;
}

/* Nome storico della card: ora sono settimane di fila (scelta 2A). */
export const streak = settimaneDiFila;

/* Le sedute fra lunedì e domenica della settimana di `oggi`. */
export function settimanaAttuale(sedute, oggi) {
  const per = sedutePerGiorno(sedute);
  const base = oggi instanceof Date && !isNaN(oggi) ? oggi : new Date();
  const lun = lunediDi(base);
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
  return idx < 0 ? null : { mese: idx, nome: MESI[idx], nomeLungo: MESI_LUNGHI[idx], sedute: max };
}

export function contiMonitorAnnuale(opzioni) {
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const oggi = o.oggi instanceof Date ? o.oggi : new Date();
  const anno = Number(o.anno) > 0 ? Math.round(Number(o.anno)) : oggi.getFullYear();
  if (!Array.isArray(o.sedute)) {
    return { letto: false, motivo: o.motivo || "logbook non ancora letto", griglia: null,
      settimaneFila: null, streak: null, settimana: null, anno, annoSedute: null,
      migliore: null, previste: null };
  }
  const previste = Number(o.giorniSettimana) > 0 ? Math.round(Number(o.giorniSettimana)) : null;
  const fila = settimaneDiFila(o.sedute, oggi);
  return {
    letto: true,
    motivo: null,
    anno,
    griglia: grigliaAnno(o.sedute, anno, oggi),
    settimaneFila: fila,
    streak: fila,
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

/* Disegna griglia e quattro numeri dentro [data-ma-monitor], e l'anno
 * scelto con le frecce nella testata. */
export function pittaMonitorAnnuale(doc, opzioni) {
  if (!doc || !doc.querySelector) return { pittato: false };
  const blocco = doc.querySelector("[data-ma-monitor]");
  if (!blocco) return { pittato: false };
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const oggi = o.oggi instanceof Date ? o.oggi : new Date();
  const c = contiMonitorAnnuale(o);

  const annoVal = doc.querySelector("[data-ma-anno-val]");
  if (annoVal) annoVal.textContent = String(c.anno);
  const prec = doc.querySelector("[data-ma-anno-prec]");
  const succ = doc.querySelector("[data-ma-anno-succ]");
  if (prec) prec.disabled = c.anno <= 2000;
  if (succ) succ.disabled = c.anno >= oggi.getFullYear();

  const griglia = blocco.querySelector("[data-ma-griglia-vivo]");
  if (griglia) {
    griglia.textContent = "";
    if (!c.letto) {
      griglia.appendChild(n(doc, "p", "p7-note2", "Logbook non ancora letto"));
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
            (x.sedute ? x.sedute + (x.sedute === 1 ? " seduta" : " sedute") : "nessuna seduta");
        }
        celle.appendChild(cel);
      });
      corpo.appendChild(celle);
      griglia.appendChild(corpo);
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

  const etichettaAnno = blocco.querySelector("[data-ma-anno-label]");
  if (etichettaAnno) etichettaAnno.textContent = "Sedute nel " + c.anno;

  if (c.letto) {
    scrivi("streak", String(c.settimaneFila), "con almeno una seduta");
    const cs = card("settimana");
    if (cs) { cs.__percento = c.previste ? Math.min(100, Math.round((c.settimana.fatte / c.previste) * 100)) : 0; }
    scrivi("settimana", c.settimana.fatte + (c.previste ? " / " + c.previste : ""),
      c.previste ? "sedute completate" : "gg/sett non indicato");
    scrivi("anno", String(c.annoSedute), "anno scelto in alto");
    scrivi("migliore", c.migliore ? c.migliore.nome : TRATTINO,
      c.migliore ? c.migliore.sedute + (c.migliore.sedute === 1 ? " seduta" : " sedute") + " nel mese"
        : "nessuna seduta nel " + c.anno);
  } else {
    ["streak", "settimana", "anno", "migliore"].forEach((k) => scrivi(k, TRATTINO, c.motivo));
  }
  return { pittato: true, conti: c };
}

/* I gg/sett del programma: prima la fotografia dell'Overview, altrimenti il
 * selettore vivo nel programma attivo (la stessa fonte di programmaVivo in
 * desktop/index.html). Così il «/ N» c'è anche se l'Overview si ridipinge
 * dopo il Monitor. */
export function giorniSettimanaDaPagina(win) {
  const w = win || (typeof window !== "undefined" ? window : null);
  if (!w) return null;
  const ov = w.__BDOV_ULTIMO;
  if (ov && ov.programma && Number(ov.programma.giorni) > 0) return Number(ov.programma.giorni);
  const doc = w.document;
  const radice = doc && doc.getElementById ? doc.getElementById("programma-attivo") : null;
  if (radice && radice.querySelectorAll) {
    const campi = radice.querySelectorAll(".pr-f");
    for (let i = 0; i < campi.length; i += 1) {
      const lab = campi[i].querySelector(".pr-lab");
      const sel = campi[i].querySelector("select");
      if (lab && sel && /gg\/sett/i.test(lab.textContent || "")) {
        const g = parseInt(sel.value, 10);
        if (Number.isFinite(g) && g > 0) return g;
      }
    }
  }
  return null;
}

/* Aggancio della tab: legge il logbook della pagina, tiene l'anno scelto
 * con le frecce e ridipinge quando arrivano sedute, programma o settimana. */
export function collegaMonitorAnnuale(win, opzioni) {
  const w = win && win.document ? win : (typeof window !== "undefined" ? window : null);
  if (!w || !w.document) return null;
  const doc = w.document;
  if (!doc.querySelector("[data-ma-monitor]")) return null;
  const base = opzioni && typeof opzioni === "object" ? opzioni : {};
  const oggiBase = () => (base.oggi instanceof Date ? base.oggi : new Date());
  let annoScelto = Number(base.anno) > 0 ? Math.round(Number(base.anno)) : oggiBase().getFullYear();

  const pitta = () => {
    const LB = w.BD_LB;
    const letto = !!(LB && (w.BD_LB_SEED || LB.fonte));
    return pittaMonitorAnnuale(doc, {
      sedute: letto ? (LB.sedute || []) : null,
      oggi: oggiBase(),
      anno: annoScelto,
      giorniSettimana: giorniSettimanaDaPagina(w),
      motivo: letto ? null : "logbook non ancora letto"
    });
  };
  const cambiaAnno = (delta) => {
    const annoCorrente = oggiBase().getFullYear();
    annoScelto = Math.max(2000, Math.min(annoCorrente, annoScelto + delta));
    const esito = pitta();
    try {
      w.dispatchEvent(new w.CustomEvent("bd-monitor-anno", { detail: { anno: annoScelto } }));
    } catch (e) { /* la Diva si aggiorna al prossimo giro */ }
    return esito;
  };
  w.BD_MONITOR_ANNUALE = { pitta, cambiaAnno, anno: () => annoScelto };
  pitta();

  const prec = doc.querySelector("[data-ma-anno-prec]");
  const succ = doc.querySelector("[data-ma-anno-succ]");
  if (prec && !prec.__bdMaAgganciato) {
    prec.__bdMaAgganciato = true;
    prec.addEventListener("click", () => { try { cambiaAnno(-1); } catch (e) { /* niente */ } });
  }
  if (succ && !succ.__bdMaAgganciato) {
    succ.__bdMaAgganciato = true;
    succ.addEventListener("click", () => { try { cambiaAnno(1); } catch (e) { /* niente */ } });
  }

  if (!w.__BD_MA_AGGANCIATO) {
    w.__BD_MA_AGGANCIATO = true;
    ["bd-sedute", "bd-settimana", "bd-schermate-telefono"].forEach((ev) =>
      w.addEventListener(ev, () => { try { pitta(); } catch (e) { /* niente */ } }));
    doc.addEventListener("change", (e) => {
      if (e.target && e.target.closest && e.target.closest("#programma-attivo")) {
        try { pitta(); } catch (err) { /* niente */ }
      }
    }, true);
    if (w.BD_LB && typeof w.BD_LB.tutto === "function") {
      const prima = w.BD_LB.tutto;
      w.BD_LB.tutto = function () {
        const r = prima.apply(this, arguments);
        try { pitta(); } catch (e) { /* niente */ }
        return r;
      };
    }
  }
  return { stato: "agganciato", pitta, cambiaAnno, anno: () => annoScelto };
}

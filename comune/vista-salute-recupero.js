/* Barbell Diva B — Salute e recupero (passo 116, audit 28/12/2026).
 *
 * Quattro card in cima — SONNO MEDIA (h), STRESS (/5), GIORNI RIPOSO,
 * MOBILITÀ (/5) — e sotto il «Registro recupero», l'unica tabella dei
 * check-in (scelta Alice 4B): DATA | ENERGIA | SONNO (voto) | SONNO (h) |
 * STRESS | DOMS | FAME | MOBILITÀ | NOTA, voti 1-5.
 *
 * I numeri vengono dai check-in veri del telefono e dal logbook, mai scritti
 * a mano:
 *  - sonno media = media delle ore di sonno (`dettagli.oreSonno`) degli
 *    ultimi 14 giorni che le portano, anche senza i voti del check-in;
 *  - stress e mobilità = media del voto 1-5 degli ultimi 14 check-in che
 *    lo portano (la mobilità è il sesto segnale, scelta Alice 7B; i
 *    check-in vecchi senza mobilità restano validi e non contano);
 *  - ogni card dichiara il periodo dei dati che usa;
 *  - giorni riposo = negli ultimi 7 giorni, quelli senza una seduta nel
 *    logbook (7 meno i giorni con una seduta); senza logbook letto, «—»;
 *  - la nota = quella scritta nel check-in o nella seduta del telefono di
 *    quel giorno (`notaSeduta`), se c'è. Vuoto resta vuoto, mai zero.
 */

import { leggiCheckin, leggiDettagli } from "./checkin-telefono.js";

export const TRATTINO = "\u2014";
export const RIGHE_MAX = 14;
export const GIORNI_RIPOSO = 7;
const MESI = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];

function due(x) { return (x < 10 ? "0" : "") + x; }

export function dataItaliana(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
  return m ? m[3] + "/" + m[2] + "/" + m[1] : TRATTINO;
}

export function numeroIt(v, decimali) {
  if (v == null || !Number.isFinite(Number(v))) return TRATTINO;
  const n = Number(v);
  if (Number.isInteger(decimali)) return n.toFixed(decimali).replace(".", ",");
  return String(n).replace(".", ",");
}

function media(valori) {
  const v = valori.filter((x) => typeof x === "number" && Number.isFinite(x));
  if (!v.length) return null;
  return Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10;
}

function dataDaItaliana(d) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(d || ""));
  return m ? new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])) : null;
}

/* I giorni di riposo: negli ultimi `quanti` giorni (oggi compreso) quanti non
 * hanno una seduta nel logbook. `sedute` = l'elenco del logbook (con `d` in
 * gg/mm/aaaa), `null` se il logbook non è stato letto. */
export function giorniRiposo(sedute, oggi, quanti) {
  if (!Array.isArray(sedute)) return { valore: null, motivo: "logbook non ancora letto" };
  const q = Number(quanti) > 0 ? Math.round(Number(quanti)) : GIORNI_RIPOSO;
  const base = oggi instanceof Date && !isNaN(oggi) ? oggi : new Date();
  const conSeduta = Object.create(null);
  sedute.forEach((s) => {
    const d = dataDaItaliana(s && s.d);
    if (d) conSeduta[d.getFullYear() + "-" + due(d.getMonth() + 1) + "-" + due(d.getDate())] = true;
  });
  let riposo = 0;
  let da = null;
  let a = null;
  for (let i = 0; i < q; i += 1) {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() - i);
    const key = d.getFullYear() + "-" + due(d.getMonth() + 1) + "-" + due(d.getDate());
    if (!conSeduta[key]) riposo += 1;
    const et = d.getDate() + " " + MESI[d.getMonth()];
    if (a == null) a = et;
    da = et;
  }
  return { valore: riposo, giorni: q, da, a, motivo: null };
}

/* I giorni con un check-in vero o con le sole ore di sonno, dal più
 * recente, con tutto quello che portano. Un giorno con le sole ore
 * (Garmin o scritte a mano, senza voti) entra nel registro e nella media
 * del sonno: prima spariva. */
export function righeRegistroRecupero(documenti, opzioni) {
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const limite = Number(o.quanti) > 0 ? Math.round(Number(o.quanti)) : RIGHE_MAX;
  const sedute = Array.isArray(o.sedute) ? o.sedute : [];
  const notaSeduta = Object.create(null);
  sedute.forEach((s) => {
    const d = dataDaItaliana(s && s.d);
    const nota = s && typeof s.notaSeduta === "string" && s.notaSeduta.trim() ? s.notaSeduta.trim()
      : (s && s.jr && s.jr.nt ? String(s.jr.nt).trim() : "");
    if (d && nota) notaSeduta[d.getFullYear() + "-" + due(d.getMonth() + 1) + "-" + due(d.getDate())] = nota;
  });
  const perGiorno = Object.create(null);
  (documenti || []).forEach((d) => {
    const dato = d && d.dato ? d.dato : d || {};
    const ck = leggiCheckin(dato);
    const det = leggiDettagli(dato);
    const ore = det.oreSonno != null && det.oreSonno > 0 ? det.oreSonno : null;
    if (!ck.esiste && ore == null) return;
    const giorno = ck.giorno || String(dato.data || dato.giorno || (d && d.id) || "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(giorno))) return;
    const quando = ck.quando ? ck.quando.getTime() : 0;
    const notaPropria = typeof dato.nota === "string" && dato.nota.trim() ? dato.nota.trim()
      : (det && typeof det.nota === "string" && det.nota.trim() ? det.nota.trim() : "");
    const v = ck.esiste ? ck.valori : {};
    const nuova = {
      giorno,
      quando,
      energia: v.energia != null ? v.energia : null,
      sonnoVoto: v.sonno != null ? v.sonno : null,
      sonno: ore,
      stress: v.stress != null ? v.stress : null,
      doms: v.doms != null ? v.doms : null,
      fame: v.fame != null ? v.fame : null,
      mobilita: v.mobilita != null ? v.mobilita : null,
      nota: notaPropria
    };
    const prima = perGiorno[giorno];
    if (!prima) { perGiorno[giorno] = nuova; return; }
    /* Stesso giorno in due documenti (vecchio + nuovo): campo per campo,
     * il più recente vince solo dove porta un valore vero. */
    const recente = quando >= prima.quando ? nuova : prima;
    const vecchio = recente === nuova ? prima : nuova;
    const unita = { giorno, quando: Math.max(quando, prima.quando) };
    ["energia", "sonnoVoto", "sonno", "stress", "doms", "fame", "mobilita"].forEach((k) => {
      unita[k] = recente[k] != null ? recente[k] : vecchio[k];
    });
    unita.nota = recente.nota || vecchio.nota || "";
    perGiorno[giorno] = unita;
  });
  return Object.keys(perGiorno).sort((a, b) => b.localeCompare(a)).slice(0, limite).map((g) => {
    const r = perGiorno[g];
    return {
      giorno: g,
      data: dataItaliana(g),
      energia: r.energia,
      sonnoVoto: r.sonnoVoto,
      sonno: r.sonno,
      stress: r.stress,
      doms: r.doms,
      fame: r.fame,
      mobilita: r.mobilita,
      nota: r.nota || notaSeduta[g] || ""
    };
  });
}

function periodoDi(giorni) {
  if (!giorni.length) return null;
  const breve = (iso) => {
    const p = String(iso).split("-");
    return Number(p[2]) + " " + MESI[Number(p[1]) - 1];
  };
  const da = breve(giorni[giorni.length - 1]);
  const a = breve(giorni[0]);
  return da === a ? a : da + " \u2013 " + a;
}

/* Media degli ultimi 14 giorni che portano quel valore, col periodo vero. */
function mediaConPeriodo(righeTutte, chiave) {
  const conDato = righeTutte.filter((r) => r[chiave] != null).slice(0, RIGHE_MAX);
  return {
    valore: media(conDato.map((r) => r[chiave])),
    giorni: conDato.length,
    periodo: periodoDi(conDato.map((r) => r.giorno))
  };
}

export function contiSaluteRecupero(documenti, opzioni) {
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const righe = righeRegistroRecupero(documenti, o);
  /* Le medie guardano gli ultimi 14 giorni CON quel dato, anche se nel
   * registro (14 righe) alcuni giorni non lo portano. */
  const tutte = righeRegistroRecupero(documenti, Object.assign({}, o, { quanti: 400 }));
  const sonno = mediaConPeriodo(tutte, "sonno");
  const stress = mediaConPeriodo(tutte, "stress");
  const mobilita = mediaConPeriodo(tutte, "mobilita");
  const riposo = giorniRiposo(o.sedute == null ? null : o.sedute, o.oggi, o.giorniRiposo);
  return {
    righe,
    sonnoMedia: Object.assign({}, sonno, { motivo: sonno.valore == null ? "nessuna ora di sonno registrata" : null }),
    stressMedia: Object.assign({}, stress, { motivo: stress.valore == null ? "nessun voto stress nei check-in" : null }),
    giorniRiposo: riposo,
    mobilita: Object.assign({}, mobilita, { motivo: mobilita.valore == null ? "nessun voto mobilità nei check-in" : null })
  };
}

function n(doc, tag, classe, testo) {
  const e = doc.createElement(tag);
  if (classe) e.className = classe;
  if (testo != null) e.textContent = String(testo);
  return e;
}

function scriviCard(doc, chiave, testoValore, unita, nota) {
  const card = doc.querySelector('[data-sr-card="' + chiave + '"]');
  if (!card) return false;
  const v = card.querySelector("[data-sr-card-v]");
  const u = card.querySelector("[data-sr-card-u]");
  const m = card.querySelector("[data-sr-card-m]");
  if (v) v.textContent = testoValore;
  if (u) u.textContent = unita || "";
  if (m) m.textContent = nota || "";
  card.setAttribute("data-stato", testoValore === TRATTINO ? "vuoto" : "letto");
  return true;
}

/* Riempie le quattro card e il Registro recupero già in pagina. */
export function pittaSaluteRecupero(doc, documenti, opzioni) {
  if (!doc || !doc.querySelector) return { pittato: false };
  const blocco = doc.querySelector("[data-sr-salute]");
  if (!blocco) return { pittato: false };
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const c = contiSaluteRecupero(documenti, o);
  let pittate = 0;
  const didascalia = (m, unitaGiorni) => m.valore == null ? m.motivo
    : "media " + unitaGiorni + (m.periodo ? " \u00b7 " + m.periodo : "");

  if (scriviCard(doc, "sonno",
    c.sonnoMedia.valore == null ? TRATTINO : numeroIt(c.sonnoMedia.valore, 1), "h",
    didascalia(c.sonnoMedia, "ultimi " + c.sonnoMedia.giorni + (c.sonnoMedia.giorni === 1 ? " giorno con dato" : " giorni con dato")))) pittate += 1;
  if (scriviCard(doc, "stress",
    c.stressMedia.valore == null ? TRATTINO : numeroIt(c.stressMedia.valore, 1), "/5",
    didascalia(c.stressMedia, "ultimi " + c.stressMedia.giorni + " check-in"))) pittate += 1;
  if (scriviCard(doc, "riposo",
    c.giorniRiposo.valore == null ? TRATTINO : String(c.giorniRiposo.valore), "",
    c.giorniRiposo.valore == null ? c.giorniRiposo.motivo
      : "ultimi " + c.giorniRiposo.giorni + " giorni (" + c.giorniRiposo.da + " \u2013 " + c.giorniRiposo.a + "), senza una seduta nel logbook")) pittate += 1;
  if (scriviCard(doc, "mobilita",
    c.mobilita.valore == null ? TRATTINO : numeroIt(c.mobilita.valore, 1), "/5",
    didascalia(c.mobilita, "ultimi " + c.mobilita.giorni + " check-in"))) pittate += 1;

  const corpo = blocco.querySelector("[data-sr-reg-righe]");
  const vuoto = blocco.querySelector("[data-sr-reg-vuoto]");
  if (corpo) {
    corpo.textContent = "";
    c.righe.forEach((r) => {
      const tr = n(doc, "tr", "sr2-r");
      tr.setAttribute("data-giorno", r.giorno);
      tr.appendChild(n(doc, "td", "sr2-data", r.data));
      const cella = (valore, testo) => {
        const td = n(doc, "td", valore == null ? "sr2-vuoto-c" : "", valore == null ? TRATTINO : testo);
        tr.appendChild(td);
      };
      cella(r.energia, String(r.energia));
      cella(r.sonnoVoto, String(r.sonnoVoto));
      cella(r.sonno, numeroIt(r.sonno, 1));
      cella(r.stress, String(r.stress));
      cella(r.doms, String(r.doms));
      cella(r.fame, String(r.fame));
      cella(r.mobilita, String(r.mobilita));
      const tdN = n(doc, "td", "sr2-nota", r.nota || TRATTINO);
      if (!r.nota) { tdN.className += " sr2-vuoto-c"; tdN.title = "nessuna nota scritta in questo giorno"; }
      tr.appendChild(tdN);
      corpo.appendChild(tr);
    });
    if (vuoto) vuoto.hidden = c.righe.length > 0;
    pittate += 1;
  }
  return { pittato: pittate > 0, conti: c };
}

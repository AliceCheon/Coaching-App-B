/* Barbell Diva B — Salute e recupero nella forma della foto 03 (passo 116).
 *
 * La foto ha quattro card in cima — SONNO MEDIA (h), STRESS (/5), GIORNI
 * RIPOSO, MOBILITÀ (/5) — e sotto il «Registro recupero»:
 * DATA | SONNO (h) | STRESS (1-5) | DOLORI ARTICOLARI | NOTA.
 *
 * I numeri vengono dai check-in veri del telefono e dal logbook, mai scritti a
 * mano:
 *  - sonno media = media delle ore di sonno (`dettagli.oreSonno`) dei giorni
 *    con un check-in che le porta;
 *  - stress = media del voto 1-5 del check-in;
 *  - giorni riposo = negli ultimi 7 giorni, quelli senza una seduta nel
 *    logbook (7 meno i giorni con una seduta); senza logbook letto, «—»;
 *  - mobilità: nessun campo del check-in la misura (i cinque segnali sono
 *    energia, sonno, DOMS, stress, fame) → resta «—» col motivo;
 *  - «dolori articolari» = il voto DOMS 1-5 del check-in (l'unico dolore che
 *    il questionario chiede), la nota = quella scritta nel check-in o nel
 *    diario della seduta di quel giorno, se c'è.
 *
 * Il resto della pagina (Check-in di oggi, Diario delle sedute, Check-in
 * settimanali, Questionario) resta com'è: questa vista aggiunge il blocco
 * della foto e lo riempie.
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

/* I giorni con un check-in vero, dal più recente, con quello che portano. */
export function righeRegistroRecupero(documenti, opzioni) {
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const limite = Number(o.quanti) > 0 ? Math.round(Number(o.quanti)) : RIGHE_MAX;
  const sedute = Array.isArray(o.sedute) ? o.sedute : [];
  const notaSeduta = Object.create(null);
  sedute.forEach((s) => {
    const d = dataDaItaliana(s && s.d);
    const nota = s && s.jr && s.jr.nt ? String(s.jr.nt).trim() : "";
    if (d && nota) notaSeduta[d.getFullYear() + "-" + due(d.getMonth() + 1) + "-" + due(d.getDate())] = nota;
  });
  const perGiorno = Object.create(null);
  (documenti || []).forEach((d) => {
    const dato = d && d.dato ? d.dato : d || {};
    const ck = leggiCheckin(dato);
    if (!ck.esiste) return;
    const giorno = ck.giorno || (d && d.id) || "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(giorno))) return;
    const det = leggiDettagli(dato);
    const quando = ck.quando ? ck.quando.getTime() : 0;
    const prima = perGiorno[giorno];
    if (prima && prima.quando >= quando) return;
    const ore = Number.isFinite(Number(det.oreSonno)) && det.oreSonno > 0 ? Number(det.oreSonno) : null;
    const notaPropria = typeof dato.nota === "string" && dato.nota.trim() ? dato.nota.trim()
      : (det && typeof det.nota === "string" && det.nota.trim() ? det.nota.trim() : "");
    perGiorno[giorno] = {
      giorno,
      quando,
      sonno: ore,
      stress: ck.valori.stress,
      doms: ck.valori.doms,
      nota: notaPropria || notaSeduta[giorno] || ""
    };
  });
  return Object.keys(perGiorno).sort((a, b) => b.localeCompare(a)).slice(0, limite).map((g) => {
    const r = perGiorno[g];
    return {
      giorno: g,
      data: dataItaliana(g),
      sonno: r.sonno,
      stress: r.stress,
      doms: r.doms,
      nota: r.nota
    };
  });
}

export function contiSaluteRecupero(documenti, opzioni) {
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const righe = righeRegistroRecupero(documenti, o);
  const sonno = media(righe.map((r) => r.sonno));
  const stress = media(righe.map((r) => r.stress));
  const nSonno = righe.filter((r) => r.sonno != null).length;
  const nStress = righe.filter((r) => r.stress != null).length;
  const riposo = giorniRiposo(o.sedute == null ? null : o.sedute, o.oggi, o.giorniRiposo);
  return {
    righe,
    sonnoMedia: { valore: sonno, giorni: nSonno, motivo: sonno == null ? "nessuna ora di sonno nei check-in" : null },
    stressMedia: { valore: stress, giorni: nStress, motivo: stress == null ? "nessun voto stress nei check-in" : null },
    giorniRiposo: riposo,
    mobilita: { valore: null, motivo: "il check-in non chiede la mobilit\u00e0: i cinque segnali sono energia, sonno, DOMS, stress, fame" }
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

  if (scriviCard(doc, "sonno",
    c.sonnoMedia.valore == null ? TRATTINO : numeroIt(c.sonnoMedia.valore, 1), "h",
    c.sonnoMedia.valore == null ? c.sonnoMedia.motivo : "media di " + c.sonnoMedia.giorni + (c.sonnoMedia.giorni === 1 ? " check-in" : " check-in"))) pittate += 1;
  if (scriviCard(doc, "stress",
    c.stressMedia.valore == null ? TRATTINO : numeroIt(c.stressMedia.valore, 1), "/5",
    c.stressMedia.valore == null ? c.stressMedia.motivo : "media di " + c.stressMedia.giorni + " check-in")) pittate += 1;
  if (scriviCard(doc, "riposo",
    c.giorniRiposo.valore == null ? TRATTINO : String(c.giorniRiposo.valore), "",
    c.giorniRiposo.valore == null ? c.giorniRiposo.motivo
      : "ultimi " + c.giorniRiposo.giorni + " giorni (" + c.giorniRiposo.da + " \u2013 " + c.giorniRiposo.a + "), senza una seduta nel logbook")) pittate += 1;
  if (scriviCard(doc, "mobilita", TRATTINO, "/5", c.mobilita.motivo)) pittate += 1;

  const corpo = blocco.querySelector("[data-sr-reg-righe]");
  const vuoto = blocco.querySelector("[data-sr-reg-vuoto]");
  if (corpo) {
    corpo.textContent = "";
    c.righe.forEach((r) => {
      const tr = n(doc, "tr", "sr2-r");
      tr.setAttribute("data-giorno", r.giorno);
      tr.appendChild(n(doc, "td", "sr2-data", r.data));
      const tdS = n(doc, "td", "", r.sonno == null ? TRATTINO : numeroIt(r.sonno, 1));
      if (r.sonno == null) tdS.className = "sr2-vuoto-c";
      tr.appendChild(tdS);
      const tdSt = n(doc, "td", "", r.stress == null ? TRATTINO : String(r.stress));
      if (r.stress == null) tdSt.className = "sr2-vuoto-c";
      tr.appendChild(tdSt);
      const tdD = n(doc, "td", "", r.doms == null ? TRATTINO : r.doms + "/5");
      if (r.doms == null) tdD.className = "sr2-vuoto-c";
      tr.appendChild(tdD);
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

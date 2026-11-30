/* Barbell Diva B — i conti della pagina «Curve di forza» (passo 48, 30/11/2026).
 *
 * La pagina è stata rifatta sul mockup di Alice (30/11/2026): quattro linguette
 * — curva storica, risposta agli stimoli, mappa volume, vista atleta. Questo
 * modulo fa solo i CONTI che quelle linguette mostrano, e li fa su una fonte
 * sola: le sedute del Logbook (`s.d`, `s.ex`, `ex.cs = [kg, reps, rpe, rir]`),
 * le schede del programma e il catalogo esercizi per il distretto. Nessuna
 * lettura nuova, nessun numero inventato.
 *
 * Regole, le stesse del passo 45 (non si cambiano):
 *  - il punto di una seduta è il carico MASSIMO di quella seduta;
 *  - l'1RM è una stima (Epley) e si calcola solo fra 1 e 12 ripetizioni;
 *  - una serie senza peso registrato non è uno zero: resta fuori dal carico e
 *    si conta a parte, dichiarata;
 *  - la settimana è quella che la seduta porta (`w`); se non la porta, la
 *    seduta resta fuori dai conti per settimana e si dichiara.
 */

import { nomePulito } from "./nome-pulito.js";
import { muscoliEsercizio, normalizzaNome } from "./muscoli-b.js";

/* Number(null) fa 0 e Number("") fa 0: un peso non scritto non è zero chili. */
export function numero(valore) {
  if (valore == null || valore === "") return null;
  const v = Number(valore);
  return Number.isFinite(v) ? v : null;
}

function arrotonda(v, cifre) {
  const f = Math.pow(10, cifre == null ? 1 : cifre);
  return Math.round(v * f) / f;
}

export function kgTesto(v) {
  if (v == null) return "\u2014";
  return (Math.round(v * 10) / 10).toString().replace(".", ",") + " kg";
}

export function percentoTesto(v) {
  if (v == null) return "\u2014";
  return (v > 0 ? "+" : v < 0 ? "\u2212" : "") + (Math.round(Math.abs(v) * 10) / 10).toString().replace(".", ",") + "%";
}

/* «2026-10-26» o «26/10/2026» → numero ordinabile. */
export function dataChiave(testo) {
  const s = String(testo || "");
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (iso) return Number(iso[1] + iso[2] + iso[3]);
  const it = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s);
  if (it) return Number(it[3] + it[2].padStart(2, "0") + it[1].padStart(2, "0"));
  return 0;
}

export function dataCorta(testo) {
  const s = String(testo || "");
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (iso) return iso[3] + "/" + iso[2];
  const it = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s);
  if (it) return it[1].padStart(2, "0") + "/" + it[2].padStart(2, "0");
  return s || "\u2014";
}

/* Il distretto principale dell'esercizio.
 *
 * Passo 50 — prima il CATALOGO VIVO (quello che Alice vede nel Database, con
 * le categorie che ha cambiato a mano e gli esercizi custom): la mappa dei
 * muscoli di `muscoli-b.js` è quella confermata a novembre, ma se nel
 * Database lei ha spostato «Leg extension» in Glutei, questa pagina deve dire
 * Glutei. Solo se il catalogo vivo non c'è o non conosce il nome si ripiega
 * sulla mappa. Se nessuno dei due lo conosce resta vuoto: la pagina lo
 * dichiara, non lo inventa. */
function indiceCatalogo(catalogo) {
  const indice = Object.create(null);
  (Array.isArray(catalogo) ? catalogo : []).forEach((v) => {
    const nome = normalizzaNome(v && (v.n || v.nome));
    const gruppo = String((v && (v.g || v.distretto)) || "").trim();
    if (nome && gruppo && indice[nome] === undefined) indice[nome] = gruppo;
  });
  return indice;
}

function distrettoDi(nome, cache, indice) {
  if (cache[nome] !== undefined) return cache[nome];
  let d = "";
  const dalCatalogo = indice ? indice[normalizzaNome(nome)] : undefined;
  if (dalCatalogo) {
    d = dalCatalogo;
  } else {
    try {
      const m = muscoliEsercizio(nome, "", null);
      d = m && m.primari && m.primari.length ? String(m.primari[0] || "") : "";
    } catch (e) {
      d = "";
    }
  }
  cache[nome] = d;
  return d;
}

/* Il cuore: da sedute → serie, punti per esercizio, settimane, distretti. */
export function datiCurve(sedute, opzioni) {
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const indiceDistretti = indiceCatalogo(o.catalogo);
  const cacheDistretti = Object.create(null);
  const per = Object.create(null);
  const seduteOut = [];
  const perSettimana = Object.create(null);
  let seduteConCarico = 0;
  let seduteSenza = 0;
  let seriesenzaCarico = 0;
  let seduteSenzaSettimana = 0;

  (Array.isArray(sedute) ? sedute : []).forEach((s) => {
    if (!s || typeof s !== "object") return;
    const data = String(s.d || "").trim();
    const chiave = dataChiave(data);
    const settimana = numero(s.w);
    const serieSeduta = [];
    let setSeduta = 0;
    let volumeSeduta = 0;
    let e1rmSeduta = null;
    let conCarico = false;

    (Array.isArray(s.ex) ? s.ex : []).forEach((e) => {
      const nome = nomePulito(String((e && (e.np || e.n)) || "").trim());
      if (!nome) return;
      let migliore = null;
      let set = 0;
      let volume = 0;
      (Array.isArray(e.cs) ? e.cs : []).forEach((c) => {
        const kg = numero(c && c[0]);
        if (kg == null) { seriesenzaCarico += 1; return; }
        const reps = numero(c && c[1]);
        set += 1;
        if (reps != null && reps > 0) volume += kg * reps;
        if (!migliore || kg > migliore.kg) migliore = { kg: kg, reps: reps };
      });
      if (!migliore) return;
      conCarico = true;
      const reps = migliore.reps != null && migliore.reps > 0 ? migliore.reps : null;
      const e1rm = reps != null && reps >= 1 && reps <= 12
        ? arrotonda(migliore.kg * (1 + reps / 30), 1)
        : null;
      if (e1rm != null && (e1rmSeduta == null || e1rm > e1rmSeduta)) e1rmSeduta = e1rm;
      setSeduta += set;
      volumeSeduta += volume;
      if (!per[nome]) {
        per[nome] = {
          nome: nome,
          distretto: distrettoDi(nome, cacheDistretti, indiceDistretti),
          punti: [],
          serie: 0,
          settimane: []
        };
      }
      per[nome].serie += set;
      per[nome].punti.push({
        data: data, chiave: chiave, settimana: settimana,
        kg: migliore.kg, reps: reps, e1rm: e1rm,
        serie: set, volume: volume
      });
      serieSeduta.push({ nome: nome, kg: migliore.kg, reps: reps, serie: set, e1rm: e1rm });
    });

    if (!conCarico) { seduteSenza += 1; return; }
    seduteConCarico += 1;
    if (settimana == null) seduteSenzaSettimana += 1;

    seduteOut.push({
      data: data, chiave: chiave, settimana: settimana,
      scheda: String(s.sc || "").trim(),
      nome: String(s.nm || "").trim(),
      set: setSeduta, volume: volumeSeduta, e1rm: e1rmSeduta,
      esercizi: serieSeduta,
      nota: s.jr && s.jr.nt ? String(s.jr.nt) : ""
    });

    if (settimana != null) {
      if (!perSettimana[settimana]) perSettimana[settimana] = { numero: settimana, set: 0, volume: 0, e1rm: [], sedute: 0, esercizi: Object.create(null) };
      const w = perSettimana[settimana];
      w.set += setSeduta;
      w.volume += volumeSeduta;
      w.sedute += 1;
      if (e1rmSeduta != null) w.e1rm.push(e1rmSeduta);
      serieSeduta.forEach((x) => { w.esercizi[x.nome] = true; });
    }
  });

  /* Ogni esercizio: un punto per seduta, tenendo il carico massimo di quel
   * giorno (una scheda ripetuta non fa due punti). */
  const esercizi = Object.keys(per).map((k) => {
    const voce = per[k];
    const perData = Object.create(null);
    voce.punti.forEach((p) => {
      const attuale = perData[p.data];
      if (!attuale || p.kg > attuale.kg) perData[p.data] = p;
    });
    const punti = Object.keys(perData)
      .sort((a, b) => (perData[a].chiave || 0) - (perData[b].chiave || 0))
      .map((d) => perData[d]);
    const prima = punti.length ? punti[0] : null;
    const ultima = punti.length ? punti[punti.length - 1] : null;
    const e1rmPunti = punti.filter((p) => p.e1rm != null);
    const conRecord = punti.reduce((a, p) => (!a || p.kg > a.kg ? p : a), null);
    const e1rmPrima = e1rmPunti.length ? e1rmPunti[0].e1rm : null;
    const e1rmUltima = e1rmPunti.length ? e1rmPunti[e1rmPunti.length - 1].e1rm : null;
    const deltaPct = prima && ultima && prima.kg > 0
      ? arrotonda(((ultima.kg - prima.kg) / prima.kg) * 100, 1) : null;
    return {
      nome: voce.nome,
      distretto: voce.distretto,
      punti: punti,
      serie: voce.serie,
      prima: prima,
      ultima: ultima,
      delta: prima && ultima ? arrotonda(ultima.kg - prima.kg, 1) : null,
      deltaPct: deltaPct,
      e1rmPrima: e1rmPrima,
      e1rmUltima: e1rmUltima,
      e1rmDelta: e1rmPrima != null && e1rmUltima != null ? arrotonda(e1rmUltima - e1rmPrima, 1) : null,
      e1rmDeltaPct: e1rmPrima != null && e1rmUltima != null && e1rmPrima > 0
        ? arrotonda(((e1rmUltima - e1rmPrima) / e1rmPrima) * 100, 1) : null,
      record: conRecord ? { kg: conRecord.kg, data: conRecord.data, settimana: conRecord.settimana } : null,
      stimaUltima: ultima ? ultima.e1rm : null
    };
  }).sort((a, b) => b.punti.length - a.punti.length || a.nome.localeCompare(b.nome, "it"));

  const settimane = Object.keys(perSettimana)
    .map((k) => Number(k))
    .sort((a, b) => a - b)
    .map((n) => {
      const w = perSettimana[n];
      const e1rm = w.e1rm.length ? arrotonda(w.e1rm.reduce((a, b) => a + b, 0) / w.e1rm.length, 1) : null;
      return {
        numero: n, set: w.set, volume: w.volume, e1rm: e1rm,
        sedute: w.sedute, esercizi: Object.keys(w.esercizi).length
      };
    });

  /* Il distretto: serie spese e risposta dell'e1RM. Gli esercizi che né il
   * catalogo vivo né la mappa conoscono finiscono in fondo, sotto un nome che
   * si capisce («Non in catalogo»), con i loro nomi elencati: prima erano in
   * cima come «non riconosciuto» con centinaia di serie, e sembrava un errore
   * della pagina invece che un nome da sistemare nel Database (30/11/2026). */
  const perDistretto = Object.create(null);
  const nonRiconosciuti = [];
  esercizi.forEach((e) => {
    const noto = Boolean(e.distretto);
    const nome = noto ? e.distretto : "Non in catalogo";
    if (!noto && nonRiconosciuti.indexOf(e.nome) === -1) nonRiconosciuti.push(e.nome);
    if (!perDistretto[nome]) perDistretto[nome] = { nome: nome, set: 0, esercizi: 0, conRisposta: [], noto: noto };
    const d = perDistretto[nome];
    d.set += e.serie;
    d.esercizi += 1;
    if (noto && e.e1rmDeltaPct != null) d.conRisposta.push(e.e1rmDeltaPct);
  });
  const distretti = Object.keys(perDistretto).map((k) => {
    const d = perDistretto[k];
    const media = d.conRisposta.length
      ? arrotonda(d.conRisposta.reduce((a, b) => a + b, 0) / d.conRisposta.length, 1) : null;
    return {
      nome: d.nome, set: d.set, esercizi: d.esercizi, noto: d.noto,
      risposta: media,
      conRisposta: d.conRisposta.length,
      esito: !d.noto ? "ignoto" : media == null ? "" : media > 1 ? "sale" : media < -1 ? "cala" : "fermo"
    };
  }).sort((a, b) => (a.noto === b.noto ? (b.set - a.set || a.nome.localeCompare(b.nome, "it")) : a.noto ? -1 : 1));

  /* Le zone, sull'ultima seduta di ogni esercizio (reps del carico massimo). */
  const zone = { forza: { esercizi: 0, set: 0 }, ipertrofia: { esercizi: 0, set: 0 }, resistenza: { esercizi: 0, set: 0 } };
  esercizi.forEach((e) => {
    if (!e.ultima || e.ultima.reps == null) return;
    const z = zonaDi(e.ultima.reps);
    if (!z) return;
    zone[z].esercizi += 1;
    zone[z].set += e.ultima.serie || 0;
  });

  return {
    esercizi: esercizi,
    sedute: seduteOut.sort((a, b) => (a.chiave || 0) - (b.chiave || 0)),
    settimane: settimane,
    distretti: distretti,
    nonRiconosciuti: nonRiconosciuti,
    zone: zone,
    conteggi: {
      seduteConCarico: seduteConCarico,
      seduteSenza: seduteSenza,
      seriesenzaCarico: seriesenzaCarico,
      seduteSenzaSettimana: seduteSenzaSettimana,
      eserciziConCarico: esercizi.length,
      settimaneCoperte: settimane.length
    }
  };
}

/* Le tre zone del mockup: 1-6 forza, 7-12 ipertrofia, oltre resistenza. */
export function zonaDi(reps) {
  const r = numero(reps);
  if (r == null || r <= 0) return "";
  if (r <= 6) return "forza";
  if (r <= 12) return "ipertrofia";
  return "resistenza";
}

export const ZONA_TESTO = Object.freeze({ forza: "Forza", ipertrofia: "Ipertrofia", resistenza: "Resistenza" });
export const ZONA_RANGE = Object.freeze({ forza: "1-6", ipertrofia: "7-12", resistenza: "13+" });

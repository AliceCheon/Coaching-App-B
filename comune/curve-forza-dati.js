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

/* Passo 54 — le categorie assegnate a mano dalla pagina («Nomi da
 * sistemare»): stanno nel campo `categorieEsercizi` del documento del
 * catalogo, con la chiave già normalizzata. Anche qui la chiave si
 * normalizza, così «Pressa 45°» e «pressa 45» cadono sulla stessa voce. */
function indiceCategorie(categorie) {
  const indice = Object.create(null);
  if (!categorie || typeof categorie !== "object") return indice;
  Object.keys(categorie).forEach((k) => {
    const chiave = normalizzaNome(k);
    const valore = String(categorie[k] == null ? "" : categorie[k]).trim();
    if (chiave && valore && indice[chiave] === undefined) indice[chiave] = valore;
  });
  return indice;
}

/* Passo 55 — l'alias: un nome perdente conta come il vincente. Si segue la
 * catena (massimo cinque passi) così un alias di un alias non gira a vuoto. */
function risolviAlias(nome, alias) {
  let chiave = normalizzaNome(nome);
  if (!alias || typeof alias !== "object") return chiave;
  for (let i = 0; i < 5; i += 1) {
    const dopo = alias[chiave];
    if (!dopo || dopo === chiave) break;
    chiave = normalizzaNome(dopo);
  }
  return chiave;
}

/* L'ordine (passo 54): prima il catalogo vivo (quello che Alice vede nel
 * Database, con le categorie che ha cambiato e gli esercizi custom), poi le
 * categorie assegnate a mano — che valgono anche per i nomi che il catalogo
 * non ha —, e solo alla fine la mappa dei muscoli di B. Se nessuno dei tre
 * conosce il nome resta vuoto: la pagina lo dichiara, non lo inventa. */
function distrettoDi(nome, cache, indice, indiceCat, alias) {
  if (cache[nome] !== undefined) return cache[nome];
  let d = "";
  /* Passo 55 — se il nome ha un alias conta come il vincente: le sedute
   * vecchie finiscono nel distretto giusto senza riscrivere niente. */
  const chiave = risolviAlias(nome, alias);
  const dalCatalogo = indice ? indice[chiave] : undefined;
  if (dalCatalogo) {
    d = dalCatalogo;
  } else {
    const dallaCategoria = indiceCat ? indiceCat[chiave] : undefined;
    if (dallaCategoria) d = dallaCategoria;
  }
  if (!d) {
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

/* I muscoli di un nome, una volta sola: la mappa è la stessa per tutte le
 * sedute, e chiamarla a ogni riga sarebbe lavoro inutile. */
function muscoliDiFactory() {
  const cache = Object.create(null);
  return (nome) => {
    if (cache[nome] !== undefined) return cache[nome];
    let m = null;
    try {
      m = muscoliEsercizio(nome, "", null);
    } catch (e) {
      m = null;
    }
    const out = m
      ? { primari: (m.primari || []).slice(), secondari: (m.secondari || []).slice() }
      : { primari: [], secondari: [] };
    cache[nome] = out;
    return out;
  };
}

/* Il segno di un gettone: + quando cresce, − quando cala, fermo quando non
 * cambia. `soglia` è la differenza minima perché conti (l'e1RM ha mezzo chilo
 * di tolleranza, le serie e le ripetizioni nessuna). */
function segnoDelta(prima, dopo, soglia) {
  const a = numero(prima);
  const b = numero(dopo);
  if (a == null || b == null || a === 0) return "fermo";
  const d = b - a;
  if (Math.abs(d) <= soglia) return "fermo";
  return d > 0 ? "su" : "giu";
}

/* Le fasce di ripetizioni (passo 52): il confronto del carico si fa dentro la
 * fascia più usata, perché cambiare fascia cambia anche il lavoro. */
const FASCE_REP = [[1, 2], [3, 5], [6, 7], [8, 10], [11, 12], [13, 15], [16, 99]];
export function fasciaRep(reps) {
  const r = numero(reps);
  if (r == null || r <= 0) return null;
  for (let i = 0; i < FASCE_REP.length; i += 1) {
    const a = FASCE_REP[i][0];
    const b = FASCE_REP[i][1];
    if (r >= a && r <= b) return { a: a, b: b, testo: b === 99 ? "16+" : a + "\u2013" + b };
  }
  return null;
}

/* Il corpo in due metà, come nel video di riferimento: sopra e sotto. Il
 * distretto decide; quello che non si sa finisce in «altro» e si dichiara. */
const DISTRETTI_ALTO = ["Spalle", "Pettorali", "Dorsali", "Bicipiti", "Tricipiti", "Centro schiena"];
const DISTRETTI_BASSO = ["Quadricipiti", "Femorali", "Glutei", "Adduttori", "Polpacci"];
export function classeDi(distretto) {
  const d = String(distretto || "").trim();
  if (!d) return "altro";
  if (DISTRETTI_ALTO.indexOf(d) !== -1) return "alto";
  if (DISTRETTI_BASSO.indexOf(d) !== -1) return "basso";
  return "altro";
}

/* Il risolutore nome → distretto, fuori da `datiCurve`: lo stesso ordine
 * (catalogo vivo, categorie a mano, mappa di B) serve a chi deve attribuire a
 * un distretto il volume in chili del Logbook senza rifare i conti delle
 * curve. Una sola strada per la stessa domanda: «questo esercizio, dove
 * conta?». */
export function risolutoreDistretti(opzioni) {
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const indice = indiceCatalogo(o.catalogo);
  const indiceCat = indiceCategorie(o.categorie);
  const alias = o.alias && typeof o.alias === "object" ? o.alias : null;
  const cache = Object.create(null);
  return (nome) => distrettoDi(String(nome == null ? "" : nome), cache, indice, indiceCat, alias);
}

/* Il cuore: da sedute → serie, punti per esercizio, settimane, distretti. */
export function datiCurve(sedute, opzioni) {
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const indiceDistretti = indiceCatalogo(o.catalogo);
  const indiceCat = indiceCategorie(o.categorie);
  const alias = o.alias && typeof o.alias === "object" ? o.alias : null;
  const cacheDistretti = Object.create(null);
  const muscoliDi = muscoliDiFactory();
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
      let ripMin = null;
      let ripMax = null;
      let primaAlMax = null;
      (Array.isArray(e.cs) ? e.cs : []).forEach((c) => {
        const kg = numero(c && c[0]);
        if (kg == null) { seriesenzaCarico += 1; return; }
        const reps = numero(c && c[1]);
        set += 1;
        if (reps != null && reps > 0) {
          volume += kg * reps;
          ripMin = ripMin == null ? reps : Math.min(ripMin, reps);
          ripMax = ripMax == null ? reps : Math.max(ripMax, reps);
        }
        if (!migliore || kg > migliore.kg) migliore = { kg: kg, reps: reps };
      });
      if (!migliore) return;
      /* La PRIMA serie al carico massimo della seduta: è quella su cui la
       * «prossima progressione» propone una ripetizione in più, come nel video
       * di riferimento. Si cerca dopo aver letto tutte le serie. */
      for (let i = 0; i < (Array.isArray(e.cs) ? e.cs.length : 0); i += 1) {
        const c = e.cs[i];
        if (numero(c && c[0]) === migliore.kg) {
          primaAlMax = { kg: migliore.kg, reps: numero(c && c[1]) };
          break;
        }
      }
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
          distretto: distrettoDi(nome, cacheDistretti, indiceDistretti, indiceCat, alias),
          punti: [],
          serie: 0,
          settimane: []
        };
      }
      per[nome].serie += set;
      per[nome].punti.push({
        data: data, chiave: chiave, settimana: settimana,
        scheda: String(s.sc || "").trim(),
        kg: migliore.kg, reps: reps, e1rm: e1rm,
        serie: set, volume: volume,
        ripMin: ripMin, ripMax: ripMax,
        primaAlMax: primaAlMax || { kg: migliore.kg, reps: reps }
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
    /* Passo 51 — i muscoli dell'esercizio, dalla mappa di B (primari e
     * secondari). Servono alla mappa anatomica e ai ruoli: primario =
     * distretto su cui l'esercizio è contato (il primo primario, o la
     * categoria del Database), sinergico = gli altri muscoli della mappa.
     * La mappa non ha «indiretto» né «stabilizzatore»: non si inventano. */
    const muscoli = muscoliDi(voce.nome);
    const secondari = (muscoli.secondari || []).filter((d) => d !== voce.distretto);
    const settimaneViste = [];
    punti.forEach((x) => {
      if (x.settimana != null && settimaneViste.indexOf(x.settimana) === -1) settimaneViste.push(x.settimana);
    });
    /* Le sedute possono portare schede diverse: la scheda dell'esercizio è
     * quella dell'ultima seduta in cui compare (quella che si sta facendo). */
    const scheda = ultima && ultima.scheda ? ultima.scheda : "";
    /* Passo 52 — la fascia di ripetizioni più usata (quella con più
     * sedute): è lì che si confronta il carico, dall'inizio alla fine. */
    const fasce = Object.create(null);
    punti.forEach((p) => {
      const f = fasciaRep(p.reps);
      if (!f) return;
      const k = f.a + "-" + f.b;
      if (!fasce[k]) fasce[k] = { fascia: f, conteggio: 0 };
      fasce[k].conteggio += 1;
    });
    let fascia = null;
    Object.keys(fasce).forEach((k) => {
      if (!fascia || fasce[k].conteggio > fascia.conteggio) fascia = fasce[k];
    });
    const inFascia = fascia
      ? punti.filter((p) => {
        const f = fasciaRep(p.reps);
        return f && f.a === fascia.fascia.a && f.b === fascia.fascia.b;
      })
      : [];
    const bandaPrima = inFascia.length ? inFascia[0] : null;
    const bandaUltima = inFascia.length ? inFascia[inFascia.length - 1] : null;
    /* Il lavoro della seduta è kg × ripetizioni, la somma delle serie
     * con le ripetizioni scritte. La percentuale confronta la prima e
     * l'ultima seduta: è il metro al posto dell'1RM. */
    const lavoroPct = prima && ultima && prima.volume > 0
      ? arrotonda(((ultima.volume - prima.volume) / prima.volume) * 100, 1) : null;
    /* Passo 53 — una riga per settimana: il carico massimo e il lavoro di
     * quella settimana. Serve a due domande: quante settimane di fila restano
     * senza un nuovo massimo, e se il lavoro settimanale si è fermato. */
    const perSett = Object.create(null);
    punti.forEach((p) => {
      if (p.settimana == null) return;
      if (!perSett[p.settimana]) perSett[p.settimana] = { numero: p.settimana, kg: 0, volume: 0, serie: 0 };
      const w = perSett[p.settimana];
      if (p.kg > w.kg) w.kg = p.kg;
      w.volume += p.volume || 0;
      w.serie += p.serie || 0;
    });
    const settimaneE = Object.keys(perSett).map((k) => perSett[k]).sort((a, b) => a.numero - b.numero);
    let recordKg = 0;
    const nuoviMassimi = settimaneE.map((w) => {
      const nuovo = w.kg > recordKg;
      if (nuovo) recordKg = w.kg;
      return nuovo;
    });
    let settimaneFerme = 0;
    for (let i = nuoviMassimi.length - 1; i >= 0 && !nuoviMassimi[i]; i -= 1) settimaneFerme += 1;
    const lavoroUltimaSett = settimaneE.length ? settimaneE[settimaneE.length - 1].volume : null;
    const lavoroSettPrima = settimaneE.length > 1 ? settimaneE[settimaneE.length - 2].volume : null;
    /* «Fermo» è una regola dichiarata: il lavoro dell'ultima settimana
     * non supera del 2% quello della settimana prima. Senza una settimana
     * prima non si può dire fermo, e non si dice. */
    const volumeFermo = lavoroUltimaSett != null && lavoroSettPrima != null
      ? lavoroUltimaSett <= lavoroSettPrima * 1.02 : false;

    const tokens = {
      kg: segnoDelta(prima && prima.kg, ultima && ultima.kg, 0),
      volume: segnoDelta(prima && prima.volume, ultima && ultima.volume, 0),
      reps: segnoDelta(prima && prima.reps, ultima && ultima.reps, 0),
      serie: segnoDelta(prima && prima.serie, ultima && ultima.serie, 0)
    };
    return {
      nome: voce.nome,
      distretto: voce.distretto,
      muscoli: muscoli,
      secondari: secondari,
      classe: classeDi(voce.distretto),
      scheda: scheda,
      settimane: settimaneViste.length,
      serieSettimana: settimaneViste.length ? arrotonda(voce.serie / settimaneViste.length, 1) : null,
      settimaneFerme: settimaneFerme,
      volumeFermo: volumeFermo,
      /* Passo 52 — il lavoro e la fascia di ripetizioni al posto dell'1RM. */
      lavoroPct: lavoroPct,
      fascia: fascia ? fascia.fascia : null,
      bandaPrima: bandaPrima,
      bandaUltima: bandaUltima,
      tokens: tokens,
      punti: punti,
      serie: voce.serie,
      prima: prima,
      ultima: ultima,
      /* La serie su cui si propone la progressione: la prima al carico
       * massimo della prima e dell'ultima seduta. */
      primaAlMax: prima ? prima.primaAlMax : null,
      ultimaAlMax: ultima ? ultima.primaAlMax : null,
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

  /* Passo 53 — «Sto migliorando?»: il lavoro di tutte le serie con le
   * ripetizioni scritte, sommato su tutti gli esercizi, nella prima e
   * nell'ultima seduta di ciascuno. È lo stesso conto della risposta agli
   * stimoli, ma in chili veri invece che in percentuale media. */
  const conConfronto = esercizi.filter((e) => e.lavoroPct != null && e.prima && e.ultima);
  const lavoroPrima = conConfronto.reduce((a, e) => a + (e.prima.volume || 0), 0);
  const lavoroUltima = conConfronto.reduce((a, e) => a + (e.ultima.volume || 0), 0);
  /* Passo 108 — il GIUDIZIO si fa sui CARICHI, non sul volume (parole di
   * Alice: «dice che non sto migliorando ma basato su cosa? Se è solo basato
   * sul volume in meno non va bene, perché in intensità si diminuisce il
   * volume però si aumentano i carichi»). Qui si contano gli esercizi col
   * carico salito, sceso e fermo (confronto fra la prima e l'ultima seduta,
   * carico massimo) e quelli con la stima 1RM che sale o scende: la frase in
   * pagina risponde su questi numeri, e il volume resta un dato in più. */
  const conDeltaKg = conConfronto.filter((e) => e.delta != null);
  const conE1rmDelta = esercizi.filter((e) => e.e1rmDelta != null);
  const lavoro = {
    prima: Math.round(lavoroPrima),
    ultima: Math.round(lavoroUltima),
    pct: lavoroPrima > 0 ? arrotonda(((lavoroUltima - lavoroPrima) / lavoroPrima) * 100, 1) : null,
    eserciziConConfronto: conConfronto.length,
    migliorati: conConfronto.filter((e) => e.lavoroPct > 0.5).length,
    caricoSalito: conConfronto.filter((e) => e.delta != null && e.delta > 0).length,
    /* I tre conti dei carichi: sono loro il metro del miglioramento. */
    caricoGiu: conDeltaKg.filter((e) => e.delta < 0).length,
    caricoFermo: conDeltaKg.filter((e) => e.delta === 0).length,
    conCarico: conDeltaKg.length,
    e1rmSu: conE1rmDelta.filter((e) => e.e1rmDelta > 0).length,
    e1rmGiu: conE1rmDelta.filter((e) => e.e1rmDelta < 0).length,
    conE1rm: conE1rmDelta.length,
    /* «Meno volume, più carichi»: non è un peggioramento, e la frase lo dice. */
    volumeGiuCarichiSu: lavoroPrima > 0
      && arrotonda(((lavoroUltima - lavoroPrima) / lavoroPrima) * 100, 1) < -2
      && conDeltaKg.filter((e) => e.delta > 0).length > conDeltaKg.filter((e) => e.delta < 0).length,
    settimane: Object.keys(perSettimana).length,
    sedute: conConfronto.length ? Math.max.apply(null, conConfronto.map((e) => e.punti.length)) : 0
  };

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

  /* Il distretto (passo 52): serie spese, risposta del LAVORO e — per la
   * mappa volume — la media a settimana. Gli esercizi del distretto sono
   * quelli che lo hanno come PRIMARIO (una volta per nome): i sinergici si
   * contano a parte, altrimenti ogni panca gonfia le spalle e i 26 esercizi
   * non vogliono dire niente. Gli esercizi che né il catalogo vivo né la
   * mappa conoscono finiscono in fondo, sotto «Non in catalogo», con i loro
   * nomi elencati: non sono un distretto e non hanno una riga. */
  const perDistretto = Object.create(null);
  const nonRiconosciuti = [];
  esercizi.forEach((e) => {
    const noto = Boolean(e.distretto);
    const nome = noto ? e.distretto : "Non in catalogo";
    if (!noto && nonRiconosciuti.indexOf(e.nome) === -1) nonRiconosciuti.push(e.nome);
    if (!perDistretto[nome]) {
      perDistretto[nome] = {
        nome: nome, set: 0, esercizi: 0, conRisposta: [], noto: noto,
        dirette: 0, indirette: 0, primario: [], sinergico: []
      };
    }
    const d = perDistretto[nome];
    d.set += e.serie;
    if (noto && e.lavoroPct != null) d.conRisposta.push(e.lavoroPct);
    /* Serie DIRETTE sul distretto in cui l'esercizio è contato (una volta
     * sola, intere), e serie INDIRETTE sui secondari, a parte, intere. */
    d.dirette += e.serie;
    d.primario.push({ nome: e.nome, serie: e.serie, serieSettimana: e.serieSettimana, scheda: e.scheda });
    (e.secondari || []).forEach((sec) => {
      if (!perDistretto[sec]) {
        perDistretto[sec] = {
          nome: sec, set: 0, esercizi: 0, conRisposta: [], noto: true,
          dirette: 0, indirette: 0, primario: [], sinergico: []
        };
      }
      const s2 = perDistretto[sec];
      s2.indirette += e.serie;
      s2.sinergico.push({ nome: e.nome, serie: e.serie, serieSettimana: e.serieSettimana, scheda: e.scheda });
    });
  });
  /* Il denominatore delle medie: le settimane che portano almeno una seduta
   * con carico. Se nessuna seduta porta la settimana, la media non si fa e
   * la pagina lo dichiara: niente diviso per un numero inventato. */
  const settimaneConCarico = settimane.length;
  const aSettimana = (v) => (settimaneConCarico ? arrotonda(v / settimaneConCarico, 1) : null);
  const distretti = Object.keys(perDistretto).map((k) => {
    const d = perDistretto[k];
    const media = d.conRisposta.length
      ? arrotonda(d.conRisposta.reduce((a, b) => a + b, 0) / d.conRisposta.length, 1) : null;
    /* Gli esercizi del distretto: nome distinto, ruolo primario. I sinergici
     * sono un altro numero, e non gonfiano il primo. */
    const primari = [];
    d.primario.forEach((x) => { if (primari.indexOf(x.nome) === -1) primari.push(x.nome); });
    const sinergici = [];
    d.sinergico.forEach((x) => {
      if (primari.indexOf(x.nome) === -1 && sinergici.indexOf(x.nome) === -1) sinergici.push(x.nome);
    });
    return {
      nome: d.nome, set: d.set, esercizi: primari.length, sinergici: sinergici.length, noto: d.noto,
      risposta: media,
      conRisposta: d.conRisposta.length,
      esito: !d.noto ? "ignoto" : media == null ? "" : media > 1 ? "sale" : media < -1 ? "cala" : "fermo",
      /* I totali restano (servono al dettaglio), ma la pagina mostra le medie
       * a settimana: un periodo lungo non deve far sembrare enorme il carico. */
      dirette: d.dirette,
      indirette: d.indirette,
      totale: d.dirette + d.indirette,
      diretteSettimana: aSettimana(d.dirette),
      indiretteSettimana: aSettimana(d.indirette),
      totaleSettimana: aSettimana(d.dirette + d.indirette),
      primario: d.primario.slice().sort((a, b) => b.serie - a.serie || a.nome.localeCompare(b.nome, "it")),
      sinergico: d.sinergico.slice().sort((a, b) => b.serie - a.serie || a.nome.localeCompare(b.nome, "it"))
    };
  }).sort((a, b) => (a.noto === b.noto
    ? ((b.totaleSettimana == null ? -1 : b.totaleSettimana) - (a.totaleSettimana == null ? -1 : a.totaleSettimana)
      || a.nome.localeCompare(b.nome, "it"))
    : a.noto ? -1 : 1));

  /* I sei numeri della mappa volume (passo 52): MEDIE A SETTIMANA, così il
   * valore non cresce con le settimane e si può confrontare. La «serie
   * diretta» è quella contata sul distretto principale; una serie non si
   * conta due volte nel totale. */
  const noti = distretti.filter((d) => d.noto);
  const mappa = {
    distretti: distretti,
    settimane: settimaneConCarico,
    setDiretti: noti.reduce((a, d) => a + d.dirette, 0),
    setIndiretti: noti.reduce((a, d) => a + d.indirette, 0),
    setDaSecondari: distretti.filter((d) => !d.noto).length,
    distrettiConSerie: noti.filter((d) => d.dirette > 0).length,
    esercizi: esercizi.length,
    eserciziDistinti: noti.reduce((a, d) => a + d.esercizi, 0),
    massimo: noti.reduce((a, d) => Math.max(a, d.totaleSettimana == null ? 0 : d.totaleSettimana), 0)
  };
  mappa.setEffettivi = mappa.setDiretti + mappa.setIndiretti;
  mappa.serieDiretteSettimana = aSettimana(mappa.setDiretti);
  mappa.serieIndiretteSettimana = aSettimana(mappa.setIndiretti);
  mappa.serieEffettiveSettimana = aSettimana(mappa.setEffettivi);
  mappa.percIndiretto = mappa.setEffettivi
    ? Math.round((mappa.setIndiretti / mappa.setEffettivi) * 100) : 0;
  mappa.top = noti.slice().sort((a, b) => (b.totaleSettimana || 0) - (a.totaleSettimana || 0))[0] || null;

  /* La risposta agli stimoli (passo 52): il metro è il LAVORO (kg ×
   * ripetizioni), non l'1RM. La media dei Δ e il verdetto sono una REGOLA
   * DICHIARATA: oltre +2% continua, fra −2% e +2% mantieni, sotto −2% scarica
   * o cambia stimolo. L'«accordo» è quanti esercizi vanno nella stessa
   * direzione del totale: un accordo fra esercizi, non una probabilità. */
  const conDelta = esercizi.filter((e) => e.lavoroPct != null);
  const mediaDi = (elenco) => {
    const valori = elenco.map((e) => e.lavoroPct).filter((v) => v != null);
    return valori.length ? arrotonda(valori.reduce((a, b) => a + b, 0) / valori.length, 1) : null;
  };
  const totale = mediaDi(conDelta);
  const alto = mediaDi(conDelta.filter((e) => e.classe === "alto"));
  const basso = mediaDi(conDelta.filter((e) => e.classe === "basso"));
  const altri = mediaDi(conDelta.filter((e) => e.classe === "altro"));
  const direzione = totale == null ? "" : totale > 2 ? "su" : totale < -2 ? "giu" : "fermo";
  const accordo = conDelta.filter((e) => {
    if (direzione === "su") return e.lavoroPct > 0;
    if (direzione === "giu") return e.lavoroPct < 0;
    return Math.abs(e.lavoroPct) <= 2;
  }).length;
  const stimoli = {
    totale: totale,
    alto: alto,
    basso: basso,
    altri: altri,
    eserciziConDelta: conDelta.length,
    eserciziInCrescita: conDelta.filter((e) => e.lavoroPct > 0.5).length,
    eserciziInCalo: conDelta.filter((e) => e.lavoroPct < -0.5).length,
    accordo: accordo,
    settimane: settimane.length,
    settimaneCoperte: settimane.filter((s2) => s2.set > 0).length,
    verdetto: {
      chiave: direzione,
      testo: direzione === "su" ? "Continua così"
        : direzione === "giu" ? "Scarica o cambia stimolo" : "Mantieni"
    }
  };

  /* Le zone, sull'ultima seduta di ogni esercizio (reps del carico massimo). */
  const zone = { forza: { esercizi: 0, set: 0 }, ipertrofia: { esercizi: 0, set: 0 }, resistenza: { esercizi: 0, set: 0 } };
  esercizi.forEach((e) => {
    if (!e.ultima || e.ultima.reps == null) return;
    const z = zonaDi(e.ultima.reps);
    if (!z) return;
    zone[z].esercizi += 1;
    zone[z].set += e.ultima.serie || 0;
  });

  /* Passo 53 — UNA proposta sola, scelta con una regola che sta scritta in
   * pagina: l'esercizio con più settimane di fila senza un nuovo carico
   * massimo e con il lavoro dell'ultima settimana non in salita. Se le
   * ripetizioni sono già al limite alto della fascia → +2,5 kg; se no
   * → una serie in più a settimana per due settimane. Nessuno fermo →
   * niente da proporre, e si dice. */
  const candidati = esercizi
    .filter((e) => e.settimane >= 3 && e.settimaneFerme >= 2 && e.volumeFermo)
    .sort((a, b) => b.settimaneFerme - a.settimaneFerme
      || (a.lavoroPct == null ? 0 : a.lavoroPct) - (b.lavoroPct == null ? 0 : b.lavoroPct)
      || b.serie - a.serie);
  const proposta = { tipo: "nulla", esercizio: "", distretto: "", settimaneFerme: 0, settimane: 0, ultima: null, fascia: null };
  if (candidati.length) {
    const c = candidati[0];
    const ultimaC = c.ultima;
    const inAlto = Boolean(c.fascia && ultimaC && ultimaC.reps != null && ultimaC.reps >= c.fascia.b);
    proposta.tipo = inAlto ? "kg" : "serie";
    proposta.esercizio = c.nome;
    proposta.distretto = c.distretto;
    proposta.settimaneFerme = c.settimaneFerme;
    proposta.settimane = c.settimane;
    proposta.ultima = ultimaC ? { kg: ultimaC.kg, reps: ultimaC.reps } : null;
    proposta.fascia = c.fascia ? { a: c.fascia.a, b: c.fascia.b, testo: c.fascia.testo } : null;
    proposta.kgNuovo = ultimaC && ultimaC.kg != null ? arrotonda(ultimaC.kg + 2.5, 1) : null;
    proposta.regola = inAlto ? "ripetizioni già al limite alto della fascia" : "ripetizioni non ancora al limite della fascia";
  }

  return {
    lavoro: lavoro,
    proposta: proposta,
    esercizi: esercizi,
    sedute: seduteOut.sort((a, b) => (a.chiave || 0) - (b.chiave || 0)),
    settimane: settimane,
    distretti: distretti,
    mappa: mappa,
    stimoli: stimoli,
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

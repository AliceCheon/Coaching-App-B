/* Barbell Diva B — il conto a SERIE INTERE del Riepilogo volume e della
 * Specializzazione (passo 43, 30/11/2026).
 *
 * Alice: «dentro riepilogo volume non mi piace che escono numeri assurdi, io
 * voglio solo le serie a settimana non calcoli strani». I numeri che non
 * voleva erano i mezzi punti della regola 1 / 0,5 (22,5 · 7,5 · 25).
 *
 * La regola di QUESTE due pagine, una sola:
 *  - una serie conta UNA volta, sul distretto PRINCIPALE dell'esercizio;
 *  - niente pesi, niente indici composti, niente decimali: i totali sono somme
 *    di serie intere;
 *  - l'unico numero derivato e' la media di serie a settimana;
 *  - i distretti secondari si contano a parte, interi, e la pagina lo dichiara
 *    («coinvolto come secondario»).
 *
 * Questo modulo NON e' contaVolume: quella resta com'e' (0,5 ai secondari) e
 * la usano Stress, articolazioni, RED-S e la diagnosi, con i numeri che Alice
 * ha gia' confermato. Qui c'e' un contatore nuovo e separato.
 */

import { contaNelVolume } from "./tecniche-b.js";
import { settimaneDellaRiga, serieNellaSettimana, CAMPI_VOLUME } from "./volume-b.js";

function cella() {
  return { serie: 0, esercizi: [] };
}

/* Il nome dell'esercizio che porta le serie: serve a dire «da dove viene» un
 * numero (Alice, 30/11: «mi sa che dà numeri a caso» → la pagina deve mostrare
 * come nasce il numero). */
function nomeRiga(riga, padre) {
  const suo = testoCampo(primoCampoNome(riga));
  if (suo) return suo;
  return padre ? testoCampo(primoCampoNome(padre)) : "";
}

/* Un numero intero: le serie si contano intere. Una mezza serie scritta per
 * errore nel documento si arrotonda alla serie piu' vicina (mai un decimale
 * in pagina). */
function intero(valore) {
  const n = Number(valore);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.max(0, Math.round(n));
}

/* Il conto.
 * `righe`: elenco piatto, ognuna con settimane, primari e secondari (la forma
 * che esce da righeDalleSchede, la stessa di contaVolume).
 * `opzioni.quante` = quante colonne mostrare; le settimane mai scritte restano
 * vuote (zero serie, non «zero lavoro»).
 *
 * Ritorna, in ordine di lettura:
 *   totale.serie, settimane [{numero, serie}], distretti [{distretto, serie,
 *   settimane}], perDistrettoSettimana, secondari [{distretto, serie,
 *   esercizi}], mediaSettimana, piuSettimana, settimaneContate, e i conteggi
 *   delle righe (lette / contate / fuori volume / senza nome / senza distretto
 *   / senza settimane / senza secondari).
 */
export function contaSerieIntere(righe, opzioni) {
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const quante = Number.isFinite(Number(o.quante)) && Number(o.quante) > 0 ? Math.floor(Number(o.quante)) : 0;
  const elenco = Array.isArray(righe) ? righe.filter((r) => r && typeof r === "object") : [];
  const perId = Object.create(null);
  elenco.forEach((r) => {
    const id = testoCampo(primoCampoId(r));
    if (id && !perId[id]) perId[id] = r;
  });

  const settimane = Object.create(null);
  const distretti = Object.create(null);
  const mappa = Object.create(null);
  const mappaSecondi = Object.create(null);
  const secondari = Object.create(null);
  /* PASSO 109 — il secchio dichiarato delle serie senza gruppo: prima una riga
   * senza distretto riconosciuto veniva BUTTATA e la sua settimana restava a
   * zero (le ripetizioni si leggevano lo stesso, ed è per questo che la linea
   * c'era e la barra no). Ora le sue serie entrano nella settimana con il loro
   * nome, e la pagina dice quante sono e di quali esercizi. */
  const nonRiconosciuto = { serie: 0, esercizi: [] };
  const settimaneNonRiconosciute = Object.create(null);
  /* Passo 94 — le coppie principale<-secondario, per dire DA DOVE arriva
   * ogni sinergico: la stessa serie vista dal lato del muscolo che la genera. */
  const coppie = Object.create(null);
  const totale = cella();
  let fuoriVolume = 0;
  let contate = 0;
  let senzaSecondari = 0;
  let senzaDistretto = 0;
  let senzaNome = 0;
  let senzaSettimane = 0;

  const cellaDistretto = (d) => {
    if (!distretti[d]) { distretti[d] = cella(); mappa[d] = Object.create(null); }
    return distretti[d];
  };
  const cellaSecondaria = (d) => {
    if (!secondari[d]) secondari[d] = { distretto: d, serie: 0, esercizi: [] };
    return secondari[d];
  };

  elenco.forEach((riga) => {
    if (!contaNelVolume(riga)) { fuoriVolume += 1; return; }
    contate += 1;
    const padreId = testoCampo(primoCampoPadre(riga));
    const padre = padreId ? perId[padreId] || null : null;
    let primari = Array.isArray(riga.primari) ? riga.primari.slice() : [];
    let secondi = Array.isArray(riga.secondari) ? riga.secondari.slice() : [];
    if (!primari.length) {
      const noto = testoCampo(primoCampoDistretto(riga));
      if (noto) primari = [noto];
    }
    if ((!primari.length || !secondi.length) && padre) {
      if (!primari.length && Array.isArray(padre.primari)) primari = padre.primari.slice();
      if (!secondi.length && Array.isArray(padre.secondari)) secondi = padre.secondari.slice();
    }
    /* Una riga senza un nome è una riga che non sappiamo nemmeno leggere: resta
     * fuori, dichiarata. Una riga CON un nome ma senza un gruppo riconosciuto
     * non si butta: le sue serie vanno nel secchio «gruppo non riconosciuto». */
    if (!primari.length && !testoCampo(primoCampoNome(riga)) && !padre) { senzaNome += 1; return; }
    if (!secondi.length) senzaSecondari += 1;
    const principale = String(primari[0] || "").trim();
    const senzaGruppo = !principale;
    if (senzaGruppo) senzaDistretto += 1;

    const suo = settimaneDellaRiga(riga);
    if (!suo.length) senzaSettimane += 1;
    for (let k = 0; k < suo.length; k += 1) {
      const grezza = suo[k] && typeof suo[k] === "object" ? suo[k] : null;
      if (!grezza) continue;
      const serie = intero(serieNellaSettimana(grezza));
      if (!serie) continue;
      const n = numeroSettimana(grezza, k);
      if (!settimane[n]) settimane[n] = cella();
      settimane[n].serie += serie;
      const nome = nomeRiga(riga, padre);
      if (senzaGruppo) {
        totale.serie += serie;
        nonRiconosciuto.serie += serie;
        settimaneNonRiconosciute[n] = (settimaneNonRiconosciute[n] || 0) + serie;
        if (nome && nonRiconosciuto.esercizi.indexOf(nome) === -1) nonRiconosciuto.esercizi.push(nome);
        continue;
      }
      const c = cellaDistretto(principale);
      c.serie += serie;
      if (nome && c.esercizi.indexOf(nome) === -1) c.esercizi.push(nome);
      if (!mappa[principale][n]) mappa[principale][n] = cella();
      mappa[principale][n].serie += serie;
      if (nome && mappa[principale][n].esercizi.indexOf(nome) === -1) mappa[principale][n].esercizi.push(nome);
      totale.serie += serie;
      /* I secondari: interi, una volta per distretto nella stessa riga. */
      const visti = Object.create(null);
      secondi.forEach((d) => {
        const nome = String(d || "").trim();
        if (!nome || primari.indexOf(nome) !== -1 || visti[nome]) return;
        visti[nome] = true;
        const s = cellaSecondaria(nome);
        s.serie += serie;
        /* Passo 93 — anche la settimana del contributo: la tabella completa
         * mostra, per distretto e per settimana, sia il principale sia il
         * sinergico. Stesse serie, contate una volta per distretto. */
        if (!mappaSecondi[nome]) mappaSecondi[nome] = Object.create(null);
        mappaSecondi[nome][n] = (mappaSecondi[nome][n] || 0) + serie;
        const etichetta = testoCampo(primoCampoNome(riga)) || padre && testoCampo(primoCampoNome(padre)) || "";
        if (etichetta && s.esercizi.indexOf(etichetta) === -1) s.esercizi.push(etichetta);
        /* la stessa cosa dal lato del principale: chi lavora con lui */
        const perPrincipale = coppie[principale] || (coppie[principale] = Object.create(null));
        const coppia = perPrincipale[nome] || (perPrincipale[nome] = { serie: 0, esercizi: [] });
        coppia.serie += serie;
        if (etichetta && coppia.esercizi.indexOf(etichetta) === -1) coppia.esercizi.push(etichetta);
      });
    }
  });

  const numeri = Object.keys(settimane).map(Number).sort((a, b) => a - b);
  const ultima = numeri.length ? numeri[numeri.length - 1] : 0;
  for (let w = ultima + 1; w <= quante; w += 1) if (!settimane[w]) settimane[w] = cella();

  const elencoSettimane = Object.keys(settimane).map(Number).sort((a, b) => a - b)
    .map((n) => ({ numero: n, serie: settimane[n].serie }));

  const elencoDistretti = Object.keys(distretti).map((d) => ({
    distretto: d,
    serie: distretti[d].serie,
    esercizi: distretti[d].esercizi.slice(),
    settimane: Object.keys(mappa[d]).map(Number).sort((a, b) => a - b)
      .map((n) => ({ numero: n, serie: mappa[d][n].serie, esercizi: mappa[d][n].esercizi.slice() }))
  })).sort((a, b) => b.serie - a.serie || a.distretto.localeCompare(b.distretto, "it"));

  const perDistrettoSettimana = Object.create(null);
  Object.keys(mappa).forEach((d) => {
    perDistrettoSettimana[d] = Object.keys(mappa[d]).map(Number).sort((a, b) => a - b)
      .map((n) => ({ numero: n, serie: mappa[d][n].serie }));
  });

  const secondariOrdinati = Object.keys(secondari)
    .map((d) => ({
      distretto: d,
      serie: secondari[d].serie,
      esercizi: secondari[d].esercizi.slice(),
      settimane: Object.keys(mappaSecondi[d] || {}).map(Number).sort((a, b) => a - b)
        .map((n) => ({ numero: n, serie: mappaSecondi[d][n] }))
    }))
    .sort((a, b) => b.serie - a.serie || a.distretto.localeCompare(b.distretto, "it"));

  /* Passo 93 — la stessa mappa, per distretto nel formato di
   * perDistrettoSettimana: la tabella la legge senza ricalcolare niente. */
  const perSecondarioSettimana = Object.create(null);
  Object.keys(mappaSecondi).forEach((d) => {
    perSecondarioSettimana[d] = Object.keys(mappaSecondi[d]).map(Number).sort((a, b) => a - b)
      .map((n) => ({ numero: n, serie: mappaSecondi[d][n] }));
  });

  const coppieOrdinate = Object.keys(coppie)
    .map((principale) => {
      const con = Object.keys(coppie[principale])
        .map((secondario) => ({
          distretto: secondario,
          serie: coppie[principale][secondario].serie,
          esercizi: coppie[principale][secondario].esercizi.slice()
        }))
        .sort((a, b) => b.serie - a.serie || a.distretto.localeCompare(b.distretto, "it"));
      return {
        distretto: principale,
        serie: con.reduce((a, c) => a + c.serie, 0),
        con: con
      };
    })
    .sort((a, b) => b.serie - a.serie || a.distretto.localeCompare(b.distretto, "it"));

  /* La media: l'unico numero con un decimale, e solo se serve. */
  const conLavoro = elencoSettimane.filter((s) => s.serie > 0 && s.numero > 0);
  const somma = conLavoro.reduce((a, s) => a + s.serie, 0);
  const mediaSettimana = conLavoro.length ? Math.round((somma / conLavoro.length) * 10) / 10 : null;
  const piuSettimana = conLavoro.reduce((max, s) => (max == null || s.serie > max.serie ? s : max), null);

  return {
    totale: { serie: totale.serie },
    settimane: elencoSettimane,
    distretti: elencoDistretti,
    perDistrettoSettimana,
    perSecondarioSettimana,
    secondari: secondariOrdinati,
    coppie: coppieOrdinate,
    serieSecondarie: secondariOrdinati.reduce((a, s) => a + s.serie, 0),
    /* Le serie senza gruppo riconosciuto: entrano nelle settimane (barre e
     * totali) e in nessun distretto. La pagina che le disegna DEVE dichiararle:
     * il numero c'è, il gruppo no. */
    nonRiconosciuto: {
      serie: nonRiconosciuto.serie,
      esercizi: nonRiconosciuto.esercizi.slice(),
      settimane: Object.keys(settimaneNonRiconosciute).map(Number).sort((a, b) => a - b)
        .map((n) => ({ numero: n, serie: settimaneNonRiconosciute[n] }))
    },
    mediaSettimana,
    piuSettimana: piuSettimana ? { numero: piuSettimana.numero, serie: piuSettimana.serie } : null,
    settimaneContate: conLavoro.length,
    righeLette: elenco.length,
    righeUtili: elenco.length - fuoriVolume - senzaNome,
    righeContate: contate,
    fuoriVolume,
    righeSenzaNome: senzaNome,
    righeSenzaDistretto: senzaDistretto,
    righeSenzaSettimane: senzaSettimane,
    righeSenzaSecondari: senzaSecondari
  };
}

/* ---------- letture dei campi: le stesse di volume-b, senza duplicarle ----- */

function primoCampoId(riga) {
  return CAMPI_VOLUME.id.map((k) => (riga && riga[k] != null ? riga[k] : null)).filter((v) => v != null && String(v).trim())[0];
}
function primoCampoPadre(riga) {
  return CAMPI_VOLUME.padre.map((k) => (riga && riga[k] != null ? riga[k] : null)).filter((v) => v != null && String(v).trim())[0];
}
function primoCampoNome(riga) {
  return CAMPI_VOLUME.nome.map((k) => (riga && riga[k] != null ? riga[k] : null)).filter((v) => v != null && String(v).trim())[0];
}
function primoCampoDistretto(riga) {
  return CAMPI_VOLUME.distretto.map((k) => (riga && riga[k] != null ? riga[k] : null)).filter((v) => v != null && String(v).trim())[0];
}
function testoCampo(valore) {
  return valore == null ? "" : String(valore).trim();
}

function numeroSettimana(grezza, indice) {
  const grezzo = CAMPI_VOLUME.numeroSettimana.map((k) => (grezza && grezza[k] != null ? grezza[k] : null)).filter((v) => v != null && String(v).trim())[0];
  if (grezzo == null) return indice + 1;
  const n = Number(String(grezzo).trim().replace(",", "."));
  if (!Number.isFinite(n) || n < 0) return indice + 1;
  return Math.floor(n);
}

/* ---------- l'etichetta «cosa sto guardando» ------------------------------ */

/* La riga che dice su cosa si sta contando: il nome del programma e le schede
 * (o la scheda scelta). Se il programma non ha un nome, non se ne inventa uno. */
export function etichettaSchede(opzioni) {
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const schede = Array.isArray(o.schede) ? o.schede.filter((s) => s && typeof s === "object") : [];
  const codici = schede.map((s) => String(s.codice == null ? "" : s.codice).trim()).filter(Boolean);
  const programma = String(o.programma == null ? "" : o.programma).trim();
  const scelta = String(o.scelta == null ? "" : o.scelta).trim();
  const nomeScheda = (codice) => {
    const s = schede.find((x) => String(x.codice == null ? "" : x.codice).trim() === codice);
    const nome = s && s.nome != null ? String(s.nome).trim() : "";
    if (!nome) return "";
    if (nome.toLowerCase() === ("scheda " + codice).toLowerCase()) return "";
    return nome;
  };
  const testa = programma ? "Programma \u00ab" + programma + "\u00bb" : "Programma";
  if (!schede.length) return { testo: testa + " \u00b7 nessuna scheda leggibile", programma: programma, schede: codici, scelta: "" };
  if (scelta && codici.length > 1 && codici.indexOf(scelta) !== -1) {
    const nome = nomeScheda(scelta);
    return {
      testo: testa + " \u00b7 scheda " + scelta + (nome ? " \u00b7 " + nome : ""),
      programma: programma,
      schede: codici,
      scelta: scelta
    };
  }
  if (codici.length === 1) {
    const nome = nomeScheda(codici[0]);
    return {
      testo: testa + " \u00b7 scheda " + codici[0] + (nome ? " \u00b7 " + nome : ""),
      programma: programma,
      schede: codici,
      scelta: codici[0]
    };
  }
  return {
    testo: testa + " \u00b7 schede " + codici.join(", "),
    programma: programma,
    schede: codici,
    scelta: ""
  };
}

/* Le schede da contare secondo la scelta: tutte, oppure quella sola. */
export function schedeScelte(schede, scelta) {
  const elenco = Array.isArray(schede) ? schede.filter((s) => s && typeof s === "object") : [];
  const k = String(scelta == null ? "" : scelta).trim();
  if (!k || elenco.length <= 1) return elenco;
  const una = elenco.filter((s) => String(s.codice == null ? "" : s.codice).trim() === k);
  return una.length ? una : elenco;
}

/* La media si scrive con un decimale solo se serve (2 invece di 2,0). */
export function testoMedia(valore) {
  const n = Number(valore);
  if (!Number.isFinite(n)) return "\u2014";
  const arrotondato = Math.round(n * 10) / 10;
  if (Number.isInteger(arrotondato)) return String(arrotondato);
  return String(arrotondato).replace(".", ",");
}

/* Barbell Diva B — il pannello di un distretto: i suoi numeri, in un posto solo.
 *
 * Alice, 14/12/2026: «non mi piace che il corpo umano e' solo un'immagine,
 * vorrei che ogni singolo muscolo fosse cliccabile e mi dovrebbero uscire i
 * valori di volume, in quale esercizi compare e in quale scheda, le serie, le
 * ripetizioni e anche prendere i dati dal logbook per le note, rir rpe carichi».
 *
 * Questo modulo fa DUE cose, e le fa per qualunque pagina:
 *  - `datiDistretto(…)` mette insieme i numeri di un distretto (funzione
 *    pura: entrano schede, conto del volume, sedute; escono numeri). Il conto
 *    del volume NON si rifa' qui: arriva da `contaSerieIntere` (la stessa
 *    funzione del Riepilogo volume), quindi i due numeri non possono
 *    divergere;
 *  - `pannelloDistretto(…)` disegna il pannello, e `apriPannelloDistretto(…)`
 *    lo apre sopra la pagina. Chi ha la stessa sagoma (Riepilogo volume,
 *    Stress) chiama queste due e ha lo stesso pannello, senza ricopiare il
 *    codice.
 *
 * Le regole che valgono dentro, tutte dichiarate:
 *  - niente numeri inventati: quello che la scheda o il Logbook non portano si
 *    scrive «non registrato», non un trattino muto (Alice, 14/12);
 *  - il carico di una seduta e' quello della serie piu' pesante, con le sue
 *    ripetizioni; RIR e RPE sono quelli scritti nelle serie, e se le serie non
 *    li portano si prova il diario della seduta (dichiarato in fondo);
 *  - la nota e' quella dell'esercizio, o quella della seduta se l'esercizio
 *    non ne ha;
 *  - i nomi mostrati passano tutti da nomePulito (regola di Alice, 06/11).
 */

import { muscoliEsercizio, normalizzaNome } from "./muscoli-b.js";
import { settimaneDellaRiga } from "./volume-b.js";
import { testoSerie, testoRipetizioni } from "./schede-v2.js";
import { nomePulito } from "./nome-pulito.js";
import { fascia as fasciaDiChiave } from "./fasce-volume.js";

export const NON = "non registrato";

/* Quante sedute del Logbook si mostrano: le ultime, non tutte. */
export const SEDUTE_MOSTRATE = 4;

/* ---------- letture dei campi, tolleranti come il resto di B --------------- */

function testo(valore) {
  return valore == null ? "" : String(valore).trim();
}

function numero(valore) {
  if (valore == null || valore === "") return null;
  const n = Number(valore);
  return Number.isFinite(n) ? n : null;
}

function primoCampoDi(oggetto, nomi) {
  if (!oggetto || typeof oggetto !== "object") return undefined;
  for (let i = 0; i < nomi.length; i += 1) {
    const nome = nomi[i];
    if (!Object.prototype.hasOwnProperty.call(oggetto, nome)) continue;
    const v = oggetto[nome];
    if (v == null) continue;
    if (typeof v === "string" && !v.trim()) continue;
    return v;
  }
  return undefined;
}

/* Il nome di un esercizio: la scheda normalizzata lo chiama `nome`, il
 * documento grezzo `n` o `name`. */
function nomeEsercizio(e) {
  return testo(e && (e.n != null ? e.n : primoCampoDi(e, ["nome", "name", "esercizio"])));
}

/* Il distretto scritto sull'esercizio: `muscolo` da normalizzato, gli altri
 * nomi dai documenti grezzi. */
function distrettoScritto(e) {
  return testo(primoCampoDi(e, ["muscolo", "distretto", "muscle", "gruppoMuscolare", "gruppo"]));
}

/* La stessa chiave per due nomi di distretto: maiuscole e spazi non contano.
 * Non si usa normalizzaNome (toglie anche i numeri) perche' qui i distretti
 * sono parole sole. */
function chiaveDistretto(valore) {
  return testo(valore).toLowerCase().replace(/\s+/g, " ").trim();
}

function chiaveEsercizio(valore) {
  return normalizzaNome(valore);
}

/* ---------- la prescrizione di una settimana ------------------------------ */

function numeroSettimanaDi(grezza, indice) {
  const scritto = primoCampoDi(grezza, ["numero", "settimana", "week", "weekNumber"]);
  if (scritto == null) return indice + 1;
  const n = numero(String(scritto).replace(",", "."));
  return n != null && n > 0 ? Math.floor(n) : indice + 1;
}

/* «4 × 8-10» come sta scritta nella scheda: le serie e le ripetizioni del
 * documento, senza ricalcolare niente. Se la settimana non porta i due numeri
 * si scrive quello che c'e', e se non c'e' niente resta vuoto (il chiamante
 * scrive «non registrata»). */
export function testoPrescrizione(settimana) {
  if (!settimana || typeof settimana !== "object") return "";
  const serie = testoSerie(primoCampoDi(settimana, ["serie", "sets", "set"]));
  const ripetizioni = testoRipetizioni(primoCampoDi(settimana, ["ripetizioni", "reps", "repsTesto"]));
  if (serie && ripetizioni) return serie + " \u00d7 " + ripetizioni;
  if (serie) return serie + " serie";
  if (ripetizioni) return ripetizioni + " rip";
  return "";
}

/* La settimana che interessa: quella in corso se il programma la dichiara,
 * altrimenti la prima che il documento porta scritta. Non si inventa. */
function settimanaPrescritta(e, numeroSettimana) {
  const grezze = settimaneDellaRiga(e);
  const lette = grezze.map((w, i) => ({ grezza: w, numero: numeroSettimanaDi(w, i) }));
  if (!lette.length) return { numero: numeroSettimana, testo: "", registrata: false, vuota: true };
  /* La settimana chiesta: se il documento non la porta NON si prende
   * un'altra — si dice che quella settimana non e' registrata (Alice, 14/12:
   * «non registrato», non un numero d'accordo con l'occhio). */
  if (numeroSettimana != null) {
    const chiesta = lette.find((x) => x.numero === numeroSettimana) || null;
    const testoScritto = chiesta ? testoPrescrizione(chiesta.grezza) : "";
    return {
      numero: numeroSettimana,
      testo: testoScritto,
      registrata: Boolean(testoScritto),
      mancante: !testoScritto
    };
  }
  const scelta = lette.find((x) => testoPrescrizione(x.grezza)) || lette[0];
  const testoScelto = scelta ? testoPrescrizione(scelta.grezza) : "";
  return {
    numero: scelta ? scelta.numero : null,
    testo: testoScelto,
    registrata: Boolean(testoScelto),
    mancante: false
  };
}

/* ---------- gli esercizi che toccano un distretto ------------------------- */

/* Il giorno della scheda nella settimana: il numero scritto nel documento se
 * c'e', altrimenti il posto nella rotazione, altrimenti l'ordine delle schede. */
function giornoDi(scheda, indiceScheda, rotazione) {
  const scritto = numero(scheda && scheda.giorno);
  if (scritto != null && scritto > 0) return scritto;
  const codice = testo(scheda && scheda.codice);
  const posto = codice ? rotazione.indexOf(codice) : -1;
  if (posto !== -1) return posto + 1;
  return indiceScheda + 1;
}

/* Ogni riga: nome, ruolo (diretto / secondario), scheda e giorno, la
 * prescrizione della settimana. `opzioni.settimana` e' la settimana in corso;
 * `opzioni.rotazione` l'ordine dei codici; `opzioni.esercizi` il catalogo. */
export function eserciziDelDistretto(schede, distretto, opzioni) {
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const chiave = chiaveDistretto(distretto);
  const rotazione = Array.isArray(o.rotazione) ? o.rotazione.map((c) => testo(c)) : [];
  const settimana = numero(o.settimana);
  const elenco = Array.isArray(schede) ? schede : [];
  const righe = [];
  if (!chiave) return righe;

  elenco.forEach((scheda, indiceScheda) => {
    if (!scheda || typeof scheda !== "object") return;
    const esercizi = Array.isArray(scheda.esercizi) ? scheda.esercizi : [];
    esercizi.forEach((e) => {
      if (!e || typeof e !== "object" || e.deletedAt) return;
      const nome = nomeEsercizio(e);
      if (!nome) return;
      const muscoli = muscoliEsercizio(nome, distrettoScritto(e), o.esercizi);
      const primari = (muscoli && muscoli.primari ? muscoli.primari : []).map(chiaveDistretto);
      const secondari = (muscoli && muscoli.secondari ? muscoli.secondari : []).map(chiaveDistretto);
      const diretto = primari.indexOf(chiave) !== -1;
      if (!diretto && secondari.indexOf(chiave) === -1) return;
      righe.push({
        nome: nome,
        mostrato: nomePulito(nome),
        ruolo: diretto ? "diretto" : "secondario",
        scheda: {
          codice: testo(scheda.codice),
          nome: nomePulito(testo(scheda.nome)),
          giorno: giornoDi(scheda, indiceScheda, rotazione)
        },
        prescrizione: settimanaPrescritta(e, settimana)
      });
    });
  });
  return righe;
}

/* ---------- il Logbook: le ultime sedute di questi esercizi --------------- */

/* Una serie → [kg, reps, rpe, rir]. Accetta la forma del Logbook
 * ([kg, reps, rpe, rir]) e quella grezza ({kg, reps, rpe, rir}). */
function serieNumeri(serie) {
  if (Array.isArray(serie)) return serie.slice(0, 4).map((v) => numero(v));
  if (serie && typeof serie === "object") {
    return [
      numero(primoCampoDi(serie, ["kg", "weight", "peso", "carico", "load"])),
      numero(primoCampoDi(serie, ["reps", "ripetizioni", "rip", "repetitions"])),
      numero(primoCampoDi(serie, ["rpe"])),
      numero(primoCampoDi(serie, ["rir"]))
    ];
  }
  if (typeof serie === "number") return [numero(serie), null, null, null];
  return [null, null, null, null];
}

/* Gli esercizi di una seduta, nelle due forme che girano in B: la voce del
 * Logbook (`ex: [{n, np, cs}]`) e la sessione grezza (`exercises: [{name,
 * sets, rpe, rir}]`). */
function eserciziDiSeduta(seduta) {
  if (Array.isArray(seduta.ex)) {
    return seduta.ex.map((e) => ({
      nome: testo(e && (e.n != null ? e.n : e.np)),
      mostrato: nomePulito(testo(e && (e.np != null ? e.np : e.n))),
      serie: Array.isArray(e && e.cs) ? e.cs : [],
      nota: testo(e && e.nt)
    }));
  }
  const grezze = Array.isArray(seduta.exercises) ? seduta.exercises
    : (Array.isArray(seduta.esercizi) ? seduta.esercizi : []);
  return grezze.map((e) => {
    if (!e || typeof e !== "object") return null;
    const nome = testo(primoCampoDi(e, ["name", "nome", "exercise", "esercizio"]));
    if (!nome) return null;
    const serie = primoCampoDi(e, ["completedSets", "sets", "serie", "setList"]);
    return {
      nome: nome,
      mostrato: nomePulito(nome),
      serie: Array.isArray(serie) ? serie : [],
      nota: testo(primoCampoDi(e, ["note", "notes", "nota", "userNote"]))
    };
  }).filter(Boolean);
}

/* Una seduta di un esercizio → la riga che il pannello mostra. Il carico e'
 * quello della serie piu' pesante (e le sue ripetizioni); RIR e RPE sono
 * quelli scritti nelle serie, o quelli del diario se le serie non li portano. */
function rigaSeduta(seduta, esercizio, indice) {
  const numeri = (Array.isArray(esercizio.serie) ? esercizio.serie : [])
    .map(serieNumeri)
    .filter((s) => s.some((v) => v != null));
  let migliore = null;
  numeri.forEach((s) => {
    if (s[0] == null) return;
    if (!migliore || s[0] > migliore[0]) migliore = s;
  });
  const conRir = numeri.filter((s) => s[3] != null);
  const conRpe = numeri.filter((s) => s[2] != null);
  const diario = seduta.jr && typeof seduta.jr === "object" ? seduta.jr : null;
  const rpeDiario = diario ? numero(diario.r) : null;
  const notaDiario = diario ? testo(diario.nt) : "";
  return {
    chiave: "seduta-" + indice,
    data: testo(primoCampoDi(seduta, ["d", "date", "data"])),
    esercizio: esercizio.mostrato || esercizio.nome,
    serie: numeri.length,
    kg: migliore ? migliore[0] : null,
    ripetizioni: migliore ? migliore[1] : null,
    rir: conRir.length ? conRir[conRir.length - 1][3] : null,
    rpe: conRpe.length ? conRpe[conRpe.length - 1][2] : rpeDiario,
    rpeDalDiario: !conRpe.length && rpeDiario != null,
    nota: esercizio.nota || notaDiario,
    notaDalDiario: !esercizio.nota && Boolean(notaDiario)
  };
}

/* Le ultime `quante` sedute in cui compare uno degli esercizi del distretto,
 * nell'ordine in cui arrivano (il Logbook le da' dalla piu' recente). */
export function seduteDelDistretto(sedute, nomi, opzioni) {
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const quante = numero(o.quante) != null && numero(o.quante) > 0 ? Math.floor(numero(o.quante)) : SEDUTE_MOSTRATE;
  const chiavi = (Array.isArray(nomi) ? nomi : []).map(chiaveEsercizio).filter(Boolean);
  const out = [];
  if (!chiavi.length) return out;
  (Array.isArray(sedute) ? sedute : []).forEach((seduta) => {
    if (!seduta || typeof seduta !== "object") return;
    eserciziDiSeduta(seduta).forEach((esercizio) => {
      if (chiavi.indexOf(chiaveEsercizio(esercizio.nome)) === -1) return;
      out.push(rigaSeduta(seduta, esercizio, out.length));
    });
  });
  return out.slice(0, quante);
}

/* ---------- i numeri di un distretto ------------------------------------- */

/* La media a settimana di un distretto: la STESSA regola del Riepilogo volume
 * (`Math.max(1, settimaneContate)`), scritta qui una volta sola. */
export function mediaSettimana(serie, settimaneContate) {
  const s = numero(serie);
  const settimane = numero(settimaneContate);
  if (s == null) return null;
  return Math.round((s / Math.max(1, settimane ? settimane : 0)) * 10) / 10;
}

function voceDistretto(conto, distretto, chiave) {
  const elenco = conto && Array.isArray(conto.distretti) ? conto.distretti : [];
  return elenco.find((d) => chiaveDistretto(d.distretto) === chiave) || null;
}

function voceSecondaria(conto, chiave) {
  const elenco = conto && Array.isArray(conto.secondari) ? conto.secondari : [];
  return elenco.find((d) => chiaveDistretto(d.distretto) === chiave) || null;
}

/* Tutto quello che il pannello mostra, in un oggetto.
 * `opzioni`: distretto, schede, conto, sedute, settimana, rotazione,
 * giorniSettimana, esercizi, indice, media, haFigura, codice, quanteSedute. */
export function datiDistretto(opzioni) {
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const distretto = testo(o.distretto);
  const chiave = chiaveDistretto(distretto);
  const conto = o.conto && typeof o.conto === "object" ? o.conto : null;
  /* I numeri del volume arrivano dal conto che il chiamante ha gia' fatto (il
   * Riepilogo volume passa `contaSerieIntere`). Una pagina che ha un conto di
   * forma diversa — lo Stress, con la sua regola 1 / 0,5 — passa i tre numeri
   * in `opzioni.volume`: il pannello e' lo stesso, il conto resta di chi lo fa. */
  const dato = o.volume && typeof o.volume === "object" ? o.volume : null;
  const settimaneContate = dato && numero(dato.settimaneContate) != null
    ? numero(dato.settimaneContate)
    : (conto && numero(conto.settimaneContate) != null ? numero(conto.settimaneContate) : 0);
  const voce = voceDistretto(conto, distretto, chiave);
  const seconda = voceSecondaria(conto, chiave);
  const serieTotali = dato && numero(dato.serieTotali) != null
    ? numero(dato.serieTotali)
    : (voce ? numero(voce.serie) || 0 : 0);
  const registrato = dato && numero(dato.serieTotali) != null ? true : Boolean(voce);

  const righe = eserciziDelDistretto(o.schede, distretto, o);
  const diretti = righe.filter((r) => r.ruolo === "diretto");
  const secondari = righe.filter((r) => r.ruolo === "secondario");

  /* I giorni in cui il distretto compare: una scheda vale un giorno; se la
   * rotazione gira piu' di una volta nella settimana, i giorni si ripetono. */
  const rotazione = Array.isArray(o.rotazione) ? o.rotazione.filter((c) => testo(c)) : [];
  const giorniSettimana = numero(o.giorniSettimana);
  const giri = giorniSettimana != null && giorniSettimana > 0 && rotazione.length
    ? Math.max(1, Math.round(giorniSettimana / rotazione.length))
    : 1;

  /* Le schede, con i loro esercizi e il giorno: la sezione «in quale scheda». */
  const perScheda = [];
  diretti.forEach((r) => {
    let voceScheda = perScheda.find((s) => s.codice === r.scheda.codice);
    if (!voceScheda) {
      voceScheda = {
        codice: r.scheda.codice,
        nome: r.scheda.nome,
        giorno: r.scheda.giorno,
        esercizi: [],
        giorni: giri
      };
      perScheda.push(voceScheda);
    }
    if (voceScheda.esercizi.indexOf(r.mostrato) === -1) voceScheda.esercizi.push(r.mostrato);
  });
  perScheda.sort((a, b) => a.giorno - b.giorno || String(a.codice).localeCompare(String(b.codice)));

  const logbook = seduteDelDistretto(o.sedute, righe.map((r) => r.nome), { quante: o.quanteSedute });

  const serieSettimana = mediaSettimana(serieTotali, settimaneContate);
  const secondarieTotali = dato && numero(dato.serieSecondarie) != null
    ? numero(dato.serieSecondarie)
    : (seconda ? numero(seconda.serie) || 0 : 0);

  return {
    distretto: distretto,
    codice: testo(o.codice),
    haFigura: o.haFigura !== false,
    indice: numero(o.indice),
    /* La fascia di volume: la stessa della tabella e della figura. Il pannello
     * ne prende il colore, cosi' clic e figura dicono la stessa cosa. */
    fascia: o.fascia == null ? null : fasciaDiChiave(o.fascia).chiave,
    media: numero(o.media),
    settimana: numero(o.settimana),
    volume: {
      serieSettimana: serieSettimana,
      serieTotali: serieTotali,
      settimaneContate: settimaneContate,
      serieSecondarie: secondarieTotali,
      secondarieSettimana: secondarieTotali ? mediaSettimana(secondarieTotali, settimaneContate) : null,
      registrato: registrato
    },
    esercizi: righe,
    diretti: diretti,
    secondari: secondari,
    schede: perScheda,
    volteSettimana: perScheda.length * giri,
    logbook: logbook,
    haSedute: logbook.length > 0
  };
}

/* ---------- il disegno del pannello -------------------------------------- */

function n(doc, tag, classe, testo2) {
  const e = doc.createElement(tag);
  if (classe) e.className = classe;
  if (testo2 != null) e.textContent = String(testo2);
  return e;
}

function numeroUno(valore) {
  const n2 = numero(valore);
  if (n2 == null) return NON;
  const arrotondato = Math.round(n2 * 10) / 10;
  return (Math.abs(arrotondato - Math.round(arrotondato)) < 0.05
    ? String(Math.round(arrotondato))
    : arrotondato.toFixed(1).replace(".", ","));
}

function conSegno(valore) {
  const n2 = numero(valore);
  if (n2 == null) return NON;
  if (Math.abs(n2) < 0.05) return "0%";
  return (n2 > 0 ? "+" : "\u2212") + numeroUno(Math.abs(n2)) + "%";
}

function kgTesto(valore) {
  const n2 = numero(valore);
  if (n2 == null) return "";
  const arrotondato = Math.round(n2 * 10) / 10;
  return (Number.isInteger(arrotondato) ? String(arrotondato) : arrotondato.toFixed(1).replace(".", ",")) + " kg";
}

function valOParla(valore) {
  return valore == null || valore === "" ? NON : String(valore);
}

/* Un blocco del pannello: titolo, e dentro quello che c'e'. Se non c'e'
 * niente, la riga lo dice — mai una casella vuota. */
function sezione(doc, titolo, nota) {
  const s = n(doc, "section", "dp-sez");
  const ch = n(doc, "div", "dp-ch");
  ch.appendChild(n(doc, "h4", "", titolo));
  if (nota) ch.appendChild(n(doc, "span", "", nota));
  s.appendChild(ch);
  return s;
}

function rigaElenco(doc, sinistra, destra, attributi) {
  const r = n(doc, "div", "dp-riga");
  if (attributi) Object.keys(attributi).forEach((k) => r.setAttribute(k, attributi[k]));
  r.appendChild(n(doc, "span", "dp-nome", sinistra));
  if (destra != null) r.appendChild(n(doc, "span", "dp-val", destra));
  return r;
}

/* Il pannello come nodo: chi lo vuole dentro una pagina lo appende, chi lo
 * vuole sopra la pagina chiama `apriPannelloDistretto`. */
export function pannelloDistretto(doc, dati, opzioni) {
  if (!doc || !dati) return null;
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const p = n(doc, "section", "dp");
  p.setAttribute("data-pannello", "distretto");
  p.setAttribute("data-distretto", dati.distretto);
  if (dati.fascia) {
    p.setAttribute("data-fascia", dati.fascia);
    p.className = "dp dp-fascia-" + dati.fascia;
  }
  p.setAttribute("role", "dialog");
  p.setAttribute("aria-modal", "true");
  p.setAttribute("aria-labelledby", "dp-titolo");

  /* --- la testa --- */
  const testa = n(doc, "header", "dp-testa");
  const colonna = n(doc, "div", "dp-testa-t");
  colonna.appendChild(n(doc, "div", "dp-occhiello", "Muscolo"));
  const titolo = n(doc, "h3", "", nomePulito(dati.distretto));
  titolo.setAttribute("id", "dp-titolo");
  colonna.appendChild(titolo);
  const sotto = [];
  if (dati.indice != null) sotto.push("indice " + conSegno(dati.indice));
  if (dati.fascia) sotto.push(fasciaDiChiave(dati.fascia).parola);
  if (dati.volume.registrato) sotto.push(numeroUno(dati.volume.serieTotali) + " serie nel blocco");
  if (!dati.haFigura) sotto.push("senza figura nel disegno");
  if (sotto.length) colonna.appendChild(n(doc, "p", "dp-sotto", sotto.join(" \u00b7 ")));
  testa.appendChild(colonna);
  const chiudi = n(doc, "button", "dp-x", "\u00d7");
  chiudi.setAttribute("type", "button");
  chiudi.setAttribute("aria-label", "Chiudi il pannello");
  chiudi.setAttribute("data-chiudi", "1");
  if (typeof o.onChiudi === "function") chiudi.onclick = o.onChiudi;
  testa.appendChild(chiudi);
  p.appendChild(testa);

  if (!dati.haFigura) {
    p.appendChild(n(doc, "p", "dp-avviso",
      "Questo distretto non ha una forma nel disegno del corpo: si legge dalla sua riga nell'elenco, e la figura resta spenta dove non lo sa accendere."));
  }
  if (!dati.volume.registrato) {
    p.appendChild(n(doc, "p", "dp-avviso",
      "Il conto del volume non porta questo distretto: le schede non gli danno serie, e qui non si inventano."));
  }

  /* --- 1. volume --- */
  const volume = sezione(doc, "Volume", "serie intere, come nel Riepilogo volume");
  const tessere = n(doc, "div", "dp-tessere");
  const tessera = (etichetta, valore, nota, attr) => {
    const t = n(doc, "div", "dp-tessera");
    if (attr) t.setAttribute(attr[0], attr[1]);
    t.appendChild(n(doc, "span", "", etichetta));
    t.appendChild(n(doc, "b", "", valore));
    t.appendChild(n(doc, "p", "", nota));
    tessere.appendChild(t);
  };
  tessera("Serie a settimana",
    dati.volume.registrato ? numeroUno(dati.volume.serieSettimana) : NON,
    dati.volume.registrato ? "dirette, media sul blocco" : "nessuna serie contata",
    ["data-volume-serie-settimana", numeroUno(dati.volume.serieSettimana)]);
  tessera("Serie nel blocco",
    dati.volume.registrato ? numeroUno(dati.volume.serieTotali) : NON,
    "contate sul distretto principale",
    ["data-volume-serie-totali", numeroUno(dati.volume.serieTotali)]);
  tessera("Settimane contate",
    dati.volume.settimaneContate ? String(dati.volume.settimaneContate) : NON,
    dati.volume.settimaneContate === 1 ? "una settimana con serie" : "settimane con serie",
    ["data-volume-settimane", String(dati.volume.settimaneContate)]);
  volume.appendChild(tessere);
  if (dati.volume.serieSecondarie > 0) {
    volume.appendChild(n(doc, "p", "dp-nota",
      "Coinvolto come secondario (sinergico): " + numeroUno(dati.volume.serieSecondarie)
      + " serie nel blocco, " + numeroUno(dati.volume.secondarieSettimana) + " a settimana. Non entrano nel conto del distretto."));
  }
  p.appendChild(volume);

  /* --- 2. dove lo allena --- */
  const dove = sezione(doc, "Dove lo allena", dati.diretti.length + " diretti \u00b7 " + dati.secondari.length + " sinergici");
  if (!dati.diretti.length) {
    dove.appendChild(n(doc, "p", "dp-vuoto", "Nessun esercizio delle schede ha questo distretto come principale."));
  } else {
    dove.appendChild(n(doc, "div", "dp-sottot", "Diretti"));
    dati.diretti.forEach((r) => {
      dove.appendChild(rigaElenco(doc, r.mostrato, "Scheda " + valOParla(r.scheda.codice) + " \u00b7 giorno " + r.scheda.giorno,
        { "data-esercizio": r.nome, "data-ruolo": "diretto" }));
    });
  }
  if (dati.secondari.length) {
    dove.appendChild(n(doc, "div", "dp-sottot", "Sinergici"));
    dati.secondari.forEach((r) => {
      dove.appendChild(rigaElenco(doc, r.mostrato, "Scheda " + valOParla(r.scheda.codice) + " \u00b7 giorno " + r.scheda.giorno,
        { "data-esercizio": r.nome, "data-ruolo": "secondario" }));
    });
  }
  p.appendChild(dove);

  /* --- 3. in quale scheda --- */
  const schedeSez = sezione(doc, "In quale scheda", dati.volteSettimana
    ? dati.volteSettimana + (dati.volteSettimana === 1 ? " volta a settimana" : " volte a settimana")
    : "");
  if (!dati.schede.length) {
    schedeSez.appendChild(n(doc, "p", "dp-vuoto", "Nessuna scheda del programma attivo porta questo distretto."));
  } else {
    dati.schede.forEach((s) => {
      const r = n(doc, "div", "dp-scheda");
      r.setAttribute("data-scheda-distretto", s.codice || "?");
      r.appendChild(n(doc, "b", "", "Scheda " + valOParla(s.codice)
        + (s.nome ? " \u00b7 " + s.nome : "") + " \u00b7 giorno " + s.giorno));
      r.appendChild(n(doc, "span", "", s.esercizi.join(", ")));
      schedeSez.appendChild(r);
    });
  }
  p.appendChild(schedeSez);

  /* --- 4. serie e ripetizioni prescritte --- */
  const prescritte = sezione(doc, "Serie e ripetizioni prescritte",
    dati.settimana != null ? "settimana " + dati.settimana : "la settimana scritta nella scheda");
  if (!dati.diretti.length) {
    prescritte.appendChild(n(doc, "p", "dp-vuoto", "Nessuna prescrizione: il distretto non ha esercizi principali nelle schede."));
  } else {
    const tab = n(doc, "div", "dp-tab");
    dati.diretti.forEach((r) => {
      const riga = n(doc, "div", "dp-tabriga");
      riga.setAttribute("data-prescrizione", r.nome);
      riga.appendChild(n(doc, "span", "dp-nome", r.mostrato));
      const p2 = r.prescrizione || {};
      const testo2 = p2.testo && !p2.mancante
        ? p2.testo
        : (p2.mancante ? "S" + valOParla(p2.numero) + " " + NON : NON);
      riga.appendChild(n(doc, "b", "dp-p", testo2));
      riga.appendChild(n(doc, "span", "dp-fonte", p2.numero != null ? "S" + p2.numero : ""));
      tab.appendChild(riga);
    });
    prescritte.appendChild(tab);
    prescritte.appendChild(n(doc, "p", "dp-nota",
      "Come stanno scritte nella scheda: serie \u00d7 ripetizioni. Dove la settimana non porta i numeri, si dice."));
  }
  p.appendChild(prescritte);

  /* --- 5. dal Logbook --- */
  const log = sezione(doc, "Dal Logbook",
    dati.haSedute ? "ultime " + dati.logbook.length + (dati.logbook.length === 1 ? " seduta" : " sedute") : "");
  if (!dati.haSedute) {
    const vuoto = n(doc, "p", "dp-vuoto", "Nessuna seduta nel Logbook per questo distretto: gli esercizi che lo toccano non hanno sedute registrate.");
    vuoto.setAttribute("data-nessuna-seduta", "1");
    log.appendChild(vuoto);
  } else {
    dati.logbook.forEach((r) => {
      const riga = n(doc, "div", "dp-seduta");
      riga.setAttribute("data-seduta", r.chiave);
      const t = n(doc, "div", "dp-sed-t");
      t.appendChild(n(doc, "b", "", r.esercizio));
      t.appendChild(n(doc, "span", "", r.data ? r.data : NON));
      riga.appendChild(t);
      const carico = r.kg != null
        ? kgTesto(r.kg) + (r.ripetizioni != null ? " \u00d7 " + r.ripetizioni : "")
        : "carico " + NON;
      riga.appendChild(n(doc, "span", "dp-sed-c", carico));
      const valori = n(doc, "div", "dp-sed-v");
      valori.appendChild(n(doc, "span", "", "RIR " + (r.rir == null ? NON : numeroUno(r.rir))));
      valori.appendChild(n(doc, "span", "", "RPE " + (r.rpe == null ? NON : numeroUno(r.rpe))));
      valori.appendChild(n(doc, "span", "", "nota: " + valOParla(r.nota)));
      riga.appendChild(valori);
      log.appendChild(riga);
    });
    log.appendChild(n(doc, "p", "dp-nota",
      "Il carico e' quello della serie piu' pesante. RIR e RPE sono quelli scritti nelle serie; se le serie non li portano si legge il diario della seduta. La nota e' quella dell'esercizio, o quella della seduta se manca."));
  }
  p.appendChild(log);

  /* --- il piede: da dove vengono i numeri --- */
  p.appendChild(n(doc, "p", "dp-piede",
    "Il volume e' lo stesso conto del Riepilogo volume: serie intere, una volta, sul distretto principale dell'esercizio."));

  /* Il tasto di chiusura e' anche il primo fuoco: il pannello si chiude con
   * Esc, con il suo \u00d7 e cliccando fuori (la chiusura la lega
   * `apriPannelloDistretto`, che sa dove tornare con il fuoco). */
  return p;
}

/* Apre il pannello sopra la pagina. Torna `{ chiudi, elemento }`: chi chiama
 * puo' chiuderlo da solo. Un pannello per volta: il precedente si chiude.
 * Il fuoco va al tasto di chiusura e, alla chiusura, torna a chi ha aperto
 * (la riga o il muscolo): da tastiera si entra e si esce senza perdersi. */
export function apriPannelloDistretto(doc, dati, opzioni) {
  if (!doc || !doc.body || !dati) return null;
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};

  const vecchio = doc.querySelector("[data-velo-distretto]");
  if (vecchio && vecchio.parentNode) vecchio.parentNode.removeChild(vecchio);

  const velo = n(doc, "div", "dp-velo");
  velo.setAttribute("data-velo-distretto", "1");
  const pannello = pannelloDistretto(doc, dati, o);
  if (!pannello) return null;
  velo.appendChild(pannello);

  const chiudi = () => {
    if (velo.parentNode) velo.parentNode.removeChild(velo);
    if (doc.removeEventListener) doc.removeEventListener("keydown", suTasto, true);
    const torno = o.ritornoFocus;
    if (torno && typeof torno.focus === "function") {
      try { torno.focus(); } catch (e) { /* il fuoco non c'e' piu': pazienza */ }
    }
  };
  const suTasto = (ev) => {
    const k = ev && ev.key;
    if (k === "Escape" || k === "Esc") {
      if (ev.preventDefault) ev.preventDefault();
      chiudi();
    }
  };
  if (doc.addEventListener) doc.addEventListener("keydown", suTasto, true);
  velo.addEventListener("click", (ev) => { if (ev.target === velo) chiudi(); });
  const x = pannello.querySelector(".dp-x");
  if (x) x.onclick = chiudi;

  doc.body.appendChild(velo);
  if (x && typeof x.focus === "function") {
    try { x.focus(); } catch (e) { /* niente fuoco, il pannello resta aperto */ }
  }
  return { chiudi: chiudi, elemento: pannello, velo: velo };
}

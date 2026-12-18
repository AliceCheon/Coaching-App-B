/* Barbell Diva B — i conti di Programma 1/2/3 (fase 2.5).
 *
 * Funzioni pure: entrano i programmi già letti dalla sottoraccolta
 * `nutritionPhotos` e le sedute già lette da `sessions`, esce il profilo del
 * programma con i suoi conti. Niente rete, niente DOM, niente scrittura.
 *
 * Il punto delicato, e la ragione per cui questo modulo DICHIARA i campi
 * invece di indovinarli: A salva i programmi in due formati.
 *  - v1 (r.5601 di A): un documento intero per programma, con le schede e gli
 *    esercizi dentro.
 *  - v2 (r.5525, r.5602): il documento porta solo `programMeta`, cioè il
 *    programma SENZA schede; le schede viaggiano in documenti separati
 *    (r.5613-5623 di A) che questa fase non legge ancora — la lettura delle
 *    schede è il passo 4.
 * Quindi qui `schede` vale un elenco quando le schede sono nel documento, e
 * `null` quando non ci sono: la schermata mostra il vuoto dichiarato, non un
 * elenco inventato.
 *
 * Regola di casa: un campo che non c'è vale «non registrato». Il programma
 * non si ricostruisce dal nome, non si deduce dai logbook, non si riempie con
 * i valori del mockup.
 */

import { codiceScheda, settimaneOsservate } from "./pianificazione.js";
import { dataDiSeduta } from "./overview.js";

const NON = "non registrato";

/* I nomi di campo che B accetta, in ordine di preferenza: se A li cambia, si
 * cambia una riga qui e non si tocca la schermata. */
export const CAMPI_PROGRAMMA = Object.freeze({
  nome: Object.freeze(["name", "nome", "title"]),
  stato: Object.freeze(["status", "stato"]),
  fase: Object.freeze(["phase", "fase"]),
  inizio: Object.freeze(["startDate", "dataInizio", "start"]),
  durata: Object.freeze(["durationWeeks", "settimane", "weeks"]),
  giorni: Object.freeze(["daysPerWeek", "giorniSettimana", "giorni"]),
  descrizione: Object.freeze(["description", "descrizione", "notes", "note"]),
  messaggio: Object.freeze(["message", "messaggio", "athleteMessage", "messageForAthlete"]),
  schede: Object.freeze(["sheets", "schede"]),
  rotazione: Object.freeze(["rotation", "rotazione", "rotationOrder", "rotationCodes"]),
  codiceScheda: Object.freeze(["code", "codice", "letter"]),
  nomeScheda: Object.freeze(["name", "nome"]),
  settimanaScheda: Object.freeze(["week", "settimana"]),
  eserciziScheda: Object.freeze(["exercises", "esercizi"]),
  creato: Object.freeze(["createdAt", "created"]),
  aggiornato: Object.freeze(["updatedAt", "updated"])
});

function primoCampo(oggetto, nomi) {
  if (!oggetto || typeof oggetto !== "object") return undefined;
  for (let i = 0; i < nomi.length; i += 1) {
    const nome = nomi[i];
    if (Object.prototype.hasOwnProperty.call(oggetto, nome) && oggetto[nome] != null) return oggetto[nome];
  }
  return undefined;
}

function testo(valore) {
  if (valore == null) return "";
  if (valore instanceof Date) return isNaN(valore.getTime()) ? "" : valore.toISOString().slice(0,10);
  if (typeof valore === "object") {
    try {
      const d = typeof valore.toDate === "function" ? valore.toDate()
        : typeof valore.seconds === "number" ? new Date(valore.seconds*1000)
        : typeof valore._seconds === "number" ? new Date(valore._seconds*1000) : null;
      if (d && !isNaN(d.getTime())) return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
    } catch(e) {}
    return "";
  }
  return String(valore).trim();
}
function dataISO(valore) {
  const t=testo(valore); if(!t) return "";
  const ita=t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if(ita) return ita[3]+"-"+ita[2].padStart(2,"0")+"-"+ita[1].padStart(2,"0");
  const iso=t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  return iso ? iso[1]+"-"+iso[2].padStart(2,"0")+"-"+iso[3].padStart(2,"0") : "";
}

function numeroOppureNull(valore) {
  if (valore == null || valore === "") return null;
  const n = Number(valore);
  return Number.isFinite(n) ? n : null;
}

/* Lo stato come lo scrive A (r.2586: «available» è il default), tradotto in
 * una parola leggibile. Uno stato sconosciuto si mostra com'è: non si corregge. */
export function statoInChiaro(stato) {
  const s = testo(stato).toLowerCase();
  if (!s) return { parola: NON, segno: "vuoto" };
  if (s === "active") return { parola: "attivo", segno: "vivo" };
  if (s === "draft") return { parola: "in bozza", segno: "bozza" };
  if (s === "available") return { parola: "disponibile", segno: "bozza" };
  if (s === "archived" || s === "archiviato") return { parola: "archiviato", segno: "archivio" };
  return { parola: testo(stato), segno: "altro" };
}

/* Le schede del programma, quando il documento le porta (formato v1).
 * Un elenco vuoto con `null` significa «non sono in questo documento»: la
 * differenza conta, e la schermata la dice con parole diverse. */
export function schedeDelProgramma(programma) {
  const grezze = primoCampo(programma, CAMPI_PROGRAMMA.schede);
  if (!Array.isArray(grezze)) return null;
  return grezze
    .filter((s) => s && typeof s === "object" && !s.deletedAt)
    .map((s, i) => {
      const esercizi = primoCampo(s, CAMPI_PROGRAMMA.eserciziScheda);
      return {
        codice: testo(primoCampo(s, CAMPI_PROGRAMMA.codiceScheda)) || "scheda " + (i + 1),
        nome: testo(primoCampo(s, CAMPI_PROGRAMMA.nomeScheda)),
        settimana: numeroOppureNull(primoCampo(s, CAMPI_PROGRAMMA.settimanaScheda)),
        esercizi: Array.isArray(esercizi) ? esercizi.filter((e) => e && typeof e === "object" && !e.deletedAt).length : null,
        ordine: numeroOppureNull(s.order)
      };
    })
    .sort((a, b) => (a.ordine == null ? 0 : a.ordine) - (b.ordine == null ? 0 : b.ordine) || a.codice.localeCompare(b.codice));
}

/* PASSO 12 — i nomi di un esercizio, come li scrivono il documento v1 e la
 * ricostruzione v2. L'ordine combacia con il Volume (`n` prima di tutto). */
export const NOMI_ESERCIZIO = Object.freeze(["n", "nome", "name", "esercizio"]);

/* Quante righe delle schede portate DENTRO il documento del programma non hanno
 * il nome dell'esercizio. Non e' un conto del volume: e' il motivo per cui,
 * quando i documenti v2 ci sono, la fonte buona sono i v2. Una riga cancellata
 * non si conta, perche' non e' una riga della scheda. */
export function righeSenzaNomeDelleSchede(programma) {
  const grezze = primoCampo(programma, CAMPI_PROGRAMMA.schede);
  if (!Array.isArray(grezze)) return 0;
  let senza = 0;
  grezze.forEach((s) => {
    if (!s || typeof s !== "object" || s.deletedAt) return;
    const esercizi = primoCampo(s, CAMPI_PROGRAMMA.eserciziScheda);
    if (!Array.isArray(esercizi)) return;
    esercizi.forEach((e) => {
      if (!e || typeof e !== "object" || e.deletedAt) return;
      if (!testo(primoCampo(e, NOMI_ESERCIZIO))) senza += 1;
    });
  });
  return senza;
}

/* La rotazione PREVISTA: si legge dal campo del programma se c'è, altrimenti
 * dai codici delle schede. Se non c'è né l'uno né l'altro resta `registrata:
 * false` — e la schermata lo dice, invece di dedurla dall'ordine dei logbook
 * (quella è la rotazione osservata, che è un'altra cosa). */
export function rotazionePrevista(programma, schede) {
  const grezza = primoCampo(programma, CAMPI_PROGRAMMA.rotazione);
  const codici = [];
  if (Array.isArray(grezza)) {
    grezza.forEach((voce) => {
      if (voce == null) return;
      const c = typeof voce === "object" ? testo(primoCampo(voce, CAMPI_PROGRAMMA.codiceScheda) || voce.code) : testo(voce);
      if (c && codici.indexOf(c) === -1) codici.push(c);
    });
  }
  if (codici.length) return { codici, registrata: true, fonte: "campo del programma" };
  const daSchede = (schede || []).map((s) => s.codice).filter(Boolean);
  if (daSchede.length) return { codici: daSchede, registrata: true, fonte: "codici delle schede lette" };
  return { codici: [], registrata: false, fonte: NON };
}

/* Quali codici scheda compaiono nei logbook, quante volte e quando l'ultima
 * volta. È l'unica cosa che B può dire di sicuro sulle schede: quello che
 * l'atleta ha davvero allenato. */
export function seduteOsservate(sedute, codici) {
  const elenco = Array.isArray(sedute) ? sedute.filter((s) => s && typeof s === "object") : [];
  const delProgramma = Array.isArray(codici) && codici.length ? codici : null;
  const perCodice = Object.create(null);
  let conCodice = 0;
  let dentro = 0;
  let fuori = 0;
  let senzaData = 0;
  elenco.forEach((s) => {
    const codice = codiceScheda(s);
    const data = dataDiSeduta(s);
    if (!data) senzaData += 1;
    if (!codice) return;
    conCodice += 1;
    const suo = !delProgramma || delProgramma.indexOf(codice) !== -1;
    if (suo) dentro += 1; else fuori += 1;
    if (!perCodice[codice]) perCodice[codice] = { codice, numero: 0, ultima: null, dentro: suo };
    perCodice[codice].numero += 1;
    if (data && (!perCodice[codice].ultima || data > perCodice[codice].ultima)) perCodice[codice].ultima = data;
  });
  const righe = Object.keys(perCodice).map((c) => perCodice[c]);
  righe.sort((a, b) => b.numero - a.numero || a.codice.localeCompare(b.codice));
  return { righe, conCodice, dentro, fuori, senzaData, totale: elenco.length };
}

/* L'ordine di lettura dei programmi: prima i creati prima, poi l'id. Serve a
 * dire quale è «Programma 1» senza inventare: l'ordine del v31 non è un campo
 * del documento, quindi si dichiara il criterio usato. */
export function elencoProgrammiOrdinato(programmi) {
  const elenco = Array.isArray(programmi) ? programmi.filter((p) => p && typeof p === "object") : [];
  const perData = (a, b) => testo(primoCampo(a, CAMPI_PROGRAMMA.creato)).localeCompare(testo(primoCampo(b, CAMPI_PROGRAMMA.creato)))
    || testo(a.id).localeCompare(testo(b.id));
  return elenco.slice().sort(perData);
}

/* Il profilo del programma: quello che il documento dice, campo per campo. */
export function profiloProgramma(programma) {
  if (!programma || typeof programma !== "object") {
    return {
      presente: false, nome: NON, stato: statoInChiaro(""), segno: "vuoto", bozza: false, fase: "", inizio: "", durata: null,
      giorni: null, descrizione: "", messaggio: "", aggiornato: "", id: "", aliasId: [], archiviato: false
    };
  }
  const stato = statoInChiaro(primoCampo(programma, CAMPI_PROGRAMMA.stato));
  /* B.21 PASSO 2c \u2014 \u00abbozza\u00bb e' `status: "draft"` e basta: \u00abdisponibile\u00bb
   * (`available`) resta un altro stato e non si chiama bozza. */
  const bozzaVera = testo(primoCampo(programma, CAMPI_PROGRAMMA.stato)).toLowerCase() === "draft";
  const inizioGrezzo = dataISO(primoCampo(programma, CAMPI_PROGRAMMA.inizio));
  return {
    presente: true,
    id: testo(programma.id) || testo(programma.docId).replace(/^program-v2-meta-/, ""),
    aliasId: [programma.importedFromB && programma.importedFromB.programId, programma.originalProgramId, programma.sourceProgramId, programma.importedProgramId, programma.programId, programma.docId, testo(programma.docId).replace(/^program-v2-meta-/,"")]
      .map(testo).filter((x, i, a) => x && a.indexOf(x) === i),
    nome: testo(primoCampo(programma, CAMPI_PROGRAMMA.nome)) || NON,
    stato: stato.parola,
    segno: stato.segno,
    bozza: bozzaVera,
    fase: testo(primoCampo(programma, CAMPI_PROGRAMMA.fase)) || testo(programma.periodization && programma.periodization.phase),
    inizio: inizioGrezzo,
    durata: numeroOppureNull(primoCampo(programma, CAMPI_PROGRAMMA.durata)),
    giorni: numeroOppureNull(primoCampo(programma, CAMPI_PROGRAMMA.giorni)),
    descrizione: testo(primoCampo(programma, CAMPI_PROGRAMMA.descrizione)),
    messaggio: testo(primoCampo(programma, CAMPI_PROGRAMMA.messaggio)),
    aggiornato: testo(primoCampo(programma, CAMPI_PROGRAMMA.aggiornato)),
    archiviato: Boolean(programma.archivedAt) || stato.segno === "archivio"
  };
}

function dataItaliana(d) {
  if (!d) return null;
  return String(d.getUTCDate()).padStart(2, "0") + "/" + String(d.getUTCMonth() + 1).padStart(2, "0") + "/" + d.getUTCFullYear();
}

/* Riepilogo pronto per la schermata.
 * `o.schedeV2` è la ricostruzione dei documenti v2 (comune/schede-v2.js): quando
 * il documento-programma non porta le schede — succede sempre, nel formato v2 —
 * si usano quelle, lette in sola lettura. `o.oggi` e `o.quante` servono al
 * prospetto delle settimane. */
/* L'ultima volta che un esercizio è stato fatto. Si guardano le sedute con il
 * codice di una scheda del programma, si prende quella con la data più recente
 * e il kg scritto su quell'esercizio. Se il kg manca resta la data; se la
 * seduta non c'è la riga resta vuota: qui non si inventa niente. */
export function chiavePrestazione(codice, nome) {
  const c = testo(codice).toUpperCase();
  const n = testo(nome).toLowerCase().replace(/\s+/g, " ").trim();
  return c + "|" + n;
}

function dataDaTesto(valore) {
  const t = testo(valore);
  const ita = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(t);
  if (ita) return new Date(Date.UTC(Number(ita[3]), Number(ita[2]) - 1, Number(ita[1])));
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
  if (iso) return new Date(Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])));
  return null;
}

function kgInTesto(valore) {
  if (valore == null) return null;
  const n = Number(valore);
  if (!Number.isFinite(n)) return null;
  return String(Math.round(n * 100) / 100).replace(".", ",");
}

export function prestazioniUltime(sedute, codici) {
  const elenco = Array.isArray(sedute) ? sedute : [];
  const delProgramma = Array.isArray(codici) && codici.length ? codici.map((c) => String(c).toUpperCase()) : null;
  const mappa = Object.create(null);
  elenco.forEach((s) => {
    if (!s || typeof s !== "object") return;
    const codice = String(codiceScheda(s) || "").toUpperCase();
    if (!codice) return;
    if (delProgramma && delProgramma.indexOf(codice) === -1) return;
    const dataSeduta = dataDiSeduta(s) || dataDaTesto(s.dateInput || s.date);
    const esercizi = Array.isArray(s.exercises) ? s.exercises : [];
    esercizi.forEach((e) => {
      if (!e || typeof e !== "object") return;
      const nome = testo(e.name || e.nome || e.exercise);
      if (!nome) return;
      const kg = kgInTesto(e.kg != null ? e.kg : e.maxKg);
      const sua = dataDaTesto(e.date) || dataSeduta;
      const chiave = chiavePrestazione(codice, nome);
      const prima = mappa[chiave];
      if (!prima) { mappa[chiave] = { data: sua, kg }; return; }
      if (sua && (!prima.data || sua > prima.data)) { prima.data = sua; prima.kg = kg; return; }
      if (!prima.data && !sua && prima.kg == null && kg != null) prima.kg = kg;
    });
  });
  const out = Object.create(null);
  Object.keys(mappa).forEach((k) => {
    const p = mappa[k];
    out[k] = { data: p.data ? dataItaliana(p.data) : null, kg: p.kg };
  });
  return out;
}

/* ---------------------------------------------------------------------------
 * PASSO 9 — la ricerca delle schede, una sola per tutte le schermate.
 *
 * La zona B puo' legare le schede in due modi: al campo `programId` che porta
 * l'id del programma (`prg111`), oppure all'id del DOCUMENTO che le contiene
 * (`program-v2-meta-prg111`). Cercare solo l'id nudo faceva rispondere «non ha
 * schede leggibili» anche quando le schede c'erano: Riepilogo volume,
 * Specializzazione e la carta RED-S restavano vuoti.
 *
 * Ordine dichiarato: id esatto -> prefisso + id -> chiave che finisce con
 * l'id -> id nudo ricavato togliendo il prefisso. Entra la ricostruzione,
 * esce il gruppo con i numeri della ricerca: nessuna scrittura, nessun DOM.
 * ------------------------------------------------------------------------- */
export const PREFISSO_PROGRAMMA = "program-v2-meta-";

function testoChiave(valore) {
  return String(valore == null ? "" : valore).trim();
}

function gruppiSchede(schedeV2) {
  const per = schedeV2 && typeof schedeV2 === "object" ? schedeV2.perProgramma : null;
  if (!per || typeof per !== "object") return [];
  return Object.keys(per).map((k) => per[k]).filter((g) => g && typeof g === "object");
}

export function contaSchedeGruppo(gruppo) {
  if (!gruppo) return 0;
  return (Array.isArray(gruppo.schede) ? gruppo.schede.length : 0)
    + (Array.isArray(gruppo.archiviate) ? gruppo.archiviate.length : 0);
}

export function schedePerProgramma(schedeV2, profilo) {
  const id = testoChiave(profilo && typeof profilo === "object" ? profilo.id : profilo);
  const gruppi = gruppiSchede(schedeV2);
  const chiave = (g) => testoChiave(g.programId);
  let gruppo = null;
  let come = null;
  if (id) {
    gruppo = gruppi.filter((g) => chiave(g) === id)[0] || null;
    if (gruppo) come = "id esatto";
    if (!gruppo) {
      gruppo = gruppi.filter((g) => chiave(g) === PREFISSO_PROGRAMMA + id)[0] || null;
      if (gruppo) come = "id del documento";
    }
    if (!gruppo) {
      gruppo = gruppi.filter((g) => chiave(g).endsWith(id))[0] || null;
      if (gruppo) come = "id in coda alla chiave";
    }
    if (!gruppo && id.indexOf(PREFISSO_PROGRAMMA) === 0) {
      const nudo = id.slice(PREFISSO_PROGRAMMA.length);
      gruppo = gruppi.filter((g) => chiave(g) === nudo)[0] || null;
      if (gruppo) come = "id nudo del documento";
    }
  }
  return {
    gruppo,
    come,
    idCercato: id,
    gruppi: gruppi.length,
    lette: gruppi.reduce((a, g) => a + contaSchedeGruppo(g), 0),
    legate: contaSchedeGruppo(gruppo)
  };
}

export function riepilogoProgramma(programma, sedute, opzioni) {
  const o = opzioni || {};
  const profilo = profiloProgramma(programma);
  const dalDocumento = profilo.presente ? schedeDelProgramma(programma) : null;
  /* PASSO 9: la ricerca tollerante sta in `schedePerProgramma`, la stessa che
   * usa la carta RED-S. Cercare solo `perProgramma[profilo.id]` lasciava
   * `schede` null quando la zona B legava le schede all'id del documento. */
  const cercaV2 = schedePerProgramma(o.schedeV2, profilo);
  const v2 = cercaV2.gruppo;
  /* PASSO 12 — LA PRECEDENZA E' CAMBIATA. Prima vincevano le schede dentro il
   * documento del programma (v1), poi i documenti v2. Ma Programma 1 e la
   * carta RED-S leggono i v2, che portano nomi e distretti veri; il v1 del
   * programma porta righe senza nome, e il Volume le contava come «righe
   * contate» senza distretto. Adesso: se i v2 ci sono e hanno schede, vincono
   * loro; il v1 resta il ripiego, e `fonteSchede` dice quale ha vinto e perche'.
   */
  const v2Schede = v2 && Array.isArray(v2.schede) ? v2.schede : null;
  const v2Piene = Array.isArray(v2Schede) && v2Schede.length > 0;
  const v1Piene = Array.isArray(dalDocumento) && dalDocumento.length > 0;
  const v1SenzaNome = profilo.presente ? righeSenzaNomeDelleSchede(programma) : 0;
  let schede = dalDocumento;
  let archiviate = [];
  let fonteSchede = dalDocumento ? "documento del programma (v1)" : null;
  if (v2Piene) {
    schede = v2Schede;
    archiviate = Array.isArray(v2.archiviate) ? v2.archiviate : [];
    fonteSchede = "documenti v2 · program-v2-sheet- / -exercise-"
      + (cercaV2.come ? " · legame: " + cercaV2.come : "")
      + " · scelta: i v2 portano i nomi degli esercizi"
      + (v1Piene
        ? (v1SenzaNome
          ? " · v1 scartato: " + v1SenzaNome + " righe senza nome"
          : " · v1 scartato: qui la fonte unica sono i v2")
        : " · nessun documento v1");
  } else if (v1Piene) {
    schede = dalDocumento;
    fonteSchede = "documento del programma (v1) · scelta: "
      + (v2 ? "i documenti v2 ci sono ma non ne resta nessuna scheda attiva" : "la zona B non ha documenti v2 per questo programma")
      + (v1SenzaNome ? " · attenzione: " + v1SenzaNome + " righe senza nome" : "");
  } else if (dalDocumento) {
    schede = [];
    fonteSchede = "documento del programma (v1) · scelta: le schede sono nel documento ma non ne resta nessuna attiva";
  }
  let schedeMotivo = null;
  if (schede === null) {
    schedeMotivo = "nessuna scheda letta per questo programma";
  } else if (!schede.length) {
    schedeMotivo = "i documenti delle schede ci sono ma non ne resta nessuna attiva";
  }
  const rotazione = rotazionePrevista(programma, schede);
  const osservato = seduteOsservate(sedute, rotazione.codici);
  const codiciVisti = osservato.righe.map((x) => x.codice);
  const esercizi = schede && schede.length
    ? schede.reduce((a, s) => a + (s.numeroEsercizi != null ? s.numeroEsercizi : (s.esercizi == null ? 0 : s.esercizi)), 0)
    : (schede ? 0 : null);
  const viste = rotazione.codici.map((c) => {
    const riga = osservato.righe.find((r) => r.codice === c) || null;
    return { codice: c, numero: riga ? riga.numero : 0, ultima: riga && riga.ultima ? dataItaliana(riga.ultima) : null };
  });
  const settimaneGrezze = Array.isArray(o.settimane) ? o.settimane : settimaneOsservate(sedute, o.quante || 8, o.oggi || new Date());
  const settimane = settimaneGrezze.map((s, i) => ({
    numero: i + 1,
    etichetta: s.etichetta,
    codici: s.giorni ? s.giorni.filter((g) => g.codice).map((g) => g.codice) : [],
    sedute: s.sedute == null ? 0 : s.sedute
  }));
  return {
    indice: Number.isFinite(Number(o.indice)) ? Number(o.indice) : 0,
    totaleProgrammi: Number.isFinite(Number(o.totaleProgrammi)) ? Number(o.totaleProgrammi) : null,
    profilo,
    schede,
    archiviate,
    schedeMotivo,
    fonteSchede,
    sceltaSchede: {
      vincente: v2Piene ? "v2" : (v1Piene ? "v1" : (dalDocumento ? "v1-vuoto" : null)),
      v2: v2Piene,
      v1: v1Piene,
      righeSenzaNomeV1: v1SenzaNome
    },
    legameSchede: {
      come: cercaV2.come,
      idCercato: cercaV2.idCercato,
      gruppi: cercaV2.gruppi,
      lette: cercaV2.lette,
      legate: cercaV2.legate
    },
    rotazione,
    codiciVisti,
    osservato,
    prestazioni: prestazioniUltime(sedute, rotazione.codici),
    viste,
    settimane,
    esercizi,
    senzaData: osservato.senzaData
  };
}

/* Le cose che la schermata del programma non può dire, e perché. */
export function coseNonRegistrateProgramma() {
  return [
    ["Settimane rimaste", "la data di inizio e la durata ci sono, ma lo scarico e il test non sono nel documento: qui non si contano le settimane «di piano»"],
    ["Giorni della settimana", "il programma dice quanti giorni a settimana, non quali: la Pianificazione mette le schede nei giorni nell'ordine della rotazione, e i giorni che avanzano sono riposo"],
    ["Visibilità all'atleta", "la data «visibile all'atleta dal» non è tra i campi che leggo: resta non registrata"],
    ["Ordine dei programmi", "il numero 1, 2, 3 non è un campo: qui l'ordine è per data di creazione, poi per id — dichiarato, non indovinato"]
  ];
}

export const PROGRAMMA_NON_REGISTRATO = NON;

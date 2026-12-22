/* Barbell Diva B — i dettagli del check-in dal telefono (passo 80).
 *
 * Tre comandi della schermata check-in smettono di essere muti e scrivono nello
 * STESSO documento del giorno, `checkins/{AAAA-MM-GG}`, dentro `dettagli`:
 *
 *   sonno        → dettagli.sonno (1-5 dei volti) e dettagli.oreSonno (numero)
 *   questionario → dettagli.questionario (le risposte così come sono)
 *   limitazioni  → dettagli.limitazioni (distretti spuntati, voci, nota)
 *
 * Qui c'è solo la LETTURA della schermata e la colla: la scrittura vive in
 * mobile/sync.js (l'unico modulo del telefono che tocca il cloud, esente dalla
 * guardia 02), chiamata da window.BD_SYNC come fa già mobile/prescrizione.js.
 * Nessun accesso nuovo, nessuna sessione nuova: quella di sync.js.
 *
 * Regola di sempre: se non c'è niente da salvare si dice il perché; un numero
 * che non si legge non diventa 0 e non si inventa nessun valore.
 */

import { faseDaChiave } from "../comune/fase-alimentazione.js?v=b2.53-passo122b-fix-etichette-anagrafica-20261222";

const NON = "—";

const due = (n) => (n < 10 ? "0" : "") + n;

export function giornoLocale(d) {
  const x = d instanceof Date ? d : new Date();
  return x.getFullYear() + "-" + due(x.getMonth() + 1) + "-" + due(x.getDate());
}

export function oraBreve(d) {
  const x = d instanceof Date ? d : new Date();
  return due(x.getHours()) + ":" + due(x.getMinutes());
}

/* «7,5» → 7.5 · «» → null · «abc» → null · «0» e «25» → null.
 * Il chiamante distingue «vuoto» da «illeggibile» con `testoOre`. */
export function numeroOre(v) {
  const s = String(v == null ? "" : v).trim().replace(",", ".");
  if (!s) return null;
  const n = Number(s);
  if (!Number.isFinite(n) || n <= 0 || n > 24) return null;
  return n;
}

function valore(doc, selettore) {
  const e = doc && doc.querySelector ? doc.querySelector(selettore) : null;
  return String((e && e.value) || "").trim();
}

function dataScelta(doc, selettore) {
  const v = valore(doc, selettore);
  return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
}

/* I volti del sonno: uno acceso vale 1-5, nessuno acceso vale null. */
export function voltiSonno(doc) {
  if (!doc || !doc.querySelector) return null;
  const acceso = doc.querySelector("#sonnoVolti .on") || doc.querySelector("[data-sonno].on");
  if (!acceso) return null;
  const n = Number(acceso.getAttribute("data-sonno") || String(acceso.textContent || "").trim());
  return Number.isInteger(n) && n >= 1 && n <= 5 ? n : null;
}

/* Sonno: data (o oggi), volti e ore. Salva quello che c'è, non inventa l'altro. */
export function leggiSonno(doc, adesso) {
  const giorno = dataScelta(doc, "#sonnoData") || giornoLocale(adesso instanceof Date ? adesso : (adesso && adesso()) || new Date());
  const sonno = voltiSonno(doc);
  const grezzo = valore(doc, "#sonnoOre");
  const ore = numeroOre(grezzo);
  if (grezzo && ore == null) {
    return { errore: "Le ore del sonno non si leggono: scrivi un numero tra 0 e 24 (es. 7,5)." };
  }
  if (sonno == null && ore == null) {
    return { errore: "Niente da salvare: scegli un volto del sonno o scrivi le ore." };
  }
  const dettagli = {};
  if (sonno != null) dettagli.sonno = sonno;
  if (ore != null) dettagli.oreSonno = ore;
  return { giorno, dettagli };
}

/* Il questionario settimanale: le risposte così come sono, senza interpretarle.
 * aperte = Q1…Q5 (solo quelle scritte) · voti = q9…q16 (1-10) · nota. */
export function leggiQuestionario(doc) {
  if (!doc || !doc.querySelector) return { errore: "Questionario non in pagina." };
  const giorno = dataScelta(doc, "#qsData") || giornoLocale();
  const aperte = {};
  for (let i = 1; i <= 5; i += 1) {
    const t = valore(doc, "#qsAperta" + i);
    if (t) aperte["q" + i] = t;
  }
  const voti = {};
  Array.from(doc.querySelectorAll("[data-q]")).forEach((gruppo) => {
    const scelto = gruppo.querySelector(".on");
    if (!scelto) return;
    const n = Number(String(scelto.textContent || "").trim());
    if (Number.isInteger(n) && n >= 1 && n <= 10) voti[gruppo.getAttribute("data-q")] = n;
  });
  const nota = valore(doc, "#qsNota");
  /* Le due voci del vecchio check-in settimanale arrivano in `voti` con le
   * altre (libido, sostenibilita): stesso percorso, nessun campo nuovo. */
  const compGrezzo = valore(doc, "#qsComp");
  let compliancePasti = null;
  if (compGrezzo) {
    const n = Number(compGrezzo);
    if (!Number.isInteger(n) || n < 0 || n > 100) {
      return { errore: "La compliance pasti non si legge: scrivi un numero tra 0 e 100." };
    }
    compliancePasti = n;
  }
  if (!Object.keys(aperte).length && !Object.keys(voti).length && !nota && compliancePasti == null) {
    return { errore: "Questionario vuoto: rispondi almeno a una domanda." };
  }
  const questionario = { data: giorno, aperte, voti, nota };
  if (compliancePasti != null) questionario.compliancePasti = compliancePasti;
  return { giorno, dettagli: { questionario } };
}

/* Il «dopo mangiato»: le sei voci 1-10 (fame, voglie, pensiero_cibo, gonfiore,
 * pesantezza, difficoltà_pasti) e la nota libera. Il salvataggio è quello di
 * `salva()` qui sotto: scrive `dettagli.nutrizione` nello stesso documento del
 * giorno, con merge. Un tocco senza nessuna risposta non inventa niente. */
export function leggiNutrizione(doc, adesso) {
  if (!doc || !doc.querySelector) return { errore: "Dopo mangiato non in pagina." };
  const giorno = giornoLocale(typeof adesso === "function" ? adesso() : adesso instanceof Date ? adesso : new Date());
  const voci = {};
  Array.from(doc.querySelectorAll("[data-qm]")).forEach((gruppo) => {
    const scelto = gruppo.querySelector(".on");
    if (!scelto) return;
    const n = Number(String(scelto.textContent || "").trim());
    if (Number.isInteger(n) && n >= 1 && n <= 10) voci[gruppo.getAttribute("data-qm")] = n;
  });
  const nota = valore(doc, "#qmNota");
  if (!Object.keys(voci).length && !nota) {
    return { errore: "Niente da salvare: scegli almeno una voce o scrivi la nota." };
  }
  const nutrizione = { data: giorno };
  Object.keys(voci).forEach((k) => { nutrizione[k] = voci[k]; });
  if (nota) nutrizione.nota = nota;
  return { giorno, dettagli: { nutrizione } };
}

/* Limitazioni e dolori: i distretti spuntati (se la schermata li ha), le voci
 * scritte nella lista e la nota. Nessuna interpretazione: si salvano le spunte. */
export function leggiLimitazioni(doc) {
  if (!doc || !doc.querySelector) return { errore: "Limitazioni non in pagina." };
  const distretti = [];
  Array.from(doc.querySelectorAll("[data-distretto].on, [data-distretto][aria-pressed='true']")).forEach((e) => {
    const nome = String(e.getAttribute("data-distretto") || e.textContent || "").trim();
    if (nome && distretti.indexOf(nome) === -1) distretti.push(nome);
  });
  const voci = [];
  Array.from(doc.querySelectorAll("#limLista .srow:not(.gone) .t")).forEach((e) => {
    const t = String(e.textContent || "").trim();
    if (t && voci.indexOf(t) === -1) voci.push(t);
  });
  const nota = valore(doc, "#limNota");
  /* v2.26: la lista vuota è un salvataggio vero (Alice ha cancellato tutto
   * col cestino): deve arrivare al PC, non essere rifiutata, altrimenti la
   * vecchia limitazione risorge. Solo senza schermata è un errore. */
  if (!doc.querySelector("#limLista") && !distretti.length && !voci.length && !nota) {
    return { errore: "Nessuna limitazione da inviare: aggiungi una riga o spunta un distretto." };
  }
  return { giorno: giornoLocale(), dettagli: { limitazioni: { distretti, voci, nota } } };
}

/* Salute/Garmin: inserimento guidato dei numeri che l'orologio mostra
 * (passi, ore di sonno, battito a riposo, peso). La pagina web NON può
 * leggere Health Connect da sola: serve un'app Android con permessi.
 * Qui si salvano solo i valori scritti da Alice, negli stessi dettagli
 * del giorno che il PC già legge (oreSonno, peso) più passi/battito. */
export function leggiSalute(doc, adesso) {
  if (!doc || !doc.querySelector) return { errore: "Card Salute non in pagina." };
  const giorno = dataScelta(doc, "#saluteData") || giornoLocale(adesso instanceof Date ? adesso : (adesso && adesso()) || new Date());
  const dettagli = {};
  const salute = { fonte: "orologio, inserito a mano" };
  const passiGrezzi = valore(doc, "#salutePassi").replace(/[\.\s]/g, "");
  if (passiGrezzi) {
    const passi = Number(passiGrezzi);
    if (!Number.isInteger(passi) || passi < 0 || passi > 200000) return { errore: "I passi non si leggono: scrivi un numero intero (es. 8500)." };
    dettagli.passi = passi; salute.passi = passi;
  }
  const oreGrezze = valore(doc, "#saluteSonnoOre");
  if (oreGrezze) {
    const ore = numeroOre(oreGrezze);
    if (ore == null) return { errore: "Le ore del sonno non si leggono: scrivi un numero tra 0 e 24 (es. 7,5)." };
    dettagli.oreSonno = ore; salute.oreSonno = ore;
  }
  const battitoGrezzo = valore(doc, "#saluteBattito");
  if (battitoGrezzo) {
    const battito = Number(battitoGrezzo);
    if (!Number.isInteger(battito) || battito < 25 || battito > 220) return { errore: "Il battito a riposo non si legge: scrivi i bpm (es. 58)." };
    dettagli.battitoRiposo = battito; salute.battitoRiposo = battito;
  }
  const pesoGrezzo = valore(doc, "#salutePeso");
  if (pesoGrezzo) {
    const kg = Number(pesoGrezzo.replace(",", "."));
    if (!Number.isFinite(kg) || kg < 25 || kg > 350) return { errore: "Il peso non si legge: scrivi i kg (es. 63,5)." };
    dettagli.peso = { data: giorno, kg, nota: "da orologio/salute" }; salute.pesoKg = kg;
  }
  if (!Object.keys(dettagli).length) return { errore: "Niente da salvare: scrivi almeno passi, sonno, battito o peso." };
  dettagli.salute = salute;
  return { giorno, dettagli };
}

/* --- v2.21: le schermate che erano toast finti ---------------------------
 * Passi (Dashboard), alimentazione/macro e integratori (Alimentazione),
 * «I miei dati» e Anamnesi (Altro): stessa scrittura degli altri dettagli,
 * stesso documento del giorno con merge. Rifare lo stesso giorno aggiorna
 * la stessa voce: niente doppioni, niente cancellazioni degli altri campi. */

function numeroIntero(v, min, max) {
  const grezzo = String(v == null ? "" : v).trim().replace(/[\.\s]/g, "");
  if (!grezzo) return null;
  const n = Number(grezzo);
  return Number.isInteger(n) && n >= min && n <= max ? n : NaN;
}
function numeroDecimale(v, min, max) {
  const grezzo = String(v == null ? "" : v).trim().replace(",", ".");
  if (!grezzo) return null;
  const n = Number(grezzo);
  return Number.isFinite(n) && n >= min && n <= max ? Math.round(n * 10) / 10 : NaN;
}
function scelto(doc, selettore) {
  const gruppo = doc && doc.querySelector ? doc.querySelector(selettore) : null;
  const acceso = gruppo && gruppo.querySelector ? gruppo.querySelector(".on") : null;
  return acceso ? String(acceso.textContent || "").trim() : "";
}

/* Passi giornalieri dalla Dashboard: data + numero. Il Garmin automatico
 * scrive lo stesso campo `dettagli.passi`: vince l'ultimo salvataggio. */
export function leggiPassi(doc, adesso) {
  const giorno = dataScelta(doc, "#passiData") || giornoLocale(adesso instanceof Date ? adesso : (adesso && adesso()) || new Date());
  const passi = numeroIntero(valore(doc, "#passiVal"), 0, 200000);
  if (passi == null) return { errore: "Niente da salvare: scrivi i passi del giorno." };
  if (Number.isNaN(passi)) return { errore: "I passi non si leggono: scrivi un numero intero (es. 8500)." };
  return { giorno, dettagli: { passi } };
}

/* Alimentazione e macro: cosa ha mangiato (kcal/carbo/proteine/grassi),
 * i pasti con kcal, e il target giornaliero se lo dichiara lei. Solo i
 * campi scritti: un campo vuoto resta fuori, non diventa 0. */
export function leggiAlimentazione(doc, adesso) {
  if (!doc || !doc.querySelector) return { errore: "Alimentazione non in pagina." };
  const giorno = dataScelta(doc, "#alimData") || giornoLocale(adesso instanceof Date ? adesso : (adesso && adesso()) || new Date());
  const campi = [
    ["mangiate", "#alimKcal", 0, 10000, "le kcal mangiate"],
    ["carbo", "#alimCarbo", 0, 2000, "i carboidrati (g)"],
    ["proteine", "#alimProteine", 0, 1000, "le proteine (g)"],
    ["grassi", "#alimGrassi", 0, 1000, "i grassi (g)"]
  ];
  const alimentazione = { data: giorno, fonte: "telefono, inserito a mano da Journal" };
  for (const [chiave, sel, min, max, nome] of campi) {
    const n = numeroDecimale(valore(doc, sel), min, max);
    if (Number.isNaN(n)) return { errore: "Non leggo " + nome + ": scrivi un numero (es. 1950)." };
    if (n != null) alimentazione[chiave] = n;
  }
  const pasti = [];
  Array.from(doc.querySelectorAll("[data-pasto]")).forEach((riga) => {
    const nome = String(riga.getAttribute("data-pasto") || "").trim();
    const desc = String(((riga.querySelector("[data-pasto-desc]") || {}).value) || "").trim();
    const kcal = numeroDecimale(String(((riga.querySelector("[data-pasto-kcal]") || {}).value) || ""), 0, 5000);
    if (nome && (desc || (kcal != null && !Number.isNaN(kcal)))) {
      pasti.push({ nome, dettaglio: desc, kcal: kcal != null && !Number.isNaN(kcal) ? kcal : null });
    }
  });
  if (pasti.length) alimentazione.pasti = pasti;
  const target = {};
  for (const [chiave, sel, nome] of [
    ["kcal", "#targetKcal", "il target kcal"], ["carbo", "#targetCarbo", "il target carbo (g)"],
    ["proteine", "#targetProteine", "il target proteine (g)"], ["grassi", "#targetGrassi", "il target grassi (g)"]
  ]) {
    const n = numeroDecimale(valore(doc, sel), 0, 10000);
    if (Number.isNaN(n)) return { errore: "Non leggo " + nome + ": scrivi un numero." };
    if (n != null) target[chiave] = n;
  }
  if (Object.keys(target).length) alimentazione.target = target;
  if (alimentazione.mangiate == null && alimentazione.carbo == null &&
      alimentazione.proteine == null && alimentazione.grassi == null && !pasti.length && !Object.keys(target).length) {
    return { errore: "Niente da salvare: scrivi kcal o macro di oggi, un pasto, o il target." };
  }
  return { giorno, dettagli: { alimentazione } };
}

/* v2.25 — la fase di Alimentazione: le tre della tab PC «Reset / Bulk /
 * Cut» (Definizione, Mantenimento, Crescita). Campo separato
 * `dettagli.faseAlimentazione`: salvarla non tocca kcal/macro/pasti/target
 * dello stesso giorno, e salvarli non tocca la fase. Nessuna scelta =
 * niente da salvare, mai una fase indovinata. */
export function leggiFaseAlimentazione(doc, adesso) {
  if (!doc || !doc.querySelector) return { errore: "Alimentazione non in pagina." };
  const acceso = doc.querySelector("[data-fase-alim] .on");
  const fase = faseDaChiave(acceso && acceso.getAttribute ? acceso.getAttribute("data-fase") : "");
  if (!fase) return { errore: "Scegli una fase: Definizione, Mantenimento o Crescita, poi salva." };
  const giorno = giornoLocale(adesso instanceof Date ? adesso : (adesso && adesso()) || new Date());
  return { giorno, dettagli: { faseAlimentazione: { k: fase.k, nome: fase.nome, data: giorno, fonte: "telefono, scelta a mano" } } };
}

/* Integratori: l'elenco configurato (righe della lista) e le spunte di
 * oggi sono due voci distinte dello stesso giorno. Le righe portano i dati
 * in attributi data-int-* così la lettura non dipende dal testo a schermo. */
function vociIntegratori(doc) {
  const voci = [];
  Array.from(doc.querySelectorAll("#intConf [data-int-nome]")).forEach((riga) => {
    const nome = String(riga.getAttribute("data-int-nome") || "").trim();
    if (!nome) return;
    voci.push({
      nome,
      dose: String(riga.getAttribute("data-int-dose") || ""),
      orario: String(riga.getAttribute("data-int-orario") || ""),
      periodo: String(riga.getAttribute("data-int-periodo") || ""),
      scorta: String(riga.getAttribute("data-int-scorta") || ""),
      note: String(riga.getAttribute("data-int-note") || "")
    });
  });
  return voci;
}
export function leggiIntegratoriElenco(doc, adesso) {
  if (!doc || !doc.querySelector) return { errore: "Elenco integratori non in pagina." };
  const giorno = giornoLocale(adesso instanceof Date ? adesso : (adesso && adesso()) || new Date());
  const voci = vociIntegratori(doc);
  /* Elenco vuoto = scelta dichiarata (li ha tolti tutti): si salva vuoto,
   * così il PC non rimostra il vecchio elenco. */
  return { giorno, dettagli: { integratoriElenco: { data: giorno, voci } } };
}
export function leggiIntegratoriSpunte(doc, adesso) {
  if (!doc || !doc.querySelector) return { errore: "Integratori non in pagina." };
  const giorno = giornoLocale(adesso instanceof Date ? adesso : (adesso && adesso()) || new Date());
  const voci = [];
  Array.from(doc.querySelectorAll("#intLista [data-spunta]")).forEach((riga) => {
    const nome = String(riga.getAttribute("data-int-nome") || "").trim();
    if (!nome) return;
    const cb = riga.querySelector(".cb");
    voci.push({ nome, preso: !!(cb && cb.classList && cb.classList.contains("on")) });
  });
  if (!voci.length) return { errore: "Nessun integratore in lista: aggiungilo qui sotto e salva l'elenco prima delle spunte." };
  return { giorno, dettagli: { integratoriSpunte: { data: giorno, voci } } };
}

/* «I miei dati»: il profilo che il PC mostra in Dati cliente. Solo i campi
 * scritti o scelti; il peso qui è quello di partenza dichiarato, la pesata
 * vera resta in Corpo (dettagli.peso) e non viene toccata. */
export function leggiProfilo(doc, adesso) {
  if (!doc || !doc.querySelector) return { errore: "I miei dati non in pagina." };
  const giorno = giornoLocale(adesso instanceof Date ? adesso : (adesso && adesso()) || new Date());
  const profilo = { data: giorno };
  const testi = [["nome", "#mdNome"], ["cognome", "#mdCognome"], ["nascita", "#mdNascita"], ["attrezzatura", "#mdAtt"]];
  testi.forEach(([k, sel]) => { const v = valore(doc, sel); if (v) profilo[k] = v; });
  if (profilo.nascita && !/^\d{4}-\d{2}-\d{2}$/.test(profilo.nascita)) {
    return { errore: "La data di nascita non si legge: scrivila come AAAA-MM-GG." };
  }
  for (const [k, sel, min, max, nome] of [
    ["eta", "#mdEta", 5, 110, "l'età"], ["altezza_cm", "#mdAltezza", 80, 250, "l'altezza (cm)"],
    ["peso_kg", "#mdPeso", 25, 350, "il peso (kg)"], ["anniAllenamento", "#mdAnni", 0, 80, "gli anni di allenamento"],
    ["seduteSettimana", "#mdSedute", 0, 14, "le sedute a settimana"]
  ]) {
    const n = numeroDecimale(valore(doc, sel), min, max);
    if (Number.isNaN(n)) return { errore: "Non leggo " + nome + ": scrivi un numero." };
    if (n != null) profilo[k] = n;
  }
  const sesso = scelto(doc, "[data-sesso]"); if (sesso) profilo.sesso = sesso;
  const obiettivo = scelto(doc, "[data-obb]"); if (obiettivo) profilo.obiettivo = obiettivo;
  const livello = scelto(doc, "[data-liv]"); if (livello) profilo.livello = livello;
  if (Object.keys(profilo).length <= 1) return { errore: "Niente da salvare: scrivi o scegli almeno un dato." };
  return { giorno, dettagli: { profilo } };
}

/* Anamnesi dal telefono: le risposte così come sono, una voce per giorno
 * (l'ultima vince sul PC). Vuota non si salva: non cancella la precedente. */
export function leggiAnamnesi(doc, adesso) {
  if (!doc || !doc.querySelector) return { errore: "Anamnesi non in pagina." };
  const giorno = giornoLocale(adesso instanceof Date ? adesso : (adesso && adesso()) || new Date());
  const risposte = {};
  Array.from(doc.querySelectorAll("[data-anam]")).forEach((campo) => {
    const chiave = String(campo.getAttribute("data-anam") || "").trim();
    const v = String(campo.value || "").trim();
    if (chiave && v) risposte[chiave] = v;
  });
  if (!Object.keys(risposte).length) return { errore: "Anamnesi vuota: scrivi almeno una risposta, poi salva." };
  return { giorno, dettagli: { anamnesiTelefono: { data: giorno, risposte } } };
}

/* Quale comando, quale lettura. */
export function leggiComando(tipo, doc, adesso) {
  if (tipo === "sonno") return leggiSonno(doc, adesso);
  if (tipo === "questionario") return leggiQuestionario(doc);
  if (tipo === "limitazioni") return leggiLimitazioni(doc);
  if (tipo === "nutrizione") return leggiNutrizione(doc, adesso);
  if (tipo === "salute") return leggiSalute(doc, adesso);
  if (tipo === "passi") return leggiPassi(doc, adesso);
  if (tipo === "alimentazione") return leggiAlimentazione(doc, adesso);
  if (tipo === "fase-alimentazione") return leggiFaseAlimentazione(doc, adesso);
  if (tipo === "integratori-elenco") return leggiIntegratoriElenco(doc, adesso);
  if (tipo === "integratori-spunte") return leggiIntegratoriSpunte(doc, adesso);
  if (tipo === "profilo") return leggiProfilo(doc, adesso);
  if (tipo === "anamnesi") return leggiAnamnesi(doc, adesso);
  return { errore: "Comando non riconosciuto: " + String(tipo || "") };
}

function scriviStato(doc, tipo, testo) {
  const n = doc && doc.querySelector ? doc.querySelector('[data-dettagli-stato="' + tipo + '"]') : null;
  if (n) n.textContent = testo;
}

/* Il salvataggio di un comando: legge, controlla, scrive con la sessione di
 * sync.js, e dice l'esito vero. `opz` serve alle prove (documento, sdk, config,
 * adesso finti); la pagina vera non passa niente. */
export function salva(tipo, opz) {
  const o = opz || {};
  const win = o.finestra || (typeof window !== "undefined" ? window : null);
  const doc = o.documento || (win && win.document) || null;
  const B = (win && win.BD_SYNC) || null;
  const adesso = typeof o.adesso === "function" ? o.adesso : () => new Date();

  const letto = leggiComando(tipo, doc, adesso);
  if (letto.errore) {
    scriviStato(doc, tipo, letto.errore);
    return Promise.resolve({ ok: false, motivo: letto.errore });
  }
  if (!B || typeof B.collega !== "function" || typeof B.salvaDettagli !== "function") {
    const motivo = "Cloud non collegato: riapri la pagina e riprova.";
    scriviStato(doc, tipo, motivo);
    return Promise.resolve({ ok: false, motivo });
  }
  scriviStato(doc, tipo, "Sto salvando…");
  const sdk = o.sdk || (win && win.firebase);
  const config = o.config || (win && win.BD_B);
  return B.collega(sdk, config)
    .then((c) => B.salvaDettagli({ sdk, db: c.db, uid: c.uid, giorno: letto.giorno, dettagli: letto.dettagli }))
    .then((esito) => {
      const ora = oraBreve(adesso());
      /* «Arriva al PC» si scrive SOLO quando il salvataggio è andato: prima era
       * una promessa statica nella schermata del telefono. */
      scriviStato(doc, tipo, "✓ salvato · " + ora + " · arriva al PC");
      return { ok: true, giorno: letto.giorno, dettagli: letto.dettagli, campi: (esito && esito.campi) || [] };
    })
    .catch((e) => {
      const msg = (e && (e.message || e.code)) || "errore sconosciuto";
      scriviStato(doc, tipo, "Non salvato: " + msg);
      return { ok: false, motivo: msg };
    });
}

if (typeof globalThis !== "undefined") {
  globalThis.BD_CHECKIN_DETTAGLI = { salva, leggiComando, leggiSonno, leggiQuestionario, leggiLimitazioni, leggiNutrizione, leggiSalute, leggiPassi, leggiAlimentazione, leggiFaseAlimentazione, leggiIntegratoriElenco, leggiIntegratoriSpunte, leggiProfilo, leggiAnamnesi };
}

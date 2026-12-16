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
  Array.from(doc.querySelectorAll("#limLista .srow .t")).forEach((e) => {
    const t = String(e.textContent || "").trim();
    if (t && voci.indexOf(t) === -1) voci.push(t);
  });
  const nota = valore(doc, "#limNota");
  if (!distretti.length && !voci.length && !nota) {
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

/* Quale comando, quale lettura. */
export function leggiComando(tipo, doc, adesso) {
  if (tipo === "sonno") return leggiSonno(doc, adesso);
  if (tipo === "questionario") return leggiQuestionario(doc);
  if (tipo === "limitazioni") return leggiLimitazioni(doc);
  if (tipo === "nutrizione") return leggiNutrizione(doc, adesso);
  if (tipo === "salute") return leggiSalute(doc, adesso);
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
      scriviStato(doc, tipo, "✓ salvato · " + ora + (tipo === "nutrizione" ? " · arriva al PC" : ""));
      return { ok: true, giorno: letto.giorno, campi: (esito && esito.campi) || [] };
    })
    .catch((e) => {
      const msg = (e && (e.message || e.code)) || "errore sconosciuto";
      scriviStato(doc, tipo, "Non salvato: " + msg);
      return { ok: false, motivo: msg };
    });
}

if (typeof globalThis !== "undefined") {
  globalThis.BD_CHECKIN_DETTAGLI = { salva, leggiComando, leggiSonno, leggiQuestionario, leggiLimitazioni, leggiNutrizione, leggiSalute };
}

/* comune/diva-consigli.js — il cervello della Diva: puro, senza DOM, testabile.
 *
 * Riceve uno snapshot di dati veri e restituisce fino a tre consigli, ognuno
 * con la sua espressione, il testo (max 140 caratteri), le fonti (i numeri
 * usati, così si può controllare) e la gravità. Nessun dato inventato: se manca
 * qualcosa, il consiglio che la usa non scatta; se mancano i dati in generale,
 * la Diva dice quanti check-in le servono e non aggiunge niente.
 *
 * Regola di casa, la stessa dal passo 62: la Diva non riempie i buchi.
 */

import { ESPRESSIONI_DIVA } from "./diva-facce.js";

const GIORNO = 86400000;
const LIMITE_TESTO = 140;

/* ---------- piccoli attrezzi ---------- */

function numero(v) {
  const n = typeof v === "string" ? Number(v.replace(",", ".")) : Number(v);
  return Number.isFinite(n) ? n : null;
}

function istante(v) {
  if (v instanceof Date) return isNaN(v) ? null : v;
  if (typeof v === "number") return new Date(v);
  if (typeof v === "string" && v) {
    const d = new Date(v.length === 10 ? v + "T12:00:00" : v);
    return isNaN(d) ? null : d;
  }
  return null;
}

function giorniTra(a, b) {
  if (!a || !b) return null;
  return Math.floor((b.getTime() - a.getTime()) / GIORNO);
}

const MESI = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];

function giornoBreve(d) {
  if (!d) return "";
  return d.getDate() + " " + MESI[d.getMonth()];
}

function limita(testo) {
  const t = String(testo == null ? "" : testo).replace(/\s+/g, " ").trim();
  if (t.length <= LIMITE_TESTO) return t;
  /* Screenshot Alice 23/12: il consiglio finiva a metà frase («…e la»).
   * Mai un taglio a metà: o la frase intera ci sta, o si chiude all'ultima
   * frase completa; se non ce n'è una, taglio di parola con «…» dichiarato. */
  const entro = t.slice(0, LIMITE_TESTO);
  const fineFrase = Math.max(entro.lastIndexOf(". "), entro.lastIndexOf("! "), entro.lastIndexOf("? "));
  if (fineFrase > 60) return entro.slice(0, fineFrase + 1).trim();
  const spazio = entro.lastIndexOf(" ");
  return (spazio > 60 ? entro.slice(0, spazio) : entro.slice(0, LIMITE_TESTO - 1)).trim() + "…";
}

/* ---------- lettura dello snapshot ---------- */

function checkinOrdinati(elenco) {
  return (Array.isArray(elenco) ? elenco : [])
    .map(function (c) {
      const quando = istante(c && (c.giorno || c.data || c.quando));
      if (!quando) return null;
      const v = (c && c.valori) || c || {};
      return {
        quando: quando,
        energia: numero(v.energia),
        sonno: numero(v.sonno),
        doms: numero(v.doms),
        stress: numero(v.stress),
        fame: numero(v.fame)
      };
    })
    .filter(Boolean)
    .sort(function (a, b) { return a.quando - b.quando; });
}

function seduteOrdinate(elenco) {
  return (Array.isArray(elenco) ? elenco : [])
    .map(function (s) {
      const quando = istante(s && (s.data || s.giorno || s.quando));
      if (!quando) return null;
      const volume = volumeDi(s);
      return {
        quando: quando,
        distretto: String((s && (s.distretto || s.gruppo || s.zona)) || "").trim(),
        esercizi: Array.isArray(s && s.esercizi) ? s.esercizi : [],
        /* Passo 70: la storia del PC porta il volume già calcolato, senza le
         * serie. Se le serie ci sono vince il conto fatto qui. */
        volume: volume != null ? volume : numero(s && s.volume)
      };
    })
    .filter(Boolean)
    .sort(function (a, b) { return b.quando - a.quando; });
}

function volumeDi(s) {
  const esercizi = Array.isArray(s && (s.esercizi || s.exercises)) ? (s.esercizi || s.exercises) : [];
  let totale = 0;
  let visto = false;
  esercizi.forEach(function (e) {
    const serie = Array.isArray(e && (e.serie || e.sets)) ? (e.serie || e.sets) : [];
    serie.forEach(function (x) {
      const kg = numero(x && (x.kg != null ? x.kg : x.peso));
      const rip = numero(x && (x.rip != null ? x.rip : x.reps));
      if (kg != null && rip != null && kg > 0 && rip > 0) {
        totale += kg * rip;
        visto = true;
      }
    });
  });
  return visto ? Math.round(totale) : null;
}

function nomeEsercizio(e) {
  if (!e) return "";
  if (typeof e === "string") return e;
  return String(e.nome || e.esercizio || e.name || "").trim();
}

function normalizza(snapshot) {
  const s = snapshot || {};
  const adesso = istante(s.adesso) || istante(s.oggi) || new Date();
  const checkin = checkinOrdinati(s.checkin);
  const sedute = seduteOrdinate(s.sedute);
  const dolori = (Array.isArray(s.dolori) ? s.dolori : [])
    .map(function (d) {
      if (typeof d === "string") return { distretto: d, quando: null };
      return { distretto: String((d && (d.distretto || d.zona)) || "").trim(), quando: istante(d && (d.quando || d.data)) };
    })
    .filter(function (d) { return !!d.distretto; });
  const ultimo = checkin.length ? checkin[checkin.length - 1] : null;
  return {
    adesso: adesso,
    checkin: checkin,
    sedute: sedute,
    dolori: dolori,
    ultimo: ultimo,
    readiness: numero(s.readiness) != null ? numero(s.readiness) : ultimo ? ultimo.energia : null,
    carichi: s.carichi && typeof s.carichi === "object" ? s.carichi : null,
    piano: Array.isArray(s.piano) ? s.piano : [],
    aderenza: s.aderenza && typeof s.aderenza === "object" ? s.aderenza : null,
    visti: s.visti && typeof s.visti === "object" ? s.visti : {}
  };
}

/* ---------- le regole ---------- */

function regolaDolore(s) {
  if (!s.dolori.length) return null;
  for (const dolore of s.dolori) {
    const d = dolore.distretto.toLowerCase();
    const tocca = function (testo) { return String(testo || "").toLowerCase().indexOf(d) >= 0; };
    const candidate = [];
    s.sedute.forEach(function (seduta) {
      if (!tocca(seduta.distretto)) return;
      seduta.esercizi.forEach(function (e) {
        const n = nomeEsercizio(e);
        if (n) candidate.push(n);
      });
    });
    s.piano.forEach(function (e) {
      const distretto = String((e && (e.distretto || e.gruppo)) || "");
      if (tocca(distretto)) {
        const n = nomeEsercizio(e);
        if (n) candidate.push(n);
      }
    });
    if (!candidate.length) {
      /* Scelta Alice 23/12: anche senza un esercizio da nominare, il dolore
         dichiarato merita il consiglio su riposo e volume. */
      return {
        espressione: "concentrata",
        gravita: "attenzione",
        testo: limita("Hai dichiarato " + dolore.distretto + ": volume basso lì e un giorno di riposo in più prima di ricaricare."),
        fonti: ["dolore " + dolore.distretto + " · dichiarato in anamnesi/telefono"]
      };
    }
    const nome = candidate[0];
    return {
      espressione: "arrabbiata",
      gravita: "stop",
      testo: limita("Hai segnalato dolore a " + dolore.distretto + " e la scheda carica ancora " + nome +
        ": oggi quello lo sostituiamo, togliamo volume lì e lasciamo riposare, senza discutere."),
      fonti: ["dolore " + dolore.distretto + " · dichiarato", "scheda attiva · " + nome]
    };
  }
  return null;
}

function regolaPausa(s) {
  if (!s.sedute.length) return null;
  const ultima = s.sedute[0];
  const giorni = giorniTra(ultima.quando, s.adesso);
  if (giorni == null || giorni < 10) return null;
  return {
    espressione: "triste",
    gravita: "attenzione",
    testo: limita("Sono " + giorni + " giorni che non registri una seduta. Ricomincia con mezz'ora, non con una gara."),
    fonti: ["ultima seduta " + giornoBreve(ultima.quando), giorni + " giorni fa"]
  };
}

function nottiBasse(s) {
  const ultimi = s.checkin.slice(-4);
  return ultimi.filter(function (c) { return c.sonno != null && c.sonno <= 2; });
}

function volumeInSalita(s) {
  let recente = 0;
  let prima = 0;
  let letto = false;
  s.sedute.forEach(function (seduta) {
    if (seduta.volume == null) return;
    const g = giorniTra(seduta.quando, s.adesso);
    if (g == null || g < 0) return;
    if (g < 7) { recente += seduta.volume; letto = true; }
    else if (g < 14) { prima += seduta.volume; letto = true; }
  });
  if (!letto || prima <= 0 || recente <= 0) return false;
  return recente > prima * 1.1;
}

function regolaScarica(s) {
  if (!s.sedute.length) return null;
  /* Passo 71 — è una tendenza: servono 4 notti lette. Con meno non scatta,
   * invece di leggere due notti qualsiasi come se fossero la storia. */
  if (s.checkin.length < NOTTI_TENDENZA) return null;
  const basse = nottiBasse(s);
  if (basse.length < 2) return null;
  if (!volumeInSalita(s)) return null;
  return {
    espressione: "assonnata",
    gravita: "attenzione",
    testo: limita("Sonno basso da " + basse.length + " notti e il volume sale: questa settimana scarica. La forza arriva quando dormi."),
    fonti: basse.map(function (c) { return "sonno " + c.sonno + "/5 · " + giornoBreve(c.quando); })
  };
}

function regolaDoms(s) {
  const u = s.ultimo;
  if (!u || u.doms == null || u.doms < 4) return null;
  const eta = giorniTra(u.quando, s.adesso);
  if (eta == null || eta > 3) return null;
  const recente = s.sedute.find(function (seduta) {
    const g = giorniTra(seduta.quando, s.adesso);
    return g != null && g >= 0 && g <= 2 && !!seduta.distretto;
  });
  if (!recente) return null;
  return {
    espressione: "concentrata",
    gravita: "attenzione",
    testo: limita("DOMS " + u.doms + "/5 e " + recente.distretto + " allenato " + (giorniTra(recente.quando, s.adesso) <= 1 ? "ieri" : "due giorni fa") +
      ": oggi sposta quel distretto o togli una serie."),
    fonti: ["DOMS " + u.doms + "/5 · " + giornoBreve(u.quando), recente.distretto + " · " + giornoBreve(recente.quando)]
  };
}

function regolaReadiness(s) {
  const u = s.ultimo;
  if (!u || s.readiness == null || s.readiness > 2) return null;
  if (u.stress == null || u.stress < 4) return null;
  return {
    espressione: "studiosa",
    gravita: "info",
    testo: limita("Readiness " + s.readiness + "/5 con stress " + u.stress + "/5: oggi tecnica, non carico. Il ferro non scappa."),
    fonti: ["readiness " + s.readiness + "/5", "stress " + u.stress + "/5 · " + giornoBreve(u.quando)]
  };
}

function regolaFame(s) {
  if (s.checkin.length < 3) return null;
  const ultimi = s.checkin.slice(-3);
  const tuttiBassi = ultimi.every(function (c) { return c.fame != null && c.fame <= 2; });
  if (!tuttiBassi) return null;
  const giorni = giorniTra(ultimi[0].quando, ultimi[2].quando);
  if (giorni == null || giorni < 2 || giorni > 3) return null;
  return {
    espressione: "triste",
    gravita: "attenzione",
    testo: limita("Fame a " + ultimi[2].fame + "/5 per tre check-in di fila: guarda l'introito, questa non è forza che manca."),
    fonti: ultimi.map(function (c) { return "fame " + c.fame + "/5 · " + giornoBreve(c.quando); })
  };
}

function recordRecente(s) {
  if (!s.carichi) return null;
  const nomi = Object.keys(s.carichi);
  for (const nome of nomi) {
    const punti = (Array.isArray(s.carichi[nome]) ? s.carichi[nome] : [])
      .map(function (p) {
        const quando = istante(p && (p.data || p.giorno || p.quando));
        const kg = numero(p && (p.kg != null ? p.kg : p.carico));
        return quando && kg != null ? { quando: quando, kg: kg } : null;
      })
      .filter(Boolean)
      .sort(function (a, b) { return a.quando - b.quando; });
    if (punti.length < 2) continue;
    const recenti = punti.filter(function (p) { const g = giorniTra(p.quando, s.adesso); return g != null && g >= 0 && g <= 14; });
    if (!recenti.length) continue;
    const primaFine = s.adesso.getTime() - 14 * GIORNO;
    const vecchi = punti.filter(function (p) { return p.quando.getTime() < primaFine; });
    if (!vecchi.length) continue;
    const massimo = Math.max.apply(null, recenti.map(function (p) { return p.kg; }));
    const massimoPrima = Math.max.apply(null, vecchi.map(function (p) { return p.kg; }));
    const salto = Math.round((massimo - massimoPrima) * 10) / 10;
    if (salto < 2.5) continue;
    const ultimo = recenti[recenti.length - 1];
    return {
      esercizio: nome,
      salto: salto,
      massimo: massimo,
      prima: massimoPrima,
      quando: ultimo.quando
    };
  }
  return null;
}

function regolaRecord(s) {
  const r = recordRecente(s);
  if (!r) return null;
  return {
    espressione: "felice",
    gravita: "info",
    testo: limita(r.esercizio + " è salito di " + r.salto + " kg in due settimane (" + r.prima + " → " + r.massimo + "). Questo non è caso, è lavoro."),
    fonti: [r.esercizio + " " + r.prima + " → " + r.massimo + " kg", "ultimo " + giornoBreve(r.quando)]
  };
}

function regolaAderenza(s) {
  const a = s.aderenza;
  if (!a) return null;
  /* Passo 71 — la settimana si legge con una settimana di check-in: sotto,
   * il 100% può essere un inizio, non un'abitudine. */
  if (s.checkin.length < GIORNI_ADERENZA) return null;
  const fatte = numero(a.fatte);
  const previste = numero(a.previste);
  if (fatte == null || previste == null || previste <= 0) return null;
  if (fatte < previste) return null;
  return {
    espressione: "carica",
    gravita: "info",
    testo: limita(fatte + " sedute su " + previste + " fatte questa settimana: così si costruisce. Io me lo segno."),
    fonti: ["aderenza " + fatte + "/" + previste, "settimana in corso"]
  };
}

const REGOLE = Object.freeze([
  { chiave: "dolore", valuta: regolaDolore },
  { chiave: "pausa", valuta: regolaPausa },
  { chiave: "scarica", valuta: regolaScarica },
  { chiave: "doms", valuta: regolaDoms },
  { chiave: "readiness", valuta: regolaReadiness },
  { chiave: "fame", valuta: regolaFame },
  { chiave: "record", valuta: regolaRecord },
  { chiave: "aderenza", valuta: regolaAderenza }
]);

/* ---------- soglie (passo 71) ------------------------------------------- */

/* Per parlare basta un check-in e una seduta: sotto, il messaggio dei dati
 * mancanti. Le tendenze invece hanno bisogno della loro storia, e sotto quella
 * soglia non scattano: meglio il silenzio di una lettura inventata. */
const SOGLIA_CHECKIN = 1;
const SOGLIA_SEDUTE = 1;
const TENDENZA_CHECKIN = 3; /* la mezza riga onesta in fondo al consiglio */
const NOTTI_TENDENZA = 4;   /* sonno: 2 notti basse su 4 lette */
const GIORNI_ADERENZA = 7;  /* aderenza: una settimana di check-in */

/* La mezza riga di chi sa di non sapere ancora: dice quanti check-in ha letto
 * rispetto ai tre che servono per leggere una tendenza. */
function notaTendenza(s) {
  if (s.checkin.length >= TENDENZA_CHECKIN) return "";
  return "tendenza non ancora leggibile: " + s.checkin.length + " check-in su " + TENDENZA_CHECKIN;
}

/* Il testo più la nota, senza superare i 140: si accorcia la testa, non la nota. */
function conNota(testo, nota) {
  const base = String(testo == null ? "" : testo).trim();
  if (!nota) return limita(base);
  const spazio = LIMITE_TESTO - nota.length - 1;
  let testa = base;
  if (testa.length > spazio) {
    const tagliato = testa.slice(0, spazio + 1);
    const ultimoSpazio = tagliato.lastIndexOf(" ");
    testa = (ultimoSpazio > spazio * 0.6 ? tagliato.slice(0, ultimoSpazio) : testa.slice(0, spazio)).trim();
  }
  return limita(testa + " " + nota);
}

/* ---------- dati insufficienti: un consiglio, nessun numero inventato ------ */

function regolaInsufficiente(s) {
  /* Passo 71 — la soglia è scesa a un check-in: il conteggio resta esatto e
   * dice cosa manca davvero, non «ancora due» a chi ne ha già uno. */
  const mancanti = Math.max(0, SOGLIA_CHECKIN - s.checkin.length);
  const testo = s.checkin.length < SOGLIA_CHECKIN
    ? "Mi serve almeno 1 check-in per dirti qualcosa di vero: né io né i numeri inventiamo."
    : "Nessuna seduta registrata: senza allenamenti non ho niente da leggere. Rimediamo insieme quando vuoi.";
  return {
    regola: "dati-insufficienti",
    chiave: "dati-insufficienti",
    espressione: "studiosa",
    gravita: "info",
    testo: limita(testo),
    fonti: ["check-in letti " + s.checkin.length, "sedute lette " + s.sedute.length],
    mancanti: mancanti
  };
}

/* Quando i dati bastano ma nessuna regola ha qualcosa da dire: la Diva parla
 * lo stesso e dice cosa ha letto, invece di tacere come se fosse rotta. */
function regolaTranquilla(s) {
  const nc = s.checkin.length;
  const ns = s.sedute.length;
  return {
    regola: "tranquilla",
    chiave: "tranquilla",
    espressione: "felice",
    gravita: "info",
    testo: limita("Ho letto " + nc + " check-in e " + ns + (ns === 1 ? " seduta" : " sedute") +
      ": nessun segnale che dica di fermarti oggi. Allenati come da scheda."),
    fonti: ["check-in letti " + nc, "sedute lette " + ns]
  };
}

/* ---------- deduplica a 24 ore ---------- */

function ripetuto(chiave, visti, adesso) {
  const quando = istante(visti && visti[chiave]);
  if (!quando) return false;
  const ore = (adesso.getTime() - quando.getTime()) / 3600000;
  return ore >= 0 && ore < 24;
}

/** Segna i consigli come visti: chiave stabile per regola, più il dettaglio. */
export function segnaVisti(elenco, visti, adesso) {
  const out = Object.assign({}, visti || {});
  const quando = istante(adesso) || new Date();
  (Array.isArray(elenco) ? elenco : []).forEach(function (c) {
    if (c && c.chiave) out[c.chiave] = quando.toISOString();
  });
  return out;
}

/**
 * I consigli di oggi: fino a tre, dal più urgente al più leggero.
 * `snapshot.visti` è la mappa delle chiavi già mostrate (per la regola delle 24 ore).
 */
export function consigli(snapshot) {
  const s = normalizza(snapshot);
  /* Passo 71 — basta un check-in e una seduta. Sotto, il messaggio dei dati
   * mancanti: con zero non c'è niente da leggere, e la Diva lo dice. */
  /* Scelta Alice 23/12: un dolore dichiarato parla anche senza check-in
     recenti — riposo e volume non aspettano la soglia. */
  if (s.checkin.length < SOGLIA_CHECKIN || s.sedute.length < SOGLIA_SEDUTE) {
    const dolore = regolaDolore(s);
    if (dolore) return [Object.assign({ regola: "dolore", chiave: "dolore" }, dolore)];
    return [regolaInsufficiente(s)];
  }

  const trovati = [];
  const giaMessi = Object.create(null);
  REGOLE.forEach(function (regola) {
    const v = regola.valuta(s);
    if (!v) return;
    const chiave = regola.chiave;
    if (giaMessi[chiave]) return;
    giaMessi[chiave] = true;
    trovati.push(Object.assign({ regola: chiave, chiave: chiave }, v));
  });

  const filtrati = trovati.filter(function (c) { return !ripetuto(c.chiave, s.visti, s.adesso); });
  /* Niente da segnalare ma i dati ci sono: un consiglio tranquillo, non il
   * silenzio. Se erano regole già viste, resta il comportamento di prima. */
  let scelti = filtrati;
  if (!trovati.length) scelti = [regolaTranquilla(s)];
  if (!scelti.length) return [];

  const nota = notaTendenza(s);
  return scelti.slice(0, 3).map(function (c) {
    const espressione = ESPRESSIONI_DIVA.indexOf(c.espressione) >= 0 ? c.espressione : "felice";
    const fonti = Array.isArray(c.fonti) && c.fonti.length
      ? c.fonti.slice()
      : ["dati letti " + s.checkin.length + " check-in"];
    /* Le fonti dicono sempre quanti check-in e quante sedute ha usato la Diva. */
    fonti.push(s.checkin.length + (s.checkin.length === 1 ? " check-in letto" : " check-in letti"));
    fonti.push(s.sedute.length + (s.sedute.length === 1 ? " seduta letta" : " sedute lette"));
    return {
      regola: c.regola,
      chiave: c.chiave,
      espressione: espressione,
      gravita: c.gravita || "info",
      testo: conNota(c.testo, nota),
      fonti: fonti
    };
  });
}

/** Quanti check-in mancano perché la Diva possa parlare davvero. */
export function checkinMancanti(snapshot) {
  const s = normalizza(snapshot);
  return Math.max(0, SOGLIA_CHECKIN - s.checkin.length);
}

/** Il testo del consiglio dei dati mancanti, senza passare dal resto. */
export function testoDatiMancanti(snapshot) {
  return regolaInsufficiente(normalizza(snapshot)).testo;
}

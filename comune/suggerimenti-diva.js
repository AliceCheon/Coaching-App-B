/* comune/suggerimenti-diva.js — v2.27: giudizio Diva Bot 1-10 dai dati veri.
 * Nessun numero inventato: ogni voce dichiara fonte, quantità di dati e
 * motivo. Se un dato manca, abbassa la fiducia e lo dice; non lo sostituisce.
 */

function numero(v) {
  if (v == null || v === "") return null;
  const n = Number(String(v).replace(",", ".").match(/-?\d+(?:\.\d+)?/)?.[0]);
  return Number.isFinite(n) ? n : null;
}
function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
function voto(v) { return Math.round(clamp(v, 1, 10) * 10) / 10; }
function testo(v) { return String(v == null ? "" : v).trim(); }
function settimane(e) {
  const p = e && e.prescrizione;
  return p && Array.isArray(p.elencoSettimane) ? p.elencoSettimane : (Array.isArray(e && e.settimane) ? e.settimane : []);
}
function serieSettimana(s) { return numero(s && (s.serie ?? s.sets)); }
function repsMedie(s) {
  const t = testo(s && (s.ripetizioni ?? s.reps));
  const nums = (t.match(/\d+(?:[.,]\d+)?/g) || []).map((x) => Number(x.replace(",", "."))).filter(Number.isFinite);
  return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
}
function eserciziScheda(scheda) {
  return (scheda && Array.isArray(scheda.esercizi) ? scheda.esercizi : []).filter((e) => e && !e.deletedAt);
}
function eTecnica(e) { return e && (e.tipo === "tecnica" || (e.padreId && e.tecnica)); }

export function metricheProgramma(schede) {
  const elenco = Array.isArray(schede) ? schede : [];
  let esercizi = 0, tecniche = 0, righeConSerie = 0, celle = 0, celleSerie = 0, celleReps = 0;
  let serieTotaliSettimane = 0, settimaneMax = 0, repsSomma = 0, repsQuante = 0;
  let recPresenti = 0, tutPresenti = 0, superserie = 0;
  const distretti = Object.create(null);
  const ordine = [];
  elenco.forEach((scheda) => {
    eserciziScheda(scheda).forEach((e, indice) => {
      if (eTecnica(e)) { tecniche += 1; return; }
      esercizi += 1;
      const distretto = testo(e.muscolo || e.distretto || e.gruppo) || "non indicato";
      if (!distretti[distretto]) distretti[distretto] = { nome: distretto, esercizi: 0, serieSettimana: 0, schede: new Set() };
      distretti[distretto].esercizi += 1;
      distretti[distretto].schede.add(testo(scheda.codice || scheda.id || ""));
      ordine.push({ scheda: testo(scheda.codice), indice, nome: testo(e.nome), distretto });
      const sett = settimane(e);
      settimaneMax = Math.max(settimaneMax, sett.length);
      let serieRiga = 0, settimaneRiga = 0;
      sett.forEach((s) => {
        celle += 1;
        const ser = serieSettimana(s);
        const reps = repsMedie(s);
        if (ser != null) { celleSerie += 1; serieRiga += ser; settimaneRiga += 1; }
        if (reps != null) { celleReps += 1; repsSomma += reps; repsQuante += 1; }
      });
      if (settimaneRiga) {
        righeConSerie += 1;
        const media = serieRiga / settimaneRiga;
        serieTotaliSettimane += media;
        distretti[distretto].serieSettimana += media;
      }
      const p = e.prescrizione || {};
      if (testo(p.recupero || e.recupero || e.rec)) recPresenti += 1;
      if (testo(p.tempo || e.tempo || e.tut)) tutPresenti += 1;
      if (testo(e.sup)) superserie += 1;
    });
  });
  const distrettiElenco = Object.values(distretti).map((d) => ({
    nome: d.nome, esercizi: d.esercizi, serieSettimana: Math.round(d.serieSettimana * 10) / 10,
    schede: Array.from(d.schede).filter(Boolean)
  })).sort((a, b) => b.serieSettimana - a.serieSettimana);
  return {
    schede: elenco.length, esercizi, tecniche, righeConSerie, celle, celleSerie, celleReps,
    settimaneMax, serieSettimana: Math.round(serieTotaliSettimane * 10) / 10,
    repsMedie: repsQuante ? Math.round((repsSomma / repsQuante) * 10) / 10 : null,
    recPresenti, tutPresenti, superserie, distretti: distrettiElenco, ordine
  };
}

function voce(chiave, titolo, punteggio, fonte, dati, motivi, consigli) {
  return { chiave, titolo, voto: voto(punteggio), fonte, dati, motivi, consigli };
}

export function giudizioDivaBot(input) {
  const dati = input || {};
  const schede = Array.isArray(dati.schede) ? dati.schede : [];
  const m = metricheProgramma(schede);
  const telefono = dati.telefono || {};
  const checkins = Array.isArray(dati.checkins) ? dati.checkins : [];
  const sedute = Array.isArray(dati.sedute) ? dati.sedute : [];
  const fase = telefono.faseAlimentazione || dati.fase || null;
  const faseNome = testo(fase && (fase.nome || fase)) || testo(dati.profilo && dati.profilo.fase);
  const obiettivo = testo(telefono.profilo && telefono.profilo.obiettivo);
  const alimentazione = telefono.alimentazione || null;
  const target = (alimentazione && alimentazione.target) || telefono.macro || null;
  const pesate = Array.isArray(telefono.pesate) ? telefono.pesate.filter((p) => numero(p && p.kg) != null) : [];
  const voci = [];

  /* Volume: quantità, distribuzione e completezza delle serie scritte. */
  {
    let p = 5; const motivi = []; const consigli = [];
    if (!m.esercizi) { p = 1; motivi.push("nessun esercizio leggibile nelle schede"); }
    else {
      const copertura = m.righeConSerie / m.esercizi;
      p += copertura * 2;
      motivi.push(m.serieSettimana + " serie/settimana medie su " + m.esercizi + " esercizi");
      motivi.push(m.distretti.length + " distretti presenti");
      if (copertura < 0.9) consigli.push("Completa le serie nelle righe senza numeri: ora sono leggibili " + m.righeConSerie + "/" + m.esercizi + ".");
      const max = m.distretti[0];
      if (max && m.serieSettimana && max.serieSettimana / m.serieSettimana > 0.38) {
        p -= 1; motivi.push(max.nome + " concentra il " + Math.round(max.serieSettimana / m.serieSettimana * 100) + "% del volume");
        consigli.push("Valuta se " + max.nome + " deve davvero dominare così tanto o se spostare 2–4 serie su un distretto indietro.");
      } else if (m.distretti.length >= 5) { p += 1; motivi.push("volume distribuito su più distretti"); }
      if (m.serieSettimana >= 60 && m.serieSettimana <= 140) p += 1;
      else if (m.serieSettimana > 170) { p -= 1.5; consigli.push("Volume molto alto: controlla recupero, DOMS e performance prima di aggiungere altro."); }
      else if (m.serieSettimana < 35) { p -= 1; consigli.push("Volume basso per un blocco completo: verifica che sia una scelta di scarico/recupero."); }
    }
    voci.push(voce("volume", "Volume scheda", p, "schede del programma attivo", m.esercizi + " esercizi · " + m.celleSerie + " celle serie", motivi, consigli));
  }

  /* Intensità: range reps, tecniche, REC/TUT dichiarati. */
  {
    let p = 5; const motivi = []; const consigli = [];
    if (m.repsMedie != null) {
      motivi.push("media reps prescritte " + m.repsMedie);
      if (m.repsMedie >= 6 && m.repsMedie <= 15) p += 1.5;
      else if (m.repsMedie < 5 || m.repsMedie > 18) p -= 1;
    } else motivi.push("reps non leggibili nelle celle");
    motivi.push(m.tecniche + " tecniche di intensità · " + m.superserie + " righe in superserie");
    if (m.tecniche && m.tecniche <= Math.max(2, m.esercizi / 4)) p += 1;
    if (m.tecniche > Math.max(4, m.esercizi / 2)) { p -= 1.5; consigli.push("Molte tecniche insieme: tienile soprattutto sugli esercizi stabili, non su tutto."); }
    const completezza = m.esercizi ? (m.recPresenti + m.tutPresenti) / (m.esercizi * 2) : 0;
    p += completezza * 1.5;
    motivi.push("REC/TUT presenti su " + m.recPresenti + "/" + m.esercizi + " e " + m.tutPresenti + "/" + m.esercizi + " righe");
    if (completezza < 0.6) consigli.push("Aggiungi REC e TUT dove guidano davvero l'esecuzione: senza, l'intensità è meno leggibile.");
    voci.push(voce("intensita", "Intensità", p, "reps, tecniche, REC e TUT delle schede", m.celleReps + " celle reps", motivi, consigli));
  }

  /* Fase: coerenza dichiarata, senza imporre target. */
  {
    let p = faseNome ? 7 : 4; const motivi = []; const consigli = [];
    motivi.push(faseNome ? "fase dichiarata: " + faseNome : "fase non dichiarata");
    if (obiettivo) motivi.push("obiettivo profilo: " + obiettivo);
    const f = faseNome.toLowerCase();
    if ((f.includes("definizione") || f.includes("cut")) && m.serieSettimana > 150) { p -= 2; consigli.push("In Definizione il volume è molto alto: proteggi performance e recupero, taglia prima il superfluo."); }
    if ((f.includes("crescita") || f.includes("bulk")) && m.serieSettimana < 45) { p -= 1.5; consigli.push("In Crescita il volume sembra basso: se recupero e cibo reggono, puoi costruire gradualmente."); }
    if (obiettivo && faseNome) {
      const coerente = (obiettivo.toLowerCase().includes("dimagr") && (f.includes("definizione") || f.includes("cut")))
        || (obiettivo.toLowerCase().includes("massa") && (f.includes("crescita") || f.includes("bulk")))
        || (obiettivo.toLowerCase().includes("manten") && f.includes("manten"));
      p += coerente ? 1.5 : -1;
      motivi.push(coerente ? "fase e obiettivo si parlano" : "fase e obiettivo non coincidono: può essere voluto, ma va dichiarato");
    } else consigli.push("Dichiara fase e obiettivo: il giudizio diventa molto più preciso.");
    voci.push(voce("fase", "Fase e obiettivo", p, "fase Alimentazione + profilo telefono", faseNome || "dato mancante", motivi, consigli));
  }

  /* Nutrizione: solo numeri scritti da Alice/Journal, mai target inventati. */
  {
    let p = 4; const motivi = []; const consigli = [];
    const kcal = numero(alimentazione && (alimentazione.mangiate ?? alimentazione.kcal));
    const targetKcal = numero(target && target.kcal);
    const proteine = numero(alimentazione && alimentazione.proteine);
    const targetProteine = numero(target && target.proteine);
    if (kcal != null) { p += 1.5; motivi.push("kcal registrate: " + Math.round(kcal)); }
    if (targetKcal != null) { p += 1.5; motivi.push("target scritto da te: " + Math.round(targetKcal) + " kcal"); }
    if (kcal != null && targetKcal != null) {
      const scarto = Math.abs(kcal - targetKcal) / targetKcal;
      p += scarto <= 0.1 ? 2 : scarto <= 0.2 ? 1 : -1;
      motivi.push("scarto dal target " + Math.round(scarto * 100) + "%");
      if (scarto > 0.2) consigli.push("Oggi sei lontana dal target scritto: guarda la media settimanale, non punirti per un giorno.");
    }
    if (proteine != null) { p += 1; motivi.push("proteine registrate: " + Math.round(proteine) + " g"); }
    if (proteine != null && targetProteine != null && proteine >= targetProteine * 0.9) p += 1;
    if (!alimentazione) consigli.push("Copia kcal/macro da Journal in Alimentazione: senza, Diva Bot non giudica la nutrizione.");
    else if (!target) consigli.push("Scrivi il target che hai scelto tu: la fase da sola non impone numeri.");
    voci.push(voce("nutrizione", "Nutrizione", p, "Alimentazione telefono / Journal copiato da Alice", alimentazione ? "ultimo giorno " + testo(alimentazione.data || "registrato") : "dato mancante", motivi.length ? motivi : ["nessun dato nutrizione leggibile"], consigli));
  }

  /* Peso/obiettivo: trend reale, direzione rispetto a fase/obiettivo. */
  {
    let p = pesate.length >= 2 ? 7 : pesate.length ? 5 : 3; const motivi = []; const consigli = [];
    if (pesate.length) motivi.push(pesate.length + " pesate · ultima " + numero(pesate[pesate.length - 1].kg) + " kg");
    if (pesate.length >= 2) {
      const prima = numero(pesate[0].kg), ultima = numero(pesate[pesate.length - 1].kg);
      const delta = Math.round((ultima - prima) * 10) / 10;
      motivi.push("variazione nel periodo letto: " + (delta > 0 ? "+" : "") + delta + " kg");
      const f = (faseNome + " " + obiettivo).toLowerCase();
      if ((f.includes("definizione") || f.includes("dimagr")) && delta < 0) p += 1.5;
      if ((f.includes("crescita") || f.includes("massa")) && delta > 0) p += 1.5;
      if (f.includes("manten") && Math.abs(delta) <= 1) p += 1.5;
    } else consigli.push("Servono almeno due pesate per leggere una tendenza: una sola è una foto, non un film.");
    voci.push(voce("peso", "Peso verso obiettivo", p, "pesate salvate dal telefono", pesate.length + " pesate", motivi.length ? motivi : ["nessuna pesata leggibile"], consigli));
  }

  /* Ordine esercizi: grandi/distretti ripetuti e cambi continui. */
  {
    let p = m.esercizi ? 7 : 2; const motivi = []; const consigli = [];
    let cambi = 0, ripetutiLontani = 0;
    const visti = new Set();
    let precedente = "";
    m.ordine.forEach((x) => {
      const chiave = x.scheda + "|" + x.distretto;
      if (precedente && x.distretto !== precedente) cambi += 1;
      if (visti.has(chiave) && x.distretto !== precedente) ripetutiLontani += 1;
      visti.add(chiave); precedente = x.distretto;
    });
    motivi.push(m.esercizi + " esercizi in " + m.schede + " schede · " + cambi + " cambi distretto");
    if (ripetutiLontani) { p -= Math.min(2, ripetutiLontani * 0.5); motivi.push(ripetutiLontani + " ritorni sullo stesso distretto dopo altri esercizi"); consigli.push("Raggruppa meglio gli esercizi dello stesso distretto, salvo superserie o priorità dichiarate."); }
    else if (m.esercizi) { p += 1; motivi.push("ordine abbastanza raggruppato per distretto"); }
    voci.push(voce("ordine", "Ordine esercizi", p, "sequenza reale nelle schede", m.ordine.length + " righe", motivi, consigli));
  }

  /* Quantità dati reali: fiducia del giudizio. */
  {
    const fonti = [
      ["schede", m.esercizi > 0], ["serie/reps", m.celleSerie > 0 && m.celleReps > 0],
      ["check-in", checkins.length > 0], ["sedute/Logbook", sedute.length > 0],
      ["nutrizione", !!alimentazione], ["pesate", pesate.length > 0], ["fase", !!faseNome]
    ];
    const presenti = fonti.filter((x) => x[1]).length;
    const p = 1 + (presenti / fonti.length) * 9;
    voci.push(voce("dati", "Quantità dati reali", p, "fonti lette in questo momento", presenti + "/" + fonti.length + " fonti",
      fonti.map((x) => (x[1] ? "✓ " : "— ") + x[0]),
      presenti < fonti.length ? ["Più dati veri registri, più il voto smette di essere prudente e diventa preciso."] : ["Ottimo: Diva Bot ha abbastanza dati veri per giudicare senza inventare."]));
  }

  const pesi = { volume: 1.4, intensita: 1.2, fase: 1, nutrizione: 1.1, peso: 1, ordine: 0.8, dati: 0.7 };
  const totalePeso = voci.reduce((a, v) => a + (pesi[v.chiave] || 1), 0);
  const complessivo = voto(voci.reduce((a, v) => a + v.voto * (pesi[v.chiave] || 1), 0) / totalePeso);
  const frase = complessivo >= 8 ? "Diva Bot approva con le stelline: struttura solida, ora rifiniamo i dettagli."
    : complessivo >= 6.5 ? "Diva Bot dice: buona base, qualche bullone da stringere e voliamo."
    : complessivo >= 5 ? "Diva Bot è onesta: si allena, ma ci sono punti da sistemare prima di spingere forte."
    : "Diva Bot mette le mani sui fianchi: prima rimettiamo ordine e dati, poi il carico.";
  return { voto: complessivo, frase, voci, metriche: m };
}

export function giudizioScheletro(stato, telefono) {
  const gruppi = stato && Array.isArray(stato.schede) ? stato.schede : [];
  /* Il costruttore tiene le righe in `righe` (nome, serie, distretto in `k`):
   * leggere solo `esercizi` faceva giudicare «vuoto» ogni scheletro vero. */
  const righeDi = (g) => (Array.isArray(g && g.esercizi) ? g.esercizi : (Array.isArray(g && g.righe) ? g.righe : []));
  const schede = gruppi.map((g, i) => ({
    codice: testo(g.lettera || String.fromCharCode(65 + i)),
    esercizi: righeDi(g).map((e) => ({
      nome: e.nome, muscolo: e.gruppo || e.muscolo || e.k || g.gruppo,
      prescrizione: { elencoSettimane: [{ serie: e.serie ?? 3, ripetizioni: e.reps || "8-10" }] }
    }))
  }));
  if (!schede.length && stato && Array.isArray(stato.esercizi)) {
    schede.push({ codice: "A", esercizi: stato.esercizi.map((e) => ({ nome: e.nome, muscolo: e.gruppo, prescrizione: { elencoSettimane: [{ serie: e.serie ?? 3, ripetizioni: e.reps || "8-10" }] } })) });
  }
  return giudizioDivaBot({ schede, telefono: telefono || {} });
}

/* comune/diva-tab-suggerimenti.js — i suggerimenti della Diva, tab per tab.
 *
 * Alice (21/12/2026): «cambia le espressioni di diva bot che stanno fisse sulla
 * diva studiosa... e poi c'erano i popup coi suggerimenti che non sono stati
 * fatti più, doveva dare suggerimenti veri in base alla tab in cui mi trovo».
 *
 * Regole di casa:
 *  - ogni frase nasce da un dato vero della tab (check-in, sedute, misure,
 *    pesate, fase, integratori, scheletro...): nessun numero inventato;
 *  - sotto ogni frase ci sono le FONTI, le stesse cifre usate per scriverla;
 *  - se per quella tab non c'è nessun dato da leggere, l'elenco è vuoto: il
 *    fumetto non compare invece di riempirsi di frasi di scena;
 *  - l'espressione cambia col contesto: quella del suggerimento quando c'è,
 *    altrimenti una faccia neutra diversa per tab (mai sempre studiosa).
 *
 * Funzioni pure, nessun DOM: si provano con numeri scritti a mano.
 */

import { consigli } from "./diva-consigli.js";
import { ESPRESSIONI_DIVA } from "./diva-facce.js";
import { rilevazioni, sommaPliche, deltaSomma, deltaCirc } from "./misure-rilevazioni.js";
import { giudizioScheletro } from "./suggerimenti-diva.js";
import { contiMonitorAnnuale } from "./vista-monitor-annuale.js";

const LIMITE = 140;

function numero(v) {
  if (v == null || v === "") return null;
  const n = typeof v === "string" ? Number(v.replace(",", ".")) : Number(v);
  return Number.isFinite(n) ? n : null;
}

function testo(v) {
  return String(v == null ? "" : v).trim();
}

function limita(t) {
  const s = testo(t).replace(/\s+/g, " ");
  if (s.length <= LIMITE) return s;
  const tagliato = s.slice(0, LIMITE + 1);
  const spazio = tagliato.lastIndexOf(" ");
  return (spazio > 60 ? tagliato.slice(0, spazio) : s.slice(0, LIMITE)).trim();
}

/* «19/12» da una data ISO (o già italiana). */
function dataBreve(v) {
  const s = testo(v);
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (iso) return iso[3] + "/" + iso[2];
  const it = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(s);
  if (it) return it[1] + "/" + it[2];
  return s || "data non registrata";
}

function dataLunga(v) {
  return dataBreve(v);
}

function istante(v) {
  if (v instanceof Date) return isNaN(v) ? null : v;
  const s = testo(v);
  if (!s) return null;
  const iso = /^\d{4}-\d{2}-\d{2}/.test(s) ? s + "T12:00:00" : s;
  const d = new Date(iso);
  return isNaN(d) ? null : d;
}

function giorniFa(quando, adesso) {
  const a = istante(quando);
  const b = istante(adesso);
  if (!a || !b) return null;
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

function segno(n) {
  return n > 0 ? "+" : n < 0 ? "−" : "";
}

function formatNum(n) {
  const r = Math.round(n * 10) / 10;
  return String(r).replace(".", ",");
}

function voce(pagina, chiave, espressione, gravita, contenuto, fonti) {
  const esp = ESPRESSIONI_DIVA.indexOf(espressione) >= 0 ? espressione : "studiosa";
  const pulite = (Array.isArray(fonti) ? fonti : []).map(testo).filter(Boolean);
  return {
    pagina: pagina,
    chiave: chiave,
    espressione: esp,
    gravita: gravita || "info",
    testo: limita(contenuto),
    fonti: pulite.length ? pulite : ["dati della pagina"]
  };
}

/* ---------- letture comuni ---------- */

function checkinOrdinati(dati) {
  const elenco = Array.isArray(dati && dati.checkin) ? dati.checkin : [];
  return elenco
    .map(function (c) {
      if (!c) return null;
      const v = c.valori || c;
      const giorno = testo(c.giorno || c.data);
      if (!giorno) return null;
      const riga = {
        giorno: giorno,
        energia: numero(v.energia),
        sonno: numero(v.sonno),
        doms: numero(v.doms),
        stress: numero(v.stress),
        fame: numero(v.fame),
        mobilita: numero(v.mobilita)
      };
      if (riga.energia == null && riga.sonno == null && riga.doms == null && riga.stress == null && riga.fame == null && riga.mobilita == null) return null;
      return riga;
    })
    .filter(Boolean)
    .sort(function (a, b) { return String(b.giorno).localeCompare(String(a.giorno)); });
}

function seduteOrdinati(dati) {
  const elenco = Array.isArray(dati && dati.sedute) ? dati.sedute : [];
  return elenco
    .map(function (s) {
      if (!s) return null;
      const giorno = testo(s.giorno || s.data);
      if (!giorno) return null;
      return Object.assign({}, s, { giorno: giorno });
    })
    .filter(Boolean)
    .sort(function (a, b) { return String(b.giorno).localeCompare(String(a.giorno)); });
}

/* ---------- dashboard: le regole storiche della Diva ---------- */

function suggerimentiDashboard(pagina, dati) {
  const checkin = checkinOrdinati(dati);
  const sedute = seduteOrdinati(dati);
  const snapshot = {
    adesso: dati && dati.adesso ? dati.adesso : new Date(),
    checkin: checkin.map(function (c) { return { giorno: c.giorno, valori: c }; }),
    sedute: sedute,
    carichi: (dati && dati.carichi) || null,
    dolori: (dati && dati.dolori) || [],
    aderenza: (dati && dati.aderenza) || null
  };
  return consigli(snapshot).map(function (c) {
    return voce(pagina, c.chiave || c.regola || "dashboard", c.espressione, c.gravita, c.testo, c.fonti);
  });
}

/* ---------- salute e recupero / check-in ---------- */

function suggerimentiSalute(pagina, dati) {
  const out = [];
  const checkin = checkinOrdinati(dati);
  const c = checkin[0] || null;
  const sonno = dati && dati.sonno && typeof dati.sonno === "object" ? dati.sonno : null;
  const ore = sonno ? numero(sonno.oreSonno) : null;
  const dataSonno = sonno ? (sonno.data || "") : "";

  if (c) {
    const data = dataBreve(c.giorno);
    if (c.doms != null && c.doms >= 4) {
      out.push(voce(pagina, "doms", "concentrata", "attenzione",
        "Check-in del " + data + ": DOMS " + c.doms + "/5. Oggi sposta il distretto indolenzito o togli una serie.",
        ["check-in " + dataLong(c.giorno) + " · DOMS " + c.doms + "/5"]));
    }
    if ((c.energia != null && c.energia <= 2) || (c.sonno != null && c.sonno <= 2)) {
      const pezzi = [];
      if (c.energia != null) pezzi.push("energia " + c.energia + "/5");
      if (c.sonno != null) pezzi.push("sonno " + c.sonno + "/5");
      out.push(voce(pagina, "recupero-basso", "assonnata", "attenzione",
        "Check-in del " + data + ": " + pezzi.join(", ") + ". Oggi tecnica e carichi tranquilli: il recupero viene prima.",
        ["check-in " + dataLong(c.giorno) + " · " + pezzi.join(" · ")]));
    }
    if (c.stress != null && c.stress >= 4) {
      out.push(voce(pagina, "stress", "concentrata", "attenzione",
        "Check-in del " + data + ": stress " + c.stress + "/5. Respira: oggi conta la tecnica, non il record.",
        ["check-in " + dataLong(c.giorno) + " · stress " + c.stress + "/5"]));
    }
    if (!out.length) {
      const pezzi = [];
      if (c.energia != null) pezzi.push("energia " + c.energia + "/5");
      if (c.sonno != null) pezzi.push("sonno " + c.sonno + "/5");
      if (c.doms != null) pezzi.push("DOMS " + c.doms + "/5");
      if (c.mobilita != null) pezzi.push("mobilità " + c.mobilita + "/5");
      out.push(voce(pagina, "checkin-ok", "felice", "info",
        "Check-in del " + data + ": " + pezzi.join(", ") + ". Recupero in ordine: si allena come da scheda.",
        ["check-in " + dataLong(c.giorno) + " · " + pezzi.join(" · ")]));
    }
  }

  if (ore != null && ore < 6) {
    out.push(voce(pagina, "sonno-corto", "assonnata", "attenzione",
      "Ultimo sonno registrato: " + formatNum(ore) + " ore" + (dataSonno ? " (" + dataBreve(dataSonno) + ")" : "") +
      ". Sotto le 6: tieni il carico e allunga il recupero.",
      ["sonno " + formatNum(ore) + " ore" + (dataSonno ? " · " + dataLong(dataSonno) : "")]));
  }
  return out;
}

function dataLong(v) {
  const s = testo(v);
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (iso) return iso[3] + "/" + iso[2] + "/" + iso[1];
  return s || "data non registrata";
}

/* ---------- misure e plicometria ---------- */

function suggerimentiMisure(pagina, dati) {
  const sessioni = Array.isArray(dati && dati.misure) ? dati.misure : [];
  const elenco = rilevazioni(sessioni);
  if (!elenco.length) return [];
  const i = elenco.length - 1;
  const ultima = elenco[i];
  const data = dataBreve(ultima.data);
  const somma = sommaPliche(ultima);
  if (somma) {
    const ds = deltaSomma(elenco, i);
    if (ds.delta != null) {
      const esp = ds.delta < 0 ? "felice" : ds.delta > 0 ? "concentrata" : "studiosa";
      const prima = elenco[i - 1];
      const verso = ds.delta < 0 ? "in meno" : ds.delta > 0 ? "in più" : "pari";
      return [voce(pagina, "pliche-delta", esp, "info",
        "Plichometria del " + data + ": somma " + formatNum(ds.somma) + " mm, " +
        (ds.delta === 0 ? "pari" : formatNum(Math.abs(ds.delta)) + " mm " + verso) +
        " rispetto al " + dataBreve(prima.data) + ".",
        ["misure del " + dataLong(ultima.data) + " · somma 7 pliche " + formatNum(ds.somma) + " mm",
          "confronto con " + dataLong(prima.data)])];
    }
    if (!ds.completo) {
      return [voce(pagina, "pliche-parziali", "studiosa", "info",
        "Plichometria del " + data + ": somma parziale " + formatNum(ds.somma) + " mm su " + somma.quanti +
        " siti su 7. Il delta completo vuole tutti e sette.",
        ["misure del " + dataLong(ultima.data) + " · " + somma.quanti + " siti su 7"])];
    }
    return [voce(pagina, "pliche-una-sola", "concentrata", "info",
      "Plichometria del " + data + ": somma " + formatNum(ds.somma) + " mm. Serve una seconda data completa per leggere un delta.",
      ["misure del " + dataLong(ultima.data) + " · somma 7 pliche " + formatNum(ds.somma) + " mm"])];
  }
  const dc = deltaCirc(elenco, i, "vita");
  if (dc.valore != null) {
    if (dc.delta != null) {
      const esp = dc.delta < 0 ? "felice" : dc.delta > 0 ? "concentrata" : "studiosa";
      return [voce(pagina, "vita-delta", esp, "info",
        "Vita del " + data + ": " + formatNum(dc.valore) + " cm, " +
        (dc.delta === 0 ? "pari" : formatNum(Math.abs(dc.delta)) + " cm " + (dc.delta < 0 ? "in meno" : "in più")) +
        " rispetto al " + dataBreve(dc.dataPrima) + ".",
        ["misure del " + dataLong(ultima.data) + " · vita " + formatNum(dc.valore) + " cm",
          "confronto con " + dataLong(dc.dataPrima)])];
    }
    return [voce(pagina, "vita-una-sola", "concentrata", "info",
      "Vita del " + data + ": " + formatNum(dc.valore) + " cm. Una data sola è una foto, non una tendenza.",
      ["misure del " + dataLong(ultima.data) + " · vita " + formatNum(dc.valore) + " cm"])];
  }
  const circ = ultima.circ && typeof ultima.circ === "object" ? Object.keys(ultima.circ).filter(function (k) { return numero(ultima.circ[k]) != null; }) : [];
  if (circ.length) {
    return [voce(pagina, "circonferenze", "concentrata", "info",
      "Rilevazione del " + data + ": " + circ.length + " circonferenze e nessuna plica. Le pliche servono per leggere la composizione.",
      ["misure del " + dataLong(ultima.data) + " · " + circ.length + " circonferenze"])];
  }
  return [];
}

/* ---------- monitor peso ---------- */

function suggerimentiPeso(pagina, dati) {
  const da = dati && dati.peso && typeof dati.peso === "object" ? dati.peso : null;
  let pesate = da && Array.isArray(da.pesate) ? da.pesate : [];
  if (!pesate.length && da && Array.isArray(da.giorni)) pesate = da.giorni;
  pesate = pesate
    .map(function (p) { return { data: testo(p && (p.data || p.giorno)), kg: numero(p && (p.kg != null ? p.kg : p.peso)) }; })
    .filter(function (p) { return /^\d{4}-\d{2}-\d{2}$/.test(p.data) && p.kg != null; })
    .sort(function (a, b) { return a.data.localeCompare(b.data); });
  if (!pesate.length) return [];
  const ultima = pesate[pesate.length - 1];
  if (pesate.length === 1) {
    return [voce(pagina, "peso-una", "studiosa", "info",
      "Peso: una sola pesata (" + dataBreve(ultima.data) + ": " + formatNum(ultima.kg) + " kg). Una foto non fa tendenza.",
      ["pesate · ultima " + dataLong(ultima.data) + " " + formatNum(ultima.kg) + " kg"])];
  }
  const prima = pesate[pesate.length - 2];
  const delta = Math.round((ultima.kg - prima.kg) * 10) / 10;
  const obiettivo = testo(dati && dati.obiettivo).toLowerCase();
  let esp = "concentrata";
  if (delta === 0) esp = "studiosa";
  else if ((delta < 0 && obiettivo.indexOf("dimagr") >= 0) || (delta > 0 && obiettivo.indexOf("massa") >= 0)) esp = "felice";
  return [voce(pagina, "peso-delta", esp, "info",
    "Ultima pesata del " + dataBreve(ultima.data) + ": " + formatNum(ultima.kg) + " kg (" +
    (delta === 0 ? "pari" : segno(delta) + formatNum(Math.abs(delta)) + " kg") +
    " dalla precedente del " + dataBreve(prima.data) + ").",
    ["pesate · " + dataLong(ultima.data) + " " + formatNum(ultima.kg) + " kg",
      "precedente " + dataLong(prima.data) + " " + formatNum(prima.kg) + " kg"])];
}

/* ---------- monitor annuale: allenamenti, non peso (scelta 4A) ---------- */

function suggerimentiMonitorAnnuale(pagina, dati) {
  const da = dati && dati.monitorAnnuale && typeof dati.monitorAnnuale === "object" ? dati.monitorAnnuale : null;
  if (!da || !Array.isArray(da.sedute)) return [];
  const c = contiMonitorAnnuale({
    sedute: da.sedute,
    anno: da.anno,
    oggi: dati && dati.adesso instanceof Date ? dati.adesso : new Date()
  });
  if (!c.letto || !c.annoSedute) return [];
  const mese = c.migliore;
  const testoFrase = "Nel " + c.anno + " hai fatto " + c.annoSedute +
    (c.annoSedute === 1 ? " seduta" : " sedute") +
    (mese ? ": " + mese.nomeLungo + " è stato il tuo mese più pieno, con " + mese.sedute +
      (mese.sedute === 1 ? " allenamento" : " allenamenti") + "." : ".") + " \uD83D\uDC9C";
  const fonti = ["Logbook · " + c.annoSedute + (c.annoSedute === 1 ? " seduta" : " sedute") + " nel " + c.anno];
  if (mese) fonti.push(mese.nomeLungo + " · " + mese.sedute + (mese.sedute === 1 ? " seduta" : " sedute"));
  if (c.settimaneFila > 0) fonti.push(c.settimaneFila + (c.settimaneFila === 1 ? " settimana" : " settimane") + " di fila");
  return [voce(pagina, "monitor-annuale-allenamenti", "felice", "info", testoFrase, fonti)];
}

/* ---------- integratori ---------- */

function suggerimentiIntegratori(pagina, dati) {
  const da = dati && dati.integratori && typeof dati.integratori === "object" ? dati.integratori : null;
  if (!da) return [];
  const elenco = Array.isArray(da.elenco) ? da.elenco : [];
  const spunte = da.spunte && Array.isArray(da.spunte.voci) ? da.spunte : null;
  const out = [];
  if (spunte && spunte.voci.length) {
    const voci = spunte.voci.filter(function (v) { return v && testo(v.nome); });
    const presi = voci.filter(function (v) { return v.preso === true; });
    const mancanti = voci.filter(function (v) { return v.preso !== true; }).map(function (v) { return testo(v.nome); });
    const data = spunte.data ? dataBreve(spunte.data) : "";
    if (voci.length && presi.length === voci.length) {
      out.push(voce(pagina, "integratori-tutti", "felice", "info",
        "Integratori" + (data ? " del " + data : "") + ": " + presi.length + " su " + voci.length + " spuntati. Tutto preso.",
        ["spunte integratori" + (data ? " " + dataLong(spunte.data) : "") + " · " + presi.length + "/" + voci.length]));
    } else if (voci.length) {
      const nomi = mancanti.join(", ");
      out.push(voce(pagina, "integratori-mancanti", "concentrata", "info",
        "Integratori" + (data ? " del " + data : "") + ": " + presi.length + " su " + voci.length +
        " presi. Manca: " + nomi + ".",
        ["spunte integratori" + (data ? " " + dataLong(spunte.data) : "") + " · " + presi.length + "/" + voci.length]));
    }
  }
  if (elenco.length) {
    const incompleto = elenco.filter(function (x) { return x && testo(x.nome); })
      .map(function (x) {
        const manca = [];
        if (!testo(x.dose)) manca.push("dose");
        if (!testo(x.orario)) manca.push("orario");
        if (!testo(x.periodo)) manca.push("periodo");
        if (!testo(x.scorta)) manca.push("fine scorta");
        return manca.length ? { nome: testo(x.nome), manca: manca } : null;
      })
      .filter(Boolean)[0];
    if (incompleto) {
      out.push(voce(pagina, "integratori-scheda", "studiosa", "info",
        "Integratori: «" + incompleto.nome + "» senza " + incompleto.manca.join(", ") +
        ". Completa la scheda per vederlo nella spunta.",
        ["elenco integratori · " + incompleto.nome]));
    } else if (!spunte) {
      out.push(voce(pagina, "integratori-elenco", "studiosa", "info",
        "Elenco integratori: " + elenco.length + (elenco.length === 1 ? " voce" : " voci") +
        ". Oggi non ci sono spunte: nessun preso registrato.",
        ["elenco integratori · " + elenco.length + " voci"]));
    }
  }
  return out;
}

/* ---------- reset / bulk / cut — fase e alimentazione ---------- */

function suggerimentiNutrizione(pagina, dati) {
  const da = dati && dati.nutrizione && typeof dati.nutrizione === "object" ? dati.nutrizione : null;
  const out = [];
  if (!da) return out;
  const fase = da.fase && typeof da.fase === "object" ? da.fase : null;
  const macro = da.macro && typeof da.macro === "object" ? da.macro : null;
  const al = da.alimentazione && typeof da.alimentazione === "object" ? da.alimentazione : null;
  const mangiate = al ? numero(al.mangiate != null ? al.mangiate : al.kcal) : null;
  const targetKcal = macro ? numero(macro.kcal) : null;

  if (mangiate != null && targetKcal != null && targetKcal > 0) {
    const diff = Math.round(targetKcal - mangiate);
    const scarto = Math.abs(diff) / targetKcal;
    const data = al && al.data ? dataBreve(al.data) : "";
    let esp = "felice";
    let coda = "dentro il target.";
    if (scarto > 0.2) {
      esp = "concentrata";
      coda = diff < 0 ? "guarda la media settimanale, non il giorno." : "guarda la media settimanale, non il giorno.";
    } else if (diff < 0) {
      esp = "concentrata";
      coda = "leggermente sopra.";
    } else if (diff > 0) {
      esp = "studiosa";
      coda = "restano " + diff + " kcal.";
    }
    out.push(voce(pagina, "kcal-target", esp, "info",
      "Alimentazione" + (data ? " del " + data : "") + ": " + Math.round(mangiate) + " kcal contro un target di " +
      Math.round(targetKcal) + " · " + coda,
      ["alimentazione" + (data ? " " + dataLong(al.data) : "") + " · " + Math.round(mangiate) + " kcal",
        "target " + Math.round(targetKcal) + " kcal"]));
  } else if (mangiate != null) {
    const data = al && al.data ? dataBreve(al.data) : "";
    out.push(voce(pagina, "kcal-senza-target", "studiosa", "info",
      "Alimentazione" + (data ? " del " + data : "") + ": " + Math.round(mangiate) + " kcal registrate. Il target non è scritto: senza target non giudico.",
      ["alimentazione" + (data ? " " + dataLong(al.data) : "") + " · " + Math.round(mangiate) + " kcal"]));
  } else if (fase) {
    out.push(voce(pagina, "fase-sola", "studiosa", "info",
      "Fase dichiarata: " + (testo(fase.nome) || testo(fase.k)) + (fase.data ? " dal " + dataBreve(fase.data) : "") +
      ". Alimentazione e macro del periodo non sono ancora registrati.",
      ["fase alimentazione" + (fase.data ? " · " + dataLong(fase.data) : "")]));
  } else if (macro && targetKcal != null) {
    const pezzi = [];
    if (numero(macro.proteine) != null) pezzi.push("P " + numero(macro.proteine) + " g");
    if (numero(macro.carbo) != null) pezzi.push("C " + numero(macro.carbo) + " g");
    if (numero(macro.grassi) != null) pezzi.push("G " + numero(macro.grassi) + " g");
    out.push(voce(pagina, "macro-senza-fase", "studiosa", "info",
      "Target macro scritti: " + Math.round(targetKcal) + " kcal" + (pezzi.length ? " · " + pezzi.join(" · ") : "") + ". La fase non è dichiarata.",
      ["target macro · " + Math.round(targetKcal) + " kcal"]));
  }
  return out;
}

/* ---------- programma, allenamento, progressioni, curve ---------- */

function suggerimentiAllenamento(pagina, dati) {
  const out = [];
  const settimana = dati && dati.settimana && typeof dati.settimana === "object" ? dati.settimana : null;
  const allenamento = dati && dati.allenamento && typeof dati.allenamento === "object" ? dati.allenamento : null;
  const progresso = Array.isArray(dati && dati.progresso) ? dati.progresso : [];

  const migliore = progresso.filter(function (p) { return p && p.esito === "meglio" && p.da != null && p.a != null; })
    .sort(function (a, b) { return (b.a - b.da) - (a.a - a.da); })[0];
  const peggiore = progresso.filter(function (p) { return p && p.esito === "peggiore" && p.da != null && p.a != null; })
    .sort(function (a, b) { return (a.a - a.da) - (b.a - b.da); })[0];
  if (migliore) {
    out.push(voce(pagina, "progresso-su", "felice", "info",
      testo(migliore.esercizio) + ": da " + formatNum(migliore.da) + " a " + formatNum(migliore.a) +
      " kg in " + migliore.sedute + " sedute. Sta salendo.",
      ["Logbook · " + testo(migliore.esercizio) + " " + formatNum(migliore.da) + " → " + formatNum(migliore.a) + " kg",
        migliore.sedute + " sedute"]));
  } else if (peggiore) {
    out.push(voce(pagina, "progresso-giu", "triste", "attenzione",
      testo(peggiore.esercizio) + ": da " + formatNum(peggiore.da) + " a " + formatNum(peggiore.a) +
      " kg in " + peggiore.sedute + " sedute. Può essere stanchezza: guarda sonno e recupero.",
      ["Logbook · " + testo(peggiore.esercizio) + " " + formatNum(peggiore.da) + " → " + formatNum(peggiore.a) + " kg",
        peggiore.sedute + " sedute"]));
  }

  if (settimana && testo(settimana.scheda)) {
    const sett = numero(settimana.settimana);
    const tot = numero(settimana.settimane);
    const esercizi = Array.isArray(settimana.esercizi) ? settimana.esercizi.length : null;
    const pezzi = [];
    if (sett != null && tot != null) pezzi.push("Settimana " + sett + " di " + tot);
    else if (sett != null) pezzi.push("Settimana " + sett);
    pezzi.push("scheda " + testo(settimana.scheda));
    if (esercizi != null) pezzi.push(esercizi + (esercizi === 1 ? " esercizio" : " esercizi") + " in programma");
    out.push(voce(pagina, "settimana", "concentrata", "info",
      pezzi.join(" · ") + ".",
      ["scheda attiva · " + testo(settimana.scheda) + (sett != null ? " · settimana " + sett : "")]));
  }

  if (allenamento) {
    const ultima = allenamento.ultima && typeof allenamento.ultima === "object" ? allenamento.ultima : null;
    const giorni = ultima && ultima.data ? giorniFa(ultima.data, dati.adesso || new Date()) : null;
    if (giorni != null && giorni >= 10) {
      out.push(voce(pagina, "pausa-allenamento", "triste", "attenzione",
        "Ultima seduta " + dataBreve(ultima.data) + ": " + giorni + " giorni fa. Ricomincia con mezz'ora, non con una gara.",
        ["ultima seduta " + dataLong(ultima.data) + " · " + giorni + " giorni fa"]));
    } else if (!out.length && allenamento.sedute != null) {
      const pezzi = [allenamento.sedute + (allenamento.sedute === 1 ? " seduta" : " sedute") + " nelle ultime 4 settimane"];
      if (allenamento.volume != null) pezzi.push(formatNum(allenamento.volume) + " kg·rip di volume");
      if (ultima && ultima.breve) pezzi.push("ultima " + ultima.breve);
      out.push(voce(pagina, "riepilogo-allenamento", "felice", "info", pezzi.join(" · ") + ".",
        ["Logbook · ultime 4 settimane"]));
    }
  }
  return out;
}

/* ---------- scheletri ---------- */

function suggerimentiScheletri(pagina, dati) {
  const stato = dati && dati.scheletro && typeof dati.scheletro === "object" ? dati.scheletro : null;
  if (!stato) return [];
  const gruppi = Array.isArray(stato.schede) ? stato.schede : [];
  let esercizi = 0;
  gruppi.forEach(function (g) {
    if (!g) return;
    if (Array.isArray(g.esercizi)) esercizi += g.esercizi.length;
    else if (Array.isArray(g.righe)) esercizi += g.righe.length;
  });
  if (!esercizi) return [];
  const g = giudizioScheletro(stato, {});
  const voto = Number(g && g.voto);
  const esp = voto >= 7.5 ? "felice" : voto >= 5.5 ? "concentrata" : "studiosa";
  const out = [voce(pagina, "scheletro-giudizio", esp, "info",
    "Scheletro in costruzione: " + esercizi + (esercizi === 1 ? " esercizio" : " esercizi") +
    (voto ? ", giudizio " + String(voto).replace(".", ",") + "/10. " : ". ") + (g && g.frase ? g.frase : ""),
    ["scheletro in costruzione · " + esercizi + (esercizi === 1 ? " esercizio" : " esercizi")])];
  const conConsiglio = (g && Array.isArray(g.voci) ? g.voci : []).filter(function (v) {
    return v && Array.isArray(v.consigli) && v.consigli.length;
  })[0];
  if (conConsiglio && conConsiglio.consigli[0]) {
    out.push(voce(pagina, "scheletro-consiglio", "concentrata", "info",
      "Sullo scheletro: " + conConsiglio.consigli[0],
      ["Diva Bot · " + conConsiglio.titolo + " · " + conConsiglio.fonte]));
  }
  return out;
}

/* ---------- la tavola delle pagine ---------- */

const REGOLE = Object.freeze({
  dashboard: suggerimentiDashboard,
  "salute-recupero": suggerimentiSalute,
  checkin: suggerimentiSalute,
  misure: suggerimentiMisure,
  "monitor-peso": suggerimentiPeso,
  "monitor-annuale": suggerimentiMonitorAnnuale,
  integratori: suggerimentiIntegratori,
  "reset-bulk-cut": suggerimentiNutrizione,
  nutrizione: suggerimentiNutrizione,
  "programma-1": suggerimentiAllenamento,
  "programma-2": suggerimentiAllenamento,
  "programma-3": suggerimentiAllenamento,
  allenamento: suggerimentiAllenamento,
  pianificazione: suggerimentiAllenamento,
  progressioni: suggerimentiAllenamento,
  "curve-forza": suggerimentiAllenamento,
  "riepilogo-volume": suggerimentiAllenamento,
  specializzazione: suggerimentiAllenamento,
  "overview-atleta": suggerimentiAllenamento,
  scheletri: suggerimentiScheletri
});

/* Le facce di riposo per tab: si usano quando quel tab non ha niente da dire.
 * Sono diverse apposta: la Diva non resta più «studiosa» ovunque. */
export const FACCIA_CONTESTO = Object.freeze({
  dashboard: "felice",
  "salute-recupero": "assonnata",
  checkin: "assonnata",
  misure: "concentrata",
  "monitor-peso": "studiosa",
  "monitor-annuale": "felice",
  integratori: "concentrata",
  "reset-bulk-cut": "studiosa",
  nutrizione: "studiosa",
  "programma-1": "concentrata",
  "programma-2": "concentrata",
  "programma-3": "concentrata",
  allenamento: "concentrata",
  pianificazione: "studiosa",
  scheletri: "concentrata",
  progressioni: "studiosa",
  "curve-forza": "studiosa",
  "riepilogo-volume": "concentrata",
  specializzazione: "concentrata",
  "overview-atleta": "felice",
  archivio: "felice",
  "dati-cliente": "felice",
  "database-esercizi": "studiosa",
  "study-time": "studiosa",
  impostazioni: "felice",
  "programma-corsa": "concentrata"
});

/** Il nome canonico di una pagina: toglie `pag-` e normalizza. */
export function chiavePg(pagina) {
  return String(pagina == null ? "" : pagina).replace(/^pag-/, "").trim().toLowerCase() || "dashboard";
}

/** La faccia di contesto di una pagina, senza suggerimenti. */
export function espressioneDiContesto(pagina) {
  const k = chiavePg(pagina);
  return FACCIA_CONTESTO[k] || "felice";
}

/** I suggerimenti veri per questa tab. Vuoto = niente da dire: nessun fumetto. */
export function suggerimentiDiPagina(pagina, dati) {
  const k = chiavePg(pagina);
  const regola = REGOLE[k];
  if (!regola) return [];
  const d = dati && typeof dati === "object" ? dati : {};
  const elenco = regola(k, d) || [];
  return elenco.filter(function (s) { return s && s.testo; }).slice(0, 4);
}

/** L'espressione da mostrare: quella del primo suggerimento, o il contesto. */
export function espressioneDiPagina(pagina, suggerimenti) {
  const elenco = Array.isArray(suggerimenti) ? suggerimenti : [];
  if (elenco.length && ESPRESSIONI_DIVA.indexOf(elenco[0].espressione) >= 0) return elenco[0].espressione;
  return espressioneDiContesto(pagina);
}

/* Barbell Diva B — Archivio programmi come il v31 (passo 3b, SOLA LETTURA).
 *
 * La pagina è quella del v31: occhiello «Programmi · l'archivio», la tabella
 * pg-tab con Programma · Schede · Esercizi · Serie · Sedute · Ultima, il
 * programma attivo evidenziato con «(attiva)» accanto al nome, e le tre
 * colonne Nota / Cosa manca / La regola (quelle restano nel file, statiche).
 * Cambia solo il contenuto: niente più righe di esempio del backup — le righe
 * sono i programmi letti da Firestore, i numeri si contano dalle schede lette.
 *
 * Dove un dato non c'è, «non registrato». Due casi veri:
 *  - PASSO 23 — Sedute e Ultima leggono lo STESSO logbook dell'Overview. Il
 *    logbook attribuisce una seduta a un programma solo quando il codice
 *    della scheda appartiene a un programma solo (è la regola di
 *    comune/logbook.js, non una deduzione nuova): quelle sedute si contano
 *    qui, per nome del programma. Le sedute che il logbook non sa attribuire
 *    restano fuori, e la nota sotto la tabella lo dice. Se il logbook non è
 *    stato letto, la colonna dice «non registrato» col motivo nel titolo;
 *  - se anche una sola serie della settimana 1 non si legge, la colonna
 *    Serie dell'intero programma è «non registrato»: una somma a buchi non
 *    si presenta come un numero.
 *
 * Solo a schermo: i nomi passano da nomePulito (trattino basso via, iniziale
 * maiuscola); i valori veri nei documenti restano intatti.
 */

import { profiloProgramma, schedePerProgramma } from "./programma.js";
import { settimanePerTabella } from "./schede-v2.js";
import { nomePulito } from "./nome-pulito.js";
import { pulsanteEliminaProgramma, apriConfermaEliminazioneProgramma } from "./cestino-programma.js";

const NON = "non registrato";

/* gg/mm/aaaa, la stessa forma del resto dell'app. Una data che non si
 * riconosce si mostra com'è: non si traduce a caso. */
export function dataItaliana(valore) {
  if (valore == null || valore === "") return NON;
  if (valore instanceof Date && !Number.isNaN(valore.getTime())) {
    return String(valore.getDate()).padStart(2, "0") + "/" + String(valore.getMonth() + 1).padStart(2, "0") + "/" + valore.getFullYear();
  }
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(valore));
  if (iso) return iso[3] + "/" + iso[2] + "/" + iso[1];
  return String(valore);
}

/* Quanti giorni passano fra due date aaaa-mm-gg. Zero se una delle due non si
 * legge: qui non si indovina. */
function giorniTra(a, b) {
  /* Le date arrivano in tutte e due le forme: il programma dichiara
   * aaaa-mm-gg, il logbook porta gg/mm/aaaa. Si leggono entrambe, se no il
   * conto delle settimane varrebbe zero senza dirlo. */
  const pezzi = (v) => {
    const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v || ""));
    if (iso) return [Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])];
    const ita = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(String(v || ""));
    if (ita) return [Number(ita[3]), Number(ita[2]) - 1, Number(ita[1])];
    return null;
  };
  const x = pezzi(a);
  const y = pezzi(b);
  if (!x || !y) return 0;
  const da = Date.UTC(x[0], x[1], x[2]);
  const a2 = Date.UTC(y[0], y[1], y[2]);
  return Math.max(0, Math.round((a2 - da) / 86400000));
}

/* La data di fine quando il programma dichiara solo la durata: inizio più
 * settimane. È una data derivata, e chi la mostra lo dice. */
function sommaSettimane(inizio, settimane) {
  const x = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(inizio || ""));
  if (!x) return "";
  const d = new Date(Date.UTC(Number(x[1]), Number(x[2]) - 1, Number(x[3])));
  d.setUTCDate(d.getUTCDate() + Math.round(Number(settimane) * 7) - 1);
  return d.toISOString().slice(0, 10);
}

/* Le serie della settimana 1 di un esercizio, come numero leggibile. */
function seriePrimaSettimana(esercizio) {
  const sett = (esercizio && esercizio.prescrizione && esercizio.prescrizione.elencoSettimane) || [];
  const prima = settimanePerTabella(sett, 1)[0] || {};
  const n = Number(String(prima.serie == null ? "" : prima.serie).replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : null;
}

/* I conti di un programma dalle sue schede lette (archiviate comprese):
 * quante schede, quanti esercizi in tutto, quante serie della settimana 1.
 * Se il gruppo di schede non c'è o la lettura non è arrivata, si torna null:
 * la colonna scrive «non registrato», non uno zero finto. */
function contiSchede(gruppo) {
  if (!gruppo) return null;
  const tutte = [].concat(
    Array.isArray(gruppo.schede) ? gruppo.schede : [],
    Array.isArray(gruppo.archiviate) ? gruppo.archiviate : []
  );
  let leggibili = true;
  let serie = 0;
  tutte.forEach((s) => ((s && s.esercizi) || []).forEach((e) => {
    const n = seriePrimaSettimana(e);
    if (n == null) leggibili = false;
    else serie += n;
  }));
  return {
    schede: tutte.length,
    esercizi: tutte.reduce((acc, s) => acc + ((s && s.esercizi) || []).length, 0),
    serie: leggibili ? serie : null
  };
}

/* gg/mm/aaaa → aaaammgg per ordinare; vuoto quando non si legge. */
function chiaveData(valore) {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(valore == null ? "" : valore).trim());
  return m ? m[3] + m[2].padStart(2, "0") + m[1].padStart(2, "0") : "";
}

/* Le sedute del logbook che appartengono a un programma: il logbook mette il
 * nome del programma in `pn` solo quando il codice della scheda è di UN solo
 * programma. Stessa fonte, stessa regola, stesso numero dell'Overview. */
function seduteDelProgramma(sedute, nome) {
  if (!Array.isArray(sedute)) return null;
  const cercato = String(nome == null ? "" : nome).trim().toLowerCase();
  const mie = sedute.filter((s) => s && String(s.pn == null ? "" : s.pn).trim().toLowerCase() === cercato);
  let ultima = null;
  mie.forEach((s) => {
    const k = chiaveData(s.d);
    if (!k) return;
    if (!ultima || k > ultima.chiave) ultima = { chiave: k, testo: String(s.d).trim() };
  });
  return { numero: mie.length, ultima: ultima ? ultima.testo : null };
}

/* Le righe della tabella: TUTTI i programmi letti, attivo compreso (è il v31:
 * «I blocchi, chiusi e attivo»), i più recenti in cima. `attivoId` marca la
 * riga del programma attivo; `schedeV2` serve ai conti e resta null quando la
 * lettura non è riuscita — la riga scrive «non registrato», non uno zero. */
export function elencoArchivio(programmi, opzioni) {
  const o = opzioni || {};
  const elenco = Array.isArray(programmi) ? programmi.filter((p) => p && typeof p === "object") : [];
  const attivoId = o.attivoId == null ? "" : String(o.attivoId);
  const seduteLogbook = Array.isArray(o.sedute) ? o.sedute : null;
  return elenco
    .filter((p) => !p.deletedAt && p.eliminato !== true)
    .map((p) => {
      const profilo = profiloProgramma(p);
      /* Passo 42: il gruppo di schede serve due volte — ai conti della tabella
       * e alla vista di sola lettura che si apre con «Guarda». Si cerca con la
       * stessa funzione tollerante del resto dell'app (id nudo o id documento). */
      const cerca = schedePerProgramma(o.schedeV2, profilo);
      const conti = contiSchede(cerca.gruppo);
      /* Stesso logbook dell'Overview: una seduta si attribuisce a un programma
       * solo se il suo codice scheda è di un programma solo. */
      const conto = seduteLogbook ? seduteDelProgramma(seduteLogbook, nomePulito(profilo.nome)) : null;
      return {
        id: profilo.id,
        nome: nomePulito(profilo.nome),
        stato: nomePulito(profilo.stato),
        segno: profilo.segno,
        attivo: attivoId !== "" && String(profilo.id || "") === attivoId,
        creatoGrezzo: String(p.createdAt || p.created || ""),
        schede: conti ? conti.schede : null,
        esercizi: conti ? conti.esercizi : null,
        serie: conti ? conti.serie : null,
        sedute: conto ? conto.numero : null,
        ultima: conto ? conto.ultima : null,
        /* Passo 111 — la foto 17 chiede periodo, settimane e focus. I primi
         * due si ricavano da due date vere (inizio dichiarato, ultima seduta
         * del logbook) o dalla durata dichiarata; il focus è la fase del
         * programma, se c'è. L'esito no: la data di chiusura non è registrata
         * da nessuna parte, e una riga che dice «completato» senza saperlo è
         * il numero inventato che qui non si scrive mai. */
        inizio: profilo.inizio || "",
        durata: Number.isFinite(Number(profilo.durata)) && Number(profilo.durata) > 0 ? Number(profilo.durata) : null,
        focus: String(profilo.fase || "").trim(),
        fine: null,
        settimane: null,
        esito: null,
        /* Il documento vero e le sue schede: la vista di sola lettura non
         * rilegge niente e non indovina niente. */
        programma: p,
        gruppo: cerca.gruppo
      };
    })
    .map((riga) => {
      const inizio = riga.inizio || "";
      /* La fine: se il programma è in corso non c'è, e la riga lo dice. Se è
       * chiuso, la prova vera è l'ultima seduta del logbook; senza sedute ma
       * con una durata dichiarata, la fine è inizio + durata, e la riga lo
       * dichiara nel titolo («contata dalla durata»). Senza né l'una né
       * l'altra resta null: «non registrato». */
      const fine = riga.attivo ? ""
        : (riga.ultima ? String(riga.ultima) : (inizio && riga.durata ? sommaSettimane(inizio, riga.durata) : ""));
      const settimane = riga.durata != null ? riga.durata
        : (inizio && fine ? Math.max(1, Math.round((giorniTra(inizio, fine)) / 7)) : null);
      return Object.assign({}, riga, {
        fine: fine,
        fineDa: riga.attivo ? "corso" : (riga.ultima ? "logbook" : (fine ? "durata" : null)),
        settimane: settimane,
        settimaneDa: riga.durata != null ? "dichiarate" : (settimane != null ? "contate dal periodo" : null),
        esito: riga.attivo ? "corso" : null
      });
    })
    .sort((a, b) => b.creatoGrezzo.localeCompare(a.creatoGrezzo) || a.nome.localeCompare(b.nome) || a.id.localeCompare(b.id));
}

/* Le righe della tabella del v31. `contenitore` è il corpo della tabella
 * (#archivio-corpo in index.html): qui dentro si disegna solo questo — la
 * testa, il titolo e le tre colonne di testo restano nel file, com'erano.
 * L'attivo si evidenzia come nel v31: «(attiva)» accanto al nome. I numeri
 * mancanti diventano «non registrato». I data-lb-pg rimasti nella Nota del
 * v31 (i conti «Senza programma») non hanno un dato vero nei documenti letti:
 * si dichiarano invece di restare con i puntini. */
export function renderArchivio(doc, contenitore, opzioni) {
  const opz = opzioni || {};
  const righe = Array.isArray(opz.righe) ? opz.righe : [];
  const elimina = typeof opz.elimina === "function" ? opz.elimina : null;
  const esporta = typeof opz.esporta === "function" ? opz.esporta : null;
  while (contenitore.firstChild) contenitore.firstChild.remove();

  if (!righe.length) {
    const tr = doc.createElement("tr");
    const td = doc.createElement("td");
    td.colSpan = 5;
    td.className = "pg-tdnome ar-vuoto";
    td.textContent = opz.letturaFallita
      ? "La lettura dei programmi non è riuscita: ricarica la pagina."
      : "Nessun programma letto.";
    tr.appendChild(td);
    contenitore.appendChild(tr);
    return contenitore;
  }

  /* L'icona della riga: la foto 17 ne ha una per programma. Non abbiamo un
   * disegno per ciascuno e non lo inventiamo: l'emoji dice la fase del
   * programma (crescita, definizione, mantenimento) e, quando la fase non è
   * dichiarata, mostra il peso — che è il segno della palestra, non un dato. */
  const iconaFase = (focus) => {
    const f = String(focus || "").toLowerCase();
    if (f.indexOf("bulk") > -1 || f.indexOf("crescita") > -1 || f.indexOf("ipertrofia") > -1) return "\u{1F4AA}";
    if (f.indexOf("cut") > -1 || f.indexOf("defin") > -1 || f.indexOf("taglio") > -1) return "\u2702\uFE0F";
    if (f.indexOf("mant") > -1 || f.indexOf("recomp") > -1) return "\u2696\uFE0F";
    return "\u{1F3CB}\uFE0F";
  };

  righe.forEach((riga) => {
    const tr = doc.createElement("tr");
    tr.setAttribute("data-programma", String(riga.id || ""));
    if (riga.attivo) tr.setAttribute("data-attivo", "1");

    /* --- PROGRAMMA: icona, nome, focus, e i tasti della riga --- */
    const nome = doc.createElement("td");
    nome.className = "pg-tdnome ar-col-p";
    const dentro = doc.createElement("div");
    dentro.className = "ar-programma";
    const ic = doc.createElement("span");
    ic.className = "ar-ic" + (riga.attivo ? " on" : "");
    ic.textContent = iconaFase(riga.focus);
    ic.setAttribute("aria-hidden", "true");
    dentro.appendChild(ic);
    const testo = doc.createElement("div");
    testo.className = "ar-testo";
    const b = doc.createElement("b");
    b.textContent = nomePulito(riga.nome);
    testo.appendChild(b);
    const focus = doc.createElement("span");
    focus.className = "ar-focus";
    focus.setAttribute("data-colonna", "focus");
    /* Il focus è la fase del programma: se non è dichiarata lo si dice, non
     * si sceglie una parola al posto suo. */
    focus.textContent = riga.focus ? "Focus: " + nomePulito(riga.focus) : "Focus: non dichiarato";
    testo.appendChild(focus);
    nome.appendChild(testo);

    const azioni = doc.createElement("div");
    azioni.className = "ar-azioni";
    if (!riga.attivo) {
      const apri = typeof opz.apri === "function" ? opz.apri : null;
      const guarda = doc.createElement("button");
      guarda.type = "button";
      guarda.className = "pg-guarda";
      guarda.textContent = "Guarda";
      if (apri) {
        guarda.title = "apre «" + nomePulito(riga.nome) + "» in sola lettura: non lo attiva e non cambia niente";
        guarda.addEventListener("click", () => apri(riga));
      } else {
        guarda.disabled = true;
        guarda.setAttribute("aria-disabled", "true");
        guarda.title = "spento: questa pagina non ha letto le schede dei programmi";
      }
      azioni.appendChild(guarda);
    }
    if (esporta) {
      const bottone = doc.createElement("button");
      bottone.type = "button";
      bottone.className = "pg-guarda";
      bottone.setAttribute("data-esporta-programma", String(riga.id || ""));
      if (!riga.gruppo || !riga.esercizi) {
        bottone.disabled = true;
        bottone.setAttribute("aria-disabled", "true");
        const motivo = "spento: le schede di questo programma non sono state lette, quindi non c'è niente da esportare";
        bottone.textContent = "Esporta esercizi";
        bottone.title = motivo;
        bottone.setAttribute("aria-label", "Esporta esercizi — " + motivo);
      } else {
        bottone.textContent = "Esporta esercizi";
        bottone.title = "scarica un file con gli esercizi di tutte le schede di «" + nomePulito(riga.nome) + "»";
        bottone.setAttribute("aria-label", "Esporta esercizi: scarica un file JSON con tutti gli esercizi delle schede del programma");
        bottone.addEventListener("click", () => esporta(riga));
      }
      azioni.appendChild(bottone);
    }
    if (elimina) {
      const cestino = pulsanteEliminaProgramma(doc, {
        nomeProgramma: nomePulito(riga.nome),
        idProgramma: riga.id,
        attivo: riga.attivo,
        onChiedi: (richiesta) => {
          apriConfermaEliminazioneProgramma(doc, {
            nomeProgramma: nomePulito(riga.nome),
            idProgramma: riga.id,
            idDocumento: String((riga.programma && riga.programma.docId) || ""),
            schede: riga.schede,
            esercizi: riga.esercizi,
            serie: riga.serie,
            bottone: richiesta && richiesta.bottone ? richiesta.bottone : null,
            segnala: opz.segnala,
            onConferma: (richiesta2) => elimina(riga, richiesta2)
          });
        }
      });
      azioni.appendChild(cestino);
    }
    testo.appendChild(azioni);
    dentro.appendChild(testo);
    nome.appendChild(dentro);
    tr.appendChild(nome);

    /* --- PERIODO: due date, come la foto. La fine è l'ultima seduta del
     * logbook (prova vera); se manca ed è chiuso, la durata dichiarata; se il
     * programma è in corso, la fine non c'è e la cella lo dice. --- */
    const periodo = doc.createElement("td");
    periodo.className = "ar-periodo";
    periodo.setAttribute("data-colonna", "periodo");
    const cal = doc.createElement("span");
    cal.className = "ar-cal";
    cal.textContent = "\u{1F4C5}";
    cal.setAttribute("aria-hidden", "true");
    periodo.appendChild(cal);
    const date = doc.createElement("div");
    date.className = "ar-date";
    const da = doc.createElement("b");
    da.textContent = riga.inizio ? dataItaliana(riga.inizio) : NON;
    da.setAttribute("data-colonna", "inizio");
    date.appendChild(da);
    date.appendChild(doc.createElement("i")).textContent = "\u2014";
    /* La seconda data è un fatto: l'ultima seduta del logbook. Se le sedute
     * non ci sono ma il programma dichiara la durata, si mostra la fine
     * contata da quella — dichiarata nel titolo. Se non c'è né l'una né
     * l'altra, manca. */
    const a2 = doc.createElement("b");
    a2.setAttribute("data-colonna", "ultima");
    a2.textContent = riga.ultima ? dataItaliana(riga.ultima)
      : (riga.fine ? dataItaliana(riga.fine) : NON);
    if (!riga.ultima && riga.fineDa === "durata") a2.title = "contata dalla durata dichiarata: non c'è una data di chiusura vera";
    if (!riga.ultima && !riga.fine) a2.title = "il logbook non ha una seduta di questo programma, e nessuna data di chiusura è registrata";
    date.appendChild(a2);
    if (riga.attivo) {
      const corso = doc.createElement("em");
      corso.className = "ar-corso";
      corso.textContent = "in corso";
      date.appendChild(corso);
    }
    periodo.appendChild(date);
    tr.appendChild(periodo);

    /* --- SETTIMANE --- */
    const sett = doc.createElement("td");
    sett.className = "ar-num";
    sett.setAttribute("data-colonna", "settimane");
    sett.textContent = riga.settimane == null ? NON : String(riga.settimane);
    if (riga.settimaneDa === "contate dal periodo") sett.title = "contate dal periodo: il programma non dichiara la durata";
    if (riga.settimane == null) sett.title = "né la durata dichiarata né due date da cui contarle";
    tr.appendChild(sett);

    /* --- SEDUTE --- */
    const sed = doc.createElement("td");
    sed.className = "ar-num";
    sed.setAttribute("data-colonna", "sedute");
    sed.textContent = riga.sedute == null ? NON : String(riga.sedute);
    sed.title = riga.sedute == null
      ? "il logbook non è stato letto: nessun conto invece di uno zero finto"
      : (riga.sedute === 0
        ? "nessuna seduta del logbook porta una scheda di questo programma"
        : "sedute del logbook con il codice di una scheda di questo programma");
    tr.appendChild(sed);

    /* --- ESITO: il mockup scrive COMPLETATO o INTERROTTO. La data di
     * chiusura non è registrata da nessuna parte, quindi l'esito non si può
     * dire: la cella scrive che manca, e il perché. --- */
    const esito = doc.createElement("td");
    esito.className = "ar-esito";
    esito.setAttribute("data-colonna", "esito");
    const pallino = doc.createElement("i");
    pallino.className = "ar-pallino " + (riga.attivo ? "corso" : "manca");
    esito.appendChild(pallino);
    const colonnaEsito = doc.createElement("div");
    const etichetta = doc.createElement("b");
    etichetta.textContent = riga.attivo ? "IN CORSO" : "NON REGISTRATO";
    colonnaEsito.appendChild(etichetta);
    const sotto = doc.createElement("span");
    sotto.textContent = riga.attivo
      ? "il blocco non è chiuso"
      : "la data di chiusura non è registrata";
    colonnaEsito.appendChild(sotto);
    esito.appendChild(colonnaEsito);
    tr.appendChild(esito);

    contenitore.appendChild(tr);
  });

  const sezione = contenitore.closest ? contenitore.closest("section") : null;
  if (sezione) {
    Array.prototype.forEach.call(sezione.querySelectorAll("[data-lb-pg]"), (el) => {
      el.textContent = NON;
    });
  }
  return contenitore;
}

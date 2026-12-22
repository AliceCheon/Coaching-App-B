/* Barbell Diva B — la tab Integratori nella forma della foto 08.
 *
 * La foto mette una tabella: PRODOTTO (con il nome e una riga sotto), DOSE,
 * MOMENTO, GIORNI («7 giorni su 7») e ADERENZA (una casella per giorno, più
 * «7/7»). Sotto, una nota.
 *
 * I numeri vengono da dove sono davvero: l'elenco e le spunte giornaliere che
 * il telefono salva in Alimentazione (`dettagli.integratoriElenco` e
 * `dettagli.integratoriSpunte`). Qui non si inventa niente:
 *  - una casella per ogni giorno in cui QUEL prodotto era in lista con una
 *    spunta salvata: se un integratore è entrato in lista ieri, ieri è il suo
 *    primo giorno, non sette caselle vuote;
 *  - un prodotto appena aggiunto, senza nessuna spunta, non è «0 su 7»: è
 *    «nessuna spunta ancora», che è un'altra cosa;
 *  - il giorno della settimana non è un campo dell'app (la lista ha nome,
 *    dose, orario, periodo, scorta, note): la colonna GIORNI conta i giorni
 *    con la spunta, non finge un piano settimanale che nessuno ha scelto.
 */

const NON = "non registrato";

function n(doc, tag, classe, testo) {
  const e = doc.createElement(tag);
  if (classe) e.className = classe;
  if (testo != null) e.textContent = String(testo);
  return e;
}


/* L'icona del prodotto: la foto ne mette una per riga, in un quadratino rosa.
 * Il tipo si deduce dal nome (le stesse parole che il telefono salva) e se non
 * si capisce resta il barattolo generico: un'icona non è un dato. */
const ICONE = {
  shaker: ["M9 3h6l-1 3.5h-4z", "M8.2 6.5h7.6l-.9 12.1a3 3 0 0 1-3 2.9h-.1a3 3 0 0 1-3-2.9z", "M8.6 10.5h6.8"],
  barattolo: ["M7 7h10v11a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2z", "M6.2 3.5h11.6V7H6.2z", "M10 11h4"],
  sole: ["M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9z", "M12 2.5v1.8", "M12 19.7v1.8", "M2.5 12h1.8", "M19.7 12h1.8", "M5.2 5.2l1.3 1.3", "M17.5 17.5l1.3 1.3", "M18.8 5.2l-1.3 1.3", "M6.5 17.5l-1.3 1.3"],
  pillola: ["M4 12a3.2 3.2 0 0 1 3.2-3.2h9.6a3.2 3.2 0 0 1 0 6.4H7.2A3.2 3.2 0 0 1 4 12z", "M12 8.8v6.4"],
  tazza: ["M6 8.5h9.5v4.8a4.2 4.2 0 0 1-4.2 4.2H10.2A4.2 4.2 0 0 1 6 13.3z", "M15.5 9.6h1.9a2.1 2.1 0 0 1 0 4.2h-1.9", "M6 20h9.5"],
  barattolo2: ["M9 3.5h6v2.2H9z", "M8.5 5.7h7v13.8a1.8 1.8 0 0 1-1.8 1.8h-3.4a1.8 1.8 0 0 1-1.8-1.8z", "M8.5 10h7"]
};

export function tipoIcona(nome) {
  const t = String(nome || "").toLowerCase();
  if (/prote|siero|whey|casein|isolat|protein/.test(t)) return "shaker";
  if (/creatin/.test(t)) return "barattolo";
  if (/vitamin|omega|d3|b12|multivit|acido folico/.test(t)) return "sole";
  if (/magnes|zinco|potassi|calcio|ferro|bisglicin|citrat/.test(t)) return "pillola";
  if (/caffein|pre-workout|preworkout|teanin|beta|guaran/.test(t)) return "tazza";
  return "barattolo2";
}

function iconaProdotto(doc, nome) {
  const SV = "http://www.w3.org/2000/svg";
  const scatola = n(doc, "span", "in-icona");
  scatola.setAttribute("aria-hidden", "true");
  const svg = doc.createElementNS(SV, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  (ICONE[tipoIcona(nome)] || ICONE.barattolo2).forEach((d) => {
    const p = doc.createElementNS(SV, "path");
    p.setAttribute("d", d);
    svg.appendChild(p);
  });
  scatola.appendChild(svg);
  return scatola;
}

/* La data in gg/mm, come il resto dell'app. */
export function giornoBreve(valore) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(valore || ""));
  return m ? m[3] + "/" + m[2] : String(valore || "");
}

/* I giorni con una spunta salvata, dal più vecchio al più recente. */
export function giorniConSpunte(spunte) {
  const elenco = Array.isArray(spunte) ? spunte.filter((s) => s && Array.isArray(s.voci) && /^\d{4}-\d{2}-\d{2}$/.test(String(s.data || ""))) : [];
  const perGiorno = Object.create(null);
  elenco.forEach((s) => { perGiorno[String(s.data)] = s.voci; });
  return Object.keys(perGiorno).sort().map((data) => ({ data: data, voci: perGiorno[data] }));
}

/* La finestra: gli ultimi `giorni` giorni con una spunta (7 come la foto). */
function finestra(giorni, quante) {
  if (quante == null || quante <= 0) return giorni;
  return giorni.slice(Math.max(0, giorni.length - quante));
}

/* Una riga per integratore, con le sue caselle. `elenco` sono le voci della
 * lista (nome, dose, orario, periodo, scorta, note); `spunte` la storia. */
export function contoIntegratori(elenco, spunte, opzioni) {
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const voci = Array.isArray(elenco) ? elenco.filter((x) => x && String(x.nome || "").trim()) : [];
  const tuttiGiorni = giorniConSpunte(spunte);
  const giorni = finestra(tuttiGiorni, o.giorni == null ? 7 : Number(o.giorni));
  const righe = voci.map((voce) => {
    const nome = String(voce.nome).trim();
    const caselle = giorni
      .map((g) => {
        const dentro = g.voci.filter((v) => v && String(v.nome || "").trim() === nome)[0];
        /* Il giorno conta solo se quel prodotto era in lista quel giorno. */
        return dentro ? { data: g.data, preso: dentro.preso === true } : null;
      })
      .filter(Boolean);
    const presi = caselle.filter((c) => c.preso).length;
    return {
      nome: nome,
      dose: String(voce.dose || "").trim(),
      orario: String(voce.orario || "").trim(),
      periodo: String(voce.periodo || "").trim(),
      scorta: String(voce.scorta || "").trim(),
      note: String(voce.note || "").trim(),
      caselle: caselle,
      giorni: caselle.length,
      presi: presi,
      aderenza: caselle.length ? Math.round((presi / caselle.length) * 100) : null
    };
  });
  /* L'ordine è quello dell'elenco (lo stesso che vede sul telefono): la foto
   * non riordina le righe, e un elenco che si sposta da solo non si ritrova. */
  return {
    righe: righe,
    giorni: giorni,
    dal: giorni.length ? giorni[0].data : null,
    al: giorni.length ? giorni[giorni.length - 1].data : null,
    quantiGiorni: tuttiGiorni.length
  };
}

/* I mesi brevi come nella foto: «20 Mag – 26 Mag 2024». */
const MESI = ["Gen", "Feb", "Mar", "Apr", "Mag", "Giu", "Lug", "Ago", "Set", "Ott", "Nov", "Dic"];

function dataBreve(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
  return m ? Number(m[3]) + " " + MESI[Number(m[2]) - 1] : "";
}

export function periodoTesto(dal, al) {
  const d = dataBreve(dal);
  const a = dataBreve(al);
  if (!d && !a) return "nessuna spunta salvata";
  if (d === a) return d;
  const anno = /^(\d{4})/.exec(String(al || "")) ? String(al).slice(0, 4) : "";
  return (d ? d : a) + " \u2013 " + (a ? a : d) + (anno ? " " + anno : "");
}

/* L'icona del momento: sole per la mattina, luna per la sera, orologio per il
 * resto. Nel disegno della foto è a sinistra del testo, non un dato. */
export function tipoMomento(orario) {
  const t = String(orario || "").toLowerCase();
  if (/sera|notte|dormire|cena/.test(t)) return "luna";
  if (/mattina|colazione|risveglio/.test(t)) return "sole";
  return "orologio";
}

const ICONE_MOMENTO = {
  sole: ["M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z", "M12 3v1.6", "M12 19.4V21", "M3 12h1.6", "M19.4 12H21", "M5.6 5.6l1.1 1.1", "M17.3 17.3l1.1 1.1", "M18.4 5.6l-1.1 1.1", "M6.7 17.3l-1.1 1.1"],
  luna: ["M20 14.5A8 8 0 0 1 9.5 4 8.2 8.2 0 1 0 20 14.5z"],
  orologio: ["M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17z", "M12 7.5V12l3.2 2"]
};

function svg(doc, disegni, classe) {
  const SV = "http://www.w3.org/2000/svg";
  const s = doc.createElementNS(SV, "svg");
  s.setAttribute("viewBox", "0 0 24 24");
  if (classe) s.setAttribute("class", classe);
  disegni.forEach((d) => {
    const figlio = doc.createElementNS(SV, "path");
    figlio.setAttribute("d", d);
    s.appendChild(figlio);
  });
  return s;
}

/* Le finestre del tasto del periodo: la foto mostra un intervallo, e qui si
 * cambia davvero (7 giorni, 14, 30) invece di fingere un calendario. */
export const FINESTRE = [7, 14, 30];

/* Il disegno: la foto 08 riga per riga — periodo in alto a destra, tabella con
 * icona, dose, momento, giorni e aderenza, nota in fondo. Sola lettura. */
export function renderIntegratori(doc, contenitore, opzioni) {
  if (!doc || !contenitore) return null;
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const quanti = Number(o.quantiGiorni) > 0 ? Number(o.quantiGiorni) : 7;
  const conto = contoIntegratori(o.elenco, o.spunte, { giorni: quanti });
  contenitore.textContent = "";

  const testa = n(doc, "div", "in-testa");
  const colonna = n(doc, "div");
  colonna.appendChild(n(doc, "h1", "in-tit", "Integratori"));
  colonna.appendChild(n(doc, "p", "in-sub",
    "Piano giornaliero dei tuoi integratori per supportare la performance e il recupero."));
  testa.appendChild(colonna);

  /* Il periodo in alto a destra, tondo come la foto: tocca e cambia finestra. */
  const periodo = n(doc, "button", "in-periodo");
  periodo.setAttribute("type", "button");
  periodo.setAttribute("data-periodo-integratori", "1");
  periodo.appendChild(svg(doc, ["M4.5 6.5h15v13h-15z", "M4.5 10.5h15", "M8.5 4v3", "M15.5 4v3"], "in-cal"));
  periodo.appendChild(n(doc, "span", "", periodoTesto(conto.dal, conto.al)));
  periodo.appendChild(svg(doc, ["M8 10.5l4 4 4-4"], "in-freccia"));
  periodo.addEventListener("click", () => {
    const dopo = FINESTRE[(FINESTRE.indexOf(quanti) + 1) % FINESTRE.length] || 7;
    renderIntegratori(doc, contenitore, Object.assign({}, o, { quantiGiorni: dopo }));
  });
  testa.appendChild(periodo);
  contenitore.appendChild(testa);

  if (!conto.righe.length) {
    const vuoto = n(doc, "div", "in-nota");
    const ic = n(doc, "span", "in-nota-ic", "i");
    vuoto.appendChild(ic);
    const t = n(doc, "div");
    t.appendChild(n(doc, "b", "", "Nessun integratore in lista."));
    t.appendChild(n(doc, "span", "t", o.elencoVuoto
      || "Si aggiunge dal telefono, in Alimentazione \u203a Integratori: qui arriva quando salvi l'elenco."));
    vuoto.appendChild(t);
    contenitore.appendChild(vuoto);
    return conto;
  }

  const card = n(doc, "section", "mk-card in-card");
  const tabella = n(doc, "table", "in-tab");
  const thead = n(doc, "thead");
  const trh = n(doc, "tr");
  ["Prodotto", "Dose", "Momento", "Giorni", "Aderenza"].forEach((t) => trh.appendChild(n(doc, "th", "", t)));
  thead.appendChild(trh);
  tabella.appendChild(thead);

  const corpo = n(doc, "tbody");
  conto.righe.forEach((riga) => {
    const tr = n(doc, "tr");
    tr.setAttribute("data-integr", riga.nome);

    const prod = n(doc, "td", "in-prod");
    prod.appendChild(iconaProdotto(doc, riga.nome));
    const dentro = n(doc, "div", "in-nome");
    dentro.appendChild(n(doc, "b", "", riga.nome));
    const sotto = riga.note || (riga.scorta ? "scorta fino al " + giornoBreve(riga.scorta) : "");
    if (sotto) dentro.appendChild(n(doc, "em", "", sotto));
    prod.appendChild(dentro);
    const altrove = [riga.periodo ? "periodo " + riga.periodo : "", riga.scorta ? "scorta fino al " + giornoBreve(riga.scorta) : ""]
      .filter(Boolean).join(" \u00b7 ");
    if (altrove) prod.title = altrove;
    tr.appendChild(prod);

    const dose = n(doc, "td", "in-dose");
    dose.setAttribute("data-colonna", "dose");
    dose.textContent = riga.dose || NON;
    tr.appendChild(dose);

    const quando = n(doc, "td", "in-quando");
    quando.setAttribute("data-colonna", "momento");
    quando.appendChild(svg(doc, ICONE_MOMENTO[tipoMomento(riga.orario)], "in-mom"));
    const testoQuando = n(doc, "div");
    const pezzi = String(riga.orario || "").match(/^([^(]+?)\s*(\(.+\))?$/);
    const principale = pezzi ? pezzi[1].trim() : String(riga.orario || "");
    testoQuando.appendChild(n(doc, "span", "", principale || NON));
    if (pezzi && pezzi[2]) testoQuando.appendChild(n(doc, "em", "", pezzi[2].trim()));
    quando.appendChild(testoQuando);
    tr.appendChild(quando);

    const giorni = n(doc, "td", "in-giorni");
    giorni.setAttribute("data-colonna", "giorni");
    if (!riga.giorni) {
      giorni.textContent = "nessuna spunta ancora";
      giorni.className += " in-manca";
    } else {
      giorni.appendChild(n(doc, "b", "", riga.giorni + (riga.giorni === 1 ? " giorno" : " giorni")));
      giorni.appendChild(n(doc, "span", "", "su " + quanti));
    }
    tr.appendChild(giorni);

    const aderenza = n(doc, "td", "in-ader");
    aderenza.setAttribute("data-colonna", "aderenza");
    if (!riga.giorni) {
      aderenza.textContent = "\u2014";
      aderenza.title = "nessuna spunta salvata per questo prodotto: l'aderenza non si calcola";
    } else {
      const caselle = n(doc, "div", "in-caselle");
      riga.caselle.forEach((c) => {
        const casella = n(doc, "i", c.preso ? "piena" : "");
        casella.title = giornoBreve(c.data) + " \u00b7 " + (c.preso ? "preso" : "non segnato");
        caselle.appendChild(casella);
      });
      aderenza.appendChild(caselle);
      aderenza.appendChild(n(doc, "span", "in-num", riga.presi + "/" + riga.giorni));
    }
    tr.appendChild(aderenza);

    corpo.appendChild(tr);
  });
  tabella.appendChild(corpo);
  card.appendChild(tabella);
  contenitore.appendChild(card);

  const nota = n(doc, "div", "in-nota");
  nota.appendChild(n(doc, "span", "in-nota-ic", "i"));
  const testo = n(doc, "div");
  testo.appendChild(n(doc, "b", "", "Consistenza \u00e8 la chiave."));
  testo.appendChild(n(doc, "span", "t",
    conto.dal
      ? "Una casella per ogni giorno in cui quel prodotto era in lista e la spunta \u00e8 salvata, dal " + giornoBreve(conto.dal)
        + " al " + giornoBreve(conto.al) + ": un prodotto entrato dopo vale solo per i suoi giorni."
      : "Le caselle compaiono quando salvi una spunta dal telefono: senza spunte non c'\u00e8 aderenza da mostrare, e non la invento."));
  nota.appendChild(testo);
  contenitore.appendChild(nota);
  return conto;
}

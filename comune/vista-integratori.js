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
  /* I più costanti in cima; chi non ha ancora spunte in fondo. */
  righe.sort((a, b) => (b.aderenza == null ? -1 : b.aderenza) - (a.aderenza == null ? -1 : a.aderenza)
    || a.nome.localeCompare(b.nome, "it"));
  return {
    righe: righe,
    giorni: giorni,
    dal: giorni.length ? giorni[0].data : null,
    al: giorni.length ? giorni[giorni.length - 1].data : null,
    quantiGiorni: tuttiGiorni.length
  };
}

/* Il disegno: tabella della foto, con la nota in fondo. Sola lettura — elenco
 * e spunte si scrivono dal telefono. */
export function renderIntegratori(doc, contenitore, opzioni) {
  if (!doc || !contenitore) return null;
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const conto = contoIntegratori(o.elenco, o.spunte, { giorni: o.quantiGiorni == null ? 7 : o.quantiGiorni });
  contenitore.textContent = "";

  const testa = n(doc, "div", "in-testa");
  const colonna = n(doc, "div");
  /* Passo 121 — il titolo della foto 08: INTEGRATORI e il suo sottotitolo. */
  const titolo = n(doc, "h2", "in-titolo", "Integratori");
  colonna.appendChild(titolo);
  colonna.appendChild(n(doc, "p", "v-testo",
    "Piano giornaliero dei tuoi integratori per supportare la performance e il recupero."));
  testa.appendChild(colonna);

  /* Il periodo in alto a destra, come la foto: una pillola con il calendario,
   * e sono i giorni con una spunta salvata. */
  const periodo = n(doc, "div", "in-periodo");
  periodo.setAttribute("data-periodo-integratori", "1");
  const cal = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
  cal.setAttribute("viewBox", "0 0 16 16");
  cal.setAttribute("width", "13");
  cal.setAttribute("height", "13");
  cal.setAttribute("fill", "none");
  cal.setAttribute("stroke", "currentColor");
  cal.setAttribute("stroke-width", "1.4");
  cal.setAttribute("stroke-linecap", "round");
  cal.setAttribute("stroke-linejoin", "round");
  cal.setAttribute("aria-hidden", "true");
  const calRect = doc.createElementNS("http://www.w3.org/2000/svg", "rect");
  calRect.setAttribute("x", "2.5"); calRect.setAttribute("y", "3.5");
  calRect.setAttribute("width", "11"); calRect.setAttribute("height", "10"); calRect.setAttribute("rx", "1.5");
  cal.appendChild(calRect);
  const calSegni = doc.createElementNS("http://www.w3.org/2000/svg", "path");
  calSegni.setAttribute("d", "M2.5 6.5h11M5.5 2v3M10.5 2v3");
  cal.appendChild(calSegni);
  periodo.appendChild(cal);
  periodo.appendChild(n(doc, "span", "", conto.dal
    ? giornoBreve(conto.dal) + " \u2013 " + giornoBreve(conto.al) + (conto.quantiGiorni > conto.giorni.length
      ? " \u00b7 ultimi " + conto.giorni.length + " giorni con spunta" : "")
    : "nessuna spunta salvata"));
  testa.appendChild(periodo);
  contenitore.appendChild(testa);

  if (!conto.righe.length) {
    const vuoto = n(doc, "div", "mk-nota");
    vuoto.appendChild(n(doc, "span", "mk-nota-ic", "i"));
    vuoto.appendChild(n(doc, "span", "", o.elencoVuoto || "Nessun integratore in lista. Si aggiunge dal telefono, in Alimentazione \u203a Integratori: qui arriva quando salvi l'elenco."));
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
    const dentro = n(doc, "div", "in-prod-t");
    /* L'icona della foto: una pastiglia nel riquadro tondo (decorativa). */
    const ico = n(doc, "span", "in-ico");
    ico.setAttribute("aria-hidden", "true");
    ico.innerHTML = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="7.5" y="4" width="9" height="16" rx="4.5"/><path d="M7.5 12h9"/></svg>';
    prod.appendChild(ico);
    dentro.appendChild(n(doc, "b", "", riga.nome));
    const sotto = [riga.note, riga.periodo ? "periodo " + riga.periodo : "", riga.scorta ? "scorta fino al " + giornoBreve(riga.scorta) : ""]
      .filter(Boolean).join(" \u00b7 ");
    if (sotto) dentro.appendChild(n(doc, "em", "", sotto));
    prod.appendChild(dentro);
    tr.appendChild(prod);

    const dose = n(doc, "td", "in-dose");
    dose.setAttribute("data-colonna", "dose");
    dose.textContent = riga.dose || NON;
    tr.appendChild(dose);

    const quando = n(doc, "td", "in-quando");
    quando.setAttribute("data-colonna", "momento");
    quando.textContent = riga.orario || NON;
    tr.appendChild(quando);

    const giorni = n(doc, "td", "in-giorni");
    giorni.setAttribute("data-colonna", "giorni");
    if (!riga.giorni) {
      giorni.textContent = "nessuna spunta ancora";
      giorni.className += " in-manca";
    } else {
      giorni.appendChild(n(doc, "b", "", riga.giorni + (riga.giorni === 1 ? " giorno" : " giorni")));
      giorni.appendChild(n(doc, "span", "", "con una spunta"));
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
      const numero = n(doc, "span", "in-num", riga.presi + "/" + riga.giorni);
      aderenza.appendChild(numero);
    }
    tr.appendChild(aderenza);

    corpo.appendChild(tr);
  });
  tabella.appendChild(corpo);
  card.appendChild(tabella);
  contenitore.appendChild(card);

  const nota = n(doc, "div", "mk-nota");
  nota.appendChild(n(doc, "span", "mk-nota-ic", "i"));
  const testo = n(doc, "span");
  /* Passo 121 — la nota della foto 08: «Consistenza è la chiave. Segui il piano
   * con costanza...»; sotto, in piccolo, da dove vengono le caselle. */
  testo.appendChild(n(doc, "b", "", "Consistenza \u00e8 la chiave. "));
  testo.appendChild(doc.createTextNode("Segui il piano con costanza per ottenere i massimi benefici dai tuoi integratori."));
  const fonte = n(doc, "span", "in-fonte",
    conto.dal
      ? "Ogni casella \u00e8 un giorno con una spunta salvata dal telefono, dal " + giornoBreve(conto.dal) + " al " + giornoBreve(conto.al)
        + ". Un prodotto entrato in lista dopo vale solo per i giorni in cui c'era. L'elenco e le spunte vengono dal telefono (Alimentazione \u203a Integratori): non prescrivo niente."
      : "Le caselle compaiono quando salvi una spunta dal telefono: senza spunte non c'\u00e8 aderenza da mostrare, e non la invento. L'elenco e le spunte vengono dal telefono (Alimentazione \u203a Integratori): non prescrivo niente.");
  fonte.style.display = "block";
  fonte.style.marginTop = "4px";
  testo.appendChild(fonte);
  nota.appendChild(testo);
  contenitore.appendChild(nota);
  return conto;
}

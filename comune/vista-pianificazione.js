/* Barbell Diva B — la schermata Pianificazione nella forma della foto 10
 * (passo 103).
 *
 * La struttura è quella del mockup: in testa il titolo grande, sotto «Settimana
 * in corso» con le date vere, a destra «Vai al calendario»; poi la tabella dei
 * sette giorni (GIORNO · SCHEDA PROGRAMMATA · DURATA STIMATA · STATO) e in
 * fondo la carta con FATTO / IN CORSO / A VENIRE, i numeri, le percentuali e la
 * barra segmentata.
 *
 * Colori, font e filo sono quelli di Barbell Diva: solo token, nessun colore
 * nuovo. I conti — settimana, schede, durate, stati, percentuali — stanno in
 * comune/pianificazione-settimana.js; qui c'è solo il disegno.
 */

import { nomePulito } from "./nome-pulito.js";

const NS = "http://www.w3.org/2000/svg";

function n(doc, tag, classe, testo) {
  const e = doc.createElement(tag);
  if (classe) e.className = classe;
  if (testo != null) e.textContent = String(testo);
  return e;
}

function icona(doc, classe, percorsi, misura) {
  const s = doc.createElementNS(NS, "svg");
  s.setAttribute("class", classe);
  s.setAttribute("viewBox", "0 0 16 16");
  s.setAttribute("width", String(misura || 14));
  s.setAttribute("height", String(misura || 14));
  s.setAttribute("fill", "none");
  s.setAttribute("stroke", "currentColor");
  s.setAttribute("stroke-width", "1.4");
  s.setAttribute("stroke-linecap", "round");
  s.setAttribute("stroke-linejoin", "round");
  s.setAttribute("aria-hidden", "true");
  (Array.isArray(percorsi) ? percorsi : [percorsi]).forEach((d) => {
    const p = doc.createElementNS(NS, "path");
    p.setAttribute("d", d);
    s.appendChild(p);
  });
  return s;
}

const PERCORSI = Object.freeze({
  calendario: ["M4 3.4h8v9H4zM4 6.4h8M6.2 2v2.6M9.8 2v2.6"],
  orologio: ["M8 2.4a5.6 5.6 0 1 0 0 11.2A5.6 5.6 0 0 0 8 2.4z", "M8 5v3.2l2 1.2"],
  check: ["M8 2.4a5.6 5.6 0 1 0 0 11.2A5.6 5.6 0 0 0 8 2.4z", "M5.4 8.1l1.8 1.8 3.4-3.6"],
  play: ["M8 2.4a5.6 5.6 0 1 0 0 11.2A5.6 5.6 0 0 0 8 2.4z", "M6.7 5.4l3.6 2.6-3.6 2.6z"],
  spinta: ["M8 2.2a5.8 5.8 0 1 0 0 11.6A5.8 5.8 0 0 0 8 2.2z", "M8 5.6a2.4 2.4 0 1 0 0 4.8A2.4 2.4 0 0 0 8 5.6z"],
  tirata: ["M5.6 3.1L3 4.6l1.3 2.7 1-.6v6.1h5.4V6.7l1 .6L13 4.6l-2.6-1.5a1.5 1.5 0 0 1-2.8 0z"],
  gambe: ["M4.2 2.5h7.6l-.5 11h-1.8L8 8.3l-1.5 5.2H4.7z"],
  full: ["M8 3.1a2 2 0 1 0 0 4 2 2 0 0 0 0-4z", "M4.1 13c0-2.1 1.7-3.8 3.9-3.8S11.9 10.9 11.9 13"],
  riposo: ["M4.6 6.6V4.3h6.8v2.3M3.6 6.6h8.8v3.3H3.6zM5.2 9.9v2.2M10.8 9.9v2.2"],
  manubrio: ["M3 6v4M4.6 4.7v6.6M11.4 4.7v6.6M13 6v4M4.6 8h6.8"]
});

function iconaScheda(doc, testo, riposo) {
  const t = String(testo || "").toLowerCase();
  let tipo = "manubrio";
  if (riposo || /ripos|recuper|rest|mobilit/.test(t)) tipo = "riposo";
  else if (/spint|push|pett|panca/.test(t)) tipo = "spinta";
  else if (/tir|pull|schien|dorsa|remat/.test(t)) tipo = "tirata";
  else if (/gamb|leg|lower|squat|glut|femor/.test(t)) tipo = "gambe";
  else if (/full|total|metabol|condizion|circuit/.test(t)) tipo = "full";
  return icona(doc, "pz-ico", PERCORSI[tipo], 17);
}

/* La testata: titolo grande, settimana in corso e il tasto del calendario.
 * Il tasto porta al Programma attivo — la pagina dove le sedute sono scritte
 * settimana per settimana: è il «calendario» che questa app ha davvero. */
function testa(doc, r) {
  const c = n(doc, "div", "pz-testa");
  const d = n(doc, "div", "pz-testa-testo");
  d.appendChild(n(doc, "h2", "pz-titolo", "Pianificazione"));

  const riga = n(doc, "p", "pz-dates");
  riga.appendChild(n(doc, "span", "pz-dates-lab", r.settimana.periodoEtichetta));
  riga.appendChild(n(doc, "b", "pz-dates-val", r.settimana.periodo));
  d.appendChild(riga);

  if (r.programma) d.appendChild(n(doc, "p", "pz-programma", r.programma));
  const meta = n(doc, "p", "pz-meta");
  meta.appendChild(n(doc, "span", "", r.settimana.etichetta));
  if (r.settimana.coperta) {
    meta.appendChild(n(doc, "span", "pz-sep", "·"));
    meta.appendChild(n(doc, "span", "pz-meta-data",
      String(r.settimana.lunedi.getUTCDate()).padStart(2, "0") + "/" + String(r.settimana.lunedi.getUTCMonth() + 1).padStart(2, "0")
      + "/" + r.settimana.lunedi.getUTCFullYear() + " – "
      + String(r.settimana.domenica.getUTCDate()).padStart(2, "0") + "/" + String(r.settimana.domenica.getUTCMonth() + 1).padStart(2, "0")
      + "/" + r.settimana.domenica.getUTCFullYear()));
  }
  d.appendChild(meta);
  c.appendChild(d);

  const vai = n(doc, "button", "pz-vai");
  vai.type = "button";
  vai.appendChild(icona(doc, "pz-vai-ico", PERCORSI.calendario, 15));
  vai.appendChild(n(doc, "span", "", "Vai al calendario"));
  vai.title = "Apre il programma attivo, dove le sedute sono scritte settimana per settimana";
  vai.addEventListener("click", () => {
    const win = doc.defaultView;
    if (win && typeof win.BDVAI === "function") win.BDVAI("programma-1");
  });
  c.appendChild(vai);
  return c;
}

/* Una riga della tabella. */
function riga(doc, g) {
  const r = n(doc, "div", "pz-riga" + (g.oggi ? " oggi" : ""));
  r.setAttribute("data-giorno", g.nome);
  r.setAttribute("data-stato", g.stato);

  const giorno = n(doc, "div", "pz-giorno");
  giorno.appendChild(n(doc, "b", "pz-giorno-nome", g.nome.charAt(0).toUpperCase() + g.nome.slice(1)));
  giorno.appendChild(n(doc, "span", "pz-giorno-data", g.lunga));
  r.appendChild(giorno);

  const cella = n(doc, "div", "pz-scheda");
  if (g.scheda) {
    const ico = n(doc, "span", "pz-ico-box");
    ico.appendChild(iconaScheda(doc, (g.scheda.nome || "") + " " + (g.scheda.focus || ""), false));
    cella.appendChild(ico);
    const testo = n(doc, "div", "pz-scheda-testo");
    const nome = nomePulito(g.scheda.nome || "") || "Scheda " + g.codice;
    testo.appendChild(n(doc, "b", "pz-scheda-nome", (g.codice ? g.codice + " · " : "") + nome));
    const tipo = String(g.scheda.focus || "").trim();
    if (tipo) testo.appendChild(n(doc, "span", "pz-scheda-tipo", tipo));
    else if (g.scheda.numeroEsercizi != null) testo.appendChild(n(doc, "span", "pz-scheda-tipo", g.scheda.numeroEsercizi + (g.scheda.numeroEsercizi === 1 ? " esercizio" : " esercizi")));
    cella.appendChild(testo);
  } else if (g.schedaMancante) {
    const ico = n(doc, "span", "pz-ico-box");
    ico.appendChild(iconaScheda(doc, "", false));
    cella.appendChild(ico);
    const testo = n(doc, "div", "pz-scheda-testo");
    testo.appendChild(n(doc, "b", "pz-scheda-nome", "Scheda " + g.codice));
    testo.appendChild(n(doc, "span", "pz-scheda-tipo", "i dati della scheda non sono leggibili"));
    cella.appendChild(testo);
  } else if (g.riposo) {
    const ico = n(doc, "span", "pz-ico-box pz-ico-riposo");
    ico.appendChild(iconaScheda(doc, "riposo", true));
    cella.appendChild(ico);
    const testo = n(doc, "div", "pz-scheda-testo");
    testo.appendChild(n(doc, "b", "pz-scheda-nome", "Riposo / Recupero"));
    testo.appendChild(n(doc, "span", "pz-scheda-tipo", "giorno senza scheda nel programma"));
    cella.appendChild(testo);
  } else {
    cella.appendChild(n(doc, "span", "pz-scheda-manca", g.motivo || "nessuna scheda prevista"));
  }
  r.appendChild(cella);

  const durata = n(doc, "div", "pz-durata");
  if (g.prevista) {
    durata.appendChild(icona(doc, "pz-durata-ico", PERCORSI.orologio, 14));
    if (g.durataTesto) durata.appendChild(n(doc, "b", "", g.durataTesto));
    else durata.appendChild(n(doc, "span", "pz-durata-manca", g.riposo ? "—" : "non stimata"));
  } else {
    durata.appendChild(n(doc, "span", "pz-durata-manca", "—"));
  }
  r.appendChild(durata);

  const stato = n(doc, "div", "pz-stato pz-stato-" + g.stato);
  stato.appendChild(n(doc, "i", "pz-pallino"));
  stato.appendChild(n(doc, "span", "", g.statoEtichetta || "—"));
  r.appendChild(stato);
  return r;
}

function tabella(doc, r) {
  const c = n(doc, "article", "ck-card pz-tabella");
  const testata = n(doc, "div", "pz-intestazione");
  testata.setAttribute("role", "row");
  ["Giorno", "Scheda programmata", "Durata stimata", "Stato"].forEach((t) => {
    testata.appendChild(n(doc, "span", "pz-th", t));
  });
  c.appendChild(testata);
  r.giorni.forEach((g) => c.appendChild(riga(doc, g)));

  const regola = n(doc, "p", "pz-regola");
  regola.appendChild(n(doc, "b", "", "Come si leggono gli stati. "));
  regola.appendChild(n(doc, "span", "", r.regola));
  c.appendChild(regola);
  return c;
}

function blocco(doc, o) {
  const b = n(doc, "div", "pz-blocco pz-blocco-" + o.chiave);
  b.setAttribute("data-blocco", o.chiave);
  const ico = n(doc, "span", "pz-blocco-ico");
  ico.appendChild(icona(doc, "pz-blocco-svg", PERCORSI[o.icona], 22));
  b.appendChild(ico);
  const corpo = n(doc, "div", "pz-blocco-corpo");
  corpo.appendChild(n(doc, "div", "pz-blocco-et", o.etichetta));
  const num = n(doc, "div", "pz-blocco-n");
  num.appendChild(n(doc, "b", "", String(o.numero).padStart(2, "0")));
  num.appendChild(n(doc, "span", "", o.numero === 1 ? "Allenamento" : "Allenamenti"));
  corpo.appendChild(num);
  corpo.appendChild(n(doc, "div", "pz-blocco-pct", o.percentuale + "% del totale"));
  b.appendChild(corpo);
  return b;
}

function conto(doc, r) {
  const c = n(doc, "article", "ck-card pz-conto");
  const blocchi = n(doc, "div", "pz-conto-blocchi");
  blocchi.appendChild(blocco(doc, { chiave: "fatto", etichetta: "Fatto", icona: "check", numero: r.conto.completata, percentuale: r.percentuali.completata }));
  blocchi.appendChild(blocco(doc, { chiave: "corso", etichetta: "In corso", icona: "play", numero: r.conto["in-programma"], percentuale: r.percentuali.inProgramma }));
  blocchi.appendChild(blocco(doc, { chiave: "venire", etichetta: "A venire", icona: "orologio", numero: r.conto["da-confermare"], percentuale: r.percentuali.daConfermare }));
  c.appendChild(blocchi);

  const barra = n(doc, "div", "pz-barra");
  barra.setAttribute("role", "img");
  const pezzi = [
    ["fatto", r.percentuali.completata],
    ["corso", r.percentuali.inProgramma],
    ["venire", r.percentuali.daConfermare]
  ];
  barra.setAttribute("aria-label", "Fatto " + r.percentuali.completata + "%, in corso " + r.percentuali.inProgramma + "%, a venire " + r.percentuali.daConfermare + "%");
  pezzi.forEach(([chiave, pct]) => {
    if (!pct) return;
    const seg = n(doc, "span", "pz-seg pz-seg-" + chiave);
    seg.style.width = pct + "%";
    seg.setAttribute("data-pct", String(pct));
    barra.appendChild(seg);
  });
  c.appendChild(barra);

  c.appendChild(n(doc, "p", "pz-conto-nota", r.conStato
    ? "Fatto = completate · In corso = in programma · A venire = da confermare. Le percentuali sono sulle " + r.conStato + " righe con uno stato, e sommano 100."
    : "Nessuna riga da contare: questa settimana non ha giorni con uno stato."));
  return c;
}

function prossima(doc, r) {
  const c = n(doc, "article", "ck-card pz-prossima");
  c.appendChild(n(doc, "span", "pz-prossima-lab", "Prossima scheda"));
  if (r.prossima) {
    const nome = nomePulito(r.prossima.nome || "") || ("Scheda " + r.prossima.codice);
    c.appendChild(n(doc, "b", "pz-prossima-nome",
      (r.prossima.codice ? r.prossima.codice + " · " : "") + nome));
    c.appendChild(n(doc, "span", "pz-prossima-quando",
      (r.prossima.oggi ? "oggi" : r.prossima.giorno) + " " + r.prossima.data
      + (r.prossima.durataTesto ? " · circa " + r.prossima.durataTesto : "")
      + (r.prossima.schedaMancante ? " · dati scheda non leggibili" : "")));
  } else {
    c.appendChild(n(doc, "span", "pz-prossima-quando", r.settimana.coperta
      ? "nessuna altra scheda prevista questa settimana"
      : "non si può dire finché il programma non copre questa settimana"));
  }
  return c;
}

function settimane(doc, r) {
  if (!Array.isArray(r.settimane) || !r.settimane.length) return null;
  const c = n(doc, "article", "ck-card pz-settimane");
  c.appendChild(n(doc, "h3", "pz-settimane-titolo", "Tutte le settimane del programma"));
  r.settimane.forEach((w) => {
    const rigaW = n(doc, "div", "pz-settimana pz-settimana-" + w.stato);
    rigaW.setAttribute("data-settimana", String(w.numero));
    rigaW.appendChild(n(doc, "b", "pz-settimana-n", "Settimana " + w.numero));
    rigaW.appendChild(n(doc, "span", "pz-settimana-periodo", w.periodo));
    rigaW.appendChild(n(doc, "span", "pz-settimana-schede", w.codici.length ? "Schede " + w.codici.join(" · ") : "nessuna scheda leggibile"));
    rigaW.appendChild(n(doc, "span", "pz-settimana-sedute", w.sedute === 1 ? "1 seduta registrata" : w.sedute + " sedute registrate"));
    rigaW.appendChild(n(doc, "span", "pz-settimana-stato", w.statoEtichetta));
    c.appendChild(rigaW);
  });
  return c;
}

function azioneVuoto(doc, r) {
  if (r.settimana.coperta && r.fonteScheda) return null;
  const c = n(doc, "article", "ck-card pz-vuoto");
  c.appendChild(n(doc, "b", "pz-vuoto-titolo", "La pianificazione non può ancora disegnare la settimana"));
  c.appendChild(n(doc, "p", "pz-vuoto-testo",
    (r.settimana.motivo ? "Motivo: " + r.settimana.motivo + ". " : "")
    + (!r.fonteScheda ? "Il programma attivo non ha schede leggibili. " : "")
    + "Controlla data d'inizio, durata e schede nel Programma attivo: appena quei dati ci sono, qui compaiono giorni, prossima scheda e settimane."));
  const vai = n(doc, "button", "pz-vai");
  vai.type = "button";
  vai.appendChild(n(doc, "span", "", "Vai al Programma attivo"));
  vai.addEventListener("click", () => {
    const win = doc.defaultView;
    if (win && typeof win.BDVAI === "function") win.BDVAI("programma-1");
  });
  c.appendChild(vai);
  return c;
}

/* In fondo: da dove vengono le schede, da dove la durata, e cosa non dice. */
function note(doc, r) {
  const c = n(doc, "div", "pz-note");
  const pezzi = [];
  if (r.settimana.motivo) pezzi.push(r.settimana.motivo);
  if (r.fonteScheda) pezzi.push("Le schede previste vengono dal programma attivo, per " + r.fonteScheda + ".");
  else pezzi.push("Nessuna scheda da collocare: il programma attivo non ha schede leggibili.");
  pezzi.push("La durata è la stima che l'app fa già (S1 × serie × TUT + recuperi): se un numero manca, la riga dice «non stimata» invece di inventarlo.");
  if (r.settimana.coperta) pezzi.push("Riposo / Recupero è il giorno in cui il programma non mette una scheda: l'app non inventa un allenamento per riempirlo.");
  /* Passo 108 — le sedute si registrano dal telefono: dire quante ne sono
   * arrivate, e che senza il ponte il Logbook qui resta vuoto. */
  if (r.daTelefono > 0) pezzi.push(r.daTelefono + (r.daTelefono === 1 ? " seduta arriva" : " sedute arrivano") + " dal telefono: contano come le altre.");
  else pezzi.push("Nessuna seduta dal telefono: se le registri solo da lì, il Logbook qui resta vuoto finché il telefono non le manda.");
  pezzi.forEach((t) => c.appendChild(n(doc, "p", "pz-nota", t)));
  return c;
}

export function renderPianificazione(doc, contenitore, riepilogo) {
  if (!doc || !contenitore) return null;
  while (contenitore.firstChild) contenitore.firstChild.remove();
  const r = riepilogo || {
    settimana: { etichetta: "settimana non registrata", periodo: "—", periodoEtichetta: "Settimana in corso", coperta: false, motivo: "nessun programma attivo letto", lunedi: new Date(), domenica: new Date() },
    giorni: [], conto: { completata: 0, "in-programma": 0, "da-confermare": 0, fuori: 0 },
    conStato: 0, percentuali: { completata: 0, inProgramma: 0, daConfermare: 0 },
    regola: "", fonteScheda: null, programma: "", prossima: null, settimane: []
  };
  const vista = n(doc, "div", "pz-vista");
  vista.appendChild(testa(doc, r));
  const vuoto = azioneVuoto(doc, r);
  if (vuoto) vista.appendChild(vuoto);
  vista.appendChild(prossima(doc, r));
  vista.appendChild(tabella(doc, r));
  vista.appendChild(conto(doc, r));
  const tutte = settimane(doc, r);
  if (tutte) vista.appendChild(tutte);
  vista.appendChild(note(doc, r));
  contenitore.appendChild(vista);
  return vista;
}

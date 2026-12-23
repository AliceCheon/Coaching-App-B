/* Barbell Diva B — Dati cliente, scelta Alice 23/12/2026: A, il telefono comanda.
 *
 * La «Scheda anagrafica atleta» in cima è l'UNICA vista del profilo che
 * l'atleta compila sul telefono (Altro › I miei dati, `dettagli.profilo`):
 * Età, Altezza, Esperienza, Obiettivo, Frequenza, Attrezzatura. Sotto non
 * ci sono più doppioni scritti dal PC: sul PC restano solo gli altri dati della cliente
 * veri (Sesso, Cognome, Note Generali) e Peso/LBM in sola lettura.
 *
 * Regole:
 *  - un campo che il profilo non porta resta «—», senza una spiegazione
 *    ripetuta per riga: una nota sola in fondo dice la fonte e la data;
 *  - la riga «Peso di riferimento» (sempre «—» per costruzione) è uscita;
 *  - età e altezza per i calcoli (BMR Overview, Reset/Bulk/Cut, Misure)
 *    vengono dal telefono; il vecchio valore PC vale solo come ripiego
 *    dichiarato se il telefono non le porta, mai in silenzio.
 */

const TRATTINO = "—";

function testoTondo(v) {
  if (v == null || v === "") return null;
  const n = Number(String(v).replace(",", "."));
  return Number.isFinite(n) ? Math.round(n * 10) / 10 : null;
}

function numeroIt(v) {
  const n = testoTondo(v);
  if (n == null) return null;
  return String(n).replace(".", ",");
}

function pulito(v) {
  return v == null ? "" : String(v).trim();
}

/* Le sei righe della scheda, nell'ordine della foto. Nessun motivo per
 * riga: la fonte si dice una volta sola, nella nota in fondo. */
export function righeScheda(profilo) {
  const p = profilo && typeof profilo === "object" ? profilo : null;
  const riga = (chiave, etichetta, valore) => ({ chiave, etichetta, valore: valore || TRATTINO, motivo: null });

  const eta = p ? testoTondo(p.eta) : null;
  const altezza = p ? testoTondo(p.altezza_cm != null ? p.altezza_cm : p.altezza) : null;
  const livello = p ? pulito(p.livello) : "";
  const obiettivo = p ? pulito(p.obiettivo) : "";
  const sedute = p ? testoTondo(p.seduteSettimana) : null;
  const attrezzatura = p ? pulito(p.attrezzatura) : "";

  return [
    riga("eta", "Età", eta == null ? null : (eta + (eta === 1 ? " anno" : " anni"))),
    riga("altezza", "Altezza", altezza == null ? null : (numeroIt(altezza) + " cm")),
    riga("esperienza", "Esperienza", livello || null),
    riga("obiettivo", "Obiettivo", obiettivo || null),
    riga("frequenza", "Frequenza", sedute == null ? null : (numeroIt(sedute) + (sedute === 1 ? " seduta a settimana" : " sedute a settimana"))),
    riga("attrezzatura", "Attrezzatura", attrezzatura || null)
  ];
}

/* Riempie la scheda già in pagina (Dati cliente). Sola lettura. */
export function pittaSchedaAnagrafica(doc, profilo) {
  if (!doc || !doc.querySelector) return { pittato: false, righe: [] };
  const contenitore = doc.querySelector("[data-dc-anagrafica]");
  if (!contenitore) return { pittato: false, righe: [] };
  const righe = righeScheda(profilo);
  let pittate = 0;
  righe.forEach((r) => {
    const riga = contenitore.querySelector('[data-dc-riga="' + r.chiave + '"]');
    if (!riga) return;
    const val = riga.querySelector("[data-dc-val]");
    if (val) {
      val.textContent = r.valore;
      val.classList.toggle("vuoto", r.valore === TRATTINO);
    }
    riga.setAttribute("data-stato", r.valore === TRATTINO ? "vuoto" : "letto");
    pittate += 1;
  });
  const nota = doc.querySelector("[data-dc-anagrafica-nota]");
  if (nota) {
    const data = profilo && profilo.data ? String(profilo.data).split("-").reverse().join("/") : null;
    nota.textContent = profilo
      ? "Dal telefono" + (data ? " · ultimo salvataggio " + data : "")
      : "Dal telefono · profilo non ancora arrivato (Altro › I miei dati)";
  }
  return { pittato: pittate > 0, righe, quante: pittate };
}

/* ---- Il profilo per i calcoli: telefono comanda, PC solo ripiego -------
 * `profiloTelefono` è `dettagli.profilo`; `anagraficaPc` è lo stato letto
 * dal registro PC (sesso scritto dal PC + eventuali vecchi eta/altezza scritti dal
 * PC prima di questa scelta). Il sesso resta scritto dal PC (il
 * telefono non lo chiede in I miei dati): se il profilo telefono lo porta,
 * vale quello. Le fonti si dichiarano, così la pagina può dirle. */
export function profiloPerCalcoli(profiloTelefono, anagraficaPc) {
  const t = profiloTelefono && typeof profiloTelefono === "object" ? profiloTelefono : null;
  const pc = anagraficaPc && typeof anagraficaPc === "object" ? anagraficaPc : {};
  const scegli = (daTelefono, daPc) => {
    const tel = testoTondo(daTelefono);
    if (tel != null) return { valore: tel, fonte: "telefono" };
    const ripiego = testoTondo(daPc);
    if (ripiego != null) return { valore: ripiego, fonte: "PC (ripiego: il telefono non lo porta)" };
    return { valore: null, fonte: null };
  };
  const eta = scegli(t && t.eta, pc.eta);
  const altezza = scegli(t && (t.altezza_cm != null ? t.altezza_cm : t.altezza), pc.altezza);
  const sessoGrezzo = pulito((t && t.sesso) || pc.sesso).toLowerCase();
  const sesso = sessoGrezzo.startsWith("d") ? "d" : (sessoGrezzo.startsWith("u") ? "u" : null);
  const mancanti = [];
  if (altezza.valore == null || altezza.valore < 120 || altezza.valore > 230) mancanti.push("altezza");
  if (eta.valore == null || eta.valore < 12 || eta.valore > 100) mancanti.push("età");
  if (!sesso) mancanti.push("sesso");
  return {
    altezza: mancanti.includes("altezza") ? null : altezza.valore,
    eta: mancanti.includes("età") ? null : eta.valore,
    sesso: sesso,
    confermato: mancanti.length === 0,
    mancanti: mancanti,
    fonti: { eta: eta.fonte, altezza: altezza.fonte, sesso: sesso ? (t && pulito(t.sesso) ? "telefono" : "PC") : null }
  };
}

/* Pubblica il profilo unico dove i calcoli già leggono
 * (`__BDPROFILO_ANAGRAFICA`, letto da Overview BMR e Reset/Bulk/Cut) e
 * l'altezza unica per Misure (`__BDALTEZZA_UNICA`). Chi chiama passa le
 * parti che conosce; le altre restano quelle già note sulla finestra,
 * così telefono e registro possono arrivare in qualsiasi ordine senza
 * coprirsi. Poi avvisa la pagina con lo stesso evento di sempre. */
export function aggiornaProfiloCalcoli(win, parti) {
  if (!win || typeof win !== "object") return null;
  const p = parti && typeof parti === "object" ? parti : {};
  const nota = win.BD_DATI_UNICO && typeof win.BD_DATI_UNICO === "object" ? win.BD_DATI_UNICO : {};
  if (p.profiloTelefono !== undefined) nota.profiloTelefono = p.profiloTelefono;
  if (p.anagraficaPc !== undefined) nota.anagraficaPc = p.anagraficaPc;
  win.BD_DATI_UNICO = nota;
  const profilo = profiloPerCalcoli(nota.profiloTelefono || null, nota.anagraficaPc || {});
  win.__BDPROFILO_ANAGRAFICA = profilo;
  win.__BDALTEZZA_UNICA = profilo.altezza;
  try {
    if (typeof win.dispatchEvent === "function" && typeof win.CustomEvent === "function") {
      win.dispatchEvent(new win.CustomEvent("bd:anagrafica-pronta"));
    }
  } catch (e) { /* i calcoli si ridipingono al prossimo giro */ }
  return profilo;
}

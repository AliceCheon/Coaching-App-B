/* Barbell Diva B — la scheda prossima, dall'ultima fatta davvero.
 *
 * Alice (21/12): «il telefono deve rendersi conto di qual è stata l'ultima
 * scheda che ho fatto e poi di conseguenza partire con quella successiva».
 * La settimana si apre con la A, ma se l'ultima fatta è la A la prossima è
 * la B anche di lunedì: comanda la sequenza delle sedute completate, non il
 * giorno della settimana né una pubblicazione PC rimasta indietro.
 *
 * Forma pura, niente DOM/rete: legge le righe del Logbook già pubblicate sul
 * telefono ({giornoISO, codice, settimana, programmaId, programmaNome}) e
 * restituisce { scheda, settimana, ultima, motivo } oppure null senza schede.
 * Senza sedute del programma si parte dalla prima scheda (la A).
 *
 * 28/12/2026 — anche la settimana segue la sequenza, non il calendario:
 * dopo C di settimana 2 tocca D di settimana 2, anche se lunedì il
 * calendario dice già settimana 3 (a Natale Alice ha fatto tre sedute
 * invece di quattro). La settimana sale solo quando il giro ricomincia
 * (D S2 → A S3). Settimana dell'ultima illeggibile = nessuna inventata.
 */

const testo = (v) => (v == null ? "" : String(v).trim());
const lettera = (v) => (testo(v).toUpperCase().match(/^[A-Z]/) || [""])[0];

export function prossimaScheda(opz) {
  const o = opz && typeof opz === "object" ? opz : {};
  const schede = (Array.isArray(o.schede) && o.schede.length ? o.schede : ["A", "B", "C", "D"])
    .map(lettera).filter(Boolean);
  const uniche = [...new Set(schede)];
  if (!uniche.length) return null;
  const programma = o.programma && typeof o.programma === "object" ? o.programma : {};
  const progId = testo(programma.id || programma.programmaId);
  const progNome = testo(programma.nome || programma.programmaNome).toLowerCase();
  const inizio = testo(programma.inizio).slice(0, 10);
  const oggi = testo(o.oggi).slice(0, 10) || new Date().toISOString().slice(0, 10);

  const delProgramma = (s) => {
    const suoId = testo(s.programmaId || s.programId);
    const suoNome = testo(s.programmaNome || s.programName).toLowerCase();
    if (progId && suoId) return suoId === progId;
    if (progNome && suoNome && suoNome !== "programma non registrato") return suoNome === progNome;
    /* Senza identità leggibile vale il periodo del programma: una seduta
     * dentro le sue date è sua, una di un blocco vecchio no. */
    if (inizio) return s.giornoISO >= inizio;
    return true;
  };

  const fatte = (Array.isArray(o.sedute) ? o.sedute : [])
    .map((s) => {
      if (!s || typeof s !== "object") return null;
      const giornoISO = testo(s.giornoISO || s.data || s.dateInput || s.date || s.giorno).slice(0, 10);
      const codice = lettera(s.codice || s.sessionCode || s.sc || s.scheda);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(giornoISO) || giornoISO > oggi) return null;
      if (!codice || uniche.indexOf(codice) < 0) return null;
      const stato = testo(s.status || s.stato).toLowerCase();
      if (["draft", "bozza", "planned", "programmata", "cancelled", "canceled", "annullata"].indexOf(stato) >= 0) return null;
      if (s.deletedAt || s.cancellataIl) return null;
      const riga = Object.assign({}, s, { giornoISO, codice });
      return delProgramma(riga) ? riga : null;
    })
    .filter(Boolean)
    .sort((a, b) => a.giornoISO.localeCompare(b.giornoISO) ||
      (Number(a.settimana) || 0) - (Number(b.settimana) || 0) ||
      testo(a.completataIl).localeCompare(testo(b.completataIl)));

  if (!fatte.length) {
    return { scheda: uniche[0], settimana: null, ultima: null, motivo: "nessuna seduta di questo programma: si parte dalla " + uniche[0] };
  }
  const ultima = fatte[fatte.length - 1];
  const indiceUltima = uniche.indexOf(ultima.codice);
  const prossima = uniche[(indiceUltima + 1) % uniche.length];
  const settimanaUltima = Number(ultima.settimana);
  const totale = Number(o.settimane || programma.settimane);
  let settimana = null;
  if (Number.isInteger(settimanaUltima) && settimanaUltima >= 1) {
    settimana = indiceUltima === uniche.length - 1 ? settimanaUltima + 1 : settimanaUltima;
    if (Number.isInteger(totale) && totale >= 1 && settimana > totale) settimana = null;
  }
  return {
    scheda: prossima,
    settimana,
    ultima: { codice: ultima.codice, giornoISO: ultima.giornoISO, settimana: Number.isInteger(settimanaUltima) && settimanaUltima >= 1 ? settimanaUltima : null },
    motivo: "ultima fatta " + ultima.codice + " il " + ultima.giornoISO + ": tocca alla " + prossima +
      (settimana ? " settimana " + settimana : "")
  };
}

/* Barbell Diva B — bozza della seduta: quando si riprende da sola.
 *
 * Perché esiste (22/12/2026, Alice): con il telefono chiuso la seduta gira sullo
 * schermo esterno Samsung; all'apertura la WebView si ricrea, la pagina si
 * ricarica e la seduta in memoria sparisce — «mi tocca riscrivere tutto da capo».
 * La bozza c'era già (v2.17: localStorage a ogni scrittura), ma si ripristinava
 * solo entrando nella Live a mano: dopo una ricarica l'app riparte dalla casa e
 * nessuno la riprendeva.
 *
 * Qui stanno le due regole, pure e verificabili senza browser:
 *  - si riprende SOLO una bozza di oggi, con dentro qualcosa, e lasciata mentre
 *    la seduta era in corso (`inCorso`): chi è uscito apposta scegliendo «salva
 *    bozza ed esci» non se la ritrova aperta da sola;
 *  - se la bozza è di un altro giorno non si riprende niente: una seduta di ieri
 *    non è quella di oggi, e i numeri non si mescolano.
 */

/* Quante serie e quante note ci sono nella bozza (per la frase e per capire se
 * vale la pena riprenderla).
 *
 * La forma vera dello snapshot (mobile/sessione.js `snapshot()`) è
 * `esercizi[].righe[]` con { kg, rip, rpe, rir, fatto }: si contano le righe
 * SCRITTE o spuntate, non i segnaposto vuoti della scheda. Prima si contava
 * `e.serie`, che nello snapshot non esiste: una bozza con 30×12 segnato e
 * nessuna nota risultava «vuota» e non si riprendeva (24/12/2026).
 * `e.serie` (array o numero) resta letto per le bozze vecchie. */
function rigaScritta(r) {
  if (!r || typeof r !== "object") return false;
  if (r.fatto === true) return true;
  return [r.kg, r.rip, r.reps, r.rpe, r.rir].some((v) => String(v == null ? "" : v).trim() !== "");
}

export function contoBozza(bozza) {
  const esercizi = bozza && bozza.snapshot && Array.isArray(bozza.snapshot.esercizi) ? bozza.snapshot.esercizi : [];
  let serie = 0;
  let note = 0;
  esercizi.forEach((e) => {
    if (!e || typeof e !== "object") return;
    if (Array.isArray(e.righe)) serie += e.righe.filter(rigaScritta).length;
    else if (Array.isArray(e.serie)) serie += e.serie.filter((r) => typeof r !== "object" || r == null || rigaScritta(r)).length;
    else if (Number(e.serie) > 0) serie += Number(e.serie);
    if (String(e.nota || "").trim()) note += 1;
  });
  return { serie: serie, note: note, esercizi: esercizi.length };
}

/* Una bozza piena di oggi non si sovrascrive con una vuota (24/12/2026):
 * all'apertura del Flip la pagina si ricarica, la sessione in memoria è
 * vuota e il primo autosalvataggio (resize/blur) cancellava serie e note
 * salvate dalla cover. La nuova vince solo se porta qualcosa, o se la
 * vecchia non è di oggi / è vuota anche lei. */
export function deveSovrascrivereBozza(nuova, vecchia, oggi) {
  const cNuova = contoBozza(nuova);
  if (cNuova.serie > 0 || cNuova.note > 0) return true;
  if (!vecchia || typeof vecchia !== "object") return true;
  if (oggi && String(vecchia.giorno || "") !== String(oggi)) return true;
  const cVecchia = contoBozza(vecchia);
  return !(cVecchia.serie > 0 || cVecchia.note > 0);
}

/* Si riprende o no. `oggi` è la data locale in formato AAAA-MM-GG. */
export function bozzaValidaPerRipresa(bozza, oggi) {
  if (!bozza || typeof bozza !== "object") return { ok: false, motivo: "nessuna bozza" };
  if (!oggi || String(bozza.giorno || "") !== String(oggi)) return { ok: false, motivo: "bozza di un altro giorno" };
  if (bozza.inCorso !== true) return { ok: false, motivo: "bozza lasciata apposta" };
  const c = contoBozza(bozza);
  if (!c.serie && !c.note) return { ok: false, motivo: "bozza vuota" };
  return { ok: true, motivo: "seduta in corso", conto: c };
}

/* La frase da mostrare: «2 serie e 1 nota · scheda B · S2». */
export function etichettaBozza(bozza) {
  const c = contoBozza(bozza);
  const pezzi = [];
  if (c.serie) pezzi.push(c.serie + (c.serie === 1 ? " serie" : " serie"));
  if (c.note) pezzi.push(c.note + (c.note === 1 ? " nota" : " note"));
  const testa = pezzi.length ? pezzi.join(" e ") : "seduta iniziata";
  const scheda = bozza && bozza.scheda ? "scheda " + String(bozza.scheda) : "";
  const settimana = bozza && Number(bozza.settimana) > 0 ? "S" + Number(bozza.settimana) : "";
  return [testa, scheda, settimana].filter(Boolean).join(" \u00b7 ");
}

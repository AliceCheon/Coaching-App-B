/* Barbell Diva B — la «Scheda anagrafica atleta» della foto 02 (passo 115).
 *
 * La carta sta in cima a Dati cliente: sette righe a icona — Età, Altezza,
 * Peso di riferimento, Esperienza, Obiettivo, Frequenza, Attrezzatura —
 * lette dal profilo che il telefono salva in Altro › I miei dati
 * (`dettagli.profilo`: eta, altezza_cm, livello, obiettivo, seduteSettimana,
 * attrezzatura, peso_kg).
 *
 * Regole di sempre:
 *  - un campo che il profilo non porta resta «—» e dice perché;
 *  - «peso di riferimento» non è un campo del profilo: il peso che c'è
 *    (peso_kg) è quello di partenza dichiarato, e la riga lo dichiara invece
 *    di spacciarlo per riferimento (la scelta è in attesa della risposta di
 *    Alice, insieme a nomi delle fasi e 7/4 pieghe);
 *  - nessun valore si inventa: il profilo arriva solo dal telefono, in sola
 *    lettura.
 */

const TRATTINO = "\u2014";

function testoTondo(v) {
  if (v == null || v === "") return null;
  const n = Number(v);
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

/* Le sette righe della scheda, nell'ordine della foto. */
export function righeScheda(profilo) {
  const p = profilo && typeof profilo === "object" ? profilo : null;
  const mancaProfilo = "profilo del telefono non ancora arrivato (Altro \u203a I miei dati)";
  const riga = (chiave, etichetta, valore, motivo) => ({ chiave, etichetta, valore: valore || TRATTINO, motivo: valore ? null : (motivo || mancaProfilo) });

  const eta = p ? testoTondo(p.eta) : null;
  const altezza = p ? testoTondo(p.altezza_cm) : null;
  const peso = p ? testoTondo(p.peso_kg) : null;
  const livello = p ? pulito(p.livello) : "";
  const obiettivo = p ? pulito(p.obiettivo) : "";
  const sedute = p ? testoTondo(p.seduteSettimana) : null;
  const attrezzatura = p ? pulito(p.attrezzatura) : "";

  return [
    riga("eta", "Et\u00e0", eta == null ? null : (eta + (eta === 1 ? " anno" : " anni")),
      p ? "et\u00e0 non compilata in I miei dati" : mancaProfilo),
    riga("altezza", "Altezza", altezza == null ? null : (numeroIt(altezza) + " cm"),
      p ? "altezza non compilata in I miei dati" : mancaProfilo),
    riga("pesoRiferimento", "Peso di riferimento", null,
      p
        ? (peso == null
          ? "nessun campo \u00abpeso di riferimento\u00bb nel profilo"
          : "nessun campo \u00abpeso di riferimento\u00bb: in I miei dati c'\u00e8 il peso di partenza (" + numeroIt(peso) + " kg), che non \u00e8 un riferimento")
        : mancaProfilo),
    riga("esperienza", "Esperienza", livello || null,
      p ? "esperienza non scelta in I miei dati" : mancaProfilo),
    riga("obiettivo", "Obiettivo", obiettivo || null,
      p ? "obiettivo non scelto in I miei dati" : mancaProfilo),
    riga("frequenza", "Frequenza", sedute == null ? null : (numeroIt(sedute) + (sedute === 1 ? " seduta a settimana" : " sedute a settimana")),
      p ? "sedute a settimana non compilate in I miei dati" : mancaProfilo),
    riga("attrezzatura", "Attrezzatura", attrezzatura || null,
      p ? "attrezzatura non compilata in I miei dati" : mancaProfilo)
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
    const motivo = riga.querySelector("[data-dc-motivo]");
    if (val) {
      val.textContent = r.valore;
      val.classList.toggle("vuoto", r.valore === TRATTINO);
    }
    if (motivo) motivo.textContent = r.motivo || "";
    riga.setAttribute("data-stato", r.valore === TRATTINO ? "vuoto" : "letto");
    pittate += 1;
  });
  const nota = doc.querySelector("[data-dc-anagrafica-nota]");
  if (nota) {
    const data = profilo && profilo.data ? String(profilo.data).split("-").reverse().join("/") : null;
    nota.textContent = profilo
      ? "Dal profilo del telefono (Altro \u203a I miei dati)" + (data ? " \u00b7 ultimo salvataggio " + data : "") + ". Dove c'\u00e8 il trattino il profilo non porta quel campo, e la riga dice perch\u00e9."
      : "Il profilo del telefono non \u00e8 ancora arrivato: si compila in Altro \u203a I miei dati e arriva qui da solo. Finch\u00e9 non arriva, i campi restano un trattino.";
  }
  return { pittato: pittate > 0, righe, quante: pittate };
}

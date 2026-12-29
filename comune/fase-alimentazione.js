/* Barbell Diva B — le tre fasi di Alimentazione (v2.25).
 *
 * Elenco delle fasi di Alimentazione: dalla v2.86 (Alice, 29/12/2026) sono
 * cinque — cut (Definizione −20% sul TDEE), mant (Mantenimento), bulk
 * (Crescita +10%), refeed (giorno di ricarica) e mini-cut (taglio breve).
 * «Reset / Bulk / Cut» è il nome della tab sul PC, non una fase.
 * La fase del programma (Bulk/Cut/Recomp/Mantenimento) è un'altra cosa e
 * resta dov'è.
 *
 * La scelta vive in `dettagli.faseAlimentazione` del documento del giorno:
 * campo separato da `dettagli.alimentazione`, così salvare la fase non
 * tocca kcal/macro/pasti/target e viceversa (merge per campo, stesso
 * giorno aggiornato, mai doppioni). L'ultima scelta vince e torna al
 * telefono dentro i numeri pubblicati dal PC. */

export const FASI_ALIMENTAZIONE = Object.freeze([
  Object.freeze({ k: "cut", nome: "Definizione", breve: "definizione −20%", desc: "−20% sul TDEE: il taglio che si tiene per settimane senza crollare." }),
  Object.freeze({ k: "mant", nome: "Mantenimento", breve: "mantenimento", desc: "Il fabbisogno: quello che mangi quando non vuoi muoverti di peso." }),
  Object.freeze({ k: "bulk", nome: "Crescita", breve: "crescita +10%", desc: "+10% sul TDEE: quanto basta a salire senza portarsi dietro troppa ciccia." }),
  Object.freeze({ k: "refeed", nome: "Refeed", breve: "refeed · ricarica", desc: "Giorno di ricarica: più carboidrati per un giorno, poi si rientra nel piano." }),
  Object.freeze({ k: "mini-cut", nome: "Mini cut", breve: "mini cut · taglio breve", desc: "Taglio breve e deciso: poche settimane, poi si torna indietro." })
]);

export function faseDaChiave(k) {
  const chiave = String(k == null ? "" : k).trim().toLowerCase();
  return FASI_ALIMENTAZIONE.filter((f) => f.k === chiave || f.nome.toLowerCase() === chiave)[0] || null;
}

/* Un valore salvato (telefono o cloud) diventa una fase leggibile o null:
 * chiave fuori elenco = non registrata, mai indovinata. */
export function validaFaseAlimentazione(v) {
  if (!v || typeof v !== "object") return null;
  const fase = faseDaChiave(v.k || v.chiave || v.nome || v.fase);
  if (!fase) return null;
  const data = /^\d{4}-\d{2}-\d{2}$/.test(String(v.data || "")) ? String(v.data) : null;
  return {
    k: fase.k,
    nome: fase.nome,
    breve: fase.breve,
    data,
    fonte: String(v.fonte || "telefono, scelta a mano")
  };
}

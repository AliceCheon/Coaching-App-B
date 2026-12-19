/* Barbell Diva B — le tre fasi di Alimentazione (v2.25).
 *
 * Elenco ESATTO della tab PC «Reset / Bulk / Cut» (desktop/index.html,
 * «Le tre fasi»): Definizione −20% sul TDEE, Mantenimento (il fabbisogno),
 * Crescita +10% sul TDEE. Nessuna fase inventata: niente mini-cut, peak o
 * reset come fasi — «Reset / Bulk / Cut» è il nome della tab, non una fase.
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
  Object.freeze({ k: "bulk", nome: "Crescita", breve: "crescita +10%", desc: "+10% sul TDEE: quanto basta a salire senza portarsi dietro troppa ciccia." })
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

/* comune/colori-riga.js — i colori delle righe esercizio (v2.85, Alice 29/12/2026).
 *
 * Il pennellino accanto alle tecniche di intensità apre questa tavolozza e
 * scrive il colore sull'esercizio (campo `colore`). La tinta a schermo sta in
 * desktop/index.html (blocco «colori-righe-schede»): qui solo gli id e i nomi.
 */
export const COLORI_RIGA = Object.freeze([
  Object.freeze({ id: "rosa", nome: "Rosa", tinta: "#ff2d95" }),
  Object.freeze({ id: "viola", nome: "Viola", tinta: "#a855f7" }),
  Object.freeze({ id: "azzurro", nome: "Azzurro", tinta: "#38bdf8" }),
  Object.freeze({ id: "verde", nome: "Verde", tinta: "#34d399" }),
  Object.freeze({ id: "giallo", nome: "Giallo", tinta: "#facc15" }),
  Object.freeze({ id: "arancio", nome: "Arancio", tinta: "#fb923c" }),
  Object.freeze({ id: "corallo", nome: "Corallo", tinta: "#ff5a5f" }),
  Object.freeze({ id: "lilla", nome: "Lilla", tinta: "#c9a7ff" })
]);

/* L'id valido, o stringa vuota (= nessun colore / colore sconosciuto). */
export function coloreRigaValido(id) {
  const v = String(id == null ? "" : id).trim().toLowerCase();
  return COLORI_RIGA.some((c) => c.id === v) ? v : "";
}

export function nomeColoreRiga(id) {
  const v = coloreRigaValido(id);
  const c = COLORI_RIGA.filter((x) => x.id === v)[0];
  return c ? c.nome : "";
}

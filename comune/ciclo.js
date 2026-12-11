/* Barbell Diva B — il ciclo mestruale come stato vero (passo 97).
 *
 * Alice: «il ciclo fallo partire oggi, primo giorno, 11 dicembre 2026. e poi
 * da oggi se lo calcola da solo le varie fasi ecc. però mi dai la possibilità
 * di aggiustarlo caso mai mi arriva prima/dopo».
 *
 * Qui vive la REGOLA, in un posto solo: la durata dichiarata e le fasi. Il
 * telefono salva la data d'inizio (`dettagli.ciclo` nel documento del giorno,
 * lo stesso ponte del check-in); il telefono e il PC ricalcolano giorno e fase
 * da qui, quindi le due pagine non possono dire cose diverse e cambiare le fasi
 * non vuol dire toccare le pagine.
 *
 * Regola di sempre: se la data non c'è, giorno e fase restano null — non si
 * inventa un giorno «21» né una fase «luteale». Se il giorno supera la durata
 * dichiarata, la fase non si calcola: il ciclo può essere arrivato prima o
 * dopo, e lo dice la persona aggiornando la data.
 *
 * Funzioni PURE: nessun DOM, nessuna rete, nessuna scrittura. Guardia 02:
 * niente `new Map` e niente `new Set` (oggetti semplici e array).
 */

/* La durata di partenza: una regola dichiarata, non un dato misurato. */
export const DURATA_PREDEFINITA = 28;
/* Sotto 21 e sopra 45 giorni non è «un ciclo un po' lungo»: è un dato da
 * guardare con calma, quindi la regola lo rifiuta invece di calcolarci sopra. */
export const DURATA_MIN = 21;
export const DURATA_MAX = 45;

/* Le fasi, dentro un ciclo di `DURATA_PREDEFINITA` giorni.
 * L'ultima (`a: null`) arriva fino alla durata dichiarata: se la durata
 * cambia, si allunga o si accorcia solo la fase luteale, le altre restano
 * dove sono. È l'unico posto in cui queste quattro righe vanno scritte. */
export const FASI = Object.freeze([
  Object.freeze({ chiave: "mestruale", nome: "Mestruale", da: 1, a: 5 }),
  Object.freeze({ chiave: "follicolare", nome: "Follicolare", da: 6, a: 13 }),
  Object.freeze({ chiave: "ovulazione", nome: "Ovulazione", da: 14, a: 14 }),
  Object.freeze({ chiave: "luteale", nome: "Luteale", da: 15, a: null })
]);

export const MOTIVO_CICLO = "ciclo non registrato";

const MESI = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];

/* «2026-12-11» → il numero di millisecondi UTC di quel giorno di calendario.
 * null se non è una data scritta bene (31 febbraio compreso). */
function mezzanotteUTC(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso == null ? "" : iso));
  if (!m) return null;
  const anno = Number(m[1]);
  const mese = Number(m[2]);
  const giorno = Number(m[3]);
  if (mese < 1 || mese > 12 || giorno < 1 || giorno > 31) return null;
  const t = Date.UTC(anno, mese - 1, giorno);
  const d = new Date(t);
  /* 2026-02-31 diventa il 3 marzo: non è la data scritta, quindi non vale. */
  if (d.getUTCFullYear() !== anno || d.getUTCMonth() !== mese - 1 || d.getUTCDate() !== giorno) return null;
  return t;
}

export function dataValida(iso) {
  return mezzanotteUTC(iso) != null;
}

/* La durata scritta: un numero intero nella forchetta, altrimenti null. */
export function durataValida(v) {
  if (v == null || v === "") return DURATA_PREDEFINITA;
  const n = Number(v);
  if (!Number.isFinite(n)) return null;
  const g = Math.round(n);
  if (g < DURATA_MIN || g > DURATA_MAX) return null;
  return g;
}

/* Il valore che si trova scritto (`dettagli.ciclo` sul cloud, `bd.ciclo.v1` sul
 * telefono) ripulito a `{inizio, durata}`: le forme vecchie `{ultima}` e
 * `{data}` valgono come `inizio`. Un valore illeggibile non diventa un giorno
 * inventato: si scarta (null). */
export function normalizza(v) {
  if (!v || typeof v !== "object") return null;
  const grezzo = v.inizio != null ? v.inizio : (v.ultima != null ? v.ultima : v.data);
  if (!dataValida(grezzo)) return null;
  const durata = durataValida(v.durata);
  return { inizio: String(grezzo), durata: durata == null ? DURATA_PREDEFINITA : durata };
}

/* Quanti giorni sono passati dal primo giorno, con oggi compreso:
 * lo stesso giorno vale 1. Prima della data d'inizio non c'è un giorno 0. */
export function giornoDiCiclo(inizio, oggi) {
  const a = mezzanotteUTC(inizio);
  const b = mezzanotteUTC(oggi);
  if (a == null || b == null) return null;
  const differenza = Math.round((b - a) / 86400000);
  return { giorno: differenza + 1, prima: differenza < 0 };
}

/* La fase di un giorno, sulla durata dichiarata. Fuori dal ciclo: null. */
export function faseDi(giorno, durata) {
  const d = durataValida(durata);
  const g = Number(giorno);
  if (d == null || !Number.isFinite(g) || g < 1 || g > d) return null;
  for (let i = 0; i < FASI.length; i += 1) {
    const f = FASI[i];
    const fine = f.a == null ? d : f.a;
    if (g >= f.da && g <= fine) return f;
  }
  return null;
}

/* L'indice della fase dentro FASI (per accendere il pezzetto giusto della
 * barra), oppure -1 quando non c'è una fase in corso. */
export function indiceFase(stato) {
  if (!stato || !stato.fase || !stato.fase.chiave) return -1;
  for (let i = 0; i < FASI.length; i += 1) {
    if (FASI[i].chiave === stato.fase.chiave) return i;
  }
  return -1;
}

/* Lo stato del ciclo per una persona: data d'inizio, durata dichiarata,
 * giorno di oggi e fase. `oggi` è la data del dispositivo (AAAA-MM-GG). */
export function statoCiclo(opz) {
  const o = opz || {};
  const durata = durataValida(o.durata);
  const durataBuona = durata == null ? DURATA_PREDEFINITA : durata;
  if (!dataValida(o.inizio)) {
    return { registrato: false, motivo: MOTIVO_CICLO, inizio: null, durata: durataBuona, giorno: null, fase: null, oltre: false, prima: false };
  }
  const conto = giornoDiCiclo(o.inizio, o.oggi);
  if (!conto) {
    return { registrato: false, motivo: MOTIVO_CICLO, inizio: null, durata: durataBuona, giorno: null, fase: null, oltre: false, prima: false };
  }
  if (conto.prima) {
    /* Una data nel futuro non è un giorno 0: il ciclo non è ancora cominciato. */
    return { registrato: true, inizio: String(o.inizio), durata: durataBuona, giorno: null, fase: null, oltre: false, prima: true };
  }
  const oltre = conto.giorno > durataBuona;
  return {
    registrato: true,
    inizio: String(o.inizio),
    durata: durataBuona,
    giorno: conto.giorno,
    /* Oltre la durata dichiarata la fase NON si inventa: potrebbe essere un
     * ciclo arrivato in anticipo o in ritardo, e lo sa solo chi lo vive. */
    fase: oltre ? null : faseDi(conto.giorno, durataBuona),
    oltre: oltre,
    prima: false
  };
}

/* «11 dic». */
export function dataBreve(iso) {
  const t = mezzanotteUTC(iso);
  if (t == null) return "—";
  const d = new Date(t);
  return d.getUTCDate() + " " + MESI[d.getUTCMonth()];
}

/* «11/12/2026»: la data intera, per le righe di esito. */
export function dataEstesa(iso) {
  const t = mezzanotteUTC(iso);
  if (t == null) return "—";
  const d = new Date(t);
  const due = (n) => (n < 10 ? "0" : "") + n;
  return due(d.getUTCDate()) + "/" + due(d.getUTCMonth() + 1) + "/" + d.getUTCFullYear();
}

/* «Fase luteale»: come si legge sulla card, mai «Fase undefined». */
export function etichettaFase(stato) {
  if (!stato || !stato.fase || !stato.fase.nome) return "";
  return "Fase " + String(stato.fase.nome).toLowerCase();
}

/* La frase della card, la stessa sul telefono e sul PC.
 * Senza data: dice che manca, non un giorno; oltre la durata: dice che è ora
 * di aggiornare il primo giorno; con la data: giorno, durata e primo giorno. */
export function testoCiclo(stato) {
  if (!stato || !stato.registrato) return "Nessuna data d'inizio: giorno e fase non si calcolano.";
  if (stato.prima) {
    return "La data d'inizio è nel futuro (" + dataBreve(stato.inizio) + "): il ciclo parte quel giorno.";
  }
  if (stato.oltre) {
    return "Giorno " + stato.giorno + ", oltre i " + stato.durata + " giorni dichiarati: aggiorna il primo giorno quando arriva.";
  }
  return "Giorno " + stato.giorno + " di " + stato.durata + " · primo giorno " + dataBreve(stato.inizio);
}

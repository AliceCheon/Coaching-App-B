/* Barbell Diva B — lo storico dei mesi scorsi di Alice, così com'è nel suo
 * file (passo 126).
 *
 * Da dove viene: «CLICK DIET 2.5 io.xlsm», foglio «Dati». Le colonne F–K hanno
 * una data vera nella riga 3 — 13/03, 05/05, 12/06, 11/07, 27/10, 02/12/2026 —
 * e una riga per misura: peso (riga 4), le dodici circonferenze (righe 5–16),
 * le sette pliche del suo plicometro (righe 27–33, che nel foglio sono già la
 * media delle tre prese). Le colonne oltre la K sono formule che valgono 0 sul
 * vuoto: NON sono misure, e infatti qui non ci sono.
 *
 * Cosa NON c'è dentro, e perché:
 *  - le pliche del 27/10: è l'ultima plicometria con dei valori e Alice ha
 *    detto di non essere sicura di quella («al massimo le pliche prendile,
 *    tranne le ultime»). Il 02/12 nel file non ha nessuna plica compilata:
 *    del peso e delle misure di quel giorno sì, delle pliche no.
 *  - il blocco «1ª/2ª/3ª/Media» delle righe 27–34 (colonne B–E): è il residuo
 *    di una singola sessione, senza data. Una misura senza data non entra.
 *  - glutei, radice coscia DX/SX: nel suo foglio non ci sono.
 *
 * Unità come le scrive l'app: kg, cm, mm. I decimali sono con la virgola
 * (è un CSV all'italiana, separatore «;»).
 *
 * Si legge con `leggiCsv` di mobile/import-storico.js; il file è lo stesso che
 * si può scegliere a mano dalla card «Storico dei mesi scorsi».
 */

export const STORICO_INCLUSO = [
  "data;peso;collo;spalle;torace;braccio_rilassato;braccio_contratto;avambraccio;polso;vita;fianchi;coscia;caviglia;polpaccio;plica_pettorale;plica_ascellare;plica_tricipite;plica_sottoscapolare;plica_soprailiaca;plica_addome;plica_coscia",
  "2026-03-13;68,0;33,0;43,0;87,0;30,0;32,0;24,0;15,0;78,0;105,0;62,0;22,0;37,0;10,7;6,3;16,7;13,7;5,3;8,3;17,3",
  "2026-05-05;67,4;34,0;46,0;93,0;31,0;32,0;24,0;15,5;80,0;105,0;60,0;22,0;37,0;8,0;7,3;10,7;9,3;2,7;7,7;9,3",
  "2026-06-12;66,4;33,0;46,0;87,0;31,0;32,0;24,0;15,0;76,0;103,0;55,0;22,0;36,0;7,3;8,0;14,0;10,7;8,0;8,7;10,7",
  "2026-07-11;66,0;35,0;46,0;99,0;31,0;32,0;25,0;16,0;75,0;103,0;60,0;22,0;37,0;6,0;7,0;12,0;6,0;4,0;6,0;8,7",
  "2026-10-27;67,7;35,0;47,0;90,0;31,0;32,0;24,0;14,0;76,0;101,0;61,0;23,0;38,0;;;;;;;",
  "2026-12-02;64,2;35,0;53,0;89,0;31,0;32,5;24,0;14,0;76,0;104,0;64,0;23,0;39,0;;;;;;;",
].join("\n");

export const ORIGINE = "CLICK DIET 2.5 io.xlsm · foglio Dati";
export const ESCLUSO = "pliche del 27/10 (ultima plicometria con valori) e pliche del 02/12 (non compilate nel file)";

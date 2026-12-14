/* Barbell Diva B — le fasce di volume, in un posto solo.
 *
 * Alice, 14/12: «magari anzichè farli spenti si possono colorare di un altro
 * colore i gruppi muscolari che hanno meno volume, facciamo rosa quelli che
 * hanno più volume, verdi chi sta nel mezzo e giallini chi ne ha di meno».
 *
 * Tre fasce, una soglia sola (+5% sopra, −5% sotto, in mezzo «in linea»),
 * dichiarata qui e letta da chiunque disegni: la tabella, la figura, il
 * pannello di un distretto. I colori sono i nostri token (`--pink`, `--verde`,
 * `--giallo`): qui c'e' il nome del token, non un colore scritto a mano.
 */

/* Quanto un distretto deve stare sopra o sotto la media per uscire dalla
 * fascia di mezzo: cinque punti, la stessa soglia che la pagina dichiara. */
export const SOGLIA = 5;

/* La scala della barra: da −30% a +30%, oltre il numero accanto dice il resto. */
export const SCALA = 30;

/* Le tre fasce, nell'ordine in cui si leggono. `chiave` e' la classe che le
 * pagine usano da sempre (pos / zero / neg), `banda` e' il nome che usano la
 * figura e il pannello, `parola` e' come si dice in pagina. */
export const FASCE = Object.freeze([
  Object.freeze({ chiave: "pos", banda: "sopra", parola: "spinge", token: "--pink" }),
  Object.freeze({ chiave: "zero", banda: "linea", parola: "in linea", token: "--verde" }),
  Object.freeze({ chiave: "neg", banda: "sotto", parola: "indietro", token: "--giallo" })
]);

/* La fascia di un indice: sopra la soglia, sotto la soglia, in mezzo. Senza
 * indice (nessuna serie) non si inventa: resta «in linea» come prima. */
export function fasciaDi(indice) {
  const n = Number(indice);
  if (!Number.isFinite(n)) return "zero";
  if (n >= SOGLIA) return "pos";
  if (n <= -SOGLIA) return "neg";
  return "zero";
}

export function fascia(chiave) {
  const c = String(chiave == null ? "" : chiave);
  return FASCE.find((f) => f.chiave === c) || FASCE[1];
}

/* Il nome della banda per la figura e il pannello: «sopra» | «linea» | «sotto». */
export function bandaDi(indice) {
  return fascia(fasciaDi(indice)).banda;
}

/* Le parole della tabella: «spinge» / «in linea» / «indietro». */
export function testoFascia(chiave) {
  return fascia(chiave).parola;
}

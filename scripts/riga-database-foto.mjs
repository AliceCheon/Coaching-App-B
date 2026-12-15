/* Barbell Diva B — le righe del Database esercizi nella forma della foto 11.
 *
 * PASSO 106 (15/12/2026). La tabella del Database mostrava cinque colonne nate
 * dal v31: Esercizio · Dist · BS · Overlap · TUT/REC. La foto ne chiede sei:
 * CODICE · NOME ESERCIZIO · GRUPPO MUSCOLARE · ATTREZZO · SERIE · ULTIMO
 * CARICO, e le due colonne che escono (BS e TUT/REC) non si perdono: i loro
 * valori passano negli attributi `data-bs` e `data-tut` della riga, e il
 * pannello che si apre cliccando la riga li scrive. La sovrapposizione era già
 * nel pannello («Sinergico: …»), quindi non si perde niente.
 *
 * Perché uno script e non un ritaglio a mano: le righe sono 551 (176 scritte
 * nel corpo e 375 nel blocco `#db-aggiunte`) e devono restare identiche al
 * catalogo. Lo script si può rilanciare: sulle righe già fatte non fa niente.
 *
 * Uso: node scripts/riga-database-foto.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const file = join(radice, "desktop", "index.html");
const html = readFileSync(file, "utf8");

const decodifica = (t) => String(t)
  .replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&")
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const perAttributo = (t) => String(t).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const perTesto = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const RIGA = /<tr class="riga"((?:[^>"]|"[^"]*")*)>([\s\S]*?)<\/tr>/g;

let fatte = 0;
let saltate = 0;

const dopo = html.replace(RIGA, (tutto, attributi, dentro) => {
  /* Già nella forma nuova: niente da fare. */
  if (/<td class="cod">/.test(dentro)) { saltate += 1; return tutto; }
  const celle = [...dentro.matchAll(/<td([^>]*)>([\s\S]*?)<\/td>/g)];
  if (celle.length !== 5) { saltate += 1; return tutto; }
  const [, , nm] = celle[0];
  const [, , dist] = celle[1];
  const [, , bs] = celle[2];
  const [, , tut] = celle[4];
  const nome = decodifica(String(nm).replace(/<span>[\s\S]*?<\/span>/g, "")).trim();
  const gruppo = decodifica(String(dist).replace(/<[^>]+>/g, "")).trim();
  if (!nome || !gruppo) { saltate += 1; return tutto; }
  const bsTesto = decodifica(String(bs).replace(/<[^>]+>/g, "")).trim();
  const tutTesto = decodifica(String(tut).replace(/<[^>]+>/g, "")).trim();
  const conBs = /data-bs="/.test(attributi) ? attributi : attributi + ' data-bs="' + perAttributo(bsTesto) + '"';
  const conTut = /data-tut="/.test(conBs) ? conBs : conBs + ' data-tut="' + perAttributo(tutTesto) + '"';
  fatte += 1;
  return '<tr class="riga"' + conTut + ">"
    + '<td class="cod"></td>'
    + '<td class="nm">' + perTesto(nome) + "</td>"
    + '<td class="dist"><span class="db-dist">' + perTesto(gruppo) + "</span></td>"
    + '<td class="attr"></td>'
    + '<td class="num serie">\u2014</td>'
    + '<td class="num carico">\u2014</td>'
    + "</tr>";
});

writeFileSync(file, dopo);
console.log("righe rifatte:", fatte, "· già a posto o non lette:", saltate);

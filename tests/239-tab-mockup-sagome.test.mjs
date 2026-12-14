/* tests/239-tab-mockup-sagome.test.mjs — passo 99 (14/12/2026)
 *
 * Alice, 14/12: «le tab che mi piacciono devono avere la struttura delle foto
 * del mockup», con i nostri colori e i nostri font. Prima tab: Specializzazione.
 *
 * Cosa deve restare vero, e che qui si controlla:
 *  - le sagome sono i ritagli della foto, e i numeri nel modulo sono quelli
 *    che lo script ha scritto (`comune/sagoma/indice.json`): se divergono, i
 *    muscoli scivolano fuori dal corpo;
 *  - ogni pezzo che il modulo nomina esiste davvero in `comune/sagoma/`;
 *  - l'indice e' la differenza dalla media, in percentuale, e le fasce hanno
 *    una soglia sola (5 punti) che non si muove di nascosto;
 *  - la barra parte dallo zero e si ferma a ±30%: oltre, il numero accanto
 *    dice il resto;
 *  - i colori delle sagome sono i nostri due token, non due colori nuovi;
 *  - dove il distretto non ha forma, la pagina non accende un muscolo a caso:
 *    lo dice.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM } from "jsdom";

import {
  PEZZI, FORME, SENZA_FORMA, FASCE_CORPO, haForma, sagoma, figura, accendi, icona, distrettiConForma
} from "../comune/sagoma-corpo.js";
import { indiciSpecializzazione } from "../comune/vista-specializzazione.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const pagina = readFileSync(join(radice, "desktop", "index.html"), "utf8");

const documento = () => new JSDOM("<!doctype html><body></body>").window.document;
const leggi = (percorso) => JSON.parse(readFileSync(join(radice, percorso), "utf8"));

/* 239.1 — i numeri del modulo sono quelli che lo script ha misurato. */
test("239.1 le sagome hanno la misura della foto, non una inventata", () => {
  const indice = leggi("comune/sagoma/indice.json");
  Object.keys(IDVISTE()).forEach((vista) => {
    assert.equal(PEZZI[vista].larghezza, indice[vista].larghezza, vista + ": larghezza");
    assert.equal(PEZZI[vista].altezza, indice[vista].altezza, vista + ": altezza");
    assert.deepEqual(
      Object.keys(PEZZI[vista].distretti).sort(),
      Object.keys(indice[vista].distretti).sort(),
      vista + ": i distretti non sono gli stessi"
    );
    Object.keys(indice[vista].distretti).forEach((nome) => {
      const a = PEZZI[vista].distretti[nome];
      const b = indice[vista].distretti[nome];
      assert.deepEqual([a.x, a.y, a.larghezza, a.altezza], [b.x, b.y, b.larghezza, b.altezza],
        vista + "/" + nome + ": il pezzo non sta dove lo script l'ha messo");
    });
  });
});

function IDVISTE() {
  return { fronte: 1, retro: 1 };
}

/* 239.2 — il corpo e ogni muscolo esistono come file, nelle tre fasce. */
test("239.2 ogni pezzo della figura esiste in comune/sagoma", () => {
  Object.keys(PEZZI).forEach((vista) => {
    assert.ok(existsSync(join(radice, "comune", "sagoma", vista + "-corpo.png")),
      "manca il corpo " + vista);
  });
  Object.keys(FORME).forEach((codice) => {
    const f = FORME[codice];
    FASCE_CORPO.forEach((stato) => {
      const file = join(radice, "comune", "sagoma", f.vista + "-" + f.nome.replace(/ /g, "-") + "-" + stato + ".png");
      assert.ok(existsSync(file), "manca " + file);
    });
  });
});

/* 239.3 — chi ha una forma e chi no: la lista non e' un caso.
 * PASSO 101: femorali e addominali sono entrati (lo script li ritaglia dallo
 * stesso disegno); restano fuori bicipiti e tricipiti, perche' nel disegno il
 * deltoide copre tutto il braccio. */
test("239.3 la mappa dice quali distretti la figura sa accendere", () => {
  assert.deepEqual(distrettiConForma().sort(), ["A", "CS", "D", "E", "G", "P", "Q", "S", "Z"]);
  assert.equal(haForma("S"), true);
  assert.equal(haForma("E"), true, "i femorali adesso hanno la loro forma");
  assert.equal(haForma("A"), true, "gli addominali adesso hanno la loro forma");
  assert.equal(haForma(""), false);
  assert.deepEqual(SENZA_FORMA.slice().sort(), ["B", "T"]);
  /* nessun distretto puo' stare in tutte e due le liste */
  SENZA_FORMA.forEach((c) => assert.equal(haForma(c), false, c + " e' in tutte e due le liste"));
});

/* 239.4 — accendere un distretto mette la sua immagine, spegnerlo la toglie. */
test("239.4 accendere e spegnere un muscolo tocca solo quel muscolo", () => {
  const doc = documento();
  const tela = sagoma(doc, { S: "sopra", G: "linea" }, { larghezza: 120 });
  doc.body.appendChild(tela);
  const per = (cod) => tela.querySelector('.sg-m[data-cod="' + cod + '"]');
  assert.match(per("S").getAttribute("src"), /fronte-spalle-sopra\.png$/);
  assert.ok(per("S").classList.contains("on"));
  assert.match(per("G").getAttribute("src"), /retro-glutei-linea\.png$/);
  assert.ok(per("G").classList.contains("on"));
  assert.equal(per("P").getAttribute("src"), null, "un distretto non acceso non porta un'immagine");
  assert.equal(per("P").classList.contains("on"), false);

  accendi(tela, { P: "sotto" });
  assert.equal(per("S").getAttribute("src"), null, "S doveva spegnersi");
  assert.match(per("P").getAttribute("src"), /fronte-pettorali-sotto\.png$/);
});

/* 239.5 — un distretto senza forma non produce una figura: resta vuoto, e il
 * suo colore non va a finire sul muscolo sbagliato. */
test("239.5 i distretti senza forma non accendono niente", () => {
  const doc = documento();
  const tela = sagoma(doc, { B: "sopra", T: "sotto", E: "linea", A: "sopra" }, {});
  doc.body.appendChild(tela);
  const accesi = Array.from(tela.querySelectorAll(".sg-m.on")).map((m) => m.getAttribute("data-cod")).sort();
  assert.deepEqual(accesi, ["A", "E"], "accesi: " + accesi.join(", "));
  assert.equal(icona(doc, "B", "sopra"), null, "i bicipiti non hanno un'icona");
  assert.ok(icona(doc, "P", "linea"));
});

/* 239.6 — la figura ha due viste, ognuna con la sua etichetta. */
test("239.6 due figure, fronte e retro, con l'etichetta giusta", () => {
  const doc = documento();
  const tela = sagoma(doc, {}, { larghezza: 100 });
  const viste = Array.from(tela.querySelectorAll(".sg-fig")).map((f) => f.getAttribute("data-vista"));
  assert.deepEqual(viste, ["fronte", "retro"]);
  const etichette = Array.from(tela.querySelectorAll(".sg-vista")).map((e) => e.textContent);
  assert.deepEqual(etichette, ["FRONTE", "RETRO"]);
  const figura1 = figura(doc, "fronte", { larghezza: 123 });
  assert.equal(figura1.querySelector(".sg-fig").style.width, "123px", "la larghezza chiesta e' quella che occupa");
});

/* 239.7 — l'indice: differenza dalla media, in percentuale. */
test("239.7 l'indice e' la differenza dalla media del corpo", () => {
  const classifica = [
    { distretto: "Spalle", serie: 15 },
    { distretto: "Pettorali", serie: 12 },
    { distretto: "Polpacci", serie: 9 }
  ];
  const righe = indiciSpecializzazione(classifica);
  /* media 12: +25%, 0%, -25% */
  assert.deepEqual(righe.map((r) => r.indice), [25, 0, -25]);
  assert.deepEqual(righe.map((r) => r.fascia), ["pos", "zero", "neg"]);
  assert.deepEqual(righe.map((r) => r.codice), ["S", "P", "Z"]);
});

/* 239.8 — la soglia e' una sola, e la barra non supera il bordo della scala. */
test("239.8 la soglia e' 5 punti e la barra si ferma a 30", () => {
  const classifica = [
    { distretto: "Spalle", serie: 16 },     // +33,3%
    { distretto: "Pettorali", serie: 10 },  // 0 (media 10)
    { distretto: "Polpacci", serie: 4 }     // -60%
  ];
  const righe = indiciSpecializzazione(classifica);
  assert.equal(righe[0].fascia, "pos");
  assert.equal(righe[1].fascia, "zero");
  assert.equal(righe[2].fascia, "neg");
  /* la barra: min(|indice|,30)/30*50 non passa mai il 50% */
  const larghezza = (i) => Math.min(Math.abs(i), 30) / 30 * 50;
  assert.equal(larghezza(righe[0].indice), 50, "oltre +30% la barra resta al bordo");
  assert.equal(larghezza(righe[2].indice), 50);
  /* PASSO 101 — la soglia e la scala stanno in un modulo solo (fasce-volume),
   * e la pagina le legge da li': piu' copie sarebbero piu' soglie. */
  const fasce = readFileSync(join(radice, "comune", "fasce-volume.js"), "utf8");
  assert.match(fasce, /export const SOGLIA = 5/, "la soglia dei badge non e' piu' 5");
  assert.match(fasce, /export const SCALA = 30/, "la scala della barra non e' piu' 30");
  const vista = readFileSync(join(radice, "comune", "vista-specializzazione.js"), "utf8");
  assert.match(vista, /from "\.\/fasce-volume\.js"/, "la pagina non legge le fasce dal modulo");
  assert.equal(/const SOGLIA =/.test(vista), false, "la soglia e' scritta due volte");
});

/* 239.9 — senza serie non si inventa un indice. */
test("239.9 senza serie non c'e' indice", () => {
  assert.deepEqual(indiciSpecializzazione([]), []);
  const righe = indiciSpecializzazione([{ distretto: "Spalle", serie: 0 }, { distretto: "Pettorali", serie: 0 }]);
  assert.deepEqual(righe.map((r) => r.indice), [null, null], "senza serie l'indice non esiste: non e' zero");
  assert.deepEqual(righe.map((r) => r.fascia), ["zero", "zero"]);
});

/* 239.10 — i colori delle sagome sono i due token, non due colori nuovi. */
test("239.10 i muscoli si tingono con i nostri token", () => {
  const script = readFileSync(join(radice, "scripts", "sagoma-da-mockup.py"), "utf8");
  assert.match(script, /ROSA = \(0xFF, 0x4F, 0xA3\)/, "il rosa della figura non e' --pink");
  assert.match(script, /VERDE = \(0x7B, 0xE0, 0xA8\)/, "il verde della figura non e' --verde");
  assert.match(script, /GIALLO = \(0xFF, 0xE0, 0x66\)/, "il giallo della figura non e' --giallo");
  /* e il CSS nuovo non introduce colori in chiaro: solo rgba dei token */
  const inizio = pagina.indexOf("passo 99 · sagome del corpo");
  assert.ok(inizio > 0, "manca il blocco di stile del passo 99");
  const blocco = pagina.slice(inizio, pagina.indexOf("</style>", inizio));
  const esadecimali = blocco.match(/#[0-9a-fA-F]{3,8}\b/g) || [];
  assert.deepEqual(esadecimali, [], "colori scritti a mano nel blocco nuovo: " + esadecimali.join(", "));
});

/* 239.11 — la pagina ha la struttura del mockup: due colonne, elenco a
 * sinistra, figura a destra, nota in fondo. */
test("239.11 la struttura e' quella della foto", () => {
  const inizio = pagina.indexOf("passo 99 · sagome del corpo");
  const blocco = pagina.slice(inizio, pagina.indexOf("</style>", inizio));
  assert.match(blocco, /\.mk\{display:grid;grid-template-columns:minmax\(0,1fr\) 320px/, "le due colonne");
  assert.match(blocco, /\.sg-riga\{display:grid;grid-template-columns:150px/, "la riga: nome, barra, indice, badge");
  assert.match(blocco, /\.sg-barra i\{position:absolute/, "la barra parte da una posizione, non da zero pixel");
  const vista = readFileSync(join(radice, "comune", "vista-specializzazione.js"), "utf8");
  assert.match(vista, /"mk-card"/, "manca la card dell'elenco");
  assert.match(vista, /sagoma\(doc, accesi/, "manca la figura accesa");
  assert.match(vista, /"mk-nota"/, "manca la nota in fondo, dove il mockup la mette");
  assert.match(vista, /senzaFigura\(\)/, "la nota deve dire quali gruppi restano senza figura");
});

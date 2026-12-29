/* tests/334 — v2.88 (Alice, 29/12/2026)
 * «Quando c'è scritto "Come ti senti dopo mangiato?", anche se lo compilo,
 * rimane comunque aperto. Se lo compilo il giorno X deve uscire "compilato"
 * o "torna domani": non lo posso compilare 14 volte in un giorno.»
 * Qui si tiene fermo che: il salvataggio memorizza la risposta di oggi con la
 * sua data, la cache la rimette all'avvio, e la card chiusa compare quando la
 * data e' quella di oggi — con il modulo vero solo nell'altro ramo. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const leggi = (p) => readFileSync(join(radice, p), "utf8");

test("334.1 dopo mangiato: salvata la risposta di oggi con la data e la cache", () => {
  const t = leggi("mobile/telefono.js");
  assert.match(t, /if \(tipo === "nutrizione" && d\.nutrizione\)/, "il salvataggio nutrizione non memorizza niente");
  assert.match(t, /DATI\.nutrizioneOggi = Object\.assign\(\{\}, d\.nutrizione/, "la risposta di oggi non resta in DATI");
  assert.match(t, /scriviCacheSchermate\(\{ nutrizioneOggi: DATI\.nutrizioneOggi \}\)/, "la risposta di oggi non va in cache");
  assert.match(t, /if \(c\.nutrizioneOggi\) DATI\.nutrizioneOggi = c\.nutrizioneOggi;/, "all'avvio la cache non riporta la risposta di oggi");
});

test("334.2 dopo mangiato: card chiusa «compilato ✓ · torna domani» quando la data e' oggi", () => {
  const t = leggi("mobile/telefono.js");
  assert.match(t, /DATI\.nutrizioneOggi && DATI\.nutrizioneOggi\.data === oggiISO\(\)/, "la card non guarda se oggi e' gia' compilato");
  assert.match(t, /data-dopo-mangiato-compilato/);
  assert.match(t, /compilato ✓/);
  assert.match(t, /una volta al giorno/);
  assert.match(t, /Torna domani/);
  const iChiusa = t.indexOf("data-dopo-mangiato-compilato");
  const iModulo = t.indexOf("data-dettagli=\"nutrizione\"");
  assert.ok(iChiusa > 0 && iModulo > iChiusa, "il modulo vero deve stare DOPO il ramo chiuso (solo quando oggi non e' fatto)");
  assert.match(t, /Hai già risposto oggi/, "manca la frase che chiude il modulo");
});

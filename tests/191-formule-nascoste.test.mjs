/* Guardia 191 (29 novembre 2026) — le formule della libreria si tolgono di
 * mezzo, e si riportano.
 *
 * Alice: «il tasto elimina non c'è»; alla domanda ha scelto «È una formula
 * (RIGA)». Le 34 carte delle formule del v31 le riempiono la pagina e alcune
 * non le usa. La ricetta non si tocca (è uguale per tutti): la formula sparisce
 * dalla SUA libreria e si riporta con «Ripristina». Le nascoste vivono in un
 * documento DENTRO la raccolta `progressioni` che Alice ha già aperto con la
 * regola Firestore: `id: "preferenze-libreria"`, `tipo: "preferenze"`,
 * `nascoste: [...]`. Quindi non va mai scambiato per una progressione custom.
 *
 * Le prove: cinque di dati (moduli puri) e una nel BROWSER VERO (Playwright +
 * finto Firestore) che preme i tasti come farebbe Alice, ricarica la pagina e
 * riporta indietro.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, extname, join } from "node:path";
import { chromium } from "playwright";

import { PROG, PRG } from "../comune/progressioni-b.js";
import {
  elencoLibreria,
  preferenzeLibreria,
  documentoPreferenze,
  pianoPreferenze,
  nascondiFormule,
  ripristinaFormule,
  applicaNascoste,
  nascostePresenti,
  unisciSenzaDoppioni,
  pianoMigrazione,
  ID_PREFERENZE,
  TIPO_PREFERENZE
} from "../comune/progressioni-libreria-b.js";
import { vociLibreria } from "../comune/vista-progressioni-pagina.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const QUANTE_FORMULE = PROG.length + PRG.length;

const otto = (serie, reps) => Array.from({ length: 8 }, () => ({ serie: String(serie), ripetizioni: String(reps) }));
const documentoCustom = (id, nome) => ({
  id: id,
  dati: { tipo: "progressione", id: id, nome: nome, da: "", settimane: otto(4, "8-10"), versione: 2, creatoIl: "2026-11-20T10:00:00.000Z" }
});
const documentoNascoste = (nascoste, versione) => ({
  id: ID_PREFERENZE,
  dati: { tipo: TIPO_PREFERENZE, id: ID_PREFERENZE, versione: versione == null ? 1 : versione, nascoste: nascoste, aggiornatoIl: "2026-11-29T09:00:00.000Z" }
});

/* ======================================================================== */
/* 1. il documento delle preferenze non è una progressione                   */
/* ======================================================================== */

test("191.1 il documento delle preferenze non entra mai nella libreria", () => {
  const custom = documentoCustom("pc-1", "Mia 5x5");
  const elenco = elencoLibreria([documentoNascoste(["linear-load"]), custom]);
  assert.equal(elenco.length, 1, "il documento delle preferenze è diventato una voce della libreria");
  assert.equal(elenco[0].nome, "Mia 5x5", "la custom deve restare");

  /* Anche un documento scritto senza `tipo` (o da una versione precedente) si
   * riconosce dall'id: non deve diventare una custom senza settimane. */
  const senzaTipo = { id: ID_PREFERENZE, dati: { nascoste: ["0"], versione: 4 } };
  assert.equal(elencoLibreria([senzaTipo, custom]).length, 1, "un documento senza tipo è passato per progressione");
  assert.equal(unisciSenzaDoppioni([senzaTipo, custom], []).length, 1, "unisciSenzaDoppioni ha preso il documento delle preferenze");

  /* E leggendole, le nascoste sono quelle scritte, senza doppioni né vuoti. */
  const preferenze = preferenzeLibreria([documentoNascoste(["linear-load", "linear-load", "0", ""], 3), custom]);
  assert.equal(preferenze.presente, true, "il documento delle preferenze non è stato trovato");
  assert.deepEqual(preferenze.nascoste, ["linear-load", "0"], "nascoste lette: " + JSON.stringify(preferenze.nascoste));
  assert.equal(preferenze.versione, 3, "la versione del documento serve a scrivere senza sovrascrivere");
  assert.equal(preferenzeLibreria([custom]).presente, false, "senza il documento non deve dire presente");
  assert.deepEqual(preferenzeLibreria([custom]).nascoste, [], "senza il documento non ci sono formule nascoste");
});

/* ======================================================================== */
/* 2. l'elenco della pagina senza le formule nascoste                        */
/* ======================================================================== */

test("191.2 l'elenco della libreria toglie le formule nascoste e tiene tutte le custom", () => {
  const custom = documentoCustom("pc-1", "Mia 5x5");
  const nascoste = ["linear-load", "0"];

  const voci = vociLibreria([{ id: "pc-1", nome: "Mia 5x5", da: "", settimane: otto(4, "8-10") }], nascoste);
  const formule = voci.filter((v) => v.tipo === "formula");
  assert.equal(formule.length, QUANTE_FORMULE - 2, "le formule visibili devono essere " + (QUANTE_FORMULE - 2));
  assert.equal(voci.filter((v) => v.tipo === "custom").length, 1, "la custom deve restare");
  assert.equal(voci.some((v) => v.id === "linear-load"), false, "«Carico lineare» è ancora in elenco");
  assert.equal(voci.some((v) => v.id === "0"), false, "la formula della scheda nascosta è ancora in elenco");

  /* Senza nascoste, tutto com'era. */
  const tutte = vociLibreria([], []);
  assert.equal(tutte.length, QUANTE_FORMULE, "senza nascoste la libreria ha le 34 formule");

  /* Le custom non si nascondono nemmeno se un id somiglia a quello di una
   * formula: il filtro guarda solo le voci «formula». */
  const conIdUguale = applicaNascoste([
    { id: "linear-load", nome: "Una custom con lo stesso id", tipo: "custom" },
    { id: "linear-load", nome: "Carico lineare", tipo: "formula" }
  ], ["linear-load"]);
  assert.equal(conIdUguale.length, 1, "il filtro ha toccato una custom");
  assert.equal(conIdUguale[0].tipo, "custom", "è rimasta la custom, non la formula");

  /* Il conteggio della barra nasconde solo quello che c'è davvero. */
  const conInesistente = vociLibreria([], ["linear-load", "formula-che-non-esiste"]);
  const tutte2 = vociLibreria([], []);
  assert.equal(nascostePresenti(tutte2, ["linear-load", "formula-che-non-esiste"]), 1,
    "una formula che non esiste non va contata come nascosta");
  assert.equal(conInesistente.length, QUANTE_FORMULE - 1, "l'id inesistente non deve togliere niente");
});

/* ======================================================================== */
/* 3. nascondere, riportare, e l'elenco di prima per l'Annulla               */
/* ======================================================================== */

test("191.3 nascondere una formula scrive il documento delle preferenze; il ripristino le rimette tutte", () => {
  const quando = "2026-11-29T10:00:00.000Z";
  const piano = pianoPreferenze({ nascoste: ["linear-load"], versione: 2 }, { azione: "nascondi", ids: ["0"] }, { quando: quando });
  assert.equal(piano.ok, true, "il piano del nascondi non è riuscito: " + piano.motivo);
  assert.deepEqual(piano.dopo, ["linear-load", "0"], "le nascoste di dopo: " + JSON.stringify(piano.dopo));
  assert.deepEqual(piano.prima, ["linear-load"], "le nascoste di prima devono restare per l'Annulla");
  assert.equal(piano.versioneAttesa, 2, "la versione attesa viene dal documento letto");
  assert.equal(piano.documento.tipo, TIPO_PREFERENZE, "il documento deve avere il tipo preferenze");
  assert.equal(piano.documento.id, ID_PREFERENZE, "il documento deve avere l'id della raccolta");
  assert.deepEqual(piano.documento.nascoste, ["linear-load", "0"], "il documento porta le nascoste");
  assert.equal(piano.documento.aggiornatoIl, quando, "manca la data di aggiornamento");

  /* Nascondere una formula già nascosta non scrive niente. */
  const ripetuto = pianoPreferenze({ nascoste: ["linear-load"], versione: 2 }, { azione: "nascondi", ids: ["linear-load"] });
  assert.equal(ripetuto.ok, false, "ha riscritto una formula già nascosta");

  /* Ripristino: tutte insieme, e si torna all'elenco vuoto. */
  const ripristino = pianoPreferenze({ nascoste: ["linear-load", "0"], versione: 3 }, { azione: "ripristina" }, { quando: quando });
  assert.equal(ripristino.ok, true, "il piano del ripristino non è riuscito: " + ripristino.motivo);
  assert.deepEqual(ripristino.dopo, [], "dopo il ripristino non resta nessuna nascosta");
  assert.deepEqual(ripristino.documento.nascoste, [], "il documento del ripristino porta l'elenco vuoto");
  assert.equal(ripristino.versioneAttesa, 3, "la versione attesa del ripristino");
  assert.equal(pianoPreferenze({ nascoste: [], versione: 1 }, { azione: "ripristina" }).ok, false,
    "senza formule nascoste il ripristino non deve scrivere niente");

  /* L'Annulla: la voce di registro porta `prima`, e riscrivendolo si torna
   * esattamente all'elenco di partenza. */
  const indietro = documentoPreferenze(piano.prima, { quando: quando });
  assert.deepEqual(indietro.nascoste, ["linear-load"], "l'Annulla non rimette l'elenco di prima");

  /* Le funzioni pure di base. */
  assert.deepEqual(nascondiFormule(["a"], ["b"]), ["a", "b"], "nascondiFormule deve accodare");
  assert.deepEqual(nascondiFormule(["a"], ["a"]), ["a"], "nascondiFormule non deve duplicare");
  assert.deepEqual(ripristinaFormule(), [], "ripristinaFormule deve tornare vuoto");
});

/* ======================================================================== */
/* 4. la migrazione delle custom non lo vede                                 */
/* ======================================================================== */

test("191.4 la migrazione delle custom ignora il documento delle preferenze", () => {
  const custom = { id: "pc-1", nome: "Mia 5x5", settimane: otto(4, "8-10") };
  const programmi = [{ docId: "program-v2-meta-prg-a", programMeta: { id: "prg-a", progressioniCustom: [custom] } }];
  /* La raccolta GREZZA, con il documento delle preferenze dentro: se passasse,
   * la custom «Mia 5x5» risulterebbe già presente e non verrebbe copiata. */
  const piano = pianoMigrazione(programmi, [documentoNascoste(["linear-load"])], { quando: "2026-11-29T10:00:00.000Z" });
  assert.equal(piano.trovate, 1, "la migrazione ha contato le falsi voci");
  assert.equal(piano.copie.length, 1, "la custom non è stata copiata: il documento delle preferenze l'ha nascosta");
  assert.equal(piano.copie[0].documento.tipo, "progressione", "la copia deve essere una progressione");
  assert.equal(piano.copie[0].documento.nome, "Mia 5x5", "la copia deve portare la custom");
});

/* ======================================================================== */
/* 5. nel browser vero: Elimina, F5, Ripristina, Annulla                      */
/* ======================================================================== */

const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript",
  ".css": "text/css", ".png": "image/png", ".woff2": "font/woff2", ".svg": "image/svg+xml" };

test("191.5 nel browser vero «Elimina» toglie la formula, resta dopo F5 e «Ripristina» la riporta", async () => {
  const server = createServer(async (req, res) => {
    try {
      const u = new URL(req.url, "http://x");
      let p = decodeURIComponent(u.pathname);
      if (p.endsWith("/")) p += "index.html";
      res.writeHead(200, { "content-type": MIME[extname(p)] || "application/octet-stream" });
      res.end(await readFile(join(radice, p)));
    } catch (e) { res.writeHead(404); res.end("no"); }
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  let browser = null;
  let ultimo = null;
  for (const canale of ["chrome", "msedge", null]) {
    try { browser = await chromium.launch(canale ? { channel: canale } : {}); break; } catch (e) { ultimo = e; }
  }
  assert.ok(browser, "nessun browser per Playwright: " + (ultimo && ultimo.message));

  const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
  const errori = [];
  page.on("pageerror", (e) => errori.push(String((e && e.message) || e)));
  await page.addInitScript({ path: join(radice, "tests", "finti", "zona-b-finta-browser.js") });
  await page.route(/gstatic\.com/, (r) => r.abort());

  const url = "http://127.0.0.1:" + server.address().port + "/desktop/index.html";
  const apriProgressioni = async () => {
    await page.waitForSelector("#pag-programma-1", { state: "attached", timeout: 20000 });
    await page.evaluate(() => window.BDVAI("progressioni"));
    /* La libreria si monta vuota prima dell'accesso, poi con i dati veri: si
     * aspetta che i tasti che scrivono siano ACCESI (prima sono spenti). */
    await page.waitForFunction(() => {
      const b = [...document.querySelectorAll("#pag-progressioni button")]
        .find((x) => /Crea progressione custom/.test(String(x.textContent || "")));
      return Boolean(b) && b.disabled === false;
    }, null, { timeout: 20000 });
  };
  const nomiCarte = () => page.evaluate(() => [...document.querySelectorAll("#pag-progressioni .pr-card h3")]
    .map((h) => String(h.textContent || "").replace(/\s+/g, " ").trim()));
  const testoBarra = () => page.evaluate(() => String((document.querySelector("#pag-progressioni .pr-libn") || {}).textContent || ""));
  const carta = (nome) => page.evaluate((n) => {
    const c = [...document.querySelectorAll("#pag-progressioni .pr-card")]
      .find((x) => String((x.querySelector("h3") || {}).textContent || "").indexOf(n) !== -1);
    return Boolean(c);
  }, nome);
  /* Un tasto per il suo testo, dentro un contenitore scelto. */
  const premi = (selettore, testo) => page.evaluate(({ sel, t }) => {
    const dentro = document.querySelector(sel);
    if (!dentro) return false;
    const b = [...dentro.querySelectorAll("button")].find((x) => String(x.textContent || "").trim() === t);
    if (!b || b.disabled) return false;
    b.click();
    return true;
  }, { sel: selettore, t: testo });

  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
    await apriProgressioni();
    await page.waitForFunction(() => [...document.querySelectorAll("#pag-progressioni .pr-card")]
      .some((c) => /Carico lineare/.test(String((c.querySelector("h3") || {}).textContent || ""))), null, { timeout: 20000 });

    assert.equal((await nomiCarte()).length, QUANTE_FORMULE, "la libreria non parte dalle 34 formule");
    assert.match(await testoBarra(), /^34 progressioni$/, "il conteggio di partenza: " + (await testoBarra()));

    /* «Elimina» sulla carta «Carico lineare»: c'è, è pericoloso e si legge. */
    const tastoElimina = await page.evaluate(() => {
      const c = [...document.querySelectorAll("#pag-progressioni .pr-card")]
        .find((x) => /Carico lineare/.test(String((x.querySelector("h3") || {}).textContent || "")));
      if (!c) return null;
      const b = c.querySelector('button[data-lib-elimina="linear-load"]');
      if (!b) return null;
      const stile = getComputedStyle(b);
      return { esiste: true, spento: b.disabled, classe: b.className,
        colore: stile.color, sfondo: stile.backgroundColor, altezza: b.getBoundingClientRect().height };
    });
    assert.ok(tastoElimina && tastoElimina.esiste, "«Elimina» non c'è sulla carta «Carico lineare»");
    assert.equal(tastoElimina.spento, false, "«Elimina» è spento: la pagina non ha la zona B");
    assert.match(tastoElimina.classe, /danger/, "«Elimina» non usa la veste dei tasti pericolosi");
    assert.ok(tastoElimina.altezza > 0, "«Elimina» non si vede (altezza zero)");

    assert.equal(await premi("#pag-progressioni", "Elimina"), true, "il tasto «Elimina» della carta non risponde");
    const conferma = await page.evaluate(() => {
      const m = document.querySelector(".prog-modal");
      return m ? String((m.querySelector("header b") || {}).textContent || "") + " || " +
        String((m.querySelector(".prog-origine") || {}).textContent || "") : null;
    });
    assert.ok(conferma, "non si è aperta la conferma dell'eliminazione");
    assert.match(conferma, /Togliere «Carico lineare» dalla libreria\?/, "titolo della conferma: " + conferma);
    assert.match(conferma, /resta fra le ricette di B/i, "la conferma non dice che la ricetta resta: " + conferma);
    assert.match(conferma, /Ripristina/, "la conferma non dice come si riporta indietro: " + conferma);

    assert.equal(await premi(".prog-modal", "Elimina"), true, "la conferma non ha il tasto «Elimina»");

    await page.waitForFunction(() => ![...document.querySelectorAll("#pag-progressioni .pr-card")]
      .some((c) => /Carico lineare/.test(String((c.querySelector("h3") || {}).textContent || ""))), null, { timeout: 15000 });
    const dopoElimina = await testoBarra();
    assert.match(dopoElimina, /^33 progressioni · 1 formula nascosta$/, "la barra dopo l'eliminazione: " + dopoElimina);
    assert.equal((await nomiCarte()).length, 33, "la griglia non è scesa a 33 carte");

    /* La scrittura è quella delle progressioni: una voce di registro, e il
     * documento nella raccolta che Alice ha già aperto. */
    const salvato = await page.evaluate(() => {
      const d = JSON.parse(window.localStorage.getItem("bd-b-finta-v1") || "null");
      if (!d) return null;
      return {
        preferenze: d.progressioni["preferenze-libreria"] || null,
        registro: (d.registro || {}) && Object.keys(d.registro || {}).map((k) => d.registro[k])
      };
    });
    assert.ok(salvato && salvato.preferenze, "il documento «preferenze-libreria» non è stato scritto");
    assert.equal(salvato.preferenze.tipo, "preferenze", "il documento scritto non ha il tipo preferenze");
    assert.deepEqual(salvato.preferenze.nascoste, ["linear-load"], "le formule nascoste scritte: " + JSON.stringify(salvato.preferenze.nascoste));
    assert.equal(salvato.preferenze.versione, 1, "la prima scrittura parte da versione 1");
    assert.ok((salvato.registro || []).some((v) => v && v.tipo === "progressioni-preferenze"),
      "manca la voce di registro della scrittura");

    /* F5: resta nascosta. */
    await page.reload({ waitUntil: "domcontentloaded", timeout: 30000 });
    await apriProgressioni();
    await page.waitForFunction(() => (document.querySelector("#pag-progressioni .pr-libn") || {}).textContent
      && /1 formula nascosta/.test(String(document.querySelector("#pag-progressioni .pr-libn").textContent)), null, { timeout: 20000 });
    assert.equal(await carta("Carico lineare"), false, "dopo la ricarica «Carico lineare» è tornata");
    assert.equal((await nomiCarte()).length, 33, "dopo la ricarica la griglia non è a 33");
    const ripristina = await page.evaluate(() => {
      const b = [...document.querySelectorAll("#pag-progressioni button")]
        .find((x) => /^Ripristina formule nascoste \(\d+\)$/.test(String(x.textContent || "").trim()));
      return b ? { testo: String(b.textContent || "").trim(), spento: b.disabled } : null;
    });
    assert.ok(ripristina, "manca il tasto «Ripristina formule nascoste»");
    assert.equal(ripristina.testo, "Ripristina formule nascoste (1)", "il testo del ripristino: " + ripristina.testo);
    assert.equal(ripristina.spento, false, "il tasto del ripristino è spento");

    /* Ripristina: conferma, poi la formula torna e la barra torna a 34. */
    assert.equal(await premi("#pag-progressioni", "Ripristina formule nascoste (1)"), true, "il tasto del ripristino non risponde");
    assert.ok(await page.evaluate(() => Boolean(document.querySelector(".prog-modal"))), "il ripristino non chiede conferma");
    assert.equal(await premi(".prog-modal", "Ripristina"), true, "la conferma non ha il tasto «Ripristina»");
    await page.waitForFunction(() => [...document.querySelectorAll("#pag-progressioni .pr-card")]
      .some((c) => /Carico lineare/.test(String((c.querySelector("h3") || {}).textContent || ""))), null, { timeout: 20000 });
    await page.waitForFunction(() => /^34 progressioni$/.test(String((document.querySelector("#pag-progressioni .pr-libn") || {}).textContent || "")),
      null, { timeout: 20000 });
    assert.equal(await page.evaluate(() => {
      const b = JSON.parse(window.localStorage.getItem("bd-b-finta-v1") || "null");
      return b ? JSON.stringify((b.progressioni["preferenze-libreria"] || {}).nascoste) : "manca";
    }), "[]", "dopo il ripristino il documento deve avere l'elenco vuoto");

    /* Nascondere di nuovo, poi «Annulla»: la formula torna. */
    assert.equal(await premi("#pag-progressioni", "Elimina"), true, "secondo «Elimina»: non risponde");
    assert.equal(await premi(".prog-modal", "Elimina"), true, "seconda conferma: non risponde");
    await page.waitForFunction(() => /1 formula nascosta/.test(String((document.querySelector("#pag-progressioni .pr-libn") || {}).textContent || "")),
      null, { timeout: 15000 });
    await page.waitForFunction(() => {
      const b = document.querySelector("#programma-attivo button.pg-undo");
      return b && b.disabled === false;
    }, null, { timeout: 20000 }).catch(() => { throw new Error("il tasto Annulla è rimasto spento dopo la scrittura"); });
    assert.equal(await page.evaluate(() => {
      const b = document.querySelector("#programma-attivo button.pg-undo");
      if (!b) return false;
      b.click();
      return true;
    }), true, "il tasto Annulla non risponde");
    await page.waitForFunction(() => [...document.querySelectorAll("#pag-progressioni .pr-card")]
      .some((c) => /Carico lineare/.test(String((c.querySelector("h3") || {}).textContent || ""))), null, { timeout: 20000 });

    assert.deepEqual(errori, [], "errori di pagina: " + errori.join(" | ").slice(0, 300));
  } finally {
    await page.close();
    await browser.close();
    await new Promise((r) => server.close(r));
  }
});

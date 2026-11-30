/* Guardia 193 (30 novembre 2026) — i due tasti che non facevano niente.
 *
 * Alice: «i tasti "copia da un altro programma" e "salva in libreria" non
 * scrivono, non fanno niente». Erano due segnaposto (`pulsanteInArrivo`).
 *
 * Adesso:
 *  - «⭐ Salva in Libreria» scrive uno SCHELETRO nella raccolta `scheletri` che
 *    esiste gia' (la stessa macchina di «Salva come scheletro» di una scheda),
 *    con la voce di registro e l'Annulla che lo toglie;
 *  - «Copia da un altro programma» sceglie programma, scheda di partenza,
 *    esercizi e scheda di destinazione di QUESTO programma, e ACCODA le righe
 *    in fondo: nessuna riga esistente si sovrascrive.
 *
 * Le prova: due di dati sul motore (finto Firestore in memoria), una nel
 * BROWSER VERO (Playwright + finto Firestore) che preme i tasti come farebbe
 * Alice, e li' si legge anche il nome della scheda nelle due pagine.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, extname, join } from "node:path";
import { chromium } from "playwright";

import { creaEditorSchede } from "../comune/editor-schede-b.js";
import { scheletroDaProgramma } from "../comune/scheletri.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");

/* ---------- il finto Firestore della zona B (in memoria) ------------------ */
function fintoDb(iniziale) {
  const sotto = {};
  Object.keys(iniziale || {}).forEach((k) => { sotto[k] = Object.assign({}, iniziale[k]); });
  const scritture = [];
  const db = {
    collection(nome) {
      if (nome !== "bdB_atleti") throw new Error("letto fuori dalla zona B: " + nome);
      return {
        doc(uid) {
          return {
            async get() { return { exists: false, data: () => null }; },
            async set() {},
            collection(sottoNome) {
              const mappa = sotto[sottoNome] || (sotto[sottoNome] = {});
              return {
                doc(id) {
                  return {
                    async get() {
                      const d = mappa[id];
                      return d == null ? { exists: false, data: () => null } : { exists: true, data: () => JSON.parse(JSON.stringify(d)) };
                    },
                    async set(valore) {
                      await new Promise((r) => setTimeout(r, 1));
                      mappa[id] = JSON.parse(JSON.stringify(valore));
                      scritture.push({ sotto: sottoNome, id: id, dati: mappa[id] });
                    },
                    async delete() {
                      await new Promise((r) => setTimeout(r, 1));
                      delete mappa[id];
                      scritture.push({ sotto: sottoNome, id: id, cancellato: true });
                    }
                  };
                },
                async get() {
                  return { docs: Object.keys(mappa).map((id) => ({ id: id, data: () => JSON.parse(JSON.stringify(mappa[id])) })) };
                }
              };
            }
          };
        }
      };
    }
  };
  return { db: db, sotto: sotto, scritture: scritture };
}

/* Le schede come le legge la pagina (forma normalizzata). */
const esercizio = (id, nome, muscolo, serie) => ({
  id: id, nome: nome, muscolo: muscolo,
  prescrizione: {
    serie: String(serie), ripetizioni: "8",
    elencoSettimane: [{ numero: 1, settimana: 1, serie: String(serie), ripetizioni: "8" }]
  }
});
const schedaDoc = (docId, programId, sheetId, codice, nome, esercizi) => ({
  programId: programId, sheetId: sheetId, kind: "sheet", versione: 1,
  sheet: { id: sheetId, code: codice, name: nome, exercises: esercizi }
});
const ESE = (id, nome, muscolo, serie) => ({
  id: id, nome: nome, muscolo: muscolo,
  prescrizione: { ripetizioni: "8" },
  progression: { weeks: Array.from({ length: 8 }, (_, i) => ({ week: i + 1, sets: serie, reps: "8" })) }
});

function banco() {
  const f = fintoDb({
    schede: {
      "doc-int-A": schedaDoc("doc-int-A", "prg-int", "sh-A", "A", "Dorsali", [ESE("i-1", "Lat machine", "dorsali", 4)]),
      "doc-int-B": schedaDoc("doc-int-B", "prg-int", "sh-B", "B", "Petto", [ESE("i-2", "Panca piana", "pettorali", 5)]),
      /* L'altro programma usa la STESSA lettera e lo stesso id scheda: e' il
       * caso vero di B, ed e' il motivo per cui la copia passa il documento. */
      "doc-forza-A": schedaDoc("doc-forza-A", "prg-forza", "sh-A", "A", "Gambe", [ESE("f-1", "Squat", "quadricipiti", 4), ESE("f-2", "Stacco", "femorali", 3)])
    },
    registro: {},
    scheletri: {},
    programmi: {}
  });
  const documenti = () => Object.keys(f.sotto.schede).map((id) => ({ id: id, dati: f.sotto.schede[id] }));
  const editor = creaEditorSchede({
    db: f.db, uid: "u1",
    idProgramma: "prg-int", idProgrammaDoc: "doc-meta-int",
    documenti: documenti(),
    orologio: (n) => new Date(Date.UTC(2026, 10, 30, 9, 0, n || 0)).toISOString()
  });
  return { f: f, editor: editor, documenti: documenti };
}

const attendi = (ms) => new Promise((r) => setTimeout(r, ms || 30));

/* ======================================================================== */
/* 1. «Salva in Libreria» scrive uno scheletro, la voce c'e', Annulla lo toglie */
/* ======================================================================== */

test("193.1 «Salva in Libreria» scrive lo scheletro del programma, la voce di registro c'è, Annulla lo toglie", async () => {
  const b = banco();
  const schede = [
    { codice: "A", nome: "Dorsali", documento: "doc-int-A", esercizi: [esercizio("i-1", "Lat machine", "dorsali", 4)] },
    { codice: "B", nome: "Petto", documento: "doc-int-B", esercizi: [esercizio("i-2", "Panca piana", "pettorali", 5)] }
  ];
  const esito = await b.editor.salvaProgrammaInLibreria({ nome: "Intensità ottobre-dicembre", schede: schede });
  assert.equal(esito.ok, true, "il salvataggio non è riuscito: " + (esito.motivo || ""));
  assert.equal(esito.nome, "Intensità ottobre-dicembre");
  assert.match(String(esito.testo), /salvato in Scheletri come \u00abIntensità ottobre-dicembre\u00bb/, "la riga di stato: " + esito.testo);

  const scritti = Object.keys(b.f.sotto.scheletri);
  assert.equal(scritti.length, 1, "in Scheletri ci deve essere un documento solo: " + scritti.join(","));
  const scheletro = b.f.sotto.scheletri[scritti[0]];
  assert.equal(scheletro.tipo, "scheletro", "il documento non è uno scheletro");
  assert.equal(scheletro.nome, "Intensità ottobre-dicembre");
  assert.equal(scheletro.esercizi.length, 2, "gli esercizi dello scheletro: " + scheletro.esercizi.length);
  assert.equal(scheletro.schede.length, 2, "le schede scritte nello scheletro: " + scheletro.schede.length);
  assert.deepEqual(scheletro.schede.map((s) => s.lettera), ["A", "B"], "le lettere delle schede");
  assert.equal(scheletro.esercizi[0].nome, "Lat machine");
  assert.equal(scheletro.esercizi[0].serie, 4);
  /* Niente carichi: la lista dei campi è chiusa. */
  assert.equal("kg" in scheletro.esercizi[0], false, "lo scheletro non deve portare i carichi");

  const voci = Object.values(b.f.sotto.registro);
  const voce = voci.filter((v) => v && v.tipo === "scheletro-programma")[0];
  assert.ok(voce, "manca la voce di registro dello scheletro");
  assert.equal(voce.scheletro, scritti[0], "la voce non porta lo scheletro scritto");

  /* Le schede del programma non si sono toccate. */
  assert.equal(b.f.sotto.schede["doc-int-A"].sheet.exercises.length, 1, "la scheda A è cambiata");
  assert.equal(b.f.sotto.schede["doc-int-B"].sheet.exercises.length, 1, "la scheda B è cambiata");

  /* Annulla: lo scheletro esce da Scheletri. */
  const indietro = await b.editor.annulla();
  assert.equal(indietro.ok, true, "l'Annulla non è passato: " + (indietro.motivo || ""));
  assert.match(String(indietro.testo), /tolto da Scheletri/, "l'Annulla non dice cosa ha tolto: " + indietro.testo);
  assert.deepEqual(Object.keys(b.f.sotto.scheletri), [], "lo scheletro è ancora in Scheletri dopo l'Annulla");
});

test("193.2 senza schede leggibili non scrive niente e lo dice", async () => {
  const b = banco();
  const esito = await b.editor.salvaProgrammaInLibreria({ nome: "Vuoto", schede: [{ codice: "A", nome: "", esercizi: [] }] });
  assert.equal(esito.ok, false, "ha salvato uno scheletro senza esercizi");
  assert.match(String(esito.motivo), /non ha schede leggibili/, "il motivo: " + esito.motivo);
  assert.deepEqual(Object.keys(b.f.sotto.scheletri), [], "ha scritto in Scheletri lo stesso");
  assert.equal(Object.values(b.f.sotto.registro).filter((v) => v && v.tipo === "scheletro-programma").length, 0, "ha scritto la voce di registro lo stesso");

  /* E il costruttore rifiuta un elenco vuoto anche da solo. */
  const documento = scheletroDaProgramma([{ codice: "A", esercizi: [] }], { nome: "X" });
  assert.deepEqual(documento.esercizi, [], "lo scheletro senza esercizi non deve avere righe");
});

/* ======================================================================== */
/* 2. «Copia da un altro programma» accoda e non sovrascrive                  */
/* ======================================================================== */

test("193.3 «Copia da un altro programma» accoda in fondo alla scheda scelta, senza sovrascrivere", async () => {
  const b = banco();
  const primaB = JSON.parse(JSON.stringify(b.f.sotto.schede["doc-int-B"].sheet.exercises));
  const primaForza = JSON.parse(JSON.stringify(b.f.sotto.schede["doc-forza-A"].sheet.exercises));

  const esito = await b.editor.copiaDaAltroProgramma({
    idSchedaPartenza: "sh-A",
    idSchedaDestinazione: "sh-B",
    documentoPartenza: "doc-forza-A",
    documentoDestinazione: "doc-int-B",
    idEsercizi: ["f-1", "f-2"]
  });
  await attendi(60);
  assert.equal(esito.ok, true, "la copia non è riuscita: " + (esito.motivo || esito.testo || ""));
  assert.equal(esito.conto && esito.conto.esercizi, 2, "la copia non ha contato i due esercizi: " + JSON.stringify(esito.conto || {}));

  const dopoB = b.f.sotto.schede["doc-int-B"].sheet.exercises;
  assert.equal(dopoB.length, 3, "la scheda di destinazione deve avere 3 righe (1 sua + 2 copiate): " + dopoB.length);
  /* La riga che c'era e' identica e resta in cima. */
  assert.deepEqual(dopoB[0], primaB[0], "la riga esistente è stata toccata");
  assert.deepEqual(dopoB.slice(1).map((e) => e.nome), ["Squat", "Stacco"], "le righe copiate: " + JSON.stringify(dopoB.map((e) => e.nome)));
  assert.notEqual(dopoB[1].id, "f-1", "la copia ha riusato l'id di partenza");

  /* Il programma di partenza non si tocca (copia, non sposta). */
  assert.deepEqual(b.f.sotto.schede["doc-forza-A"].sheet.exercises, primaForza, "la scheda di partenza è cambiata");

  const voce = Object.values(b.f.sotto.registro).filter((v) => v && (v.tipo === "copia-esercizi" || v.tipo === "sposta-esercizi"))[0];
  assert.ok(voce, "manca la voce di registro della copia");
  assert.equal(voce.tipo, "copia-esercizi", "la voce deve essere una copia, non uno spostamento");

  /* Annulla: la destinazione torna com'era. */
  const indietro = await b.editor.annulla();
  assert.equal(indietro.ok, true, "l'Annulla della copia non è passato: " + (indietro.motivo || ""));
  assert.deepEqual(b.f.sotto.schede["doc-int-B"].sheet.exercises, primaB, "l'Annulla non ha rimesso la scheda com'era");
});

/* ======================================================================== */
/* 3. nel browser vero: i due tasti scrivono, e le pagine dicono la scheda   */
/* ======================================================================== */

const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript",
  ".css": "text/css", ".png": "image/png", ".woff2": "font/woff2", ".svg": "image/svg+xml" };

test("193.4 nel browser vero i due tasti scrivono, e Volume e Specializzazione dicono il nome della scheda", async () => {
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

  const page = await browser.newPage({ viewport: { width: 1500, height: 1000 } });
  const errori = [];
  page.on("pageerror", (e) => errori.push(String((e && e.message) || e)));
  await page.addInitScript({ path: join(radice, "tests", "finti", "zona-b-finta-due-programmi.js") });
  await page.route(/gstatic\.com/, (r) => r.abort());

  const url = "http://127.0.0.1:" + server.address().port + "/desktop/index.html";
  const memoria = () => page.evaluate(() => JSON.parse(window.localStorage.getItem("bd-b-finta-v1") || "null"));
  const premi = (sel, testo) => page.evaluate(({ s, t }) => {
    const dentro = document.querySelector(s);
    if (!dentro) return false;
    const b = [...dentro.querySelectorAll("button")].find((x) => String(x.textContent || "").trim() === t);
    if (!b || b.disabled) return false;
    b.click();
    return true;
  }, { s: sel, t: testo });

  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForSelector("#pag-programma-1", { state: "attached", timeout: 20000 });
    await page.evaluate(() => window.BDVAI("programma-1"));
    /* I due tasti devono essere ACCESI (prima del passo 43 erano segnaposto). */
    await page.waitForFunction(() => {
      const b = [...document.querySelectorAll("#programma-attivo .pr-acts button")]
        .find((x) => /Salva in Libreria/.test(String(x.textContent || "")));
      return Boolean(b) && b.disabled === false;
    }, null, { timeout: 25000 });

    const tasti = await page.evaluate(() => [...document.querySelectorAll("#programma-attivo .pr-acts button")]
      .map((b) => ({ testo: String(b.textContent || "").replace(/\s+/g, " ").trim(), spento: b.disabled })));
    assert.ok(tasti.some((t) => /Copia da un altro programma/.test(t.testo) && !t.spento), "il tasto «Copia da un altro programma» non è acceso: " + JSON.stringify(tasti));
    assert.ok(tasti.some((t) => /Salva in Libreria/.test(t.testo) && !t.spento), "il tasto «Salva in Libreria» non è acceso: " + JSON.stringify(tasti));

    /* --- 1. ⭐ Salva in Libreria: pannello, nome proposto, Salva --- */
    assert.equal(await premi("#programma-attivo .pr-acts", "\u2b50 Salva in Libreria"), true, "il tasto Salva in Libreria non risponde");
    const campo = await page.evaluate(() => {
      const box = document.querySelector("#programma-attivo .pr-conf");
      if (!box) return null;
      const i = box.querySelector("input");
      return { titolo: String((box.querySelector(".pr-conf-titolo") || {}).textContent || ""), valore: i ? i.value : "" };
    });
    assert.ok(campo, "il pannello «Salva in Libreria» non si è aperto");
    assert.match(campo.titolo, /Salva in Libreria/);
    assert.equal(campo.valore, "Intensità ottobre-dicembre", "il nome proposto non è quello del programma: " + campo.valore);
    assert.equal(await premi("#programma-attivo .pr-conf", "Salva in Scheletri"), true, "la conferma del salvataggio non risponde");
    await page.waitForFunction(() => {
      const e = document.querySelector("[data-tono]");
      return e && /salvato in Scheletri come/.test(String(e.textContent || ""));
    }, null, { timeout: 20000 }).catch(() => { throw new Error("la riga di stato non dice che lo scheletro è salvato"); });
    const dopoSalva = await memoria();
    const scheletro = (dopoSalva.scheletri || {})[Object.keys(dopoSalva.scheletri || {})[0]];
    assert.ok(scheletro, "lo scheletro non è finito in Scheletri");
    assert.equal(scheletro.tipo, "scheletro");
    assert.equal(scheletro.nome, "Intensità ottobre-dicembre");
    assert.equal(scheletro.esercizi.length, 4, "lo scheletro deve avere i 4 esercizi del programma: " + scheletro.esercizi.length);
    assert.equal(scheletro.schede.length, 2, "lo scheletro deve portare le due schede: " + scheletro.schede.length);

    /* La pagina Scheletri lo mostra davvero (ricarica, poi la linguetta). */
    await page.reload({ waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForSelector("#pag-programma-1", { state: "attached", timeout: 20000 });
    await page.evaluate(() => window.BDVAI("scheletri"));
    await page.waitForFunction(() => {
      const p = document.querySelector("#pag-scheletri");
      return p && /Intensità ottobre-dicembre/.test(String(p.textContent || ""));
    }, null, { timeout: 20000 }).catch(() => { throw new Error("la pagina Scheletri non mostra lo scheletro salvato"); });

    /* --- 2. Copia da un altro programma: 2 esercizi nella scheda B --- */
    await page.evaluate(() => window.BDVAI("programma-1"));
    await page.waitForFunction(() => {
      const b = [...document.querySelectorAll("#programma-attivo .pr-acts button")]
        .find((x) => /Copia da un altro programma/.test(String(x.textContent || "")));
      return Boolean(b) && b.disabled === false;
    }, null, { timeout: 25000 });
    assert.equal(await premi("#programma-attivo .pr-acts", "Copia da un altro programma"), true, "il tasto «Copia da un altro programma» non risponde");
    const pannello = await page.evaluate(() => {
      const box = document.querySelector("#programma-attivo .pr-conf[data-copia-altro]");
      if (!box) return null;
      const prog = box.querySelector('[data-pr-c="copia-programma"]');
      const dest = box.querySelector('[data-pr-c="copia-destinazione"]');
      return {
        programmi: prog ? [...prog.options].map((o) => o.textContent.trim()) : [],
        destinazioni: dest ? [...dest.options].map((o) => o.textContent.trim()) : [],
        esercizi: [...box.querySelectorAll("input[data-copia-es]")].map((i) => i.getAttribute("data-copia-es"))
      };
    });
    assert.ok(pannello, "il pannello «Copia da un altro programma» non si è aperto");
    assert.deepEqual(pannello.programmi, ["Forza vecchia"], "deve poter copiare solo dall'altro programma: " + pannello.programmi.join(","));
    assert.deepEqual(pannello.destinazioni.length, 2, "le schede di destinazione devono essere quelle di questo programma: " + pannello.destinazioni.join(","));
    assert.deepEqual(pannello.esercizi, ["ex-f1", "ex-f2"], "gli esercizi della scheda di partenza: " + pannello.esercizi.join(","));
    /* Spunta tutti e due, destinazione la scheda B, poi Avanti. */
    await page.evaluate(() => {
      const box = document.querySelector("#programma-attivo .pr-conf[data-copia-altro]");
      [...box.querySelectorAll("input[data-copia-es]")].forEach((i) => { i.checked = true; });
      const dest = box.querySelector('[data-pr-c="copia-destinazione"]');
      dest.value = "sh-B";
    });
    assert.equal(await premi("#programma-attivo .pr-conf", "Avanti"), true, "il tasto Avanti non risponde");
    const domanda = String(await page.evaluate(() => {
      const d = document.querySelector("#programma-attivo .pr-conf-domanda");
      return d ? d.textContent : "";
    }));
    assert.match(domanda, /Copio 2 esercizi e 64 serie/, "la conferma deve dire quante righe e dove: " + domanda);
    assert.match(domanda, /alla Scheda B di questo programma/, "la conferma non dice la destinazione: " + domanda);
    assert.equal(await premi("#programma-attivo .pr-conf", "Copia"), true, "la conferma della copia non risponde");
    await page.waitForFunction(() => {
      const e = document.querySelector("[data-tono]");
      return e && /esercizi copiati|esercizio copiato/.test(String(e.textContent || ""));
    }, null, { timeout: 20000 }).catch(() => { throw new Error("la riga di stato non dice che gli esercizi sono copiati"); });
    const dopoCopia = await memoria();
    const destB = dopoCopia.schede["program-v2-sheet-prg-intensita__sh-B"].sheet.exercises;
    assert.equal(destB.length, 4, "la scheda B deve avere 4 righe (2 sue + 2 copiate): " + destB.length);
    assert.deepEqual(destB.slice(0, 2).map((e) => e.name), ["Panca_piana", "Croci_ai_cavi"], "le righe esistenti sono cambiate");
    assert.deepEqual(destB.slice(2).map((e) => e.name), ["Squat", "Stacco_da_terra"], "le righe copiate: " + JSON.stringify(destB.map((e) => e.name)));
    const forza = dopoCopia.schede["program-v2-sheet-prg-forza__sh-A"].sheet.exercises;
    assert.equal(forza.length, 2, "il programma di partenza è cambiato: " + forza.length);

    /* --- 3. Volume e Specializzazione dicono il nome della scheda --- */
    await page.evaluate(() => window.BDVAI("riepilogo-volume"));
    const volume = await page.evaluate(() => {
      const box = document.querySelector("#rv-vivo");
      const et = box ? box.querySelector("[data-scheda-etichetta]") : null;
      const bottoni = box ? [...box.querySelectorAll("[data-scelta-scheda] button")].map((b) => b.textContent.trim()) : [];
      return { etichetta: et ? et.textContent : "", bottoni: bottoni, testo: box ? String(box.textContent || "") : "" };
    });
    assert.match(volume.etichetta, /Programma \u00abIntensità ottobre-dicembre\u00bb \u00b7 schede A, B/, "il Riepilogo volume non dice programma e schede: " + volume.etichetta);
    assert.deepEqual(volume.bottoni, ["Tutte", "Scheda A", "Scheda B"], "manca il selettore della scheda: " + volume.bottoni.join(","));
    assert.equal(/\d+,\d+(?! serie a settimana)/.test(volume.testo.replace(/Media settimana[^0-9]*[0-9]+,[0-9]+/, "")), false, "escono ancora decimali nel Riepilogo volume");

    await page.evaluate(() => window.BDVAI("specializzazione"));
    const spec = await page.evaluate(() => {
      const box = document.querySelector("#sp-corpo");
      const et = box ? box.querySelector("[data-scheda-etichetta]") : null;
      return { etichetta: et ? et.textContent : "", testo: box ? String(box.textContent || "") : "" };
    });
    assert.match(spec.etichetta, /Programma \u00abIntensità ottobre-dicembre\u00bb/, "la Specializzazione non dice il programma: " + spec.etichetta);
    assert.match(spec.testo, /schede A, B/, "la Specializzazione non dice le schede");

    assert.deepEqual(errori, [], "errori di pagina: " + errori.join(" | ").slice(0, 200));
  } finally {
    await page.close();
    await browser.close();
    await new Promise((r) => server.close(r));
  }
});

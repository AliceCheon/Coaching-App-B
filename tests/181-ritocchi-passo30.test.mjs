/* Guardia 181 (passo 30, 28/11/2026) — tre ritocchi piccoli rimasti aperti, più
 * una pulizia dichiarata.
 *
 *  181.1  «Svuota archivio» in Misure non cancella più al primo clic: apre una
 *         conferma in pagina (lo stesso riquadro `.pr-conf` delle altre
 *         conferme), dice quante sessioni e quante misure escono e che tocca
 *         solo la copia in questo browser (B e le schede non si toccano).
 *         «Annulla» non cambia niente; «Svuota l'archivio» svuota davvero; con
 *         l'archivio già vuoto lo dice senza aprire niente.
 *  181.2  il cestino spento (programma in uso) si vede spento: sbiadito, in
 *         grigio e col bordo tratteggiato, e resta non premibile con il
 *         `title`/`aria-label` che dicono perché (guardia 176 già prova il
 *         resto: niente conferma, niente scrittura).
 *  181.3  Study time: la figura cresce in ALTEZZA (85% della carta invece del
 *         41% di prima), non si deforma (`object-fit:contain`), resta dentro
 *         il suo riquadro e le due carte affiancate restano di pari altezza.
 *         Le regole sono dichiarate nel foglio, non messe a mano nel DOM.
 *  181.4  `confrontoSettimana` non è più esportata né definita: nessuno la
 *         chiamava (passo 30 la toglie, dopo che il passo 28 ne aveva tolto
 *         la tabella «Differenze»).
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join, extname } from "node:path";
import { chromium } from "playwright";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const css = readFileSync(join(radice, "desktop", "index.html"), "utf8");

const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript",
  ".mjs": "text/javascript", ".css": "text/css", ".png": "image/png" };

/* Apre la pagina vera con il finto Firestore (11 finti non toccano il cloud),
 * esegue `prova(page)` e chiude tutto: un browser lasciato aperto terrebbe in
 * vita la corsa. */
async function conPagina(prova, larghezza) {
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
    try { browser = await chromium.launch(canale ? { channel: canale } : {}); break; }
    catch (e) { ultimo = e; }
  }
  assert.ok(browser, "nessun browser per Playwright: " + (ultimo && ultimo.message));
  const page = await browser.newPage({ viewport: { width: larghezza || 1440, height: 1000 } });
  const errori = [];
  page.on("pageerror", (e) => errori.push(String((e && e.message) || e)));
  await page.route(/gstatic\.com/, (r) => r.abort());
  await page.addInitScript({ path: join(radice, "tests", "finti", "zona-b-finta-browser.js") });
  await page.goto("http://127.0.0.1:" + server.address().port + "/desktop/index.html",
    { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForSelector("#pag-misure", { state: "attached", timeout: 20000 });
  await page.waitForTimeout(1500);
  try {
    return await prova(page, errori);
  } finally {
    await page.close();
    await browser.close();
    await new Promise((r) => server.close(r));
  }
}

/* ---------- 181.1 · Misure: il blocco non c'è più, la tab sì ------------ */

/* Passo 127 — Alice (22/12, messaggio 24197831): «rimuovi registra, importa,
 * storico perché non serve visto che i dati arrivano dal telefono e c'è già la
 * parte alta della pagina». Questa prova la fa girare in un browser vero: il
 * blocco non c'è, l'archivio della pagina sì, e la tab nella forma della foto
 * mostra quello che arriva (con le zone della sagoma che si cliccano). */
test("181.1 Misure: via «registra / importa / storico», la tab mostra i dati e le zone si cliccano", async () => {
  await conPagina(async (page) => {
    const prima = await page.evaluate(() => {
      window.BDVAI("misure");
      window.BDM.ingest([
        { data: "2026-10-01", peso: 61.2, circ: { vita: 72, fianchi: 98, torace: 88, braccioRil: 30 }, pl7: { tricipite: [12, 14, 13], addome: [18, 19, 17] } },
        { data: "2026-10-15", peso: 61.8, circ: { vita: 71, coscia: 56 }, pl7: { addome: [17, 18, 18] } },
        { data: "2026-11-01", peso: 62.1, circ: { vita: 70 }, pl7: {} }
      ], { fonte: "prova 181" });
      window.BDM.render();
      return {
        sessioni: window.BDM.all().sessioni.length,
        nodi: ["ms-reset", "ms-reset-conf", "ms-stor", "ms-in", "ms-import", "ms-rows", "ms-copy", "ms-save"].filter((id) => document.getElementById(id)),
        titolo: (document.getElementById("pag-misure").textContent || "").indexOf("Registra, importa, storico") >= 0,
        righe: [...document.querySelectorAll("#mv-vivo [data-distretto]")].map((r) => r.getAttribute("data-distretto")),
        scelta: document.getElementById("mv-vivo").getAttribute("data-scelta"),
        b: window.localStorage.getItem("bd-b-finta-v1")
      };
    });
    assert.equal(prima.sessioni, 3, "le tre sessioni di prova non sono entrate nell'archivio");
    assert.deepEqual(prima.nodi, [], "il blocco «registra / importa / storico» è ancora in pagina: " + prima.nodi.join(", "));
    assert.equal(prima.titolo, false, "il titolo del blocco rimosso è ancora nella tab");

    /* La tab mostra le misure vere dell'ultima rilevazione, e le righe sono
     * quelle che hanno un dato nello storico (non le tredici della foto). */
    assert.equal(prima.scelta, "2026-11-01", "la tab non si è fermata sull'ultima rilevazione");
    assert.deepEqual(prima.righe, ["torace", "braccioRil", "vita", "fianchi", "coscia"],
      "le righe della tabella non sono le misure con un dato, nell'ordine della foto: " + prima.righe.join(", "));
    assert.equal(prima.b, null, "la pagina ha scritto su B senza che nessuno glielo chiedesse");

    /* Il clic su una zona della sagoma: la riga si evidenzia e arriva in vista. */
    const zona = await page.evaluate(() => {
      const m = document.querySelector('#mv-vivo [data-sagome] .sg-m[data-cod="A"]');
      if (!m) return { c: false };
      return { c: m.classList.contains("sg-m-clic"), tab: m.getAttribute("tabindex"), ruolo: m.getAttribute("role") };
    });
    assert.ok(zona.c, "la zona accesa della vita non è cliccabile");
    assert.equal(zona.tab, "0", "la zona accesa non si raggiunge con Tab");
    assert.equal(zona.ruolo, "button", "la zona accesa non è un tasto");

    await page.locator('#mv-vivo [data-sagome] .sg-m[data-cod="A"]').click({ force: true });
    await page.waitForTimeout(250);
    const dopoClic = await page.evaluate(() => {
      const riga = document.querySelector('#mv-vivo [data-distretto="vita"]');
      const r = riga.getBoundingClientRect();
      return {
        scelta: riga.classList.contains("mv-riga-scelta"),
        segnata: riga.getAttribute("data-scelta-riga"),
        zona: document.querySelector('#mv-vivo [data-sagome] .sg-m[data-cod="A"]').classList.contains("sg-m-scelto"),
        inVista: r.top >= 0 && r.bottom <= window.innerHeight + 1
      };
    });
    assert.equal(dopoClic.scelta, true, "il clic sulla zona non ha evidenziato la riga della vita");
    assert.equal(dopoClic.segnata, "1");
    assert.equal(dopoClic.zona, true, "la zona non resta segnata dopo il clic");
    assert.ok(dopoClic.inVista, "la riga selezionata non è stata portata in vista");

    /* Una zona spenta non è un bottone: niente Tab, niente role. */
    const spenta = await page.evaluate(() => {
      const m = document.querySelector('#mv-vivo [data-sagome] .sg-m[data-cod="D"]');
      return m ? { tab: m.getAttribute("tabindex"), ruolo: m.getAttribute("role"), aria: m.getAttribute("aria-hidden") } : null;
    });
    if (spenta) {
      assert.equal(spenta.tab, null, "una zona spenta sta nel giro del Tab");
      assert.equal(spenta.ruolo, null, "una zona spenta è un bottone finto");
      assert.equal(spenta.aria, "true");
    }
  }, 1360);
});

/* ---------- 181.2 · il cestino spento si vede spento --------------------- */

test("181.2 il cestino spento (programma in uso) ha un aspetto distinto e resta non premibile", async () => {
  await conPagina(async (page) => {
    await page.evaluate(() => window.BDVAI("archivio"));
    await page.waitForTimeout(1200);
    const m = await page.evaluate(() => {
      const b = document.querySelector("#archivio-corpo .pg-cestino");
      if (!b) return null;
      const leggi = () => {
        const s = getComputedStyle(b);
        return { opacita: Number(s.opacity), filtro: s.filter, bordo: s.borderTopStyle,
          colore: s.color, cursore: s.cursor, larghezza: Math.round(b.getBoundingClientRect().width) };
      };
      const spento = leggi();
      /* Lo stesso tasto, acceso: così il confronto è sullo stesso elemento e
       * sulla stessa pagina, non su due stili diversi. */
      b.disabled = false;
      const acceso = leggi();
      b.disabled = true;
      return {
        spento, acceso,
        classi: b.className,
        aria: b.getAttribute("aria-label"),
        ariaDisabilitato: b.getAttribute("aria-disabled"),
        titolo: b.getAttribute("title"),
        premuto: (() => {
          let conferme = 0;
          const guarda = () => document.querySelectorAll(".cestino-programma-modale").length;
          b.click();
          conferme = guarda();
          return conferme;
        })()
      };
    });
    assert.ok(m, "l'Archivio non ha montato il cestino del programma in uso");
    assert.match(m.classi, /pg-cestino/, "il tasto non ha la classe del cestino: " + m.classi);

    /* Spento: sbiadito e in grigio, con il bordo tratteggiato. */
    assert.ok(m.spento.opacita <= 0.35,
      "il cestino spento non è sbiadito (opacità " + m.spento.opacita + "): si distingue male da quello acceso");
    assert.match(m.spento.filtro, /grayscale/, "il cestino spento non è in grigio: " + m.spento.filtro);
    assert.equal(m.spento.bordo, "dashed", "il cestino spento non ha il bordo tratteggiato: " + m.spento.bordo);
    assert.equal(m.spento.cursore, "not-allowed", "il cursore del cestino spento non dice «non si può»");
    /* Acceso: pieno, a colori, col bordo pieno. */
    assert.ok(m.acceso.opacita >= 0.9,
      "il cestino acceso è sbiadito anche lui (opacità " + m.acceso.opacita + "): i due stati si confondono");
    assert.equal(m.acceso.filtro, "none", "il cestino acceso è in grigio anche lui: " + m.acceso.filtro);
    assert.equal(m.acceso.bordo, "solid", "il cestino acceso ha il bordo tratteggiato anche lui: " + m.acceso.bordo);
    assert.ok(m.acceso.opacita - m.spento.opacita >= 0.5, "i due stati sono troppo simili per vederli a colpo d'occhio");

    /* Le parole che spiegano perché restano. */
    assert.match(String(m.titolo || ""), /programma in uso/, "il cestino spento ha perso il motivo nel title");
    assert.match(String(m.titolo || ""), /aprine un altro/, "il title non dice cosa fare");
    assert.match(String(m.aria || ""), /programma in uso/, "il cestino spento ha perso il motivo nell'aria-label");
    assert.equal(m.ariaDisabilitato, "true", "manca aria-disabled sul tasto spento");
    assert.equal(m.premuto, 0, "il cestino spento ha aperto la conferma di eliminazione");
  });
});

/* ---------- 181.3 · Study time: la figura riempie l'altezza -------------- */

test("181.3 Study time: la figura cresce in altezza senza deformarsi e le carte restano pari", async () => {
  /* Le regole sono dichiarate nel foglio (non messe a mano nel DOM). */
  const regolaFigura = /#pag-study-time \.st-fig:not\(\.st-fig-wide\)\{([^}]*)\}/.exec(css);
  assert.ok(regolaFigura, "manca la regola della figura laterale (st-fig:not(.st-fig-wide))");
  assert.match(regolaFigura[1], /width:\s*auto/, "la figura non ha la larghezza automatica: " + regolaFigura[1]);
  assert.match(regolaFigura[1], /max-width:\s*calc\(100%/, "la figura non è frenata rispetto al testo: " + regolaFigura[1]);
  const regolaImg = /#pag-study-time \.st-fig:not\(\.st-fig-wide\) img\{([^}]*)\}/.exec(css);
  assert.ok(regolaImg, "manca la regola dell'immagine laterale");
  assert.match(regolaImg[1], /width:\s*auto/, "l'immagine non ha la larghezza automatica: " + regolaImg[1]);
  const base = /#pag-study-time \.st-fig img\{([^}]*)\}/.exec(css);
  assert.ok(base, "manca la regola base dell'immagine");
  assert.match(base[1], /height:\s*100%/, "l'immagine non è alta quanto il riquadro: " + base[1]);
  assert.match(base[1], /object-fit:\s*contain/, "l'immagine può deformarsi (manca object-fit:contain)");
  const regolaTesto = /#pag-study-time \.st-card:not\(\.st-wide\) \.st-txt\{([^}]*)\}/.exec(css);
  assert.ok(regolaTesto, "manca il minimo della colonna di testo");
  const minimo = Number(/min-width:\s*(\d+)px/.exec(regolaTesto[1])[1]);
  assert.ok(minimo >= 160 && minimo <= 240, "il minimo del testo è " + minimo + " px: o troppo stretto o inutile");

  const m = await conPagina(async (page) => {
    await page.evaluate(() => window.BDVAI("study-time"));
    await page.waitForTimeout(900);
    return page.evaluate(() => {
      const carte = [...document.querySelectorAll("#pag-study-time .st-card")];
      const carta = carte.find((c) => (c.textContent || "").includes("Muscoli adduttori"));
      if (!carta) return null;
      const figura = carta.querySelector(".st-fig");
      const img = figura.querySelector("img");
      const rf = figura.getBoundingClientRect();
      const rc = carta.getBoundingClientRect();
      const scala = Math.min(rf.width / img.naturalWidth, rf.height / img.naturalHeight);
      const disegnata = { larghezza: img.naturalWidth * scala, altezza: img.naturalHeight * scala };
      /* Le altre carte della stessa riga (stesso bordo superiore). */
      const riga = carte.filter((c) => Math.abs(c.getBoundingClientRect().top - rc.top) < 2);
      return {
        carta: { larghezza: Math.round(rc.width), altezza: Math.round(rc.height) },
        figura: { larghezza: Math.round(rf.width), altezza: Math.round(rf.height) },
        disegnata: { larghezza: Math.round(disegnata.larghezza), altezza: Math.round(disegnata.altezza) },
        riempimento: disegnata.altezza / rf.height,
        riempimentoLarghezza: disegnata.larghezza / rf.width,
        dentro: disegnata.larghezza <= rf.width + 0.5 && disegnata.altezza <= rf.height + 0.5,
        oggetto: getComputedStyle(img).objectFit,
        naturale: { larghezza: img.naturalWidth, altezza: img.naturalHeight },
        riga: riga.map((c) => Math.round(c.getBoundingClientRect().height)),
        quante: carta.parentElement ? carta.parentElement.children.length : 0
      };
    });
  });
  assert.ok(m, "nella pagina non c'è la carta «Muscoli adduttori»");

  /* Prima del passo 30: 173 px di figura su 424 (41%), larga 206 su 435. */
  assert.ok(m.riempimento >= 0.78,
    "la figura non è cresciuta in altezza: riempie il " + Math.round(m.riempimento * 100) + "% del riquadro (prima 41%)");
  assert.ok(m.riempimentoLarghezza >= 0.95,
    "la figura non usa la larghezza che le spetta: " + Math.round(m.riempimentoLarghezza * 100) + "%");
  assert.equal(m.oggetto, "contain", "l'immagine non è dichiarata `contain`: può deformarsi");
  assert.ok(m.dentro, "l'immagine esce dal suo riquadro: " + JSON.stringify(m.disegnata) + " in " + JSON.stringify(m.figura));
  assert.ok(m.disegnata.larghezza >= 350,
    "la figura è ancora piccola: " + m.disegnata.larghezza + " px di larghezza (prima 206)");
  /* Le carte affiancate restano di pari altezza (la riga della griglia). */
  assert.ok(m.riga.length >= 2, "la carta non ha una vicina di riga: " + JSON.stringify(m.riga));
  assert.ok(Math.max(...m.riga) - Math.min(...m.riga) <= 1,
    "le carte affiancate non sono di pari altezza: " + JSON.stringify(m.riga));
});

/* ---------- 181.4 · `confrontoSettimana` non c'è più --------------------- */

test("181.4 confrontoSettimana non è più né esportata né definita", async () => {
  const sorgente = readFileSync(join(radice, "comune", "programma-consultabile.js"), "utf8");
  assert.ok(sorgente.indexOf("confrontoSettimana") === -1,
    "in comune/programma-consultabile.js c'è ancora confrontoSettimana");
  const modulo = await import("../comune/programma-consultabile.js");
  assert.equal("confrontoSettimana" in modulo, false,
    "confrontoSettimana è ancora esportata: " + Object.keys(modulo).filter((k) => /confronto/i.test(k)).join(", "));
  /* Le funzioni che il blocco Volume usa davvero restano. */
  for (const nome of ["variazionePct", "settimaneDelConfronto", "confrontoProgrammi", "grandezzeProgramma"]) {
    assert.equal(typeof modulo[nome], "function", "manca " + nome + ": il confronto non si monta più");
  }
  /* E nessuno la chiama in giro. */
  for (const cartella of ["comune", "desktop", "tests"]) {
    const trovati = [];
    const guarda = (dir) => {
      for (const voce of readdirSync(dir, { withFileTypes: true })) {
        const pieno = join(dir, voce.name);
        if (voce.isDirectory()) { if (voce.name !== "node_modules") guarda(pieno); }
        else if (/\.(m?js|html)$/.test(voce.name) && pieno !== fileURLToPath(import.meta.url)) {
          const testo = readFileSync(pieno, "utf8");
          if (testo.indexOf("confrontoSettimana") > -1) trovati.push(pieno);
        }
      }
    };
    guarda(join(radice, cartella));
    assert.deepEqual(trovati, [], "qualcuno chiama ancora confrontoSettimana: " + trovati.join(", "));
  }
});

/* tests/197-telefono.test.mjs — passo 56: la pagina del telefono, identica al mockup.
 *
 * Alice: «lo voglio UGUALE IDENTICO». La tavola `mockup-telefono.html` ha venti
 * schermate dentro i telefoni più la tavola delle espressioni della Diva; qui
 * diventa UNA app da telefono, una schermata per volta, senza la cornice e
 * senza la barra di stato finta.
 *
 * La guardia carica la pagina VERA (mobile/index.html) e il suo modulo VERO
 * (mobile/telefono.js) dentro jsdom, poi tocca la barra e i tasti come farebbe
 * un pollice: se una schermata non si apre o perde il suo titolo, cade qui.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM, VirtualConsole } from "jsdom";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const html = readFileSync(join(radice, "mobile", "index.html"), "utf8");
const codice = readFileSync(join(radice, "mobile", "telefono.js"), "utf8");

function pagina() {
  const vc = new VirtualConsole();
  const dom = new JSDOM(html, {
    runScripts: "outside-only",
    url: "http://localhost/mobile/index.html",
    virtualConsole: vc,
    pretendToBeVisual: true
  });
  dom.window.eval(codice);
  return dom;
}

const testo = (dom) => dom.window.document.getElementById("telefono").textContent.replace(/\s+/g, " ");

/* Le venti schermate della tavola, con la frase che le riconosce. */
const TAVOLA = [
  ["casa", "Il tuo spazio"],
  ["workout", "Progresso"],
  ["live", "Esercizio 1 / 7"],
  ["recupero", "RECUPERO"],
  ["salva", "In coda (1 esercizio)"],
  ["feedback", "Com'è andata?"],
  ["fine", "Hai terminato l'allenamento!"],
  ["logbook", "Solo le ultime 5"],
  ["alimentazione", "Calorie di oggi"],
  ["dopomangiato", "Dopo mangiato"],
  ["corpo", "Trend (ultimi 30 giorni)"],
  ["circonferenze", "Circonferenze"],
  ["pliche", "Misure in mm: tre rilevazioni per plica, le fai tu."],
  ["altro", "Sincronizzazione con il PC"],
  ["mieidati", "I miei dati"],
  ["limitazioni", "Limitazioni e dolori"],
  ["questionario", "Questionario settimanale"],
  ["checkin", "Check-in settimanale"],
  ["anamnesi", "Anamnesi"],
  ["backup", "File di backup"]
];

test("197.01 le cinque voci della barra sono quelle del mockup", () => {
  const dom = pagina();
  const voci = Array.from(dom.window.document.querySelectorAll(".nav > [data-nav]")).map((n) => n.textContent.trim());
  assert.deepEqual(voci, ["Dashboard", "Workout", "Alimentazione", "Corpo", "Altro"]);
  assert.equal(dom.window.document.querySelectorAll("[data-nav].on").length, 1, "una sola voce accesa per volta");
});

test("197.02 ogni schermata della tavola si apre e porta il suo titolo", () => {
  const dom = pagina();
  const api = dom.window.BD_TELEFONO;
  TAVOLA.forEach(([id, frase]) => {
    api.vai(id, false);
    assert.equal(api.vista(), id, "la schermata «" + id + "» non si è aperta");
    assert.ok(testo(dom).includes(frase), "in «" + id + "» manca la frase «" + frase + "»");
  });
});

test("197.03 tutte le venti schermate della tavola ci sono, più l'aspetto", () => {
  const api = pagina().window.BD_TELEFONO;
  TAVOLA.forEach(([id]) => assert.ok(api.schermate.includes(id), "manca la schermata " + id));
  assert.ok(api.schermate.includes("aspetto"), "manca la schermata del tema e delle espressioni");
  assert.equal(api.schermate.length, TAVOLA.length + 1, "schermate in più o in meno della tavola: " + api.schermate.length);
});

test("197.04 la barra porta alla schermata della voce, e una sola è accesa", () => {
  const dom = pagina();
  const d = dom.window.document;
  const corpo = d.querySelector('.nav > [data-nav="Corpo"]');
  corpo.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true }));
  assert.equal(dom.window.BD_TELEFONO.vista(), "corpo");
  assert.ok(testo(dom).includes("Trend (ultimi 30 giorni)"));
  assert.equal(d.querySelectorAll("[data-nav].on").length, 1);
  assert.equal(d.querySelector('.nav > [data-nav="Corpo"]').className, "on");
});

test("197.05 il check-in settimanale ha i suoi campi", () => {
  const dom = pagina();
  const d = dom.window.document;
  dom.window.BD_TELEFONO.vai("checkin", false);
  const gruppi = Array.from(d.querySelectorAll("[data-chk]")).map((g) => g.dataset.chk);
  assert.deepEqual(gruppi, ["fame", "voglie", "pensiero_cibo", "gonfiore", "pesantezza", "difficolta_pasti", "libido", "sostenibilita"]);
  gruppi.forEach((k) => assert.equal(d.querySelectorAll('[data-chk="' + k + '"] button').length, 10, "il segnale " + k + " non ha dieci tacche"));
  assert.ok(d.getElementById("chkComp"), "manca la compliance dei pasti");
  assert.ok(d.getElementById("chkNota"), "manca la nota libera");
  assert.ok(d.getElementById("chkData"), "manca la data del check-in");
  assert.equal(d.querySelectorAll('[data-chk="fame"] button.on').length, 0, "all'apertura nessun segnale è toccato");
});

test("197.06 i segnali si accendono uno alla volta, e si spengono col secondo tocco", () => {
  const dom = pagina();
  const d = dom.window.document;
  dom.window.BD_TELEFONO.vai("casa", false);
  const gruppo = d.querySelector('[data-sig="energia"]');
  const [uno, due] = gruppo.querySelectorAll("button");
  uno.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true }));
  due.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true }));
  assert.equal(gruppo.querySelectorAll(".on").length, 1, "due segnali accesi insieme");
  assert.ok(due.classList.contains("on"));
  due.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true }));
  assert.equal(gruppo.querySelectorAll(".on").length, 0, "il secondo tocco non spegne");
});

test("197.07 il tema chiaro si attiva dallo stesso interruttore della testata", () => {
  const dom = pagina();
  const d = dom.window.document;
  assert.equal(d.body.dataset.theme, "dark", "si parte dal tema scuro");
  const tasto = d.querySelector("[data-tema]");
  tasto.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true }));
  assert.equal(d.body.dataset.theme, "light", "il tema chiaro non si attiva");
  assert.equal(d.querySelector("[data-tema]").textContent.trim(), "☀");
  tasto.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true }));
  assert.equal(d.body.dataset.theme, "dark", "non si torna al tema scuro");
});

test("197.08 niente immagini o fogli remoti: il telefono vive da solo", () => {
  const insieme = html + codice;
  assert.ok(!/<img\b/i.test(insieme), "c'è un <img> nella pagina");
  assert.ok(!/https?:\/\//i.test(insieme), "c'è un indirizzo remoto nella pagina");
  assert.ok(!/fonts\.googleapis|cdn\.|cloudflareinsights/i.test(insieme), "c'è una CDN nella pagina");
});

test("197.09 nessuna cornice: niente tavola, niente barra di stato finta", () => {
  const insieme = html + codice;
  assert.ok(!/class="phone"/.test(insieme), "è rimasta la cornice del telefono");
  assert.ok(!/class="board"/.test(insieme), "è rimasta la tavola");
  assert.ok(!/class="status"/.test(insieme), "è rimasta la barra di stato finta");
  assert.ok(html.includes("viewport-fit=cover"), "manca viewport-fit=cover per la tacca");
  assert.match(html, /env\(safe-area-inset/);
  assert.ok(/>09:00</.test(insieme) === false, "è rimasta l'ora finta della barra di stato");
});

test("197.10 il guscio è 390×844 scalato sullo schermo", () => {
  assert.match(html, /#telefono\{[^}]*width:390px;height:844px/);
  assert.match(html, /#telefono\{[^}]*grid-template-rows:auto 1fr/);
  assert.match(codice, /Math\.min\(w \/ 390, h \/ 844\)/);
});

test("197.11 i valori d'esempio stanno in cima al JS, in un oggetto dichiarato", () => {
  assert.match(codice, /DATI — VALORI D'ESEMPIO, NON DATI VERI/);
  const doveDati = codice.indexOf("const DATI = {");
  const doveSchermo = codice.indexOf("function casa()");
  assert.ok(doveDati > 0 && doveDati < doveSchermo, "DATI non sta in cima al codice delle schermate");
  const dom = pagina();
  const d = dom.window.BD_TELEFONO.DATI;
  ["atleta", "recupero", "checkin", "sedute"].forEach((k) => assert.ok(k in d, "DATI non ha «" + k + "»"));
});

test("197.12 una sola schermata per volta: la finestra delle espressioni non resta appesa", () => {
  const dom = pagina();
  const d = dom.window.document;
  dom.window.BD_TELEFONO.vai("feedback", false);
  assert.equal(d.querySelectorAll("#strati .mo").length, 1, "la finestra «Com'è andata?» non si è aperta");
  dom.window.BD_TELEFONO.vai("casa", false);
  assert.equal(d.querySelectorAll("#strati .mo").length, 0, "la finestra è rimasta aperta sulla schermata dopo");
});

test("197.13 i tasti di scrittura non fingono un salvataggio riuscito", () => {
  /* In questo passo la pagina è una copia: i tasti «Salva» dicono la verità
   * invece di far credere che i dati siano partiti. */
  assert.ok(codice.includes("salvaFinto"), "manca la risposta dei tasti Salva");
  assert.ok(!/localStorage/.test(codice), "la copia del mockup non deve scrivere nel telefono");
  assert.ok(!/getDocs|firebase\.|app-config-b\.js.*firebase/i.test(codice), "nessuna lettura Firestore in questo passo");
});

/* --- passo 57: la splash di apertura, quella del PC, anche sul telefono ---- */
test("197.14 la splash è quella del PC, con i suoi testi", () => {
  const dom = pagina();
  const d = dom.window.document;
  const sp = d.getElementById("premiumSplash");
  assert.ok(sp, "manca la splash di avvio");
  const card = sp.textContent.replace(/\s+/g, " ").trim();
  assert.ok(card.includes("BD"), "manca il monogramma BD");
  assert.ok(card.includes("BARBELL DIVA"), "manca il titolo del PC");
  assert.ok(card.includes("Lift. Slay. Repeat."), "manca il sottotitolo del PC");
  assert.ok(card.includes("Loading your empire…"), "manca la riga di caricamento del PC");
  assert.ok(sp.querySelector(".premium-loader"), "manca la barra che si riempie");
  assert.equal(sp.getAttribute("role"), "status", "la splash non è annunciata come stato");
  assert.equal(sp.getAttribute("aria-live"), "polite");
  assert.equal(sp.getAttribute("aria-hidden"), null, "da visibile non deve essere nascosta ai lettori di schermo");
  assert.equal(sp.querySelector(".premium-monogram").getAttribute("aria-hidden"), "true", "il monogramma è decorativo e va nascosto");
  assert.equal(sp.querySelector(".premium-loader").getAttribute("aria-hidden"), "true", "la barra è decorativa e va nascosta");
});

test("197.15 la splash copre tutto lo schermo e il monogramma si adatta", () => {
  assert.match(html, /#premiumSplash\{[^}]*position:fixed;inset:0/, "la splash non è a tutto schermo");
  assert.ok(html.indexOf('id="premiumSplash"') > html.indexOf('id="cornice"'), "la splash sta dentro la cornice: verrebbe scalata e lascerebbe bande");
  assert.match(html, /\.premium-monogram\{[^}]*width:clamp\(68px,18vmin,190px\)/, "il monogramma non si misura sul lato corto");
  assert.match(html, /\.premium-monogram\{[^}]*font-size:clamp\(/, "la scritta BD non si adatta");
  assert.match(html, /prefers-reduced-motion:reduce/, "manca la variante senza movimento");
  assert.ok(!/https?:\/\//.test(html.slice(html.indexOf("premium") , html.indexOf("premium") + 4000)), "la splash tira dentro una risorsa remota");
});

test("197.16 la splash sparisce da sola dopo l'avvio, con la sua dissolvenza", async () => {
  const dom = pagina();
  const d = dom.window.document;
  assert.ok(d.getElementById("premiumSplash"), "la splash non c'è all'apertura");
  await new Promise((r) => setTimeout(r, 950));
  const ancora = d.getElementById("premiumSplash");
  assert.ok(ancora, "la splash è sparita prima dei 900 ms minimi");
  assert.ok(ancora.classList.contains("is-hidden"), "manca la classe della dissolvenza");
  assert.equal(ancora.getAttribute("aria-hidden"), "true", "mentre svanisce non è nascosta ai lettori di schermo");
  await new Promise((r) => setTimeout(r, 400));
  assert.equal(d.getElementById("premiumSplash"), null, "dopo la dissolvenza la splash resta nel DOM");
  assert.match(codice, /const SPLASH_MINIMO = 900;/);
  assert.match(codice, /const SPLASH_DISSOLVENZA = 300;/);
});

test("197.17 la splash non torna cambiando schermata", async () => {
  const dom = pagina();
  const d = dom.window.document;
  await new Promise((r) => setTimeout(r, 1300));
  assert.equal(d.getElementById("premiumSplash"), null);
  dom.window.BD_TELEFONO.vai("corpo", false);
  dom.window.BD_TELEFONO.vai("casa", false);
  assert.equal(d.getElementById("premiumSplash"), null, "la splash è ricomparsa navigando");
  assert.ok(!d.body.textContent.includes("Loading your empire"), "la scritta della splash resta nella pagina");
});

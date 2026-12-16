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
  ["corpo", "Trend delle pesate"],
  ["circonferenze", "Circonferenze"],
  ["pliche", "Misure in mm: tre rilevazioni per plica, le fai tu."],
  ["altro", "Sincronizzazione con il PC"],
  ["mieidati", "I miei dati"],
  ["limitazioni", "Limitazioni e dolori"],
  ["questionario", "Questionario settimanale"],
  ["anamnesi", "Anamnesi"],
  ["backup", "Backup non ancora attivo"]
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
  assert.ok(testo(dom).includes("Trend delle pesate"));
  assert.equal(d.querySelectorAll("[data-nav].on").length, 1);
  assert.equal(d.querySelector('.nav > [data-nav="Corpo"]').className, "on");
});

test("197.05 il questionario settimanale ha le sue voci, comprese libido, sostenibilità e compliance", () => {
  const dom = pagina();
  const d = dom.window.document;
  dom.window.BD_TELEFONO.vai("questionario", false);
  const voti = Array.from(d.querySelectorAll("[data-q]")).map((g) => g.dataset.q);
  ["q9", "q10", "q11", "q12", "q13", "q14", "q15", "q16", "libido", "sostenibilita"].forEach((k) => {
    assert.ok(voti.includes(k), "manca la voce " + k);
    assert.equal(d.querySelectorAll('[data-q="' + k + '"] button').length, 10, "la voce " + k + " non ha dieci tacche");
  });
  assert.ok(d.getElementById("qsComp"), "manca la compliance dei pasti");
  assert.ok(d.getElementById("qsNota"), "manca la nota libera");
  assert.ok(d.getElementById("qsData"), "manca la data del questionario");
  assert.equal(d.querySelectorAll('[data-q="libido"] button.on').length, 0, "all'apertura nessuna voce è toccata");
});

test("197.05b una sola schermata per ritmo: il check-in settimanale non esiste più", () => {
  const dom = pagina();
  const api = dom.window.BD_TELEFONO;
  assert.equal(api.schermate.includes("checkin"), false, "la schermata «checkin» è ancora lì");
  dom.window.BD_TELEFONO.vai("altro", false);
  assert.equal(dom.window.document.querySelector('[data-vai="checkin"]'), null, "resta il tassello che apre il check-in");
  assert.doesNotMatch(testo(dom), /Check-in settimanale/);
  const posti = [];
  api.vai("casa", false);
  if (dom.window.document.querySelector('[data-checkin-salva]')) posti.push("dashboard");
  api.vai("altro", false);
  if (dom.window.document.querySelector('[data-vai="questionario"]')) posti.push("altro");
  api.vai("alimentazione", false);
  if (dom.window.document.querySelector("[data-dopo-mangiato]")) posti.push("alimentazione");
  assert.deepEqual(posti, ["dashboard", "altro", "alimentazione"], "i posti che chiedono qualcosa devono essere tre");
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

test("197.10 il guscio è fluido: 100% per 100vh/100dvh, niente più 390×844 fissi", () => {
  /* passo 58 e poi 59: il contenitore prende la misura dello schermo, non si
   * scala più col transform. In verticale il tetto di 430 px tiene la resa del
   * telefono identica a prima. */
  assert.match(html, /#telefono\{[^}]*width:100%;height:100vh;height:100dvh/, "il contenitore non è fluido");
  assert.match(html, /#telefono\{[^}]*max-width:430px/, "manca il tetto di 430 px della colonna telefono");
  assert.match(html, /#telefono\{[^}]*display:flex;flex-direction:column/, "il contenitore non è una colonna flex");
  assert.ok(!/#telefono\{[^}]*width:390px/.test(html), "è rimasta la larghezza fissa di 390 px");
  assert.ok(!/height:844px/.test(html), "è rimasta l'altezza fissa di 844 px");
  assert.ok(!/Math\.min\(w \/ 390/.test(codice), "il modulo scala ancora sul 390×844");
  assert.ok(!/style\.transform = "scale\(/.test(codice), "il modulo applica ancora una scala al contenitore");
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

/* --- passo 58: lo schermo esterno largo, due colonne ---------------------- */
test("197.18 lo schermo largo apre il layout a due colonne che stringono", () => {
  assert.match(html, /@media \(min-aspect-ratio:4\/5\),\(min-width:700px\),\(max-height:480px\)/, "manca la media query dello schermo largo");
  assert.match(html, /#schermo\{display:grid;grid-template-columns:minmax\(0,1\.05fr\) minmax\(0,\.95fr\);gap:12px/, "le card non passano su due colonne che stringono");
  assert.match(html, /#telefono\{max-width:none;margin:0\}/, "sullo schermo largo il tetto di 430 px resta: farebbe le bande");
  assert.match(html, /#schermo>\*\{min-width:0;max-width:100%\}/, "senza min-width:0 le card larghe sfondano la colonna");
});

test("197.19 in largo la Dashboard mette il recupero a destra e il check-in sotto", () => {
  assert.match(html, /#schermo\[data-vista="casa"\]>\.greet\{grid-column:1\}/, "il saluto non è in prima colonna");
  assert.match(html, /#schermo\[data-vista="casa"\]>\.readiness\{grid-column:2\}/, "il recupero non è in seconda colonna");
  assert.match(html, /#schermo\[data-vista="casa"\]>\.ck-oggi\{grid-column:1\/-1\}/, "il check-in non prende tutta la larghezza");
  /* la riga non si fissa a mano: su 800×360 il recupero era più alto della
     riga e finiva sopra la card sotto di lui. */
  assert.ok(!/#schermo\[data-vista="casa"\][^{]*\{grid-column:[^}]*grid-row:/.test(html), "la Dashboard fissa ancora le righe a mano");
  const dom = pagina();
  const d = dom.window.document;
  assert.equal(d.getElementById("schermo").dataset.vista, "casa", "la schermata non dice quale è: le regole della Dashboard non si agganciano");
  dom.window.BD_TELEFONO.vai("workout", false);
  assert.equal(d.getElementById("schermo").dataset.vista, "workout", "cambiando schermata l'etichetta non si aggiorna");
});

test("197.20 la barra in basso scende a 56 px e le voci si distanziano", () => {
  assert.match(html, /\.nav\{height:56px;padding:4px clamp\(/, "la barra in largo non è da 56 px");
  assert.match(html, /\.nav\{height:56px;[^}]*gap:clamp\(/, "le cinque voci non si distanziano");
  assert.match(html, /#schermo\{[^}]*padding-bottom:calc\(56px \+ clamp\(/, "lo schermo non lascia lo spazio della barra bassa");
  assert.match(html, /\.screen\{overflow-y:auto/, "la schermata non scorre più in verticale");
});

test("197.21 le misure crescono con lo schermo, senza scendere sotto il telefono", () => {
  assert.match(html, /\.greet h1\{font-size:clamp\(25px,3\.1vmin,32px\)\}/, "il titolo non si misura sul lato corto");
  assert.match(html, /\.ring span\{font-size:clamp\(19px,2\.6vmin,30px\)\}/, "il numero del cerchio non è fra 26 e 30");
  assert.match(html, /\.card\{padding:clamp\(13px,1\.5vmin,22px\)/, "i padding delle card non crescono");
  assert.match(html, /\.timer \.big\{font-size:clamp\(56px,6\.8vmin,76px\)\}/, "il cronometro non è moderato");
  assert.ok(!/https?:\/\//.test(html.slice(html.indexOf("@media (min-aspect-ratio"))), "il blocco largo tira dentro una risorsa remota");
});

/* --- passo 59: schermo esterno pieno, colonne che stringono, testi a capo -- */
test("197.22 il guscio è fissato ai bordi e prende tutta l'altezza", () => {
  assert.match(html, /html,body\{height:100%;margin:0;overflow:hidden\}/, "html e body non prendono il 100% con margine zero");
  assert.match(html, /#cornice\{position:fixed;inset:0;/, "il guscio non è fissato ai quattro bordi");
  assert.match(html, /#telefono\{[^}]*height:100vh;height:100dvh/, "manca la doppia dichiarazione 100vh + 100dvh");
  assert.match(html, /#telefono\{[^}]*display:flex;flex-direction:column/, "il contenitore non è una colonna flex");
  assert.match(html, /#cornice\{[^}]*background:var\(--bg2\)/, "sotto il guscio resta il fondo nero");
  assert.match(html, /#telefono>\.screen\{flex:1;min-height:0\}/, "la schermata non prende l'altezza che resta");
});

test("197.23 le due colonne stringono e il testo va a capo invece di uscire", () => {
  assert.match(html, /#schermo \.card,#schermo \.timer,#schermo \.metrics,#schermo \.strip,#schermo \.herobox\{min-width:0;max-width:100%;overflow:visible\}/, "le card non stringono nella colonna");
  assert.ok(!/#schermo \.card[^{]*\{[^}]*overflow:hidden\}/.test(html), "una card ritaglia ancora il contenuto in verticale");
  assert.match(html, /#schermo,#schermo \*\{overflow-wrap:anywhere;word-break:normal;white-space:normal\}/, "i testi lunghi non vanno a capo");
  assert.match(html, /#schermo \.pill,#schermo \.sync\{white-space:normal/, "le pillole tengono il nowrap e sfondano la colonna");
  assert.match(html, /\.readiness\{grid-template-columns:auto minmax\(0,1fr\)\}/, "il recupero tiene la colonna fissa da 74 px con il cerchio più largo");
  assert.match(html, /\.bubble\{flex:1 1 auto;min-width:0;max-width:none/, "la nuvoletta della Diva esce ancora dalla card");
});

test("197.24 le tacche del check-in restano raggruppate, non sparse su 900 px", () => {
  assert.match(html, /#schermo \.srow\{max-width:720px;width:100%;margin-left:auto;margin-right:auto\}/, "le righe del check-in non hanno il tetto di 720 px");
  assert.match(html, /#schermo \.srow \.sig\{[^}]*repeat\(5,minmax\(0,34px\)\);justify-content:start/, "le tacche si sparpagliano sulla riga intera");
  assert.match(html, /#schermo \.card>\.sub,#schermo \.card>\.lr,#schermo \.card>\.note,#schermo \.card \.desc p\{max-width:720px/, "i blocchi di testo non hanno il tetto");
});

test("197.25 il Backup resta bloccato finché il PC non pubblica i numeri veri", () => {
  const dom = pagina();
  const d = dom.window.document;
  const api = dom.window.BD_TELEFONO;
  /* Senza abbinamento: tassello spento in Altro e schermata bloccata. */
  api.vai("altro", false);
  assert.equal(d.querySelector('[data-vai="backup"]'), null, "il tassello Backup è cliccabile senza abbinamento");
  assert.ok(testo(dom).includes("Si attiva dopo l’abbinamento col PC"));
  api.vai("backup", false);
  assert.ok(testo(dom).includes("Backup non ancora attivo"));
  assert.equal(testo(dom).includes("Esporta backup"), false, "l'esportazione è visibile senza abbinamento");
  /* Quando il PC pubblica i numeri veri (abbinamento riuscito), si sblocca. */
  api.applicaNumeri({ aggiornato: "2026-12-16", atleta: { nome: "Alice" } });
  api.vai("altro", false);
  assert.ok(d.querySelector('[data-vai="backup"]'), "il tassello Backup resta spento dopo l'abbinamento");
  api.vai("backup", false);
  assert.ok(testo(dom).includes("File di backup"));
  assert.ok(testo(dom).includes("Esporta backup"));
});

test("197.26 un errore o un vuoto dal PC non sblocca il Backup né spegne la fascia esempi", async () => {
  for (const esito of [
    { stato: "errore", motivo: "cloud non collegato" },
    { stato: "vuoto", motivo: "il PC non ha ancora pubblicato niente con questo codice" }
  ]) {
    const vc = new VirtualConsole();
    const dom = new JSDOM(html, {
      runScripts: "outside-only",
      url: "http://localhost/mobile/index.html",
      virtualConsole: vc,
      pretendToBeVisual: true
    });
    dom.window.BD_PRESCRIZIONE = { caricaNumeri: async () => esito };
    dom.window.eval(codice);
    await new Promise((r) => setTimeout(r, 350));
    const api = dom.window.BD_TELEFONO;
    assert.equal(api.DATI.esempio, true, "esito " + esito.stato + ": i dati devono restare d'esempio");
    api.vai("altro", false);
    assert.ok(dom.window.document.querySelector("[data-fascia-esempio]"), "la fascia esempi deve restare");
    assert.equal(dom.window.document.querySelector('[data-vai="backup"]'), null, "il Backup deve restare bloccato");
    api.vai("backup", false);
    assert.ok(testo(dom).includes("Backup non ancora attivo"));
    assert.equal(testo(dom).includes("Esporta backup"), false);
  }
});

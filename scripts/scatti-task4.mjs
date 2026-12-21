import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const out = process.env.OUT || "/tmp/scatti";
mkdirSync(out, { recursive: true });
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1440, height: 950 }, deviceScaleFactor: 1 });
const errori = [];
p.on("pageerror", (e) => errori.push(String(e.message).slice(0, 200)));
await p.goto("http://127.0.0.1:8777/desktop/index.html?v=108", { waitUntil: "load" });
await p.addStyleTag({ content: ".rail{display:none!important}.guscio{grid-template-columns:minmax(0,1fr)!important;margin:0!important}.area{margin-left:0!important;transform:none!important}" });
await p.addStyleTag({ content: "#veloAccesso31,#veloAccessoIniziale,#bd-carta-accesso,.premium-splash,#splash,.splash,#avvio-splash{display:none!important}" });
await p.evaluate(() => {
  ["#veloAccesso31", "#veloAccessoIniziale"].forEach((s) => { const n = document.querySelector(s); if (n) n.remove(); });
  document.querySelectorAll("[id^='bd-carta'],.premium-splash,#splash,.splash,#avvio-splash").forEach((n) => n.remove());
  const scura = document.querySelector(".bub"); if (scura) scura.classList.add("off");
  document.body.classList.remove("dv-barra-on");
});
const scatta = async (vista, nome) => {
  await p.evaluate((v) => { if (window.BDVAI) window.BDVAI(v); }, vista);
  await p.waitForTimeout(900);
  await p.evaluate(() => { window.scrollTo(0, 0); document.documentElement.scrollLeft = 0; document.body.scrollLeft = 0; const a = document.querySelector('.area'); if (a) a.scrollLeft = 0; });
  await p.waitForTimeout(200);
  await p.screenshot({ path: `${out}/${nome}.png`, fullPage: false });
};
await scatta("dashboard", "1-dashboard");
await scatta("overview-atleta", "2-overview-atleta");
await scatta("reset-bulk-cut", "3-alimentazione-reset-bulk-cut");
await scatta("pianificazione", "4-pianificazione");
await scatta("curve-forza", "5-curve-forza-vuota");

/* Le due pagine che senza account restano vuote si mostrano con il LORO
 * disegno vero e un Logbook di prova dichiarato (Alice non è collegata qui):
 * servono a far vedere la frase e la settimana, non a fingere i suoi numeri. */
await p.evaluate(async () => {
  const { renderCurvaForza } = await import("/comune/vista-curva-forza.js");
  const s = (d, ex, w) => ({ d, w, ex });
  const e = (n, cs) => ({ n, np: n, cs });
  const sedute = [
    s("2026-10-05", [e("Panca piana", [[60, 10], [60, 10], [60, 10], [60, 10]])], 1),
    s("2026-10-12", [e("Panca piana", [[62.5, 8], [62.5, 8], [62.5, 8]])], 2),
    s("2026-10-19", [e("Panca piana", [[67.5, 6], [67.5, 6]])], 3),
    s("2026-10-26", [e("Panca piana", [[72.5, 6], [72.5, 6]])], 4)
  ];
  renderCurvaForza(document, document.querySelector("#cv-real"), sedute, { programma: "Esempio", settimana: 4, settimane: 8 });
});
await p.waitForTimeout(400);
await p.screenshot({ path: `${out}/5b-curve-forza-esempio.png` });

await scatta("pianificazione", "4-pianificazione-vuota");
await p.evaluate(async () => {
  const { renderPianificazione } = await import("/comune/vista-pianificazione.js");
  const { riepilogoSettimana } = await import("/comune/pianificazione-settimana.js");
  const r = riepilogoSettimana({
    programma: "Esempio", inizio: "2026-12-14", durata: 8, giorni: 4,
    schede: [
      { codice: "A", nome: "Spinta", esercizi: [{ prescrizione: { elencoSettimane: [{ serie: "4", ripetizioni: "8" }], tempo: "3", recupero: "90 sec" } }] },
      { codice: "B", nome: "Tirata", esercizi: [{ prescrizione: { elencoSettimane: [{ serie: "4", ripetizioni: "10" }], tempo: "3", recupero: "90 sec" } }] },
      { codice: "C", nome: "Gambe", esercizi: [{ prescrizione: { elencoSettimane: [{ serie: "4", ripetizioni: "8" }], tempo: "3", recupero: "120 sec" } }] }
    ],
    rotazione: ["A", "B", "C"],
    sedute: [{ dateInput: "2026-12-15", sessionCode: "A" }, { dateInput: "2026-12-17", sessionCode: "B" }],
    daTelefono: 1, oggi: "2026-12-18"
  });
  renderPianificazione(document, document.querySelector("#pianificazione-viva"), r);
});
await p.waitForTimeout(400);
await p.screenshot({ path: `${out}/4b-pianificazione-esempio.png` });

await scatta("programma-1", "6-programma-trascinamento-vuoto");
await p.evaluate(async () => {
  const { renderProgramma } = await import("/comune/vista-programma.js");
  const { riepilogoProgramma } = await import("/comune/programma.js");
  const { ricostruisciSchede } = await import("/comune/schede-v2.js");
  const settimana = (n) => ({ week: n, sets: 4, reps: { label: "10-8" }, rest: { seconds: 90 }, type: "normal", note: "", source: "manual" });
  const ese = (nome, id) => ({ id, name: nome, muscle: "dorsali",
    prescription: { sets: 4, reps: { min: 0, max: 0, sequence: [], label: "" }, rest: { seconds: 90 } },
    progression: { weeks: Array.from({ length: 8 }, (_, i) => settimana(i + 1)) } });
  const dati = { programId: "esempio", sheetId: "sh-A", kind: "sheet", versione: 1,
    sheet: { id: "sh-A", code: "A", name: "Dorsali", exercises: [ese("Lat machine", "e1"), ese("Rematore bilanciere", "e2"), ese("Pulley basso", "e3")].map((e, i) => Object.assign({}, e, { order: i })) } };
  const meta = { id: "esempio", name: "Esempio", status: "active", phase: "Bulk", startDate: "2026-12-14",
    durationWeeks: 8, daysPerWeek: 4, rotation: ["A"], description: "", message: "" };
  const r = riepilogoProgramma(meta, [], { schedeV2: ricostruisciSchede([{ id: "doc-A", dati }]), indice: 0, totaleProgrammi: 1, oggi: new Date(Date.UTC(2026, 11, 18)), quante: 8 });
  r.modifica = { attivo: true, onCambia: () => Promise.resolve({ ok: true }) };
  renderProgramma(document, document.querySelector("#programma-attivo"), { presente: true, numeroSedute: 0 }, r);
});
await p.waitForTimeout(500);
await p.screenshot({ path: `${out}/6b-programma-esempio.png` });
await p.evaluate(() => {
  const t = document.querySelector("#programma-attivo table.p8-tab");
  if (t && t.scrollIntoView) t.scrollIntoView({ block: "center" });
});
await p.waitForTimeout(400);
await p.screenshot({ path: `${out}/6c-programma-righe.png` });
/* Il clic sulla freccia: la riga si sposta SUBITO, la scrittura non è ancora
 * tornata (qui la finta risponde ok). */
await p.evaluate(() => {
  const righe = [...document.querySelectorAll("#programma-attivo tr.p8-r")].filter((t) => !t.classList.contains("p8-tec"));
  const giu = righe[0] && righe[0].querySelector('button[data-ord="giu"]');
  if (giu) giu.click();
});
await p.waitForTimeout(200);
await p.screenshot({ path: `${out}/6d-programma-dopo-freccia.png` });
console.log(JSON.stringify({ errori }, null, 1));
await b.close();

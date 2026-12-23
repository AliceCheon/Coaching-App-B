/* tests/318 — Dati cliente, scelta Alice 23/12/2026 (audit PC, proposta A:
 * il telefono comanda). Copre le sue risposte una per una e il wiring
 * reale: i moduli devono essere caricati dalla pagina (import nei file
 * che la pagina carica), non solo presenti nel repo.
 *
 *  - scheda telefono unica vista; doppioni sotto usciti; Guida resta con
 *    testo sulle due linguette reali; niente tasto di ritorno, niente
 *    Lingua, niente tasti Obiettivo PC, niente tasto doppione anamnesi;
 *  - banner cognome corto col valore vero dell'account;
 *  - BMR/Reset leggono età/altezza dal telefono, PC solo ripiego dichiarato;
 *  - anamnesi: risposte telefono arrivano (Piano alimentare, Patologie,
 *    Intolleranze, Farmaci, Descriviti), vince il più recente con origine
 *    visibile, esercizi check dal PC non coperti dal telefono;
 *  - dolori un posto solo, alimentano le carte; Dashboard non regredita.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM } from "jsdom";
import { righeScheda, profiloPerCalcoli, aggiornaProfiloCalcoli } from "../comune/vista-dati-cliente.js";
import { CAMPI_QUADERNO, MAPPA_ANAMNESI_TELEFONO, risolviAnamnesi, mostraQuaderno, montaQuaderno, quadernoDalRegistro } from "../comune/quaderno-b.js";
import { montaAnagrafica, mostraAnagrafica, CAMPI_ANAGRAFICA } from "../comune/anagrafica-b.js";
import { GUIDE_VIVE } from "../comune/guide-vive.js";
import { pittaSchermateTelefono } from "../desktop/checkin-telefono-pc.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const leggi = (p) => readFileSync(join(radice, p), "utf8");
const pagina = leggi("desktop/index.html");
const sezione = pagina.slice(pagina.indexOf('id="pag-dati-cliente"'), pagina.indexOf('id="pag-salute-recupero"'));
const docSezione = () => new JSDOM("<!doctype html><body>" + sezione + "</body>").window.document;

test("318.1 telefono comanda: scheda unica, doppioni e tasti usciti", () => {
  const doc = docSezione();
  assert.equal(doc.querySelectorAll("[data-dc-riga]").length, 6);
  for (const parola of ["Torna alla lista", "Lingua atleta", "Compila / Modifica",
    "Peso di riferimento", "Profilo atleta", "Data di nascita", "Anni di allenamento",
    "Utilizzi integratori", "Macronutriente / alimenti", "dal backup",
    "Dati coach", "Anamnesi iniziale",
    "coachNotes", "motorLimitations", "birthDate", "trainingYears",
    "weeklySessions", "equipment.preset", "goals.primary"]) {
    assert.ok(!sezione.includes(parola), "resta in pagina: " + parola);
  }
  /* Obiettivo: solo nella scheda telefono, niente tasti PC */
  assert.equal((sezione.match(/>Obiettivo</g) || []).length, 1);
  assert.ok(!sezione.includes("Dimagrimento</button>"), "tasti Obiettivo PC rimasti");
  /* altri dati della cliente restano, senza etichetta coach */
  assert.deepEqual(Object.keys(CAMPI_ANAGRAFICA).sort(), ["cognome", "note", "sesso"]);
  assert.match(sezione, />Sesso</);
  assert.match(sezione, />Note Generali</);
  /* Nome non scritto a mano: parte trattino, lo riempie l'account */
  assert.ok(!/>Alice</.test(sezione), "nome scritto a mano rimasto");
  const doc2 = docSezione();
  mostraAnagrafica(doc2, {}, { displayName: "Alice Clemente" });
  assert.equal(doc2.querySelector("[data-dc-nome-campo]").textContent, "Alice");
  /* Peso/LBM sola lettura con fonte */
  assert.ok(doc.querySelector("[data-dc-peso-fonte]"));
  assert.ok(doc.querySelector("[data-dc-lbm-fonte]"));
});

test("318.2 banner cognome corto, valore vero dall'account", async () => {
  const doc = docSezione();
  const scritte = [];
  montaAnagrafica(doc, {
    stato: {},
    account: { displayName: "Alice Clemente" },
    onCambia: (c, v) => { scritte.push([c, v]); return Promise.resolve(true); }
  });
  const banner = doc.getElementById("dc-banner-cognome");
  assert.equal(banner.hidden, false);
  assert.equal(banner.querySelector("p").textContent, "Cognome mancante: usare “Clemente”?");
  banner.querySelector("button").click();
  await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual(scritte, [["cognome", "Clemente"]]);
});

test("318.3 Guida resta, testo sulle due linguette reali", () => {
  const doc = docSezione();
  assert.ok(doc.querySelector(".dc-guida"), "la Guida deve restare");
  const guida = GUIDE_VIVE.find((g) => g.selettore === ".dc-guida");
  assert.ok(guida);
  assert.match(guida.html, /Anagrafica/);
  assert.match(guida.html, /Anamnesi/);
  assert.match(guida.html, /telefono comanda|comanda lei/);
  assert.ok(!/Biofeedback|Questionari/.test(guida.html), "la Guida cita linguette che non esistono");
});

test("318.4 BMR/Reset: età e altezza dal telefono, PC solo ripiego dichiarato", () => {
  const dalTelefono = profiloPerCalcoli(
    { eta: 31, altezza_cm: 165, data: "2026-12-23" },
    { sesso: "Donna", eta: "40", altezza: "170" });
  assert.equal(dalTelefono.eta, 31);
  assert.equal(dalTelefono.altezza, 165);
  assert.equal(dalTelefono.sesso, "d");
  assert.equal(dalTelefono.confermato, true);
  assert.equal(dalTelefono.fonti.eta, "telefono");
  assert.equal(dalTelefono.fonti.altezza, "telefono");

  const ripiego = profiloPerCalcoli(null, { sesso: "Donna", eta: "40", altezza: "170" });
  assert.equal(ripiego.eta, 40);
  assert.match(ripiego.fonti.eta, /ripiego/);
  assert.match(ripiego.fonti.altezza, /ripiego/);

  const mancante = profiloPerCalcoli({ eta: 31 }, { sesso: "Donna" });
  assert.equal(mancante.altezza, null);
  assert.ok(mancante.mancanti.includes("altezza"));

  /* la pubblicazione arriva dove i calcoli già leggono + altezza unica */
  const win = { dispatchEvent: () => true, CustomEvent: class { constructor(t) { this.type = t; } } };
  aggiornaProfiloCalcoli(win, { anagraficaPc: { sesso: "Donna" } });
  aggiornaProfiloCalcoli(win, { profiloTelefono: { eta: 31, altezza_cm: 165 } });
  assert.equal(win.__BDPROFILO_ANAGRAFICA.altezza, 165, "il telefono arrivato dopo deve vincere");
  assert.equal(win.__BDALTEZZA_UNICA, 165);
  /* Misure legge l'altezza unica, non un secondo campo */
  assert.match(pagina, /__BDALTEZZA_UNICA/);
});

test("318.5 anamnesi: le risposte del telefono arrivano tutte", () => {
  assert.equal(MAPPA_ANAMNESI_TELEFONO["Piano alimentare attuale / cosa mangi"], "piano_alimentare");
  assert.equal(MAPPA_ANAMNESI_TELEFONO["Intolleranze / allergie"], "intolleranze");
  assert.equal(MAPPA_ANAMNESI_TELEFONO["Assunzione di farmaci"], "farmaci");
  assert.equal(MAPPA_ANAMNESI_TELEFONO["Descriviti come persona"], "descriviti");
  assert.equal(MAPPA_ANAMNESI_TELEFONO["Macro preferite"], "macro_preferite");
  const chiavi = CAMPI_QUADERNO.map((c) => c.chiave);
  assert.ok(chiavi.includes("descriviti"));
  assert.ok(chiavi.includes("esercizi-check"));
  assert.ok(!chiavi.includes("integratori-usa"), "doppione integratori rimasto");
  const doc = docSezione();
  const unite = risolviAnamnesi({}, {
    data: "2026-12-22",
    risposte: {
      piano_alimentare: "3 pasti", intolleranze: "lattosio", farmaci: "nessuno",
      descriviti: "testarda", giornata: "ufficio 9-18"
    }
  });
  mostraQuaderno(doc, unite);
  const testo = doc.querySelector('[data-pan="anamnesi"]').textContent;
  for (const v of ["3 pasti", "lattosio", "nessuno", "testarda", "ufficio 9-18"]) {
    assert.ok(testo.includes(v), "manca in pagina: " + v);
  }
  assert.match(testo, /dal telefono · 22\/12\/2026/, "origine e data devono vedersi");
  /* sezione Alimentazione per rapporto col cibo e macro */
  assert.match(sezione, /dc-stile">Alimentazione</);
  assert.match(sezione, /Clicca un campo per scriverlo\./);
  assert.ok(!/sola lettura finché/.test(sezione), "avviso falso rimasto");
});

test("318.6 vince il più recente: la correzione PC non sparisce alla ricarica", () => {
  const tel = { data: "2026-12-22", risposte: { giornata: "ufficio 9-18" } };
  const pcNuovo = { giornata: { valore: "turni", quando: "2026-12-23T10:00:00.000Z" } };
  const vincePc = risolviAnamnesi(pcNuovo, tel);
  assert.equal(vincePc.giornata.valore, "turni");
  assert.equal(vincePc.giornata.origine, "PC");
  const pcVecchio = { giornata: { valore: "turni", quando: "2026-12-20T10:00:00.000Z" } };
  const vinceTel = risolviAnamnesi(pcVecchio, tel);
  assert.equal(vinceTel.giornata.valore, "ufficio 9-18");
  assert.equal(vinceTel.giornata.origine, "telefono");
});

test("318.7 esercizi visti al check: scrive Alice dal PC, il telefono non copre", async () => {
  const doc = docSezione();
  const registro = [];
  const montati = montaQuaderno(doc, {
    stato: risolviAnamnesi({}, { data: "2026-12-23", risposte: { esercizi_check: "dal telefono" } }),
    onSalva: (campo, dopo, prima) => {
      registro.push({ tipo: "anamnesi-campo", campo, prima, dopo, quando: "2026-12-23T12:00:00.000Z", versioneDopo: 1 });
      return Promise.resolve(true);
    }
  });
  assert.ok(montati.includes("esercizi-check"), "il campo non è scrivibile dal PC");
  const riga = [...doc.querySelectorAll(".dc-f")].find((f) => /Esercizi visti al check/.test(f.textContent || ""));
  riga.querySelector(".dc-val").click();
  const area = riga.querySelector("textarea");
  assert.ok(area, "il clic non apre la casella");
  area.value = "squat: ginocchia dentro";
  [...riga.querySelectorAll("button")].find((b) => b.textContent.trim() === "Salva").click();
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(registro.length, 1);
  /* ricarica: dal registro + telefono più nuovo, il PC resta */
  const dopoRicarica = risolviAnamnesi(quadernoDalRegistro(registro),
    { data: "2026-12-24", risposte: { esercizi_check: "dal telefono, dopo" } });
  assert.equal(dopoRicarica["esercizi-check"].valore, "squat: ginocchia dentro");
  assert.equal(dopoRicarica["esercizi-check"].origine, "PC");
  /* conferma vicino al campo */
  const esito = doc.getElementById("dc-quaderno-esito");
  assert.ok(riga.contains(esito), "la conferma non sta vicino al campo");
});

test("318.8 dolori un posto solo: anelli in Salute, vuoto onesto, carte alimentate", () => {
  const doc = docSezione();
  const anelli = doc.querySelector("[data-anelli-deboli]");
  assert.ok(anelli, "manca il blocco limitazioni");
  assert.ok(doc.querySelector('[data-pan="anamnesi"]').contains(anelli),
    "le limitazioni devono stare in Anamnesi/Salute, non in Anagrafica");
  assert.ok(!doc.querySelector('[data-pan="anagrafica"]').contains(anelli));
  assert.match(anelli.textContent, /Nessuna limitazione dal telefono/);
  assert.ok(!sezione.includes("Da sorvegliare</div>"), "sottotitolo duplicato rimasto");
  /* il lettore telefono dipinge le limitazioni e pubblica i dati uniti */
  const doc2 = new JSDOM("<!doctype html><body>" + sezione + "</body>").window.document;
  pittaSchermateTelefono(doc2, [{
    data: "2026-12-23",
    dettagli: {
      profilo: { data: "2026-12-23", eta: 31, altezza_cm: 165, livello: "Intermedio", obiettivo: "Ricomposizione", seduteSettimana: 4, attrezzatura: "Palestra completa" },
      limitazioni: { distretti: ["ginocchio"], voci: [], nota: "" },
      anamnesiTelefono: { data: "2026-12-23", risposte: { patologie: "lombalgia" } }
    }
  }]);
  assert.match(doc2.querySelector("[data-anelli-deboli]").textContent, /Ginocchio/);
  assert.equal(doc2.querySelector('[data-dc-riga="eta"] [data-dc-val]').textContent, "31 anni");
  /* le articolazioni unite alimentano Carico/RED-S/Stress e la Diva */
  const app = leggi("desktop/app-v31.js");
  assert.match(app, /articolazioniUnite\(anamnesiDichiarazione\)/);
  assert.match(app, /dichiarate: dichiarateUnite/);
  assert.match(leggi("desktop/diva-pc.js"), /patologieTel/);
});

test("318.9 wiring reale: i moduli sono caricati dalla pagina, non solo presenti", () => {
  const app = leggi("desktop/app-v31.js");
  const ck = leggi("desktop/checkin-telefono-pc.js");
  /* la pagina carica questi due moduli: devono importare il nuovo */
  assert.match(pagina, /checkin-telefono-pc\.js/);
  assert.match(pagina, /app-v31\.js/);
  assert.match(ck, /import \{ pittaSchedaAnagrafica, aggiornaProfiloCalcoli \} from "\.\.\/comune\/vista-dati-cliente\.js"/);
  assert.match(ck, /import \{ risolviAnamnesi, mostraQuaderno \} from "\.\.\/comune\/quaderno-b\.js"/);
  assert.match(app, /risolviAnamnesi/);
  assert.match(app, /aggiornaProfiloCalcoli/);
  assert.match(app, /bd-dati-telefono/);
  assert.match(ck, /bd-dati-telefono/);
  /* niente handler rimasti dei tasti usciti */
  for (const sorgente of [app, ck, leggi("comune/vista-anamnesi.js"), leggi("comune/anagrafica-b.js")]) {
    assert.ok(!sorgente.includes("dc-compila"), "handler del tasto doppione rimasto");
    assert.ok(!sorgente.includes("collegaCompila"), "collegaCompila rimasto");
  }
  /* pagine vicine non vuote: le sezioni intorno ci sono ancora */
  for (const id of ["pag-dashboard", "pag-dati-cliente", "pag-salute-recupero", "pag-misure", "pag-reset-bulk-cut", "pag-overview-atleta"]) {
    assert.ok(pagina.includes('id="' + id + '"'), "manca la pagina " + id);
  }
  /* Dashboard confermata da Alice: non regredire (gradiente, Georgia, Diva) */
  const diva = leggi("desktop/diva-pc.js");
  assert.match(pagina + diva, /Georgia/);
  assert.match(diva, /bianca|#fff|white/i);
});

test("318.10 niente numeri inventati nella scheda senza profilo", () => {
  righeScheda(null).forEach((r) => assert.equal(r.valore, "—"));
  assert.equal(righeScheda({ eta: 31 }).find((r) => r.chiave === "altezza").valore, "—");
});

test("318.11 una sola Anamnesi, niente Dati coach, niente striscia in alto", () => {
  const doc = docSezione();
  /* L'Anamnesi è una sola: la linguetta cliccabile e il suo pannello.
     Niente seconda «Anamnesi iniziale» sotto l'Anagrafica. */
  assert.equal(doc.querySelectorAll('[data-dc="anamnesi"]').length, 1);
  assert.equal(doc.querySelectorAll('[data-pan="anamnesi"]').length, 1);
  assert.match(doc.querySelector('[data-pan="anamnesi"] h3').textContent, /^Anamnesi$/);
  assert.ok(!doc.querySelector('[data-pan="anagrafica"]').textContent.includes("Anamnesi"),
    "l'Anamnesi non deve comparire anche sotto l'Anagrafica");
  /* Sesso, nome, cognome, peso, massa magra e note sono dati della
     cliente, non «Dati coach»: la card lo dice chiaro. */
  assert.match(doc.querySelector('[data-pan="anagrafica"] h3').textContent, /Altri dati cliente/);
  assert.ok(!sezione.includes("Dati coach"));
  assert.ok(!GUIDE_VIVE.find((g) => g.selettore === ".dc-guida").html.includes("campi coach"));
  /* Niente scritta/striscia esplicativa in alto, in nessuna pagina PC. */
  assert.ok(!pagina.includes('class="nastro"'), "striscia in alto rimasta");
  assert.ok(!pagina.includes('id="fr-nastro"'), "pezzo destro della striscia rimasto");
  assert.ok(!pagina.includes("Readiness, carico, questionari, quadro atleta"));
  const app = leggi("desktop/app-v31.js");
  assert.ok(!app.includes("readiness, carico, questionari, quadro atleta"));
  assert.match(app, /nastro\.remove\(\)/);
  assert.ok(!leggi("desktop/diva-pc.js").includes("Readiness, carico, questionari, quadro atleta"));
});

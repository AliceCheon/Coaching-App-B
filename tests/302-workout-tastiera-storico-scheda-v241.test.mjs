import test from "node:test"; import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { prossimaScheda } from "../comune/scheda-prossima.js";
import { scegliScheda } from "../comune/prescrizione-giorno.js";
import { storicoEserciziTelefonoDa, settimanePerScheda } from "../comune/numeri-telefono.js";
import { leggiSeduta } from "../mobile/sedute.js";
import * as S from "../mobile/sessione.js";
const leggi = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

const PROG = { id: "prg-B", nome: "Blocco volume dicembre-febbraio", inizio: "2026-12-14" };
const riga = (codice, giornoISO, settimana) => ({ codice, giornoISO, settimana, programmaNome: PROG.nome });

test("302.1 prossima dall'ultima fatta: settimana apre A, dopo A tocca B anche lunedì", () => {
  /* Caso Alice 21/12: A/B/C/D S1 fatte, lunedì A S2 fatta → prossima B, non D. */
  const sedute = [riga("A", "2026-12-14", 1), riga("B", "2026-12-15", 1),
    riga("C", "2026-12-17", 1), riga("D", "2026-12-18", 1), riga("A", "2026-12-21", 2)];
  const esito = prossimaScheda({ sedute, schede: ["A", "B", "C", "D"], programma: PROG, oggi: "2026-12-21" });
  assert.equal(esito.scheda, "B");
  assert.equal(esito.ultima.codice, "A");
  /* Prima di fare la A del lunedì: ultima D → si apre con A. */
  assert.equal(prossimaScheda({ sedute: sedute.slice(0, 4), programma: PROG, oggi: "2026-12-21" }).scheda, "A");
  /* Niente fatte → A. Wrap D→A. Vecchio programma non conta. */
  assert.equal(prossimaScheda({ sedute: [], programma: PROG, oggi: "2026-12-14" }).scheda, "A");
  assert.equal(prossimaScheda({ sedute: [riga("D", "2026-12-18", 1)], programma: PROG, oggi: "2026-12-19" }).scheda, "A");
  const vecchia = { codice: "C", giornoISO: "2026-11-20", settimana: 8, programmaNome: "Blocco vecchio" };
  assert.equal(prossimaScheda({ sedute: [vecchia], programma: PROG, oggi: "2026-12-14" }).scheda, "A");
  /* Bozza/cancellata non è fatta. */
  const bozza = Object.assign(riga("B", "2026-12-22", 2), { status: "draft" });
  assert.equal(prossimaScheda({ sedute: [...sedute, bozza], programma: PROG, oggi: "2026-12-22" }).scheda, "B");
});

test("302.2 scegliScheda PC: le sedute dal telefono contano (source telefono)", () => {
  /* D S1 e A S2 salvate dal telefono con programmaId diverso (pubblicazione
   * vecchia) ma dentro il periodo e settimana coerente: prima escluse,
   * consigliata restava D dopo la C. Ora ultima A → B. */
  const base = { programId: "copia-vecchia", status: "completed" };
  const sedute = [
    { ...base, source: "App", dateInput: "2026-12-14", week: 1, sessionCode: "A" },
    { ...base, source: "App", dateInput: "2026-12-15", week: 1, sessionCode: "B" },
    { ...base, source: "App", dateInput: "2026-12-17", week: 1, sessionCode: "C" },
    { ...base, source: "telefono", data: "2026-12-18", week: 1, sessionCode: "D" },
    { ...base, source: "telefono", data: "2026-12-21", week: 2, sessionCode: "A" }
  ];
  const opz = { programmaId: "prg-B", nome: PROG.nome, inizio: "2026-12-14", settimane: 8, oggi: "2026-12-21" };
  assert.equal(scegliScheda([{ codice: "A" }, { codice: "B" }, { codice: "C" }, { codice: "D" }], sedute, opz).scheda.codice, "B");
  assert.deepEqual({ ...settimanePerScheda(sedute, 8, opz) }, { A: [1, 2], B: [1], C: [1], D: [1] });
  /* Codice scheda con cifra: A6 è la A. */
  assert.equal(scegliScheda([{ codice: "A6" }, { codice: "B" }], [sedute[4]], opz).scheda.codice, "B");
});

test("302.3 sessione: consigliata dal telefono riallinea la Live, scelta a mano vince", () => {
  S.azzera();
  const dati = { scheda: "D", settimana: 2, schede: {
    A: { esercizi: [{ nome: "Squat", serie: "3" }] },
    B: { esercizi: [{ nome: "Panca", serie: "3" }] },
    D: { esercizi: [{ nome: "Stacco", serie: "3" }] } },
    esercizi: [{ nome: "Stacco", serie: "3" }] };
  S.imposta({ stato: "letto", dati });
  assert.equal(S.consigliata(), "D");
  assert.equal(S.impostaConsigliata("B"), "B");
  assert.equal(S.scheda(), "B");
  assert.equal(S.esercizio(1).nome, "Panca", "esercizi della prossima vera");
  S.scegli("A");
  S.impostaConsigliata("B");
  assert.equal(S.scheda(), "A", "scelta a mano di Alice non si sposta");
  S.azzera();
});

test("302.4 nota tastiera Samsung, tastierino numerico resta", () => {
  const ses = leggi("mobile/sessione.js");
  assert.doesNotMatch(ses, /data-nota readonly/, "niente readonly sulla nota");
  assert.match(ses, /<textarea class="ta" data-nota rows="3" enterkeyhint="done"/);
  assert.match(ses, /tastiera Samsung/);
  const vivo = leggi("mobile/workout-vivo.js");
  assert.doesNotMatch(vivo, /apriTastieraTesto|tastiera-testo|data-lettera/, "via tastiera lettere in-app");
  assert.match(vivo, /apriTastieraNumeri/, "tastierino numerico resta");
  assert.match(vivo, /data-nota-apri[^\n]*chiudiTastiera/, "Aggiungi nota chiude il tastierino numerico");
  assert.match(leggi("mobile/live-scheda.js"), /inputmode="none" readonly/, "kg/rip/RPE/RIR col tastierino");
  const html = leggi("mobile/index.html");
  assert.match(html, /interactive-widget=resizes-content/);
  assert.match(html, /textarea\.ta\[data-nota\]\{min-height:76px;scroll-margin-bottom:46dvh/);
});

test("302.5 via Diva fluttuante, fissa resta e parla lei", () => {
  const vivo = leggi("mobile/workout-vivo.js");
  assert.doesNotMatch(vivo, /className = "diva-viva"|pointerdown|bd-b\.v1\.divaPos|Trascinami/, "niente fluttuante/spostabile");
  assert.match(vivo, /#schermo \.strip/, "frasi sulla Diva fissa");
  assert.match(vivo, /data-diva-fissa/);
  assert.match(vivo, /Recupero finito, diva/, "avviso fine recupero resta");
  assert.doesNotMatch(leggi("mobile/index.html"), /\.diva-viva/, "CSS fluttuante via");
  assert.match(leggi("mobile/telefono.js"), /const strip =/, "striscia fissa resta");
});

test("302.6 note nello storico: sola nota si salva, si pubblica, si legge", () => {
  /* Salvataggio: esercizio con sola nota entra nella seduta. */
  const lettura = leggiSeduta(null, null, { esercizi: [
    { nome: "Hip thrust", nota: "glutei in fiamme, carico ok", righe: [{ kg: "", rip: "", rpe: "", rir: "", fatto: false }] },
    { nome: "Panca", nota: "", righe: [{ kg: "60", rip: "8", rpe: "", rir: "", fatto: true }] }
  ] });
  assert.equal(lettura.exercises.length, 2);
  assert.equal(lettura.exercises[0].nota, "glutei in fiamme, carico ok");
  assert.deepEqual(lettura.exercises[0].sets, []);
  /* Pubblicazione storico: occorrenza con sola nota resta, con la nota. */
  const storico = storicoEserciziTelefonoDa([
    { id: "tel-1", data: "2026-12-21", sessionCode: "A", week: 2, status: "completed", source: "telefono",
      exercises: [{ name: "Hip thrust", nota: "glutei in fiamme, carico ok", sets: [] }] }
  ], 6, "2026-12-22");
  const occ = storico["hip thrust"].occorrenze;
  assert.equal(occ.length, 1);
  assert.equal(occ[0].nota, "glutei in fiamme, carico ok");
  assert.deepEqual(occ[0].serie, []);
  /* Lettura PC e schermata storico mostrano la nota. */
  assert.match(leggi("desktop/sedute-telefono-pc.js"), /e\.sets\.length > 0 \|\| e\.nota/);
  assert.match(leggi("mobile/telefono.js"), /data-storico-nota/);
  assert.match(leggi("mobile/telefono.js"), /data-scheda-prossima/, "motivo prossima visibile in Workout");
});

test("302.7 build b2.41 OTA sopra APK v2.37, apkUrl reale, manifest allineato", () => {
  const v = JSON.parse(leggi("versione-android.json"));
  assert.equal(v.build, "b2.58-passo127-misure-cliccabili-20261223");
  assert.equal(v.versionCode, 245);
  assert.equal(v.versionCodeNativoRichiesto, 245);
  assert.match(v.apkUrl, /releases\/download\/v2\.45\/barbell-diva-2\.45-v245\.apk$/, "l'APK 2.45 pubblicato da Pallino deve essere linkato");
  assert.match(leggi("app-config-b.js"), /b2\.55-passo124-seduta-ripresa-20261222/);
  const man = JSON.parse(leggi("ota-manifest.json"));
  assert.equal(man.build, v.build);
  assert.equal(man.versionCodeNativoMinimo, 245);
  assert.ok(man.file.some((f) => f.path === "comune/scheda-prossima.js"), "modulo prossima nel bundle OTA");
});

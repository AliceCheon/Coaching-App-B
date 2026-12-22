/* tests/262 — v2.06: popup messaggio atleta + promemoria locali Android.
 * Causa popup assente: il campo PC «Messaggio per l'atleta (all'apertura)»
 * (profilo.messaggio) non entrava in BD_SETTIMANA né in
 * documentoPrescrizione, quindi non arrivava mai sul telefono. */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM } from "jsdom";

import { documentoPrescrizione } from "../comune/prescrizione-giorno.js";
import { schedePubblicate } from "../mobile/prescrizione.js";
import {
  FRASI_DIVA, chiaveVista, deveMostrare, fraseDiva, provaPopup
} from "../mobile/messaggio-atleta.js";
import {
  PROMEMORIA, impostazioniPredefinite, normalizzaImpostazioni,
  prossimaOccorrenza, testoProssima
} from "../mobile/notifiche.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const leggi = (p) => readFileSync(join(radice, p), "utf8");
const UID = "ab12cd34ef5678901234abcd";

test("262.1 il documento pubblicato porta messaggioAtleta, riscritto anche vuoto", () => {
  const doc = documentoPrescrizione({
    scheda: "A", settimana: 2, esercizi: [{ nome: "Panca" }],
    programma: { nome: "Blocco volume", id: "prog-2" },
    messaggioAtleta: "  Oggi spingi forte, tecnica prima del carico.  "
  });
  assert.equal(doc.messaggioAtleta, "Oggi spingi forte, tecnica prima del carico.");
  const senza = documentoPrescrizione({ scheda: "A", settimana: 1, esercizi: [] });
  assert.equal(senza.messaggioAtleta, "", "vuoto esplicito: il merge non lascia il messaggio vecchio");
});

test("262.2 il PC passa profilo.messaggio a BD_SETTIMANA e all'impronta", () => {
  const app = leggi("desktop/app-v31.js");
  assert.match(app, /messaggioAtleta: rp\.profilo\.messaggio/);
  const prescrivi = leggi("desktop/prescrivi-telefono.js");
  assert.match(prescrivi, /messaggioAtleta: d\.messaggioAtleta/);
  assert.match(prescrivi, /messaggioAtleta: doc\.messaggioAtleta/,
    "anche nell'impronta: cambiare messaggio fa partire la pubblicazione automatica");
});

test("262.3 il telefono legge messaggioAtleta dal documento pubblicato", async () => {
  const db = {
    collection: () => ({
      doc: (id) => ({
        get: async () => id === UID
          ? { exists: true, data: () => ({
              scheda: "B", settimana: 3, esercizi: [{ nome: "Squat" }],
              schede: { B: { esercizi: [{ nome: "Squat" }] } },
              programma: { nome: "Blocco volume", id: "prog-2" },
              messaggioAtleta: "Respira e spingi."
            }) }
          : { exists: false, data: () => null }
      })
    })
  };
  const esito = await schedePubblicate({ db, codice: UID, uid: UID, finestra: {} });
  assert.equal(esito.messaggioAtleta, "Respira e spingi.");
});

test("262.4 popup: una volta per giorno/scheda/settimana, vuoto mai, testo nuovo sì", () => {
  const base = {
    messaggio: "Tecnica prima del carico.", programma: { id: "prog-2", nome: "Blocco" },
    scheda: "A", settimana: 2, giorno: "2026-12-18"
  };
  assert.equal(deveMostrare(base, ""), true);
  assert.equal(deveMostrare(base, chiaveVista(base)), false, "già visto oggi per questa scheda");
  assert.equal(deveMostrare({ ...base, giorno: "2026-12-19" }, chiaveVista(base)), true, "domani si rivede");
  assert.equal(deveMostrare({ ...base, scheda: "B" }, chiaveVista(base)), true, "altra scheda, altra vista");
  assert.equal(deveMostrare({ ...base, messaggio: "Messaggio nuovo." }, chiaveVista(base)), true,
    "messaggio cambiato dalla coach: si rivede una volta");
  assert.equal(deveMostrare({ ...base, messaggio: "   " }, ""), false, "vuoto: nessun popup");
  assert.equal(deveMostrare({ ...base, messaggio: "" }, ""), false);
});

test("262.5 frasi Diva ruotano e portano espressioni esistenti", () => {
  assert.ok(FRASI_DIVA.length >= 6);
  const espressioni = new Set(["happy", "focus", "cele", "idle", "tired", "worried"]);
  FRASI_DIVA.forEach((f) => assert.ok(espressioni.has(f.espressione), f.espressione));
  const viste = new Set();
  for (let g = 1; g <= 28; g++) {
    const f = fraseDiva({
      messaggio: "Vai.", programma: { id: "p" }, scheda: "A", settimana: 1,
      giorno: "2026-12-" + String(g).padStart(2, "0")
    });
    viste.add(f.testo);
  }
  assert.ok(viste.size >= 4, "non sempre la stessa frase: " + viste.size);
});

function finestraWorkout(messaggio) {
  const dom = new JSDOM(`<!DOCTYPE html><body><div id="telefono"><div id="schermo"></div><div id="strati"></div></div></body>`,
    { url: "https://example.test/mobile/#workout" });
  const win = dom.window;
  const viste = [];
  win.BD_TELEFONO = {
    DATI: {
      messaggioAtleta: messaggio,
      programma: { id: "prog-2", nome: "Blocco volume" },
      allenamento: { scheda: "A", settimana: 2 }
    },
    vista: () => "workout",
    vai: (id) => viste.push(id),
    botDiva: (x) => `<svg data-bot="${x}"></svg>`
  };
  return { dom, win, viste };
}

test("262.6 popup a schermo: messaggio protagonista, X chiude, Inizia va in Live", () => {
  const { win, viste } = finestraWorkout("Oggi <b>tecnica</b> prima del carico.");
  const memoriaFinta = {
    dati: {},
    getItem(k) { return this.dati[k] || null; },
    setItem(k, v) { this.dati[k] = v; }
  };
  const opz = { daAvvia: true, finestra: win, documento: win.document, memoria: memoriaFinta, adesso: new Date("2026-12-18T10:00:00") };
  assert.equal(provaPopup(opz), true);
  const popup = win.document.querySelector("[data-messaggio-atleta]");
  assert.ok(popup, "popup presente");
  assert.equal(popup.querySelector(".messaggio-testo").textContent, "Oggi <b>tecnica</b> prima del carico.",
    "il messaggio resta testo, mai HTML");
  assert.ok(popup.querySelector("[data-espressione] svg"), "Diva Bot presente con espressione");
  assert.ok(popup.querySelector(".messaggio-fumetto").textContent.length > 0, "frase della Diva");
  assert.equal(provaPopup(opz), false, "niente doppione a ogni ridisegno");
  popup.querySelector(".messaggio-x").click();
  assert.equal(win.document.querySelector("[data-messaggio-atleta]"), null, "X chiude");
  assert.equal(provaPopup(opz), false, "chiuso oggi: non torna");
  assert.deepEqual(viste, [], "X resta in Workout");

  const due = finestraWorkout("Vai forte.");
  const opz2 = { daAvvia: true, finestra: due.win, documento: due.win.document, memoria: memoriaFinta, adesso: new Date("2026-12-18T10:00:00") };
  /* chiave diversa (testo diverso) ma stessa memoria: si mostra */
  assert.equal(provaPopup(opz2), true);
  due.win.document.querySelector(".messaggio-inizia").click();
  assert.deepEqual(due.viste, ["live"], "Inizia parte in Live");
  assert.equal(due.win.document.querySelector("[data-messaggio-atleta]"), null);
});

test("262.7 messaggio vuoto: nessun popup e nessun blocco", () => {
  const { win } = finestraWorkout("");
  assert.equal(provaPopup({ daAvvia: true, finestra: win, documento: win.document, adesso: new Date() }), false);
  assert.equal(win.document.querySelector("[data-messaggio-atleta]"), null);
});

test("262.8 promemoria: cinque voci, orari e sezioni chiesti da Alice", () => {
  assert.deepEqual(PROMEMORIA.map((p) => [p.id, p.ora, p.sezione]), [
    ["checkin", "11:00", "casa"],
    ["dopoPranzo", "14:30", "alimentazione"],
    ["questionario", "12:00", "questionario"],
    ["peso", "11:00", "corpo"],
    ["misure", "11:00", "pliche"]
  ]);
  const pre = impostazioniPredefinite();
  PROMEMORIA.forEach((p) => assert.deepEqual(pre[p.id], { acceso: true, ora: p.ora }));
});

test("262.9 prossima occorrenza: giornaliero, lunedì, 1° del mese, spento", () => {
  const imp = impostazioniPredefinite();
  /* giovedì 17 dicembre 2026, 16:38 */
  const adesso = new Date(2026, 11, 17, 16, 38);
  assert.equal(prossimaOccorrenza("checkin", imp, adesso).getDate(), 18, "check-in domani (11:00 passate)");
  assert.equal(prossimaOccorrenza("dopoPranzo", imp, adesso).getHours(), 14);
  const q = prossimaOccorrenza("questionario", imp, adesso);
  assert.equal(q.getDay(), 1, "questionario di lunedì");
  assert.equal(q.getDate(), 21);
  assert.equal(q.getHours(), 12);
  const peso = prossimaOccorrenza("peso", imp, adesso);
  assert.equal(peso.getDay(), 1);
  assert.equal(peso.getHours(), 11);
  const misure = prossimaOccorrenza("misure", imp, adesso);
  assert.equal(misure.getDate(), 1);
  assert.equal(misure.getMonth(), 0, "1° gennaio");
  /* lunedì stesso prima dell'ora: oggi */
  const lunediMattina = new Date(2026, 11, 21, 9, 0);
  assert.equal(prossimaOccorrenza("peso", imp, lunediMattina).getDate(), 21);
  /* spento e orario cambiato */
  const spento = normalizzaImpostazioni({ checkin: { acceso: false, ora: "09:15" }, peso: { ora: "25:99" } });
  assert.equal(prossimaOccorrenza("checkin", spento, adesso), null);
  assert.equal(testoProssima("checkin", spento, adesso), "spento");
  assert.equal(spento.peso.ora, "11:00", "orario invalido torna al predefinito");
  assert.equal(normalizzaImpostazioni({ checkin: { ora: "08:05" } }).checkin.ora, "08:05",
    "orario modificabile");
});

test("262.10 lato nativo: plugin, allarmi Europe/Rome, riavvio, permesso, tap sezione", () => {
  const promemoria = leggi("android/app/src/main/java/it/barbelldiva/coaching/PromemoriaDiva.kt");
  assert.match(promemoria, /ZoneId\.of\("Europe\/Rome"\)/);
  assert.match(promemoria, /setExactAndAllowWhileIdle/);
  assert.match(promemoria, /setAndAllowWhileIdle/, "ripiego inesatto dichiarato");
  assert.match(promemoria, /canScheduleExactAlarms/);
  ["checkin", "dopoPranzo", "questionario", "peso", "misure"].forEach((id) =>
    assert.match(promemoria, new RegExp('"' + id + '"')));
  const plugin = leggi("android/app/src/main/java/it/barbelldiva/coaching/NotificheDivaPlugin.kt");
  assert.match(plugin, /name = "NotificheDiva"/);
  assert.match(plugin, /POST_NOTIFICATIONS/);
  assert.match(plugin, /ACTION_REQUEST_SCHEDULE_EXACT_ALARM/);
  const manifest = leggi("android/app/src/main/AndroidManifest.xml");
  assert.match(manifest, /POST_NOTIFICATIONS/);
  assert.match(manifest, /RECEIVE_BOOT_COMPLETED/);
  assert.match(manifest, /BOOT_COMPLETED/);
  assert.match(manifest, /RicevitorePromemoria/);
  assert.doesNotMatch(manifest, /USE_EXACT_ALARM/, "niente permesso sveglia riservato");
  const main = leggi("android/app/src/main/java/it/barbelldiva/coaching/MainActivity.java");
  assert.match(main, /registerPlugin\(NotificheDivaPlugin\.class\)/);
  assert.match(main, /onNewIntent/);
  assert.match(main, /pianificaTutti/);
});

test("262.11 schermata impostazioni e cover popup senza banda", () => {
  const telefono = leggi("mobile/telefono.js");
  assert.match(telefono, /data-notifiche/);
  assert.match(telefono, /data-notifica-acceso/);
  assert.match(telefono, /data-notifica-ora/);
  assert.match(telefono, /notifiche: \{ nav: "Altro", html: notifiche \}/);
  const html = leggi("mobile/index.html");
  assert.match(html, /\.mo-messaggio\{/);
  assert.match(html, /\.messaggio-testo\{font-size:21px\}/, "cover: messaggio grande");
  assert.match(html, /#cornice\{position:fixed;inset:0/, "guscio pieno invariato, niente banda");
});

test("262.12 versione corrente ovunque", () => {
  assert.match(leggi("android/app/build.gradle"), /versionCode 237/);
  assert.match(leggi("android/app/build.gradle"), /versionName "2\.37"/);
  assert.match(leggi("app-config-b.js"), /build: "b2.53-passo122b-fix-etichette-anagrafica-20261222"/);
  const v = JSON.parse(leggi("versione-android.json"));
  assert.equal(v.versionCode, 237);
});

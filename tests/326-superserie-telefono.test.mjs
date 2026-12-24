/* Superserie sul telefono, scelta B di Alice (24/12/2026): due card legate.
 * Il legame `sup` della scheda deve viaggiare PC -> telefono, la Live mostra
 * le card del gruppo legate (badge A1/A2, freccia senza recupero), il timer
 * parte solo dopo l'ultimo membro e il recupero mostra tutto il giro. */
import test from "node:test";
import assert from "node:assert/strict";
import { righePerSettimana } from "../comune/prescrizione-giorno.js";
import { gruppoSuperserie, htmlLive } from "../mobile/live-scheda.js";
import { recuperoDopoSpunta } from "../mobile/workout-vivo.js";
import * as Sessione from "../mobile/sessione.js";

const scheda = {
  codice: "B",
  esercizi: [
    { nome: "Panca", distretto: "Pettorali", sup: "ss-1", prescrizione: { recupero: "2'", elencoSettimane: [{ serie: "3", ripetizioni: "8" }] } },
    { nome: "Croci", distretto: "Pettorali", sup: "ss-1", prescrizione: { recupero: "1:30", elencoSettimane: [{ serie: "3", ripetizioni: "12" }] } },
    { nome: "Squat", distretto: "Quadricipiti", sup: "ss-solo", prescrizione: { recupero: "3'", elencoSettimane: [{ serie: "4", ripetizioni: "6" }] } },
    { nome: "Lat machine", distretto: "Dorsali", sup: "ss-2", prescrizione: { elencoSettimane: [{ serie: "3", ripetizioni: "10" }] } },
    { nome: "Rematore", distretto: "Dorsali", sup: "ss-2", prescrizione: { elencoSettimane: [{ serie: "3", ripetizioni: "10" }] } },
    { nome: "Pullover", distretto: "Dorsali", sup: "ss-2", prescrizione: { elencoSettimane: [{ serie: "2", ripetizioni: "15" }] } }
  ]
};

test("326.1 il legame sup viaggia dal PC, il singolo resta senza", () => {
  const righe = righePerSettimana(scheda, 1);
  assert.equal(righe[0].sup, "ss-1");
  assert.equal(righe[1].sup, "ss-1");
  assert.equal(righe[2].sup, "", "una riga sola col sup non e' una superserie");
  assert.equal(righe[5].sup, "ss-2");
  assert.equal(righe[0].rec, "2'");
});

test("326.2 gruppo: lettera, membri, posizione; triset A1 A2 A3", () => {
  const righe = righePerSettimana(scheda, 1);
  const a = gruppoSuperserie(righe, 2);
  assert.equal(a.lettera, "A");
  assert.deepEqual(a.membri, [1, 2]);
  assert.equal(a.etichetta, "A2");
  const b = gruppoSuperserie(righe, 5);
  assert.equal(b.lettera, "B");
  assert.deepEqual(b.membri, [4, 5, 6]);
  assert.equal(b.etichetta, "B2");
  assert.equal(gruppoSuperserie(righe, 3), null);
});

test("326.3 Live B: due card legate, badge, freccia, serie separate", () => {
  const righe = righePerSettimana(scheda, 1);
  const esito = { stato: "letto", scheda: "B", dati: { esercizi: righe } };
  const html = htmlLive({ esito, indice: 1, sedute: [], sessione: null });
  assert.match(html, /data-ss-legame="A"/);
  assert.match(html, /SUPERSERIE A1/);
  assert.match(html, /SUPERSERIE A2/);
  assert.match(html, /↓ senza recupero/);
  assert.match(html, /Panca/);
  assert.match(html, /Croci/);
  assert.doesNotMatch(html, /Squat/, "fuori gruppo non entra nella schermata");
  assert.match(html, /data-indice="1"/);
  assert.match(html, /data-indice="2"/);
  assert.match(html, /Esercizi 1–2 \/ 6/);
  /* da A2 si vede lo stesso giro */
  const html2 = htmlLive({ esito, indice: 2, sedute: [], sessione: null });
  assert.match(html2, /SUPERSERIE A1/);
  assert.match(html2, /SUPERSERIE A2/);
  /* fuori gruppo: una card sola, niente legame */
  const solo = htmlLive({ esito, indice: 3, sedute: [], sessione: null });
  assert.doesNotMatch(solo, /ss-legame/);
  assert.match(solo, /Squat/);
});

test("326.4 timer: solo dopo l'ultimo membro del giro", () => {
  const righe = righePerSettimana(scheda, 1);
  assert.equal(recuperoDopoSpunta(righe, 1).parte, false, "A1: subito A2, niente recupero");
  assert.equal(recuperoDopoSpunta(righe, 2).parte, true, "A2: parte il recupero del giro");
  assert.equal(recuperoDopoSpunta(righe, 3).parte, true, "fuori gruppo come prima");
  assert.equal(recuperoDopoSpunta(righe, 4).parte, false);
  assert.equal(recuperoDopoSpunta(righe, 6).parte, true);
});

test("326.5 recupero: tutto il giro, REC dell'ultimo, prossimo dopo il gruppo", () => {
  Sessione.azzera();
  const righe = righePerSettimana(scheda, 1);
  Sessione.imposta({ stato: "letto", scheda: "B", dati: { scheda: "B", esercizi: righe } });
  Sessione.vai(1);
  const html = Sessione.htmlRecupero();
  assert.match(html, /data-ss-legame="A"/);
  assert.match(html, /SUPERSERIE A1/);
  assert.match(html, /SUPERSERIE A2/);
  assert.match(html, /1:30/, "REC di A2, ultimo del giro");
  assert.match(html, /Prossimo: Squat/);
  assert.equal(Sessione.dopoGruppo(), 3);
  assert.equal(Sessione.prossimo().nome, "Squat");
  Sessione.vai(3);
  assert.equal(Sessione.gruppoCorrente(), null);
  assert.equal(Sessione.dopoGruppo(), 4);
});

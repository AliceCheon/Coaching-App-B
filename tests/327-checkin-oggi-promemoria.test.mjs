import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { creaCheckin } from "../mobile/sync.js";

const leggi = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

/* Documento finto minimo: card con data, 5 segnali, tasto, nota, barra. */
function scena({ dataCard = "", accesi = {} } = {}) {
  const nodi = {
    "[data-checkin-data]": { getAttribute: () => dataCard },
    "[data-checkin-salva]": { disabled: true, textContent: "", setAttribute() {} },
    "[data-checkin-stato]": { textContent: "" },
    "[data-checkin-barra]": { setAttribute() {} }
  };
  for (const k of ["energia", "sonno", "doms", "stress", "fame"]) {
    nodi['[data-sig="' + k + '"] .on'] = accesi[k] ? { textContent: String(accesi[k]) } : null;
  }
  return { nodi, doc: { querySelector: (s) => nodi[s] || null } };
}
const ADESSO = () => new Date(2026, 11, 25, 11, 5);

test("327.1 campi vuoti: Salva spento, invia rifiuta, niente fatto", async () => {
  const { nodi, doc } = scena();
  const ck = creaCheckin({ documento: doc, adesso: ADESSO });
  ck.aggiorna();
  assert.equal(nodi["[data-checkin-salva]"].disabled, true);
  assert.match(nodi["[data-checkin-stato]"].textContent, /Tocca almeno un segnale/);
  const esito = await ck.invia();
  assert.equal(esito.ok, false);
});

test("327.2 gia salvato oggi invariato: Salva spento, tocco non risalva", async () => {
  const { nodi, doc } = scena({ dataCard: "2026-12-25", accesi: { energia: 4, sonno: 3 } });
  const ck = creaCheckin({ documento: doc, adesso: ADESSO });
  ck.aggiorna();
  assert.equal(nodi["[data-checkin-salva]"].disabled, true);
  assert.equal(nodi["[data-checkin-salva]"].textContent, "✓ Salvato");
  const esito = await ck.invia();
  assert.equal(esito.ok, false);
  assert.match(esito.motivo, /gia salvato/);
  /* Cambia una spunta: si puo salvare la modifica. */
  nodi['[data-sig="energia"] .on'] = { textContent: "5" };
  ck.aggiorna();
  assert.equal(nodi["[data-checkin-salva]"].disabled, false);
  assert.match(nodi["[data-checkin-salva]"].textContent, /Salva modifiche/);
});

test("327.3 solo check-in di oggi precompila; ieri resta ultimo, campi vuoti", () => {
  const tel = leggi("mobile/telefono.js");
  assert.match(tel, /DATI\.checkinData = dataCk === oggiIso \? dataCk : null/);
  assert.match(tel, /DATI\.checkinUltimoData = dataCk/);
  assert.match(tel, /if \(DATI\.checkinData && DATI\.checkinData !== oggiIso\)/);
  assert.match(tel, /Ultimo: " \+ breve\(DATI\.checkinUltimoData\)/);
  const css = leggi("mobile/index.html");
  assert.match(css, /\.btn:disabled/);
});

test("327.4 promemoria: canale a pianificazione, icona vera, registro eventi", () => {
  const kt = leggi("android/app/src/main/java/it/barbelldiva/coaching/PromemoriaDiva.kt");
  const pianifica = kt.slice(kt.indexOf("fun pianificaTutti"), kt.indexOf("fun pianificaTutti") + 400);
  assert.match(pianifica, /creaCanale\(context\)/);
  assert.match(kt, /R\.drawable\.ic_stat_diva/);
  assert.doesNotMatch(kt, /setSmallIcon\(R\.mipmap\.ic_launcher\)/);
  assert.match(kt, /registraEvento\(context, voce\.id \+ " programmato INESATTO/);
  assert.match(kt, /allarme scattato da solo/);
  assert.match(kt, /recuperato all'apertura \(era delle/);
  assert.match(kt, /ERRORE notifica/);
  const ricevitore = leggi("android/app/src/main/java/it/barbelldiva/coaching/RicevitoriPromemoria.kt");
  assert.match(ricevitore, /daAllarme = true/);
  const js = leggi("mobile/notifiche.js");
  assert.match(js, /Orari precisi: /);
  assert.match(js, /Samsung può rimandare il promemoria finché apri l'app/);
  assert.doesNotMatch(js, /la Diva suona all'ora scelta/);
  assert.match(js, /Ultimo evento: /);
});

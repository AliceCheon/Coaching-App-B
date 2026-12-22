import test from "node:test"; import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fasiTut, durataRecuperoSerie, meglioStorico, eRecord, testoRiepilogo,
  condividiTesto, fraseDiva, contestoDiva, applicaTasto,
  RECUPERO_SERIE_DEFAULT } from "../mobile/workout-vivo.js";
import { rigaSerieHtml, righePerSchermo } from "../mobile/live-scheda.js";
import * as S from "../mobile/sessione.js";
const leggi = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

test("278.1 spunta fatto: riga, sessione, snapshot/bozza, ripristino", () => {
  const html = rigaSerieHtml(2, { kg: "80", rip: "8", fatto: true }, false);
  assert.match(html, /data-fatto-serie="2"/); assert.match(html, /aria-pressed="true"/);
  assert.match(html, /sr-fatta/); assert.match(html, /✓/);
  assert.equal(righePerSchermo(null, [{ kg: "1", fatto: true }], 1)[0].fatto, true);
  S.azzera();
  S.imposta({ stato: "letto", dati: { scheda: "A", esercizi: [{ nome: "Panca piana", serie: "3", ripetizioni: "8", tut: "3-1-2", rec: "90\"" }] } });
  assert.equal(S.scrivi(1, 1, "fatto", true), true);
  S.scrivi(1, 1, "kg", "82,5"); S.scrivi(1, 1, "rip", "8");
  const snap = S.snapshot();
  assert.equal(snap.esercizi[0].righe[0].fatto, true);
  S.svuotaValori(); assert.equal(S.snapshot().esercizi[0].righe[0].fatto, false);
  const applicati = S.ripristinaValori(snap);
  assert.ok(applicati >= 1); assert.equal(S.snapshot().esercizi[0].righe[0].fatto, true);
  /* seduta salvata porta fatto */
  assert.match(leggi("mobile/sedute.js"), /voce\.fatto = true/);
});

test("278.2 timer recupero serie: REC scheda o default dichiarato; +30/annulla", () => {
  assert.deepEqual(durataRecuperoSerie({ rec: "2'" }), { secondi: 120, daScheda: true, testo: "REC 2' dalla scheda" });
  const d = durataRecuperoSerie({});
  assert.equal(d.secondi, RECUPERO_SERIE_DEFAULT); assert.equal(d.daScheda, false);
  assert.match(d.testo, /default 1:30 \(scheda senza REC\)/);
  const src = leggi("mobile/workout-vivo.js");
  assert.match(src, /data-vivo-piu30/); assert.match(src, /data-vivo-annulla/);
  assert.match(src, /avviaTimerSerie\(\{ riga: e \? e\.riga : null \}\)/, "parte alla spunta");
  /* timer generale Completa esercizio resta, con +30/annulla/bip */
  const ses = leggi("mobile/sessione.js");
  assert.match(ses, /data-recup-piu30/); assert.match(ses, /data-recup-annulla/);
  assert.match(ses, /suonaFine\(\{ finestra: win \}\)/);
  const timer = S.creaTimer({ secondi: 10, pianifica: () => 1, annulla: () => {} });
  assert.equal(timer.aggiungi(30), 40); assert.equal(timer.testo(), "0:40");
});

test("278.3 metronomo TUT: fasi dalla scheda, default dichiarato, start/stop", () => {
  const f = fasiTut("3-1-2");
  assert.equal(f.daScheda, true);
  assert.deepEqual(f.fasi.map((x) => x.secondi), [3, 1, 2]);
  assert.match(f.fasi[0].nome, /eccentrica/); assert.match(f.fasi[2].nome, /concentrica/);
  assert.deepEqual(fasiTut("2-0-2").fasi.map((x) => x.secondi), [2, 2], "pausa 0 saltata");
  const d = fasiTut("");
  assert.equal(d.daScheda, false); assert.equal(d.testo, "2-0-2");
  const src = leggi("mobile/workout-vivo.js");
  assert.match(src, /data-metro-toggle/); assert.match(src, /■ Ferma/);
  assert.match(src, /dataset\.salva === "metronomo"/, "niente più data-salva finto");
  assert.match(leggi("mobile/sessione.js"), /navigator\.vibrate/, "vibrazione");
  assert.match(leggi("mobile/sessione.js"), /AudioContext/, "bip");
});

test("278.4 tastierino numerico in-app, nota tastiera Samsung (v2.41), back", () => {
  const html = rigaSerieHtml(1, { kg: "", rip: "" }, false);
  assert.equal((html.match(/inputmode="none" readonly/g) || []).length, 4, "kg/rip/RPE/RIR");
  assert.equal(applicaTasto("8", "2", "kg"), "82");
  assert.equal(applicaTasto("82", ",", "kg"), "82,");
  assert.equal(applicaTasto("82,", "5", "kg"), "82,5");
  assert.equal(applicaTasto("82,5", "+2,5", "kg"), "85");
  assert.equal(applicaTasto("8", ",", "rip"), "8", "virgola solo kg");
  assert.equal(applicaTasto("85", "cancella", "kg"), "8");
  assert.equal(applicaTasto("85", "svuota", "kg"), "");
  const src = leggi("mobile/workout-vivo.js");
  assert.match(src, /data-tastiera-viva/);
  assert.match(src, /con-tastiera/, "layout spostato, campo non coperto");
  /* v2.41 scelta Alice: nota con tastiera Samsung, niente tastiera lettere. */
  assert.doesNotMatch(src, /apriTastieraTesto|tastiera-testo/);
  assert.match(leggi("mobile/sessione.js"), /<textarea class="ta" data-nota rows="3"/);
  assert.doesNotMatch(leggi("mobile/sessione.js"), /data-nota readonly/);
  const tel = leggi("mobile/telefono.js");
  assert.match(tel, /tastieraAperta\(\)\) \{ WV\.chiudiTastiera\(\)/, "back chiude tastiera prima di uscire");
});

test("278.5 condividi vero: riepilogo, share, fallback appunti onesto", async () => {
  const snap = { esercizi: [{ nome: "Panca piana", nota: "ottima", righe: [
    { kg: "82,5", rip: "8", rpe: "9", fatto: true }, { kg: "", rip: "", fatto: false }] }] };
  const testo = testoRiepilogo(snap, { scheda: "A", settimana: 3 });
  assert.match(testo, /Scheda A · S3/); assert.match(testo, /✓ 82,5 kg × 8 RPE 9/);
  assert.match(testo, /1 serie spuntate/);
  let condiviso = null;
  assert.deepEqual(await condividiTesto(testo, { share: async (o) => { condiviso = o; } }), { ok: true, via: "share" });
  assert.match(condiviso.text, /Panca piana/);
  let copiato = "";
  const fb = await condividiTesto(testo, { clipboard: { writeText: async (x) => { copiato = x; } } });
  assert.deepEqual(fb, { ok: true, via: "appunti" }); assert.equal(copiato, testo);
  const no = await condividiTesto(testo, {});
  assert.equal(no.ok, false); assert.match(no.motivo, /non offre/);
  const ann = await condividiTesto(testo, { share: async () => { const e = new Error("x"); e.name = "AbortError"; throw e; } });
  assert.equal(ann.annullato, true);
});

test("278.6 Diva Bot fissa: frasi contestuali, niente fluttuante (v2.41)", () => {
  for (const c of ["inizio", "serie", "recupero", "meta", "ultimo", "pr"])
    assert.ok(fraseDiva(c, 0).length > 10, c);
  assert.notEqual(fraseDiva("serie", 0), fraseDiva("serie", 1), "rotazione");
  assert.equal(contestoDiva({ corrente: 1, esercizi: [{}, {}, {}] }), "inizio");
  assert.equal(contestoDiva({ corrente: 2, esercizi: [{}, {}, {}] }), "meta");
  assert.equal(contestoDiva({ corrente: 3, esercizi: [{}, {}, {}] }), "ultimo");
  const src = leggi("mobile/workout-vivo.js");
  assert.doesNotMatch(src, /className = "diva-viva"|pointerdown|bd-b\.v1\.divaPos/, "via fluttuante");
  assert.match(src, /#schermo \.strip/, "parla la Diva fissa");
  assert.match(src, /data-diva-fissa/);
});

test("278.7 PR: rilevazione vs storico, una volta per esercizio/seduta, fuochi", () => {
  const storico = { "panca piana": { nome: "Panca piana", occorrenze: [
    { serie: [{ kg: 80, reps: 8 }, { kg: 82.5, reps: 6 }] },
    { serie: [{ kg: 82.5, reps: 7 }] }] } };
  const meglio = meglioStorico(storico, "Panca piana");
  assert.deepEqual([meglio.kg, meglio.ripAlKg], [82.5, 7]);
  assert.equal(eRecord(meglio, "82,5", "7"), null, "uguale non è PR");
  assert.match(eRecord(meglio, "85", "5").testo, /85 kg \(prima 82,5 kg\)/);
  assert.match(eRecord(meglio, "82,5", "8").testo, /× 8 \(prima × 7\)/);
  assert.equal(eRecord(null, "100", "10"), null, "senza storico niente PR inventato");
  S.azzera();
  S.imposta({ stato: "letto", dati: { scheda: "A", esercizi: [{ nome: "Panca piana", serie: "3" }] } });
  assert.equal(S.segnaPr(1), true); assert.equal(S.segnaPr(1), false, "una volta sola");
  assert.equal(S.snapshot().esercizi[0].prCelebrato, true, "persiste in bozza");
  const src = leggi("mobile/workout-vivo.js");
  assert.match(src, /data-pr-popup/); assert.match(src, /pr-fuochi/);
  assert.match(leggi("mobile/index.html"), /@keyframes prScoppio/);
  assert.match(leggi("mobile/telefono.js"), /data-pr-popup/, "back chiude popup PR");
});

test("278.8 colori ESATTI Barbell Diva A chiaro/scuro + OTA v2.24 + cover intatta", () => {
  const html = leggi("mobile/index.html");
  assert.match(html, /#schermo\[data-vista="live"\] \.card/);
  assert.doesNotMatch(html, /#341257|#5b238f|#8b2f9e|#2d1252|#ffd166/, "niente viola saturo v2.23");
  assert.match(html, /--bg-main:#070817;--bg2:#0d0d24;--surface:#15152f;--raised:#211b3e/, "scuro Midnight A");
  assert.match(html, /--bg-main:#c9a9e8;--bg2:#eadcf7;--surface:#fffafd;--raised:#f8eafa/, "chiaro Lavender Diva A");
  assert.match(html, /background:linear-gradient\(145deg,var\(--cardA\),var\(--cardB\)\)/);
  assert.match(html, /html\.schermo-cover #telefono\{width:100vw!important;height:100dvh!important/, "regola d'oro cover");
  assert.match(html, /\.spunta-serie\{width:38px;height:38px/);
  const v = JSON.parse(leggi("versione-android.json"));
  assert.equal(v.build, "b2.41-workout-nota-storico-20261222"); assert.equal(v.versionCode, 237); assert.equal(v.apkUrl,"https://github.com/AliceCheon/Coaching-App-B/releases/download/v2.37/barbell-diva-2.37-v237.apk");
  assert.match(leggi("android/app/build.gradle"), /versionCode 237/);
  assert.match(leggi("android/app/build.gradle"), /versionName "2\.37"/);
  assert.match(leggi("app-config-b.js"), /build: "b2.41-workout-nota-storico-20261222"/);
  assert.match(leggi("mobile/sync.js"), /workout-vivo\.js\?v=b2.41-workout-nota-storico-20261222/);
  assert.match(leggi("mobile/telefono.js"), /BD_WORKOUT_VIVO\.suVista/);
});

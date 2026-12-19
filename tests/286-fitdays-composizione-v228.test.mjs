import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dettagliDaHealthConnect } from "../mobile/health-connect.js";
import { schermateDaDocumenti } from "../comune/checkin-telefono.js";
const leggi=(p)=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

test("286.1 composizione Fitdays vera, fonte dichiarata, niente inventato",()=>{
  const r=dettagliDaHealthConnect({passi:1502,pesoKg:67.7,pesoFonte:"cn.icomon.fitdays",
    composizione:{grassoPercentuale:21.4,massaMagraKg:53.2,acquaKg:39.0,massaOsseaKg:3.6,bmrKcal:1519,fonte:"cn.icomon.fitdays"}},"2026-12-19");
  assert.equal(r.dettagli.peso.kg,67.7);
  assert.match(r.dettagli.peso.nota,/Fitdays/);
  assert.equal(r.composizione.grassoPercentuale,21.4);
  assert.equal(r.composizione.massaMagraKg,53.2);
  assert.ok(!r.mancanti.some(m=>/Fitdays/.test(m)));
  const vu=dettagliDaHealthConnect({passi:1502},"2026-12-19");
  assert.ok(vu.mancanti.includes("peso Fitdays"));
  assert.ok(vu.mancanti.includes("composizione corporea Fitdays"));
  const strano=dettagliDaHealthConnect({composizione:{grassoPercentuale:999}},"2026-12-19");
  assert.ok(!strano.composizione);
});

test("286.2 composizione arriva a schermate/numeri PC e Corpo",()=>{
  const sch=schermateDaDocumenti([{id:"2026-12-19",dato:{data:"2026-12-19","dettagli.composizione":{data:"2026-12-19",grassoPercentuale:21.4,massaMagraKg:53.2,fonte:"Fitdays via Health Connect"}}}]);
  assert.equal(sch.composizione.grassoPercentuale,21.4);
  assert.match(leggi("comune/numeri-telefono.js"),/salute\.composizione = sch\.composizione/);
  assert.match(leggi("mobile/telefono.js"),/Composizione corporea Fitdays/);
  assert.match(leggi("mobile/telefono.js"),/Health Connect non ha un tipo «circonferenze»/);
  assert.match(leggi("desktop/checkin-telefono-pc.js"),/Composizione Fitdays/);
});

test("286.3 nativo: record corpo opzionali, base Garmin intatta",()=>{
  const kt=leggi("android/app/src/main/java/it/barbelldiva/coaching/HealthConnectDivaPlugin.kt");
  for(const t of ["BodyFatRecord","LeanBodyMassRecord","BodyWaterMassRecord","BoneMassRecord","BasalMetabolicRateRecord"]) assert.match(kt,new RegExp(t));
  assert.match(kt,/permessiBase/); assert.match(kt,/permessiCorpo/);
  const man=leggi("android/app/src/main/AndroidManifest.xml");
  for(const p of ["READ_BODY_FAT","READ_LEAN_BODY_MASS","READ_BODY_WATER_MASS","READ_BONE_MASS","READ_BASAL_METABOLIC_RATE","READ_WEIGHT"]) assert.match(man,new RegExp(p));
  assert.doesNotMatch(man,/WRITE_BODY|WRITE_WEIGHT/);
});

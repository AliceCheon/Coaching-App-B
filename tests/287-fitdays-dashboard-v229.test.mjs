import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const leggi=(p)=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const tel=leggi("mobile/telefono.js");

test("287.1 Dashboard peso non resta trattino se pesata salvata sul telefono",()=>{
  assert.match(tel,/data-dashboard-peso/);
  assert.match(tel,/DATI\.salute\.pesoKg/);
  assert.match(tel,/vista === "casa".*attendiStorico/);
  assert.match(tel,/vista === "casa".*vai\(vista, false\)/);
});

test("287.2 composizione Fitdays visibile in Dashboard e Corpo con stato onesto",()=>{
  assert.ok((tel.match(/\$\{composizioneCard\(\)\}/g)||[]).length>=2);
  assert.match(tel,/data-fitdays-composizione/);
  assert.match(tel,/data-fitdays-stato/);
  assert.match(tel,/installa v2\.28 dal banner/);
  assert.match(tel,/scrittura Peso e Grasso corporeo/);
  assert.match(tel,/pesati di nuovo con Fitdays aperta/);
  assert.match(tel,/Importa da Health Connect e concedi grasso\/massa/);
});

test("287.3 import salva peso/fonte in cache salute per Dashboard immediata",()=>{
  assert.match(tel,/pesoKg: d\.peso && d\.peso\.kg/);
  assert.match(tel,/pesoFonte: d\.salute && d\.salute\.pesoFonte/);
  const m=JSON.parse(leggi("ota-manifest.json"));
  assert.equal(m.build,"b2.53-passo122b-fix-etichette-anagrafica-20261222");
  assert.equal(m.versionCodeNativoMinimo,237);
});

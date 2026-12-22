import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const leggi=(p)=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("288 PC lettura non cade su strumenti rimosso",()=>{
  const app=leggi("desktop/app-v31.js");
  assert.doesNotMatch(app,/if \(strumenti\) strumenti\.hidden/);
  assert.doesNotMatch(app,/querySelector\("#programma-strumenti"\)/);
  assert.match(leggi("desktop/index.html"),/rimosso su decisione Alice il blocco nascosto gigante #programma-strumenti/);
  const m=JSON.parse(leggi("ota-manifest.json"));
  assert.equal(m.build,"b2.53-passo122b-fix-etichette-anagrafica-20261222");
  assert.equal(m.versionCodeNativoMinimo,237);
});

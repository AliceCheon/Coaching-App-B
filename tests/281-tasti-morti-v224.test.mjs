/* tests/281 — audit tasti morti (fix consegna v2.23, branch v224).
 * Ogni tasto visibile o fa una cosa vera o è spento e lo dice:
 * - PC: v2.27 «Suggerimenti Diva Bot» veri (giudizio 1-10 dai dati reali),
 *   niente toggle finto né tasto demo nel blocco mockup rimosso.
 * - Telefono: ogni data-salva ha un gestore vero (workout-vivo intercetta
 *   metronomo/timer recupero/condividi in capture; circonferenze/pliche
 *   salvano in telefono.js) e ogni data-vai punta a una schermata vera.
 * - Nativo OTA: plugin registrato e preparaAvvio prima di super.onCreate. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const leggi = (p) => readFileSync(join(radice, p), "utf8");

test("PC: Suggerimenti Diva Bot veri, niente toggle finto", () => {
  const pc = leggi("desktop/index.html");
  const vista = leggi("comune/vista-programma.js");
  assert.doesNotMatch(pc, /id="pr-sugg"/, "tasto demo del mockup rimosso");
  assert.match(vista, /data-suggerimenti-diva/);
  assert.match(vista, /giudizioDivaBot/);
  assert.doesNotMatch(pc, /Suggerimenti: ' \+ \(on \? 'ON' : 'OFF'\)/);
});

test("telefono: ogni data-salva ha un gestore vero", () => {
  const telefono = leggi("mobile/telefono.js");
  const vivo = leggi("mobile/workout-vivo.js");
  const valori = new Set();
  for (const nome of readdirSync(join(radice, "mobile"))) {
    if (!nome.endsWith(".js")) continue;
    for (const m of leggi("mobile/" + nome).matchAll(/data-salva="([^"]+)"/g)) valori.add(m[1]);
  }
  assert.ok(valori.size >= 5);
  for (const v of valori) {
    const vero = vivo.includes('dataset.salva === "' + v + '"')
      || telefono.includes('[data-salva="' + v + '"]');
    assert.ok(vero, "data-salva senza gestore vero: " + v);
  }
});

test("telefono: ogni data-vai punta a una schermata vera", () => {
  const telefono = leggi("mobile/telefono.js");
  const blocco = telefono.match(/const SCHERME = \{([\s\S]*?)\n\};/);
  assert.ok(blocco, "SCHERME presente");
  const scherme = new Set([...blocco[1].matchAll(/^\s+(\w+):/gm)].map((m) => m[1]));
  for (const nome of readdirSync(join(radice, "mobile"))) {
    if (!nome.endsWith(".js")) continue;
    for (const m of leggi("mobile/" + nome).matchAll(/data-vai="([^"]+)"/g)) {
      assert.ok(scherme.has(m[1]), "data-vai senza schermata: " + m[1] + " in " + nome);
    }
  }
});

test("nativo OTA: registrato, preparaAvvio prima di super.onCreate", () => {
  const main = leggi("android/app/src/main/java/it/barbelldiva/coaching/MainActivity.java");
  assert.match(main, /registerPlugin\(OtaDivaPlugin\.class\)/);
  assert.ok(main.indexOf("OtaDiva.preparaAvvio(this)") < main.indexOf("super.onCreate"));
  const plugin = leggi("android/app/src/main/java/it/barbelldiva/coaching/OtaDivaPlugin.java");
  assert.match(plugin, /@CapacitorPlugin\(name = "OtaDiva"\)/);
  assert.match(plugin, /extends Plugin/);
  /* BridgeActivity dichiara onResume/onPause PUBLIC: un override protected
   * non compila (weaker access) ed era l'errore del run v2.23. */
  assert.match(main, /@Override public void onResume\(\)/);
  assert.match(main, /@Override public void onPause\(\)/);
});

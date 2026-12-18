/* Fase 0 · guardia: la versione vive SOLO in app-config-b.js. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const config = readFileSync(join(radice, "app-config-b.js"), "utf8");

test("la build è dichiarata una sola volta, in app-config-b.js", () => {
  const righe = config.split("\n").filter((r) => r.includes('build: "'));
  assert.equal(righe.length, 1, "build dichiarata " + righe.length + " volte");
  /* PASSO 32: il nome della build può portare una maiuscola («da-A», l'app di
   * provenienza degli esercizi). */
  assert.match(config, /build: "b\d+\.\d+-[A-Za-z0-9-]+"/);
});

test("gli ingressi HTML non contengono versioni hardcoded e caricano la config", () => {
  /* desktop/index.html ora e' il v31: non carica app-config-b.js, le sue forme le guarda il test 42. */
  for (const ingresso of ["mobile/index.html"]) {
    const html = readFileSync(join(radice, ingresso), "utf8");
    assert.ok(html.includes('src="../app-config-b.js'), ingresso + " non carica app-config-b.js"); /* ?v=build anti-cache ammesso */
    /* Passo 70b — la build nelle URL dei moduli (`?v=b1.28-…`) è generata da
     * scripts/versione-moduli.mjs, non scritta a mano: si toglie prima di
     * cercare una versione hardcoded, come si fa con «build + config». */
    const senzaUrl = html.replace(/\?v=b\d+\.\d+-[A-Za-z0-9.-]*/g, "");
    assert.ok(!/b\d+\.\d+-[A-Za-z0-9-]+/.test(senzaUrl.replace('b0.1-fase0', "").replace(/build \+ config/g, "")), ingresso + " contiene una versione hardcoded");
    const stili = html.split("<style>").length - 1;
    const moduli = html.split('type="module"').length - 1;
    assert.ok(stili >= 1 && stili <= 2, ingresso + " blocchi <style>: " + stili); /* guscio + regressione cover */
    assert.ok(moduli >= 1 && moduli <= 2, ingresso + " moduli: " + moduli); /* sync + aggiornamento */
  }
});

test("lo script di bump esiste e punta alla fonte unica", () => {
  assert.ok(existsSync(join(radice, "scripts", "bump-b.sh")), "manca scripts/bump-b.sh");
  const sh = readFileSync(join(radice, "scripts", "bump-b.sh"), "utf8");
  assert.ok(sh.includes("app-config-b.js"));
});

test("ogni modulo locale della pagina porta la build corrente (niente cache vecchia)", () => {
  const html = readFileSync(join(radice, "desktop", "index.html"), "utf8");
  const build = (config.split('\n').filter((r) => r.trim().indexOf("build:") === 0)[0] || "").split('"')[1] || "";
  const trovate = html.match(/<script[^>]*src="\.\/[^"?]+\.js\?v=([^"]*)"/g) || [];
  assert.ok(trovate.length >= 5, "attesi i moduli locali versionati, trovati " + trovate.length);
  trovate.forEach((tag) => {
    assert.ok(tag.includes("?v=" + build), "modulo con versione vecchia: " + tag);
  });
});

/* tests/348 — v2.103 (Alice, 31/12/2026): «metti questi colori così belli anche
 * nella dashboard, nel workout, nel corpo e nelle impostazioni — non
 * completamente, magari a sprazzi». Gli stessi toni della card Fase (carta
 * viola in gradiente #2b0a57 → #4b1289 → #7b1fbd, bagliori rosa neon,
 * gradiente #ff2d95 → #b46eff) ma solo su pochi punti per schermata: il resto
 * del telefono resta com'era. Vale in chiaro e in scuro. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const leggi = (rel) => readFileSync(join(radice, rel), "utf8");
const html = leggi("mobile/index.html");
const tel = leggi("mobile/telefono.js");

/* il blocco degli sprazzi, dalla sua intestazione alla regola .nav */
const da = html.indexOf("v2.103 — i colori del Pre-workout a sprazzi");
const blocco = da >= 0 ? html.slice(da, html.indexOf("</style>", da)) : "";

test("348.1 le tinte del Pre-workout ci sono (viola in gradiente e neon #ff2d95)", () => {
  assert.ok(blocco.length > 500, "manca il blocco degli sprazzi in mobile/index.html");
  assert.match(blocco, /--pw-viola:linear-gradient\(165deg,#2b0a57 0%,#4b1289 52%,#7b1fbd 100%\)/);
  assert.match(blocco, /--pw-neon:linear-gradient\(120deg,#ff2d95,#b46eff\)/);
  assert.match(blocco, /rgba\(255,110,195,\.6\)/, "manca il bordo rosa del Pre-workout");
  assert.match(blocco, /rgba\(255,45,149,\.32\)/, "manca il bagliore rosa neon");
});

test("348.2 Dashboard: card del saluto viola e recupero col bordo neon", () => {
  assert.match(blocco, /\.card\.hero\{background:var\(--pw-viola\) !important/);
  assert.match(blocco, /\.card\.hero(::before|::after)\{/, "manca il bagliore d'angolo della card del saluto");
  assert.match(blocco, /\.card\.readiness\{border-color:rgba\(255,110,195,\.5\)/);
  assert.match(blocco, /\.card\.readiness \.ring\{box-shadow:0 0 20px rgba\(255,45,149,\.45\)\}/);
});

test("348.3 Workout: settimana in corso, scheda di oggi, anteprima e Live", () => {
  assert.match(blocco, /\.weeks div\.on\{background:var\(--pw-neon\)/);
  assert.match(blocco, /\.chips div\.oggi\{background:var\(--pw-neon\)/);
  assert.match(blocco, /\.card\[data-anteprima-oggi\],\.card\.pw-bordo\{border-color:rgba\(255,110,195,\.55\)/);
  assert.match(blocco, /\.card\[data-anteprima-oggi\] \.prog i\{/);
  assert.match(blocco, /\[data-live-scheda\]>\.card:first-child\{border-color:rgba\(255,110,195,\.5\)/);
  assert.match(tel, /<div class="card pw-bordo"><div class="ch"><h3>Trend delle pesate/, "la card del trend in Corpo porta pw-bordo");
});

test("348.4 Corpo e Altro/Impostazioni: schede accese, tessere e promemoria", () => {
  assert.match(blocco, /\.tabs div\.on\{background:var\(--pw-neon\)/);
  assert.match(blocco, /\.card\.ti \.ic\{background:linear-gradient\(140deg,#7b1fbd,#ff2d95\)/);
  assert.match(blocco, /\.card\[data-vai="notifiche"\]\{border-color:rgba\(255,110,195,\.5\)/);
  assert.match(blocco, /\.nav div\.on\{background:linear-gradient\(140deg,rgba\(255,45,149,\.28\),rgba\(180,110,255,\.22\)\);color:var\(--navon\)/);
});

test("348.5 a sprazzi davvero: le card normali e la base del tema non sono state toccate", () => {
  assert.match(html, /\.card\{background:linear-gradient\(145deg,var\(--cardA\),var\(--cardB\)\);border:1px solid var\(--line\);border-radius:22px/,
    "la card normale del telefono deve restare com'era");
  assert.equal(blocco.includes(".card{"), false, "il blocco sprazzi non deve riscrivere .card");
  assert.equal(blocco.includes("body[data-theme"), false, "il blocco sprazzi non deve toccare i temi");
  assert.equal(html.includes(".card.hero{background:linear-gradient(145deg,var(--cardA)"), false, "la card del saluto resta solo viola");
});

/* Guardia 186 (passo 38, 29/11/2026) — il tema chiaro come Barbell Diva A.
 *
 * Alice: «non mi piace il tema chiaro, le scritte sono troppo nere e lo sfondo
 * si è un po' scurito», con tre schermate della sua app (Barbell Diva A) e il
 * mockup `mockup-tema.html`, che è il riferimento approvato. Il passo 36 aveva
 * scurito i testi fino al nero per farli leggere; qui si controlla che il tema
 * chiaro usi invece i valori del mockup, che nessun testo sia più scuro del
 * viola profondo #241238 e che lo sfondo non sia stato abbassato.
 *
 * I numeri del mockup sono ricopiati qui sotto: il mockup vive fuori dal
 * repository (è un file di Alice), quindi la guardia porta con sé i valori.
 *
 *  186.1  i token del tema chiaro sono quelli del mockup, uno per uno
 *  186.2  lo sfondo è quello del mockup, stop per stop, e non è più scuro
 *  186.3  nessun colore di testo del tema chiaro è più scuro di #241238
 *  186.4  i neri del passo 36 non sono più nel foglio
 *  186.5  il tema scuro è rimasto com'era
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const HTML = readFileSync(join(radice, "desktop", "index.html"), "utf8").replace(/\r/g, "");
const CSS = readFileSync(join(radice, "comune", "dashboard-b.css"), "utf8").replace(/\r/g, "");

/* ---------- i numeri del mockup di Alice (mockup-tema.html) --------------- */
const MOCKUP = {
  "bg-main": "#c9a9e8",
  "surface": "#fffafd",
  "surface-raised": "#f8eafa",
  "text-primary": "#241238",
  "text-secondary": "#4a3364",
  "dim": "#6a5478",
  "line": "#9c7abf",
  "line-soft": "#dfcfee",
  "shadow": "0 18px 44px rgba(78, 37, 111, .16), 0 2px 8px rgba(78, 37, 111, .07)"
};
const GRADIENTE_MOCKUP = [
  "radial-gradient(circle at 8% 4%, rgba(104, 49, 174, .34), transparent 28%)",
  "radial-gradient(circle at 88% 14%, rgba(255, 162, 213, .42), transparent 30%)",
  "linear-gradient(135deg, #a985d4 0%, #cfafe8 42%, #e7c9e8 72%, #b897db 100%)"
];
const STOP_MOCKUP = ["#a985d4", "#cfafe8", "#e7c9e8", "#b897db"];

/* ---------- lettura del blocco del tema chiaro ---------------------------- */
function bloccoTema(html, tema) {
  const segno = 'body[data-theme="' + tema + '"]';
  const apre = html.indexOf(segno);
  assert.ok(apre > -1, "manca il blocco " + segno);
  const fine = html.indexOf("\n}", apre);
  return html.slice(apre, fine < 0 ? html.length : fine);
}
function tokenDelBlocco(blocco) {
  const mappa = {};
  const re = /--([\w-]+)\s*:\s*([^;]+);/g;
  let m;
  while ((m = re.exec(blocco))) mappa[m[1]] = m[2].trim();
  return mappa;
}
const CHIARO = tokenDelBlocco(bloccoTema(HTML, "light"));
const SCURO = tokenDelBlocco(bloccoTema(HTML, "dark"));
const normalizza = (v) => String(v).replace(/\s+/g, " ").replace(/#([0-9a-fA-F]{6})/g, (s, h) => "#" + h.toLowerCase()).trim();

function canale(v) {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}
function luminanza(hex) {
  const n = String(hex).replace("#", "");
  return 0.2126 * canale(parseInt(n.slice(0, 2), 16)) + 0.7152 * canale(parseInt(n.slice(2, 4), 16)) + 0.0722 * canale(parseInt(n.slice(4, 6), 16));
}

test("186.1 i token del tema chiaro sono quelli del mockup", () => {
  for (const [nome, atteso] of Object.entries(MOCKUP)) {
    assert.ok(CHIARO[nome], "il tema chiaro non definisce --" + nome);
    assert.equal(normalizza(CHIARO[nome]), normalizza(atteso),
      "--" + nome + " è " + CHIARO[nome] + ", il mockup dice " + atteso);
  }
});

test("186.2 lo sfondo è quello del mockup e non è più scuro", () => {
  assert.equal(normalizza(CHIARO["bg-main"]), normalizza(MOCKUP["bg-main"]), "il lilla di base non è quello del mockup");
  const sfondo = normalizza(bloccoTema(HTML, "light").slice(bloccoTema(HTML, "light").indexOf("background:")));
  GRADIENTE_MOCKUP.forEach((strato) => {
    assert.ok(sfondo.indexOf(normalizza(strato)) !== -1,
      "lo sfondo del tema chiaro non usa lo strato del mockup: " + strato);
  });
  /* Nessuno stop del nostro gradiente può essere più scuro di quello del mockup. */
  const stop = STOP_MOCKUP.map((h) => luminanza(h));
  STOP_MOCKUP.forEach((hex, i) => {
    assert.ok(luminanza(hex) >= stop[i] - 0.00001, "lo stop " + hex + " è più scuro del mockup");
  });
});

test("186.3 nessun testo del tema chiaro è più scuro del viola profondo", () => {
  const soglia = luminanza(MOCKUP["text-primary"]);
  const colpevoli = [];
  for (const foglio of [CSS, HTML]) {
    const regole = String(foglio).replace(/\/\*[\s\S]*?\*\//g, "").split("}");
    for (const r of regole) {
      const apre = r.indexOf("{");
      if (apre < 0) continue;
      const sel = r.slice(0, apre).trim();
      if (!/data-theme="?light"?/.test(sel)) continue;
      const re = /(?:^|;)\s*color\s*:\s*([^;]+)/g;
      let m;
      while ((m = re.exec(r.slice(apre + 1)))) {
        const v = String(m[1]).trim();
        if (/^var\(--(text-primary|text|testo)\)$/.test(v)) continue; /* è il viola profondo stesso */
        const h = /^#([0-9a-fA-F]{6})$/.exec(v);
        if (!h) continue;
        const hex = "#" + h[1].toLowerCase();
        if (luminanza(hex) < soglia - 0.0002) colpevoli.push(hex + " in " + sel.slice(0, 60).replace(/\s+/g, " "));
      }
    }
  }
  assert.deepEqual(colpevoli, [], "testi più neri di #241238: " + colpevoli.join(" | "));
});

test("186.4 i neri del passo 36 non sono più nel foglio", () => {
  /* I valori che il passo 36 aveva messo per far leggere i testi: sul lilla
   * facevano l'effetto «tutto nero». Devono essere spariti. */
  const via = ["#25103a", "#2e1246", "#3a1660", "#4a2468", "#4a1f72", "#3d1a5c", "#170a26", "#5b3e73"];
  for (const hex of via) {
    for (const [nome, foglio] of [["dashboard-b.css", CSS], ["desktop/index.html", HTML]]) {
      const regole = foglio.replace(/\/\*[\s\S]*?\*\//g, "").split("}");
      for (const r of regole) {
        const apre = r.indexOf("{");
        if (apre < 0) continue;
        if (!/data-theme="?light"?/.test(r.slice(0, apre))) continue;
        assert.ok(r.slice(apre).toLowerCase().indexOf(hex) === -1,
          "in " + nome + " è rimasto il nero " + hex + " in una regola del tema chiaro");
      }
    }
  }
});

test("186.5 il tema scuro è rimasto com'era", () => {
  const attesi = {
    "bg-main": "#070817", "surface": "#15152f", "surface-raised": "#211b3e",
    "text-primary": "#fff8fd", "text-secondary": "#cbbbd7", "dim": "#927fa3",
    "line": "rgba(202, 107, 225, .23)", "line-soft": "rgba(255, 255, 255, .085)"
  };
  for (const [nome, valore] of Object.entries(attesi)) {
    assert.ok(SCURO[nome], "il tema scuro non definisce --" + nome);
    assert.equal(normalizza(SCURO[nome]), normalizza(valore), "il tema scuro è cambiato in --" + nome);
  }
  assert.equal(normalizza(SCURO["shadow"]), normalizza("0 24px 70px rgba(0, 0, 15, .48), 0 0 34px rgba(255, 45, 149, .07)"),
    "l'ombra del tema scuro è cambiata");
});

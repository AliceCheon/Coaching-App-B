/* Prepara www-android/ per Capacitor senza duplicare il sorgente nel repo.
 * Copia solo la versione telefono + comune + config: niente desktop/Study.
 * La struttura resta mobile/ + comune/ così i percorsi relativi esistenti
 * continuano a funzionare identici a GitHub Pages. */
import { cpSync, mkdirSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(radice, "www-android");
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(join(radice, "mobile"), join(out, "mobile"), { recursive: true });
cpSync(join(radice, "comune"), join(out, "comune"), { recursive: true });
cpSync(join(radice, "app-config-b.js"), join(out, "app-config-b.js"));
writeFileSync(join(out, "index.html"), `<!DOCTYPE html>
<html lang="it"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Barbell Diva</title>
<meta http-equiv="refresh" content="0; url=./mobile/index.html">
<style>html,body{height:100%;margin:0;background:#070817;color:#fff8fd;font-family:system-ui,sans-serif}main{height:100%;display:grid;place-items:center}</style>
</head><body><main>Barbell Diva…</main><script>location.replace("./mobile/index.html")</script></body></html>
`);
for (const p of ["index.html", "mobile/index.html", "mobile/health-connect.js", "comune/checkin-telefono.js", "app-config-b.js"]) {
  if (!existsSync(join(out, p))) throw new Error("manca " + p + " in www-android");
}
console.log("www-android pronta: mobile + comune + config");

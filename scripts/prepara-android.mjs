/* Prepara www-android/ per Capacitor senza duplicare il sorgente nel repo.
 * Copia solo la versione telefono + comune + config: niente desktop/Study.
 * La struttura resta mobile/ + comune/ così i percorsi relativi esistenti
 * continuano a funzionare identici a GitHub Pages. */
import { cpSync, mkdirSync, rmSync, writeFileSync, existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { introHtml } from "./intro-android.mjs";
import { fileURLToPath } from "node:url";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(radice, "www-android");
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(join(radice, "mobile"), join(out, "mobile"), { recursive: true });
cpSync(join(radice, "comune"), join(out, "comune"), { recursive: true });
cpSync(join(radice, "app-config-b.js"), join(out, "app-config-b.js"));
/* Cache-busting totale: ogni import/query nel pacchetto APK porta la build
 * corrente, mai una vecchia stringa rimasta in un modulo. */
const rigaBuild = readFileSync(join(radice, "app-config-b.js"), "utf8").split("\n")
  .filter((r) => r.trim().indexOf("build:") === 0)[0] || "";
const buildCorrente = (rigaBuild.split('"')[1] || "").trim();
if (!buildCorrente) throw new Error("build mancante in app-config-b.js");
const riscrivi = (dir) => {
  for (const nome of readdirSync(dir)) {
    const percorso = join(dir, nome);
    if (statSync(percorso).isDirectory()) riscrivi(percorso);
    else if (/\.(js|html|css)$/.test(nome)) {
      const prima = readFileSync(percorso, "utf8");
      const dopo = prima.replace(/\?v=b[0-9][^"' )]+/g, "?v=" + buildCorrente);
      if (dopo !== prima) writeFileSync(percorso, dopo);
    }
  }
};
riscrivi(out);
/* Intro APK: la stessa splash premium del PC/telefono (BD rosa-viola),
 * mostrata un attimo prima di entrare, senza bloccare l'avvio. */
writeFileSync(join(out, "index.html"), `<!DOCTYPE html>
<html lang="it"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Barbell Diva</title>
<meta http-equiv="Cache-Control" content="no-cache, no-store, must-revalidate">
<meta http-equiv="Pragma" content="no-cache">
<meta http-equiv="refresh" content="1; url=./mobile/index.html?v=b2.53-passo122b-fix-etichette-anagrafica-20261222">
<style>
html,body{height:100%;margin:0}
body{display:flex;align-items:center;justify-content:center;overflow:hidden;padding:clamp(16px,4vmin,48px);box-sizing:border-box;
 background:radial-gradient(circle at 25% 20%,rgba(255,79,163,.28),transparent 36%),radial-gradient(circle at 80% 75%,rgba(168,85,247,.34),transparent 40%),#120c1a;
 color:#fff7fc;font-family:Inter,ui-rounded,system-ui,-apple-system,"Segoe UI",sans-serif}
.card{margin:auto;text-align:center;padding:clamp(26px,5vmin,54px);width:min(86vw,calc(60vmin + 130px));min-width:min(86vw,350px);max-width:min(92vw,560px);box-sizing:border-box;
 border:1px solid rgba(255,255,255,.18);border-radius:clamp(22px,3.4vmin,34px);background:rgba(32,18,47,.62);box-shadow:0 22px 64px rgba(18,8,30,.34)}
.monogram{width:clamp(68px,18vmin,190px);height:clamp(68px,18vmin,190px);margin:0 auto clamp(16px,2.6vmin,28px);display:grid;place-items:center;
 border-radius:clamp(23px,6vmin,62px);background:linear-gradient(135deg,#ff4fa3,#a855f7);box-shadow:0 12px 35px rgba(255,79,163,.34);
 font-weight:1000;font-size:clamp(1.35rem,6.4vmin,4.2rem);letter-spacing:-.02em;line-height:1;color:#fff7fc}
h1{margin:0;letter-spacing:.12em;font-size:clamp(1.25rem,3.4vmin,2.1rem);font-weight:800}
p{color:#decdea;margin:clamp(7px,1.2vmin,12px) 0 clamp(16px,2.6vmin,24px);font-size:clamp(.95rem,2.2vmin,1.3rem)}
small{color:rgba(255,247,252,.78);display:block;margin-bottom:clamp(10px,1.6vmin,16px);font-size:clamp(.8rem,1.7vmin,1rem)}
.loader{height:clamp(4px,.9vmin,9px);border-radius:99px;overflow:hidden;background:rgba(255,255,255,.13)}
.loader::after{content:"";display:block;height:100%;width:42%;border-radius:inherit;background:linear-gradient(90deg,#ffb8dc,#a855f7);animation:shimmer 1.1s cubic-bezier(.2,.8,.2,1) infinite}
@keyframes shimmer{from{transform:translateX(-115%)}to{transform:translateX(255%)}}
@media (prefers-reduced-motion:reduce){.loader::after{animation:none;width:100%}}
</style></head><body>
<main class="card" role="status" aria-live="polite"><div class="monogram" aria-hidden="true">BD</div><h1>BARBELL DIVA</h1><p>Lift. Slay. Repeat.</p><small>Loading your empire…</small><div class="loader" aria-hidden="true"></div></main>
<script>setTimeout(function(){location.replace("./mobile/index.html?v=b2.53-passo122b-fix-etichette-anagrafica-20261222")},650)</script>
</body></html>
`);
for (const p of ["index.html", "mobile/index.html", "mobile/health-connect.js", "mobile/accesso-google.js", "comune/checkin-telefono.js", "app-config-b.js"]) {
  if (!existsSync(join(out, p))) throw new Error("manca " + p + " in www-android");
}
const intro = readFileSync(join(out, "index.html"), "utf8");
if (!intro.includes(">BD<") || !intro.includes("./mobile/index.html?v=")) throw new Error("intro BD o redirect mobile mancanti in www-android/index.html");
console.log("www-android pronta: intro BD + mobile + comune + config");

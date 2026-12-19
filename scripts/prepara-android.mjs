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
writeFileSync(join(out, "index.html"), introHtml(buildCorrente));
for (const p of ["index.html", "mobile/index.html", "mobile/health-connect.js", "mobile/accesso-google.js", "comune/checkin-telefono.js", "app-config-b.js"]) {
  if (!existsSync(join(out, p))) throw new Error("manca " + p + " in www-android");
}
const intro = readFileSync(join(out, "index.html"), "utf8");
if (!intro.includes(">BD<") || !intro.includes("./mobile/index.html?v=")) throw new Error("intro BD o redirect mobile mancanti in www-android/index.html");
console.log("www-android pronta: intro BD + mobile + comune + config");

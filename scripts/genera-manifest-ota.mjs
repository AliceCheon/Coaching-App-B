/* Genera ota-manifest.json + ota-intro.html per gli aggiornamenti web
 * automatici (OTA) dell'app Android, pubblicati da GitHub Pages insieme
 * al resto del repo.
 *
 * Il bundle è esattamente ciò che prepara-android.mjs mette nell'APK:
 * index.html (intro BD) + mobile/ + comune/ + app-config-b.js.
 * La root di Pages è la landing PC, quindi l'intro viaggia come
 * ota-intro.html e nel manifest è mappata su index.html (campo `url`).
 *
 * Ogni file porta SHA-256 e byte: l'app scarica SOLO da
 * alicecheon.github.io/Coaching-App-B, verifica ogni hash e scarta tutto
 * se anche un file non torna. hashBundle riassume l'intero elenco.
 *
 * Uso: node scripts/genera-manifest-ota.mjs [cartella-repo]
 * Da rilanciare a OGNI bump di build prima di pubblicare: se un file del
 * bundle cambia senza rigenerare il manifest, l'app rifiuta l'update
 * (hash errato) e resta sulla versione precedente — mai un bundle misto.
 */
import { hash } from "node:crypto";
import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { introHtml } from "./intro-android.mjs";

const radice = process.argv[2] || join(dirname(fileURLToPath(import.meta.url)), "..");
const config = readFileSync(join(radice, "app-config-b.js"), "utf8");
/* Niente regex con due-punti: la guardia privacy (tests/08) la scambia
 * per un percorso Windows. Le righe si leggono e si tagliano. */
const riga = (chiave) => (config.split("\n").filter((r) => r.trim().indexOf(chiave) === 0)[0] || "");
const build = (riga("build:").split('"')[1] || "").trim();
const versionCode = Number((riga("versionCodeAndroid:").split(":")[1] || "").replace(/[^0-9]/g, ""));
if (!build || !versionCode) throw new Error("build/versionCodeAndroid mancanti in app-config-b.js");
/* Finché il bundle web non usa niente di nativo che l'APK vecchio non ha, il
 * minimo nativo può stare più basso dell'APK pubblicato: versione-android.json
 * lo dichiara (`versionCodeNativoMinimo`) e così Alice riceve le correzioni web
 * anche restando sull'APK che ha già, senza reinstallare. Senza il campo vale
 * il versionCodeAndroid, come prima. */
function numeroMinimoNativo() {
  try {
    const dati = JSON.parse(readFileSync(join(radice, "versione-android.json"), "utf8"));
    const n = Number(dati.versionCodeNativoMinimo);
    if (Number.isFinite(n) && n > 0 && n <= versionCode) return n;
  } catch (e) { /* niente file: si usa il versionCodeAndroid */ }
  return versionCode;
}

const sha256 = (buf) => hash("sha256", buf, "hex");
const voci = [];
const aggiungi = (path, url, contenuto) => {
  voci.push({ path, url, sha256: sha256(contenuto), bytes: contenuto.length });
};
const cammina = (dir) => {
  for (const nome of readdirSync(dir).sort()) {
    const percorso = join(dir, nome);
    if (statSync(percorso).isDirectory()) cammina(percorso);
    else {
      const rel = relative(radice, percorso).split(sep).join("/");
      aggiungi(rel, rel, readFileSync(percorso));
    }
  }
};
cammina(join(radice, "mobile"));
cammina(join(radice, "comune"));
aggiungi("app-config-b.js", "app-config-b.js", readFileSync(join(radice, "app-config-b.js")));
const intro = Buffer.from(introHtml(build), "utf8");
writeFileSync(join(radice, "ota-intro.html"), intro);
aggiungi("index.html", "ota-intro.html", intro);
voci.sort((a, b) => (a.path < b.path ? -1 : 1));

const hashBundle = sha256(Buffer.from(voci.map((v) => v.path + ":" + v.sha256).join("\n"), "utf8"));
const manifest = {
  schema: 1,
  build,
  /* Versione nativa minima per applicare questo bundle web: se un domani
   * il web richiede un plugin nativo nuovo, qui sale il numero e l'app
   * vecchia mostra il banner APK invece di applicare un bundle rotto. */
  versionCodeNativoMinimo: numeroMinimoNativo(),
  hashBundle,
  file: voci,
  nota: "Bundle web Barbell Diva: scaricato e verificato (SHA-256) dall'app Android da alicecheon.github.io, applicato alla riapertura, rollback automatico se l'avvio non si conferma. Rigenerare con scripts/genera-manifest-ota.mjs a ogni bump.",
};
writeFileSync(join(radice, "ota-manifest.json"), JSON.stringify(manifest, null, 1) + "\n");
const totale = voci.reduce((s, v) => s + v.bytes, 0);
console.log("ota-manifest.json: build " + build + ", " + voci.length + " file, " +
  (totale / 1024).toFixed(0) + " KB, hashBundle " + hashBundle.slice(0, 12) + "…");

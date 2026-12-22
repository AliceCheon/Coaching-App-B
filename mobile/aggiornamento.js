/* Aggiornamenti Barbell Diva Android — v2.22 OTA.
 *
 * Alice non deve più scaricare un APK a ogni correzione web:
 *  - il bundle web (mobile/ + comune/ + app-config-b.js + intro) viene
 *    scaricato da GitHub Pages, SOLO da alicecheon.github.io/Coaching-App-B,
 *    file per file, verificando SHA-256 e byte di ognuno contro
 *    ota-manifest.json (generato da scripts/genera-manifest-ota.mjs);
 *  - il bundle verificato viene parcheggiato dal plugin nativo OtaDiva e
 *    applicato alla RIAPERTURA dell'app (mai a metà workout/bozza):
 *    login, dati e bozze vivono in localStorage/IndexedDB sulla stessa
 *    origine https://localhost e non vengono toccati;
 *  - se il nuovo bundle non conferma l'avvio (schermata mai renderizzata),
 *    il nativo fa rollback automatico al bundle precedente o agli asset
 *    dell'APK, e quella build viene rifiutata per sempre (niente loop);
 *  - il banner APK appare SOLO se serve davvero un nativo nuovo:
 *    versionCodeNativoRichiesto (versione-android.json) maggiore di quello
 *    installato E apkUrl HTTPS reale. Per le sole modifiche web: niente
 *    banner, niente download manuale.
 *
 * Le funzioni pure in alto sono provate in tests/280-ota-v223.test.mjs con
 * download/hash/rollback simulati; il runtime in basso gira solo nell'APK.
 */
export const ORIGINE_OTA = "https://alicecheon.github.io/Coaching-App-B/";
export const URL_MANIFEST = ORIGINE_OTA + "ota-manifest.json";
export const URL_VERSIONE = ORIGINE_OTA + "versione-android.json";
/* Pages/CDN può servire per qualche minuto il manifest VECCHIO mentre i
 * file sono già nuovi (o viceversa) durante un deploy: il 22/12/2026 il
 * telefono di Alice (b2.37) ha letto il manifest b2.42 (checkin-telefono
 * 27076 byte) ma scaricato il file b2.43 già pubblicato (27494 byte):
 * «byte diversi» e nessun aggiornamento. `cache: no-store` salta la cache
 * del browser, NON quella CDN: serve un parametro che cambia a ogni
 * controllo per manifest/versione, e un secondo tentativo con parametro
 * nuovo per il singolo file che non torna. */
export function urlConCacheBust(url, ora = Date.now()) {
  return url + (url.includes("?") ? "&" : "?") + "cb=" + ora;
}
const ESTENSIONI = /\.(js|html|css|json|webmanifest|png|woff2|svg)$/;

/* Percorso dentro il bundle: solo le zone note, niente risalite, niente
 * file eseguibili/nativi. Lo stesso controllo lo rifà il plugin nativo. */
export function percorsoValido(path) {
  if (typeof path !== "string" || path.includes("..") || path.startsWith("/")) return false;
  if (path === "index.html" || path === "app-config-b.js") return true;
  return /^(mobile|comune)\/[A-Za-z0-9._/-]+$/.test(path) && ESTENSIONI.test(path);
}
/* URL sorgente su Pages: uguale al path, tranne l'intro (la root di Pages
 * è la landing PC, l'intro APK viaggia come ota-intro.html). */
export function urlValido(voce) {
  if (!voce) return false;
  if (voce.path === "index.html") return voce.url === "ota-intro.html";
  return voce.url === voce.path;
}
export function manifestValido(m) {
  if (!m || m.schema !== 1) return { ok: false, motivo: "manifest non riconosciuto" };
  if (!/^b\d+\.\d+-[A-Za-z0-9-]+$/.test(m.build || "")) return { ok: false, motivo: "build del manifest non valida" };
  if (!Number.isFinite(Number(m.versionCodeNativoMinimo))) return { ok: false, motivo: "versionCodeNativoMinimo mancante" };
  if (!/^[0-9a-f]{64}$/.test(m.hashBundle || "")) return { ok: false, motivo: "hashBundle mancante" };
  if (!Array.isArray(m.file) || m.file.length < 10 || m.file.length > 600) return { ok: false, motivo: "elenco file non valido" };
  const visti = [];
  for (const v of m.file) {
    if (!percorsoValido(v.path) || !urlValido(v)) return { ok: false, motivo: "percorso non ammesso: " + (v && v.path) };
    if (!/^[0-9a-f]{64}$/.test(v.sha256 || "") || !(Number(v.bytes) > 0)) return { ok: false, motivo: "hash/byte mancanti: " + v.path };
    if (visti.includes(v.path)) return { ok: false, motivo: "file duplicato: " + v.path };
    visti.push(v.path);
  }
  for (const obbligatorio of ["index.html", "mobile/index.html", "app-config-b.js"]) {
    if (!visti.includes(obbligatorio)) return { ok: false, motivo: "manca " + obbligatorio + " nel bundle" };
  }
  return { ok: true };
}
/* Ordine delle build bMAJ.MIN-nome[-AAAAMMGG]: niente downgrade silenziosi.
 * La data in coda è la convenzione (e lo sblocco per i telefoni vecchi),
 * ma NON deve essere obbligatoria per riconoscere una build più nuova:
 * le build PC b2.38–b2.42 di Sparki non l'avevano e il telefono, fermo a
 * b2.37, rispondeva «già aggiornato» a ogni controllo (22/12/2026).
 * Senza data vale 0: a parità di numero, la build datata è più nuova. */
export function chiaveBuild(build) {
  const m = /^b(\d+)\.(\d+)(?:-.*)?$/.exec(build || "");
  if (!m) return null;
  const data = /-(\d{8})$/.exec(build || "");
  return [Number(m[1]), Number(m[2]), data ? Number(data[1]) : 0];
}
export function buildPiuNuova(candidata, corrente) {
  const a = chiaveBuild(candidata), b = chiaveBuild(corrente);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i++) { if (a[i] !== b[i]) return a[i] > b[i]; }
  return candidata !== corrente;
}
/* La decisione, in un posto solo: scarica / già aggiornato / in attesa di
 * riapertura / rifiutata dopo rollback / serve APK nativo / non valido. */
export function decidiAggiornamento(stato, manifest) {
  const v = manifestValido(manifest);
  if (!v.ok) return { azione: "non-valido", motivo: v.motivo };
  if (Number(manifest.versionCodeNativoMinimo) > Number(stato.versionCodeInstallato)) {
    return { azione: "serve-apk", motivo: "il bundle richiede l'app nativa " + manifest.versionCodeNativoMinimo };
  }
  if (manifest.build === stato.buildInAttesa) return { azione: "in-attesa", motivo: "già scaricato, si applica alla riapertura" };
  if (manifest.build === stato.buildRifiutata) return { azione: "rifiutata", motivo: "build già scartata dopo un avvio fallito" };
  if (manifest.build === stato.buildCorrente || manifest.build === stato.buildAttiva) {
    return { azione: "gia-aggiornato", motivo: "sei già su questa versione" };
  }
  if (!buildPiuNuova(manifest.build, stato.buildCorrente)) {
    return { azione: "gia-aggiornato", motivo: "il bundle pubblicato non è più nuovo di quello in uso" };
  }
  return { azione: "scarica", motivo: "nuovo bundle web disponibile" };
}
export function linkApkValido(apkUrl) {
  try {
    const u = new URL(apkUrl);
    return u.protocol === "https:" && u.pathname.endsWith(".apk");
  } catch { return false; }
}
/* Banner APK solo per cambiamenti NATIVI: richiesto > installato.
 * (Ripiego su versionCode per i vecchi versione-android.json.) */
export function aggiornamentoDisponibile(versionCodeLocale, dati) {
  const locale = Number(versionCodeLocale);
  const richiesto = Number(dati?.versionCodeNativoRichiesto ?? dati?.versionCode);
  return Number.isFinite(locale) && Number.isFinite(richiesto)
    && richiesto > locale && linkApkValido(dati?.apkUrl);
}
export async function sha256Hex(bytes, cryptoApi = globalThis.crypto) {
  const digest = await cryptoApi.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
export async function hashBundleDi(file, cryptoApi = globalThis.crypto) {
  const righe = [...file].sort((a, b) => (a.path < b.path ? -1 : 1))
    .map((v) => v.path + ":" + v.sha256).join("\n");
  return sha256Hex(new TextEncoder().encode(righe), cryptoApi);
}
function base64Di(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(s);
}
/* Download + verifica + parcheggio. Qualunque hash/byte sbagliato annulla
 * tutto: mai un bundle misto o parziale in attesa. `plugin` è il ponte
 * nativo (inizia/scrivi/completa/annulla), simulato nei test. */
export async function scaricaBundle({ manifest, fetchFn, plugin, cryptoApi = globalThis.crypto, onProgresso = null }) {
  const v = manifestValido(manifest);
  if (!v.ok) return { ok: false, motivo: v.motivo };
  if ((await hashBundleDi(manifest.file, cryptoApi)) !== manifest.hashBundle) {
    return { ok: false, motivo: "hashBundle non torna: manifest incoerente, scartato" };
  }
  await plugin.inizia({ build: manifest.build });
  try {
    let fatti = 0;
    for (const voce of manifest.file) {
      /* Due tentativi: il secondo con cache-bust nuovo, per il deploy
       * misto manifest/file descritto sopra. Mai accettare byte/hash
       * diversi: se non torna nemmeno al secondo, annulla tutto e
       * dichiara attesi/arrivati, così l'errore in card è leggibile. */
      let bytes = null, ultimoErrore = null;
      for (let tentativo = 0; tentativo < 2 && !bytes; tentativo++) {
        const url = ORIGINE_OTA + voce.url + "?v=" + manifest.build
          + (tentativo ? "&cb=" + Date.now() : "");
        const r = await fetchFn(url, { cache: "no-store" });
        if (!r.ok) { ultimoErrore = new Error("download fallito: " + voce.path); continue; }
        const arrivati = new Uint8Array(await r.arrayBuffer());
        if (arrivati.length !== Number(voce.bytes)) {
          ultimoErrore = new Error("byte diversi per " + voce.path
            + " (attesi " + voce.bytes + ", arrivati " + arrivati.length + ")");
          continue;
        }
        if ((await sha256Hex(arrivati, cryptoApi)) !== voce.sha256) {
          ultimoErrore = new Error("SHA-256 diverso per " + voce.path);
          continue;
        }
        bytes = arrivati;
      }
      if (!bytes) throw ultimoErrore || new Error("download fallito: " + voce.path);
      await plugin.scrivi({ build: manifest.build, path: voce.path, base64: base64Di(bytes) });
      fatti++;
      if (onProgresso) onProgresso(fatti, manifest.file.length);
    }
    await plugin.completa({ build: manifest.build, hashBundle: manifest.hashBundle, file: manifest.file });
    return { ok: true, build: manifest.build, file: manifest.file.length };
  } catch (e) {
    try { await plugin.annulla({ build: manifest.build }); } catch { /* già pulito */ }
    return { ok: false, motivo: String(e && e.message || e) };
  }
}
export function testoStatoOta(stato, buildCorrente) {
  if (!stato) return "Aggiornamenti automatici attivi nell'app Android: le novità web arrivano da sole, senza scaricare l'APK.";
  const righe = ["Versione in uso: " + (buildCorrente || stato.buildAttiva || "—") +
    (stato.buildAttiva ? " (aggiornamento web)" : " (dentro l'APK)") + "."];
  if (stato.buildInAttesa) righe.push("Aggiornamento " + stato.buildInAttesa + " scaricato e verificato: si applica alla prossima apertura dell'app.");
  if (stato.buildRifiutata) righe.push("La versione " + stato.buildRifiutata + " non si avviava bene: sono tornata indietro da sola, i tuoi dati non sono stati toccati.");
  if (stato.ultimoControllo) righe.push("Ultimo controllo: " + stato.ultimoControllo + ".");
  if (stato.ultimoErrore) righe.push("Ultimo problema: " + stato.ultimoErrore);
  if (!stato.buildInAttesa && !stato.ultimoErrore) righe.push("Sei aggiornata: i prossimi aggiornamenti web arrivano da soli.");
  return righe.join(" ");
}

/* ================= runtime (solo APK) ================= */
const CHIAVE_ULTIMO_CONTROLLO = "bd-ota-ultimo-controllo";
let statoCache = null;
let controlloInCorso = false;

function pluginOta(finestra = globalThis) {
  const cap = finestra.Capacitor;
  if (!cap?.isNativePlatform?.()) return null;
  return cap.Plugins?.OtaDiva || null;
}
async function leggiStato(finestra = globalThis) {
  const p = pluginOta(finestra);
  if (!p) return null;
  try { statoCache = await p.stato(); } catch { statoCache = null; }
  return statoCache;
}
function aggiornaCard(documento = globalThis.document) {
  const box = documento?.querySelector?.("[data-ota-stato]");
  if (box) box.textContent = testoStatoOta(statoCache, globalThis.BD_B?.build);
  const torna = documento?.querySelector?.("[data-ota-rollback]");
  if (torna) torna.style.display = statoCache?.buildPrecedente ? "" : "none";
}
function toast(documento, testo) {
  const t = documento.createElement("div");
  t.setAttribute("role", "status");
  t.style.cssText = "position:fixed;left:12px;right:12px;bottom:84px;z-index:99;background:#211b3e;color:#fff8fd;border:1px solid #ff4fa3;border-radius:16px;padding:14px;font:700 14px system-ui";
  t.textContent = testo;
  documento.body.appendChild(t);
  setTimeout(() => t.remove(), 7000);
}
export async function controllaAggiornamenti({ finestra = globalThis, documento = globalThis.document, forza = false } = {}) {
  const p = pluginOta(finestra);
  if (!p || controlloInCorso) return { ok: false, motivo: "solo app Android" };
  if (!forza) {
    const ultimo = Number(finestra.localStorage?.getItem(CHIAVE_ULTIMO_CONTROLLO) || 0);
    if (Date.now() - ultimo < 6 * 3600 * 1000) return { ok: true, azione: "di-recente" };
  }
  controlloInCorso = true;
  try {
    finestra.localStorage?.setItem(CHIAVE_ULTIMO_CONTROLLO, String(Date.now()));
    const stato = await leggiStato(finestra);
    const versionCodeInstallato = Number(finestra.BD_B?.versionCodeAndroid);
    /* Banner APK: solo se serve un nativo nuovo. */
    try {
      const rv = await finestra.fetch(urlConCacheBust(URL_VERSIONE), { cache: "no-store" });
      if (rv.ok) {
        const dati = await rv.json();
        if (aggiornamentoDisponibile(versionCodeInstallato, dati)) mostraBannerApk(finestra, documento, dati);
      }
    } catch { /* offline: nessun banner, nessun errore in faccia */ }
    const r = await finestra.fetch(urlConCacheBust(URL_MANIFEST), { cache: "no-store" });
    if (!r.ok) throw new Error("manifest non leggibile");
    const manifest = await r.json();
    const decisione = decidiAggiornamento({
      buildCorrente: finestra.BD_B?.build,
      buildAttiva: stato?.buildAttiva, buildInAttesa: stato?.buildInAttesa,
      buildRifiutata: stato?.buildRifiutata, versionCodeInstallato,
    }, manifest);
    if (decisione.azione !== "scarica") {
      await p.registraControllo({ esito: decisione.azione }).catch(() => {});
      await leggiStato(finestra); aggiornaCard(documento);
      return { ok: true, ...decisione };
    }
    const esito = await scaricaBundle({
      manifest, fetchFn: finestra.fetch.bind(finestra), cryptoApi: finestra.crypto,
      plugin: {
        inizia: (a) => p.iniziaPreparazione(a),
        scrivi: (a) => p.scriviFile(a),
        completa: (a) => p.completaPreparazione(a),
        annulla: (a) => p.annullaPreparazione(a),
      },
    });
    if (esito.ok) {
      toast(documento, "Aggiornamento Barbell Diva pronto ✨ Si applica da solo alla prossima apertura: login, dati e bozze restano.");
    } else {
      await p.registraControllo({ esito: "errore", errore: esito.motivo }).catch(() => {});
      /* Controllo chiesto da Alice: mai «non succede niente». Il motivo
       * resta anche in card (Ultimo problema), il toast lo dice subito. */
      if (forza) toast(documento, "Aggiornamento non arrivato: " + esito.motivo
        + ". Riprova tra qualche minuto, i tuoi dati non sono stati toccati.");
    }
    await leggiStato(finestra); aggiornaCard(documento);
    return { ok: esito.ok, azione: esito.ok ? "in-attesa" : "errore", motivo: esito.motivo };
  } catch (e) {
    return { ok: false, motivo: String(e && e.message || e) };
  } finally { controlloInCorso = false; }
}
function mostraBannerApk(finestra, documento, dati) {
  if (documento.querySelector("[data-ota-banner-apk]")) return;
  const box = documento.createElement("div");
  box.setAttribute("data-ota-banner-apk", "1");
  box.setAttribute("role", "status");
  box.style.cssText = "position:fixed;left:12px;right:12px;bottom:84px;z-index:99;background:#211b3e;color:#fff8fd;border:1px solid #ff4fa3;border-radius:16px;padding:14px;font:700 14px system-ui";
  box.innerHTML = `Serve una nuova versione dell'app (cambiamento nativo).<br><button type="button" style="margin-top:10px;width:100%;border:0;border-radius:12px;padding:12px;background:#ff4fa3;font-weight:900">Scarica e installa aggiornamento</button><div style="font-weight:500;margin-top:8px">Installala sopra, senza disinstallare: login e dati restano. Android chiederà conferma.</div>`;
  box.querySelector("button").addEventListener("click", () => finestra.open(dati.apkUrl, "_system"));
  documento.body.appendChild(box);
}
/* Conferma di avvio: la schermata è renderizzata davvero. Se entro 10 s
 * non succede e c'è un bundle OTA non confermato, rollback immediato
 * (il watchdog nativo a 15 s copre anche il caso in cui questo file
 * stesso sia rotto nel nuovo bundle). */
async function confermaAvvioOta(finestra = globalThis, documento = globalThis.document) {
  const p = pluginOta(finestra);
  const inizio = Date.now();
  const prova = async () => {
    const schermo = documento.getElementById("schermo");
    if (schermo && schermo.children.length > 0 && finestra.BD_TELEFONO) {
      finestra.__BD_AVVIO_OK = true;
      if (p) { try { await p.confermaAvvio({ build: finestra.BD_B?.build }); } catch { /* nativo già a posto */ } }
      await leggiStato(finestra); aggiornaCard(documento);
      return;
    }
    if (Date.now() - inizio > 10000) {
      if (p && statoCache?.buildAttiva && !statoCache?.confermata) {
        try { await p.segnalaErroreAvvio({ motivo: "schermata non renderizzata entro 10 secondi" }); } catch { /* watchdog nativo */ }
      }
      return;
    }
    setTimeout(prova, 500);
  };
  await leggiStato(finestra);
  prova();
}
export function cardHtmlOta() {
  return `<div class="card"><div class="ch"><h3>✨ Aggiornamenti automatici</h3><span class="pill ok">web da soli</span></div>
 <div class="sub" data-ota-stato role="status">${testoStatoOta(statoCache, globalThis.BD_B?.build)}</div>
 <div class="sub">Le novità web arrivano da sole e si applicano alla riapertura, senza scaricare l'APK e senza perdere login, dati o bozze. Se un aggiornamento non si avvia bene, l'app torna indietro da sola. L'APK serve solo per cambiamenti nativi.</div>
 <button class="btn sec" type="button" data-ota-controlla>Controlla ora</button>
 <button class="btn sec" type="button" data-ota-rollback style="display:${statoCache?.buildPrecedente ? "" : "none"}">Torna alla versione precedente</button></div>`;
}
if (typeof window !== "undefined") {
  window.BD_OTA = {
    cardHtml: cardHtmlOta,
    stato: () => statoCache,
    controllaOra: () => controllaAggiornamenti({ forza: true }),
    aggiornaCard: () => { leggiStato().then(() => aggiornaCard()); },
  };
  document.addEventListener("click", async (e) => {
    if (e.target.closest?.("[data-ota-controlla]")) {
      e.target.textContent = "Controllo…";
      await controllaAggiornamenti({ forza: true });
      e.target.textContent = "Controlla ora";
    }
    if (e.target.closest?.("[data-ota-rollback]")) {
      const p = pluginOta();
      if (p) { try { await p.tornaIndietro(); } catch { /* ricarica gestita dal nativo */ } }
    }
  });
  window.addEventListener("load", () => {
    confermaAvvioOta();
    setTimeout(() => controllaAggiornamenti(), 4000);
  });
}

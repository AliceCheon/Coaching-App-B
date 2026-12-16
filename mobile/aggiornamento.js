/* Controllo aggiornamenti app Android: niente download silenzioso e
 * niente banner falso. Il banner appare solo se il versionCode pubblicato
 * è strettamente maggiore di quello installato E apkUrl è un link HTTPS
 * configurato a un file .apk reale (Release già creata). Con apkUrl vuoto
 * o non valido non si mostra nulla: mai un pulsante verso un 404. */
export const URL_VERSIONE = "https://raw.githubusercontent.com/AliceCheon/Coaching-App-B/pallino/app-android-apk/versione-android.json";
export function linkApkValido(apkUrl) {
  try {
    const u = new URL(apkUrl);
    return u.protocol === "https:" && u.pathname.endsWith(".apk");
  } catch { return false; }
}
export function aggiornamentoDisponibile(versionCodeLocale, dati) {
  const locale = Number(versionCodeLocale);
  const pubblicato = Number(dati?.versionCode);
  return Number.isFinite(locale) && Number.isFinite(pubblicato)
    && pubblicato > locale && linkApkValido(dati?.apkUrl);
}
export async function controllaAggiornamento({ finestra = globalThis, documento = globalThis.document } = {}) {
  const cap = finestra.Capacitor;
  if (!cap?.isNativePlatform?.()) return { ok: false, motivo: "solo app Android" };
  try {
    const r = await finestra.fetch(URL_VERSIONE, { cache: "no-store" });
    if (!r.ok) return { ok: false, motivo: "versione non leggibile" };
    const dati = await r.json();
    const locale = finestra.BD_B?.versionCodeAndroid;
    if (!aggiornamentoDisponibile(locale, dati)) return { ok: true, aggiornamento: false };
    const box = documento.createElement("div");
    box.setAttribute("role", "status");
    box.style.cssText = "position:fixed;left:12px;right:12px;bottom:84px;z-index:99;background:#211b3e;color:#fff8fd;border:1px solid #ff4fa3;border-radius:16px;padding:14px;font:700 14px system-ui";
    box.innerHTML = `Nuova versione Barbell Diva disponibile.<br><button type="button" style="margin-top:10px;width:100%;border:0;border-radius:12px;padding:12px;background:#ff4fa3;font-weight:900">Scarica e installa aggiornamento</button><div style="font-weight:500;margin-top:8px">Android chiederà conferma e, se serve, il permesso di installare da questa app.</div>`;
    box.querySelector("button").addEventListener("click", () => finestra.open(dati.apkUrl, "_system"));
    documento.body.appendChild(box);
    return { ok: true, aggiornamento: true, build: dati.build, versionCode: dati.versionCode };
  } catch { return { ok: false, motivo: "controllo non riuscito" }; }
}
if (typeof window !== "undefined") window.addEventListener("load", () => setTimeout(() => controllaAggiornamento(), 1500));

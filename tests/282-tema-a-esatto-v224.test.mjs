import test from "node:test"; import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const leggi = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

/* Alice v2.23: «troppo viola scuro, voglio esattamente il tema Barbell
   Diva A chiaro e scuro». Fonte palette: pc/index.html, tema reale di A
   estratto da coach-studio-inline.css (build v148.36), verificato con
   getComputedStyle sull'app vera. Il backup A non contiene colori. */
test("282.1 token telefono = token A esatti, scuro Midnight e chiaro Lavender", () => {
  const html = leggi("mobile/index.html");
  const pc = leggi("pc/index.html");
  for (const t of ["#070817", "#0d0d24", "#15152f", "#211b3e", "#fff8fd", "#cbbbd7",
                   "#c9a9e8", "#eadcf7", "#fffafd", "#f8eafa", "#241238", "#705b82",
                   "#ff4fa3", "#a855f7", "#c9a7ff"]) {
    assert.ok(pc.toLowerCase().includes(t), "fonte A pc/index.html: " + t);
    assert.ok(html.toLowerCase().includes(t), "telefono: " + t);
  }
  assert.match(html, /body\[data-theme="dark"\]\{--bg-main:#070817;--bg2:#0d0d24;--surface:#15152f;--raised:#211b3e;--text:#fff8fd;--muted:#cbbbd7/);
  assert.match(html, /body\[data-theme="light"\]\{--bg-main:#c9a9e8;--bg2:#eadcf7;--surface:#fffafd;--raised:#f8eafa;--text:#241238;--muted:#705b82/);
});

test("282.2 niente viola saturo v2.23 nel workout/pannello/tastiera", () => {
  const html = leggi("mobile/index.html");
  assert.doesNotMatch(html, /#341257|#5b238f|#8b2f9e|#64259a|#96339f|#2d1252|#57218c|#7d2b96|#581c87|#ffd166/);
  assert.match(html, /\.vivo-pannello\{[^}]*background:linear-gradient\(150deg,var\(--raised\),var\(--surface\)\)/);
  assert.match(html, /\.tastiera-viva\{[^}]*background:linear-gradient\(165deg,var\(--raised\),var\(--surface\)\)/);
  assert.match(html, /\.vivo-count\{[^}]*color:var\(--pink2\)/);
});

test("282.3 OTA web sopra APK v2.23: build nuova, nativo 223 invariato", () => {
  const v = JSON.parse(leggi("versione-android.json"));
  assert.equal(v.build, "b2.42-workout-nota-storico-20261222");
  assert.equal(v.versionCode, 237); assert.equal(v.versionCodeNativoRichiesto, 237);
  assert.equal(v.apkUrl,"https://github.com/AliceCheon/Coaching-App-B/releases/download/v2.37/barbell-diva-2.37-v237.apk");
  assert.match(leggi("app-config-b.js"), /build: "b2.42-workout-nota-storico-20261222"/);
  const m = JSON.parse(leggi("ota-manifest.json"));
  assert.equal(m.build, "b2.42-workout-nota-storico-20261222"); assert.equal(m.versionCodeNativoMinimo, 237);
  assert.match(leggi("mobile/index.html"), /html\.schermo-cover #telefono\{width:100vw!important;height:100dvh!important/, "regola d'oro cover");
});

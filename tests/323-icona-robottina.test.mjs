import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const leggi = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");

test("323.1 icona robottina: PNG vero generato dal base64 approvato", () => {
  const png = Buffer.from(
    leggi("android/app/icona-robottina.png.b64").replace(/\s/g, ""), "base64");
  assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  assert.equal(png.readUInt32BE(16), 512);
  assert.equal(png.readUInt32BE(20), 512);
  assert.equal(createHash("sha256").update(png).digest("hex"),
    "deb7232f4b4f59525efa8ff9ec9ed06272110b1e683687fa8bfe96eeb1cbb383");
  const gradle = leggi("android/app/build.gradle");
  assert.match(gradle, /iconaRobottinaPng\.bytes = Base64\.decoder\.decode/);
  assert.match(gradle, /drawable-nodpi\/ic_launcher_robottina\.png/);
  assert.match(gradle, /res\.srcDir\(iconaRobottinaRes\)/);
});

test("323.2 icona adattiva e tonda usano robottina su fondo viola", () => {
  for (const f of [
    "android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml",
    "android/app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml",
  ]) {
    const xml = leggi(f);
    assert.match(xml, /@drawable\/ic_launcher_background/);
    assert.match(xml, /@drawable\/ic_launcher_robottina"/);
  }
  assert.match(
    leggi("android/app/src/main/res/drawable/ic_launcher_background.xml"),
    /#2A103F/);
  const manifest = leggi("android/app/src/main/AndroidManifest.xml");
  assert.match(manifest, /android:icon="@mipmap\/ic_launcher"/);
  assert.match(manifest, /android:roundIcon="@mipmap\/ic_launcher_round"/);
});

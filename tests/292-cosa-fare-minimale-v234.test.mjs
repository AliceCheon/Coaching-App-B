import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { decisioneSettimana, storicoDecisioni } from "../desktop/decisioni-feedback-pc.js";
import { tempoScheda, secondiTut } from "../comune/tempo-scheda.js";

const sedute = [18,17,15,14].map((g)=>({ d: g+"/12/2026", sc:"A", feedback:{rpe:8}, ex:[] }));
const leggi=(p)=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

test("292.1 stile C: Continua così, niente frase vecchia",()=>{
  const d=decisioneSettimana(sedute,[{dato:{data:"2026-12-20",energia:3,stress:2,doms:2}}],"2026-12-20");
  assert.equal(d.titolo,"Continua così");
  assert.match(d.testo,/scheda sta funzionando/);
  const js=leggi("desktop/decisioni-feedback-pc.js");
  assert.doesNotMatch(js,/avanti come da scheda/i);
  assert.doesNotMatch(leggi("desktop/index.html"),/motore non attivo|Da costruire/);
});

test("292.2 altri stati eleganti e onesti",()=>{
  assert.equal(decisioneSettimana(sedute,[{dato:{data:"2026-12-20",energia:2}}],"2026-12-20").titolo,"Oggi più leggera");
  assert.equal(decisioneSettimana(sedute,[{dato:{data:"2026-12-20",energia:4,doms:5}}],"2026-12-20").titolo,"Recupero prima di tutto");
  assert.equal(decisioneSettimana([],[],"2026-12-20").titolo,"Mi mancano i tuoi segnali");
});

test("292.3 storico righe pulite, stato breve",()=>{
  const st=storicoDecisioni(sedute);
  assert.equal(st[0].decisione,"in rotta");
  const html=leggi("desktop/index.html"), js=leggi("desktop/decisioni-feedback-pc.js");
  assert.match(html,/data-decisione-pills/);
  assert.match(html,/Ultime settimane/);
  assert.match(js,/ck-storico-riga/);
  assert.doesNotMatch(js,/Settimana dal/);
});

test("292.4 build v2.34 OTA sopra nativo 233",()=>{
  const v=JSON.parse(leggi("versione-android.json"));
  assert.equal(v.build,"b2.53-passo122b-fix-etichette-anagrafica-20261222");
  assert.equal(v.versionCode,237);
  assert.equal(v.apkUrl,"https://github.com/AliceCheon/Coaching-App-B/releases/download/v2.37/barbell-diva-2.37-v237.apk");
  assert.match(leggi("app-config-b.js"),/b2\.41-workout-nota-storico-20261222/);
});

test("292.5 tempo attivo/totale stimato: TUT cadenza, recuperi, transizioni 3′",()=>{
  assert.equal(secondiTut("2-0-2"),4);
  assert.equal(secondiTut("3"),3);
  assert.equal(secondiTut(""),null);
  const scheda={esercizi:[
    {prescrizione:{elencoSettimane:[{serie:"4",ripetizioni:"10"}],tempo:"2-0-2",recupero:"90 sec"}},
    {prescrizione:{elencoSettimane:[{serie:"3",ripetizioni:"12"}],tempo:"",recupero:""}}
  ]};
  const t=tempoScheda(scheda);
  assert.equal(t.attivo,4*10*4+3*12*3);
  assert.equal(t.totale,t.attivo+90*3+90*2+180);
  assert.deepEqual(t.assunti,{tut:1,recupero:1});
  assert.equal(tempoScheda({esercizi:[]}),null);
});

test("292.6 Diva Bot giudica con la robottina vera, non emoji", () => {
  const vista = leggi("comune/vista-programma.js");
  const scheletri = leggi("comune/vista-scheletri-pagina.js");
  assert.ok(vista.includes('import { creaFigura } from "./diva-volto.js"'));
  assert.ok(vista.includes("creaFigura(doc, espr)"));
  assert.ok(scheletri.includes("creaFigura(doc,"));
  assert.ok(!vista.includes("🤖"), "niente emoji robot nel giudizio");
});

import { righeAnelliDeboli } from "../desktop/checkin-telefono-pc.js";
test("292.7 Anelli A Minimale: righe pulite dalle voci vere, etichette oneste", () => {
  const righe = righeAnelliDeboli({ voci: ["ginocchia ogni tanto, schiena sempre"], distretti: [], nota: "" });
  assert.deepEqual(righe, [
    { nome: "Ginocchia ogni tanto", tag: "ricorrente" },
    { nome: "Schiena sempre", tag: "ricorrente" }
  ]);
  assert.deepEqual(righeAnelliDeboli({ distretti: ["spalla destra"], voci: ["caviglia rigida"] }),
    [{ nome: "Spalla destra", tag: "da sorvegliare" }, { nome: "Caviglia rigida", tag: "mobilità" }]);
  const html = leggi("desktop/index.html"), js = leggi("desktop/checkin-telefono-pc.js");
  assert.match(html, /dc-anelli-riga/);
  assert.match(js, /Da sorvegliare/);
  assert.match(js, /Aggiornato dal telefono/);
  assert.doesNotMatch(js, /Distretto: /);
});

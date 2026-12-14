/* Passo 96b — le pesate del telefono sul PC, e il trend che si tocca.
 *
 * Alice: «ho aggiunto delle pesate sul telefono ma quelle di dicembre non sono
 * arrivate al pc, le altre sì»; «se ci passo il dito sopra i pallini mi esce il
 * peso di quel periodo»; «per ogni pesata la percentuale di salita o discesa,
 * positiva o negativa secondo la fase».
 *
 * Qui si fissa:
 *   1. la pagina Monitor peso (la tabella «Medie per periodo») unisce davvero
 *      le pesate del telefono a quelle della scheda: ordinate, senza doppioni,
 *      senza perderne nessuna — dicembre compreso;
 *   2. la lettura non si ferma se `orderBy("aggiornato")` rifiuta: riprova
 *      senza ordine, così un documento senza quel campo non sparisce;
 *   3. sul telefono ogni pallino del trend si tocca e dice «7 dic · 64,3 kg»;
 *   4. nello storico ogni riga porta la variazione dalla pesata prima, col
 *      segno +/− e la percentuale, senza colore (le fasi non ci sono ancora).
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM, VirtualConsole } from "jsdom";

import { leggiDalTelefono, pittaPesoTelefono } from "../desktop/checkin-telefono-pc.js";
import { pesateDaDocumenti, testoPesate } from "../desktop/peso-telefono-pc.js";
import { righePeso, testoVariazione } from "../mobile/storico-misure.js";
import { renderMonitorPeso } from "../comune/vista-monitor-peso.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const HTML = readFileSync(join(radice, "desktop", "index.html"), "utf8");
const PESO_B = readFileSync(join(radice, "comune", "peso-b.js"), "utf8");
const telefono = readFileSync(join(radice, "mobile", "telefono.js"), "utf8");
const HTML_TEL = readFileSync(join(radice, "mobile", "index.html"), "utf8");

/* La pagina Monitor peso con i suoi script inline e senza quelli remoti
 * (l'SDK Firebase qui non serve): il pittore del peso è dentro la pagina. */
function paginaPeso() {
  const html = HTML
    .replace('<script src="../comune/peso-b.js"></script>', "<script>" + PESO_B + "</script>")
    .replace(/<script[^>]*\ssrc="[^"]*"[^>]*><\/script>/g, "");
  const rumori = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => { const m = String((e && e.message) || ""); if (!/Not implemented/.test(m)) rumori.push(m); });
  const dom = new JSDOM(html, { runScripts: "dangerously", url: "http://localhost/desktop/index.html", virtualConsole: vc });
  return { w: dom.window, rumori };
}

const documentiDicembre = [
  { id: "2026-12-07", dato: { data: "2026-12-07", dettagli: { peso: { data: "2026-12-07", kg: 64.3 } } } },
  { id: "2026-12-02", dato: { data: "2026-12-02", dettagli: { peso: { data: "2026-12-02", kg: 64.2 } } } },
  { id: "2026-12-11", dato: { data: "2026-12-11", dettagli: { sonno: 4 } } }
];

test("236.1 le pesate si prendono da dettagli.peso, con il giorno del documento", () => {
  const lette = pesateDaDocumenti(documentiDicembre);
  assert.deepEqual(lette, [{ data: "2026-12-07", kg: 64.3 }, { data: "2026-12-02", kg: 64.2 }],
    "il documento senza peso (solo sonno) non diventa una pesata");
  /* Il campo `data` manca: vale l'id del documento. */
  assert.deepEqual(pesateDaDocumenti([{ id: "2026-11-05", dato: { dettagli: { peso: { kg: 64.1 } } } }]),
    [{ data: "2026-11-05", kg: 64.1 }]);
  /* Fuori da 30-250 kg non è una pesata, e un giorno illeggibile resta fuori. */
  assert.deepEqual(pesateDaDocumenti([{ id: "2026-11-05", dato: { dettagli: { peso: { kg: 4 } } } }]), []);
  assert.deepEqual(pesateDaDocumenti([{ id: "ieri", dato: { dettagli: { peso: { data: "ieri", kg: 64 } } } }]), []);
  assert.match(testoPesate([{ data: "2026-12-07", kg: 64.3 }, { data: "2026-12-02", kg: 64.2 }]),
    /^2 pesate dal telefono, ultima il 07\/12\/2026 \(64,3 kg\)$/);
  assert.equal(testoPesate([]), "nessuna pesata dal telefono");
});

test("236.2 «Medie per periodo» unisce telefono e scheda: ordinate, senza doppioni", () => {
  const { w, rumori } = paginaPeso();
  try {
    /* Passo 101 — la tabella la disegna la vista nuova: il ponte chiama il
       pittore, il pittore passa lo stato unito alla vista (come in pagina). */
    w.BD_MONITOR_PESO = { pitta: (st) => renderMonitorPeso(w.document, w.document.querySelector("#mp-corpo"),
      { stato: st, testoStato: (x) => w.BDPesoB.testoPeso(x) }) };
    const esito = pittaPesoTelefono(w.document, documentiDicembre, w);
    assert.equal(esito.pittato, true);
    assert.equal(esito.telefono, 2);
    assert.equal(esito.pesate, 7, "5 della scheda + 2 del telefono");
    const tabella = w.document.querySelector("#mp-sett").textContent.replace(/\s+/g, " ");
    ["13/03/2026", "27/10/2026", "02/12/2026", "07/12/2026"].forEach((d) => {
      assert.ok(tabella.indexOf(d) >= 0, "manca la pesata del " + d + " in «" + tabella + "»");
    });
    /* Passo 101 — la tabella è dalla più recente in giù, come la foto. */
    assert.ok(tabella.indexOf("07/12/2026") < tabella.indexOf("02/12/2026"), "le pesate non sono in ordine di data");
    assert.ok(tabella.indexOf("02/12/2026") < tabella.indexOf("27/10/2026"), "le pesate non sono in ordine di data");
    assert.ok(tabella.indexOf("64,3") >= 0, "il peso di dicembre non si legge");
    /* Passo 101 — al posto della vecchia colonna Δ% c'è il delta con la
       freccia: dal 27/10 (67,7) al 2/12 (64,2) sono 3,5 kg in giù. */
    assert.ok(/↓ 3,5/.test(tabella), "il salto dal 27/10 non è quello vero: " + tabella);
    /* Una data non compare due volte (la stessa pesata non si duplica). */
    const quante = (tabella.match(/07\/12\/2026/g) || []).length;
    assert.equal(quante, 1, "la pesata del 7 dicembre è in tabella più di una volta");
    assert.deepEqual(rumori, []);
  } finally { w.close(); }
});

test("236.3 se «aggiornato» non si ordina, la lettura riprova per data (niente pesate perse)", async () => {
  const documenti = [
    { id: "2026-12-07", dato: { data: "2026-12-07", uid: "abc12345-uid", dettagli: { peso: { data: "2026-12-07", kg: 64.3 } } } },
    { id: "2026-12-02", dato: { data: "2026-12-02", uid: "abc12345-uid", dettagli: { peso: { data: "2026-12-02", kg: 64.2 } } } }
  ];
  let ordinate = 0;
  const db = {
    collection: () => ({
      orderBy: () => ({ limit: () => ({ get: () => { ordinate += 1; return Promise.reject(new Error("indice mancante")); } }) }),
      limit: (n) => ({ get: () => Promise.resolve({ docs: documenti.slice(0, n).map((d) => ({ id: d.id, data: () => d.dato })) }) })
    })
  };
  const sdk = { apps: [{ name: "B", firestore: () => db }] };
  const esito = await leggiDalTelefono({ sdk, utente: { uid: "abc12345-uid", isAnonymous: false }, codice: "abc12345", sessioneDecisa: true, limite: 300 });
  assert.equal(ordinate, 2, "non è stato provato prima «aggiornato» e poi la data");
  assert.ok(esito.stato === "letto" || esito.stato === "vuoto", "lettura non riuscita: " + esito.stato);
  assert.deepEqual(pesateDaDocumenti(esito.elenco).map((p) => p.data), ["2026-12-07", "2026-12-02"]);
});

test("236.4 il trend del telefono: ogni pallino dice peso e data", () => {
  const dom = new JSDOM(HTML_TEL, { runScripts: "outside-only", url: "http://localhost/mobile/index.html", pretendToBeVisual: true });
  const w = dom.window, doc = w.document;
  try {
    w.eval(telefono);
    w.BD_TELEFONO.DATI.peso = {
      reale: true, attuale: 64.3, media7: "64,2", trend: [67.7, 64.2, 64.3],
      giorni: [{ data: "2026-10-27", kg: 67.7 }, { data: "2026-12-02", kg: 64.2 }, { data: "2026-12-07", kg: 64.3 }]
    };
    w.BD_TELEFONO.vai("corpo", false);
    const punti = doc.querySelectorAll("[data-gp]");
    assert.equal(punti.length, 3, "non tutti i pallini sono toccabili");
    assert.deepEqual(Array.from(punti, (p) => p.dataset.gpTesto), ["27 ott · 67,7 kg", "2 dic · 64,2 kg", "7 dic · 64,3 kg"]);

    const tip = doc.querySelector("[data-gp-tip]");
    assert.ok(tip, "manca il fumetto del punto");
    assert.equal(tip.hidden, true, "il fumetto è aperto prima del tocco");

    /* Il dito: il tocco arriva come clic sul cerchio trasparente del pallino. */
    punti[2].querySelector("circle").dispatchEvent(new w.Event("click", { bubbles: true }));
    assert.equal(tip.hidden, false, "il peso del punto non esce");
    assert.equal(tip.textContent, "7 dic · 64,3 kg");
    assert.match(tip.style.left, /%$/, "il fumetto non è posizionato sul punto");
    assert.ok(parseFloat(tip.style.left) <= 100 && parseFloat(tip.style.left) >= 0);

    punti[0].querySelector("circle").dispatchEvent(new w.Event("click", { bubbles: true }));
    assert.equal(tip.textContent, "27 ott · 67,7 kg", "il tocco su un altro pallino non cambia il fumetto");
    punti[0].querySelector("circle").dispatchEvent(new w.Event("click", { bubbles: true }));
    assert.equal(tip.hidden, true, "il secondo tocco non chiude il fumetto");
  } finally { dom.window.close(); }
});

test("236.5 lo storico delle pesate porta la variazione di ogni riga, col segno", () => {
  assert.equal(testoVariazione(64.3, { giorno: "2026-10-27", kg: 67.7 }), "−3,4 kg (−5,0%) dal 27 ott");
  assert.equal(testoVariazione(64.3, { giorno: "2026-12-02", kg: 64.2 }), "+0,1 kg (+0,2%) dal 2 dic");
  assert.equal(testoVariazione(64.3, null), "", "senza una pesata prima non si inventa la variazione");

  const righe = righePeso([
    { giorno: "2026-12-07", kg: 64.3, origine: "telefono", nota: "" },
    { giorno: "2026-12-02", kg: 64.2, origine: "telefono", nota: "" },
    { giorno: "2026-10-27", kg: 67.7, origine: "pc", nota: "" }
  ]);
  assert.match(righe, /\+0,1 kg \(\+0,2%\) dal 2 dic/, "la riga del 7 dicembre non porta la variazione");
  assert.match(righe, /−3,5 kg \(−5,2%\) dal 27 ott/, "la riga del 2 dicembre non porta la variazione");
  const vecchia = righe.slice(righe.indexOf("data-riga-peso=\"2026-10-27\""));
  assert.doesNotMatch(vecchia.slice(0, vecchia.indexOf("</div></div>")), /\d,\d kg \(/, "la riga più vecchia porta una variazione inventata");
  /* Niente colore: il giudizio dipende dalla fase e la fase non c'è. */
  assert.doesNotMatch(righe, /peso-bene|peso-fuori/);
  assert.doesNotMatch(telefono, /"peso-" \+ esito\.colore/, "il salvataggio colora ancora il delta");
});

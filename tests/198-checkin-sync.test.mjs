/* tests/198-checkin-sync.test.mjs — passo 60: il check-in del telefono arriva al PC.
 *
 * Quattro cose, con un Firestore finto (nessuna rete, nessun dato vero):
 *   1. il tasto scrive `checkins/{uid}/giorni/{YYYY-MM-DD}` con data, cinque valori 1-5, uid
 *      e la sentinella dell'ora del server, con merge: true;
 *   2. rifare il check-in aggiorna LA STESSA riga, non ne crea una seconda;
 *   3. un errore di rete si vede, con il suo messaggio vero: niente finto successo;
 *   4. il PC risolve il codice del telefono, prende il check-in più recente,
 *      riempie readiness (= energia) e sonno, e senza check-in lascia
 *      «non registrato».
 * Più la guardia: in comune/ e desktop/ non compare nessuna scrittura Firestore.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { creaCheckin, collega, dimentica, giornoLocale, salvaCheckin } from "../mobile/sync.js";
import {
  codiceCorto,
  etichettaQuando,
  leggiCheckin,
  pittaRecupero,
  pittaSalute,
  riepilogo,
  uidDaCodice,
  ultimoCheckin
} from "../comune/checkin-telefono.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");

/* --- Firestore finto: registra le scritture e può fallire apposta --------- */
function firebaseFinto(opz) {
  const o = opz || {};
  const scritture = [];
  const db = {
    collection: (nome) => ({
      doc: (id) => ({
        collection: (sotto) => ({
          doc: (giorno) => ({
            set: (dati, opzioni) => {
              if (o.errore) return Promise.reject(new Error(o.errore));
              scritture.push({ collezione: nome, id: giorno, percorso: nome + "/" + id + "/" + sotto + "/" + giorno, dati, opzioni });
              return Promise.resolve();
            }
          })
        }),
        set: (dati, opzioni) => {
          if (o.errore) return Promise.reject(new Error(o.errore));
          scritture.push({ collezione: nome, id, percorso: nome + "/" + id, dati, opzioni });
          return Promise.resolve();
        }
      })
    })
  };
  const auth = {
    currentUser: null,
    setPersistence: () => Promise.resolve(),
    signInAnonymously: () => Promise.resolve({ user: { uid: o.uid || "ab12cd34ef5678901234" } })
  };
  const app = { name: "B", auth: () => auth, firestore: () => db };
  const sdk = {
    apps: [],
    initializeApp: () => app,
    firestore: { FieldValue: { serverTimestamp: () => "SENTINELLA-ORA-SERVER" } }
  };
  return { sdk, db, auth, app, scritture };
}

function cardCheckin() {
  const cursori = ["energia", "sonno", "doms", "stress", "fame"]
    .map((k) => '<div class="srow"><div class="sig" data-sig="' + k + '" data-scelta>' +
      [1, 2, 3, 4, 5].map((n) => "<button type=\"button\">" + n + "</button>").join("") + "</div></div>")
    .join("");
  const dom = new JSDOM('<div id="schermo"><div class="card"><div class="prog"><i data-checkin-barra style="width:0%"></i></div>' +
    cursori + '<button class="btn" data-checkin-salva disabled>💾 Salva il check-in di oggi</button>' +
    '<div class="sub" data-checkin-stato role="status"></div></div></div>');
  return dom.window.document;
}

function scegliTutti(doc, valori) {
  Object.keys(valori).forEach((k) => {
    doc.querySelector('[data-sig="' + k + '"] button:nth-child(' + valori[k] + ")").classList.toggle("on", true);
  });
}

const CINQUE = { energia: 4, sonno: 3, doms: 2, stress: 2, fame: 4 };

test("198.1 il telefono scrive il documento giusto: id del giorno, cinque valori, uid e ora del server", async () => {
  dimentica();
  const f = firebaseFinto();
  const doc = cardCheckin();
  const oggi = new Date(2026, 11, 1, 11, 27);
  const c = creaCheckin({ documento: doc, sdk: f.sdk, config: { firebase: {} }, adesso: () => oggi });
  assert.equal(c.aggiorna().energia, null, "all'apertura nessun cursore è acceso");
  c.aggiorna();
  assert.equal(doc.querySelector("[data-checkin-salva]").disabled, true, "senza check-in il tasto è spento");

  scegliTutti(doc, CINQUE);
  c.aggiorna();
  assert.equal(doc.querySelector("[data-checkin-salva]").disabled, false, "con cinque segnali il tasto si accende");

  const esito = await c.invia();
  assert.equal(esito.ok, true);
  assert.equal(esito.giorno, "2026-12-01", "l'id del documento è la data del giorno");
  assert.equal(f.scritture.length, 1);
  const s = f.scritture[0];
  assert.equal(s.collezione, "checkins");
  assert.equal(s.id, "2026-12-01");
  assert.equal(s.percorso, "checkins/ab12cd34ef5678901234/giorni/2026-12-01", "nuova posizione separata per telefono");
  assert.deepEqual(s.opzioni, { merge: true }, "rifare il check-in deve aggiornare la stessa riga");
  assert.deepEqual(
    { data: s.dati.data, energia: s.dati.energia, sonno: s.dati.sonno, doms: s.dati.doms, stress: s.dati.stress, fame: s.dati.fame },
    { data: "2026-12-01", energia: 4, sonno: 3, doms: 2, stress: 2, fame: 4 }
  );
  assert.equal(s.dati.aggiornato, "SENTINELLA-ORA-SERVER", "l'ora la mette il server, non il telefono");
  assert.equal(s.dati.uid, "ab12cd34ef5678901234");
  /* Passo 80: la conferma porta l'ora vera. */
  assert.equal(doc.querySelector("[data-checkin-salva]").textContent, "✓ Salvato · 11:27");
});

test("198.2 rifare il check-in aggiorna la stessa riga", async () => {
  dimentica();
  const f = firebaseFinto();
  const doc = cardCheckin();
  const c = creaCheckin({ documento: doc, sdk: f.sdk, config: { firebase: {} }, adesso: () => new Date(2026, 11, 1, 8, 0) });
  scegliTutti(doc, CINQUE);
  c.aggiorna();
  await c.invia();

  doc.querySelectorAll(".on").forEach((b) => b.classList.remove("on"));
  scegliTutti(doc, { energia: 2, sonno: 5, doms: 1, stress: 4, fame: 3 });
  c.aggiorna();
  await c.invia();

  assert.equal(f.scritture.length, 2);
  assert.equal(f.scritture[0].id, f.scritture[1].id, "due invii dello stesso giorno: un solo documento");
  assert.deepEqual(f.scritture[1].opzioni, { merge: true });
  assert.equal(f.scritture[1].dati.energia, 2, "il secondo invio porta i valori nuovi");
  assert.equal(f.scritture[1].dati.sonno, 5);
});

test("198.3 un errore di rete si vede con il suo messaggio, niente finto successo", async () => {
  dimentica();
  const f = firebaseFinto({ errore: "permission-denied: manca l'autorizzazione" });
  const doc = cardCheckin();
  const c = creaCheckin({ documento: doc, sdk: f.sdk, config: { firebase: {} }, adesso: () => new Date(2026, 11, 1, 9, 15) });
  scegliTutti(doc, CINQUE);
  c.aggiorna();
  const esito = await c.invia();
  assert.equal(esito.ok, false);
  const nota = doc.querySelector("[data-checkin-stato]").textContent;
  assert.match(nota, /Non salvato/);
  assert.match(nota, /permission-denied/, "il messaggio vero, non «fatto»");
  assert.equal(doc.querySelector("[data-checkin-salva]").textContent.includes("Salvato"), false);
});

test("198.4 senza SDK o senza spunte il modulo si ferma e lo dice", async () => {
  dimentica();
  await assert.rejects(() => collega(null, { firebase: {} }), /SDK Firebase non caricato/);
  await assert.rejects(() => salvaCheckin({ db: {}, uid: "x", valori: { energia: 3 }, giorno: "2026-12-01" }), /servono cinque valori 1-5/);
  const doc = cardCheckin();
  const f = firebaseFinto();
  const c = creaCheckin({ documento: doc, sdk: f.sdk, config: { firebase: {} } });
  scegliTutti(doc, { energia: 3 });
  c.aggiorna();
  /* Passo 80: anche un segnale solo è un check-in vero; gli altri restano null. */
  const esito = await c.invia();
  assert.equal(esito.ok, true);
  assert.equal(f.scritture.length, 1);
  assert.equal(f.scritture[0].dati.energia, 3);
  assert.equal(f.scritture[0].dati.sonno, null, "i segnali non toccati restano null, mai 0");
  doc.querySelectorAll(".on").forEach((b) => b.classList.remove("on"));
  c.aggiorna();
  const senza = await c.invia();
  assert.equal(senza.ok, false);
  assert.match(doc.querySelector("[data-checkin-stato]").textContent, /Nessuna spunta/);
  assert.equal(f.scritture.length, 1, "senza nemmeno una spunta non si scrive");
});

test("198.5 il codice corto è di 8 caratteri e si risolve solo se è unico", () => {
  assert.equal(codiceCorto("ab12cd34ef567890"), "ab12cd34");
  assert.deepEqual(uidDaCodice(["ab12cd34ef567890", "zz99yy88xx77"], "ab12cd34"), { uid: "ab12cd34ef567890", motivo: null });
  assert.equal(uidDaCodice(["ab12cd34ef567890"], "ab12cd3").uid, null, "sette caratteri non bastano");
  assert.match(uidDaCodice(["ab12cd34ef567890"], "bb00cc11").motivo, /nessun check-in/);
  const ambiguo = uidDaCodice(["ab12cd34aaa", "ab12cd34bbb"], "ab12cd34");
  assert.equal(ambiguo.uid, null);
  assert.equal(ambiguo.ambiguo, true, "due telefoni con lo stesso prefisso: si chiede lo uid intero");
  assert.equal(uidDaCodice(["ab12cd34aaa"], "ab12cd34aaa").uid, "ab12cd34aaa", "lo uid intero funziona sempre");
});

test("198.6 il PC legge l'ultimo check-in e riempie readiness (= energia) e sonno", () => {
  const docs = [
    { id: "2026-11-29", dato: { data: "2026-11-29", energia: 2, sonno: 2, doms: 4, stress: 4, fame: 1, uid: "ab12cd34ef567890", aggiornato: new Date("2026-11-29T09:00:00Z") } },
    { id: "2026-12-01", dato: { data: "2026-12-01", energia: 4, sonno: 3, doms: 2, stress: 2, fame: 4, uid: "ab12cd34ef567890", aggiornato: new Date("2026-12-01T10:00:00Z") } }
  ];
  const ck = ultimoCheckin(docs);
  assert.equal(ck.giorno, "2026-12-01", "vince il più recente");
  const r = riepilogo(ck);
  assert.equal(r.readiness, 4, "readiness è l'energia del check-in");
  assert.equal(r.sonno, 3, "sonno è il sonno del check-in");

  const html = readFileSync(join(radice, "desktop", "index.html"), "utf8");
  const pagina = new JSDOM(html).window.document;
  const p = pittaRecupero(pagina, ck, new Date(2026, 11, 1, 15, 0));
  assert.equal(p.pittato, true);
  assert.equal(pagina.querySelector(".ck-gauge-num").textContent, "4");
  assert.equal(pagina.querySelector(".ck-ready-testa h3 b").textContent, "4/5");
  const chips = Array.prototype.map.call(pagina.querySelectorAll(".ck-ready .ck-chip b"), (b) => b.textContent);
  assert.deepEqual(chips, ["4/5", "3/5", "2/5", "2/5", "4/5"]);
  assert.match(pagina.querySelector(".ck-ready .ck-ok").textContent, /CHECK-IN DAL TELEFONO/);

  const s = pittaSalute(pagina, ck, new Date(2026, 11, 1, 15, 0));
  assert.equal(s.pittato, true);
  const riga = pagina.querySelector("[data-sr-telefono]");
  assert.ok(riga, "manca la riga del check-in in Salute e recupero");
  assert.equal(riga.textContent, "Check-in del telefono: " + etichettaQuando(ck.quando, new Date(2026, 11, 1, 15, 0)) + " · 5 segnali su 5.", "l'ora è quella di scrittura");
});

test("198.7 senza check-in resta «non registrato», non un numero inventato", () => {
  const html = readFileSync(join(radice, "desktop", "index.html"), "utf8");
  const pagina = new JSDOM(html).window.document;
  const prima = pagina.querySelector(".ck-ready-testa h3 b").textContent;
  const p = pittaRecupero(pagina, null, new Date(2026, 11, 1));
  assert.equal(p.pittato, false);
  assert.equal(pagina.querySelector(".ck-ready-testa h3 b").textContent, prima);
  assert.match(prima, /non registrato/);
  assert.equal(pagina.querySelector(".ck-gauge-num").textContent.trim(), "—");
  assert.equal(leggiCheckin({ energia: 9, sonno: 0 }).esiste, false, "fuori scala non è un check-in");
  assert.equal(leggiCheckin({ energia: 4, sonno: 3, doms: 3, stress: 3, fame: 3 }).esiste, true);
});

test("198.8 nessuna scrittura Firestore in comune/ o desktop/ (tranne i moduli dichiarati)", () => {
  const vietati = [
    [/\.set\s*\(/, "chiamata .set("],
    [/\.update\s*\(/, "chiamata .update("],
    [/\.delete\s*\(/, "chiamata .delete("],
    [/\bsetDoc\s*\(|\baddDoc\s*\(|\bupdateDoc\s*\(|\bdeleteDoc\s*\(/, "setDoc/addDoc/updateDoc/deleteDoc"],
    [/\bwriteBatch\s*\(|\brunTransaction\s*\(/, "batch o transazione"],
    [/\bonSnapshot\s*\(/, "ascoltatore sui dati"],
    [/\bserverTimestamp\b/, "sentinella di scrittura server"]
  ];
  const violazioni = [];
  [join(radice, "comune"), join(radice, "desktop")].forEach((cartella) => {
    readdirSync(cartella)
      .filter((n) => /\.(js|mjs)$/.test(n) && n !== "scritture-b.js" && n !== "prescrivi-telefono.js")
      .forEach((n) => {
        const testo = readFileSync(join(cartella, n), "utf8");
        vietati.forEach(([re, nome]) => {
          if (re.test(testo)) violazioni.push(join(cartella, n) + " → " + nome);
        });
      });
  });
  assert.deepEqual(violazioni, [], "il PC scrive: " + violazioni.join(", "));
  const sync = readFileSync(join(radice, "mobile", "sync.js"), "utf8");
  assert.match(sync, /\.set\(riga, \{ merge: true \}\)/, "la scrittura del telefono vive in mobile/sync.js");
  assert.equal(giornoLocale(new Date(2026, 0, 5, 23, 59)), "2026-01-05");
});

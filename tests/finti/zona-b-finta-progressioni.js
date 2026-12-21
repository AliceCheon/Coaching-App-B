/* Finto Firestore della zona B per lo scatto della pagina «Progressioni»
 * (passo 107).
 *
 * È lo stesso finto SDK degli altri scatti (nessuna rete, nessun progetto
 * vero), con una zona di prova costruita per la foto 13: TRE programmi, quindi
 * tre blocchi sulla linea, con date d'inizio vere e otto settimane di
 * prescrizioni che scendono di ripetizioni e salgono di serie.
 *
 *  - «Full body luglio-agosto» (chiuso, 06/07/2026): 12 → 8 ripetizioni;
 *  - «Forza settembre-ottobre» (chiuso, 31/08/2026): 6 → 10 ripetizioni, con
 *    la settimana 4 senza sedute (il buco della linea si vede);
 *  - «Full body ottobre-dicembre» (in corso, 26/10/2026): 10 → 6 → 12
 *    ripetizioni.
 * Le sedute del Logbook hanno i chili veri settimana per settimana: l'intensità
 * è il carico, quindi la linea si legge da lì. Nel blocco in corso c'è anche un
 * esercizio che nessuno riconosce: le sue serie finiscono nel secchio
 * dichiarato e la pagina lo dice.
 *
 * I numeri sono di prova, la pagina è quella vera.
 */
(function () {
  "use strict";
  var meta = function (id, name, inizio, creato, stato) {
    return {
      id: id, name: name, status: stato, phase: "Bulk",
      startDate: inizio, durationWeeks: 8, daysPerWeek: 4, description: "", message: "",
      rotation: ["A", "B"], createdAt: creato, updatedAt: creato
    };
  };
  var META_SETTEMBRE = meta("prg-set", "Full body luglio-agosto", "2026-07-06", "2026-06-29T09:00:00.000Z", "completed");
  var META_FORZA = meta("prg-forza", "Forza settembre-ottobre", "2026-08-31", "2026-08-24T09:00:00.000Z", "completed");
  var META_DICEMBRE = meta("prg-dic", "Full body ottobre-dicembre", "2026-10-26", "2026-10-19T09:00:00.000Z", "active");
  /* `reps: null` = la scheda non scrive le ripetizioni di quella settimana:
   * è il buco che deve interrompere la linea, non uno zero. */
  var settimana = function (n, serie, rip) {
    return { week: n, sets: serie, reps: rip, rest: { seconds: 90 }, type: "normal", note: "", source: "manual" };
  };
  var settimane = function (serie, rip) {
    var a = [], i;
    for (i = 0; i < 8; i += 1) a.push(settimana(i + 1, serie, rip[i]));
    return a;
  };
  var esercizio = function (id, nome, muscolo, serie, rip) {
    return { id: id, name: nome, muscle: muscolo, prescription: { rest: "90 sec" }, progression: { weeks: settimane(serie, rip) } };
  };
  var scheda = function (programma, codice, nome, esercizi) {
    return {
      id: "program-v2-sheet-" + programma + "__sh-" + codice,
      dati: {
        programId: programma, sheetId: "sh-" + codice, kind: "sheet", versione: 1,
        sheet: { id: "sh-" + codice, code: codice, name: nome, updatedAt: "2026-12-18T18:12:00.000Z", exercises: esercizi }
      }
    };
  };

  var zona = {
    radice: { quando: "2026-12-20T09:00:00.000Z", fonte: "dati di prova dello scatto del passo 107" },
    programmi: [
      { id: "program-v2-meta-prg-set", dati: { programMeta: META_SETTEMBRE } },
      { id: "program-v2-meta-prg-forza", dati: { programMeta: META_FORZA } },
      { id: "program-v2-meta-prg-dic", dati: { programMeta: META_DICEMBRE } }
    ],
    schede: [
      scheda("prg-set", "A", "Spinta", [
        esercizio("s-a1", "Panca_piana", "pettorali", 4, [12, 12, 10, 10, 10, 8, 8, 8]),
        esercizio("s-a2", "Lento_avanti", "spalle", 3, [12, 12, 10, 10, 10, 8, 8, 8]),
        esercizio("s-a3", "Croci_manubri", "pettorali", 3, [12, 12, 10, 10, 10, 8, 8, 8])
      ]),
      scheda("prg-set", "B", "Tirata", [
        esercizio("s-b1", "Lat_machine", "dorsali", 4, [12, 12, 10, 10, 10, 8, 8, 8]),
        esercizio("s-b2", "Pulley_basso", "centro schiena", 3, [12, 12, 10, 10, 10, 8, 8, 8]),
        esercizio("s-b3", "Curl_bilanciere", "bicipiti", 3, [12, 12, 12, 10, 10, 10, 10, 10])
      ]),
      scheda("prg-forza", "A", "Forza", [
        esercizio("f-a1", "Squat", "quadricipiti", 4, [6, 6, 6, 6, null, 8, 8, 8]),
        esercizio("f-a2", "Panca_piana", "pettorali", 4, [6, 6, 6, 6, null, 8, 8, 8]),
        esercizio("f-a3", "Stacco_rumeno", "femorali", 3, [8, 8, 8, 8, null, 10, 10, 10])
      ]),
      scheda("prg-forza", "B", "Forza gambe", [
        esercizio("f-b1", "Pressa", "quadricipiti", 4, [8, 8, 6, 6, null, 8, 8, 10]),
        esercizio("f-b2", "Hip_thrust", "glutei", 4, [8, 8, 6, 6, null, 8, 8, 10]),
        esercizio("f-b3", "Calf_raise", "polpacci", 3, [12, 12, 10, 10, null, 10, 10, 12])
      ]),
      scheda("prg-dic", "A", "Spinta e gambe", [
        esercizio("d-a1", "Squat", "quadricipiti", 4, [10, 10, 8, 8, 6, 6, 10, 12]),
        esercizio("d-a2", "Panca_piana", "pettorali", 4, [10, 10, 8, 8, 6, 6, 10, 12]),
        esercizio("d-a3", "Lento_avanti", "spalle", 3, [10, 10, 10, 8, 8, 6, 10, 12]),
        esercizio("d-a4", "Alzate_laterali", "spalle", 3, [12, 12, 12, 10, 10, 10, 12, 12])
      ]),
      scheda("prg-dic", "B", "Tirata", [
        esercizio("d-b1", "Trazioni_assistite", "dorsali", 4, [8, 8, 6, 6, 6, 6, 8, 10]),
        esercizio("d-b2", "Pulley_basso", "centro schiena", 3, [10, 10, 8, 8, 8, 8, 10, 12]),
        esercizio("d-b3", "Hip_thrust", "glutei", 4, [10, 10, 8, 8, 8, 6, 10, 12]),
        esercizio("d-b4", "Curl_manubri", "bicipiti", 3, [12, 12, 10, 10, 10, 10, 12, 12]),
        esercizio("d-b5", "Movimento nuovo di Alice", "", 3, [10, 10, 10, 8, 8, 8, 10, 10])
      ])
    ],
    /* Poche sedute vere: la pagina del Volume e il Logbook le usano, e la
     * pagina delle Progressioni non le legge (le sue settimane vengono dalle
     * schede). Servono perché il resto dell'app si monti come sempre. */
    /* Una seduta per settimana, con i chili che salgono. Il blocco «Forza»
     * salta la settimana 4: la linea si interrompe lì. */
    sedute: (function () {
      var out = [];
      var aggiungi = function (id, giorno, kg, rip) {
        out.push({ id: id, dati: { session: {
          id: id, dateInput: giorno, sessionCode: "A", week: 1, status: "completed",
          exercises: [{ name: "Squat", sets: [{ kg: kg, reps: rip, rir: 2 }, { kg: kg, reps: rip, rir: 2 }, { kg: kg, reps: rip, rir: 1 }] }],
          totalDurationSeconds: 3300
        } } });
      };
      /* luglio-agosto (blocco chiuso): 8 settimane */
      aggiungi("sed-p1", "2026-07-09", 70, 12); aggiungi("sed-p2", "2026-07-16", 72, 12);
      aggiungi("sed-p3", "2026-07-23", 74, 10); aggiungi("sed-p4", "2026-07-30", 76, 10);
      aggiungi("sed-p5", "2026-08-06", 78, 8); aggiungi("sed-p6", "2026-08-13", 80, 8);
      aggiungi("sed-p7", "2026-08-20", 82, 8); aggiungi("sed-p8", "2026-08-27", 84, 8);
      /* settembre-ottobre (chiuso): salta la settimana 4 */
      aggiungi("sed-p9", "2026-09-03", 100, 6); aggiungi("sed-p10", "2026-09-10", 104, 6);
      aggiungi("sed-p11", "2026-09-17", 108, 6);
      aggiungi("sed-p12", "2026-10-01", 112, 8); aggiungi("sed-p13", "2026-10-08", 116, 8);
      aggiungi("sed-p14", "2026-10-15", 120, 8); aggiungi("sed-p15", "2026-10-22", 124, 10);
      /* ottobre-dicembre (in corso) */
      aggiungi("sed-p16", "2026-10-29", 130, 10); aggiungi("sed-p17", "2026-11-05", 134, 10);
      aggiungi("sed-p18", "2026-11-12", 138, 8); aggiungi("sed-p19", "2026-11-19", 142, 8);
      aggiungi("sed-p20", "2026-11-26", 146, 6); aggiungi("sed-p21", "2026-12-03", 150, 6);
      aggiungi("sed-p22", "2026-12-10", 154, 10); aggiungi("sed-p23", "2026-12-17", 158, 12);
      return out;
    })(),
    esclusioni: [],
    registro: [],
    progressioni: [],
    scheletri: []
  };

  var LETTURA = 60, SCRITTURA = 25;
  var inVolo = 0;
  var attesa = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var copia = function (x) { return JSON.parse(JSON.stringify(x == null ? null : x)); };
  /* Il Firestore vero rifiuta qualunque undefined: il finto lo dice anche lui,
   * cosi' le prove lo trovano prima di Alice. */
  var sguarda = function (v, dove) {
    if (v === undefined) throw new Error("Firestore vero rifiuta " + dove + ": valore undefined");
    if (Array.isArray(v)) { for (var i = 0; i < v.length; i += 1) { if (Array.isArray(v[i])) throw new Error("Nested arrays are not supported: " + dove); sguarda(v[i], dove); } return; }
    if (v && typeof v === "object") { for (var k in v) { if (Object.prototype.hasOwnProperty.call(v, k)) sguarda(v[k], dove + "." + k); } }
  };
  var scaffale = {};
  /* La memoria resta dall'altra parte della navigazione (localStorage): e'
   * quello che serve alla prova del ripristino dopo la ricarica. */
  var CHIAVE_MEMORIA = "bd-b-finta-v1";
  var sottoTutte = ["programmi", "schede", "sedute", "esclusioni", "registro", "progressioni"];
  var salva = null;
  var documentiDi = function (sotto) {
    if (!scaffale[sotto]) {
      scaffale[sotto] = new Map();
      (zona[sotto] || []).forEach(function (d) { scaffale[sotto].set(String(d.id), copia(d.dati)); });
    }
    return scaffale[sotto];
  };
  salva = function () {
    try { window.localStorage.setItem(CHIAVE_MEMORIA, JSON.stringify((function () {
      var o = { radice: zona.radice };
      sottoTutte.forEach(function (sotto) { o[sotto] = {}; documentiDi(sotto).forEach(function (v, k) { o[sotto][k] = v; }); });
      return o;
    })())); } catch (e) {}
  };
  (function ripristinaMemoria() {
    var d = null;
    try { d = JSON.parse(window.localStorage.getItem(CHIAVE_MEMORIA) || "null"); } catch (e) { d = null; }
    if (!d) return;
    if (d.radice != null) zona.radice = d.radice;
    sottoTutte.forEach(function (sotto) {
      var t = d[sotto] || {};
      Object.keys(t).forEach(function (k) { documentiDi(sotto).set(k, t[k]); });
    });
  })();

  var docFinto = function (sotto, id) {
    return {
      get: function () {
        inVolo += 1;
        return attesa(LETTURA).then(function () {
          inVolo -= 1;
          var valore = documentiDi(sotto).get(id) || null;
          return valore == null
            ? { exists: false, data: function () { return null; } }
            : { exists: true, data: function () { return copia(valore); } };
        });
      },
      set: function (nuovi) {
        inVolo += 1;
        return attesa(SCRITTURA).then(function () {
          sguarda(nuovi || {}, sotto + "/" + id);
          documentiDi(sotto).set(id, copia(nuovi || {}));
          if (salva) salva();
          inVolo -= 1;
        });
      },
      /* Passo 31 — la libreria delle progressioni si elimina davvero. */
      delete: function () {
        inVolo += 1;
        return attesa(SCRITTURA).then(function () {
          documentiDi(sotto).delete(id);
          if (salva) salva();
          inVolo -= 1;
        });
      }
    };
  };
  var collezioneFinta = function (sotto) {
    return {
      get: function () {
        inVolo += 1;
        return attesa(LETTURA).then(function () {
          inVolo -= 1;
          var elenco = [];
          documentiDi(sotto).forEach(function (valore, chiave) {
            if (valore != null) elenco.push({ id: chiave, data: function () { return copia(valore); } });
          });
          return { docs: elenco };
        });
      },
      doc: function (id) { return docFinto(sotto, String(id)); }
    };
  };
  var docRadice = function (uid) {
    return {
      get: function () {
        inVolo += 1;
        return attesa(LETTURA).then(function () {
          inVolo -= 1;
          return zona.radice == null
            ? { exists: false, data: function () { return null; } }
            : { exists: true, data: function () { return copia(zona.radice); } };
        });
      },
      set: function (nuovi) {
        inVolo += 1;
        return attesa(SCRITTURA).then(function () {
          sguarda(nuovi || {}, "radice");
          zona.radice = copia(nuovi || {});
          if (salva) salva();
          inVolo -= 1;
        });
      },
      collection: function (sotto) { return collezioneFinta(String(sotto)); }
    };
  };
  var db = {
    collection: function (nome) {
      if (nome !== "bdB_atleti") throw new Error("fuori dalla zona B: " + nome);
      return { doc: function (uid) { return docRadice(String(uid)); } };
    }
  };

  window.__zonaB = {
    dati: zona,
    inVolo: function () { return inVolo; }
  };
  window.BD_B = { nomeAppAuth: "B", prefissoChiavi: "bd-b.v1.", firebase: { projectId: "prova", apiKey: "prova", appId: "prova:prova" } };
  var auth = {
    setPersistence: function () { return Promise.resolve("ok"); },
    onAuthStateChanged: function (cb) { cb({ uid: "alice-prova", displayName: "Alice Clemente", email: "alice@esempio.test", isAnonymous: false, providerData: [{ providerId: "google.com" }] }); return function () {}; },
    signInWithPopup: function () { return Promise.resolve({ user: { uid: "alice-prova", displayName: "Alice Clemente", email: "alice@esempio.test", isAnonymous: false, providerData: [{ providerId: "google.com" }] } }); },
    signInWithRedirect: function () { return Promise.resolve({ via: "redirect" }); },
    signOut: function () { return Promise.resolve({ via: "uscita" }); }
  };
  window.firebase = {
    apps: [],
    auth: Object.assign(function () { return auth; }, {
      GoogleAuthProvider: function () {},
      Auth: { Persistence: { LOCAL: "local" } }
    }),
    app: function (nome) { return window.firebase.apps.filter(function (a) { return a.name === nome; })[0] || null; },
    initializeApp: function (config, nome) {
      var app = { name: nome || "[Default]", auth: function () { return auth; }, firestore: function () { return db; } };
      window.firebase.apps.push(app);
      return app;
    }
  };
})();

/* Finto Firestore della zona B per le tab nella forma del mockup (passo 99).
 * Si inietta PRIMA dei moduli con Page.addScriptToEvaluateOnNewDocument:
 * app-v31.js trova window.BD_B e window.firebase gia' pronti e monta la
 * tabella con i valori veri, senza toccare il cloud e senza che il v31
 * parli con il progetto vero (l'SDK e' finto). */
(function () {
  "use strict";
  var META = {
    id: "prg-tab", name: "Full body ottobre-dicembre", status: "active", phase: "Bulk",
    startDate: "2026-10-26", durationWeeks: 8, daysPerWeek: 4, description: "", message: "",
    rotation: ["A", "B", "C", "D"],
    createdAt: "2026-09-28T09:00:00.000Z", updatedAt: "2026-12-01T18:12:00.000Z"
  };
  /* Le schede di una settimana intera: i distretti ci sono tutti, cosi' la
   * pagina Specializzazione ha qualcosa da mettere in fila e la figura ha
   * gruppi sia sopra sia sotto la media. */

  /* Passo 113 — quattro giorni di spunte per la tab Integratori. */
  var GIORNI_INT = ["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17"];
  var ELENCO_INT = [
    { nome: "Creatina monoidrato", dose: "5 g", orario: "Dopo colazione", periodo: "ottobre-dicembre", scorta: "2027-01-31", note: "micronizzata" },
    { nome: "Vitamina D3", dose: "2000 UI", orario: "Dopo colazione", periodo: "", scorta: "", note: "con un pasto" },
    { nome: "Magnesio", dose: "200 mg", orario: "Prima di dormire", periodo: "", scorta: "", note: "" }
  ];
  /* Passo 114 — check-in di prova per Dashboard, Salute e Integratori: sette
   * giorni (15-21 dicembre) con voti 1-5 e ore di sonno, più le spunte degli
   * integratori sui giorni del passo 113 e il profilo del telefono. */
  var CK_PROVA = [
    { g: "2026-12-15", v: { energia: 5, sonno: 4, doms: 1, stress: 2, fame: 5 }, ore: 7.5 },
    { g: "2026-12-16", v: { energia: 3, sonno: 3, doms: 3, stress: 3, fame: 3 }, ore: 7.0 },
    { g: "2026-12-17", v: { energia: 1, sonno: 1, doms: 5, stress: 5, fame: 1 }, ore: 5.0 },
    { g: "2026-12-18", v: { energia: 2, sonno: 2, doms: 4, stress: 4, fame: 2 }, ore: 6.0 },
    { g: "2026-12-19", v: { energia: 4, sonno: 3, doms: 3, stress: 3, fame: 2 }, ore: 6.5 },
    { g: "2026-12-20", v: { energia: 5, sonno: 5, doms: 1, stress: 1, fame: 5 }, ore: 8.0 },
    { g: "2026-12-21", v: { energia: 5, sonno: 5, doms: 1, stress: 1, fame: 5 }, ore: 7.5 }
  ];
  var CK_DOCS = {};
  CK_PROVA.forEach(function (x) {
    var d = { data: x.g, uid: "alice-prova", aggiornato: x.g + "T07:30:00.000Z", "dettagli.oreSonno": x.ore };
    Object.keys(x.v).forEach(function (k) { d[k] = x.v[k]; });
    CK_DOCS[x.g] = d;
  });
  GIORNI_INT.forEach(function (g, i) {
    var d = CK_DOCS[g] || (CK_DOCS[g] = { data: g, uid: "alice-prova", aggiornato: g + "T06:30:00.000Z" });
    d["dettagli.integratoriSpunte"] = {
      data: g,
      voci: ELENCO_INT.map(function (x, j) {
        var preso = j === 0 ? true : j === 1 ? i !== 2 : i !== 1;
        return { nome: x.nome, preso: preso };
      })
    };
  });
  CK_DOCS["2026-12-17"]["dettagli.integratoriElenco"] = { data: "2026-12-17", voci: ELENCO_INT };
  /* Passo 117 — due rilevazioni di misure del telefono (15 e 21 dicembre):
   * circonferenze senza lato (come le salva l'app) e sette pieghe. */
  CK_DOCS["2026-12-15"]["dettagli.circonferenze"] = {
    collo: 33.5, spalle: 50, torace: 88, braccio_rilassato: 30.5, braccio_contratto: 32,
    avambraccio: 24, polso: 14.5, vita: 77, fianchi: 103, glutei: 98, coscia: 57,
    radice_coscia_dx: 62, radice_coscia_sx: 61.5, caviglia: 22.5, polpaccio: 38
  };
  CK_DOCS["2026-12-15"]["dettagli.pliche"] = {
    pettorale: [10, 10, 9], addome: [15, 15, 14], coscia: [16, 16, 15], tricipite: [12, 12, 11],
    ascellare: [9, 9, 8], sottoscapolare: [11, 11, 10], soprailiaca: [11, 10, 10]
  };
  CK_DOCS["2026-12-21"]["dettagli.circonferenze"] = {
    collo: 33, spalle: 51, torace: 87.5, braccio_rilassato: 31, braccio_contratto: 32.5,
    avambraccio: 24, polso: 14, vita: 76, fianchi: 102, glutei: 97, coscia: 56.5,
    radice_coscia_dx: 61, radice_coscia_sx: 60.5, caviglia: 22, polpaccio: 37.5
  };
  CK_DOCS["2026-12-21"]["dettagli.pliche"] = {
    pettorale: [9, 9, 8], addome: [14, 14, 13], coscia: [15, 15, 14], tricipite: [11, 11, 10],
    ascellare: [9, 8, 8], sottoscapolare: [10, 10, 9], soprailiaca: [10, 10, 9]
  };
  CK_DOCS["2026-12-21"]["dettagli.profilo"] = {
    data: "2026-12-21", nome: "Alice", cognome: "Clemente", eta: 31, altezza_cm: 165, peso_kg: 67.7,
    sesso: "Donna", obiettivo: "Dimagrimento", livello: "Intermedio", seduteSettimana: 5,
    attrezzatura: "Palestra completa", anniAllenamento: 3
  };
  var CHECKINS = Object.keys(CK_DOCS).sort().map(function (g) { return { id: g, dati: CK_DOCS[g] }; });

  var zona = {
    radice: { quando: "2026-12-10T09:00:00.000Z", fonte: "dati di prova dello scatto" },
    programmi: [{ id: "program-v2-meta-prg-tab", dati: { programMeta: META } }],
    schede: [
    { id: "program-v2-sheet-prg-tab__sh-A",
      dati: { programId: "prg-tab", sheetId: "sh-A", kind: "sheet", versione: 1,
        sheet: { id: "sh-A", code: "A", name: "Spinta", updatedAt: "2026-12-01T18:12:00.000Z", exercises: [
    { id: "a1", name: "Panca_piana", muscle: "pettorali", prescription: { rest: "90 sec" }, progression: { weeks: [{ week: 1, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 2, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 3, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 4, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 5, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 6, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 7, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 8, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }] } },
    { id: "a2", name: "Croci_manubri", muscle: "pettorali", prescription: { rest: "90 sec" }, progression: { weeks: [{ week: 1, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 2, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 3, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 4, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 5, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 6, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 7, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 8, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }] } },
    { id: "a3", name: "Lento_avanti", muscle: "spalle", prescription: { rest: "90 sec" }, progression: { weeks: [{ week: 1, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 2, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 3, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 4, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 5, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 6, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 7, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 8, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }] } },
    { id: "a4", name: "Alzate_laterali", muscle: "spalle", prescription: { rest: "90 sec" }, progression: { weeks: [{ week: 1, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 2, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 3, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 4, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 5, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 6, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 7, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 8, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }] } },
    { id: "a5", name: "French_press", muscle: "tricipiti", prescription: { rest: "90 sec" }, progression: { weeks: [{ week: 1, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 2, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 3, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 4, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 5, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 6, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 7, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 8, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }] } },
    { id: "a6", name: "Push_down", muscle: "tricipiti", prescription: { rest: "90 sec" }, progression: { weeks: [{ week: 1, sets: 2, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 2, sets: 2, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 3, sets: 2, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 4, sets: 2, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 5, sets: 2, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 6, sets: 2, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 7, sets: 2, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 8, sets: 2, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }] } }
        ] } } },
    { id: "program-v2-sheet-prg-tab__sh-B",
      dati: { programId: "prg-tab", sheetId: "sh-B", kind: "sheet", versione: 1,
        sheet: { id: "sh-B", code: "B", name: "Tirata", updatedAt: "2026-12-01T18:12:00.000Z", exercises: [
    { id: "b1", name: "Trazioni_assistite", muscle: "dorsali", prescription: { rest: "90 sec" }, progression: { weeks: [{ week: 1, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 2, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 3, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 4, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 5, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 6, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 7, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 8, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }] } },
    { id: "b2", name: "Lat_machine", muscle: "dorsali", prescription: { rest: "90 sec" }, progression: { weeks: [{ week: 1, sets: 2, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 2, sets: 2, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 3, sets: 2, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 4, sets: 2, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 5, sets: 2, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 6, sets: 2, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 7, sets: 2, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 8, sets: 2, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }] } },
    { id: "b3", name: "Pulley_basso", muscle: "centro schiena", prescription: { rest: "90 sec" }, progression: { weeks: [{ week: 1, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 2, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 3, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 4, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 5, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 6, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 7, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 8, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }] } },
    { id: "b4", name: "Curl_bilanciere", muscle: "bicipiti", prescription: { rest: "90 sec" }, progression: { weeks: [{ week: 1, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 2, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 3, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 4, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 5, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 6, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 7, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 8, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }] } },
    { id: "b5", name: "Curl_manubri", muscle: "bicipiti", prescription: { rest: "90 sec" }, progression: { weeks: [{ week: 1, sets: 2, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 2, sets: 2, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 3, sets: 2, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 4, sets: 2, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 5, sets: 2, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 6, sets: 2, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 7, sets: 2, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 8, sets: 2, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }] } }
        ] } } },
    { id: "program-v2-sheet-prg-tab__sh-C",
      dati: { programId: "prg-tab", sheetId: "sh-C", kind: "sheet", versione: 1,
        sheet: { id: "sh-C", code: "C", name: "Gambe", updatedAt: "2026-12-01T18:12:00.000Z", exercises: [
    { id: "c1", name: "Squat", muscle: "quadricipiti", prescription: { rest: "90 sec" }, progression: { weeks: [{ week: 1, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 2, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 3, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 4, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 5, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 6, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 7, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 8, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }] } },
    { id: "c2", name: "Pressa", muscle: "quadricipiti", prescription: { rest: "90 sec" }, progression: { weeks: [{ week: 1, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 2, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 3, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 4, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 5, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 6, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 7, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 8, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }] } },
    { id: "c3", name: "Stacco_rumeno", muscle: "femorali", prescription: { rest: "90 sec" }, progression: { weeks: [{ week: 1, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 2, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 3, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 4, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 5, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 6, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 7, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 8, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }] } },
    { id: "c4", name: "Leg_curl", muscle: "femorali", prescription: { rest: "90 sec" }, progression: { weeks: [{ week: 1, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 2, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 3, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 4, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 5, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 6, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 7, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 8, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }] } },
    { id: "c5", name: "Hip_thrust", muscle: "glutei", prescription: { rest: "90 sec" }, progression: { weeks: [{ week: 1, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 2, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 3, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 4, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 5, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 6, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 7, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 8, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }] } },
    { id: "c6", name: "Abduzioni", muscle: "glutei", prescription: { rest: "90 sec" }, progression: { weeks: [{ week: 1, sets: 2, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 2, sets: 2, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 3, sets: 2, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 4, sets: 2, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 5, sets: 2, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 6, sets: 2, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 7, sets: 2, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 8, sets: 2, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }] } },
    { id: "c7", name: "Calf_raise", muscle: "polpacci", prescription: { rest: "90 sec" }, progression: { weeks: [{ week: 1, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 2, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 3, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 4, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 5, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 6, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 7, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 8, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }] } },
    { id: "c8", name: "Calf_seduto", muscle: "polpacci", prescription: { rest: "90 sec" }, progression: { weeks: [{ week: 1, sets: 2, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 2, sets: 2, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 3, sets: 2, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 4, sets: 2, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 5, sets: 2, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 6, sets: 2, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 7, sets: 2, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 8, sets: 2, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }] } }
        ] } } },
    { id: "program-v2-sheet-prg-tab__sh-D",
      dati: { programId: "prg-tab", sheetId: "sh-D", kind: "sheet", versione: 1,
        sheet: { id: "sh-D", code: "D", name: "Richiamo", updatedAt: "2026-12-01T18:12:00.000Z", exercises: [
    { id: "d1", name: "Panca_inclinata", muscle: "pettorali", prescription: { rest: "90 sec" }, progression: { weeks: [{ week: 1, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 2, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 3, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 4, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 5, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 6, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 7, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 8, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }] } },
    { id: "d2", name: "Alzate_laterali", muscle: "spalle", prescription: { rest: "90 sec" }, progression: { weeks: [{ week: 1, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 2, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 3, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 4, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 5, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 6, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 7, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 8, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }] } },
    { id: "d3", name: "Leg_extension", muscle: "quadricipiti", prescription: { rest: "90 sec" }, progression: { weeks: [{ week: 1, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 2, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 3, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 4, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 5, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 6, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 7, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 8, sets: 3, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }] } },
    { id: "d4", name: "Crunch", muscle: "addominali", prescription: { rest: "90 sec" }, progression: { weeks: [{ week: 1, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 2, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 3, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 4, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 5, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 6, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 7, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }, { week: 8, sets: 4, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" }] } }
        ] } } }
    ],
    sedute: [
      { id: "sed-1", dati: { session: { id: "sed-1", dateInput: "2026-10-19", sessionCode: "A", week: 1, status: "completed", exercises: [{ name: "Panca_piana", sets: [{ kg: 60, reps: 8 }, { kg: 60, reps: 8 }, { kg: 60, reps: 8 }] }, { name: "Lento_avanti", sets: [{ kg: 35, reps: 10 }, { kg: 35, reps: 10 }, { kg: 35, reps: 10 }] }, { name: "Squat", sets: [{ kg: 60, reps: 8 }, { kg: 60, reps: 8 }, { kg: 60, reps: 8 }] }, { name: "Trazioni_assistite", sets: [{ kg: 40, reps: 8 }, { kg: 40, reps: 8 }, { kg: 40, reps: 8 }] }] } } },
      { id: "sed-2", dati: { session: { id: "sed-2", dateInput: "2026-10-26", sessionCode: "B", week: 2, status: "completed", exercises: [{ name: "Panca_piana", sets: [{ kg: 62.5, reps: 8 }, { kg: 62.5, reps: 8 }, { kg: 62.5, reps: 8 }] }, { name: "Lento_avanti", sets: [{ kg: 36, reps: 10 }, { kg: 36, reps: 10 }, { kg: 36, reps: 10 }] }, { name: "Squat", sets: [{ kg: 62.5, reps: 8 }, { kg: 62.5, reps: 8 }, { kg: 62.5, reps: 8 }] }, { name: "Trazioni_assistite", sets: [{ kg: 42.5, reps: 8 }, { kg: 42.5, reps: 8 }, { kg: 42.5, reps: 8 }] }] } } },
      { id: "sed-3", dati: { session: { id: "sed-3", dateInput: "2026-11-02", sessionCode: "C", week: 3, status: "completed", exercises: [{ name: "Panca_piana", sets: [{ kg: 65, reps: 8 }, { kg: 65, reps: 8 }, { kg: 65, reps: 8 }] }, { name: "Lento_avanti", sets: [{ kg: 37.5, reps: 10 }, { kg: 37.5, reps: 10 }, { kg: 37.5, reps: 10 }] }, { name: "Squat", sets: [{ kg: 65, reps: 7 }, { kg: 65, reps: 7 }, { kg: 65, reps: 7 }] }, { name: "Trazioni_assistite", sets: [{ kg: 45, reps: 7 }, { kg: 45, reps: 7 }, { kg: 45, reps: 7 }] }] } } },
      { id: "sed-4", dati: { session: { id: "sed-4", dateInput: "2026-11-09", sessionCode: "A", week: 4, status: "completed", exercises: [{ name: "Panca_piana", sets: [{ kg: 67.5, reps: 7 }, { kg: 67.5, reps: 7 }, { kg: 67.5, reps: 7 }] }, { name: "Lento_avanti", sets: [{ kg: 38, reps: 9 }, { kg: 38, reps: 9 }, { kg: 38, reps: 9 }] }, { name: "Squat", sets: [{ kg: 67.5, reps: 7 }, { kg: 67.5, reps: 7 }, { kg: 67.5, reps: 7 }] }, { name: "Trazioni_assistite", sets: [{ kg: 47.5, reps: 7 }, { kg: 47.5, reps: 7 }, { kg: 47.5, reps: 7 }] }] } } },
      { id: "sed-5", dati: { session: { id: "sed-5", dateInput: "2026-11-16", sessionCode: "B", week: 5, status: "completed", exercises: [{ name: "Panca_piana", sets: [{ kg: 70, reps: 7 }, { kg: 70, reps: 7 }, { kg: 70, reps: 7 }] }, { name: "Lento_avanti", sets: [{ kg: 40, reps: 9 }, { kg: 40, reps: 9 }, { kg: 40, reps: 9 }] }, { name: "Squat", sets: [{ kg: 70, reps: 6 }, { kg: 70, reps: 6 }, { kg: 70, reps: 6 }] }, { name: "Trazioni_assistite", sets: [{ kg: 50, reps: 6 }, { kg: 50, reps: 6 }, { kg: 50, reps: 6 }] }] } } },
      { id: "sed-6", dati: { session: { id: "sed-6", dateInput: "2026-11-23", sessionCode: "C", week: 6, status: "completed", exercises: [{ name: "Panca_piana", sets: [{ kg: 72.5, reps: 6 }, { kg: 72.5, reps: 6 }, { kg: 72.5, reps: 6 }] }, { name: "Lento_avanti", sets: [{ kg: 41, reps: 9 }, { kg: 41, reps: 9 }, { kg: 41, reps: 9 }] }, { name: "Squat", sets: [{ kg: 72.5, reps: 6 }, { kg: 72.5, reps: 6 }, { kg: 72.5, reps: 6 }] }, { name: "Trazioni_assistite", sets: [{ kg: 52.5, reps: 6 }, { kg: 52.5, reps: 6 }, { kg: 52.5, reps: 6 }] }] } } },
      { id: "sed-7", dati: { session: { id: "sed-7", dateInput: "2026-11-30", sessionCode: "A", week: 7, status: "completed", journal: { energy: 4, rpe: 9, mood: "bene", note: "Sessione corta, spalla a posto" }, exercises: [{ name: "Panca_piana", sets: [{ kg: 75, reps: 6, rpe: 9, rir: 1 }, { kg: 75, reps: 6, rpe: 9, rir: 1 }, { kg: 75, reps: 5, rpe: 10, rir: 0 }] }, { name: "Lento_avanti", sets: [{ kg: 42.5, reps: 8, rpe: 8, rir: 2 }, { kg: 42.5, reps: 8 }, { kg: 42.5, reps: 7 }] }, { name: "Squat", sets: [{ kg: 75, reps: 5, rpe: 9, rir: 1 }, { kg: 75, reps: 5 }, { kg: 75, reps: 5 }] }, { name: "Trazioni_assistite", sets: [{ kg: 55, reps: 5, rpe: 9.5, rir: 1 }, { kg: 55, reps: 5 }, { kg: 55, reps: 5 }] }] } } },
      { id: "sed-8", dati: { session: { id: "sed-8", dateInput: "2026-12-07", sessionCode: "B", week: 8, status: "completed", journal: { energy: 3, rpe: 9.5, mood: "stanco", note: "" }, exercises: [{ name: "Panca_piana", note: "Ultima serie con fermo in basso", sets: [{ kg: 77.5, reps: 5, rpe: 9, rir: 1 }, { kg: 77.5, reps: 5, rpe: 9.5, rir: 1 }, { kg: 77.5, reps: 4, rpe: 10, rir: 0 }] }, { name: "Lento_avanti", sets: [{ kg: 44, reps: 8, rpe: 9, rir: 1 }, { kg: 44, reps: 8 }, { kg: 44, reps: 8 }] }, { name: "Squat", sets: [{ kg: 77.5, reps: 5, rpe: 9.5, rir: 0 }, { kg: 77.5, reps: 5 }, { kg: 77.5, reps: 5 }] }, { name: "Trazioni_assistite", sets: [{ kg: 57.5, reps: 5, rpe: 9, rir: 1 }, { kg: 57.5, reps: 5 }, { kg: 57.5, reps: 5 }] }] } } }
    ],
    esclusioni: [],
    checkins: CHECKINS,
    registro: [],
    progressioni: []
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
  /* Passo 114 — la raccolta dei check-in: il PC la legge in sola lettura
   * (storico vecchio `checkins/{giorno}` e nuovo `checkins/{uid}/giorni`). */
  var elencoCheckin = function (uid) {
    var docs = [];
    (zona.checkins || []).forEach(function (d) {
      var dato = d.dati || {};
      if (uid && String(dato.uid || "") !== String(uid)) return;
      docs.push({ id: String(d.id), data: function () { return copia(dato); } });
    });
    docs.sort(function (a, b) { return String(b.data().aggiornato || "").localeCompare(String(a.data().aggiornato || "")); });
    return docs;
  };
  var queryCheckin = function (uid) {
    var q = {
      orderBy: function () { return q; },
      limit: function () { return q; },
      get: function () {
        inVolo += 1;
        return attesa(LETTURA).then(function () { inVolo -= 1; return { docs: elencoCheckin(uid) }; });
      },
      doc: function (id) {
        return {
          collection: function () { return queryCheckin(String(id)); },
          get: function () {
            return attesa(LETTURA).then(function () {
              var trov = (zona.checkins || []).filter(function (d) { return String(d.id) === String(id); })[0];
              return trov ? { exists: true, data: function () { return copia(trov.dati); } } : { exists: false, data: function () { return null; } };
            });
          },
          set: function () { return Promise.reject(new Error("il finto non scrive i check-in")); }
        };
      }
    };
    return q;
  };
  var db = {
    collection: function (nome) {
      if (nome === "checkins") return queryCheckin(null);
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

/* Barbell Diva · telefono — la pagina dell'atleta, una schermata per volta.
 *
 * Passo 56: è la copia fedele della tavola `mockup-telefono.html` (20 schermate
 * dentro i telefoni + la tavola delle espressioni della Diva). Stesse classi
 * CSS, stessi colori, stesse carte, stessi testi: qui cambia solo il guscio —
 * niente cornice del telefono, niente barra di stato finta, niente tavola, e
 * una schermata alla volta dentro un riquadro 390×844 scalato sullo schermo.
 *
 * Nessuna lettura da Firestore in questo passo: la pagina è statica e legge i
 * valori d'esempio qui sotto. Il passo dopo sostituisce DATI con i dati veri
 * (Logbook e check-in) e collega i tasti «Salva».
 */


/* ============================================================================
   DATI — VALORI D'ESEMPIO, NON DATI VERI.
   Sono quelli della tavola, lasciati identici apposta (Alice: «lo voglio
   UGUALE IDENTICO»). Il passo dei dati veri riempie QUESTO oggetto leggendo il
   Logbook e il check-in, e le schermate non vanno toccate: prendono tutto da
   qui. Se un valore non c'è, resta null e la schermata dichiara il vuoto.
   ============================================================================ */
const DATI = {
  /* passo 65: true finché il PC non pubblica i numeri veri */
  esempio: true,
  aggiornato: null,
  motivi: null,
  /* perché non ho letto i numeri: la fascia lo dice invece di zittirsi */
  motivoLettura: null,
  /* Fase 2 — quando il PC ha pubblicato davvero, e perché le schede
   * non sono arrivate: stati onesti invece di «Tutto aggiornato» fisso. */
  pubblicatoIl: null,
  motivoSchede: null,
  /* Da quale documento abbiamo letto: "lungo" (codice nuovo) o "vecchio"
   * (ripiego sul documento di 8 caratteri, da dichiarare, non da nascondere). */
  fontePubblicazione: null,
  diagnosticaPubblicazione: null,
  logbookMeta: null,
  programma: null,
  /* v2.05 — «Messaggio per l'atleta (all'apertura)» pubblicato dal PC:
   * vuoto finché il PC non lo pubblica; il popup Workout lo usa così. */
  messaggioAtleta: "",

  /* chi sei — Dashboard in alto e «I miei dati» */
  atleta: { nome: "Alice", sesso: "Donna", eta: 31, altezza_cm: 170, peso_kg: 63.9, obiettivo: null },

  /* la data scritta nella Dashboard (esempio del mockup: 31 ottobre) */
  oggi: { riga: "Sabato 31 ott" },

  /* recupero — l'anello della Dashboard */
  recupero: {
    punteggio: 77,
    sonno: "7h 48",
    sonnoPunti: 92,
    affidabilita: 75,
    adattamento: 59,
    stress: 66,
    sostenibilita: 44,
    oreSonno: "7,5",
    doms: "—",
    fame: "—",
    sottotitolo: "valori d'esempio"
  },

  /* check-in di oggi: i sei segnali 1-5 (nessuno toccato all'apertura).
     La mobilità è il sesto, scelta Alice 28/12/2026 (7B): come gli altri
     può restare vuota (null, mai 0); il check-in vuoto del tutto non si
     salva e non si segna fatto. */
  checkin: [
    { chiave: "energia", nome: "⚡ Energia", scala: "1 = esausta · 5 = al top" },
    { chiave: "sonno", nome: "🌙 Sonno", scala: "1 = pessimo · 5 = profondo" },
    { chiave: "doms", nome: "💪 DOMS", scala: "1 = niente · 5 = gambe distrutte" },
    { chiave: "stress", nome: "😖 Stress", scala: "1 = calma · 5 = tantissimo" },
    { chiave: "fame", nome: "🍽 Fame", scala: "1 = nulla · 5 = lupi al guinzaglio" },
    { chiave: "mobilita", nome: "🧘 Mobilità", scala: "1 = rigida · 5 = sciolta" }
  ],
  checkinCompilato: 33, /* la barra della carta: 33% */

  /* allenamento in corso */
  allenamento: {
    scheda: "C",
    settimana: 2,
    settimane: 8,
    esercizio: "Leg Press 45°",
    esercizi: 7,
    tut: "2-0-2",
    rec: "2'",
    prep: "0",
    completati: 0
  },

  /* le quattro schede e a che punto sono (S1…S8) */
  progresso: [
    { codice: "A", fatte: 2, corrente: 0, ultima: "07-08" },
    { codice: "B", fatte: 2, corrente: 0, ultima: "07-23" },
    { codice: "C", fatte: 1, corrente: 2, ultima: "07-05" },
    { codice: "D", fatte: 1, corrente: 0, ultima: "07-06" }
  ],

  /* logbook: le ultime cinque sedute */
  sedute: [
    { giorno: "31", mese: "ott", titolo: "Scheda C · S2", esercizi: "1 esercizio", durata: "9 min", pump: 4, fatica: 3, dolore: 1 },
    { giorno: "29", mese: "ott", titolo: "Scheda B · S2", esercizi: "7 esercizi", durata: "58 min", pump: 4, fatica: 3, dolore: 1 },
    { giorno: "27", mese: "ott", titolo: "Scheda A · S2", esercizi: "7 esercizi", durata: "61 min", pump: 5, fatica: 4, dolore: 2 },
    { giorno: "24", mese: "ott", titolo: "Scheda D · S1", esercizi: "6 esercizi", durata: "52 min", pump: 3, fatica: 4, dolore: 1 },
    { giorno: "22", mese: "ott", titolo: "Scheda C · S1", esercizi: "7 esercizi", durata: "60 min", pump: 4, fatica: 3, dolore: 1 }
  ],

  /* peso — carta, trend di 30 giorni, storico */
  peso: {
    attuale: 63.9,
    media7: 64.1,
    trend: [64.8, 64.6, 64.2, 64.0, 63.7, 64.1, 64.9, 65.3, 65.0, 64.7, 64.6, 64.8, 64.5, 64.3, 64.4, 64.2, 64.1, 64.3, 64.0, 63.9, 64.1, 63.8, 63.9],
    storico: [
      { data: "31 ott", nota: "a digiuno", kg: 63.9 },
      { data: "30 ott", nota: "", kg: 64.1 },
      { data: "29 ott", nota: "dopo cena", kg: 64.3 }
    ]
  },

  /* macro e calorie del giorno */
  macro: { carbo: 260, proteine: 130, grassi: 60, kcal: 2100 },
  alimentazione: { mangiate: 1480, restano: 620, carbo: 172, proteine: 96, grassi: 41, tdee: 2350, obiettivo: "−250 kcal al giorno (definizione leggera)" },
  pasti: [],

  /* v2.21 — integratori veri: elenco salvato dal telefono e ripubblicato
   * dal PC (o cache locale). Vuoto = nessun elenco, mai esempi suoi. */
  integratori: [],
  integratoriSpunte: null,
  faseAlimentazione: null,
  profilo: null,
  anamnesiTelefono: null,
  limitazioniTelefono: null,
  questionarioUltimo: null,
  salute: null,

  /* passi della settimana (migliaia) */
  passi: { media: "7.0K/gg", giorni: [["ven", 4.2], ["sab", 9.1], ["dom", 12.8], ["lun", 6.5], ["mar", 7.9], ["mer", 5.3], ["gio", 3.1]] },

  /* il ciclo: nessun giorno scritto a mano. Si riempie con lo stato vero
   * (data d'inizio salvata dal telefono) appena il modulo è pronto; senza
   * data resta null e la card dice che manca. */
  ciclo: null
};

/* ============================================================================
   La Diva: la figura intera del mockup, con le cinque espressioni.
   ============================================================================ */
function bot(x, o = {}) {
  const F = {
    idle: `<circle fill="#ff9ad5" cx="93" cy="117" r="8"/><circle fill="#ff9ad5" cx="147" cy="117" r="8"/><path d="M103 137q17 15 34 0" class="fs"/>`,
    happy: `<path d="M80 119q13-21 26 0M134 119q13-21 26 0" class="fs"/><path fill="#ff9ad5" d="M101 135q19 24 38 0c-4 28-34 28-38 0Z"/><circle cx="76" cy="134" r="6" fill="#ff72c2" opacity=".55"/><circle cx="164" cy="134" r="6" fill="#ff72c2" opacity=".55"/>`,
    focus: `<path d="M80 107l26 8M160 107l-26 8" class="fs"/><circle fill="#ff9ad5" cx="94" cy="124" r="7"/><circle fill="#ff9ad5" cx="146" cy="124" r="7"/><path d="M106 143h28" class="fs"/>`,
    tired: `<path d="M80 121q13 9 26 0M134 121q13 9 26 0" class="fs"/><ellipse cx="120" cy="142" rx="8" ry="6" fill="#ff9ad5"/><text x="168" y="92" fill="#ff72c2" font-size="22" font-weight="800">Z</text><text x="182" y="76" fill="#ff72c2" font-size="15" font-weight="800">z</text>`,
    worried: `<circle fill="#ff9ad5" cx="93" cy="121" r="8"/><circle fill="#ff9ad5" cx="147" cy="121" r="8"/><path d="M80 105l22-7M160 105l-22-7" class="fs"/><path d="M105 144q8-8 15 0t15 0" class="fs"/><path d="M172 98q-8 12 0 17 8-5 0-17Z" fill="#8fd3ff"/>`
  }[x === "cele" ? "happy" : x] || "";
  const A = { happy: [130, -130], idle: [0, 0], focus: [-28, 28], tired: [8, -8], worried: [-30, 30], cele: [150, -150] }[x] || [0, 0];
  const up = (x === "happy" || x === "cele");
  const ARMS = `<g transform="rotate(${A[0]} 68 177)"><circle class="jt" cx="68" cy="177" r="12"/><path class="sh" d="M64 172c-15 1-24 12-25 26-1 11 6 18 15 15 8-3 12-13 14-27Z"/><circle class="jt" cx="47" cy="208" r="9"/></g>
 <g transform="rotate(${A[1]} 172 177)"><circle class="jt" cx="172" cy="177" r="12"/><path class="sh" d="M176 172c15 1 24 12 25 26 1 11-6 18-15 15-8-3-12-13-14-27Z"/><circle class="jt" cx="193" cy="208" r="9"/></g>`;
  const vb = o.head ? "44 58 152 112" : "0 18 240 256";
  return `<svg viewBox="${vb}" aria-hidden="true"><style>.fs{fill:none;stroke:#ff9ad5;stroke-width:6;stroke-linecap:round;stroke-linejoin:round}.sh{fill:#fdfbff;stroke:#b9a6d0;stroke-width:3}.jt{fill:#efe6f7;stroke:#b9a6d0;stroke-width:3}</style>
 ${o.head ? "" : '<ellipse cx="120" cy="268" rx="62" ry="6" fill="#000" opacity=".18"/>'}
 <path d="M120 49V31" fill="none" stroke="#c7b8d8" stroke-width="7" stroke-linecap="round"/><path d="M120 29c-13-15-30 4 0 23 30-19 13-38 0-23Z" fill="#ff72c2" stroke="#ffe1f4" stroke-width="3"/>
 ${o.head ? "" : `<path class="sh" d="M92 226h24v32q0 8-8 8H86q-8 0-8-8 0-6 8-8l6-4Z"/><path class="sh" d="M148 226h-24v32q0 8 8 8h22q8 0 8-8 0-6-8-8l-6-4Z"/><path d="M82 258h30M128 258h30" stroke="#ff72c2" stroke-width="4" stroke-linecap="round"/>
${up ? "" : ARMS}
 <path class="sh" d="M76 164c10-14 78-14 88 0l-7 68c-13 16-61 16-74 0Z"/><path d="M86 176h68l-5 42c-13 11-45 11-58 0Z" fill="#ded5e9" stroke="#9f87bb" stroke-width="3"/><path d="M120 189c-10-12-24 3 0 20 24-17 10-32 0-20Z" fill="#ff72c2"/>`}
 <path class="sh" d="M45 73c15-27 135-27 150 0 12 20 12 72-3 91-21 27-123 27-144 0-15-19-15-71-3-91Z"/>
 <path d="M41 96c-16 5-18 44-1 51m159-51c16 5 18 44 1 51" fill="#efe6f7" stroke="#ff72c2" stroke-width="7" stroke-linecap="round"/>
 <rect x="57" y="83" width="126" height="77" rx="31" fill="#241a2e"/><path d="M75 92c20-8 67-10 91 0-37 1-68 8-92 22-5-8-4-16 1-22Z" fill="#3a2a4a" opacity=".65"/>${F}${up && !o.head ? ARMS : ""}</svg>`;
}

/* Pezzi comuni del mockup: icone, testata, barra di navigazione. */
const I = {
  home: '<path d="M4 11l8-7 8 7v9H4z"/>',
  dumb: '<path d="M6 7v10M3 10v4M18 7v10M21 10v4M6 12h12"/>',
  food: '<path d="M7 3v8a2 2 0 0 0 2 2v8M5 3v6M9 3v6M17 3c-2 2-3 5-3 8h3v10"/>',
  body: '<circle cx="12" cy="5" r="2.2"/><path d="M12 8v6m-5-4l5-2 5 2m-8 11l3-7 3 7"/>',
  more: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  pencil: '<path d="M4 20l4.5-1L20 7.5a2.1 2.1 0 0 0-3-3L5.5 16 4 20z"/><path d="M14.5 6.5l3 3"/>'
};
const sv = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;

/* Le cinque voci del mockup: Dashboard, Workout, Alimentazione, Corpo, Altro. */
const VOCI = [["Dashboard", "home"], ["Workout", "dumb"], ["Alimentazione", "food"], ["Corpo", "body"], ["Altro", "more"]];
const PAGINA = { Dashboard: "casa", Workout: "workout", Alimentazione: "alimentazione", Corpo: "corpo", Altro: "altro" };

const SYNC = '<span class="sync">☁ Va sul PC</span>';
const inpSerie = (i, bl, tipo) => `<input type="text" inputmode="decimal" class="in" data-ls="${tipo}" placeholder="${tipo === "kg" ? "kg" : "reps"}" aria-label="Serie ${i} ${bl}: ${tipo === "kg" ? "chilogrammi" : "ripetizioni"}">`;

/* Passo 96b — il trend delle pesate: ogni pallino si tocca e dice il peso di
 * quel giorno con la sua data («7 dic · 64,3 kg»). Il tocco è un cerchio
 * trasparente più largo del pallino, così il dito non deve essere preciso;
 * sotto c'è la stessa riga di sempre, i pallini non sono decorativi.
 * Il peso e la data vengono da `DATI.peso.giorni` (le pesate vere, in ordine):
 * senza la data non si mostra un numero solo, perché non si saprebbe a quando
 * appartiene. */
function graficoPeso(id) {
  const giorni = DATI.peso && Array.isArray(DATI.peso.giorni) ? DATI.peso.giorni : [];
  const v = (DATI.peso && DATI.peso.trend) || [], w = 330, h = 120;
  if (!Array.isArray(v) || v.length < 2) return VUOTO((DATI.motivi || {}).peso);
  const mn = Math.min.apply(null, v) - 0.5, mx = Math.max.apply(null, v) + 0.5;
  const p = v.map((y, i) => [8 + i * (w - 16) / (v.length - 1), h - 14 - (y - mn) / (mx - mn) * (h - 30)]);
  const d = p.map((q, i) => (i ? "L" : "M") + q[0].toFixed(1) + " " + q[1].toFixed(1)).join("");
  const conData = giorni.length === p.length;
  const punti = p.map((q, i) => {
    const g = conData ? giorni[i] : null;
    const attr = g ? ` data-gp="${i}" data-gp-x="${q[0].toFixed(1)}" data-gp-y="${q[1].toFixed(1)}" data-gp-testo="${breve(g.data)} · ${String(g.kg).replace(".", ",")} kg"` : "";
    return `<g class="gp-punto"${attr}><circle cx="${q[0]}" cy="${q[1]}" r="${conData ? 11 : 3.5}" fill="transparent" stroke="none"/>` +
      `<circle cx="${q[0]}" cy="${q[1]}" r="3.2" fill="var(--bg2)" stroke="#ff4fa3" stroke-width="2"/></g>`;
  }).join("");
  return `<div class="gp" data-gp-area="${id}" data-gp-w="${w}" data-gp-h="${h}">` +
    `<svg viewBox="0 0 ${w} ${h}" width="100%"><defs><linearGradient id="g${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF4FA3" stop-opacity=".35"/><stop offset="1" stop-color="#A855F7" stop-opacity="0"/></linearGradient></defs><path d="${d}L${p[p.length - 1][0]} ${h - 6}L${p[0][0]} ${h - 6}Z" fill="url(#g${id})"/><path d="${d}" fill="none" stroke="#ff4fa3" stroke-width="2.5" stroke-linejoin="round"/>${punti}</svg>` +
    `<div class="gp-tip" data-gp-tip hidden role="status" aria-live="polite"></div></div>`;
}

/* Il fumetto sul punto toccato: si apre sopra il pallino, si sposta se esce
 * dal bordo, e un secondo tocco sullo stesso pallino lo chiude. */
function mostraPuntoPeso(g) {
  const area = g.closest("[data-gp-area]");
  const tip = area && area.querySelector("[data-gp-tip]");
  if (!area || !tip || !g.dataset.gpTesto) return false;
  if (!tip.hidden && tip.dataset.per === g.dataset.gp) { tip.hidden = true; tip.dataset.per = ""; return true; }
  const W = Number(area.dataset.gpW) || 330, H = Number(area.dataset.gpH) || 120;
  const x = Number(g.dataset.gpX) || 0, y = Number(g.dataset.gpY) || 0;
  tip.textContent = g.dataset.gpTesto;
  tip.hidden = false;
  tip.dataset.per = g.dataset.gp;
  /* In percentuale: l'SVG si allarga con lo schermo, il fumetto lo segue. */
  tip.style.left = Math.min(88, Math.max(12, (x / W) * 100)) + "%";
  tip.style.top = Math.max(4, (y / H) * 100) + "%";
  return true;
}

function graficoPassi() {
  const d = DATI.passi.giorni;
  const max = Math.max.apply(null, d.map((x) => x[1]).concat([1]));
  return `<div style="display:flex;align-items:flex-end;gap:8px;height:96px">${d.map(([n, v]) => `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;justify-content:flex-end;height:100%"><span style="font-size:9px;color:var(--muted)">${String(v).replace(".", ",")}K</span><div style="width:100%;height:${Math.max(4, v / max * 58)}px;border-radius:6px;background:linear-gradient(180deg,#FF4FA3,#A855F7)"></div><span style="font-size:9px;color:var(--muted);font-weight:700">${n}</span></div>`).join("")}</div>`;
}
const escAttr = (v) => String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const escTesto = (v) => String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const strip = (x, txt) => `<div class="strip"><div class="sb">${txt}</div><div class="sbt">${bot(x)}</div></div>`;

/* ============================================================================
   1 · DASHBOARD
   ============================================================================ */
/* v2.27 — Dashboard dai dati veri: allenamenti della settimana corrente
 * dalle settimaneFatte pubblicate (mai 0/4 fisso) e fumetto sonno dall'ultimo
 * sonno registrato (Garmin o a mano). Senza dato lo dice, non inventa. */
function allenamentiSettimana() {
  const righe = Array.isArray(DATI.progresso) ? DATI.progresso : [];
  const settimana = Number(DATI.allenamento && DATI.allenamento.settimana);
  if (!righe.length || !Number.isFinite(settimana)) return { fatte: null, totale: righe.length || 4 };
  const note = righe.filter((r) => Array.isArray(r.settimaneFatte));
  if (!note.length) return { fatte: null, totale: righe.length };
  return {
    fatte: note.filter((r) => r.settimaneFatte.indexOf(settimana) >= 0).length,
    totale: righe.length
  };
}
function testoSonnoDashboard() {
  const salute = DATI.salute || {};
  const ore = salute.oreSonno != null && Number.isFinite(Number(salute.oreSonno)) ? Number(salute.oreSonno) : null;
  /* Qualità solo se è un intero vero 1-5: vuoto/null/0/8,83 non sono
   * un giudizio sul sonno (8,83 h non deve diventare «sonno scarso»). */
  const qualitaGrezza = salute.qualitaSonno;
  const qualita = qualitaGrezza != null && qualitaGrezza !== "" &&
    Number.isInteger(Number(qualitaGrezza)) && Number(qualitaGrezza) >= 1 && Number(qualitaGrezza) <= 5
    ? Number(qualitaGrezza) : null;
  const oreTesto = ore != null ? String(ore).replace(".", ",") + " h" : null;
  if (qualita != null && qualita >= 4) return "Sonno buono registrato" + (oreTesto ? ": " + oreTesto : "") + " 💜";
  if (qualita === 3) return "Sonno registrato" + (oreTesto ? ": " + oreTesto : "") + ", nella norma";
  if (qualita != null && qualita <= 2) return "Sonno scarso registrato" + (oreTesto ? ": " + oreTesto : "") + " — oggi con calma 💜";
  if (oreTesto) return "Ultimo sonno registrato: " + oreTesto;
  return "Sonno non ancora registrato: il Garmin lo manda da solo";
}
function casa() {
  /* Check-in: i valori di un altro giorno non sono quelli di oggi.
   * Se l'app resta aperta oltre mezzanotte (o torna dalla cover il
   * giorno dopo) le spunte vecchie si spengono: campi vuoti veri,
   * Salva spento finche' Alice non tocca un segnale oggi. */
  const oggiIso = (() => { const d = new Date(); const due = (n) => (n < 10 ? "0" : "") + n; return d.getFullYear() + "-" + due(d.getMonth() + 1) + "-" + due(d.getDate()); })();
  if (DATI.checkinData && DATI.checkinData !== oggiIso) {
    DATI.checkin.forEach((x) => { x.valore = null; });
    DATI.checkinUltimoData = DATI.checkinData;
    DATI.checkinData = null;
    DATI.checkinOra = null;
  }
  const checkinSalvatoOggi = DATI.checkinData === oggiIso && DATI.checkin.some((x) => x.valore != null);
  const r = DATI.recupero || {}, m = DATI.macro, a = DATI.alimentazione, p = DATI.peso || {}, c = DATI.ciclo || {}, al = DATI.allenamento;
  const pesoDashboard = p.attuale != null ? p.attuale : (DATI.salute && DATI.salute.pesoKg != null ? DATI.salute.pesoKg : null);
  const allenamenti = allenamentiSettimana();
  return `
<div class="greet"><div><div class="eyebrow">Il tuo spazio</div><h1>Ciao, ${DATI.atleta.nome} ✨</h1></div><div class="d">OGGI<br><b>${DATI.oggi.riga}</b></div></div>
${fascia()}
${rigaAggiornato()}
<div class="card hero" style="background:linear-gradient(145deg,var(--cardA),var(--cardB))"><div class="herobox"><div class="bubble">Oggi tocca a <b>Scheda ${al.scheda}</b>, settimana ${al.settimana}. Ti aspetto in palestra! 💪<small data-dashboard-sonno>${testoSonnoDashboard()}</small></div><div class="bot">${bot("happy")}</div></div></div>
<div class="card readiness" style="background:linear-gradient(130deg,var(--raised),var(--cardB));border-color:#775091"><div class="ring"><span>${r.punteggio}</span></div><div><b style="font-size:14px">Il tuo recupero</b><div class="sub">${r.sottotitolo}</div></div></div>
${/* Check-in CHIUSO all'apertura (richiesta Alice 25/12): una riga sola.
     Da fare: «Fai il check-in di oggi» ›, tocco apre i campi vuoti.
     Fatto: «✓ Check-in di oggi fatto», tocco riapre per modificare.
     Calorie/proteine restano dentro la card, visibili da aperta. */""}<div class="card ck-oggi" data-checkin-data="${checkinSalvatoOggi ? oggiIso : ""}"><button type="button" class="ck-riga" data-checkin-apri aria-expanded="false"><span class="ck-testi"><span class="ck-titolo" data-checkin-titolo>${checkinSalvatoOggi ? "✓ Check-in di oggi fatto" + (DATI.checkinOra ? " · " + DATI.checkinOra : "") : "Fai il check-in di oggi"}</span><span class="ck-sub" data-checkin-sub>${checkinSalvatoOggi ? "" : DATI.checkinUltimoData ? "Ultimo: " + breve(DATI.checkinUltimoData) : ""}</span></span><span class="ck-freccia" aria-hidden="true">›</span></button><div data-checkin-corpo hidden><div class="prog"><i data-checkin-barra style="width:0%"></i></div>
 ${DATI.checkin.map((s) => `<div class="srow"><div class="t">${s.nome}<small>${s.scala}</small></div><div class="sig" data-sig="${s.chiave}" data-scelta>${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="${s.valore === n ? "on" : ""}">${n}</button>`).join("")}</div></div>`).join("")}
 <div class="lr" data-vai="alimentazione"><div><b>Calorie e proteine</b><small>Inserimento manuale, se vuoi</small></div><span class="ar">›</span></div>
 <button class="btn" data-checkin-salva disabled aria-disabled="true">${checkinSalvatoOggi ? "✓ Salvato" : "💾 Salva le spunte di oggi"}</button>
 <div class="sub" data-checkin-stato role="status">${checkinSalvatoOggi ? "Check-in di oggi salvato." : "Tocca almeno un segnale."}</div></div></div>
<div class="card soft"><div class="ch"><h3>Il tuo allenamento</h3><span class="pill ok">Programma pronto</span></div>
 <div class="ch"><span class="sub">Mesociclo</span><span class="pill">Sett. ${al.settimana} / ${al.settimane}</span></div>
 <div class="dots">${[1, 2, 3, 4, 5, 6, 7].map((n) => `<div><i class="${n == al.settimana ? "now" : ""}">${n}</i>${n == al.settimana ? "SEI QUI" : "S" + n}</div>`).join("")}<div><i style="border-color:#ffb8dc">🏆</i>Picco</div></div>
 ${(() => { const r = ripresaAllenamento(); return r ? `<button class="btn" data-vai="${r.vista}">▶ Riprendi allenamento</button>` : `<button class="btn" data-vai="live" data-avvia-workout="1">▶ Inizia l'allenamento</button>`; })()}</div>
${cartaCiclo()}
<div class="metrics"><div class="metric"><label>Peso attuale</label><b data-dashboard-peso style="color:var(--lav)">${pesoDashboard == null ? "—" : String(pesoDashboard).replace(".", ",") + " kg"}</b></div><div class="metric"><label>🏋 Allenamenti</label><b data-dashboard-allenamenti>${allenamenti.fatte == null ? "—" : allenamenti.fatte}<em> / ${allenamenti.totale}</em></b></div><div class="metric"><label>Kcal target</label><b>${m ? m.kcal : "—"}</b></div><div class="metric"><label>Settimana</label><b>${al.settimana} / ${al.settimane}</b></div></div>
${composizioneCard()}
${cartaTrend()}
${cartaMacro()}
<div class="card"><div class="ch"><h3>🚶 Passi giornalieri</h3><span class="pill">${DATI.passi && DATI.passi.reale ? "Media " + DATI.passi.media : "—"}</span></div><div class="f2"><input type="date" id="passiData" class="in" style="flex:2" aria-label="Data dei passi"><input type="text" inputmode="numeric" class="in" id="passiVal" style="flex:1.2" placeholder="Passi" aria-label="Passi del giorno" value="${DATI.passi && DATI.passi.oggi != null ? DATI.passi.oggi : ""}"><button type="button" class="in" style="flex:0 0 44px;background:linear-gradient(135deg,#FF4FA3,#A855F7);color:#190c1c;justify-content:center;cursor:pointer;font-family:inherit" data-dettagli="passi" aria-label="Salva passi">💾</button></div><div class="sub" data-dettagli-stato="passi" role="status">${DATI.passi && DATI.passi.reale ? "Ultimo: " + DATI.passi.ultimoTesto + " · dal telefono o Garmin, arriva al PC." : "Scrivi i passi o lascia fare al Garmin (Altro › Salute): si salvano e arrivano al PC."}</div>${DATI.passi && DATI.passi.reale ? graficoPassi() : VUOTO((DATI.motivi || {}).passi)}</div>
<div class="card"><h3 style="font-size:16px">😴 Sonno &amp; Recupero</h3><div class="sub">Tutto facoltativo: le ore del Garmin arrivano da sole (Altro › Salute e Garmin), qui le correggi o le scrivi a mano.${DATI.salute && DATI.salute.oreSonno != null ? " Ultimo sonno: " + String(DATI.salute.oreSonno).replace(".", ",") + " h" + (DATI.salute.sonnoData ? " · " + breve(DATI.salute.sonnoData) : "") + "." : ""}${DATI.salute && DATI.salute.battitoRiposo != null ? " Battito a riposo: " + DATI.salute.battitoRiposo + " bpm." : ""}</div><div class="f2"><div><div class="sub" style="margin-bottom:4px;font-weight:700">Data</div><input type="date" id="sonnoData" class="in" aria-label="Data del sonno"></div><div><div class="sub" style="margin-bottom:4px;font-weight:700">Ore sonno</div><input type="text" inputmode="decimal" class="in" id="sonnoOre" placeholder="es. 7,5" aria-label="Ore di sonno di oggi" value="${DATI.salute && DATI.salute.oreSonno != null ? String(DATI.salute.oreSonno).replace(".", ",") : ""}"></div></div><div class="q5" id="sonnoVolti" data-scelta>${[[1, "😫", "Pessima"], [2, "😔", "Scarsa"], [3, "😐", "OK"], [4, "😊", "Buona"], [5, "😴", "Ottima"]].map((v) => `<div data-sonno="${v[0]}" class="${DATI.salute && DATI.salute.qualitaSonno === v[0] ? "on" : ""}"><span>${v[1]}</span>${v[2]}</div>`).join("")}</div><button class="btn" data-dettagli="sonno">💾 Salva sonno e recupero</button><div class="sub" data-dettagli-stato="sonno" role="status"></div></div>
<div class="foot">I dati non compilati restano «non registrati».</div>`;
}

/* ============================================================================
   2 · WORKOUT · SCHEDE
   ============================================================================ */
/* Passo 72 — la cella si riempie per la SETTIMANA fatta, non per il numero di
 * sedute. Piena: la settimana è in settimaneFatte (e non è quella in corso).
 * In corso: è la settimana pubblicata dal PC. Saltata la 3, la 3 resta vuota.
 * Senza settimaneFatte si torna al conteggio di prima e l'avviso lo dice. */
function classeCella(i, l, attiva, settimana) {
  const fatte = Array.isArray(l.settimaneFatte) ? l.settimaneFatte : null;
  /* La settimana in corso è una sola, ed è quella della scheda attiva. */
  const inCorso = l.codice === attiva && i === settimana;
  if (!fatte) return inCorso ? "n" : ""; /* mai conteggi d'esempio */
  /* Fatta = viola, anche se è la settimana in corso: il rosa acceso resta
   * solo per la scheda da fare oggi e non ancora registrata. */
  if (fatte.indexOf(i) >= 0) return "d";
  if (inCorso) return "n";
  return "";
}
const legendaProgresso = () => '<div class="pg-legenda" aria-label="Legenda progresso">' +
  '<span><i class="fatta"></i>Fatta</span>' +
  '<span><i class="oggi"></i>Da fare oggi</span>' +
  '<span><i class="future"></i>Ancora da fare</span></div>';
const avvisoGriglia = () => DATI.grigliaAvviso
  ? '<div class="sub" data-griglia-avviso style="font-size:10px;color:#ffb454;margin-top:6px">' + (DATI.grigliaAvvisoTesto || "griglia non aggiornata: ripubblica dal PC") + '</div>'
  : "";
const pgRow = (l) => `<b>${l.codice}</b>${[1, 2, 3, 4, 5, 6, 7, 8].map((i) => `<i class="${classeCella(i, l, DATI.allenamento.scheda, DATI.allenamento.settimana).trim()}" data-settimana="${i}">S${i}</i>`).join("")}<span>${l.ultima}</span>`;

/* Passo 78 — i tasti delle schede. Si accendono solo per le schede che il PC
 * ha pubblicato; la consigliata resta evidenziata come sempre, quella che stai
 * facendo adesso porta `data-scelta-ora`. Senza `schede` (PC vecchio) i tasti
 * restano esattamente come prima. */
function tastiSchede() {
  const S = window.BD_SESSIONE;
  const presenti = S && typeof S.schede === "function" ? S.schede() : [];
  const codici = ["A", "B", "C", "D"];
  if (!presenti.length) {
    /* Passo 78c — prima erano div senza aggancio: il tocco non faceva niente e
     * non lo diceva. Adesso rispondono e spiegano perché sono ferme. */
    return codici.map((c) => `<div class="off" data-scheda-tasto="${c}" data-abilitato="0" aria-disabled="true" style="opacity:.4">Scheda ${c}<i></i></div>`).join("") +
      '<div data-scheda-avviso style="flex-basis:100%;font-size:11px;color:#ffb454;margin-top:6px">le schede del programma non sono ancora arrivate' +
      (DATI.motivoSchede ? ": " + DATI.motivoSchede : "") +
      ' — la pubblicazione dal PC è automatica: torna qui tra poco, le schede arrivano da sole</div>';
  }
  const consigliata = S && typeof S.consigliata === "function" ? S.consigliata() : "";
  const ora = S && typeof S.scheda === "function" ? S.scheda() : "";
  return codici.map((c) => {
    const cE = presenti.indexOf(c) >= 0;
    /* Passo 79e — rosa **solo** la scheda che stai facendo; quella consigliata
     * porta solo la stellina, altrimenti sembra «bloccata» sulla A. */
    const riga = DATI.progresso.filter((r) => r.codice === c)[0];
    const fatta = !!(riga && Array.isArray(riga.settimaneFatte) &&
      riga.settimaneFatte.indexOf(DATI.allenamento.settimana) >= 0);
    const oggi = c === consigliata && !fatta;
    const classi = [c === ora ? "on sel" : "", fatta ? "fatta" : "", oggi ? "oggi" : "", cE ? "" : "off"].filter(Boolean).join(" ");
    return '<div class="' + classi + '" data-scheda-tasto="' + c + '" data-abilitato="' + (cE ? "1" : "0") + '"' +
      (cE ? "" : ' aria-disabled="true" style="opacity:.35"') +
      (c === ora ? ' data-scelta-ora="1"' : "") + '>' + (fatta ? "✓ " : oggi ? "● " : "") + 'Scheda ' + c +
      (oggi ? ' <small style="font-size:10px">oggi</small>' : "") + '<i></i></div>';
  }).join("");
}

/* La riga sotto i tasti: se stai facendo una scheda diversa da quella
 * consigliata lo dice, senza cambiare niente sul PC. */
function avvisoScelta() {
  const S = window.BD_SESSIONE;
  if (!S || typeof S.schede !== "function" || !S.schede().length) return "";
  const ora = S.scheda();
  const cons = S.consigliata();
  if (!ora || !cons || ora === cons) return "";
  return "stai allenando la " + ora + " · la consigliata è la " + cons;
}

/* Il tocco su un tasto-scheda: cambia solo quello che stai facendo adesso. */
function agganciaSchede() {
  const piazza = document.querySelector("[data-scelta-schede]");
  if (!piazza || piazza.dataset.pronto === "1") return;
  piazza.dataset.pronto = "1";
  piazza.addEventListener("click", (ev) => {
    const tasto = ev.target && ev.target.closest ? ev.target.closest("[data-scheda-tasto]") : null;
    if (!tasto) return;
    const S = window.BD_SESSIONE;
    if (!S || typeof S.scegli !== "function" || !S.schede().length) return;
    const cod = String(tasto.getAttribute("data-scheda-tasto") || "");
    const esito = S.scegli(cod);
    const avviso = document.querySelector("[data-scheda-avviso]");
    if (!esito.ok) {
      if (avviso) avviso.textContent = esito.motivo;
      return;
    }
    DATI.allenamento.scheda = esito.scheda;
    if (avviso) avviso.textContent = esito.scheda === S.consigliata() ? "" : "stai allenando la " + esito.scheda + " · la consigliata è la " + S.consigliata();
    vai("workout", false);
  });
}

/* Lettura delle schede pubblicate: serve ai tasti, non alla Live.
 * Fase 2 — prima era una lettura sola e definitiva: se il PC non aveva
 * ancora pubblicato (o la rete cadeva), i tasti restavano spenti per
 * tutta la sessione anche dopo la pubblicazione. Ora si riprova a ogni
 * ritorno su Workout finché le schede non arrivano, e il motivo vero
 * (vuoto o errore) si mostra sotto i tasti invece di tacere. */
let schedeInCorso = false;
let ultimaLetturaSchede = 0;
function caricaSchede(forza) {
  if (!forza && Date.now() - ultimaLetturaSchede < 10000) return Promise.resolve({ stato: "freno" });
  ultimaLetturaSchede = Date.now();
  /* Niente blocco permanente dopo la prima lettura: se il PC ripubblica
   * (programma nuovo, codice lungo) mentre l'app resta aperta, al ritorno
   * su Workout si rilegge. Prima le schede vecchie restavano per tutta la
   * sessione anche dopo la ripubblicazione. */
  if (schedeInCorso) return Promise.resolve({ stato: "in-corso" });
  return new Promise((risolvi) => {
  let giri = 0;
  const attesa = setInterval(() => {
    giri += 1;
    const P = window.BD_PRESCRIZIONE;
    const S = window.BD_SESSIONE;
    if (P && typeof P.schedePubblicate === "function" && S && typeof S.imposta === "function") {
      clearInterval(attesa);
      schedeInCorso = true;
      P.schedePubblicate({ sdk: window.firebase, config: window.BD_B, finestra: window })
        .then((esito) => {
          schedeInCorso = false;
          if (!esito || esito.stato !== "letto" || !(esito.schede || []).length) {
            DATI.motivoSchede = (esito && esito.motivo)
              || (esito && esito.stato === "letto" ? "il PC ha pubblicato i numeri ma nessuna scheda" : "lettura non riuscita");
            if (vista === "workout") vai("workout", false);
            risolvi(esito || { stato: "errore" });
            return;
          }
          DATI.motivoSchede = null;
          DATI.sincronizzato = true;
          if (esito.fonte) DATI.fontePubblicazione = esito.fonte;
          if (esito.programma && esito.programma.nome) DATI.programma = esito.programma;
          if (typeof esito.messaggioAtleta === "string") DATI.messaggioAtleta = esito.messaggioAtleta;
          if (esito.pubblicatoIl) DATI.pubblicatoIl = esito.pubblicatoIl;
          if (esito.diagnostica) DATI.diagnosticaPubblicazione = esito.diagnostica;
          S.imposta(esito);
          aggiornaSchedaProssima();
          if (vista === "workout") vai("workout", false);
          risolvi(esito);
        })
        .catch((e) => {
          schedeInCorso = false;
          DATI.motivoSchede = "lettura non riuscita: " + ((e && e.message) || "riprova tra poco");
          if (vista === "workout") vai("workout", false);
          risolvi({ stato: "errore", motivo: DATI.motivoSchede });
        });
    } else if (giri > 40) { clearInterval(attesa); risolvi({ stato: "errore", motivo: "modulo schede non pronto" }); }
  }, 100);
  });
}

/* v2.41 — la scheda prossima dall'ultima fatta (Alice: «il telefono deve
 * rendersi conto di qual è stata l'ultima scheda che ho fatto»). Vince sulla
 * scheda pubblicata dal PC se il Logbook dice altro: la settimana si apre
 * con la A, ma dopo la A tocca alla B anche di lunedì. Un workout già
 * iniziato non si sposta sotto le mani. */
function aggiornaSchedaProssima() {
  const M = window.BD_SCHEDA_PROSSIMA;
  if (!M || typeof M.prossimaScheda !== "function") return null;
  if (!Array.isArray(DATI.sedute) || DATI.esempio) return null;
  const S = window.BD_SESSIONE;
  const presenti = S && typeof S.schede === "function" ? S.schede() : [];
  const esito = M.prossimaScheda({
    sedute: DATI.sedute,
    schede: presenti.length ? presenti : ["A", "B", "C", "D"],
    programma: DATI.programma || null,
    settimane: DATI.allenamento && DATI.allenamento.settimane,
    oggi: oggiISO()
  });
  if (!esito || !esito.scheda) return null;
  DATI.schedaProssima = esito;
  const manuale = S && typeof S.sceltaManuale === "function" ? S.sceltaManuale() : "";
  if (!stato.workoutIniziato) {
    if (S && typeof S.impostaConsigliata === "function") S.impostaConsigliata(esito.scheda);
  }
  if (!stato.workoutIniziato && !manuale) {
    DATI.allenamento.scheda = esito.scheda;
    /* 28/12/2026 — anche la settimana viene dalla sequenza: dopo C S2
     * tocca D S2, non D S3 dal calendario. Senza settimana leggibile
     * resta quella pubblicata, nessuna inventata. */
    if (Number.isInteger(esito.settimana) && esito.settimana >= 1) {
      DATI.allenamento.settimana = esito.settimana;
      DATI.progresso.forEach((l) => { l.corrente = esito.settimana; });
    }
  }
  return esito;
}
function testoSchedaProssima() {
  const p = DATI.schedaProssima;
  if (!p || !p.scheda) return "";
  if (!p.ultima) return '<div class="sub" data-scheda-prossima>Si parte dalla scheda ' + p.scheda + ': nessuna seduta di questo programma ancora.</div>';
  return '<div class="sub" data-scheda-prossima>Ultima fatta: scheda ' + p.ultima.codice + ' · ' + breve(p.ultima.giornoISO) + ' → oggi tocca alla <b>' + p.scheda + '</b></div>';
}

function workout() {
  const al = DATI.allenamento;
  return `
<div class="tabs"><div class="on">Schede</div><div data-vai="logbook">Logbook</div></div>
${strip("idle", `Scheda ${al.scheda}, settimana ${al.settimana}: ti seguo io! 💪`)}
<div class="greet"><h1 style="font-size:24px">Workout</h1></div>
<div class="card"><div class="hd" style="padding:0">Progresso</div><div style="display:flex;flex-direction:column;gap:5px">
 ${DATI.progresso.map((l) => `<div class="pg">${pgRow(l)}</div>`).join("")}</div>
 ${legendaProgresso()}${avvisoGriglia()}
 ${testoSchedaProssima()}
 <div class="sub" style="color:var(--green)">✓ Sei già sulla scheda/settimana consigliata (Scheda ${al.scheda} · S${al.settimana})</div></div>
<div class="chips" data-scelta data-scelta-schede>${tastiSchede()}</div>
<div class="sub" data-scheda-avviso>${avvisoScelta()}</div>

<div class="weeks" aria-label="Settimana del programma">${[1, 2, 3, 4, 5, 6, 7, 8].map((n) => `<div class="${n == al.settimana ? "on" : ""}">S${n}</div>`).join("")}</div>
<div class="card" data-anteprima-oggi role="button" tabindex="0" aria-label="Anteprima esercizi scheda di oggi" style="cursor:pointer"><div class="ch"><b style="font-size:15px">Oggi · Scheda ${al.scheda} ›</b>${DATI.programma && DATI.programma.nome ? `<span class="pill">${DATI.programma.nome}</span>` : ""}<span class="pill ok">${al.completati} / ${al.esercizi} esercizi</span></div><div class="prog"><i style="width:0"></i></div><div class="sub">Tocca la card per vedere gli esercizi di oggi 👀 · Inizia: completa il primo esercizio</div>${(() => { const r = ripresaAllenamento(); return r ? `<button class="btn" data-vai="${r.vista}">▶ Riprendi allenamento</button>` : `<button class="btn" data-vai="live" data-avvia-workout="1">▶ Avvia workout · esercizio 1 / ${al.esercizi}</button>`; })()}</div>
<div class="card"><div class="tg"><div><b style="font-size:13px">🌟 Tieni lo schermo acceso</b><div class="sub" data-schermo-acceso-stato>Durante l'allenamento, mentre l'app è aperta</div></div><div class="sw" data-schermo-acceso role="switch" aria-checked="false" aria-label="Tieni lo schermo acceso"></div></div></div>`;
}

/* ============================================================================
   3 · WORKOUT · LIVE (ESERCIZIO) — il contatore segue la freccia ›
   ============================================================================ */
function live() {
  return `
${strip("focus", "La scheda dice cosa fare: tu segni quello che fai")}
<div data-live-scheda><div class="card"><div class="ch"><b style="font-size:15px">🏋️ esercizio</b><span class="pill">…</span></div><div class="sub">leggo la scheda del PC…</div></div><div class="card"><b style="font-size:16px">Segna quello che fai</b><div class="sub">le serie arrivano dalla scheda…</div></div></div>
<button class="btn" data-vai="recupero">✓ Completa esercizio</button>
<div class="row"><button class="btn" style="background:linear-gradient(90deg,#ff4fa3,#a855f7)" data-salva="metronomo">▶ Metronomo TUT</button><button class="btn sec" data-vai="recupero">⏱ Timer recupero</button></div>
<button class="btn sec" data-storico-esercizio>📈 Storico esercizio</button>
<button class="btn out" style="border-color:#ffb454;color:#ffb454" data-salva="condividi allenamento">📷 Condividi allenamento</button>`;
}

/* ============================================================================
   4 · TIMER RECUPERO
   ============================================================================ */
const recupero = () => {
  /* Passo 77 — il recupero vero: timer, lo stesso esercizio con i suoi valori,
   * nota, «+ Serie» e «Sostituisci». Lo disegna mobile/sessione.js; se il
   * modulo non è ancora arrivato, la schermata resta questa e si riempie. */
  const S = window.BD_SESSIONE;
  const dentro = S && typeof S.htmlRecupero === "function"
    ? S.htmlRecupero()
    : '<div class="card"><div class="sub">preparo il recupero…</div></div>';
  return `
${strip("focus", "Respira: il timer dice quando si riparte.")}
<div data-recupero>${dentro}</div>`;
};

/* ============================================================================
   5 · SALVA ALLENAMENTO (in coda)
   ============================================================================ */
/* v2.100 — prima di salvare: se nella scheda c'è un esercizio senza nessuna
 * serie scritta, la schermata «Salva» lo dice e offre il tasto per tornarci
 * («capita che mi scordi un esercizio e non mi va di saltarlo»). */
function eserciziSenzaSerie() {
  const S = window.BD_SESSIONE;
  try {
    const snap = S && typeof S.snapshot === "function" ? S.snapshot() : null;
    if (!snap || snap.libero) return [];
    const esercizi = Array.isArray(snap.esercizi) ? snap.esercizi : [];
    return esercizi.filter((e) => {
      const righe = Array.isArray(e.righe) ? e.righe : [];
      return !righe.some((r) => String((r && r.kg) || "").trim() !== "" || String((r && r.rip) || "").trim() !== "" || String((r && r.rpe) || "").trim() !== "" || String((r && r.rir) || "").trim() !== "" || !!(r && r.fatto));
    }).map((e) => ({ indice: Number(e.indice) || 0, nome: String(e.nome || "") }));
  } catch (e) { return []; }
}
function avvisoEserciziMancanti() {
  const mancanti = eserciziSenzaSerie().filter((m) => m.indice > 0);
  if (!mancanti.length) return "";
  const elenco = mancanti.map((m) => "l'esercizio " + m.indice + " · " + escHtml(m.nome)).join(", ");
  return `<div class="card" data-salva-mancante><div class="ch"><b style="font-size:14px">Manca ${elenco}</b></div>
<div class="sub">Senza nessuna serie scritta. Se l'hai fatto, torna lì; altrimenti salta pure e salva.</div>
${mancanti.map((m) => `<button type="button" class="btn sec" data-vai-esercizio="${m.indice}">← Torna all'esercizio ${m.indice} · ${escHtml(m.nome)}</button>`).join("")}</div>`;
}
const salva = () => `
${strip("happy", "Quasi fatta! Salva e dimmi com'è andata.")}
${avvisoEserciziMancanti()}
<div class="row"><button class="btn" style="background:linear-gradient(90deg,#ff4fa3,#a855f7)" data-salva="metronomo">▶ Metronomo TUT</button><button class="btn sec" data-salva="timer recupero">⏱ Timer recupero</button></div>
<button class="btn sec" data-storico-esercizio>📈 Storico esercizio</button>
<div class="hd"><span>In coda (1 esercizio)</span></div>
<div class="card" style="flex-direction:row;align-items:center;gap:10px;padding:12px"><span class="pill pink" style="padding:4px 8px">${DATI.allenamento.scheda}</span><b style="font-size:13px;flex:1">${DATI.allenamento.esercizio}</b><span style="color:#ff6b8a;font-weight:800">✕</span></div>
<div class="card"><b style="font-size:13px">📅 Quando hai fatto questo allenamento?</b><input type="datetime-local" class="in" id="allQuando" aria-label="Data e ora dell'allenamento"><div class="sub">Se lo stai compilando in ritardo, correggi data e ora reali dell'allenamento.</div></div>
<button class="btn" data-seduta-salva data-seduta-dopo="feedback">Salva allenamento (1 esercizio)</button><div class="sub" data-seduta-stato style="text-align:center">La seduta va nel cloud appena tocchi: scheda ${DATI.allenamento.scheda}, settimana ${DATI.allenamento.settimana}, data di oggi.</div>
<div class="sub" style="text-align:center">I dati in coda restano anche se chiudi l'app</div>
<button class="btn out" style="border-color:#ffb454;color:#ffb454" data-salva="condividi allenamento">📷 Condividi allenamento</button>`;

/* ============================================================================
   6 · «COM'È ANDATA?» — la finestra sopra la scheda (come nella tavola)
   ============================================================================ */
const bgDone = () => `
<div class="tabs"><div class="on">Schede</div><div data-vai="logbook">Logbook</div></div><div class="greet"><h1 style="font-size:24px">Workout</h1></div><div class="card"><div class="hd" style="padding:0">Progresso</div>${DATI.progresso.map((l) => `<div class="pg">${pgRow(l)}</div>`).join("")}${legendaProgresso()}${avvisoGriglia()}</div><div class="chips" data-scelta data-scelta-schede>${tastiSchede()}</div>`;

const feedback = () => bgDone();
const stratiFeedback = () => { const pend = feedbackPendente(); const valori = (pend && pend.valori) || {}; const oraDi = (iso, segna) => { const d = iso ? new Date(iso) : null; return d && !isNaN(d.getTime()) ? segna + " " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0") : segna; }; return `<div class="mo mo-feedback"><div class="modal modal-feedback"><div class="feedback-corpo"><h3>Com'è andata?</h3><div class="sub" style="margin-top:-8px">Feedback facoltativo · puoi saltare.</div>
${[["pump", "💪 Pump", "congestione muscolare", 5], ["fatica", "😮‍💨 Fatica", "sforzo percepito", 5], ["dolore", "🦴 Dolore articolare", "1 = nessuno · 5 = forte", 5], ["energia", "⚡ Energia", "1 = svuotata · 5 = carica", 5], ["rpe", "🏋️ RPE della seduta", "1 = leggerissimo · 10 = al limite", 10]].map((r) => `<div><b style="font-size:12px">${r[1]}</b> <span class="sub">· ${r[2]}</span></div><div class="rate" data-rate="${r[0]}" data-scelta>${Array.from({ length: r[3] }, (_, i) => `<div class="${Number(valori[r[0]]) === i + 1 ? "on" : ""}">${i + 1}</div>`).join("")}</div>`).join("")}
<div><b style="font-size:12px">⏱ Durata della seduta</b> <span class="sub">· inizio e fine, la durata la calcolo io</span></div><div class="row" style="gap:8px"><button class="btn sec" style="flex:1" data-orario-seduta="inizio">${oraDi(pend && pend.inizio, "▶ Inizio")}</button><button class="btn sec" style="flex:1" data-orario-seduta="fine">${oraDi(pend && pend.fine, "■ Fine")}</button></div>
<div><b style="font-size:12px">📝 Serie non completate / note</b> <span class="sub">· opzionale</span></div><textarea class="ta" id="fbNota" placeholder="Es: Panca — saltata ultima serie per stanchezza">${escHtml((pend && pend.nota) || "")}</textarea>
<div class="sub" data-feedback-stato role="status"></div></div><div class="row feedback-azioni"><button class="btn sec" data-feedback-salta>Salta</button><button class="btn" style="flex:1.6" data-feedback-invia>Invia feedback</button></div></div></div>`; };

/* ============================================================================
   7 · FINE ALLENAMENTO
   ============================================================================ */
const confetti = Array.from({ length: 26 }, (_, i) => `<i style="left:${(i * 37) % 100}%;top:${(i * 53) % 36}%;background:${["#ff4fa3", "#a855f7", "#ffd166", "#7be0a8", "#8fd3ff"][i % 5]};transform:rotate(${i * 41}deg)"></i>`).join("");
/* Passo 79g — la fine dell'allenamento dice solo cose vere: quanti esercizi
 * hanno almeno una serie scritta, quante serie in tutto. Niente «nuovo record
 * +9 kg» (era testo del mockup) e niente esercizi «mancanti» inventati. */
function contoScritto() {
  const S = window.BD_SESSIONE;
  try {
    const snap = S && typeof S.snapshot === "function" ? S.snapshot() : null;
    const esercizi = (snap && Array.isArray(snap.esercizi)) ? snap.esercizi : [];
    const conSerie = esercizi.filter((e) => Array.isArray(e.righe) && e.righe.some((r) => String(r.kg || "").trim() !== "" || String(r.rip || "").trim() !== "")).length;
    const serie = esercizi.reduce((n, e) => n + (Array.isArray(e.righe) ? e.righe.filter((r) => String(r.kg || "").trim() !== "" || String(r.rip || "").trim() !== "").length : 0), 0);
    return { totale: esercizi.length, conSerie, serie };
  } catch (e) { return { totale: 0, conSerie: 0, serie: 0 }; }
}
const stratiFine = () => {
  const c = contoScritto();
  const riga = c.totale
    ? `${c.conSerie} esercizi su ${c.totale} con almeno una serie · ${c.serie} ${c.serie === 1 ? "serie scritta" : "serie scritte"}`
    : "Nessuna serie scritta: la seduta si salva comunque, ma resta vuota.";
  return `<div class="mo"><div class="modal cele" style="position:relative;padding-top:20px"><div class="conf">${confetti}</div><div class="bot">${bot("cele")}</div><h3 style="font-size:20px;color:var(--text)">Hai terminato l'allenamento!</h3><div class="sub" style="font-size:13px">Ottimo lavoro, ${DATI.atleta.nome} 💪</div><div class="bubble" style="max-width:none;align-self:center;margin:2px 0;font-size:12px">${riga}</div><div class="sub" data-garmin-auto-stato role="status" style="font-size:12px">⌚ ${(window.BD_HEALTH_CONNECT && window.BD_HEALTH_CONNECT.statoImportAutomatico) ? window.BD_HEALTH_CONNECT.statoImportAutomatico() : "Import Garmin automatico in corso…"}</div><button class="btn" style="width:60%" data-vai="workout">Chiudi</button></div></div>`;
};

/* ============================================================================
   8 · WORKOUT · LOGBOOK
   ============================================================================ */
const logbook = () => {
  const meta = DATI.logbookMeta || {};
  const totale = DATI.esempio ? DATI.sedute.length : (meta.totale != null ? meta.totale : DATI.sedute.length);
  const sottotitolo = DATI.esempio
    ? "Dati d'esempio."
    : DATI.sedute.length
      ? totale + (totale === 1 ? " seduta" : " sedute") + ", dalla più recente" + (meta.troncato ? " · mostro le ultime " + DATI.sedute.length : "") + "."
      : "Nessuna seduta.";
  const righe = DATI.sedute.length ? DATI.sedute.map((s, i) => `<div class="lg" data-dettaglio-seduta="${i}" role="button" tabindex="0" aria-label="Dettaglio ${s.titolo}"><div class="dt"><b>${s.giorno}</b><small>${s.mese}${s.anno ? " " + s.anno : ""}</small></div><div class="mid"><b>${s.titolo}</b><div class="sub" style="font-size:11px;color:var(--pink,#ff8fc0)">📋 ${String(s.programmaNome || "Programma non registrato").replace(/</g,"&lt;")}</div><div class="tags">${(s.tags || [s.esercizi, "⏱ " + s.durata]).filter(Boolean).map((t) => `<span>${t}</span>`).join("")}</div></div>${DATI.esempio ? "" : `<button type="button" class="trash" style="width:44px;height:44px;flex:none" data-modifica-seduta="${i}" aria-label="Modifica seduta ${s.titolo}" title="Modifica seduta">${sv(I.pencil)}</button><button type="button" class="trash" style="width:44px;height:44px;flex:none" data-cancella-seduta="${i}" aria-label="Cancella seduta ${s.titolo}" title="Cancella seduta">${sv(I.trash)}</button>`}</div>`).join("")
    : `<div class="card"><div class="sub">Nessuna seduta.</div></div>`;
  return `
<div class="tabs"><div data-vai="workout">Schede</div><div class="on">Logbook</div></div>
${fascia()}
${strip("idle", sottotitolo)}
<div class="greet"><div><div class="eyebrow">${DATI.esempio ? "Esempio" : totale + " sedute"}</div><h1 style="font-size:24px">Logbook</h1></div></div>
${DATI.ultimaCancellata ? `<div class="card" style="flex-direction:row;align-items:center;gap:10px"><div class="sub" style="flex:1">Seduta cancellata. Pentita?</div><button type="button" class="btn sec" style="width:auto" data-annulla-cancellazione>↩ Annulla cancellazione</button></div>` : ""}
${righe}`;
};

/* ============================================================================
   9 · ALIMENTAZIONE — le sei voci del «dopo mangiato»
   ============================================================================ */
/* Le stesse sei voci che stavano nel vecchio check-in settimanale e nella
 * schermata «Dopo mangiato»: ora la domanda vive qui, una per ritmo. */
const VOCI_DOPO = [
  ["fame", "Quanta fame hai avuto?", "1 = mai fame · 10 = sempre affamata"],
  ["voglie", "Voglie (dolce / salato)", "1 = nessuna voglia · 10 = voglie fortissime"],
  ["pensiero_cibo", "Quanto pensi al cibo?", "1 = quasi mai · 10 = tutto il giorno"],
  ["gonfiore", "Gonfiore addominale", "1 = pancia piatta · 10 = gonfia sempre"],
  ["pesantezza", "Pesantezza dopo i pasti", "1 = leggera · 10 = sempre appesantita"],
  ["difficolta_pasti", "Difficoltà a finire i pasti", "1 = finisco con facilità · 10 = faccio fatica"]
];

const dopoMangiatoCard = () => {
  /* v2.88 (Alice, 29/12/2026) — «anche se lo compilo, rimane comunque
   * aperto». Il questionario si compila UNA VOLTA AL GIORNO: appena salvato
   * la card mostra le risposte di oggi e il tasto sparisce («compilato ✓ ·
   * torna domani»). Domani, con la data nuova, il questionario si riapre. */
  const fatto = DATI.nutrizioneOggi && DATI.nutrizioneOggi.data === oggiISO() ? DATI.nutrizioneOggi : null;
  if (fatto) {
    const risposte = VOCI_DOPO.filter((r) => fatto[r[0]] != null)
      .map((r) => `<div class="mac"><div class="l"><b>${r[1]}</b><span>${fatto[r[0]]} / 10</span></div></div>`).join("");
    return `<div class="card" data-dopo-mangiato data-dopo-mangiato-compilato><div class="ch"><div><h3>Come ti senti dopo mangiato</h3><div class="sub">Risposta di oggi salvata</div></div><span class="pill ok">compilato ✓</span></div>
 <div class="sub">Hai già risposto oggi: si compila <b>una volta al giorno</b>. <b>Torna domani</b> per la prossima.</div>
 ${risposte || `<div class="sub">Risposta di oggi salvata (nota).</div>`}
 ${fatto.nota ? `<div class="sub">📝 ${escTesto(String(fatto.nota))}</div>` : ""}
 <div class="sub" data-dopo-mangiato-stato role="status">Compilato oggi · torna domani 🤍</div></div>`;
  }
  return `
<div class="card" data-dopo-mangiato><div class="ch"><div><h3>Come ti senti dopo mangiato</h3><div class="sub">Fame, voglie, gonfiore, pesantezza… 30 secondi</div></div><span class="pill">oggi</span></div>
 <div class="hd" style="padding:0;color:#ffb454">🍽 Nutrizione · scala 1-10</div>
 ${VOCI_DOPO.map((r) => `<div><b style="font-size:12px">${r[1]}</b> <span class="sub">· ${r[2]}</span></div><div class="sig fless" data-qm="${r[0]}" data-scelta>${Array.from({ length: 10 }, (_, i) => `<button type="button">${i + 1}</button>`).join("")}</div>`).join("")}
 <div class="fld"><label>Nota libera (opzionale)</label><textarea class="ta2" id="qmNota" placeholder="Cosa hai mangiato, come ti sei sentita…"></textarea></div>
 <button class="btn" data-dettagli="nutrizione">💾 Salva come ti sei sentita</button>
 <div class="sub" data-dettagli-stato="nutrizione" role="status"></div></div>`;
};

/* v2.21 — Alimentazione collegata: kcal/macro mangiate, pasti e target si
 * scrivono qui e si salvano davvero (dettagli.alimentazione, stesso giorno
 * con merge); il PC li mostra e li ripubblica. Integratori: elenco e
 * spunte veri, niente esempi. */
/* v2.25 — le tre fasi ESATTE della tab PC «Reset / Bulk / Cut»: stessi
 * nomi e stesse descrizioni del PC, nessuna fase inventata. */
/* v2.102 — quinta e sesta voce: la quota in pillola e la frase corta della
 * card (Alice, 30/12: la card Fase prende i colori del Pre-workout). */
const FASI_ALIM = [
  ["cut", "Cut", "dimagrimento", "−20% sul TDEE: il taglio che si tiene per settimane senza crollare.", "−20% sul TDEE", "Il taglio che si tiene per settimane senza crollare."],
  ["bulk", "Bulk", "crescita", "+10% sul TDEE: quanto basta a salire senza portarsi dietro troppa ciccia.", "+10% sul TDEE", "Quanto basta a salire senza portarsi dietro troppa ciccia."],
  ["refeed", "Refeed", "ricarica", "Giorno di ricarica: più carboidrati per un giorno, poi si rientra nel piano.", "ricarica · 0% sul TDEE", "Più carboidrati per un giorno, poi si rientra nel piano."],
  ["mini-cut", "Mini cut", "taglio breve", "Taglio breve e deciso: poche settimane, poi si torna indietro.", "−25% sul TDEE", "Poche settimane, poi si torna indietro."],
  ["mant", "Mantenimento", "mantenimento", "Il fabbisogno: quello che mangi quando non vuoi muoverti di peso.", "il fabbisogno", "Quello che mangi quando non vuoi muoverti di peso."]
];
const PASTI_NOMI = [["Colazione", "🥣"], ["Pranzo", "🍝"], ["Spuntino", "🍎"], ["Cena", "🍽"]];
function rigaIntegratoreSpunta(x, i) {
  const spunte = DATI.integratoriSpunte && Array.isArray(DATI.integratoriSpunte.voci) ? DATI.integratoriSpunte.voci : [];
  const oggi = DATI.integratoriSpunte && DATI.integratoriSpunte.data === oggiISO();
  const voce = oggi ? spunte.filter((v) => v.nome === x.nome)[0] : null;
  const preso = !!(voce && voce.preso);
  return `<div class="sup" data-spunta="${i}" data-int-nome="${escAttr(x.nome)}"><div class="cb ${preso ? "on" : ""}">${preso ? "✓" : ""}</div><div style="flex:1"><b>${escTesto(x.nome)}</b><small>${escTesto([x.dose, x.orario, x.scorta ? "scorta fino al " + x.scorta : ""].filter(Boolean).join(" · "))}</small></div></div>`;
}
function rigaIntegratoreConf(x) {
  return `<div class="srow" data-int-nome="${escAttr(x.nome)}" data-int-dose="${escAttr(x.dose || "")}" data-int-orario="${escAttr(x.orario || "")}" data-int-periodo="${escAttr(x.periodo || "")}" data-int-scorta="${escAttr(x.scorta || "")}" data-int-note="${escAttr(x.note || "")}"><div class="t">${escTesto(x.nome)}<small>${escTesto([x.dose, x.orario, x.periodo].filter(Boolean).join(" · ") + (x.note ? " · " + x.note : ""))}</small></div><button type="button" class="pill pink" data-int-rimuovi aria-label="Togli ${escAttr(x.nome)} dalla lista">✕</button></div>`;
}
/* v2.102 — registro delle fasi (Alice, 30/12/2026): «la data la scrivo io».
 * La data d'inizio la scrive la coach dal PC e arriva qui dentro
 * dettagli.faseAlimentazione (dataInizio + registro): la card Fase la legge
 * e basta, coi colori del Pre-workout. La barretta a 6 segmenti accende una
 * tacca per ogni settimana cominciata (18 giorni = 3, come nel mockup). */
const MESI_LUNGHI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
function dataLungaIt(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
  if (!m) return "—";
  return Number(m[3]) + " " + MESI_LUNGHI[Number(m[2]) - 1] + " " + m[1];
}
function giorniDiCalendario(daIso, aIso) {
  const a = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(daIso || ""));
  const b = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(aIso || ""));
  if (!a || !b) return null;
  return Math.round((Date.UTC(Number(b[1]), Number(b[2]) - 1, Number(b[3])) - Date.UTC(Number(a[1]), Number(a[2]) - 1, Number(a[3]))) / 86400000);
}
function durataGiorniTesto(g) { return g === 0 ? "oggi" : g === 1 ? "1 giorno" : g + " giorni"; }
function durataSettimaneTesto(g) {
  if (g < 7) return "";
  const s = Math.floor(g / 7), r = g % 7;
  const sett = s === 1 ? "1 settimana" : s + " settimane";
  return r ? sett + " e " + (r === 1 ? "1 giorno" : r + " giorni") : sett;
}
function settimaneAccese(g) { return Math.min(6, Math.floor(g / 7) + (g % 7 ? 1 : 0)); }
function cardFaseTelefono(f) {
  const fase = FASI_ALIM.filter((x) => f && x[0] === f.k)[0] || null;
  if (!fase) {
    return `<div class="card" data-fase-telefono><div class="ch"><h3>🔄 Fase</h3><span class="pill">da scegliere</span></div>
 <div class="sub" style="margin-top:8px">Nessuna fase scelta: la sceglie la coach dal PC.</div>
 <div class="sub">La fase si sceglie dal PC, in <b>Reset / Bulk / Cut</b>: qui arriva e si legge, non si tocca.</div></div>`;
  }
  const registro = Array.isArray(f.registro) ? f.registro : [];
  const ultima = registro.length ? registro[registro.length - 1] : null;
  const inizio = (ultima && ultima.inizio) || f.dataInizio || f.data || null;
  const fine = ultima && ultima.fine ? ultima.fine : null;
  let giorni = null;
  if (inizio) {
    giorni = fine
      ? Math.max(0, (giorniDiCalendario(inizio, fine) || 0) + 1)
      : Math.max(0, giorniDiCalendario(inizio, oggiISO()) || 0);
  }
  const quota = fase[4] || "";
  const desc = fase[5] || fase[3];
  const riquadri = inizio && giorni != null
    ? `<div class="fd-griglia">
        <div class="fd-box"><small>${fine ? "Finita il" : "Iniziata il"}</small><b>${dataLungaIt(fine || inizio)}</b></div>
        <div class="fd-box"><small>${fine ? "Durata" : "Da quanto dura"}</small><b>${durataGiorniTesto(giorni)}</b><span>${durataSettimaneTesto(giorni) || "&nbsp;"}</span></div>
      </div>`
    : "";
  const accese = giorni == null ? 0 : settimaneAccese(giorni);
  const barra = `<div class="fd-seg" aria-hidden="true">${[0, 1, 2, 3, 4, 5].map((i) => `<i${i < accese ? ' class="on"' : ""}></i>`).join("")}</div>`;
  return `<div class="card fd-hero" data-fase-telefono>
 <div class="ch"><h3>🔄 Fase</h3><span class="pill">Sei in ${fase[1]} · ${fase[2]}</span></div>
 <div class="fd-fase"><b>${fase[1]}</b><span>${fase[2]}</span><em>${quota}</em></div>
 <div class="sub" style="margin-top:4px">${desc}</div>
 ${riquadri}
 ${barra}
 <div class="sub">La fase si sceglie dal PC, in <b>Reset / Bulk / Cut</b>: qui arriva e si legge, non si tocca. La data d'inizio la scrive la coach nel registro.</div>
</div>`;
}

const alimentazione = () => {
  const a = DATI.alimentazione, m = DATI.macro;
  const q = (v, t) => (v == null || !t ? 0 : Math.min(100, Math.round(v / t * 100)));
  const val = (v) => (v == null ? "" : String(v).replace(".", ","));
  const pastiSalvati = {};
  ((a && a.pasti) || DATI.pasti || []).forEach((x) => { if (x && x.nome) pastiSalvati[x.nome] = x; });
  const barra = (nome, mangiato, target, unita) => `
 <div class="mac"><div class="l"><b>${nome}</b><span>${mangiato == null ? "—" : mangiato} / ${target == null ? "—" : target} ${unita}</span></div><div class="prog"><i style="width:${q(mangiato, target)}%"></i></div></div>`;
  return `
<div class="greet"><div><div class="eyebrow">Oggi</div><h1 style="font-size:24px">Alimentazione</h1></div>${SYNC}</div>
${fascia()}
${strip("happy", "Calorie, macro, integratori: tutto il cibo sta qui 🍽")}
${cardFaseTelefono(DATI.faseAlimentazione)}
<div class="card" data-alim-piano><div class="ch"><h3>🔒 Calorie e macro</h3><span class="pill">Sola lettura · dal PC</span></div>
 <div class="sub">Le scrive la coach dal PC: qui si leggono e non si toccano.</div>
 ${m && (m.kcal != null || m.proteine != null || m.carbo != null || m.grassi != null)
   ? `<div class="mac"><div class="l"><b>Calorie</b><span>${m.kcal != null ? m.kcal + " kcal / giorno" : "—"}</span></div></div>
 <div class="mac"><div class="l"><b>Proteine</b><span>${m.proteine != null ? m.proteine + " g" : "—"}</span></div></div>
 <div class="mac"><div class="l"><b>Carbo</b><span>${m.carbo != null ? m.carbo + " g" : "—"}</span></div></div>
 <div class="mac"><div class="l"><b>Grassi</b><span>${m.grassi != null ? m.grassi + " g" : "—"}</span></div></div>`
   : `<div class="sub">Il PC non ha ancora pubblicato calorie e macro.</div>`}
 <div class="sub">Sola lettura: si modifica dal PC.</div></div>
<div class="card"><div class="ch"><h3>💊 Integratori</h3><span class="pill ok" data-intpill>${DATI.integratoriSpunte && DATI.integratoriSpunte.data === oggiISO() ? DATI.integratoriSpunte.voci.filter((v) => v.preso).length : 0} / ${DATI.integratori.length} presi</span></div>
 <div id="intLista">${DATI.integratori.length ? DATI.integratori.map(rigaIntegratoreSpunta).join("") : '<div class="sub">Nessun integratore in lista: aggiungilo qui sotto e salva l\'elenco.</div>'}</div>
 <button class="btn sec" data-dettagli="integratori-spunte">💾 Salva le spunte di oggi</button>
 <div class="sub" data-dettagli-stato="integratori-spunte" role="status">Tocca una riga per segnare preso / non preso, poi salva: le spunte arrivano al PC.</div></div>
<div class="card"><h3>⚙ Elenco integratori</h3><div class="g2"><div class="fld"><label>Nome</label><input class="in" id="intNome" placeholder="Creatina"></div><div class="fld"><label>Dose</label><input class="in" id="intDose" placeholder="5 g"></div></div>
 <div class="g2"><div class="fld"><label>Orario</label><input class="in" id="intOrario" placeholder="mattina"></div><div class="fld"><label>Periodo</label><input class="in" id="intPeriodo" placeholder="tutto l'anno"></div></div>
 <div class="g2"><div class="fld"><label>Fine scorta</label><input class="in" id="intScorta" placeholder="2026-11-15"></div><div class="fld"><label>Note e tolleranza</label><input class="in" id="intNote" placeholder="nessun problema"></div></div>
 <button class="btn" data-int-aggiungi>➕ Aggiungi integratore</button><div class="hd" style="padding:0">La tua lista</div><div id="intConf">${DATI.integratori.length ? DATI.integratori.map(rigaIntegratoreConf).join("") : '<div class="sub" data-int-vuota>Lista vuota.</div>'}</div>
 <button class="btn" data-dettagli="integratori-elenco">💾 Salva l'elenco</button>
 <div class="sub" data-dettagli-stato="integratori-elenco" role="status">Aggiungere o togliere cambia la lista qui: diventa vera sul PC quando salvi l'elenco.</div></div>
${dopoMangiatoCard()}
<div class="foot">I dati non compilati restano «non registrati».</div>`;
};

/* ============================================================================
   11-13 · CORPO
   ============================================================================ */
const corpoTab = (a) => `<div class="tabs"><div class="${a == 0 ? "on" : ""}" data-vai="corpo">Peso</div><div class="${a > 0 ? "on" : ""}" data-vai="circonferenze">Misure</div></div>`;

/* v2.28 — composizione Fitdays arrivata via Health Connect (ultima vera). */
const composizioneCard = () => {
  const c = DATI.salute && DATI.salute.composizione;
  const n = (v, u) => v != null ? String(v).replace(".", ",") + u : "—";
  if (!c) return `<div class="card" data-fitdays-composizione><div class="ch"><h3>⚖️ Composizione corporea Fitdays</h3><span class="pill">da collegare</span></div><div class="sub" data-fitdays-stato>${(window.BD_HEALTH_CONNECT && window.BD_HEALTH_CONNECT.statoImportAutomatico) ? window.BD_HEALTH_CONNECT.statoImportAutomatico() : "Composizione non ancora arrivata."}</div><div class="sub">La composizione non è ancora arrivata (peso e Garmin sì, vedi sopra). Per farla arrivare: 1) Health Connect › Autorizzazioni app › Fitdays attiva scrittura Peso e Grasso corporeo; 2) pesati di nuovo con Fitdays aperta (manda solo le pesate dopo l'attivazione); 3) se Barbell Diva chiede i permessi grasso/massa, concedili. Poi qui compaiono grasso %, massa magra, acqua, osso e BMR veri, da soli.</div></div>`;
  return `<div class="card" data-fitdays-composizione><div class="ch"><h3>⚖️ Composizione corporea Fitdays</h3><span class="pill ok">${c.data ? breve(c.data) : "ultima"}</span></div><div class="g2" style="grid-template-columns:1fr 1fr"><div class="fld"><label>Grasso corporeo</label><b>${n(c.grassoPercentuale, "%")}</b></div><div class="fld"><label>Massa magra</label><b>${n(c.massaMagraKg, " kg")}</b></div><div class="fld"><label>Acqua</label><b>${n(c.acquaKg, " kg")}</b></div><div class="fld"><label>Massa ossea</label><b>${n(c.massaOsseaKg, " kg")}</b></div><div class="fld"><label>BMR</label><b>${n(c.bmrKcal, " kcal")}</b></div><div class="fld"><label>Fonte</label><b>${c.fonte || "Health Connect"}</b></div></div><div class="sub">Dalla bilancia Fitdays via Health Connect, salvata anche sul PC.</div></div>`;
};
const corpo = () => `
${corpoTab(0)}
<div class="greet"><h1 style="font-size:24px">Corpo</h1>${SYNC}</div>
${fascia()}
${strip("idle", "Il peso è solo un numero, io guardo il trend 💜")}
<div class="card"><div class="g2"><div class="fld"><label>Data</label><input type="date" id="pesoData" class="in" aria-label="Data della pesata"></div><div class="fld"><label>Peso (kg)</label><input type="text" inputmode="decimal" class="in" id="pesoVal" placeholder="es. 63,5" aria-label="Peso di oggi in kg"></div></div><div class="fld"><label>Note (opzionale)</label><input type="text" class="in" id="pesoNota" placeholder="es. dopo pranzo, a digiuno…" aria-label="Nota della pesata"></div><button class="btn" data-peso-salva>Registra peso</button><div class="sub" data-peso-delta role="status" aria-live="polite"></div></div>
<div class="card pw-bordo"><div class="ch"><h3>Trend delle pesate</h3><span class="pill ok">${DATI.peso && DATI.peso.reale ? DATI.peso.media7 + " kg di media" : "—"}</span></div>${DATI.peso && DATI.peso.reale ? graficoPeso("C") : VUOTO((DATI.motivi || {}).peso)}<div class="sub" data-peso-periodo>${testoPeriodo((DATI.peso || {}).giorni)}</div></div>
${composizioneCard()}
<div class="hd">● Storico · tutte le pesate</div>
<div class="card" data-storico-peso>${storicoPesoHTML()}</div>`;

const circonferenze = () => `
${corpoTab(1)}
<div class="greet"><h1 style="font-size:24px">Corpo</h1>${SYNC}</div>
<div class="seg" data-scelta><div class="on" data-vai="circonferenze">Circonferenze</div><div data-vai="pliche">Pliche</div></div>
<div class="card"><div class="fld"><label>Data</label><input type="date" id="circData" class="in" aria-label="Data delle circonferenze"></div>
 <div class="g2">${[["spalle", "🤷 Spalle"], ["torace", "🫁 Torace"], ["braccio_rilassato", "💪 Braccio rilassato"], ["braccio_contratto", "💪 Braccio contratto"], ["avambraccio", "🦾 Avambraccio"], ["vita", "📏 Vita"], ["fianchi", "📐 Fianchi"], ["radice_coscia_dx", "🦵 Radice coscia DX"], ["radice_coscia_sx", "🦵 Radice coscia SX"], ["caviglia", "🦶 Caviglia"], ["polpaccio_dx", "🦵 Polpaccio DX"], ["polpaccio_sx", "🦵 Polpaccio SX"]].map((r) => `<div class="fld"><label>${r[1]} (cm)</label><input type="text" inputmode="decimal" class="in" data-cm="${r[0]}" placeholder="cm" aria-label="${r[1]}"></div>`).join("")}</div>
 <button class="btn sec" type="button" data-import-fitdays>📷 Importa da foto Fitdays</button><input type="file" accept="image/*" data-fitdays-input hidden><div class="sub" data-fitdays-stato role="status" aria-live="polite">Scegli dalla galleria lo screenshot del report Fitdays «Dati misurati»: leggo data e circonferenze e le scrivo nei campi qui sopra. Controlli tu, poi premi «Salva circonferenze».</div>
 <div class="sub">📏 Metro Bluetooth Fitdays: Health Connect non ha un tipo «circonferenze», quindi il metro non manda i numeri da solo. Il report di Fitdays però sì: usalo con «Importa da foto Fitdays».</div><button class="btn" data-salva="circonferenze">Salva circonferenze</button><div class="sub" data-circ-stato role="status" aria-live="polite"></div></div>
 <div class="card" data-import-storico><div class="ch"><h3>📥 Storico dei mesi scorsi</h3><span class="pill${importStoricoFatto() ? " ok" : ""}" data-import-pill>${importStoricoFatto() ? "importato" : "dal file"}</span></div><div class="sub" data-import-stato role="status" aria-live="polite">${testoImportStorico()}</div><button class="btn sec" type="button" data-import-incluso>Importa le date del mio Excel</button><button class="btn sec" type="button" data-import-file>Scegli un file CSV</button><input type="file" accept=".csv,text/csv,text/plain" data-import-input hidden><div class="sub">Una riga per data, la data per prima: entrano peso (kg), circonferenze (cm) e pliche (mm). Le date che ci sono già non si sovrascrivono, e un numero che non si legge non diventa zero: resta fuori e te lo dico.</div></div>
 <div class="hd">● Storico misure</div>
<div class="card" data-storico-circ>${storicoCircHTML()}</div>`;

const pliche = () => `
${corpoTab(2)}
<div class="greet"><h1 style="font-size:24px">Corpo</h1>${SYNC}</div>
<div class="seg" data-scelta><div data-vai="circonferenze">Circonferenze</div><div class="on" data-vai="pliche">Pliche</div></div>
<div class="card"><div class="fld"><label>Data</label><input type="date" id="plicheData" class="in" aria-label="Data delle pliche"></div><div class="sub">Misure in mm: tre rilevazioni per plica, le fai tu.</div>
 <div class="ph h"><span style="text-align:left">Plica</span><span>1ª</span><span>2ª</span><span>3ª</span></div>
 ${[["tricipite", "Tricipite"], ["sottoscapolare", "Sottoscapolare"], ["pettorale", "Pettorale"], ["ascellare", "Ascellare"], ["soprailiaca", "Soprailiaca"], ["addome", "Addome"], ["coscia", "Coscia"]].map((n) => `<div class="ph"><b>${n[1]}</b>${["r1", "r2", "r3"].map((r) => `<input type="text" inputmode="decimal" class="in" data-pl="${n[0]}" data-r="${r}" placeholder="mm" aria-label="${n[1]} ${r}">`).join("")}</div>`).join("")}
 <button class="btn" data-salva="pliche">Salva pliche</button><div class="sub" data-pliche-stato role="status" aria-live="polite"></div></div>
<div class="hd">● Storico pliche</div>
<div class="card" data-storico-pliche>${storicoPlicheHTML()}</div>`;

/* ============================================================================
   14 · ALTRO
   ============================================================================ */
const altro = () => `
<div class="greet"><h1 style="font-size:24px">Altro</h1></div>
${fascia()}
${strip("happy", "Qui sistemi tutto: sync, backup e check-in.")}
<div class="card"><div class="ch"><h3>☁ Sincronizzazione con il PC</h3><span class="pill ${DATI.esempio || DATI.grigliaAvviso ? "warn" : "ok"}" data-coda-pill>${DATI.esempio ? "Non ancora collegato" : DATI.grigliaAvviso ? "Collegato · progresso da aggiornare" : "Collegato al PC"}</span></div>
 <div class="sub">Allenamenti, peso, misure, alimentazione, sonno e passi, check-in e questionari arrivano sul PC. <span data-ultimo>${testoUltimaPubblicazione()}</span>.</div>
 <div class="srow"><div class="t">Dati in attesa di invio<small>Restano nel telefono anche se chiudi l'app</small></div><span class="pill" data-coda-n>0</span></div>
 <div data-coda-lista></div>
 <div class="sub" data-sync-stato role="status">${testoStatoSync()}</div><details data-emergenza-sync><summary class="sub" style="cursor:pointer;font-weight:700">Se qualcosa non va</summary><button class="btn" type="button" data-sincronizza-ora>Sincronizza ora</button><div class="sub" data-diagnostica-sync style="margin-top:8px;line-height:1.55">${testoDiagnosticaSync()}</div></details></div>
${window.BD_OTA ? window.BD_OTA.cardHtml() : '<div class="card"><div class="ch"><h3>✨ Aggiornamenti automatici</h3><span class="pill ok">web da soli</span></div><div class="sub">Nell\'app Android le novità web arrivano da sole e si applicano alla riapertura, senza scaricare l\'APK e senza perdere login, dati o bozze. Se un aggiornamento non si avvia bene, l\'app torna indietro da sola.</div></div>'}
<details data-emergenza-codice><summary class="card" style="cursor:pointer"><b>Se qualcosa non va · Dati sul PC e codice</b><div class="sub">Di routine entri con Google: il codice è solo un ripiego.</div></summary><div class="card"><div class="ch"><h3>📲 Dati sul PC</h3><span class="pill">codice</span></div><div class="sub">Codice del telefono: <b data-codice-telefono style="word-break:break-all">••••••••••••••••</b></div><div class="sub" data-codice-nota>Il codice lungo è una chiave: resta nascosto finché non lo chiedi tu. Copialo solo per incollarlo nel PC, in Impostazioni › Dati dal telefono, e non condividerlo con nessuno.</div><button class="btn sec" type="button" data-mostra-codice>Mostra codice</button> <button class="btn sec" type="button" data-copia-codice>Copia codice</button></div></details>
<div class="card"><div class="ch"><h3>⌚ Salute e Garmin</h3><span class="pill">web a mano · app automatica</span></div><div class="sub">Sul web copia qui i numeri del Garmin. Nell'app Android l'import è automatico: all'apertura, entrando qui in Altro e a fine workout legge da Health Connect passi, sonno, battito a riposo, peso e composizione Fitdays (grasso %, massa magra, acqua, osso, BMR) e allenamento Garmin (durata, calorie, battito medio/max) e li salva per il PC e nel Logbook. Il pulsante manuale sta in «Se qualcosa non va»: serve per concedere i permessi la prima volta o forzare un import.</div><div class="sub" data-health-auto-stato role="status">${(window.BD_HEALTH_CONNECT && window.BD_HEALTH_CONNECT.statoImportAutomatico) ? window.BD_HEALTH_CONNECT.statoImportAutomatico() : ""}</div>
 <div class="g2"><div class="fld"><label>Data</label><input type="date" id="saluteData" class="in" aria-label="Data dei dati salute"></div><div class="fld"><label>Passi</label><input type="text" inputmode="numeric" class="in" id="salutePassi" placeholder="es. 8500" aria-label="Passi del giorno da orologio"></div><div class="fld"><label>Ore di sonno</label><input type="text" inputmode="decimal" class="in" id="saluteSonnoOre" placeholder="es. 7,5" aria-label="Ore di sonno da orologio"></div><div class="fld"><label>Battito a riposo (bpm)</label><input type="text" inputmode="numeric" class="in" id="saluteBattito" placeholder="es. 58" aria-label="Battito a riposo da orologio"></div><div class="fld"><label>Peso (kg, facoltativo)</label><input type="text" inputmode="decimal" class="in" id="salutePeso" placeholder="es. 63,5" aria-label="Peso da salute"></div></div>
 <button class="btn" data-dettagli="salute">💗 Salva dati salute a mano</button><details data-emergenza-health><summary class="sub" style="cursor:pointer;font-weight:700">Se qualcosa non va · import manuale Garmin</summary><div class="sub">Serve solo la prima volta per i permessi Health Connect o se l'import automatico non parte.</div><button class="btn sec" type="button" data-health-connect>⌚ Importa da Health Connect</button></details><div class="sub" data-dettagli-stato="salute" role="status"></div>
 <div class="sub">Garmin e Fitdays devono condividere i dati con Health Connect (Fitdays: Autorizzazioni app › Fitdays › scrittura Peso e Grasso corporeo, poi pesata nuova). Se manca un dato, resta vuoto: niente numeri inventati.</div></div>
<div class="card" data-vai="mieidati"><div class="ch"><h3>🧍 I miei dati</h3><span class="pill pink">✎ Modifica</span></div><div class="sub" style="font-size:13px;color:var(--text)">${DATI.atleta.eta} anni<br>📏 ${DATI.atleta.altezza_cm} cm · ⚖ ${DATI.peso && DATI.peso.attuale != null ? DATI.peso.attuale + " kg" : "—"}</div></div>
<div class="card" data-vai="notifiche" style="flex-direction:row;justify-content:space-between;align-items:center"><div><b style="font-size:14px">🔔 Promemoria della Diva</b><div class="sub">Check-in, dopo pranzo, questionario, peso, misure</div></div><span class="pill pink">Orari ›</span></div>
<div class="g2">
 <div class="card ti" data-vai="limitazioni"><div class="ic">🚫</div><b>Limitazioni e dolori</b><small>Anelli deboli per il PC</small></div>
 <div class="card ti" data-vai="questionario"><div class="ic">📋</div><b>Questionario</b><small>Affaticamento, stress, benessere</small></div>
 <div class="card ti" data-vai="anamnesi"><div class="ic">📝</div><b>Anamnesi</b><small>La tua scheda iniziale</small></div>
 <div class="card ti" data-vai="alimentazione"><div class="ic">💊</div><b>Alimentazione e integratori</b><small>Macro, pasti e spunte</small></div>
 ${DATI.esempio ? '<div class="card ti" aria-disabled="true" style="opacity:.55"><div class="ic">💾</div><b>Backup</b><small>Si attiva dopo l’abbinamento col PC</small></div>' : '<div class="card ti" data-vai="backup"><div class="ic">💾</div><b>Backup</b><small>Export cloud completo</small></div>'}
 <div class="card ti" data-vai="aspetto"><div class="ic">🎨</div><b>Tema ed espressioni</b><small>Chiaro/scuro e Diva Bot</small></div>
</div>
<div class="foot">Barbell Diva · versione telefono · ${build()}${DATI.esempio ? " · numeri e testi sono esempi" : ""}</div>`;

/* ============================================================================
   15 · I MIEI DATI
   ============================================================================ */
const mieidati = () => {
  const pr = DATI.profilo || {};
  const v = (x) => escAttr(x == null ? "" : x);
  const scelto = (gruppo, valore) => gruppo.map((x) => `<button type="button" class="${valore === x ? "on" : ""}">${x}</button>`).join("");
  return `
<div class="greet"><div><div class="eyebrow">Altro</div><h1 style="font-size:22px">🧍 I miei dati</h1></div>${SYNC}</div>
${strip("idle", "Il PC legge qui il tuo profilo: nome, obiettivo, livello.")}
<div class="note">Il PC compila «Dati cliente» con questi campi: vince l'ultimo valore salvato.${pr.data ? " Ultimo salvataggio: " + breve(pr.data) + "." : ""}</div>
<div class="card"><h3>👤 Chi sei</h3><div class="g2"><div class="fld"><label>Nome</label><input class="in" id="mdNome" placeholder="${escAttr(DATI.atleta.nome)}" value="${v(pr.nome)}"></div><div class="fld"><label>Cognome</label><input class="in" id="mdCognome" placeholder="Cognome" value="${v(pr.cognome)}"></div><div class="fld"><label>Data di nascita</label><input class="in" id="mdNascita" placeholder="AAAA-MM-GG" value="${v(pr.nascita)}"></div><div class="fld"><label>Età</label><input class="in" id="mdEta" placeholder="${escAttr(DATI.atleta.eta)}" value="${v(pr.eta)}"></div></div>
 <div class="hd" style="padding:0">Sesso</div><div class="sig fless" data-sesso data-scelta>${scelto(["Donna", "Uomo"], pr.sesso || DATI.atleta.sesso)}</div>
 <div class="hd" style="padding:0">Obiettivo</div><div class="sig fless" data-obb data-scelta>${scelto(["Dimagrimento", "Mantenimento", "Aumento massa"], pr.obiettivo)}</div>
 <div class="hd" style="padding:0">Livello</div><div class="sig fless" data-liv data-scelta>${scelto(["Principiante", "Intermedio", "Avanzato"], pr.livello)}</div></div>
<div class="card"><h3>⚖️ Misure di partenza</h3><div class="g2"><div class="fld"><label>Altezza (cm)</label><input class="in" id="mdAltezza" placeholder="${escAttr(DATI.atleta.altezza_cm)}" value="${v(pr.altezza_cm)}"></div><div class="fld"><label>Peso (kg)</label><input class="in" id="mdPeso" placeholder="${DATI.peso && DATI.peso.attuale != null ? DATI.peso.attuale : "—"}" value="${v(pr.peso_kg)}"></div></div><div class="sub">La pesata vera si registra in Corpo: qui è solo il peso di partenza dichiarato.</div></div>
<div class="card"><h3>🏋️ Profilo atleta</h3><div class="g2"><div class="fld"><label>Anni di allenamento</label><input class="in" id="mdAnni" placeholder="5" value="${v(pr.anniAllenamento)}"></div><div class="fld"><label>Sedute a settimana</label><input class="in" id="mdSedute" placeholder="4" value="${v(pr.seduteSettimana)}"></div></div><div class="fld"><label>Attrezzatura disponibile</label><textarea class="ta2" id="mdAtt" placeholder="Palestra completa, elastici, step…">${escTesto(pr.attrezzatura || "")}</textarea></div></div>
<button class="btn" data-dettagli="profilo">💾 Salva i miei dati</button>
<div class="sub" data-dettagli-stato="profilo" role="status" style="text-align:center">Si salva nel cloud e arriva al PC: niente toast finto.</div>`;
};

/* ============================================================================
   16 · LIMITAZIONI E DOLORI
   ============================================================================ */
const limitazioni = () => `
<div class="greet"><div><div class="eyebrow">Altro</div><h1 style="font-size:22px">🚫 Limitazioni e dolori</h1></div>${SYNC}</div>
${strip("worried", "Dimmi cosa va risparmiato: ne tengo conto nelle schede.")}
<div class="note">Anelli deboli, dolori, movimenti da evitare: il PC li mostra in «Dati cliente · Anelli deboli / controllo motorio».</div>
<div class="card"><h3>➕ Aggiungi</h3><div class="fld"><label>Cosa va risparmiato o controllato</label><textarea class="ta2" id="limTesto" placeholder="Es: ginocchio destro — niente deep squat"></textarea></div><button class="btn" data-add-lim>➕ Aggiungi alla lista</button>
 <div class="hd" style="padding:0">La tua lista</div><div id="limLista">${DATI.limitazioniTelefono && DATI.limitazioniTelefono.voci && DATI.limitazioniTelefono.voci.length ? DATI.limitazioniTelefono.voci.map((x) => `<div class="srow"><div class="t">${escTesto(x)}</div><div class="trash" style="width:32px;height:32px" data-cestino>${sv(I.trash)}</div></div>`).join("") : '<div class="sub">Nessuna limitazione dichiarata: ottima notizia 💜</div>'}</div>
 <button class="btn" data-dettagli="limitazioni">💾 Salva e invia al PC</button><div class="sub" data-dettagli-stato="limitazioni" role="status"></div></div>`;

/* ============================================================================
   17 · QUESTIONARIO SETTIMANALE
   ============================================================================ */
const questionario = () => `
<div class="greet"><div><div class="eyebrow">Altro</div><h1 style="font-size:22px">Questionario settimanale</h1></div></div>
<div class="warnb"><span>⚠️</span><div>Questionario settimanale<div class="sub" style="margin-top:2px">${DATI.questionarioUltimo && DATI.questionarioUltimo.data ? "Ultimo compilato: " + breve(DATI.questionarioUltimo.data) + " · arriva al PC in Salute e recupero." : "Nessun questionario salvato ancora: questo sarà il primo."}</div></div></div>
<div class="fld"><label>Data</label><input type="date" id="qsData" class="in" aria-label="Data del questionario"></div>
<div class="card"><h3>Domande aperte</h3>${["Q1. Muscoli più affaticati", "Q2. Muscoli recuperati meglio", "Q3. Esercizi con migliori progressioni", "Q4. Esercizi con peggiori progressioni", "Q5. Seduta più pesante"].map((q, i) => `<div class="fld"><label>${q}</label><textarea class="ta2" id="qsAperta${i + 1}" placeholder="Scrivi qui…"></textarea></div>`).join("")}</div>
<div class="card" data-qs="affaticamento_stress"><div class="ch"><h3>Affaticamento &amp; Stress</h3><span class="pill warn" id="media-affaticamento_stress">Media: —</span></div>${[["q9", "Q9. Affaticamento dal programma (1-10)"], ["q10", "Q10. Affaticamento vita generale (1-10)"], ["q11", "Q11. Livello stress oggi (1-10)"], ["q12", "Q12. Stress medio ultime 4-6 sett. (1-10)"]].map(([k, t]) => `<div class="srow"><div class="t">${t}</div><div class="sig fless" data-q="${k}" data-scelta>${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `<button type="button">${n}</button>`).join("")}</div></div>`).join("")}</div>
<div class="card" data-qs="benessere_performance"><div class="ch"><h3>Benessere &amp; Performance</h3><span class="pill warn" id="media-benessere_performance">Media: —</span></div>${[["q13", "Q13. Qualità sonno (1-10)"], ["q14", "Q14. Andamento nutrizione (1-10)"], ["q15", "Q15. Andamento allenamento (1-10)"], ["q16", "Q16. Motivazione (1-10)"]].map(([k, t]) => `<div class="srow"><div class="t">${t}</div><div class="sig fless" data-q="${k}" data-scelta>${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `<button type="button">${n}</button>`).join("")}</div></div>`).join("")}</div>
<div class="card" data-qs="recupero_piano"><div class="ch"><h3>💗 Recupero e piano</h3><span class="pill">ogni settimana</span></div>
 <div class="srow"><div class="t">Libido<small>1 = buon segno · 10 = energia bassa</small></div><div class="sig fless" data-q="libido" data-scelta>${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `<button type="button">${n}</button>`).join("")}</div></div>
 <div class="srow"><div class="t">Sostenibilità del piano<small>1 = insostenibile · 10 = posso continuare per mesi</small></div><div class="sig fless" data-q="sostenibilita" data-scelta>${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `<button type="button">${n}</button>`).join("")}</div></div>
 <div class="srow"><div class="t">Compliance pasti (% rispettati)<small>0 = nessuno · 100 = tutti</small></div><input type="number" min="0" max="100" class="in" id="qsComp" style="width:92px;height:40px;flex:none" placeholder="es. 85" aria-label="Compliance pasti in percentuale"></div>
 <div class="sub">Sono le tre voci del vecchio check-in settimanale: ora la domanda vive qui e la nutrizione è nella card di Alimentazione.</div></div>
<div class="card"><div class="fld"><label>Q17. Note aggiuntive</label><textarea class="ta2" id="qsNota" placeholder="Qualsiasi cosa vuoi aggiungere…"></textarea></div></div>
<button class="btn" data-dettagli="questionario">Invia questionario</button><div class="sub" data-dettagli-stato="questionario" role="status"></div><div style="text-align:center">${SYNC}</div>
<div class="hd">Questionari precedenti</div>
<div class="card">${DATI.questionarioUltimo && DATI.questionarioUltimo.data ? `<div class="hist"><div>${breve(DATI.questionarioUltimo.data)}<small>ultimo salvato dal telefono</small></div><span class="sub">${DATI.questionarioUltimo.voti && DATI.questionarioUltimo.voti.q11 != null ? "Stress: " + DATI.questionarioUltimo.voti.q11 + " · " : ""}${DATI.questionarioUltimo.voti && DATI.questionarioUltimo.voti.q13 != null ? "Sonno: " + DATI.questionarioUltimo.voti.q13 : ""}</span></div><div class="sub">Lo storico completo sta sul PC, in Salute e recupero.</div>` : '<div class="sub">Nessun questionario precedente registrato.</div>'}</div>`;

/* ============================================================================
   19 · ANAMNESI
   ============================================================================ */
const anamnesi = () => `
<div class="greet"><div><div class="eyebrow">Altro</div><h1 style="font-size:22px">📋 Anamnesi</h1></div>${SYNC}</div>
<div class="note">La tua scheda iniziale: compila quello che vuoi, anche una risposta sola. Una copia arriva sul PC quando sincronizzi.</div>
<div class="card"><div class="sub" style="color:var(--text)">👤 Età, peso, altezza e obiettivo ora vivono in «I miei dati»: arrivano al PC da lì, senza scriverli due volte.</div></div>
<div class="card"><h3>🏃 Stile di vita</h3>${[["giornata", "Com'è strutturata la giornata"], ["sonno_vita", "Come dormi e quante ore"], ["disponibilita", "Quando e quanto puoi allenarti"], ["alimenti_preferiti", "Alimenti che ti piace mangiare"], ["macro_preferite", "Macro che ti piacciono di più (carbo, proteine, grassi…)"], ["piano_alimentare", "Piano alimentare attuale"], ["descriviti", "Descriviti come persona"]].map((f) => `<div class="fld"><label>${f[1]}</label><textarea class="ta2" data-anam="${f[0]}">${escTesto((DATI.anamnesiTelefono && DATI.anamnesiTelefono.risposte && DATI.anamnesiTelefono.risposte[f[0]]) || "")}</textarea></div>`).join("")}</div>
<div class="card"><h3>🩺 Salute</h3>${[["patologie", "Patologie o infortuni"], ["intolleranze", "Intolleranze / allergie"], ["farmaci", "Assunzione di farmaci"], ["rapporto_cibo", "Rapporto con il cibo"], ["accumulo_grasso", "Punto dove accumuli grasso più facilmente"]].map((f) => `<div class="fld"><label>${f[1]}</label><textarea class="ta2" data-anam="${f[0]}">${escTesto((DATI.anamnesiTelefono && DATI.anamnesiTelefono.risposte && DATI.anamnesiTelefono.risposte[f[0]]) || "")}</textarea></div>`).join("")}</div>
<div class="card"><h3>💊 Integratori</h3><div class="fld"><label>Integratori attuali e dosi (l'elenco configurabile vive in Alimentazione)</label><textarea class="ta2" data-anam="integratori_attuali">${escTesto((DATI.anamnesiTelefono && DATI.anamnesiTelefono.risposte && DATI.anamnesiTelefono.risposte.integratori_attuali) || "")}</textarea></div></div>
<div class="card"><h3>🏋 Allenamento</h3>${[["esercizi_no", "Esercizi che non ti piace fare"], ["esercizi_amati", "Esercizi che ami fare"], ["esercizi_difficili", "Esercizio in cui trovi più difficoltà"], ["esercizi_check", "Esercizi «visti al check»: cosa noto guardandoti"]].map((f) => `<div class="fld"><label>${f[1]}</label><textarea class="ta2" data-anam="${f[0]}">${escTesto((DATI.anamnesiTelefono && DATI.anamnesiTelefono.risposte && DATI.anamnesiTelefono.risposte[f[0]]) || "")}</textarea></div>`).join("")}</div>
<button class="btn" data-dettagli="anamnesi">✓ Salva l'anamnesi</button><div class="sub" data-dettagli-stato="anamnesi" role="status" style="text-align:center">Resta sempre modificabile. Stesso giorno = voce aggiornata, mai doppioni. Arriva al PC in Dati cliente › Anamnesi.</div>`;

/* ============================================================================
   20 · BACKUP
   ============================================================================ */
const backup = () => DATI.esempio ? `
<div class="greet"><div><div class="eyebrow">Altro</div><h1 style="font-size:22px">💾 Backup</h1></div></div>
${fascia()}
<div class="card"><h3>Backup non ancora attivo</h3><div class="sub">Prima abbina il telefono col PC (Altro › Dati sul PC: mostra il codice e incollalo nel PC, in Impostazioni › Dati dal telefono) e aspetta che il PC pubblichi i tuoi dati veri. Finché vedi i dati d'esempio, qui non c'è nessun backup da salvare o ripristinare.</div></div>` : `
<div class="greet"><div><div class="eyebrow">Altro</div><h1 style="font-size:22px">💾 Backup</h1></div></div>
<div class="card"><div class="ch"><h3>Stato</h3><span class="pill ok">cloud attivo</span></div>
 <div class="srow"><div class="t">Dati nel cloud<small>check-in, peso, misure, alimentazione, integratori, profilo e anamnesi si salvano da soli a ogni «Salva»</small></div><span class="sync">☁ Va sul PC</span></div>
 <div class="srow"><div class="t">Ultimo file esportato da questo telefono<small data-backup-ultimo>${ultimoBackupTesto()}</small></div><span class="sync">file</span></div></div>
<div class="card"><h3>File di backup completo</h3><div class="sub">Esporta in un file JSON <b>tutti i tuoi dati nel cloud</b> (programmi e schede, sedute e Logbook, check-in, peso, misure e pliche, alimentazione, integratori, profilo e anamnesi) più le copie locali di questo telefono. Se una parte non si legge, il file lo dichiara e qui leggi «parziale». Tienilo al sicuro: contiene i tuoi dati. L'import qui sotto ripristina le copie locali del telefono; il cloud non viene sovrascritto da un file.</div><button class="btn" data-backup-esporta>⬇ Esporta backup completo</button><button class="btn sec" data-backup-importa>⬆ Importa backup</button><input type="file" accept="application/json,.json" data-backup-file hidden><div class="sub" data-backup-stato role="status"></div></div>
<div class="card"><h3>Cosa finisce sul PC</h3>${["Allenamenti e logbook", "Peso, circonferenze e pliche", "Alimentazione, macro, integratori e spunte", "Sonno, passi e dati Salute/Garmin", "Check-in e questionari", "Anamnesi, limitazioni e i miei dati"].map((t) => `<div class="sup"><div class="cb on">✓</div><div><b>${t}</b></div></div>`).join("")}</div>
<div class="card" style="border-color:#ff6b8a55"><h3 style="color:#ff6b8a">Zona delicata</h3><div class="sub">Cancella solo le copie locali di questo telefono (bozza, cache schermate, promemoria): i dati nel cloud e sul PC restano, e al prossimo accesso Google tornano.</div><button class="btn out" style="border-color:#ff6b8a;color:#ff6b8a" data-backup-cancella-locale>Cancella dati locali del telefono</button><div class="sub" data-backup-cancella-stato role="status"></div></div>`;

/* ============================================================================
   ASPETTO — il tema (lo stesso interruttore della testata) e le espressioni
   della Diva, che nella tavola stanno sotto i telefoni.
   ============================================================================ */
const ESPRESSIONI = [
  ["happy", "Felice · record, festa", "Nuovo record! 🎉"],
  ["focus", "Concentrata · durante la serie", "Controlla la discesa!"],
  ["tired", "Stanca · poco sonno", "Oggi andiamo piano 🌙"],
  ["worried", "Preoccupata · dolore articolare", "Ahi… occhio al carico."],
  ["idle", "Tranquilla · tutto ok", "Oggi Scheda C 💜"]
];

const aspetto = () => `
<div class="greet"><div><div class="eyebrow">Altro</div><h1 style="font-size:22px">🎨 Tema ed espressioni</h1></div></div>
<div class="card"><div class="ch"><h3>🌗 Tema</h3><span class="pill">Scuro · predefinito</span></div><div class="tg"><div><b style="font-size:13px">Tema chiaro</b><div class="sub">Lo stesso interruttore della testata: in alto a destra.</div></div><div class="sw" data-tema-switch></div></div></div>
<div class="hd">● Diva · espressioni</div>
<div class="xs">${ESPRESSIONI.map(([x, t, b]) => `<div class="ex"><div class="bubble">${b}</div><div class="bot">${bot(x)}</div>${t}</div>`).join("")}</div>
<div class="foot">Le espressioni della Diva sono disegnate qui, come nella tavola.</div>`;

/* v2.05 — Altro › Promemoria: cinque voci con interruttore e orario.
 * I valori veri li mette mobile/notifiche.js (impostazioni salvate +
 * stato del permesso Android); qui c'è solo la forma, con gli orari di
 * partenza chiesti da Alice. Sul web la riga di stato dichiara che i
 * promemoria suonano solo nell'app Android. */
const VOCI_NOTIFICHE = [
  ["checkin", "💜 Check-in giornaliero", "Ogni giorno · i 6 segnali in Dashboard", "11:00"],
  ["dopoPranzo", "🍽 Dopo pranzo", "Ogni giorno · come ti senti dopo mangiato", "14:30"],
  ["questionario", "📋 Questionario settimanale", "Ogni lunedì", "12:00"],
  ["peso", "⚖️ Peso del lunedì", "Ogni lunedì · la pesata in Corpo", "11:00"],
  ["misure", "📐 Pliche e circonferenze", "Il 1° del mese · in Corpo › Pliche", "11:00"]
];
const notifiche = () => `
<div class="greet"><div><div class="eyebrow">Altro</div><h1 style="font-size:22px">🔔 Promemoria della Diva</h1></div></div>
${strip("happy", "Ti chiamo io, all'ora che scegli tu. Niente spam, promesso 💜")}
<div class="card" data-notifiche>
 <div class="sub" data-notifiche-stato role="status">Controllo il permesso di Android…</div>
 <button class="btn" type="button" data-notifiche-permesso hidden>Consenti le notifiche</button>
 <button class="btn sec" type="button" data-notifiche-precisi hidden>Consenti orari precisi in Android</button>
 <button class="btn" type="button" data-notifiche-prova>🔔 Prova notifica ora</button>
 <button class="btn sec" type="button" data-notifiche-prova-minuto>Prova tra 1 minuto (chiudi l'app)</button>
 <button class="btn" type="button" data-notifiche-prova-vera>🔔 Prova VERA check-in tra 2 minuti (chiudi l'app)</button>
 <button class="btn sec" type="button" data-notifiche-impostazioni>Apri impostazioni notifiche Samsung</button>
 <button class="btn sec" type="button" data-notifiche-batteria>Controlla batteria Samsung</button>
 <div class="sub" data-notifiche-diagnosi role="status"></div>
 ${VOCI_NOTIFICHE.map((v) => `<div class="srow notifica-riga"><div class="t">${v[1]}<small>${v[2]}</small><small data-notifica-prossima="${v[0]}"></small></div><input type="time" class="in notifica-ora" data-notifica-ora="${v[0]}" value="${v[3]}" aria-label="Orario ${v[1]}"><div class="sw on" data-notifica-acceso="${v[0]}" role="switch" aria-checked="true" aria-label="Accendi o spegni ${v[1]}"></div></div>`).join("")}
 <div class="sub">Orari Europe/Rome. Toccare un promemoria apre subito la sezione giusta. I promemoria sono generati dal telefono: funzionano anche senza rete e dopo il riavvio.</div>
</div>`;

/* ============================================================================
   Il giro delle schermate: una sola alla volta.
   ============================================================================ */
const SCHERME = {
  casa: { nav: "Dashboard", html: casa },
  workout: { nav: "Workout", html: workout },
  live: { nav: "Workout", html: live },
  recupero: { nav: "Workout", html: recupero },
  salva: { nav: "Workout", html: salva },
  feedback: { nav: "Workout", html: feedback, strati: stratiFeedback },
  fine: { nav: "Workout", html: feedback, strati: stratiFine },
  logbook: { nav: "Workout", html: logbook },
  alimentazione: { nav: "Alimentazione", html: alimentazione },
  corpo: { nav: "Corpo", html: corpo },
  circonferenze: { nav: "Corpo", html: circonferenze },
  pliche: { nav: "Corpo", html: pliche },
  altro: { nav: "Altro", html: altro },
  mieidati: { nav: "Altro", html: mieidati },
  limitazioni: { nav: "Altro", html: limitazioni },
  questionario: { nav: "Altro", html: questionario },
  anamnesi: { nav: "Altro", html: anamnesi },
  backup: { nav: "Altro", html: backup },
  aspetto: { nav: "Altro", html: aspetto },
  notifiche: { nav: "Altro", html: notifiche }
};

/* ============================================================================
   PASSO 65 — I NUMERI VERI. Il PC li pubblica, il telefono li mette in DATI
   prima del primo disegno. Se un campo non c’è: «dato non disponibile» e il
   motivo. Se il PC non ha mai pubblicato: fascia «dati d’esempio».
   ============================================================================ */
const NON_DISP = "dato non disponibile";
const VUOTO = (motivo) => '<div class="sub" style="color:var(--muted)"><b>' + NON_DISP + "</b> · " + (motivo || "non registrato") + "</div>";
const manca = (motivo) => '<div class="card">' + VUOTO(motivo) + "</div>";
const MESI_BREVI = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];
function breve(iso) {
  const s = String(iso || "").split("-");
  if (s.length < 3) return iso || "—";
  return Number(s[2]) + " " + MESI_BREVI[Number(s[1]) - 1];
}
function fascia() {
  if (!DATI.esempio) return "";
  /* Se il telefono sa perché non ha letto, lo dice: «pubblica dal PC» da solo
     mandava Alice a premere un tasto già premuto. */
  const perche = DATI.motivoLettura ? " — " + DATI.motivoLettura : " — pubblica dal PC per vedere i tuoi";
  return '<div class="card" data-fascia-esempio style="border-color:#ffb45466;background:#ffb4541a"><div class="sub" style="color:#ffb454"><b>dati d’esempio</b>' + perche + "</div></div>";
}
function testoDiagnosticaSync() {
  const d = DATI.diagnosticaPubblicazione || {};
  const fatte = d.settimaneFatte && typeof d.settimaneFatte === "object"
    ? Object.keys(d.settimaneFatte).sort().map((k)=>k+" S"+(d.settimaneFatte[k]||[]).join("/S")).join(" · ") : "";
  const righe = [
    "Build telefono: " + build(),
    "Build PC: " + (d.buildPc || "non dichiarata (pubblicazione precedente a v2.12)"),
    "Documento letto: " + (DATI.fontePubblicazione === "vecchio" ? "vecchio codice corto" : DATI.fontePubblicazione ? "Google/codice lungo" : "nessuno"),
    "Scheda pubblicata: " + ((d.scheda || DATI.allenamento.scheda || "—") + " · S" + (d.settimana || DATI.allenamento.settimana || "—")),
    "Progresso pubblicato: " + (fatte || "vuoto"),
    DATI.logbookMeta ? "Logbook pubblicato: " + DATI.logbookMeta.pubblicate + " sedute" + (DATI.logbookMeta.ultima ? ", ultima " + breve(DATI.logbookMeta.ultima) : "") : "",
    d.diagnosticaProgresso && d.diagnosticaProgresso.motivo ? "Motivo progresso: " + d.diagnosticaProgresso.motivo : "",
    Array.isArray(d.destinazioniVerificate) && d.destinazioniVerificate.length ? "Destinazioni verificate dal PC: " + d.destinazioniVerificate.join(" + ") : DATI.fontePubblicazione ? "Destinazione verificata dal telefono: " + (DATI.fontePubblicazione === "vecchio" ? "vecchio codice corto" : "Google/codice lungo") : ""
  ].filter(Boolean);
  return righe.map((r)=>String(r).replace(/</g,"&lt;")).join("<br>");
}
function testoStatoSync() {
  if (DATI.esempio) return "Non ho ancora letto una pubblicazione dal PC.";
  if (DATI.grigliaAvviso) return "Pubblicazione PC letta, ma il progresso non è ancora completo: " + (DATI.grigliaAvvisoTesto || "attendo aggiornamento") + ".";
  return "Schede e progresso letti dall'ultima pubblicazione del PC.";
}
function testoUltimaPubblicazione() {
  if (DATI.esempio) return "Ultima pubblicazione dal PC: nessuna letta" + (DATI.motivoLettura ? " — " + DATI.motivoLettura : "");
  if (!DATI.pubblicatoIl) return "Ultima pubblicazione dal PC: ora non registrata";
  const d = new Date(DATI.pubblicatoIl);
  if (isNaN(d.getTime())) return "Ultima pubblicazione dal PC: ora non registrata";
  const due = (n) => (n < 10 ? "0" : "") + n;
  let testo = "Ultima pubblicazione dal PC: " + d.getDate() + " " + MESI_BREVI[d.getMonth()] + " alle " + due(d.getHours()) + ":" + due(d.getMinutes());
  if (DATI.programma && DATI.programma.nome) testo += " · programma «" + DATI.programma.nome + "»";
  if (DATI.fontePubblicazione === "vecchio") {
    testo += " — attenzione: questa è la vecchia pubblicazione col codice corto. Apri il PC collegato (pubblica da solo), poi torna qui: se la data non diventa di oggi, il codice lungo sul PC non è quello di questo telefono";
  }
  return testo;
}
function rigaAggiornato() {
  if (DATI.esempio) return "";
  if (!DATI.aggiornato) return '<div class="sub" data-aggiornato style="color:#ffb454">aggiorna dal PC</div>';
  const g = Math.floor((Date.now() - new Date(DATI.aggiornato + "T12:00:00").getTime()) / 86400000);
  if (!(g >= 0) || g > 7) return '<div class="sub" data-aggiornato style="color:#ffb454">aggiorna dal PC</div>';
  return '<div class="sub" data-aggiornato>Aggiornato dal PC il ' + breve(DATI.aggiornato) + "</div>";
}
function cartaTrend() {
  const p = DATI.peso || {};
  if (!p.reale) return '<div class="hd"><span>● Trend peso · tutte le pesate</span></div>' + manca((DATI.motivi || {}).peso);
  return '<div class="hd"><span>● Trend peso · tutte le pesate</span><span style="text-transform:none;letter-spacing:0;color:var(--lav)">Ultimo: ' + p.attuale + ' kg</span></div><div class="card">' + graficoPeso("D") + "</div>";
}
function cartaMacro() {
  const m = DATI.macro;
  if (!m) return '<div class="hd">● Macro giornalieri target</div>' + manca((DATI.motivi || {}).macro);
  return '<div class="hd">● Macro giornalieri target</div><div class="card macros"><div><b>' + m.carbo + 'g</b><span>Carbo</span></div><div><b>' + m.proteine + 'g</b><span>Proteine</span></div><div><b>' + m.grassi + 'g</b><span>Grassi</span></div><div><b>' + m.kcal + '</b><span>Kcal</span></div></div>';
}
/* Passo 97 — il ciclo è uno stato vero.
 *
 * La data d'inizio si registra qui (o si sposta quando il ciclo arriva prima
 * o dopo) e da quella giorno e fase si contano da soli ogni giorno, con la
 * regola dichiarata in comune/ciclo.js — la stessa che usa il PC, così le due
 * pagine non possono dire cose diverse. Senza una data la card dice che manca
 * e offre di registrarla: non mostra un giorno inventato. */
function cartaCiclo() {
  const c = DATI.ciclo;
  const st = c && c.registrato ? c : null;
  const C = window.BD_CICLO;
  const durata = st && st.durata ? st.durata : 28;
  const inizio = st && st.inizio ? st.inizio : "";
  const forma =
    '<div class="f2" style="margin-top:6px">' +
      '<div style="flex:2"><div class="sub" style="margin-bottom:4px;font-weight:700">Primo giorno</div>' +
        '<input type="date" id="cicloData" class="in" value="' + inizio + '" aria-label="Primo giorno del ciclo"></div>' +
      '<div style="flex:1"><div class="sub" style="margin-bottom:4px;font-weight:700">Durata (giorni)</div>' +
        '<input type="text" inputmode="numeric" id="cicloDurata" class="in" value="' + durata + '" aria-label="Durata del ciclo in giorni"></div>' +
    "</div>" +
    '<button class="btn" data-ciclo-salva>💾 Salva la data d\'inizio</button>' +
    '<button class="btn sec" data-ciclo-oggi>🌸 È iniziato oggi</button>' +
    '<div class="sub" data-ciclo-stato role="status">Cambia il primo giorno quando serve: giorno e fase si ricalcolano subito.</div>';

  if (!st) {
    return '<div class="card" data-ciclo-card>' +
      '<div class="ch"><span class="hd" style="padding:0">🌸 Ciclo · oggi</span><span class="pill" data-ciclo-giorno>non registrato</span></div>' +
      '<b style="font-size:16px" data-ciclo-fase>Fase non registrata</b>' +
      '<div class="sub" data-ciclo-nota>Nessuna data d\'inizio: il giorno e la fase non si calcolano, non si inventano. Scegli il primo giorno qui sotto e da lì conta l\'app.</div>' +
      forma + "</div>";
  }

  const pill = st.prima ? "da iniziare" : "giorno " + st.giorno + (st.oltre ? "" : " di " + st.durata);
  let testo;
  if (C && typeof C.testoCiclo === "function") testo = C.testoCiclo(st);
  else testo = st.prima ? "La data d'inizio è nel futuro: il ciclo parte quel giorno."
    : st.oltre ? "Giorno " + st.giorno + ", oltre i " + st.durata + " giorni dichiarati: aggiorna il primo giorno quando arriva."
    : "Giorno " + st.giorno + " di " + st.durata;
  /* La stessa ruota del PC: una tacca per giorno, oggi acceso, i futuri spenti.
   * Il disegno lo fa comune/ruota-ciclo.js, qui si mette nella card. */
  const ruota = C && typeof C.ruotaHtml === "function" ? C.ruotaHtml(st, { compatto: true }) : "";
  const legenda = C && typeof C.legendaHtml === "function" ? C.legendaHtml(st, { due: true }) : "";

  return '<div class="card" data-ciclo-card>' +
    '<div class="ch"><span class="hd" style="padding:0">🌸 Ciclo · oggi</span><span class="pill pink" data-ciclo-giorno>' + pill + "</span></div>" +
    ruota +
    legenda +
    '<div class="sub" style="color:var(--muted)">' + testo + "</div>" +
    forma + "</div>";
}
/* 24/12/2026 — cancellazione definitiva. La tombstone vive nel cloud
 * (bdB_atleti/{uid}/esclusioni, la scrive il cestino) e in una copia locale
 * su questo telefono, cosi' vale subito, alla riapertura e senza rete.
 * Ogni fonte che compone il Logbook la rispetta: pubblicazione PC, sedute
 * proprie, riga locale appena salvata, storico, bozza. Prima il cestino
 * toglieva solo la riga a schermo e la sincronizzazione successiva
 * (~2 secondi) la rimetteva. Salvataggio nuovo esplicito stesso
 * giorno+scheda dopo la cancellazione: resta, e' una seduta rifatta. */
const CHIAVE_CANCELLATE = "bd-b.v1.seduteCancellate";
function esclusioniLocali() {
  try {
    const v = JSON.parse(window.localStorage.getItem(CHIAVE_CANCELLATE) || "[]");
    return Array.isArray(v) ? v.filter((e) => e && (e.id || (e.data && e.scheda))) : [];
  } catch (e) { return []; }
}
function scriviEsclusioniLocali(elenco) {
  try { window.localStorage.setItem(CHIAVE_CANCELLATE, JSON.stringify((elenco || []).slice(-200))); } catch (e) {}
}
function tutteEsclusioni() {
  const viste = new Set();
  const out = [];
  [].concat(Array.isArray(DATI.esclusioniSedute) ? DATI.esclusioniSedute : [], esclusioniLocali()).forEach((e) => {
    if (!e) return;
    const k = [e.id || "", e.data || "", e.scheda || "", e.quando || ""].join("|");
    if (viste.has(k)) return;
    viste.add(k); out.push(e);
  });
  return out;
}
function rigaCancellata(riga, esclusioni) {
  const r = riga || {};
  const giorno = String(r.giorno || r.giornoISO || r.data || "").slice(0, 10);
  const codice = String(r.codice || r.scheda || r.sessionCode || "").trim().toUpperCase();
  const id = String(r.id || "").trim();
  const fonte = String(r.fonte || r.source || "").toLowerCase();
  const completataIl = String(r.completataIl || r.completedAt || "");
  return (esclusioni || tutteEsclusioni()).some((e) => {
    if (!e) return false;
    const perId = !!(id && e.id && id === String(e.id));
    const perGiornoScheda = fonte !== "importata" && fonte !== "a-import" &&
      !!(giorno && codice && e.data === giorno && String(e.scheda || "").toUpperCase() === codice);
    if (!perId && !perGiornoScheda) return false;
    if (e.quando && completataIl && completataIl > e.quando) return false;
    return true;
  });
}
function senzaCancellate(righe, esclusioni) {
  return (Array.isArray(righe) ? righe : []).filter((r) => !rigaCancellata(r, esclusioni));
}
function aggiungiEsclusioneLocale(e) {
  const elenco = esclusioniLocali().filter((x) => !(x.data === e.data && x.scheda === e.scheda) && x.id !== e.id);
  elenco.push(e); scriviEsclusioniLocali(elenco);
  DATI.esclusioniSedute = [].concat(Array.isArray(DATI.esclusioniSedute) ? DATI.esclusioniSedute : [], [e]);
}
function togliEsclusioneLocale(seduta) {
  const giorno = String((seduta && (seduta.giornoISO || seduta.giorno)) || "");
  const codice = String((seduta && seduta.codice) || "").toUpperCase();
  const id = String((seduta && seduta.id) || "");
  const resta = (e) => !(e && ((id && e.id === id) || (e.data === giorno && String(e.scheda || "").toUpperCase() === codice)));
  scriviEsclusioniLocali(esclusioniLocali().filter(resta));
  DATI.esclusioniSedute = (Array.isArray(DATI.esclusioniSedute) ? DATI.esclusioniSedute : []).filter(resta);
}
/* applicaNumeri: riempie DATI PRIMA del disegno. Le schermate non cambiano. */
function applicaNumeri(n) {
  if (!n || typeof n !== "object") return false;
  DATI.ultimiNumeri = n;
  DATI.esempio = false;
  DATI.aggiornato = n.aggiornato || null;
  DATI.motivi = n.motivi || {};
  /* La data del giorno la sa il telefono: quella pubblicata dal PC è il giorno
   * della pubblicazione e resta valida solo come informazione, non come «oggi». */
  const at = n.atleta;
  if (at) {
    if (at.nome) DATI.atleta.nome = at.nome;
    if (at.sesso) DATI.atleta.sesso = at.sesso;
    if (at.eta != null) DATI.atleta.eta = at.eta;
    if (at.altezza_cm != null) DATI.atleta.altezza_cm = at.altezza_cm;
    if (at.obiettivo) DATI.atleta.obiettivo = at.obiettivo;
  }
  const r = n.recupero;
  DATI.recupero = r ? {
    punteggio: r.readiness == null ? "—" : r.readiness + "/5",
    sonno: r.sonno == null ? "—" : r.sonno + "/5",
    sonnoPunti: "—",
    affidabilita: "—",
    adattamento: r.doms == null ? "—" : r.doms,
    stress: r.stress == null ? "—" : r.stress,
    sostenibilita: "—",
    doms: r.doms == null ? "—" : r.doms,
    fame: r.fame == null ? "—" : r.fame,
    mobilita: r.mobilita == null ? "—" : r.mobilita,
    oreSonno: "—",
    sottotitolo: "ultimo check-in " + breve(r.data) + " · sonno " + (r.sonno == null ? "—" : r.sonno + "/5") + " · energia " + (r.readiness == null ? "—" : r.readiness + "/5")
  } : {
    punteggio: "—", sonno: "—", sonnoPunti: "—", affidabilita: "—", adattamento: "—",
    stress: "—", sostenibilita: "—", doms: "—", fame: "—", mobilita: "—", oreSonno: "—",
    sottotitolo: "nessun check-in"
  };
  if (Array.isArray(DATI.checkin)) {
    /* Solo il check-in di OGGI precompila la card. L'ultimo entro 7
     * giorni resta nel recupero, ma le sue spunte non diventano oggi:
     * prima un tocco su Salva (anche dalla cover, telefono chiuso)
     * risalvava i valori vecchi come fatti oggi. */
    const oggiIso = (() => { const d = new Date(); const due = (x) => (x < 10 ? "0" : "") + x; return d.getFullYear() + "-" + due(d.getMonth() + 1) + "-" + due(d.getDate()); })();
    const dataCk = n.checkin && n.checkin.data ? String(n.checkin.data).slice(0, 10) : null;
    DATI.checkinUltimoData = dataCk;
    DATI.checkinData = dataCk === oggiIso ? dataCk : null;
    /* Ora del check-in di oggi, solo se il dato la porta davvero. */
    DATI.checkinOra = null;
    if (DATI.checkinData && n.checkin && n.checkin.quando != null) {
      const q = n.checkin.quando;
      const istante = q instanceof Date ? q
        : typeof q === "object" && Number.isFinite(Number(q.seconds)) ? new Date(Number(q.seconds) * 1000)
        : new Date(q);
      if (!isNaN(istante.getTime())) {
        const due = (x) => (x < 10 ? "0" : "") + x;
        DATI.checkinOra = due(istante.getHours()) + ":" + due(istante.getMinutes());
      }
    }
    DATI.checkin.forEach((s) => {
      s.valore = DATI.checkinData && (n.checkin.valori || {})[s.chiave] != null
        ? (n.checkin.valori || {})[s.chiave] : null;
    });
  }
  const p = n.peso;
  if (p && Array.isArray(p.giorni) && p.giorni.length) {
    const ultimo = p.giorni[p.giorni.length - 1];
    const sette = p.giorni.slice(-7);
    const media = Math.round((sette.reduce((s, x) => s + x.kg, 0) / sette.length) * 10) / 10;
    DATI.peso = {
      reale: true,
      attuale: ultimo.kg,
      media7: media,
      trend: p.giorni.map((x) => x.kg),
      /* Passo 91 — i giorni veri servono al riepilogo del Trend (variazione
       * rispetto alla prima pesata del periodo) e alla pesata precedente. */
      giorni: p.giorni.map((x) => ({ data: String(x.data), kg: x.kg })),
      storico: p.giorni.slice(-5).reverse().map((x) => ({ data: breve(x.data), iso: String(x.data), nota: "", kg: x.kg }))
    };
  } else if (!(DATI.peso && DATI.peso.reale && Array.isArray(DATI.peso.giorni) && DATI.peso.giorni.length && !DATI.esempio)) {
    /* PC vecchio che ripubblica senza pesate: non cancellare il trend vero
     * già sul telefono (cache locale / storico cloud). */
    DATI.peso = { reale: false, attuale: at && at.peso_kg != null ? at.peso_kg : null, media7: "—", trend: [], giorni: [], storico: [] };
  }
  if (n.passi && Array.isArray(n.passi.giorni) && n.passi.giorni.length) {
    const giorniPassi = n.passi.giorni.slice().sort((a, b) => String(a.data).localeCompare(String(b.data)));
    const ultimoPassi = giorniPassi[giorniPassi.length - 1];
    DATI.passi = {
      reale: true,
      media: Math.round(n.passi.media / 100) / 10 + "K/gg",
      giorni: giorniPassi.slice(-7).map((x) => [breve(x.data).split(" ")[0], Math.round(x.passi / 100) / 10]),
      giorniVeri: giorniPassi,
      oggi: ultimoPassi && ultimoPassi.data === oggiISO() ? ultimoPassi.passi : null,
      ultimoTesto: ultimoPassi ? ultimoPassi.passi.toLocaleString("it-IT") + " passi · " + breve(ultimoPassi.data) : ""
    };
  } else if (!(DATI.passi && DATI.passi.reale && DATI.passi.locale)) {
    DATI.passi = { reale: false, media: "—", giorni: [] };
  }
  /* v2.21 — schermate collegate ripubblicate dal PC. Se il PC è vecchio e
   * non le manda, la copia locale appena salvata non viene cancellata. */
  if (n.macro) DATI.macro = n.macro;
  else if (!DATI.macroLocale) DATI.macro = null;
  if (n.alimentazione) { DATI.alimentazione = n.alimentazione; DATI.pasti = n.alimentazione.pasti || []; }
  else if (!DATI.alimentazioneLocale) DATI.alimentazione = null;
  if (Array.isArray(n.integratori)) DATI.integratori = n.integratori;
  if (n.integratoriSpunte) DATI.integratoriSpunte = n.integratoriSpunte;
  if (n.faseAlimentazione) DATI.faseAlimentazione = n.faseAlimentazione;
  if (n.profiloTelefono) DATI.profilo = n.profiloTelefono;
  if (n.anamnesiTelefono) DATI.anamnesiTelefono = n.anamnesiTelefono;
  if (n.limitazioniTelefono) DATI.limitazioniTelefono = n.limitazioniTelefono;
  if (n.questionarioUltimo) DATI.questionarioUltimo = n.questionarioUltimo;
  if (n.salute) DATI.salute = Object.assign({}, DATI.salute || {}, n.salute);
  if (n.recupero && n.recupero.oreSonno != null) {
    DATI.salute = Object.assign({}, DATI.salute || {}, { oreSonno: n.recupero.oreSonno });
    if (DATI.recupero) DATI.recupero.oreSonno = String(n.recupero.oreSonno).replace(".", ",");
  }
  /* Passo 97 — il ciclo: comanda la data salvata sul telefono (è lì che si
   * scrive); i numeri del PC valgono solo se il telefono non ha niente. */
  DATI.ciclo = componiCiclo(n);
  /* Passo 70 — la scheda e la settimana pubblicate dal PC. Se i numeri non le
     portano, DATI.allenamento resta quello del mockup: nessun valore inventato. */
  const al = n.allenamento;
  if (al && al.diagnosticaProgresso && !DATI.diagnosticaPubblicazione) DATI.diagnosticaPubblicazione = { settimaneFatte: al.settimaneFatte || {}, diagnosticaProgresso: al.diagnosticaProgresso };
  if (al && al.programma && al.programma.nome) DATI.programma = al.programma;
  if (al) {
    /* v2.17: pubblicazione PC non cambia scheda/settimana sotto un workout iniziato. */
    if (al.scheda && !stato.workoutIniziato) DATI.allenamento.scheda = String(al.scheda);
    if (al.settimana != null && Number(al.settimana) > 0 && !stato.workoutIniziato) DATI.allenamento.settimana = Number(al.settimana);
    if (al.settimane != null && Number(al.settimane) > 0) DATI.allenamento.settimane = Number(al.settimane);
  }
  /* Passo 71b — la griglia «Progresso» e i tasti delle schede seguono i numeri
   * veri: prima `corrente` restava 2 (mockup) e la scheda accesa era sempre la
   * C, quindi la pagina diceva S7 in una riga e S2 nella griglia. */
  DATI.progresso.forEach((l) => { l.corrente = DATI.allenamento.settimana; });
  /* Passo 72 — le settimane fatte, scheda per scheda. Se il PC non le manda
     (pubblicazione vecchia) la griglia torna al conteggio di prima e lo dice. */
  const sfGrezze = al && al.settimaneFatte && typeof al.settimaneFatte === "object" && !Array.isArray(al.settimaneFatte) ? al.settimaneFatte : null;
  const numeriSettimane = (x) => {
    if (Array.isArray(x)) return x.flatMap(numeriSettimane);
    if (x && typeof x === "object") return Object.keys(x).sort((a,b)=>Number(a)-Number(b)).flatMap((k)=>numeriSettimane(x[k]));
    if (typeof x === "string") return x.split(/[^0-9]+/).filter(Boolean).map(Number);
    return [Number(x)];
  };
  const sf = sfGrezze ? {} : null;
  if (sfGrezze) Object.keys(sfGrezze).forEach((k) => {
    const codice = String(k).trim().toUpperCase();
    if (!/^[A-D]$/.test(codice)) return;
    const settimane = [...new Set(numeriSettimane(sfGrezze[k]).filter((n)=>Number.isInteger(n)&&n>=1&&n<=52))].sort((a,b)=>a-b);
    if (settimane.length) sf[codice] = [...new Set([...(sf[codice]||[]),...settimane])].sort((a,b)=>a-b);
  });
  const pubblicate = !!sf && (al.settimaneFattePubblicate === true || Object.keys(sf).length > 0);
  const qualcuna = !!sf && Object.keys(sf).some((c) => Array.isArray(sf[c]) && sf[c].length > 0);
  DATI.grigliaAvviso = !pubblicate || !qualcuna;
  DATI.grigliaAvvisoTesto = !pubblicate
    ? "griglia non aggiornata: ripubblica dal PC"
    : "nessuna seduta di questo programma registrata ancora";
  const celleFatte = pubblicate ? Object.values(sf).flat().filter((w) => Number(w) <= DATI.allenamento.settimana).length : 0;
  const consigliataD = String(DATI.allenamento.scheda || "").toUpperCase() === "D" && DATI.allenamento.settimana === 1;
  if (consigliataD && pubblicate && celleFatte === 0) {
    DATI.grigliaAvviso = true;
    DATI.grigliaAvvisoTesto = "progresso non sincronizzato: A/B/C fatte nel logbook, attendo i colori reali dal PC";
  }
  const grigliaImplausibile = celleFatte > DATI.allenamento.settimana * 4;
  if (grigliaImplausibile) { DATI.grigliaAvviso = true; DATI.grigliaAvvisoTesto = "progresso non sincronizzato: attendo pubblicazione PC aggiornata"; }
  DATI.progressoSincronizzato = !DATI.grigliaAvviso;
  DATI.progresso.forEach((r) => {
    /* Numeri veri pubblicati: niente conteggi d'esempio. Vuoto pubblicato =
     * nessuna seduta reale di questo programma: tutto spento tranne oggi. */
    r.settimaneFatte = !grigliaImplausibile && pubblicate && Array.isArray(sf[r.codice]) ? sf[r.codice].filter((w) => Number(w) >= 1 && Number(w) <= DATI.allenamento.settimana) : [];
    if (pubblicate && !r.settimaneFatte.length) r.ultima = "—";
  });
  if (n.allenamento && Array.isArray(n.allenamento.perScheda)) {
    n.allenamento.perScheda.forEach((x) => {
      const riga = DATI.progresso.filter((l) => l.codice === x.codice)[0];
      if (riga) { riga.fatte = x.sedute; riga.ultima = n.allenamento.ultima ? breve(n.allenamento.ultima.data) : riga.ultima; }
    });
  }
  /* v2.14 — Logbook vero: prima restava il mockup 31/29/27 ottobre perché
   * applicaNumeri non toccava DATI.sedute. Ora usa logbookTelefono completo;
   * fallback seduteRecenti (max 20) per pubblicazioni precedenti. */
  const lb = n.logbookTelefono && Array.isArray(n.logbookTelefono.sedute) ? n.logbookTelefono : null;
  const grezzePc = lb ? lb.sedute : (Array.isArray(n.seduteRecenti) ? n.seduteRecenti : []);
  /* 24/12/2026 — le sedute salvate da QUESTO telefono si leggono dirette
   * (seduteTelefono proprie, mobile/sedute.js) e si uniscono a quelle del
   * PC con dedupe giorno+scheda: la seduta di oggi compare subito e resta
   * alla riapertura, senza aspettare la ripubblicazione del PC e senza
   * raddoppiare quando arriva. Lo storico vecchio del PC resta tutto. */
  const esclusioni = tutteEsclusioni();
  DATI.sedutePcGrezze = senzaCancellate(grezzePc, esclusioni);
  const proprie = senzaCancellate(Array.isArray(DATI.seduteProprieGrezze) ? DATI.seduteProprieGrezze : [], esclusioni);
  DATI.seduteProprieGrezze = proprie;
  /* Progresso anche dalle sedute proprie: la C di S2 fatta sul telefono
   * colora subito la griglia (viola), senza aspettare che il PC
   * ripubblichi settimaneFatte. Guardie come sul PC: programma diverso
   * fuori, prima dell'inizio fuori, senza programma e senza inizio
   * fuori (lo storico vecchio non colora il blocco nuovo). */
  const programmaCorrente = DATI.programma || {};
  const programmaIdCorrente = programmaCorrente.id || programmaCorrente.programmaId || null;
  const inizioGrezzo = programmaCorrente.inizio ? String(programmaCorrente.inizio).slice(0, 10) : null;
  const inizioProgramma = inizioGrezzo && /^\d{4}-\d{2}-\d{2}$/.test(inizioGrezzo) ? inizioGrezzo : null;
  proprie.forEach((p) => {
    const codice = String((p && p.codice) || "").trim().toUpperCase();
    const settimana = Number(p && p.settimana);
    if (!/^[A-D]$/.test(codice) || !Number.isInteger(settimana) || settimana < 1 || settimana > 8) return;
    const suoProgramma = (p && (p.programmaId || p.programId)) || null;
    if (programmaIdCorrente && suoProgramma && String(suoProgramma) !== String(programmaIdCorrente)) return;
    if (!suoProgramma && !inizioProgramma) return;
    const giorno = p && p.giorno ? String(p.giorno).slice(0, 10) : "";
    if (inizioProgramma && (!/^\d{4}-\d{2}-\d{2}$/.test(giorno) || giorno < inizioProgramma)) return;
    const riga = DATI.progresso.filter((r) => r.codice === codice)[0];
    if (!riga) return;
    if (!Array.isArray(riga.settimaneFatte)) riga.settimaneFatte = [];
    if (riga.settimaneFatte.indexOf(settimana) < 0) riga.settimaneFatte.push(settimana);
    riga.settimaneFatte = [...new Set(riga.settimaneFatte.map(Number)
      .filter((w) => Number.isInteger(w) && w >= 1 && w <= 8))].sort((a, b) => a - b);
  });
  const SD = window.BD_SEDUTE;
  const grezze = SD && typeof SD.unisciSeduteLogbook === "function" && proprie.length
    ? SD.unisciSeduteLogbook(DATI.sedutePcGrezze, proprie, esclusioni)
    : DATI.sedutePcGrezze.concat(proprie.filter((p) => !DATI.sedutePcGrezze.some((x) => x && x.giorno === p.giorno && String(x.codice || "").toUpperCase() === p.codice)));
  const ordinate = grezze.filter((x) => x && x.giorno).slice().sort((a,b) => String(b.giorno).localeCompare(String(a.giorno)) || String(b.completataIl || "").localeCompare(String(a.completataIl || "")));
  DATI.sedute = ordinate.map((x) => {
    const parti = String(x.giorno).split("-");
    const codice = String(x.codice || "—").toUpperCase();
    const settimana = Number(x.settimana) > 0 ? Number(x.settimana) : null;
    const tags = [];
    if (Number(x.esercizi) > 0) tags.push(Number(x.esercizi) + (Number(x.esercizi) === 1 ? " esercizio" : " esercizi"));
    if (Number(x.durataMinuti) > 0) tags.push("⏱ " + Number(x.durataMinuti) + " min");
    if (Number(x.volume) > 0) tags.push(Math.round(Number(x.volume)).toLocaleString("it-IT") + " kg volume");
    if (x.garmin) {
      if (Number(x.garmin.calorieAttive) >= 0 && x.garmin.calorieAttive != null) tags.push("⌚ " + Math.round(Number(x.garmin.calorieAttive)) + " kcal");
      if (Number(x.garmin.battitoMedio) > 0) tags.push("♥ " + Math.round(Number(x.garmin.battitoMedio)) + (Number(x.garmin.battitoMax) > 0 ? "/" + Math.round(Number(x.garmin.battitoMax)) : "") + " bpm");
    }
    if (x.fonte === "importata") tags.push("importata");
    return {
      id: x.id || null, giornoISO: x.giorno, codice, settimana,
      programmaNome: x.programmaNome || "Programma non registrato", programmaId: x.programmaId || null, fase: x.fase || null, schedaNome: x.schedaNome || null, fonte: x.fonte || null,
      giorno: parti[2] ? String(Number(parti[2])) : "—",
      mese: parti[1] ? MESI_BREVI[Number(parti[1]) - 1] : "",
      anno: parti[0] || "",
      titolo: "Scheda " + codice + (settimana ? " · S" + settimana : ""),
      completataIl: x.completataIl || null,
      dettaglioEsercizi: Array.isArray(x.dettaglioEsercizi) ? x.dettaglioEsercizi : null,
      esercizi: tags[0] || "",
      durata: Number(x.durataMinuti) > 0 ? Number(x.durataMinuti) + " min" : "—",
      tags
    };
  });
  /* v2.17 anti-perdita UI: una seduta appena salvata sul telefono non viene
   * rimpiazzata da una pubblicazione PC più povera/vecchia (prova 4 esercizi
   * che copriva la vera completa). Resta la riga più ricca stesso giorno+scheda. */
  if (DATI.sedutaLocaleRecente && rigaCancellata(DATI.sedutaLocaleRecente, esclusioni)) DATI.sedutaLocaleRecente = null;
  if (DATI.sedutaLocaleRecente) {
    const loc = DATI.sedutaLocaleRecente;
    const i = DATI.sedute.findIndex(x => x.giornoISO === loc.giornoISO && x.codice === loc.codice);
    const eserciziPub = i >= 0 ? (parseInt(DATI.sedute[i].esercizi,10) || 0) : 0;
    const eserciziLoc = parseInt(loc.esercizi,10) || 0;
    if (i < 0) DATI.sedute.unshift(loc);
    else if (eserciziLoc > eserciziPub) DATI.sedute[i] = loc;
    DATI.sedute.sort((a,b)=>String(b.giornoISO||"").localeCompare(String(a.giornoISO||"")));
  }
  /* La card Annulla resta finche' Alice non la usa o cancella altro: la
   * riga non torna da sola, quindi non si spegne da sola. */
  DATI.storicoEsercizi = n.storicoEserciziTelefono && typeof n.storicoEserciziTelefono === "object" ? JSON.parse(JSON.stringify(n.storicoEserciziTelefono)) : {};
  Object.values(DATI.storicoEsercizi).forEach((voce) => {
    if (voce && Array.isArray(voce.occorrenze)) {
      voce.occorrenze = voce.occorrenze.filter((o) => !rigaCancellata({ giorno: o.giorno, codice: o.codice }, esclusioni));
      voce.totale = Math.max(voce.occorrenze.length, Math.min(Number(voce.totale) || 0, voce.occorrenze.length));
    }
  });
  /* Storico anche dalle sedute proprie: trazioni S1 / 32x10 di oggi
   * entrano subito, senza aspettare il PC. Dedupe giorno+scheda+nome. */
  /* Seduta modificata con la matita (esercizio aggiunto/cancellato): le
   * occorrenze vecchie pubblicate dal PC per quel giorno+scheda non devono
   * far ricomparire l'esercizio cancellato nello storico. */
  proprie.filter((p) => p.modificataIl).forEach((p) => {
    const tenuti = new Set((p.dettaglioEsercizi || []).map((e) => chiaveStorico(e.nome)));
    Object.keys(DATI.storicoEsercizi).forEach((chiave) => {
      if (tenuti.has(chiave)) return;
      const voce = DATI.storicoEsercizi[chiave];
      if (voce && Array.isArray(voce.occorrenze)) {
        voce.occorrenze = voce.occorrenze.filter((o) => !(o.giorno === p.giorno && String(o.codice || "").toUpperCase() === p.codice));
        voce.totale = voce.occorrenze.length;
      }
    });
  });
  proprie.forEach((p) => {
    (p.dettaglioEsercizi || []).forEach((e) => {
      const chiave = chiaveStorico(e.nome); if (!chiave) return;
      const voce = DATI.storicoEsercizi[chiave] || (DATI.storicoEsercizi[chiave] = { nome: e.nome, occorrenze: [], totale: 0 });
      const occ = { giorno: p.giorno, codice: p.codice, settimana: p.settimana, serie: e.serie || [], nota: e.nota || null, fonte: null };
      const i = voce.occorrenze.findIndex((o) => o.giorno === occ.giorno && String(o.codice || "").toUpperCase() === occ.codice);
      if (i < 0) voce.occorrenze.push(occ);
      else {
        /* Unione serie per serie: una serie corpo libero (7 rep senza kg)
         * presente solo in una fonte non si perde contro l'altra. */
        const vecchia = voce.occorrenze[i];
        const serieVecchie = Array.isArray(vecchia.serie) ? vecchia.serie : [];
        const serieNuove = Array.isArray(occ.serie) ? occ.serie : [];
        const unite = [];
        for (let k = 0; k < Math.max(serieVecchie.length, serieNuove.length); k++) {
          const a = serieVecchie[k] || {}, b = serieNuove[k] || {};
          const u = Object.assign({}, a);
          ["kg", "reps", "repsTesto", "rpe", "rir", "fatto"].forEach((campo) => {
            if ((u[campo] == null || u[campo] === "" || u[campo] === false) && b[campo] != null && b[campo] !== "") u[campo] = b[campo];
          });
          if (u.kg === 0) u.kg = null;
          unite.push(u);
        }
        voce.occorrenze[i] = Object.assign({}, vecchia, { serie: unite, nota: vecchia.nota || occ.nota || null });
      }
      voce.occorrenze.sort((a,b) => String(b.giorno).localeCompare(String(a.giorno)));
      voce.totale = Math.max(voce.totale || 0, voce.occorrenze.length);
    });
  });
  /* Dettaglio per il tocco sul Logbook: sedute proprie lo portano gia';
   * per quelle del PC si ricompone dallo storico esercizio pubblicato
   * (stesso giorno+scheda), serie corpo libero incluse. */
  DATI.sedute.forEach((s) => {
    if (Array.isArray(s.dettaglioEsercizi) && s.dettaglioEsercizi.length) return;
    const dettaglio = [];
    Object.values(DATI.storicoEsercizi || {}).forEach((voce) => {
      const occ = voce && Array.isArray(voce.occorrenze)
        ? voce.occorrenze.find((o) => o.giorno === s.giornoISO && String(o.codice || "").toUpperCase() === s.codice)
        : null;
      if (occ && ((occ.serie || []).length || occ.nota)) dettaglio.push({ nome: voce.nome, nota: occ.nota || null, serie: occ.serie || [] });
    });
    if (dettaglio.length) s.dettaglioEsercizi = dettaglio;
  });
  DATI.logbookMeta = lb ? { totale: Math.max(Number(lb.totale) || 0, DATI.sedute.length), pubblicate: DATI.sedute.length, troncato: lb.troncato === true, ultima: (ordinate[0] && ordinate[0].giorno) || lb.ultima || null }
    : { totale: DATI.sedute.length, pubblicate: DATI.sedute.length, troncato: false, ultima: ordinate[0] && ordinate[0].giorno || null, ripiegoRecenti: true };
  /* v2.41 — con il Logbook vero in mano, la prossima si ricalcola qui. */
  aggiornaSchedaProssima();
  return true;
}

/* Sedute proprie del telefono (24/12/2026): arrivano dal cloud, si
 * uniscono al Logbook del PC e la schermata si aggiorna da sola se Alice
 * è in Logbook/Workout. Senza modulo o senza cloud non succede niente:
 * resta il Logbook pubblicato dal PC, nessuna riga inventata. */
function applicaSeduteProprie(elenco, esclusioniCloud) {
  const proprie = (Array.isArray(elenco) ? elenco : []).filter((x) => x && x.giorno && x.codice);
  if (Array.isArray(esclusioniCloud)) {
    DATI.esclusioniSedute = esclusioniCloud;
    /* La copia locale si allinea al cloud: una cancellazione fatta e
     * annullata altrove non resta appesa su questo telefono. */
    const locali = esclusioniLocali().filter((e) => esclusioniCloud.some((c) =>
      (e.id && c.id === e.id) || (e.data === c.data && String(e.scheda || "").toUpperCase() === String(c.scheda || "").toUpperCase())));
    scriviEsclusioniLocali(locali);
  }
  /* Anche elenco vuoto si applica: prima tornava senza toccare niente e
   * la seduta cancellata restava nelle proprie grezze, pronta a tornare
   * alla prossima applicaNumeri. */
  DATI.seduteProprieGrezze = proprie;
  /* Riunisce con l'ultima pubblicazione PC già in mano, senza rileggerla
   * e senza azzerare il resto dei numeri. */
  if (DATI.ultimiNumeri) applicaNumeri(DATI.ultimiNumeri);
  else if (proprie.length) applicaNumeri({ logbookTelefono: { sedute: [], totale: proprie.length, troncato: false } });
  else DATI.sedute = senzaCancellate(DATI.sedute || []);
  if (vista === "logbook" || vista === "workout") vai(vista, false);
  return true;
}
let seduteProprieInCorso = false;
let ultimaLetturaSeduteProprie = 0;
function caricaSeduteProprie(forza) {
  if (seduteProprieInCorso) return Promise.resolve(false);
  if (!forza && Date.now() - ultimaLetturaSeduteProprie < 30000) return Promise.resolve(false);
  ultimaLetturaSeduteProprie = Date.now();
  seduteProprieInCorso = true;
  return new Promise((risolvi) => {
    let giri = 0;
    const prova = setInterval(() => {
      giri += 1;
      const SD = window.BD_SEDUTE;
      if (SD && typeof SD.leggiSeduteProprie === "function") {
        clearInterval(prova);
        Promise.all([
          SD.leggiSeduteProprie({ finestra: window }),
          typeof SD.esclusioniLogbook === "function" ? SD.esclusioniLogbook().catch(() => null) : Promise.resolve(null)
        ])
          .then(([elenco, esclusioni]) => { seduteProprieInCorso = false; risolvi(applicaSeduteProprie(elenco, esclusioni)); })
          .catch(() => { seduteProprieInCorso = false; risolvi(false); });
      } else if (giri > 50) { clearInterval(prova); seduteProprieInCorso = false; risolvi(false); }
    }, 100);
  });
}

/* Passo 97 — lo stato del ciclo da mostrare.
 * Comanda la data salvata su questo telefono (è qui che si scrive); i numeri
 * pubblicati dal PC valgono solo se il telefono non ha niente. Senza nessuno
 * dei due resta null: la card dice che manca. */
function componiCiclo(n) {
  const C = window.BD_CICLO;
  if (C && typeof C.componiStato === "function") {
    try { return C.componiStato(window, n) || null; } catch (e) { /* ripiego sotto */ }
  }
  const c = n && n.ciclo;
  if (c && c.giorno != null) {
    return {
      registrato: true,
      inizio: c.ultima || null,
      durata: c.durata || 28,
      giorno: c.giorno,
      fase: c.fase ? { chiave: "", nome: c.fase } : null,
      oltre: !!c.oltre,
      prima: false
    };
  }
  return null;
}

/* Rilegge il ciclo dal telefono (memoria locale) e dice se è cambiato: serve
 * al primo giro, quando il modulo arriva con sync.js dopo il primo disegno. */
function aggiornaCiclo() {
  const C = window.BD_CICLO;
  if (!C || typeof C.stato !== "function") return false;
  let nuovo = null;
  try { nuovo = C.stato(window); } catch (e) { return false; }
  const prima = JSON.stringify(DATI.ciclo || null);
  if (nuovo && nuovo.registrato) DATI.ciclo = nuovo;
  else if (!DATI.ciclo) DATI.ciclo = nuovo || null;
  return JSON.stringify(DATI.ciclo || null) !== prima;
}
/* Se questo telefono ha perso la memoria locale (reinstallazione, un altro
 * browser), il primo giorno si rilegge dai documenti già scritti: è la stessa
 * raccolta `checkins` del check-in, non un ponte nuovo. Un errore non cambia
 * niente: la card resta «non registrata» e lo dice. */
function recuperaCiclo() {
  const C = window.BD_CICLO;
  if (!C || typeof C.leggiDalCloud !== "function") return;
  try {
    if (C.stato(window).registrato) return;
  } catch (e) {
    return;
  }
  C.leggiDalCloud({ finestra: window }).then((trovato) => {
    if (!trovato || !C.scrivi(window, trovato)) return;
    if (aggiornaCiclo()) vai(vista, false);
  }).catch(() => { /* niente: si resta sul «non registrato» */ });
}
function attendiCiclo() {
  const pronto = () => {
    if (aggiornaCiclo()) vai(vista, false);
    recuperaCiclo();
  };
  if (window.BD_CICLO) { pronto(); return; }
  let giri = 0;
  const attesa = setInterval(() => {
    giri += 1;
    if (window.BD_CICLO) {
      clearInterval(attesa);
      pronto();
    } else if (giri > 60) clearInterval(attesa);
  }, 100);
}

let numeriInCorso = false;
let ultimaLetturaNumeri = 0;
function caricaNumeri(forza) {
  if (numeriInCorso) return Promise.resolve({ stato: "in-corso" });
  if (!forza && Date.now() - ultimaLetturaNumeri < 10000) return Promise.resolve({ stato: "freno" });
  ultimaLetturaNumeri = Date.now();
  numeriInCorso = true;
  return new Promise((risolvi) => {
  let giri = 0;
  const prova = setInterval(() => {
    giri += 1;
    const P = window.BD_PRESCRIZIONE;
    if (P && typeof P.caricaNumeri === "function") {
      clearInterval(prova);
      P.caricaNumeri({ sdk: window.firebase, config: window.BD_B, finestra: window })
        .then((esito) => {
          numeriInCorso = false;
          /* Forma nuova: { stato, motivo, numeri }. Forma vecchia (per non
             rompere niente): direttamente i numeri, senza `stato`.
             Un esito { stato: "errore"|"vuoto", motivo } NON sono numeri:
             applicarlo spegneva la fascia «dati d'esempio» e sbloccava il
             Backup anche senza abbinamento col PC. */
          const n = esito && esito.numeri ? esito.numeri
            : (esito && !esito.stato ? esito : null);
          if (esito && esito.pubblicatoIl) DATI.pubblicatoIl = esito.pubblicatoIl;
          if (esito && esito.diagnostica) DATI.diagnosticaPubblicazione = esito.diagnostica;
          if (esito && esito.fonte) DATI.fontePubblicazione = esito.fonte;
          if (esito && typeof esito.messaggioAtleta === "string") DATI.messaggioAtleta = esito.messaggioAtleta;
          const letto = n && typeof n === "object" && applicaNumeri(n);
          if (!letto) {
            const stato = esito && esito.stato;
            DATI.motivoLettura = (esito && esito.motivo)
              || (stato === "vuoto" ? "il PC non ha ancora pubblicato" : "non leggo dal PC");
          }
          if (!["live", "salva", "feedback"].includes(vista)) vai(vista, false);
          risolvi(esito || { stato: "errore" });
        })
        .catch(() => { numeriInCorso = false; DATI.motivoLettura = "lettura non riuscita: riprova tra poco"; vai(vista, false); risolvi({ stato: "errore", motivo: DATI.motivoLettura }); });
    } else if (giri > 50) { clearInterval(prova); numeriInCorso = false; risolvi({ stato: "errore", motivo: "modulo sincronizzazione non pronto" }); }
  }, 100);
  });
}
async function sincronizzaOra(tasto) {
  if (tasto) { tasto.disabled = true; tasto.textContent = "Sincronizzo…"; }
  try {
    if (window.BD_SYNC && window.BD_SYNC.invia) window.BD_SYNC.invia();
    const esiti = await Promise.all([caricaNumeri(true), caricaSchede(true)]);
    const letto = esiti.some((e) => e && (e.stato === "letto" || e.numeri));
    vai(vista, false);
    if (!letto) toast("Sincronizzazione non riuscita: " + (DATI.motivoLettura || DATI.motivoSchede || "riprova tra poco"));
    else if (DATI.grigliaAvviso) toast("Letta l'ultima pubblicazione PC, ma il progresso non è ancora completo");
    else toast("✓ Sincronizzato: " + testoUltimaPubblicazione().replace("Ultima pubblicazione dal PC: ", ""));
  } finally {
    const nuovo = document.querySelector("[data-sincronizza-ora]");
    if (nuovo) { nuovo.disabled = false; nuovo.textContent = "Sincronizza ora"; }
  }
}

/* La data in alto è sempre quella vera del telefono: il «31 ott» del mockup
 * restava anche quando i numeri non erano ancora arrivati, e sembrava rotto. */
function dataVera() {
  try {
    const d = new Date();
    const giorni = ["Dom", "Lun", "Mar", "Mer", "Gio", "Ven", "Sab"];
    const mesi = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];
    /* Passo 78d — «Martedì 1 dic» con oggi 2: la data si calcola **a ogni
       disegno** dal telefono, e i numeri pubblicati dal PC non la sovrascrivono
       (quella è la data in cui il PC ha pubblicato, non oggi). */
    DATI.oggi.riga = giorni[d.getDay()] + " " + d.getDate() + " " + mesi[d.getMonth()];
    DATI.oggi.iso = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  } catch (e) { /* resta quella che c'è */ }
}
dataVera();
/* Cover o aperto (24/12/2026, screenshot Alice: banda nera, app piccola e
 * storta aprendo il Flip). Tre cause, tre correzioni:
 *  - la vecchia regola «h <= 700 = cover» scattava anche sul telefono
 *    APERTO con la tastiera Samsung fuori (412×~550): layout cover su
 *    schermo aperto. Ora conta solo il rapporto quasi quadrato della
 *    cover vera (474×524, rapporto ~0,9);
 *  - durante l'apertura Samsung riporta per qualche istante le misure
 *    vecchie della cover: un solo ricalcolo al primo resize restava
 *    «cover» per sempre. Si ricalcola subito e poi a raffica breve
 *    (rAF, 80/250/600 ms), con un solo timer in coda;
 *  - la tastiera accorcia visualViewport ma non innerHeight: per il
 *    rapporto si usa l'altezza PIENA (la più grande tra inner/client/
 *    visual), così la tastiera non cambia tipo di schermo.
 * La classe `schermo-aperto` è esplicita: il CSS tiene l'app a tutto
 * schermo anche da aperta, niente banda sotto. Golden rule intatta:
 * cover piena, una colonna, senza banda. */
function tipoSchermoDi(w, h) {
  const larghezza = Number(w) || 0;
  const altezza = Number(h) || 0;
  if (!(larghezza > 0) || !(altezza > 0)) return "aperto";
  const rapporto = larghezza / altezza;
  return rapporto >= 0.72 && rapporto <= 1.35 ? "cover" : "aperto";
}
function misureSchermo() {
  const vv = window.visualViewport;
  const w = Math.max(window.innerWidth || 0, document.documentElement.clientWidth || 0, vv ? vv.width || 0 : 0);
  const h = Math.max(window.innerHeight || 0, document.documentElement.clientHeight || 0, vv ? vv.height || 0 : 0);
  return { w: Math.round(w), h: Math.round(h) };
}
let tipoSchermoCorrente = "";
function aggiornaTipoSchermo() {
  const m = misureSchermo();
  const tipo = tipoSchermoDi(m.w, m.h);
  document.documentElement.dataset.viewport = m.w + "x" + m.h;
  document.documentElement.dataset.schermo = tipo;
  if (tipo === tipoSchermoCorrente) return tipo;
  tipoSchermoCorrente = tipo;
  document.documentElement.classList.toggle("schermo-cover", tipo === "cover");
  document.documentElement.classList.toggle("schermo-aperto", tipo === "aperto");
  return tipo;
}
let timerTipoSchermo = null;
function programmaAggiornaTipoSchermo() {
  aggiornaTipoSchermo();
  if (timerTipoSchermo) return;
  /* Raffica breve: le misure Samsung si assestano dopo l'apertura. Un
   * solo giro in coda, niente ridisegni pesanti a ogni resize. */
  const passi = [80, 250, 600];
  let i = 0;
  const giro = () => {
    aggiornaTipoSchermo();
    if (i < passi.length) { timerTipoSchermo = setTimeout(giro, passi[i]); i += 1; }
    else timerTipoSchermo = null;
  };
  if (window.requestAnimationFrame) window.requestAnimationFrame(() => aggiornaTipoSchermo());
  timerTipoSchermo = setTimeout(giro, passi[0]); i = 1;
}
aggiornaTipoSchermo();
window.addEventListener("resize", programmaAggiornaTipoSchermo);
window.addEventListener("orientationchange", programmaAggiornaTipoSchermo);
window.addEventListener("pageshow", programmaAggiornaTipoSchermo);
window.addEventListener("focus", programmaAggiornaTipoSchermo);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") programmaAggiornaTipoSchermo(); });
if (window.visualViewport) window.visualViewport.addEventListener("resize", programmaAggiornaTipoSchermo);

let vista = "casa";

/* Le date dei campi si riempiono con oggi, come nella tavola: nessun valore
 * inventato, solo la data vera del telefono al momento dell'apertura. */
function oggiISO() {
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function adessoLoc() {
  const d = new Date();
  return oggiISO() + "T" + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
}
function riempiDate() {
  const oggi = oggiISO();
  document.querySelectorAll('#schermo input[type="date"]').forEach((i) => {
    i.max = oggi;
    if (!i.value) i.value = oggi;
  });
  const quando = document.getElementById("allQuando");
  if (quando) quando.value = adessoLoc();
}
const stato = { esercizio: 1, workoutIniziato: false };

function build() {
  return (window.BD_B && window.BD_B.build) || "versione telefono";
}

/* --- testata: il marchio, il cloud, la campanella, il tema --------------- */
function testata() {
  return `<div class="top"><div class="brand"><div class="mark">${bot("idle", { head: 1 })}</div><div><b>Barbell diva</b><small>Lift. Slay. Repeat.</small></div></div><div class="acts"><div class="rb cloud" title="Dati sincronizzati con il PC">☁</div><div class="rb" data-vai="notifiche" title="Promemoria della Diva" aria-label="Promemoria della Diva">🔔</div><div class="rb" data-tema title="Passa dal tema scuro al chiaro">☾</div></div></div>`;
}

/* --- barra di navigazione: cinque voci, quella della schermata accesa ----- */
function barra(on) {
  return VOCI.map(([n, i]) => `<div class="${n === on ? "on" : ""}" data-nav="${n}">${sv(I[i])}${n}</div>`).join("");
}

/* v2.05 — il popup col messaggio della coach: il modulo arriva con
 * sync.js, quindi si prova e basta; se non c'è ancora, riproverà lui
 * all'arrivo o alla prossima entrata in Workout. */
function provaMessaggioAtletaDaAvvia() {
  const M = window.BD_MESSAGGIO_ATLETA;
  if (M && typeof M.provaPopup === "function") {
    try { return M.provaPopup({ daAvvia: true }) === true; } catch (e) { return false; }
  }
  return false;
}

/* v2.79 — il pre-workout dalla scheda: l'esercizio MOBILITÀ, con la sua
 * Descrizione/Setup, diventa la schermata da spuntare prima della Live
 * (mobile/preworkout.js). Se in scheda non c'è, vale il messaggio della coach. */
function provaPreworkoutDaAvvia() {
  const P = window.BD_PREWORKOUT;
  if (P && typeof P.provaDallAvvio === "function") {
    try { return P.provaDallAvvio({ dopo: () => vai("live"), volto: (espressione) => bot(espressione) }) === true; } catch (e) { return false; }
  }
  return false;
}

/* v2.19 — import Garmin/Health Connect automatico: il modulo arriva con
 * sync.js, quindi si aspetta un poco (max 4 s) e poi si prova. Throttling,
 * silenzio sui permessi e anti-duplicati stanno nel modulo; qui solo i
 * momenti giusti: ingresso in Altro e fine workout. L'apertura app la
 * gestisce il modulo stesso. Sul web non succede niente. */
function provaImportGarminAutomatico(motivo, giorno) {
  let giri = 0;
  const attendi = setInterval(() => {
    giri += 1;
    const H = window.BD_HEALTH_CONNECT;
    if (H && typeof H.importaHealthConnectAutomatico === "function") {
      clearInterval(attendi);
      try { H.importaHealthConnectAutomatico({ motivo, giorno }).catch(() => {}); } catch (e) { /* la schermata resta com'è */ }
    } else if (giri > 40) clearInterval(attendi);
  }, 100);
}

function vai(id, conStoria = true) {
  if (["live","recupero","salva"].indexOf(id) >= 0) stato.workoutIniziato = true;
  if (id === "fine") stato.workoutIniziato = false;
  const s = SCHERME[id] || SCHERME.casa;
  vista = SCHERME[id] ? id : "casa";
  dataVera();
  /* v2.93 — prima di buttare la schermata vecchia, memoria dei campi scritti. */
  ricordaBozzeMisure();
  const schermo = document.getElementById("schermo");
  schermo.innerHTML = s.html();
  schermo.dataset.vista = vista;
  document.getElementById("barra").innerHTML = barra(s.nav);
  const strati = document.getElementById("strati");
  strati.innerHTML = s.strati ? s.strati() : "";
  /* Questionario finale sopra la barra in basso: il footer Salta/Invia
   * non deve mai finire sotto la nav (cover 474x524, b2.73). */
  strati.classList.toggle("strati-feedback", vista === "feedback");
  schermo.scrollTop = 0;
  riempiDate();
  /* v2.93 — e subito dopo il ridisegno, la bozza torna nei campi. */
  rimettiBozzeMisure();
  agganciaSync();
  agganciaSchede();
  if (vista === "casa" || vista === "corpo" || vista === "circonferenze" || vista === "pliche") attendiStorico();
  if (vista === "workout" || vista === "logbook") caricaSeduteProprie();
  if (vista === "logbook") provaImportGarminAutomatico("logbook");
  if (vista === "workout") { caricaSchede(); caricaNumeri();
/* v2.55 — se la seduta era aperta quando la pagina si è ricaricata, si rientra. */
setTimeout(() => riprendiBozzaAllAvvio(false), 600); }
  if (vista === "notifiche") {
    let giriN = 0;
    const attendiN = setInterval(() => {
      giriN += 1;
      if (window.BD_NOTIFICHE && typeof window.BD_NOTIFICHE.montaNotifiche === "function") {
        clearInterval(attendiN);
        try { window.BD_NOTIFICHE.montaNotifiche({ documento: document, finestra: window }); } catch (e) { /* la schermata resta leggibile */ }
      } else if (giriN > 40) clearInterval(attendiN);
    }, 100);
  }
  if (vista === "altro") { caricaNumeri(); provaImportGarminAutomatico("altro"); }
  /* La card della settimana arriva dal modulo che si carica con sync.js: se non
   * è ancora pronto si aspetta (max 4 s), invece di perdere il montaggio. */
  if (vista === "live") {
    /* Passo 75 — la Live si riempie con la scheda vera: l'elenco degli esercizi,
     * le serie, i tempi e l'ultima seduta. Il modulo si aspetta (max 4 s) perché
     * arriva con sync.js; se non arriva, la Live resta con la sua scritta. */
    let giriLive = 0;
    const attendiLive = setInterval(() => {
      giriLive += 1;
      if (window.BD_LIVE_SCHEDA && typeof window.BD_LIVE_SCHEDA.monta === "function") {
        clearInterval(attendiLive);
        try { Promise.resolve(window.BD_LIVE_SCHEDA.monta({ documento: document, finestra: window })).then(() => ripristinaBozzaLive()).catch(() => {}); } catch (e) { /* la Live resta com'è */ }
      } else if (giriLive > 40) clearInterval(attendiLive);
    }, 100);
    let giri = 0;
    const attendi = setInterval(() => {
      giri += 1;
      if (window.BD_PRESCRIZIONE && typeof window.BD_PRESCRIZIONE.monta === "function") {
        clearInterval(attendi);
        try { window.BD_PRESCRIZIONE.monta({ documento: document, finestra: window }).catch(() => {}); } catch (e) { /* la Live vive lo stesso */ }
      } else if (giri > 40) clearInterval(attendi);
    }, 100);
  }
  /* Passo 77 — il recupero si monta come la Live: timer vero e sessione. */
  if (vista === "recupero") {
    let giriRec = 0;
    const attendiRec = setInterval(() => {
      giriRec += 1;
      if (window.BD_SESSIONE && typeof window.BD_SESSIONE.montaRecupero === "function") {
        clearInterval(attendiRec);
        try { window.BD_SESSIONE.montaRecupero({ documento: document, finestra: window }); } catch (e) { /* il recupero resta com'è */ }
      } else if (giriRec > 40) clearInterval(attendiRec);
    }, 100);
  } else if (window.BD_SESSIONE && window.BD_SESSIONE.fermaTimer) {
    window.BD_SESSIONE.fermaTimer();
  }
  /* v2.20 — Diva Bot viva solo in Live/recupero/salva; fuori si smonta. */
  if (window.BD_WORKOUT_VIVO && window.BD_WORKOUT_VIVO.suVista) { try { window.BD_WORKOUT_VIVO.suVista(vista); } catch (e) {} }
  if (conStoria && location.hash !== "#" + vista) {
    try { history.pushState(null, "", "#" + vista); } catch (e) { /* niente storia: la pagina vive lo stesso */ }
  }
}

function daHash() {
  const id = (location.hash || "#casa").slice(1);
  vai(id, false);
}

/* --- tema: scuro di partenza, chiaro con lo stesso interruttore ----------- */
function tgl() {
  const b = document.body;
  b.dataset.theme = b.dataset.theme === "light" ? "dark" : "light";
  aggiornaTema();
}

function aggiornaTema() {
  const chiaro = document.body.dataset.theme === "light";
  document.querySelectorAll("[data-tema]").forEach((n) => { n.textContent = chiaro ? "☀" : "☾"; });
  document.querySelectorAll("[data-tema-switch]").forEach((n) => n.classList.toggle("on", chiaro));
  const m = document.getElementById("colore-barra");
  if (m) m.setAttribute("content", chiaro ? "#c9a9e8" : "#070817");
}

/* --- un tocco su un gruppo di scelte: una sola accesa -------------------- */
function scegli(el) {
  const g = el.parentElement;
  if (!g) return;
  const era = el.classList.contains("on");
  Array.from(g.children).forEach((x) => x.classList.remove("on"));
  if (!era) el.classList.add("on");
  const carta = g.closest("[data-qs]");
  if (g.hasAttribute("data-q") && carta) {
    const v = [];
    carta.querySelectorAll("[data-q] .on").forEach((x) => v.push(+x.textContent));
    const m = v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
    const pill = document.getElementById("media-" + carta.dataset.qs);
    if (pill) pill.textContent = "Media: " + (m === null ? "—" : (m % 1 ? m.toFixed(1).replace(".", ",") : String(m)));
  }  if (window.BD_SYNC && window.BD_SYNC.aggiorna) window.BD_SYNC.aggiorna();
}

function toast(msg) {
  let t = document.querySelector(".toast");
  if (!t) { t = document.createElement("div"); t.className = "toast"; document.body.appendChild(t); }
  t.textContent = msg;
  t.classList.add("on");
  clearTimeout(t._tm);
  t._tm = setTimeout(() => t.classList.remove("on"), 2600);
}

/* --- passo 60: la card del check-in e il codice del telefono si agganciano
 * al modulo di sincronizzazione, se la pagina l'ha caricato. Senza modulo
 * (le prove che valutano solo questo file) la schermata resta com'è. ----- */
function agganciaSync() {
  const B = window.BD_SYNC;
  if (!B || !B.monta) return;
  B.monta({ documento: document, sdk: window.firebase, config: window.BD_B, adesso: () => new Date() });
}

/* --- v2.21: nessun tasto Salva finto -------------------------------------
 * Ogni data-salva/data-dettagli ha un salvataggio vero. `salvaFinto` resta
 * solo come rete di sicurezza per un tasto futuro non ancora agganciato:
 * lo dice onestamente invece di fingere un salvataggio. */
function salvaFinto(cosa) {
  toast("💾 " + cosa + ": non ancora collegato, non ho salvato niente.");
}

/* Copia locale delle schermate collegate: dopo un salvataggio vero la
 * schermata si aggiorna subito e alla riapertura non torna vuota in attesa
 * della ripubblicazione PC. La fonte vera resta il cloud (stesso giorno,
 * merge): la cache non crea doppioni e non cancella niente. */
/* --- v2.93 — bozza dei campi Misure/Pliche -------------------------------
 * Alice: «stavano scritte le circonferenze ma non ho fatto in tempo a salvare
 * che si sono tolte». La schermata si ridisegna da sola (sync, ritorno
 * dallo sfondo, micro-riavvio) e i campi non ancora salvati tornavano vuoti.
 * Qui si tiene una copia di quello che hai scritto e si rimette quando la
 * schermata torna: si cancella solo dopo un salvataggio riuscito. */
const CHIAVE_BOZZE_MISURE = "bd-b.v1.bozzeMisure";
const BOZZA_GIORNI = 7;
function leggiBozzeMisure() {
  try {
    const grezzo = window.localStorage && window.localStorage.getItem(CHIAVE_BOZZE_MISURE);
    const letto = grezzo ? JSON.parse(grezzo) : null;
    return letto && typeof letto === "object" ? letto : {};
  } catch (e) { return {}; }
}
function scriviBozzeMisure(tipo, bozza) {
  try { if (!window.localStorage) return; const tutte = leggiBozzeMisure(); tutte[tipo] = bozza; window.localStorage.setItem(CHIAVE_BOZZE_MISURE, JSON.stringify(tutte)); } catch (e) { /* resta la schermata */ }
}
function cancellaBozzaMisure(tipo) {
  try { if (!window.localStorage) return; const tutte = leggiBozzeMisure(); delete tutte[tipo]; window.localStorage.setItem(CHIAVE_BOZZE_MISURE, JSON.stringify(tutte)); } catch (e) { /* niente */ }
}
function cardDiSalvataggio(tipo) {
  const tasto = document.querySelector('[data-salva="' + tipo + '"]');
  return tasto ? tasto.closest(".card") : null;
}
/* Ricorda i campi della card aperta (circonferenze o pliche). */
function ricordaBozzeMisure() {
  [["circonferenze", "circonferenze"], ["pliche", "pliche"]].forEach((coppia) => {
    const card = cardDiSalvataggio(coppia[1]);
    if (!card) return;
    const campi = Array.prototype.slice.call(card.querySelectorAll("input"));
    if (!campi.length) return;
    const valori = campi.map((n) => String(n.value || ""));
    const scritto = valori.some((v) => v.trim());
    if (scritto) scriviBozzeMisure(coppia[0], { valori: valori, quando: Date.now() });
  });
}
/* Rimette la bozza nella card appena ridisegnata. */
function rimettiBozzeMisure() {
  const tutte = leggiBozzeMisure();
  ["circonferenze", "pliche"].forEach((tipo) => {
    const bozza = tutte[tipo];
    if (!bozza || !Array.isArray(bozza.valori)) return;
    if (bozza.quando && (Date.now() - bozza.quando) > BOZZA_GIORNI * 86400000) { cancellaBozzaMisure(tipo); return; }
    const card = cardDiSalvataggio(tipo);
    if (!card) return;
    const campi = Array.prototype.slice.call(card.querySelectorAll("input"));
    campi.forEach((n, i) => {
      const v = bozza.valori[i];
      if (v != null && String(v) !== "" && !n.value) n.value = v;
    });
  });
}
const CHIAVE_SCHERMATE = "bd-b.v1.schermateCollegate";
function leggiCacheSchermate() {
  try {
    const grezzo = window.localStorage && window.localStorage.getItem(CHIAVE_SCHERMATE);
    const letto = grezzo ? JSON.parse(grezzo) : null;
    return letto && typeof letto === "object" ? letto : {};
  } catch (e) { return {}; }
}
function scriviCacheSchermate(patch) {
  try {
    if (window.localStorage) window.localStorage.setItem(CHIAVE_SCHERMATE, JSON.stringify(Object.assign(leggiCacheSchermate(), patch)));
  } catch (e) { /* cloud resta la fonte vera */ }
}
function applicaCacheSchermate() {
  const c = leggiCacheSchermate();
  if (Array.isArray(c.passiGiorni) && c.passiGiorni.length) applicaPassiLocali(c.passiGiorni);
  if (c.alimentazione) { DATI.alimentazione = c.alimentazione; DATI.alimentazioneLocale = true; DATI.pasti = c.alimentazione.pasti || []; }
  if (c.macro) { DATI.macro = c.macro; DATI.macroLocale = true; }
  if (Array.isArray(c.integratori)) DATI.integratori = c.integratori;
  if (c.integratoriSpunte) DATI.integratoriSpunte = c.integratoriSpunte;
  if (c.faseAlimentazione) DATI.faseAlimentazione = c.faseAlimentazione;
  if (c.profilo) DATI.profilo = c.profilo;
  if (c.anamnesiTelefono) DATI.anamnesiTelefono = c.anamnesiTelefono;
  if (c.limitazioniTelefono) DATI.limitazioniTelefono = c.limitazioniTelefono;
  if (c.questionarioUltimo) DATI.questionarioUltimo = c.questionarioUltimo;
  if (c.nutrizioneOggi) DATI.nutrizioneOggi = c.nutrizioneOggi;
  if (c.salute) DATI.salute = Object.assign({}, DATI.salute || {}, c.salute);
}
function applicaPassiLocali(giorniVeri) {
  const giorni = (giorniVeri || []).slice().sort((a, b) => String(a.data).localeCompare(String(b.data)));
  if (!giorni.length) return;
  const ultimo = giorni[giorni.length - 1];
  const sette = giorni.slice(-7);
  DATI.passi = {
    reale: true, locale: true,
    media: Math.round((sette.reduce((a, x) => a + x.passi, 0) / sette.length) / 100) / 10 + "K/gg",
    giorni: sette.map((x) => [breve(x.data).split(" ")[0], Math.round(x.passi / 100) / 10]),
    giorniVeri: giorni,
    oggi: ultimo.data === oggiISO() ? ultimo.passi : null,
    ultimoTesto: ultimo.passi.toLocaleString("it-IT") + " passi · " + breve(ultimo.data)
  };
}
/* Dopo un salvataggio vero: DATI + cache si aggiornano subito, la
 * schermata ridisegna i valori e lo stato resta scritto sotto il tasto. */
function applicaDettaglioSalvato(tipo, esito) {
  if (!esito || !esito.ok || !esito.dettagli) return false;
  const d = esito.dettagli;
  if (tipo === "passi" && d.passi != null) {
    const prima = (DATI.passi && DATI.passi.giorniVeri) || leggiCacheSchermate().passiGiorni || [];
    const perData = {};
    prima.forEach((x) => { perData[x.data] = x; });
    perData[esito.giorno] = { data: esito.giorno, passi: d.passi };
    const giorni = Object.keys(perData).sort().map((k) => perData[k]);
    applicaPassiLocali(giorni);
    scriviCacheSchermate({ passiGiorni: giorni });
  }
  /* La qualità è del giorno in cui Alice l'ha scelta: se arrivano ore
   * di un altro giorno senza una qualità nuova, quella vecchia non
   * etichetta il sonno nuovo (niente «scarso» ereditato). */
  const giornoSonnoCambiato = Boolean(esito.giorno && (DATI.salute || {}).sonnoData &&
    String(esito.giorno) !== String((DATI.salute || {}).sonnoData));
  if (tipo === "sonno") {
    DATI.salute = Object.assign({}, DATI.salute || {}, {
      oreSonno: d.oreSonno != null ? d.oreSonno : (DATI.salute || {}).oreSonno,
      qualitaSonno: d.sonno != null ? d.sonno
        : giornoSonnoCambiato ? null : (DATI.salute || {}).qualitaSonno,
      sonnoData: esito.giorno
    });
    scriviCacheSchermate({ salute: DATI.salute });
  }
  if (tipo === "salute") {
    DATI.salute = Object.assign({}, DATI.salute || {}, {
      oreSonno: d.oreSonno != null ? d.oreSonno : (DATI.salute || {}).oreSonno,
      qualitaSonno: d.sonno != null ? d.sonno
        : d.qualitaSonno != null ? d.qualitaSonno
        : giornoSonnoCambiato ? null : (DATI.salute || {}).qualitaSonno,
      battitoRiposo: d.battitoRiposo != null ? d.battitoRiposo : (DATI.salute || {}).battitoRiposo,
      composizione: d.composizione || (DATI.salute || {}).composizione || null,
      pesoKg: d.peso && d.peso.kg != null ? d.peso.kg : (DATI.salute || {}).pesoKg,
      pesoData: d.peso && d.peso.kg != null ? esito.giorno : (DATI.salute || {}).pesoData,
      pesoFonte: d.salute && d.salute.pesoFonte ? d.salute.pesoFonte : (DATI.salute || {}).pesoFonte,
      sonnoData: esito.giorno
    });
    if (d.passi != null) applicaDettaglioSalvato("passi", { ok: true, giorno: esito.giorno, dettagli: { passi: d.passi } });
    scriviCacheSchermate({ salute: DATI.salute });
  }
  if (tipo === "alimentazione" && d.alimentazione) {
    DATI.alimentazione = Object.assign({}, d.alimentazione, {
      restano: d.alimentazione.target && d.alimentazione.target.kcal != null && d.alimentazione.mangiate != null
        ? Math.round(d.alimentazione.target.kcal - d.alimentazione.mangiate) : null
    });
    DATI.alimentazioneLocale = true;
    DATI.pasti = d.alimentazione.pasti || [];
    if (d.alimentazione.target) { DATI.macro = d.alimentazione.target; DATI.macroLocale = true; }
    scriviCacheSchermate({ alimentazione: DATI.alimentazione, macro: DATI.macro });
  }
  if (tipo === "fase-alimentazione" && d.faseAlimentazione) {
    DATI.faseAlimentazione = d.faseAlimentazione;
    scriviCacheSchermate({ faseAlimentazione: DATI.faseAlimentazione });
  }
  if (tipo === "integratori-elenco" && d.integratoriElenco) {
    DATI.integratori = d.integratoriElenco.voci || [];
    scriviCacheSchermate({ integratori: DATI.integratori });
  }
  if (tipo === "integratori-spunte" && d.integratoriSpunte) {
    DATI.integratoriSpunte = d.integratoriSpunte;
    scriviCacheSchermate({ integratoriSpunte: DATI.integratoriSpunte });
  }
  if (tipo === "profilo" && d.profilo) {
    DATI.profilo = d.profilo;
    if (d.profilo.nome) DATI.atleta.nome = d.profilo.nome;
    if (d.profilo.eta != null) DATI.atleta.eta = d.profilo.eta;
    if (d.profilo.altezza_cm != null) DATI.atleta.altezza_cm = d.profilo.altezza_cm;
    if (d.profilo.obiettivo) DATI.atleta.obiettivo = d.profilo.obiettivo;
    scriviCacheSchermate({ profilo: DATI.profilo });
  }
  if (tipo === "anamnesi" && d.anamnesiTelefono) {
    DATI.anamnesiTelefono = d.anamnesiTelefono;
    scriviCacheSchermate({ anamnesiTelefono: DATI.anamnesiTelefono });
  }
  if (tipo === "limitazioni" && d.limitazioni) {
    DATI.limitazioniTelefono = Object.assign({ data: esito.giorno }, d.limitazioni);
    scriviCacheSchermate({ limitazioniTelefono: DATI.limitazioniTelefono });
  }
  if (tipo === "questionario" && d.questionario) {
    DATI.questionarioUltimo = d.questionario;
    scriviCacheSchermate({ questionarioUltimo: DATI.questionarioUltimo });
  }
  if (tipo === "nutrizione" && d.nutrizione) {
    /* v2.88 — oggi e' fatto: la card lo sa e resta chiusa fino a domani. */
    DATI.nutrizioneOggi = Object.assign({}, d.nutrizione, { data: esito.giorno || d.nutrizione.data || oggiISO() });
    scriviCacheSchermate({ nutrizioneOggi: DATI.nutrizioneOggi });
  }
  return true;
}

/* Backup locale vero: esporta/importa le copie di questo telefono. */
function chiaviLocaliTelefono() {
  const chiavi = [];
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k && (k.indexOf("bd-b.v1.") === 0 || k.indexOf("bd.") === 0)) chiavi.push(k);
    }
  } catch (e) { /* niente memoria locale */ }
  return chiavi.sort();
}
function ultimoBackupTesto() {
  try {
    const v = window.localStorage && window.localStorage.getItem("bd-b.v1.ultimoBackupFile");
    return v ? "ultimo file: " + v : "nessun file esportato ancora da questo telefono";
  } catch (e) { return "nessun file esportato ancora da questo telefono"; }
}
function esportaBackupLocale() {
  const stato = document.querySelector("[data-backup-stato]");
  try {
    const dati = {};
    chiaviLocaliTelefono().forEach((k) => { dati[k] = window.localStorage.getItem(k); });
    const contenuto = JSON.stringify({ app: "Barbell Diva B", tipo: "backup-telefono-locale", esportatoIl: new Date().toISOString(), build: build(), dati }, null, 2);
    const blob = new Blob([contenuto], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "barbell-diva-telefono-" + oggiISO() + ".json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    try { window.localStorage.setItem("bd-b.v1.ultimoBackupFile", oggiISO()); } catch (e) {}
    if (stato) stato.textContent = "✓ Backup esportato: " + Object.keys(dati).length + " voci locali di questo telefono. I dati nel cloud non sono stati toccati.";
    const ultimo = document.querySelector("[data-backup-ultimo]");
    if (ultimo) ultimo.textContent = ultimoBackupTesto();
    return true;
  } catch (e) {
    if (stato) stato.textContent = "Non esportato: " + ((e && e.message) || "errore sconosciuto");
    return false;
  }
}
function importaBackupLocale(file) {
  const stato = document.querySelector("[data-backup-stato]");
  if (!file) return;
  const lettore = new FileReader();
  lettore.onload = () => {
    try {
      const letto = JSON.parse(String(lettore.result || ""));
      const dati = letto && letto.dati && typeof letto.dati === "object" ? letto.dati : null;
      if (!dati) throw new Error("il file non è un backup del telefono Barbell Diva");
      let quante = 0;
      Object.keys(dati).forEach((k) => {
        if ((k.indexOf("bd-b.v1.") === 0 || k.indexOf("bd.") === 0) && typeof dati[k] === "string") {
          window.localStorage.setItem(k, dati[k]);
          quante += 1;
        }
      });
      applicaCacheSchermate();
      if (stato) stato.textContent = "✓ Backup importato: " + quante + " voci locali ripristinate. I dati nel cloud non sono stati cancellati né duplicati.";
      toast("💾 Backup importato sul telefono");
    } catch (e) {
      if (stato) stato.textContent = "Non importato: " + ((e && e.message) || "file non leggibile");
    }
  };
  lettore.readAsText(file);
}
function cancellaLocaleTelefono() {
  const stato = document.querySelector("[data-backup-cancella-stato]");
  const chiavi = chiaviLocaliTelefono();
  if (!window.confirm("Cancello " + chiavi.length + " copie locali di questo telefono? I dati nel cloud e sul PC restano.")) {
    if (stato) stato.textContent = "Niente cancellato.";
    return false;
  }
  chiavi.forEach((k) => { try { window.localStorage.removeItem(k); } catch (e) {} });
  if (stato) stato.textContent = "✓ Copie locali cancellate (" + chiavi.length + "). Cloud e PC intatti: rientra con Google e i dati tornano.";
  toast("🗑️ Dati locali del telefono cancellati · cloud intatto");
  return true;
}

/* Schermo acceso vero (Wake Lock), con stato onesto se non supportato. */
let wakeLockAttivo = null;
async function alternaSchermoAcceso(tasto) {
  const stato = document.querySelector("[data-schermo-acceso-stato]");
  if (wakeLockAttivo) {
    try { await wakeLockAttivo.release(); } catch (e) {}
    wakeLockAttivo = null;
    tasto.classList.remove("on"); tasto.setAttribute("aria-checked", "false");
    if (stato) stato.textContent = "Schermo libero: si spegne come al solito.";
    return false;
  }
  if (!navigator.wakeLock || typeof navigator.wakeLock.request !== "function") {
    if (stato) stato.textContent = "Questo browser non sa tenere lo schermo acceso: nell'app Android riprova da qui.";
    toast("Schermo acceso non supportato qui");
    return false;
  }
  try {
    wakeLockAttivo = await navigator.wakeLock.request("screen");
    wakeLockAttivo.addEventListener && wakeLockAttivo.addEventListener("release", () => {
      wakeLockAttivo = null;
      const t = document.querySelector("[data-schermo-acceso]");
      if (t) { t.classList.remove("on"); t.setAttribute("aria-checked", "false"); }
    });
    tasto.classList.add("on"); tasto.setAttribute("aria-checked", "true");
    if (stato) stato.textContent = "✓ Schermo acceso finché l'app resta aperta.";
    return true;
  } catch (e) {
    if (stato) stato.textContent = "Non riesco a tenere lo schermo acceso: " + ((e && e.message) || "permesso negato");
    return false;
  }
}

/* Passo 91 — la pesata: salvataggio vero e conto rispetto alla precedente.
 * Il modulo `mobile/peso.js` legge la schermata, scrive `dettagli.peso` nello
 * stesso documento del giorno che il PC già legge, e torna il testo del delta. */
function testoPeriodo(giorni) {
  const M = window.BD_PESO;
  if (!M || typeof M.testoPeriodo !== "function") return "";
  try { return M.testoPeriodo(giorni) || ""; } catch (e) { return ""; }
}

/* Passo 94 — lo storico del peso e delle misure. La lista ordinata (dalla
 * pesata più recente in giù) viene dal modulo `mobile/storico-misure.js`:
 * quello che è nei documenti del giorno, quello salvato su questo telefono e,
 * per il peso, quello che il PC pubblica. Una pesata con data vecchia si
 * inserisce al suo posto, non in cima. */
function storicoPesoHTML() {
  const S = window.BD_STORICO;
  if (!S || typeof S.istantanea !== "function") return '<div class="sub">Carico lo storico…</div>';
  return S.righePeso(S.istantanea(window, DATI.peso).peso);
}

function storicoCircHTML() {
  const S = window.BD_STORICO;
  if (!S || typeof S.istantanea !== "function") return '<div class="sub">Carico lo storico…</div>';
  return S.righeCirconferenze(S.istantanea(window, DATI.peso).circonferenze);
}

function storicoPlicheHTML() {
  const S = window.BD_STORICO;
  if (!S || typeof S.istantanea !== "function" || typeof S.righePliche !== "function") return '<div class="sub">Carico lo storico…</div>';
  return S.righePliche(S.istantanea(window, DATI.peso).pliche);
}

/* Passo 126 — lo storico dei mesi scorsi (l'Excel di Alice e qualunque CSV con
 * una data per riga): le due righe della card leggono la memoria
 * dell'importatore (`bd.import.storico.v1`), così dopo la prima volta si legge
 * quando è entrato e quante date, senza rifare niente. */
function importStoricoFatto() {
  const I = window.BD_IMPORT_STORICO;
  if (!I || typeof I.stato !== "function") return false;
  const s = I.stato(window);
  return !!(s && s.fatto);
}

function testoImportStorico() {
  const I = window.BD_IMPORT_STORICO;
  /* Il modulo si carica dopo di noi (è un module, come sync.js): finché non
   * c'è, la riga parla di cosa entra — non di un guasto che non c'è. */
  if (!I || typeof I.testoStato !== "function") return "Qui entrano le date del tuo Excel: peso (kg), circonferenze (cm) e pliche (mm), una riga per data.";
  try { return I.testoStato(window); } catch (e) { return ""; }
}

/* L'import vero: un giro di date, con la scrittura di sync.js. Il risultato
 * resta scritto nella card (date, campi, valori lasciati i suoi) e lo storico
 * si ridisegna, senza riaprire la pagina. */
function importaStorico(promessa, tasto) {
  const stato = document.querySelector("[data-import-stato]");
  const I = window.BD_IMPORT_STORICO;
  if (tasto) tasto.disabled = true;
  if (stato) { stato.className = "sub"; stato.textContent = "Sto importando… una data per volta, non chiudere."; }
  Promise.resolve(promessa).then((esito) => {
    if (tasto) tasto.disabled = false;
    if (stato) {
      stato.className = "sub";
      stato.textContent = I && typeof I.testoEsito === "function"
        ? I.testoEsito(esito)
        : (esito && esito.ok ? "✓ importato" : "Non importato: " + ((esito && esito.motivo) || "errore sconosciuto"));
    }
    const pill = document.querySelector("[data-import-pill]");
    if (pill && esito && esito.ok) { pill.className = "pill ok"; pill.textContent = "importato"; }
    if (!esito || !esito.ok) { toast("Import non riuscito: " + ((esito && esito.motivo) || "errore sconosciuto")); return; }
    toast("📥 " + (esito.scritte || 0) + (esito.scritte === 1 ? " data importata" : " date importate") + " · arrivano al PC");
    disegnaStorico();
    caricaStorico(true);
  }).catch((e) => {
    if (tasto) tasto.disabled = false;
    if (stato) stato.textContent = "Import non riuscito: " + ((e && e.message) || "errore sconosciuto");
  });
}

/* Il file scelto a mano: si legge come testo e passa dallo stesso lettore. */
function importaStoricoDaFile(file) {
  const I = window.BD_IMPORT_STORICO;
  if (!I) return;
  if (!file) return;
  const lettore = new FileReader();
  lettore.onload = () => importaStorico(I.importa({ testo: String(lettore.result || ""), finestra: window }), null);
  lettore.onerror = () => {
    const stato = document.querySelector("[data-import-stato]");
    if (stato) stato.textContent = "Il file non si legge: scegli un CSV.";
  };
  lettore.readAsText(file);
}

/* Dopo l'import che parte da solo all'apertura: card e storico si
 * aggiornano senza chiedere niente ad Alice (`window.BD_IMPORT_STORICO.auto`
 * chiama questa). */
function aggiornaDopoImport() {
  disegnaStorico();
  caricaStorico(true);
  const pill = document.querySelector("[data-import-pill]");
  if (pill) { pill.className = "pill ok"; pill.textContent = "importato"; }
  const stato = document.querySelector("[data-import-stato]");
  if (stato) stato.textContent = testoImportStorico();
}

function disegnaStorico() {
  const S = window.BD_STORICO;
  if (!S) return;
  const s = S.istantanea(window, DATI.peso);
  const peso = document.querySelector("[data-storico-peso]");
  if (peso) peso.innerHTML = S.righePeso(s.peso);
  const circ = document.querySelector("[data-storico-circ]");
  if (circ) circ.innerHTML = S.righeCirconferenze(s.circonferenze);
  const pli = document.querySelector("[data-storico-pliche]");
  if (pli && typeof S.righePliche === "function") pli.innerHTML = S.righePliche(s.pliche);
}

/* Il grafico legge DATI.peso: qui lo si ricostruisce da TUTTE le pesate vere,
 * in ordine crescente. Senza pesate non si disegna una linea inventata:
 * `reale` resta false. */
function trendDaElenco(elenco) {
  return (Array.isArray(elenco) ? elenco : [])
    .slice()
    .sort((a, b) => (a.giorno < b.giorno ? -1 : a.giorno > b.giorno ? 1 : 0))
    .map((r) => ({ data: r.giorno, kg: r.kg }));
}

function firmaPeso(elenco) {
  return (Array.isArray(elenco) ? elenco : []).map((x) => (x.giorno || x.data) + ":" + x.kg).join("|");
}

function applicaStoricoPeso(elenco) {
  const trend = trendDaElenco(elenco);
  if (!trend.length) {
    DATI.peso = { reale: false, attuale: null, media7: "—", trend: [], giorni: [], storico: [] };
    return;
  }
  const sette = trend.slice(-7);
  const media = Math.round((sette.reduce((s, x) => s + x.kg, 0) / sette.length) * 10) / 10;
  const ordinati = (Array.isArray(elenco) ? elenco : []).slice()
    .sort((a, b) => (a.giorno < b.giorno ? 1 : a.giorno > b.giorno ? -1 : 0));
  DATI.peso = {
    reale: true,
    attuale: trend[trend.length - 1].kg,
    media7: media.toFixed(1).replace(".", ","),
    trend: trend.map((x) => x.kg),
    giorni: trend,
    storico: ordinati.slice(0, 5).map((r) => ({ data: breve(r.giorno), iso: r.giorno, nota: r.nota || "", kg: r.kg }))
  };
}

/* Senza il modulo dello storico (una pagina vecchia in cache) la pesata
 * appena salvata aggiorna comunque il grafico: si riparte dai giorni noti. */
function applicaPesoSalvato(esito) {
  if (!esito || !esito.ok) return;
  const p = DATI.peso && typeof DATI.peso === "object" ? DATI.peso : {};
  const giorni = (Array.isArray(p.giorni) ? p.giorni : [])
    .filter((x) => x && x.data !== esito.giorno)
    .concat([{ data: esito.giorno, kg: esito.kg }]);
  applicaStoricoPeso(giorni.map((x) => ({ giorno: x.data, kg: x.kg, nota: "" })));
}

/* Una lettura del cloud ogni tanto, non a ogni disegno: `forza` la pretende
 * subito dopo un salvataggio o una cancellazione. Se lo storico cambia forma
 * il grafico si ridisegna una volta e si ferma (nessun giro infinito). */
let storicoQuando = 0;
let storicoInCorso = false;
function caricaStorico(forza) {
  const S = window.BD_STORICO;
  if (!S || typeof S.leggiStorico !== "function" || storicoInCorso) return;
  const adesso = Date.now();
  if (!forza && adesso - storicoQuando < 60000) return;
  storicoQuando = adesso;
  storicoInCorso = true;
  S.leggiStorico({ finestra: window, peso: DATI.peso }).then((esito) => {
    storicoInCorso = false;
    const ora = S.istantanea(window, DATI.peso);
    const prima = firmaPeso(DATI.peso && DATI.peso.giorni);
    const dopo = firmaPeso(trendDaElenco(ora.peso));
    if (prima !== dopo) {
      applicaStoricoPeso(ora.peso);
      if (vista === "casa" || vista === "corpo" || vista === "circonferenze" || vista === "pliche") vai(vista, false);
      return;
    }
    disegnaStorico();
    if (!esito.ok) {
      const nodo = document.querySelector("[data-storico-peso]");
      if (nodo && !ora.peso.length) {
        nodo.innerHTML = '<div class="sub">Non riesco a leggere lo storico dal cloud (' + String(esito.motivo || "errore") + '): resta quello salvato su questo telefono.</div>';
      }
    }
  }).catch(() => { storicoInCorso = false; });
}

function attendiStorico() {
  if (window.BD_STORICO) { disegnaStorico(); caricaStorico(); return; }
  let giri = 0;
  const attesa = setInterval(() => {
    giri += 1;
    if (window.BD_STORICO) {
      clearInterval(attesa);
      disegnaStorico();
      caricaStorico();
    } else if (giri > 40) clearInterval(attesa);
  }, 100);
}

/* Il cestino: prima chiede, poi cancella davvero. Il "No" ridisegna la lista
 * com'era; se la cancellazione fallisce la riga resta e il motivo si dice. */
function chiediCancella(tipo, giorno, riga) {
  const S = window.BD_STORICO;
  if (!S || !riga) return;
  const quando = S.dataBreve(giorno);
  const cosa = tipo === "peso" ? "la pesata" : tipo === "pliche" ? "le pliche" : "le misure";
  riga.dataset.conferma = tipo + ":" + giorno;
  riga.innerHTML = "<div>" + quando + "<small>Cancello " + cosa + " del " + quando + "? Il dato sparisce dal giorno.</small></div>" +
    '<div class="hist-azioni">' +
    '<button type="button" class="conf-si" data-cancella-si="' + tipo + '" data-giorno="' + giorno + '">Sì, cancella</button>' +
    '<button type="button" class="conf-no" data-cancella-no="1">No</button></div>';
}

function eseguiCancella(tipo, giorno, bottone) {
  const S = window.BD_STORICO;
  if (!S || typeof S.cancella !== "function") { toast("Storico non collegato: riapri la pagina"); return; }
  const riga = bottone ? bottone.closest("[data-conferma]") : null;
  if (bottone) bottone.disabled = true;
  const stato = riga ? riga.querySelector("small") : null;
  if (stato) stato.textContent = "Sto cancellando…";
  S.cancella({ tipo, giorno }).then((esito) => {
    if (!esito.ok) {
      toast("Non cancellata: " + esito.motivo);
      disegnaStorico();
      return;
    }
    toast(tipo === "peso"
      ? "Pesata del " + S.dataBreve(giorno) + " cancellata"
      : tipo === "pliche"
        ? "Pliche del " + S.dataBreve(giorno) + " cancellate"
        : "Misure del " + S.dataBreve(giorno) + " cancellate");
    applicaStoricoPeso(S.istantanea(window, DATI.peso).peso);
    vai(vista, false);
  });
}

function salvaPesoVera(tasto) {
  const nodo = document.querySelector("[data-peso-delta]");
  const M = window.BD_PESO;
  if (!M || typeof M.salva !== "function") {
    if (nodo) nodo.textContent = "Peso non collegato: riapri la pagina e riprova.";
    return;
  }
  if (tasto) tasto.disabled = true;
  if (nodo) { nodo.className = "sub"; nodo.textContent = "Sto salvando…"; }
  M.salva({ documento: document, peso: DATI.peso, atleta: DATI.atleta }).then((esito) => {
    if (!esito.ok) {
      if (tasto) tasto.disabled = false;
      if (nodo) { nodo.className = "sub"; nodo.textContent = "Non salvato: " + esito.motivo; }
      return;
    }
    const S = window.BD_STORICO;
    if (S && typeof S.istantanea === "function") applicaStoricoPeso(S.istantanea(window, DATI.peso).peso);
    else applicaPesoSalvato(esito);
    vai("corpo");
    const dopo = document.querySelector("[data-peso-delta]");
    if (dopo) {
      /* Passo 96b — segno e percentuale, senza colore: il giudizio dipende
       * dalla fase (bulk, cut, mantenimento) e le fasi non ci sono ancora. */
      dopo.className = "sub";
      dopo.textContent = "✓ Pesata del " + breve(esito.giorno) + " salvata · " + esito.testo;
    }
    caricaStorico(true);
  }).catch((e) => {
    if (tasto) tasto.disabled = false;
    if (nodo) { nodo.className = "sub"; nodo.textContent = "Non salvato: " + ((e && e.message) || "errore sconosciuto"); }
  });
}

/* Passo 97 — il primo giorno del ciclo si salva davvero.
 *
 * `oggi` (il tasto «È iniziato oggi») scrive la data del telefono; l'altro
 * tasto legge il campo: così si può spostare la data quando il ciclo arriva
 * prima o dopo. Il modulo `mobile/ciclo.js` valida, scrive in locale e manda
 * il dato al PC con lo stesso documento del check-in; qui si ridisegna la
 * card e si dice cosa è successo, compreso «sul telefono sì, al PC non
 * ancora».
 */
function salvaCicloVera(oggi) {
  const C = window.BD_CICLO;
  const nota = () => document.querySelector("[data-ciclo-stato]");
  if (!C || typeof C.salva !== "function") {
    const n = nota();
    if (n) n.textContent = "Ciclo non collegato: riapri la pagina e riprova.";
    return;
  }
  const campoData = document.getElementById("cicloData");
  const campoDurata = document.getElementById("cicloDurata");
  const inizio = oggi ? oggiISO() : String((campoData && campoData.value) || "");
  const durata = String((campoDurata && campoDurata.value) || "").trim();
  const prima = nota();
  if (prima) { prima.textContent = "Sto salvando…"; prima.setAttribute("data-esito", "attesa"); }
  C.salva({
    finestra: window,
    documento: document,
    inizio: inizio,
    durata: durata || undefined,
    sdk: window.firebase,
    config: window.BD_B
  }).then((esito) => {
    if (!esito.ok) {
      const n = nota();
      if (n) { n.textContent = esito.motivo; n.setAttribute("data-esito", "errore"); }
      toast("Ciclo non salvato: " + esito.motivo);
      return;
    }
    DATI.ciclo = esito.stato;
    vai("casa", false);
    const dopo = nota();
    const testo = C.riepilogo(esito);
    if (dopo) {
      dopo.textContent = testo;
      dopo.setAttribute("data-esito", esito.cloud && esito.cloud.salvato ? "ok" : "solo-telefono");
    }
    toast("🌸 " + testo);
  }).catch((e) => {
    const n = nota();
    if (n) { n.textContent = "Salvataggio non riuscito: " + ((e && e.message) || "errore sconosciuto"); n.setAttribute("data-esito", "errore"); }
  });
}

/* Le circonferenze: stesso documento del giorno, stesse chiavi della
 * schermata (`data-cm`). Se il salvataggio non va, la schermata lo dice. */
function salvaCircoVera(tasto) {
  const stato = document.querySelector("[data-circ-stato]");
  const S = window.BD_STORICO;
  if (!S || typeof S.salvaCirconferenze !== "function") {
    if (stato) stato.textContent = "Misure non collegate: riapri la pagina e riprova.";
    return;
  }
  if (tasto) tasto.disabled = true;
  if (stato) { stato.className = "sub"; stato.textContent = "Sto salvando…"; }
  S.salvaCirconferenze({ documento: document, finestra: window }).then((esito) => {
    if (tasto) tasto.disabled = false;
    if (!esito.ok) {
      if (stato) { stato.className = "sub"; stato.textContent = "Non salvato: " + esito.motivo; }
      return;
    }
    if (stato) {
      stato.className = "sub";
      stato.textContent = "✓ Misure del " + breve(esito.giorno) + " salvate · " + esito.quante + (esito.quante === 1 ? " voce" : " voci");
    }
    /* v2.93 — salvato: la bozza non serve più (niente valori vecchi al ritorno). */
    cancellaBozzaMisure("circonferenze");
    disegnaStorico();
    caricaStorico(true);
  }).catch((e) => {
    if (tasto) tasto.disabled = false;
    if (stato) { stato.className = "sub"; stato.textContent = "Non salvato: " + ((e && e.message) || "errore sconosciuto"); }
  });
}

/* Le pliche: stesso documento del giorno, stesse chiavi della schermata
 * (`data-pl` + `data-r`). Se il salvataggio non va, la schermata lo dice. */
/* v2.90 (Alice, 29/12/2026) — la foto del report Fitdays («Dati misurati»):
 * il plugin nativo legge il testo (solo APK), il lettore puro trova data e
 * circonferenze, i campi si riempiono e Alice controlla prima di salvare. */
function importaFitdaysDaFoto(file) {
  const stato = document.querySelector("[data-fitdays-stato]");
  const S = window.BD_STORICO;
  if (!file) return;
  if (!S || typeof S.importaCirconferenzeDaImmagine !== "function") {
    if (stato) stato.textContent = "Import da foto non collegato: riapri la pagina e riprova.";
    return;
  }
  if (stato) { stato.className = "sub"; stato.textContent = "Leggo la foto… qualche secondo."; }
  S.importaCirconferenzeDaImmagine({ file: file, documento: document, finestra: window }).then((esito) => {
    if (!stato) return;
    if (esito && esito.ok) {
      stato.textContent = typeof S.testoFitdays === "function" ? S.testoFitdays(esito) : "✓ Circonferenze lette: controlla e salva.";
      ricordaBozzeMisure();
      toast("📷 Circonferenze lette da Fitdays: controlla e salva");
      return;
    }
    stato.textContent = "Non importato: " + ((esito && esito.motivo) || "non ho letto niente nella foto");
  }).catch((e) => {
    if (stato) stato.textContent = "Import non riuscito: " + ((e && e.message) || "errore sconosciuto");
  });
}

function salvaPlicheVera(tasto) {
  const stato = document.querySelector("[data-pliche-stato]");
  const S = window.BD_STORICO;
  if (!S || typeof S.salvaPliche !== "function") {
    if (stato) stato.textContent = "Pliche non collegate: riapri la pagina e riprova.";
    return;
  }
  if (tasto) tasto.disabled = true;
  if (stato) { stato.className = "sub"; stato.textContent = "Sto salvando…"; }
  S.salvaPliche({ documento: document, finestra: window }).then((esito) => {
    if (tasto) tasto.disabled = false;
    if (!esito.ok) {
      if (stato) { stato.className = "sub"; stato.textContent = "Non salvato: " + esito.motivo; }
      return;
    }
    cancellaBozzaMisure("pliche");
    if (stato) {
      stato.className = "sub";
      stato.textContent = "✓ Pliche del " + breve(esito.giorno) + " salvate · " + esito.siti +
        (esito.siti === 1 ? " sito" : " siti") + (esito.somma != null ? " · somma " + String(esito.somma).replace(".", ",") + " mm" : "");
    }
    disegnaStorico();
    caricaStorico(true);
  }).catch((e) => {
    if (tasto) tasto.disabled = false;
    if (stato) { stato.className = "sub"; stato.textContent = "Non salvato: " + ((e && e.message) || "errore sconosciuto"); }
  });
}


/* v2.15 — storico esercizio vero + feedback/durata veri. */
const escHtml=(v)=>String(v==null?"":v).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
function chiaveStorico(nome){ return (String(nome||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/\b\d+\s*[x×]\s*\d*\b/g," ").replace(/[^\p{L}\p{N}\s]/gu," ").replace(/\s+/g," ").trim()); }
function nomeEsercizioCorrente(){
  const S=window.BD_SESSIONE; try{const snap=S&&S.snapshot&&S.snapshot();const e=snap&&snap.esercizi&&snap.esercizi.find(x=>x.indice===snap.corrente);if(e&&e.nome&&chiaveStorico(e.nome)!=="esercizio libero")return e.nome;}catch(e){}
  const bl=document.querySelector(".setblk"); const nomeBl=bl?(bl.dataset.esercizio||((bl.querySelector("h4")||{}).textContent||"").trim()):""; if(nomeBl&&chiaveStorico(nomeBl)!=="esercizio libero")return nomeBl;
  return DATI.allenamento.esercizio||"Esercizio";
}
function mostraStoricoEsercizio(){
  document.querySelector("[data-storico-esercizio-modal]")?.remove();
  const nome=nomeEsercizioCorrente(); const chiave=chiaveStorico(nome);
  const alias={"pendulum glutei":"pendulum focus glutei","pendulum focus gluteo":"pendulum focus glutei","squat jump":"jump squat","pendaly row":"pendlay row","tapins roulant":"tapis roulant"};
  let voce=(DATI.storicoEsercizi||{})[alias[chiave]||chiave];
  if(!voce&&chiave){ const k=Object.keys(DATI.storicoEsercizi||{}).find((x)=>x&&(chiave.indexOf(x)===0||x.indexOf(chiave)===0)); if(k)voce=DATI.storicoEsercizi[k]; }
  const occ=voce&&Array.isArray(voce.occorrenze)?voce.occorrenze:[];
  const righe=occ.length?occ.map(o=>{
    const serie=(o.serie||[]).map(x=>[x.kg!=null&&Number(x.kg)>0?String(x.kg).replace(".",",")+" kg":null,x.reps!=null?x.reps+" rep":(x.repsTesto?x.repsTesto+" rep":null),x.rpe!=null?"RPE "+x.rpe:null,x.rir!=null?"RIR "+x.rir:null].filter(Boolean).join(" · ")).filter(Boolean).join("<br>");
    return `<div class="card" style="margin:8px 0"><div class="ch"><b>${escHtml(breve(o.giorno))} ${escHtml(String(o.giorno||"").slice(0,4))}</b><span class="pill">Scheda ${escHtml(o.codice||"—")}${o.settimana?" · S"+escHtml(o.settimana):""}</span>${o.fonte?'<span class="pill">importata</span>':""}</div>${serie?`<div class="sub">${serie}</div>`:'<div class="sub">Nessuna serie segnata quel giorno.</div>'}${o.nota?`<div class="note" data-storico-nota>📝 <b>La tua nota</b> · ${escHtml(o.nota)}</div>`:""}</div>`;
  }).join(""):'<div class="card"><div class="sub">Nessuna occorrenza.</div></div>';
  const velo=document.createElement("div");velo.className="mo mo-messaggio";velo.setAttribute("data-storico-esercizio-modal","1");velo.setAttribute("role","dialog");velo.setAttribute("aria-modal","true");
  velo.innerHTML=`<div class="modal messaggio-atleta" style="max-height:88dvh;overflow:auto"><div class="messaggio-testa"><div class="bubble messaggio-fumetto">Ecco le ultime volte, diva 💜</div><div class="bot messaggio-bot">${bot("focus")}</div></div><div class="eyebrow">Storico esercizio</div><h3 style="font-size:20px">${escHtml(voce?voce.nome:nome)}</h3><div class="sub">${occ.length?occ.length+" occorrenze recenti"+(voce.totale>occ.length?" su "+voce.totale:""):""}</div>${righe}<button type="button" class="btn" data-storico-chiudi>Chiudi</button></div>`;
  (document.getElementById("strati")||document.body).appendChild(velo);
  velo.querySelector("[data-storico-chiudi]").addEventListener("click",()=>velo.remove());
  velo.addEventListener("click",e=>{if(e.target===velo)velo.remove();});
  return true;
}

/* v2.16 — anteprima scheda oggi + cestino Logbook. */
function mostraAnteprimaOggi(){
  document.querySelector("[data-anteprima-oggi-modal]")?.remove();
  const al=DATI.allenamento; const S=window.BD_SESSIONE;
  let esercizi=[];
  try{const snap=S&&S.snapshot&&S.snapshot(); if(snap&&!snap.libero)esercizi=snap.esercizi||[];}catch(e){}
  const righe=esercizi.length?esercizi.map((e,i)=>{
    const r=e.riga||{}; const serie=r.serie||(e.righe?e.righe.length:"—"); const rip=r.ripetizioni||r.rip||"—";
    const kg=r.kg?" · "+String(r.kg).replace(".",",")+" kg":""; const nota=r.note||r.nota||e.nota||"";
    return `<div class="card" style="margin:8px 0"><div class="ch"><b>${i+1}. ${escHtml(e.nome||"Esercizio")}</b><span class="pill">${escHtml(serie)}×${escHtml(rip)}${escHtml(kg)}</span></div>${r.distretto?`<div class="sub">${escHtml(r.distretto)}</div>`:""}${nota?`<div class="sub">📝 ${escHtml(nota)}</div>`:""}</div>`;
  }).join(""):'<div class="card"><div class="sub">Gli esercizi non sono ancora arrivati dal PC: sincronizza e riprova, non invento la scheda.</div></div>';
  const velo=document.createElement("div");velo.className="mo mo-messaggio";velo.setAttribute("data-anteprima-oggi-modal","1");velo.setAttribute("role","dialog");velo.setAttribute("aria-modal","true");
  velo.innerHTML=`<div class="modal messaggio-atleta" style="max-height:88dvh;overflow:auto"><div class="messaggio-testa"><div class="bubble messaggio-fumetto">Ecco chi vuole ucciderti la giornata, diva 😈💜</div><div class="bot messaggio-bot">${bot("focus")}</div></div><div class="eyebrow">Anteprima di oggi</div><h3 style="font-size:20px">Scheda ${escHtml(al.scheda)} · S${escHtml(al.settimana)}</h3><div class="sub">${escHtml((DATI.programma&&DATI.programma.nome)||"Programma non registrato")} · ${esercizi.length} esercizi</div>${righe}<button type="button" class="btn" data-anteprima-avvia>▶ Avvia workout</button><button type="button" class="btn sec" data-anteprima-chiudi>Chiudi</button></div>`;
  (document.getElementById("strati")||document.body).appendChild(velo);
  velo.querySelector("[data-anteprima-chiudi]").addEventListener("click",()=>velo.remove());
  velo.querySelector("[data-anteprima-avvia]").addEventListener("click",()=>{velo.remove(); if(!provaPreworkoutDaAvvia() && !provaMessaggioAtletaDaAvvia())vai("live");});
  velo.addEventListener("click",e=>{if(e.target===velo)velo.remove();});
  return true;
}
/* Tocco su una seduta del Logbook: esercizi, carichi, serie, rep, note.
 * Serie corpo libero senza kg: si vedono le rep (7 rep), mai «0 kg». */
function mostraDettaglioSeduta(indice){
  const seduta=(DATI.sedute||[])[Number(indice)]; if(!seduta)return false;
  document.querySelector("[data-dettaglio-seduta-modal]")?.remove();
  const dettaglio=Array.isArray(seduta.dettaglioEsercizi)?seduta.dettaglioEsercizi:[];
  const fmtSerie=(x)=>[x.kg!=null&&Number(x.kg)>0?String(x.kg).replace(".",",")+" kg":null,x.reps!=null?x.reps+" rep":(x.repsTesto?x.repsTesto+" rep":null),x.rpe!=null?"RPE "+x.rpe:null,x.rir!=null?"RIR "+x.rir:null,x.fatto?"✓":null].filter(Boolean).join(" · ");
  const righe=dettaglio.length?dettaglio.map((e,i)=>{
    const serie=(e.serie||[]).map(fmtSerie).filter(Boolean);
    return `<div class="card" style="margin:8px 0"><div class="ch"><b>${i+1}. ${escHtml(e.nome||"Esercizio")}</b>${serie.length?`<span class="pill">${serie.length} ${serie.length===1?"serie":"serie"}</span>`:""}</div>${serie.length?`<div class="sub">${serie.map((s2,j)=>"S"+(j+1)+" · "+escHtml(s2)).join("<br>")}</div>`:""}${e.nota?`<div class="note">📝 ${escHtml(e.nota)}</div>`:""}</div>`;
  }).join(""):`<div class="card"><div class="sub">${escHtml((seduta.tags||[]).join(" · ")||seduta.esercizi||"—")}</div></div>`;
  const velo=document.createElement("div");velo.className="mo mo-messaggio";velo.setAttribute("data-dettaglio-seduta-modal","1");velo.setAttribute("role","dialog");velo.setAttribute("aria-modal","true");
  velo.innerHTML=`<div class="modal messaggio-atleta" style="max-height:88dvh;overflow:auto"><div class="eyebrow">Logbook</div><h3 style="font-size:20px">${escHtml(seduta.titolo)} · ${escHtml(seduta.giorno)} ${escHtml(seduta.mese)} ${escHtml(seduta.anno||"")}</h3><div class="sub">📋 ${escHtml(seduta.programmaNome||"Programma non registrato")}</div>${righe}<button type="button" class="btn sec" data-dettaglio-seduta-chiudi>Chiudi</button></div>`;
  (document.getElementById("strati")||document.body).appendChild(velo);
  velo.querySelector("[data-dettaglio-seduta-chiudi]").addEventListener("click",()=>velo.remove());
  velo.addEventListener("click",e=>{if(e.target===velo)velo.remove();});
  return true;
}

/* Matita Logbook: modifica carichi/serie/rep/note, aggiunge e cancella
 * esercizi, risalva la stessa seduta. Cancellare qui toglie solo la carta:
 * diventa vero con «Salva modifiche», chiudendo non cambia niente. */
function mostraModificaSeduta(indice){
  const seduta=(DATI.sedute||[])[Number(indice)]; if(!seduta)return false;
  document.querySelector("[data-modifica-seduta-modal]")?.remove();
  const dettaglio=Array.isArray(seduta.dettaglioEsercizi)?seduta.dettaglioEsercizi:[];
  const val=(v)=>v==null?"":String(v).replace(".",",");
  const nomiNoti=[...new Set((DATI.sedute||[]).flatMap(x=>(x.dettaglioEsercizi||[]).map(e=>String(e.nome||"").trim())).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"it"));
  const rigaSerie=(x,j)=>`<div class="row" style="gap:6px;margin-top:8px" data-mod-serie="${j}" data-fatto="${x&&x.fatto?"1":""}"><span class="sub" style="align-self:center" data-mod-serie-nome>S${j+1}</span><input class="in" style="flex:1;min-width:0" inputmode="decimal" data-mod-campo="kg" value="${escHtml(val(x?x.kg:null))}" placeholder="kg" aria-label="kg"><input class="in" style="flex:1;min-width:0" inputmode="decimal" data-mod-campo="reps" value="${escHtml(val(x?(x.reps!=null?x.reps:x.repsTesto):null))}" placeholder="rep" aria-label="rep"><input class="in" style="flex:1;min-width:0" inputmode="decimal" data-mod-campo="rpe" value="${escHtml(val(x?x.rpe:null))}" placeholder="RPE" aria-label="RPE"><input class="in" style="flex:1;min-width:0" inputmode="decimal" data-mod-campo="rir" value="${escHtml(val(x?x.rir:null))}" placeholder="RIR" aria-label="RIR"></div>`;
  const cartaEsercizio=(e,i)=>`<div class="card" style="margin:8px 0" data-mod-esercizio="${i}"><div class="row" style="gap:6px;align-items:center"><b data-mod-esercizio-nome>${i+1}.</b><input class="in" style="flex:1;min-width:0;font-weight:700" data-mod-nome list="mod-esercizi-noti" value="${escHtml(e?e.nome||"":"")}" placeholder="Nome esercizio" aria-label="Nome esercizio"><button type="button" class="trash" style="width:44px;height:44px;flex:none" data-mod-cancella-esercizio aria-label="Cancella esercizio ${escHtml(e?e.nome||"":"")}" title="Cancella esercizio">${sv(I.trash)}</button></div>${((e&&e.serie&&e.serie.length)?e.serie:[null]).map(rigaSerie).join("")}<button type="button" class="btn sec" style="margin-top:8px" data-mod-aggiungi-serie>+ Serie</button><textarea class="ta" style="margin-top:8px" data-mod-nota placeholder="Nota">${escHtml(e?e.nota||"":"")}</textarea></div>`;
  const velo=document.createElement("div");velo.className="mo mo-messaggio";velo.setAttribute("data-modifica-seduta-modal","1");velo.setAttribute("role","dialog");velo.setAttribute("aria-modal","true");
  velo.innerHTML=`<div class="modal messaggio-atleta" style="max-height:88dvh;overflow:auto"><div class="eyebrow">Logbook</div><h3 style="font-size:20px">✏️ ${escHtml(seduta.titolo)} · ${escHtml(seduta.giorno)} ${escHtml(seduta.mese)} ${escHtml(seduta.anno||"")}</h3><datalist id="mod-esercizi-noti">${nomiNoti.map(n=>`<option value="${escHtml(n)}"></option>`).join("")}</datalist><div data-mod-lista>${dettaglio.map(cartaEsercizio).join("")}</div><button type="button" class="btn sec" style="width:100%" data-mod-aggiungi-esercizio>+ Aggiungi esercizio</button><div class="sub" data-modifica-stato role="status"></div><div class="row"><button type="button" class="btn sec" data-modifica-chiudi>Chiudi</button><button type="button" class="btn" style="flex:1.6" data-modifica-salva>Salva modifiche</button></div></div>`;
  (document.getElementById("strati")||document.body).appendChild(velo);
  const lista=velo.querySelector("[data-mod-lista]");
  const rinumera=()=>{Array.from(lista.querySelectorAll("[data-mod-esercizio]")).forEach((blocco,i)=>{blocco.dataset.modEsercizio=String(i);const n=blocco.querySelector("[data-mod-esercizio-nome]");if(n)n.textContent=(i+1)+".";Array.from(blocco.querySelectorAll("[data-mod-serie]")).forEach((riga,j)=>{riga.dataset.modSerie=String(j);const sn=riga.querySelector("[data-mod-serie-nome]");if(sn)sn.textContent="S"+(j+1);});});};
  lista.addEventListener("click",(ev)=>{
    const cestino=ev.target.closest("[data-mod-cancella-esercizio]");
    if(cestino){cestino.closest("[data-mod-esercizio]")?.remove();rinumera();return;}
    const piuSerie=ev.target.closest("[data-mod-aggiungi-serie]");
    if(piuSerie){const blocco=piuSerie.closest("[data-mod-esercizio]");const j=blocco.querySelectorAll("[data-mod-serie]").length;piuSerie.insertAdjacentHTML("beforebegin",rigaSerie(null,j));rinumera();}
  });
  velo.querySelector("[data-mod-aggiungi-esercizio]").addEventListener("click",()=>{
    lista.insertAdjacentHTML("beforeend",cartaEsercizio(null,lista.querySelectorAll("[data-mod-esercizio]").length));
    rinumera();
    const nuovo=lista.querySelector("[data-mod-esercizio]:last-child [data-mod-nome]");
    if(nuovo){nuovo.scrollIntoView({block:"center"});nuovo.focus();}
  });
  velo.querySelector("[data-modifica-chiudi]").addEventListener("click",()=>velo.remove());
  velo.addEventListener("click",e=>{if(e.target===velo)velo.remove();});
  velo.querySelector("[data-modifica-salva]").addEventListener("click",async(ev)=>{
    const btn=ev.currentTarget; const stato=velo.querySelector("[data-modifica-stato]");
    const blocchi=Array.from(lista.querySelectorAll("[data-mod-esercizio]"));
    const nuovo=[];
    for(const blocco of blocchi){
      const nome=String((blocco.querySelector("[data-mod-nome]")||{}).value||"").trim();
      const serie=Array.from(blocco.querySelectorAll("[data-mod-serie]")).map((riga)=>{
        const leggi=(campo)=>{const n=riga.querySelector('[data-mod-campo="'+campo+'"]');const t=String(n?n.value:"").trim().replace(",",".");return t===""?null:(Number.isFinite(Number(t))?Number(t):t);};
        return {kg:leggi("kg"),reps:leggi("reps"),rpe:leggi("rpe"),rir:leggi("rir"),fatto:riga.dataset.fatto==="1"};
      }).filter(x=>x.kg!=null||x.reps!=null||x.rpe!=null||x.rir!=null||x.fatto);
      const nota=String((blocco.querySelector("[data-mod-nota]")||{}).value||"").trim()||null;
      if(!nome&&(serie.length||nota)){stato.textContent="Scrivi il nome dell'esercizio aggiunto.";blocco.querySelector("[data-mod-nome]")?.focus();return;}
      if(nome&&(serie.length||nota))nuovo.push({nome,nota,serie});
    }
    if(!nuovo.length){stato.textContent="Lascia almeno un esercizio.";return;}
    const M=window.BD_SEDUTE;
    if(!M||typeof M.modificaLogbook!=="function"){stato.textContent="Non salvato: riapri l'app e riprova.";return;}
    btn.disabled=true;btn.textContent="Salvo…";
    const esito=await M.modificaLogbook(seduta,nuovo);
    if(!esito||!esito.ok){btn.disabled=false;btn.textContent="Salva modifiche";stato.textContent="Non salvato: "+((esito&&esito.motivo)||"riprova");return;}
    seduta.dettaglioEsercizi=nuovo;
    velo.remove();toast("✏️ Seduta modificata");vai("logbook",false);caricaSeduteProprie(true);
  });
  return true;
}
function mostraConfermaCancellaSeduta(indice){
  const seduta=(DATI.sedute||[])[Number(indice)]; if(!seduta)return false;
  document.querySelector("[data-conferma-cancella-seduta]")?.remove();
  const velo=document.createElement("div");velo.className="mo mo-messaggio";velo.setAttribute("data-conferma-cancella-seduta","1");velo.setAttribute("role","dialog");velo.setAttribute("aria-modal","true");
  velo.innerHTML=`<div class="modal messaggio-atleta"><div class="messaggio-testa"><div class="bubble messaggio-fumetto">Sicura diva? La faccio sparire dal Logbook 🗑️</div><div class="bot messaggio-bot" data-espressione="worried">${bot("worried")}</div></div><div class="eyebrow">Cancella seduta</div><h3 style="font-size:20px">${escHtml(seduta.titolo)} · ${escHtml(seduta.giorno)} ${escHtml(seduta.mese)} ${escHtml(seduta.anno||"")}</h3><p class="messaggio-testo">Programma: <b>${escHtml(seduta.programmaNome||"Programma non registrato")}</b>. Sparisce da telefono, PC, progresso e storico; non torna con le sincronizzazioni. Subito dopo puoi annullare.</p><button type="button" class="btn sec" data-cancella-seduta-no>No, tienila</button><button type="button" class="btn out" style="border-color:#ff6b8a;color:#ff6b8a" data-cancella-seduta-si>Sì, cancella</button><div class="sub" data-cancella-seduta-stato role="status"></div></div>`;
  (document.getElementById("strati")||document.body).appendChild(velo);
  velo.querySelector("[data-cancella-seduta-no]").addEventListener("click",()=>velo.remove());
  velo.querySelector("[data-cancella-seduta-si]").addEventListener("click",async(ev)=>{
    const btn=ev.currentTarget;btn.disabled=true;btn.textContent="Cancello…";
    const M=window.BD_SEDUTE;
    const esito=M&&M.cancellaLogbook?await M.cancellaLogbook(seduta):{ok:false,motivo:"modulo sedute non collegato"};
    if(!esito.ok){btn.disabled=false;btn.textContent="Sì, cancella";velo.querySelector("[data-cancella-seduta-stato]").textContent="Non cancellata: "+(esito.motivo||"riprova");return;}
    DATI.ultimaCancellata={seduta,indice:Number(indice)};
    /* Tombstone locale subito + via da OGNI fonte in memoria: pubblicazione
     * PC, proprie, riga locale, storico, bozza dello stesso giorno+scheda.
     * Cosi' nessuna sincronizzazione la rimette, tra 2 secondi o tra 2 giorni. */
    aggiungiEsclusioneLocale({ id: seduta.id || (seduta.giornoISO + "-" + seduta.codice), data: seduta.giornoISO || null, scheda: seduta.codice || null, quando: esito.quando || new Date().toISOString() });
    DATI.sedute=DATI.sedute.filter(x=>x!==seduta);
    DATI.seduteProprieGrezze=senzaCancellate(DATI.seduteProprieGrezze||[]);
    DATI.sedutePcGrezze=senzaCancellate(DATI.sedutePcGrezze||[]);
    if(DATI.ultimiNumeri&&DATI.ultimiNumeri.logbookTelefono&&Array.isArray(DATI.ultimiNumeri.logbookTelefono.sedute))DATI.ultimiNumeri.logbookTelefono.sedute=senzaCancellate(DATI.ultimiNumeri.logbookTelefono.sedute);
    if(DATI.ultimiNumeri&&Array.isArray(DATI.ultimiNumeri.seduteRecenti))DATI.ultimiNumeri.seduteRecenti=senzaCancellate(DATI.ultimiNumeri.seduteRecenti);
    if(DATI.sedutaLocaleRecente&&rigaCancellata(DATI.sedutaLocaleRecente))DATI.sedutaLocaleRecente=null;
    Object.values(DATI.storicoEsercizi||{}).forEach((voce)=>{ if(voce&&Array.isArray(voce.occorrenze))voce.occorrenze=voce.occorrenze.filter((o)=>!(o.giorno===seduta.giornoISO&&String(o.codice||"").toUpperCase()===seduta.codice)); });
    try{ const b=bozzaLiveSalvata(); if(b&&b.giorno===seduta.giornoISO&&String(b.scheda||"").toUpperCase()===seduta.codice)cancellaBozzaLive(); }catch(e){}
    if(DATI.logbookMeta){DATI.logbookMeta.pubblicate=DATI.sedute.length;DATI.logbookMeta.totale=Math.max(0,(DATI.logbookMeta.totale||1)-1);DATI.logbookMeta.ultima=DATI.sedute[0]&&DATI.sedute[0].giornoISO||null;}
    const riga=DATI.progresso.find(r=>r.codice===seduta.codice);
    if(riga&&seduta.settimana&&!DATI.sedute.some(x=>x.codice===seduta.codice&&Number(x.settimana)===Number(seduta.settimana)))riga.settimaneFatte=(riga.settimaneFatte||[]).filter(w=>Number(w)!==Number(seduta.settimana));
    velo.remove();toast("🗑️ Seduta cancellata · Annulla nel Logbook se cambi idea");vai("logbook",false);caricaSeduteProprie(true);
  });
  return true;
}
async function annullaCancellazioneSeduta(){
  const ultima=DATI.ultimaCancellata; if(!ultima)return false;
  const M=window.BD_SEDUTE;
  const esito=M&&M.ripristinaLogbook?await M.ripristinaLogbook(ultima.seduta):{ok:false,motivo:"modulo sedute non collegato"};
  if(!esito.ok){toast("Non ripristinata: "+(esito.motivo||"riprova"));return false;}
  togliEsclusioneLocale(ultima.seduta);
  DATI.sedute.splice(Math.min(ultima.indice,DATI.sedute.length),0,ultima.seduta);
  if(DATI.logbookMeta){DATI.logbookMeta.pubblicate=DATI.sedute.length;DATI.logbookMeta.totale=(DATI.logbookMeta.totale||0)+1;}
  DATI.ultimaCancellata=null;toast("↩ Seduta ripristinata, diva 💜");vai("logbook",false);
  /* Rilettura vera: la riga torna anche nelle fonti, non solo a schermo. */
  caricaSeduteProprie(true); caricaNumeri(true); return true;
}
let orariSeduta={inizio:null,fine:null};
function segnaOrarioSeduta(tipo,tasto){
  const ora=new Date(); orariSeduta[tipo]=ora.toISOString();
  if(tasto)tasto.textContent=(tipo==="inizio"?"▶ Inizio ":"■ Fine ")+String(ora.getHours()).padStart(2,"0")+":"+String(ora.getMinutes()).padStart(2,"0");
  const stato=document.querySelector("[data-feedback-stato]");
  if(stato){const d=durataSedutaMinuti();stato.textContent=d?"Durata calcolata: "+d+" min":"Orario "+tipo+" segnato.";}
  aggiornaFeedbackPendente();
  return orariSeduta[tipo];
}
function durataSedutaMinuti(){
  if(!orariSeduta.inizio||!orariSeduta.fine)return null;
  const ms=new Date(orariSeduta.fine)-new Date(orariSeduta.inizio);
  return ms>0?Math.max(1,Math.round(ms/60000)):null;
}
/* Seduta non ancora nel cloud (salvataggio interrotto aprendo il Flip):
 * si salva dallo snapshot autosalvato, poi il questionario. Mai
 * cancellare bozza/pendente prima che la seduta esista davvero. */
async function assicuraSedutaSalvata(pend) {
  if (!pend || pend.id) return pend;
  const M = window.BD_SEDUTE;
  if (!M || typeof M.salvaDaSnapshot !== "function") return null;
  const esito = await M.salvaDaSnapshot(pend.snapshot, {
    giorno: pend.giorno, scheda: pend.scheda, settimana: pend.settimana
  });
  if (!esito || !esito.ok) return null;
  salvaFeedbackPendente(esito);
  return feedbackPendente();
}
async function inviaFeedbackSeduta(salta){
  const stato=document.querySelector("[data-feedback-stato]");
  aggiornaFeedbackPendente();
  let pend=feedbackPendente();
  if(pend && !pend.id){
    if(stato)stato.textContent="Salvo allenamento…";
    pend=await assicuraSedutaSalvata(pend);
    if(!pend){if(stato)stato.textContent="Non salvato: riprova.";return false;}
  }
  if(salta){cancellaFeedbackPendente();cancellaBozzaLive();vai("fine");return true;}
  const M=window.BD_SEDUTE;
  if(!M||typeof M.salvaFeedback!=="function"){if(stato)stato.textContent="Feedback non collegato: riapri l'app e riprova, la seduta resta salvata.";return false;}
  const valori={};
  document.querySelectorAll("[data-rate]").forEach(r=>{const on=r.querySelector(".on");if(on)valori[r.dataset.rate]=Number(on.textContent)||null;});
  const nota=(document.querySelector("#fbNota")||{}).value||"";
  if(stato)stato.textContent="Salvo feedback e durata…";
  const esito=await M.salvaFeedback({id:pend&&pend.id,feedback:valori,nota:nota.trim()||null,inizio:orariSeduta.inizio||(pend&&pend.inizio)||null,fine:orariSeduta.fine||(pend&&pend.fine)||null,durataMinuti:durataSedutaMinuti()});
  if(esito&&esito.ok){cancellaFeedbackPendente();cancellaBozzaLive();toast("💜 Feedback e durata salvati");vai("fine");return true;}
  if(stato)stato.textContent="Non salvato: "+((esito&&esito.motivo)||"riprova")+". La seduta resta salvata.";
  return false;
}

/* --- passo 73: la seduta si salva davvero. Il modulo delle sedute scrive nel
 * cloud con la sessione di sync.js; se non c'è (le prove del solo mockup), il
 * tasto resta quello di prima. Dopo un esito ok si va dove portava il tasto. */
function salvaSedutaVera(tasto) {
  const M = window.BD_SEDUTE;
  if (!M || !M.salva) { salvaFinto("salva allenamento"); return; }
  /* Prima del cloud, prima di aprire il Flip: bozza e questionario
   * pendente (snapshot compreso) sono gia' sul telefono. Se il
   * salvataggio si interrompe, Riprendi ritrova tutto. */
  salvaBozzaLive();
  salvaFeedbackPendente({});
  Promise.resolve(M.salva()).then((esito) => {
    if (esito && esito.ok) { salvaFeedbackPendente(esito); provaImportGarminAutomatico("fine-workout", esito.data); if (tasto && tasto.dataset.sedutaDopo) vai(tasto.dataset.sedutaDopo); }
  });
}

function aggiungiSerie(tasto) {
  const bl = tasto.closest(".setblk");
  if (!bl) return;
  const righe = bl.querySelectorAll(".sr");
  if (righe.length >= 10) { toast("Massimo 10 serie per blocco: coraggio, ma con misura 💪"); return; }
  const n = righe.length + 1;
  const nome = bl.querySelector("h4").textContent;
  const r = document.createElement("div");
  r.className = "sr";
  r.innerHTML = "<span>S" + n + "</span>" + inpSerie(n, nome, "kg") + "<span>×</span>" + inpSerie(n, nome, "rip");
  const dove = bl.querySelector(".up");
  if (dove) bl.insertBefore(r, dove);
  else bl.appendChild(r);
}

function aggiungiLimitazione(btn) {
  const t = document.getElementById("limTesto");
  const lista = document.getElementById("limLista");
  if (!t || !lista) return;
  const testo = t.value.trim();
  if (!testo) { toast("Scrivi la limitazione prima di aggiungerla"); return; }
  const riga = document.createElement("div");
  riga.className = "srow";
  riga.innerHTML = `<div class="t"></div><div class="trash" style="width:32px;height:32px" data-cestino aria-label="Togli dalla lista">${sv(I.trash)}</div>`;
  riga.querySelector(".t").textContent = testo;
  const vuoto = lista.querySelector(".sub");
  if (vuoto) vuoto.remove();
  lista.appendChild(riga);
  t.value = "";
  toast("➕ Aggiunta alla lista: poi «Salva e invia» per il PC");
}

/* --- i tocchi: delega su tutto il telefono ------------------------------- */
function tocco(e) {
  const t = e.target;
  if (!t || !t.closest) return;

  /* Passo 79f — un tocco dentro la scheda della Live non deve MAI navigare:
   * toccando un campo serie la pagina tornava alla scelta delle schede, e il
   * workout saltava. Qui si esce prima di qualunque [data-vai]. */
  /* E nemmeno i tasti della riga serie («copia») o la nota: sono comandi della
   * Live, non navigazione. Senza questo, ⧉ finiva su `data-esercizio` del
   * blocco e la pagina tornava alla schermata prima perdendo il workout. */
  if (t.closest("[data-live-scheda]") && (t.closest("[data-ls]") || t.matches("[data-ls]") ||
      t.closest(".sr") || t.matches("[data-copia]"))) return;

  /* Passo 96b — un pallino del trend: mostra il peso di quel giorno. */
  const puntoPeso = t.closest("[data-gp]");
  if (puntoPeso) { mostraPuntoPeso(puntoPeso); return; }

  if (t.closest("[data-tema-switch]")) { tgl(); return; }
  const interruttore = t.closest("[data-interruttore]");
  if (interruttore) { interruttore.classList.toggle("on"); return; }
  if (t.closest("[data-tema]")) { tgl(); return; }

  /* Check-in chiuso: tocco sulla riga apre i campi, tocco di nuovo richiude. */
  const ckApri = t.closest("[data-checkin-apri]");
  if (ckApri) {
    const cartaCk = ckApri.closest(".ck-oggi");
    const corpoCk = cartaCk && cartaCk.querySelector("[data-checkin-corpo]");
    if (corpoCk) {
      const apriCk = corpoCk.hidden;
      corpoCk.hidden = !apriCk;
      ckApri.setAttribute("aria-expanded", apriCk ? "true" : "false");
      cartaCk.classList.toggle("ck-aperta", apriCk);
    }
    return;
  }

  const nav = t.closest("[data-nav]");
  if (nav) { flushBozzaLive(); const dove = PAGINA[nav.dataset.nav]; if (proteggiUscitaLive(dove)) return; vai(dove); return; }

  const matitaSeduta=t.closest("[data-modifica-seduta]"); if(matitaSeduta){mostraModificaSeduta(matitaSeduta.dataset.modificaSeduta);return;}
  const cestinoSeduta=t.closest("[data-cancella-seduta]"); if(cestinoSeduta){mostraConfermaCancellaSeduta(cestinoSeduta.dataset.cancellaSeduta);return;}
  if(t.closest("[data-annulla-cancellazione]")){annullaCancellazioneSeduta();return;}
  const dettaglioSeduta=t.closest("[data-dettaglio-seduta]"); if(dettaglioSeduta&&vista==="logbook"){mostraDettaglioSeduta(dettaglioSeduta.dataset.dettaglioSeduta);return;}
  const anteprima=t.closest("[data-anteprima-oggi]");
  if(anteprima && !t.closest("[data-vai]")){mostraAnteprimaOggi();return;}
  /* v2.100 — dalla schermata «Salva» si torna all'esercizio che manca. */
  const vaiEsercizio = t.closest("[data-vai-esercizio]");
  if (vaiEsercizio) {
    const n = Math.max(1, Math.round(Number(vaiEsercizio.dataset.vaiEsercizio) || 1));
    const S = window.BD_SESSIONE;
    if (S && typeof S.vai === "function") S.vai(n);
    stato.esercizio = n;
    vai("live");
    return;
  }

  const dest = t.closest("[data-vai]");
  if (dest) {
    if (dest.dataset.vai === "live" && dest.hasAttribute("data-avvia-workout") && (provaPreworkoutDaAvvia() || provaMessaggioAtletaDaAvvia())) return;
    if (proteggiUscitaLive(dest.dataset.vai)) return;
    vai(dest.dataset.vai);
    return;
  }

  const scarica = t.closest("[data-esercizio]");
  if (scarica) {
    const al = DATI.allenamento;
    if (scarica.dataset.esercizio === "avanti") {
      if (stato.esercizio < al.esercizi) { stato.esercizio += 1; vai("live"); }
      else vai("salva");
    } else if (stato.esercizio > 1) { stato.esercizio -= 1; vai("live"); }
    else vai("workout");
    return;
  }

  const cestino = t.closest("[data-cestino]");
  if (cestino) {
    /* v2.26 audit tasti: il cestino Limitazioni rimuove davvero la riga
     * (prima la nascondeva e «Salva e invia» la rimandava al PC). */
    const riga = cestino.closest(".lg, .sup, .srow");
    const lista = document.getElementById("limLista");
    if (riga) riga.remove();
    if (lista && !lista.querySelector(".srow")) {
      lista.innerHTML = '<div class="sub">Nessuna limitazione dichiarata: ottima notizia 💜</div>';
    }
    toast("🗑 Tolto dalla lista: poi «Salva e invia» per farlo sparire anche dal PC");
    return;
  }

  const spunta = t.closest("[data-spunta]");
  if (spunta) {
    const cb = spunta.querySelector(".cb");
    if (cb) { cb.classList.toggle("on"); cb.textContent = cb.classList.contains("on") ? "✓" : ""; }
    const pill = document.querySelector("[data-intpill]");
    const lista = document.getElementById("intLista");
    if (pill && lista) pill.textContent = lista.querySelectorAll(".cb.on").length + " / " + lista.querySelectorAll("[data-spunta]").length + " presi · poi salva le spunte";
    return;
  }

  if (t.closest("[data-add-serie]")) { aggiungiSerie(t.closest("[data-add-serie]")); return; }
  if (t.closest("[data-add-lim]")) { aggiungiLimitazione(t.closest("[data-add-lim]")); return; }

  const cella = t.closest("[data-scelta] > *");
  if (cella && cella.parentElement.hasAttribute("data-scelta")) { scegli(cella); return; }

  const ckSalva = t.closest("[data-checkin-salva]");
  if (ckSalva) {
    if (window.BD_SYNC && window.BD_SYNC.invia) window.BD_SYNC.invia();
    return;
  }

  if (t.closest("[data-storico-esercizio]")) { mostraStoricoEsercizio(); return; }
  const orarioTasto=t.closest("[data-orario-seduta]"); if(orarioTasto){segnaOrarioSeduta(orarioTasto.dataset.orarioSeduta,orarioTasto);return;}
  if(t.closest("[data-feedback-invia]")){inviaFeedbackSeduta(false);return;}
  if(t.closest("[data-feedback-salta]")){inviaFeedbackSeduta(true);return;}
  const sdVera = t.closest("[data-seduta-salva]");
  if (sdVera) { salvaSedutaVera(sdVera); return; }

  /* Passo 80 — sonno, questionario e limitazioni salvano davvero: il modulo
   * legge la schermata e chiama la scrittura di sync.js. Niente salvaFinto. */
  const healthTasto = t.closest("[data-health-connect]");
  if (healthTasto) {
    const H = window.BD_HEALTH_CONNECT;
    if (H && H.importaHealthConnect) H.importaHealthConnect();
    else toast("Import automatico solo nell'app Android");
    return;
  }

  const dettagliTasto = t.closest("[data-dettagli]");
  if (dettagliTasto) {
    const tipo = dettagliTasto.dataset.dettagli;
    const M = window.BD_CHECKIN_DETTAGLI;
    if (!M || !M.salva) { toast("Dettagli non collegati: riapri la pagina"); return; }
    dettagliTasto.disabled = true;
    Promise.resolve(M.salva(tipo)).then((esito) => {
      if (esito && esito.ok) {
        applicaDettaglioSalvato(tipo, esito);
        const vistaOra = vista;
        vai(vistaOra, false);
        const nodo = document.querySelector('[data-dettagli-stato="' + tipo + '"]');
        if (nodo) nodo.textContent = "✓ salvato · " + breve(esito.giorno) + " · arriva al PC";
        toast("✓ Salvato · arriva al PC");
      }
    }).catch(() => {}).finally(() => {
      const nuovo = document.querySelector('[data-dettagli="' + tipo + '"]');
      if (nuovo) nuovo.disabled = false;
    });
    return;
  }

  /* v2.21 — integratori: aggiungi/togli cambiano la lista a schermo;
   * diventa vera sul PC con «Salva l'elenco» (stato onesto). */
  if (t.closest("[data-int-aggiungi]")) {
    const leggi = (id) => String((document.getElementById(id) || {}).value || "").trim();
    const nome = leggi("intNome");
    if (!nome) { toast("Scrivi il nome dell'integratore prima di aggiungerlo"); return; }
    const voce = { nome, dose: leggi("intDose"), orario: leggi("intOrario"), periodo: leggi("intPeriodo"), scorta: leggi("intScorta"), note: leggi("intNote") };
    const conf = document.getElementById("intConf");
    const lista = document.getElementById("intLista");
    if (conf) {
      const vuota = conf.querySelector("[data-int-vuota]");
      if (vuota) vuota.remove();
      conf.insertAdjacentHTML("beforeend", rigaIntegratoreConf(voce));
    }
    if (lista) {
      if (!lista.querySelector("[data-spunta]")) lista.innerHTML = "";
      lista.insertAdjacentHTML("beforeend", rigaIntegratoreSpunta(voce, lista.querySelectorAll("[data-spunta]").length));
    }
    ["intNome", "intDose", "intOrario", "intPeriodo", "intScorta", "intNote"].forEach((id) => { const n = document.getElementById(id); if (n) n.value = ""; });
    const pill = document.querySelector("[data-intpill]");
    if (pill && lista) pill.textContent = lista.querySelectorAll(".cb.on").length + " / " + lista.querySelectorAll("[data-spunta]").length + " presi";
    toast("➕ " + nome + " in lista: poi «Salva l'elenco» per il PC");
    return;
  }
  const intRimuovi = t.closest("[data-int-rimuovi]");
  if (intRimuovi) {
    const riga = intRimuovi.closest("[data-int-nome]");
    const nome = riga ? riga.getAttribute("data-int-nome") : "";
    if (riga) riga.remove();
    document.querySelectorAll("#intLista [data-int-nome]").forEach((x) => { if (x.getAttribute("data-int-nome") === nome) x.remove(); });
    const conf = document.getElementById("intConf");
    if (conf && !conf.querySelector("[data-int-nome]")) conf.innerHTML = '<div class="sub" data-int-vuota>Lista vuota.</div>';
    const lista = document.getElementById("intLista");
    if (lista && !lista.querySelector("[data-spunta]")) lista.innerHTML = '<div class="sub">Nessun integratore in lista: aggiungilo qui sotto e salva l\'elenco.</div>';
    toast("🗑️ " + nome + " tolto dalla lista: poi «Salva l'elenco» per il PC");
    return;
  }
  if (t.closest("[data-backup-esporta]")) {
    if (window.BD_BACKUP_CLOUD && window.BD_BACKUP_CLOUD.esportaBackupCompleto) {
      window.BD_BACKUP_CLOUD.esportaBackupCompleto({ documento: document, finestra: window });
    } else esportaBackupLocale();
    return;
  }
  if (t.closest("[data-backup-importa]")) {
    const file = document.querySelector("[data-backup-file]");
    if (file) file.click();
    return;
  }
  if (t.closest("[data-backup-cancella-locale]")) { cancellaLocaleTelefono(); return; }
  const schermoAcceso = t.closest("[data-schermo-acceso]");
  if (schermoAcceso) { alternaSchermoAcceso(schermoAcceso); return; }

  const pesoTasto = t.closest("[data-peso-salva]");
  if (pesoTasto) { salvaPesoVera(pesoTasto); return; }
  /* Passo 94 — il tasto delle circonferenze porta l'aggancio di sempre
   * (`data-salva="circonferenze"`): qui smette di essere finto e salva. */
  const circoTasto = t.closest('[data-salva="circonferenze"]');
  if (circoTasto) { salvaCircoVera(circoTasto); return; }
  /* v2.90 — la foto del report Fitdays: apre la galleria (solo immagine). */
  const importFitdays = t.closest("[data-import-fitdays]");
  if (importFitdays) {
    const campoFoto = document.querySelector("[data-fitdays-input]");
    if (campoFoto) { campoFoto.value = ""; campoFoto.click(); }
    return;
  }

  /* Passo 96 — il tasto delle pliche porta l'aggancio di sempre
   * (`data-salva="pliche"`): qui smette di essere finto e salva. */
  const plicheTasto = t.closest('[data-salva="pliche"]');
  if (plicheTasto) { salvaPlicheVera(plicheTasto); return; }

  /* Passo 126 — lo storico dei mesi scorsi: le date dell'Excel incluso
   * nell'app, o un CSV scelto a mano. Stessa scrittura dei tasti qui sopra. */
  const importIncluso = t.closest("[data-import-incluso]");
  if (importIncluso) {
    const I = window.BD_IMPORT_STORICO;
    if (!I || typeof I.importaIncluso !== "function") { toast("Import non collegato: riapri la pagina"); return; }
    importaStorico(I.importaIncluso({ finestra: window }), importIncluso);
    return;
  }
  if (t.closest("[data-import-file]")) {
    const campo = document.querySelector("[data-import-input]");
    if (campo) campo.click();
    return;
  }

  /* Il cestino dello storico: chiede, poi cancella davvero. */
  const cestinoPeso = t.closest("[data-peso-cancella]");
  if (cestinoPeso) { chiediCancella("peso", cestinoPeso.dataset.pesoCancella, cestinoPeso.closest(".hist")); return; }
  const cestinoCirc = t.closest("[data-circ-cancella]");
  if (cestinoCirc) { chiediCancella("circonferenze", cestinoCirc.dataset.circCancella, cestinoCirc.closest(".hist")); return; }
  const cestinoPli = t.closest("[data-pliche-cancella]");
  if (cestinoPli) { chiediCancella("pliche", cestinoPli.dataset.plicheCancella, cestinoPli.closest(".hist")); return; }
  const cancellaSi = t.closest("[data-cancella-si]");
  if (cancellaSi) { eseguiCancella(cancellaSi.dataset.cancellaSi, cancellaSi.dataset.giorno, cancellaSi); return; }
  if (t.closest("[data-cancella-no]")) { disegnaStorico(); return; }

  /* Passo 97 — il ciclo: «È iniziato oggi» e «Salva la data d'inizio» non sono
   * più finti. Il primo scrive la data del telefono, il secondo quella del
   * campo (per spostarla quando il ciclo arriva prima o dopo). */
  if (t.closest("[data-ciclo-oggi]")) { salvaCicloVera(true); return; }
  if (t.closest("[data-ciclo-salva]")) { salvaCicloVera(false); return; }

  const syncTasto = t.closest("[data-sincronizza-ora]");
  if (syncTasto) { sincronizzaOra(syncTasto); return; }
  const salva = t.closest("[data-salva]");
  if (salva) { salvaFinto(salva.dataset.salva); return; }
}

/* --- il guscio (passo 58): niente più scala fissa.
 * Il contenitore è fluido (100% × 100dvh, tacca fuori dai padding) e le
 * misure le decide il CSS: colonna su telefono, due colonne sullo schermo
 * largo. Qui non c'è più nessun transform da ricalcolare al resize. */
/* --- avvio --------------------------------------------------------------- */
document.getElementById("testata").innerHTML = testata();
document.addEventListener("click", tocco);
document.addEventListener("change", (e) => {
  const file = e.target && e.target.closest ? e.target.closest("[data-backup-file]") : null;
  if (file && file.files && file.files[0]) importaBackupLocale(file.files[0]);
  /* Passo 126 — il CSV dello storico delle misure. */
  const storico = e.target && e.target.closest ? e.target.closest("[data-import-input]") : null;
  if (storico && storico.files && storico.files[0]) importaStoricoDaFile(storico.files[0]);
  /* v2.90 — la foto del report Fitdays scelta dalla galleria. */
  const fotoFitdays = e.target && e.target.closest ? e.target.closest("[data-fitdays-input]") : null;
  if (fotoFitdays && fotoFitdays.files && fotoFitdays.files[0]) importaFitdaysDaFoto(fotoFitdays.files[0]);
});
window.addEventListener("hashchange", daHash);
window.addEventListener("popstate", daHash);


/* v2.14 — protezione uscita Live: serie/rep/RPE/RIR/note non si perdono
 * con indietro o cambio sezione. Bozza locale sul telefono (non cloud:
 * non deve sembrare seduta completata sul PC), ripristinata rientrando
 * nella stessa scheda/settimana/giorno; annulla svuota davvero. */
const CHIAVE_BOZZA_LIVE = "bd-b.v1.bozzaLive";
const CHIAVE_BOZZA_LIVE_COPIA = "bd-b.v1.bozzaLive.copia";
function snapshotLiveCorrente() {
  const S = window.BD_SESSIONE;
  let snap = null;
  try { snap = S && typeof S.snapshot === "function" ? S.snapshot() : null; } catch (e) {}
  if (!snap) snap = { corrente: stato.esercizio || 1, esercizi: [] };
  /* Campi DOM non ancora passati alla sessione (nota recupero, input Live). */
  const notaDom = document.querySelector("[data-nota]");
  if (notaDom && String(notaDom.value || "").trim()) {
    const e = snap.esercizi.find(x => x.indice === snap.corrente) || snap.esercizi[0];
    if (e) e.nota = String(notaDom.value).trim();
  }
  document.querySelectorAll(".setblk").forEach((bl) => {
    const nome = String(bl.dataset.esercizio || (bl.querySelector("h4") || {}).textContent || "").trim();
    const e = snap.esercizi.find(x => String(x.nome).toLowerCase() === nome.toLowerCase()) || snap.esercizi.find(x => x.indice === snap.corrente);
    if (!e) return;
    bl.querySelectorAll(".sr").forEach((riga,i) => {
      while (e.righe.length <= i) e.righe.push({kg:"",rip:"",rpe:"",rir:"",fatto:false});
      const spuntaDom = riga.querySelector("[data-fatto-serie]");
      if (spuntaDom) e.righe[i].fatto = spuntaDom.getAttribute("aria-pressed") === "true";
      ["kg","rip","rpe","rir"].forEach(campo => {
        const input = riga.querySelector('[data-ls="' + campo + '"]');
        if (input && String(input.value || "").trim()) e.righe[i][campo] = String(input.value).trim();
      });
    });
  });
  return snap;
}
function contenutoLive() {
  const snap = snapshotLiveCorrente();
  let serie = 0, note = 0;
  (snap.esercizi || []).forEach(e => {
    if (String(e.nota || "").trim()) note++;
    (e.righe || []).forEach(r => { if (r.fatto || [r.kg,r.rip,r.rpe,r.rir].some(v => String(v == null ? "" : v).trim())) serie++; });
  });
  /* Quaderno sedute: valori scritti prima di cambiare schermata. */
  if (!serie && window.BD_SEDUTE && typeof window.BD_SEDUTE.leggi === "function") {
    try { const l = window.BD_SEDUTE.leggi(); if (l) serie = Number(l.serie) || 0; } catch (e) {}
  }
  return { snap, serie, note, haContenuto: serie > 0 || note > 0 };
}
function bozzaLiveSalvata() {
  for (const k of [CHIAVE_BOZZA_LIVE, CHIAVE_BOZZA_LIVE_COPIA]) {
    try { const b = JSON.parse(localStorage.getItem(k) || "null"); if (b && b.snapshot) return b; } catch (e) {}
  }
  return null;
}
function salvaBozzaLive() {
  const c = contenutoLive();
  const iniziato = stato.workoutIniziato || ["live","recupero","salva"].indexOf(vista) >= 0;
  if (!c.haContenuto && !iniziato) return false;
  /* 24/12/2026 — una bozza piena di oggi non si sovrascrive con una vuota:
   * dopo la ricarica cover→aperto la sessione in memoria è vuota e il
   * primo autosalvataggio cancellava serie e note della cover. */
  if (!c.haContenuto) {
    const vecchia = bozzaLiveSalvata();
    const M = window.BD_BOZZA_LIVE;
    const tieni = M && typeof M.deveSovrascrivereBozza === "function"
      ? !M.deveSovrascrivereBozza({ giorno: oggiISO(), snapshot: c.snap }, vecchia, oggiISO())
      : !!(vecchia && vecchia.giorno === oggiISO() && vecchia.snapshot && (vecchia.snapshot.esercizi || []).some(e => String(e.nota || "").trim() || (e.righe || []).some(r => r.fatto || [r.kg, r.rip, r.rpe, r.rir].some(v => String(v == null ? "" : v).trim()))));
    if (tieni) return true;
  }
  const bozza = {
    giorno: oggiISO(), scheda: DATI.allenamento.scheda, settimana: DATI.allenamento.settimana,
    salvataIl: new Date().toISOString(), snapshot: c.snap,
    /* v2.55 — dice se la seduta era ancora aperta: dopo una ricarica (cover →
     * schermo intero) si riprende da sola solo questa, non una bozza lasciata
     * apposta scegliendo «salva bozza ed esci». */
    inCorso: iniziato
  };
  try {
    const testo = JSON.stringify(bozza);
    localStorage.setItem(CHIAVE_BOZZA_LIVE, testo);
    localStorage.setItem(CHIAVE_BOZZA_LIVE_COPIA, testo);
    return true;
  } catch (e) { return false; }
}

/* Questionario finale non completato: bozza automatica. Se Alice chiude
 * (o il Flip sclera aprendo) dopo Salva, al ritorno Workout dice
 * «Riprendi allenamento» e riapre il questionario con le scelte fatte. */
const CHIAVE_FEEDBACK_PENDENTE = "bd-b.v1.feedbackPendente";
const CHIAVE_FEEDBACK_PENDENTE_COPIA = "bd-b.v1.feedbackPendente.copia";
function snapshotConContenuto(snap) {
  return !!(snap && Array.isArray(snap.esercizi) && snap.esercizi.some(e =>
    String((e && e.nota) || "").trim() ||
    ((e && e.righe) || []).some(r => r && (r.fatto || [r.kg, r.rip, r.rpe, r.rir].some(v => String(v == null ? "" : v).trim())))));
}
function feedbackPendente() {
  for (const k of [CHIAVE_FEEDBACK_PENDENTE, CHIAVE_FEEDBACK_PENDENTE_COPIA]) {
    try {
      const p = JSON.parse(localStorage.getItem(k) || "null");
      if (!p || (!p.id && !snapshotConContenuto(p.snapshot))) continue;
      const eta = Date.now() - (Date.parse(p.salvataIl || "") || 0);
      if (!(eta >= 0 && eta < 18 * 60 * 60 * 1000)) continue;
      return p;
    } catch (e) {}
  }
  return null;
}
function valoriFeedbackSchermo() {
  const valori = {};
  document.querySelectorAll("[data-rate]").forEach(r => { const on = r.querySelector(".on"); if (on) valori[r.dataset.rate] = Number(on.textContent) || null; });
  return valori;
}
function salvaFeedbackPendente(esito) {
  const e = esito || {};
  const prima = feedbackPendente() || {};
  const quando = document.getElementById("allQuando");
  const giornoCampo = quando && /^\d{4}-\d{2}-\d{2}/.test(String(quando.value || "")) ? String(quando.value).slice(0, 10) : null;
  const corrente = snapshotLiveCorrente();
  const p = {
    id: e.id || prima.id || null,
    giorno: e.data || prima.giorno || giornoCampo || oggiISO(),
    scheda: e.codice || prima.scheda || DATI.allenamento.scheda,
    settimana: e.settimana || prima.settimana || DATI.allenamento.settimana,
    salvataIl: new Date().toISOString(),
    valori: Object.assign({}, prima.valori || {}, valoriFeedbackSchermo()),
    nota: String((document.querySelector("#fbNota") || {}).value || prima.nota || ""),
    inizio: orariSeduta.inizio || prima.inizio || null,
    fine: orariSeduta.fine || prima.fine || null,
    snapshot: snapshotConContenuto(corrente) ? corrente : (prima.snapshot || corrente)
  };
  if (!p.id && !snapshotConContenuto(p.snapshot)) return false;
  try {
    const testo = JSON.stringify(p);
    localStorage.setItem(CHIAVE_FEEDBACK_PENDENTE, testo);
    localStorage.setItem(CHIAVE_FEEDBACK_PENDENTE_COPIA, testo);
    return true;
  } catch (err) { return false; }
}
function aggiornaFeedbackPendente() {
  const p = feedbackPendente(); if (!p) return false;
  return salvaFeedbackPendente({ id: p.id, data: p.giorno, codice: p.scheda, settimana: p.settimana });
}
function cancellaFeedbackPendente() {
  try { localStorage.removeItem(CHIAVE_FEEDBACK_PENDENTE); localStorage.removeItem(CHIAVE_FEEDBACK_PENDENTE_COPIA); } catch (e) {}
}
function bozzaConContenuto(b) {
  if (!b || !snapshotConContenuto(b.snapshot)) return false;
  if (b.giorno === oggiISO()) return true;
  /* Dopo mezzanotte / reload: recente (18 h) resta Riprendi. */
  const eta = Date.now() - (Date.parse(b.salvataIl || "") || 0);
  return eta >= 0 && eta < 18 * 60 * 60 * 1000;
}
function ripresaAllenamento() {
  if (feedbackPendente()) return { vista: "feedback" };
  if (bozzaConContenuto(bozzaLiveSalvata())) return { vista: "live" };
  return null;
}
function cancellaBozzaLive() { try { localStorage.removeItem(CHIAVE_BOZZA_LIVE); localStorage.removeItem(CHIAVE_BOZZA_LIVE_COPIA); } catch (e) {} }
/* v2.17 anti-perdita cover->aperto: bozza automatica a ogni scrittura e a
 * ogni cambio di visibilità/resize. Prima esisteva solo se Alice usciva e
 * sceglieva "Salva bozza": se Samsung ricreava WebView all'unfold, tutto
 * lo stato in memoria spariva. Ora localStorage tiene serie/note sempre. */
let timerBozzaLive = null;
function autosalvaBozzaLive() {
  if (["live","recupero","salva"].indexOf(vista) < 0) return;
  /* Subito, senza attesa: chiudere/aprire il Flip non deve perdere
   * l'ultima serie scritta. Niente tasto salva manuale. */
  salvaBozzaLive();
}
function flushBozzaLive() { if (timerBozzaLive) { clearTimeout(timerBozzaLive); timerBozzaLive = null; } if (["live","recupero","salva"].indexOf(vista) >= 0) salvaBozzaLive(); if (vista === "feedback") aggiornaFeedbackPendente(); }
document.addEventListener("input", () => { autosalvaBozzaLive(); if (vista === "feedback") aggiornaFeedbackPendente(); }, true);
document.addEventListener("change", autosalvaBozzaLive, true);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flushBozzaLive(); });
/* v2.93 — ogni tasto scritto in Misure/Pliche resta in bozza: se la
 * schermata si ridisegna o l'app si riavvia, non si perde niente. */
document.addEventListener("input", (e) => {
  const t = e.target;
  if (!t || !t.closest) return;
  if (t.closest('[data-salva="circonferenze"]') || t.closest('[data-salva="pliche"]')) ricordaBozzeMisure();
});
window.addEventListener("pagehide", flushBozzaLive);
window.addEventListener("blur", flushBozzaLive);
/* Resize (apertura Flip, tastiera): niente flush pesante a ogni evento —
 * snapshot DOM + scrittura localStorage in raffica facevano lag. Si
 * autosalva con debounce; pagehide/visibility restano immediati. */
let ultimoResizeBozza = 0;
window.addEventListener("resize", () => {
  const ora = Date.now();
  if (ora - ultimoResizeBozza < 250) return;
  ultimoResizeBozza = ora;
  /* Apertura Flip: autosalva workout E questionario prima del resize. */
  flushBozzaLive();
});
document.addEventListener("click", () => { if (["live","recupero","salva"].indexOf(vista) >= 0) setTimeout(salvaBozzaLive, 0); if (vista === "feedback") setTimeout(aggiornaFeedbackPendente, 0); }, true);
function ripristinaBozzaLive() {
  if (vista !== "live" || contenutoLive().haContenuto) return false;
  let b = bozzaLiveSalvata();
  if (b && rigaCancellata({ giorno: b.giorno, codice: b.scheda, completataIl: b.salvataIl })) { cancellaBozzaLive(); b = null; }
  if (!b || !bozzaConContenuto(b)) {
    /* Bozza sparita ma seduta di oggi gia salvata in parte (32x10):
     * si ricostruisce da li, senza riscrivere niente a mano. */
    const proprie = Array.isArray(DATI.seduteProprieGrezze) ? DATI.seduteProprieGrezze : [];
    const oggi = proprie.find((p) => p.giorno === oggiISO() && (p.dettaglioEsercizi || []).length && !rigaCancellata(p));
    if (!oggi) return false;
    b = {
      giorno: oggi.giorno, scheda: oggi.codice, settimana: oggi.settimana, inCorso: true,
      snapshot: { corrente: 1, esercizi: (oggi.dettaglioEsercizi || []).map((e, i) => ({
        indice: i + 1, nome: e.nome, nota: e.nota || "",
        righe: (e.serie || []).map((x) => ({
          kg: x.kg == null ? "" : String(x.kg).replace(".", ","),
          rip: x.reps == null ? (x.repsTesto || "") : String(x.reps),
          rpe: x.rpe == null ? "" : String(x.rpe),
          rir: x.rir == null ? "" : String(x.rir),
          fatto: !!x.fatto
        }))
      })) }
    };
  }
  /* Identità bozza autorevole: niente rifiuto per default C S2 prima dei numeri PC. */
  if (b.scheda) DATI.allenamento.scheda = String(b.scheda);
  if (Number(b.settimana) > 0) DATI.allenamento.settimana = Number(b.settimana);
  const S = window.BD_SESSIONE;
  if (!S || typeof S.ripristinaValori !== "function") return false;
  const applicati = S.ripristinaValori(b.snapshot);
  if (window.BD_LIVE_SCHEDA && typeof window.BD_LIVE_SCHEDA.monta === "function") {
    try { window.BD_LIVE_SCHEDA.monta({ documento: document, finestra: window }); } catch (e) {}
  }
  if (applicati > 0 || (b.snapshot.esercizi || []).some(e => String(e.nota || "").trim())) toast("💜 Bozza ripresa");
  return true;
}
/* v2.55 — ripresa a ogni avvio. Con il telefono chiuso la seduta gira sullo
 * schermo esterno Samsung: all'apertura la WebView si ricrea, la pagina si
 * ricarica e la Live riparte dalla casa. Se c'è una bozza di oggi lasciata a
 * seduta aperta, si rientra nella Live e `ripristinaBozzaLive` rimette serie e
 * note. Le regole (giorno uguale, `inCorso`, qualcosa dentro) stanno in
 * mobile/bozza-live.js, montata da sync.js su `window.BD_BOZZA_LIVE`: se il
 * modulo non è arrivato si riprova una volta, senza riprendere a metà. */
function riprendiBozzaAllAvvio(giaRiprovato) {
  if (feedbackPendente()) return false;
  if (["live", "recupero", "salva"].indexOf(vista) >= 0) return false;
  const M = window.BD_BOZZA_LIVE;
  if (!M || typeof M.bozzaValidaPerRipresa !== "function") {
    /* Il modulo arriva con sync.js: si riprova per ~4 s, non una volta
     * sola — all'avvio sulla casa sync può non essere ancora pronto. */
    const giri = Number(giaRiprovato) || 0;
    if (giri < 10) setTimeout(() => riprendiBozzaAllAvvio(giri + 1), 400);
    return false;
  }
  const b = bozzaLiveSalvata();
  if (b && rigaCancellata({ giorno: b.giorno, codice: b.scheda, completataIl: b.salvataIl })) { cancellaBozzaLive(); return false; }
  const esito = M.bozzaValidaPerRipresa(b, oggiISO());
  if (!esito || !esito.ok) return false;
  if (b.scheda) DATI.allenamento.scheda = String(b.scheda);
  if (Number(b.settimana) > 0) DATI.allenamento.settimana = Number(b.settimana);
  stato.workoutIniziato = true;
  vai("live");
  toast("\ud83d\udc9c Seduta ripresa: " + M.etichettaBozza(b));
  return true;
}
/* Ritorno da bfcache / riapertura senza ricarica: stessa ripresa. */
window.addEventListener("pageshow", (e) => { if (e && e.persisted) setTimeout(() => riprendiBozzaAllAvvio(false), 300); });

function annullaLive() {
  cancellaBozzaLive();
  if (window.BD_SESSIONE && window.BD_SESSIONE.svuotaValori) window.BD_SESSIONE.svuotaValori();
  if (window.BD_SEDUTE && window.BD_SEDUTE.svuotaQuaderno) window.BD_SEDUTE.svuotaQuaderno();
}
function chiudiConfermaUscitaLive() {
  const n = document.querySelector("[data-conferma-uscita-live]");
  if (n) n.remove();
  return !!n;
}
function mostraConfermaUscitaLive(destinazione) {
  if (document.querySelector("[data-storico-esercizio-modal]")) { document.querySelector("[data-storico-esercizio-modal]").remove(); return true; }
  if (document.querySelector("[data-anteprima-oggi-modal]")) { document.querySelector("[data-anteprima-oggi-modal]").remove(); return true; }
  if (document.querySelector("[data-conferma-cancella-seduta]")) { document.querySelector("[data-conferma-cancella-seduta]").remove(); return true; }
  if (document.querySelector("[data-dettaglio-seduta-modal]")) { document.querySelector("[data-dettaglio-seduta-modal]").remove(); return true; }
  if (document.querySelector("[data-conferma-uscita-live]")) return true;
  const c = contenutoLive();
  const iniziato = stato.workoutIniziato || ["live","recupero","salva"].indexOf(vista) >= 0;
  if (!c.haContenuto && !iniziato) return false;
  const velo = document.createElement("div");
  velo.className = "mo mo-messaggio";
  velo.setAttribute("data-conferma-uscita-live", destinazione || "workout");
  velo.setAttribute("role", "dialog"); velo.setAttribute("aria-modal", "true");
  velo.setAttribute("aria-label", "Conferma uscita dall'allenamento");
  const carta = document.createElement("div"); carta.className = "modal messaggio-atleta";
  carta.innerHTML = `<div class="messaggio-testa"><div class="bubble messaggio-fumetto">${c.haContenuto ? "Aspetta diva: hai serie scritte. Le proteggo io 💜" : "Aspetta diva: workout iniziato, sicuro di uscire? 💜"}</div><div class="bot messaggio-bot" data-espressione="worried">${bot("worried")}</div></div>
    <div class="eyebrow">Allenamento in corso</div>
    <h3 style="font-size:20px">Vuoi uscire dalla Live?</h3>
    <p class="messaggio-testo">${c.haContenuto ? "Hai " + c.serie + " " + (c.serie === 1 ? "serie scritta" : "serie scritte") + (c.note ? " e " + c.note + (c.note === 1 ? " nota" : " note") : "") + ". Puoi restare, salvare una bozza su questo telefono oppure annullare tutto." : "Non hai ancora scritto serie: puoi restare, uscire salvando la bozza oppure annullare il workout."}</p>
    <button type="button" class="btn" data-uscita-live="resta">Resta qui</button>
    <button type="button" class="btn sec" data-uscita-live="bozza">Salva bozza sul telefono ed esci</button>
    <button type="button" class="btn out" style="border-color:#ffb454;color:#ffb454" data-uscita-live="annulla">Esci senza salvare</button>
    <div class="sub" data-uscita-live-stato role="status"></div>`;
  velo.appendChild(carta);
  (document.getElementById("strati") || document.body).appendChild(velo);
  carta.querySelectorAll("[data-uscita-live]").forEach(btn => btn.addEventListener("click", () => {
    const scelta = btn.dataset.uscitaLive;
    if (scelta === "resta") { chiudiConfermaUscitaLive(); return; }
    if (scelta === "bozza") {
      if (!salvaBozzaLive()) { carta.querySelector("[data-uscita-live-stato]").textContent = "Bozza non salvata: memoria del telefono non disponibile. Resta qui o annulla consapevolmente."; return; }
      /* Uscita scelta: la bozza resta sul telefono ma non riapre da sola. */
      try {
        const b = bozzaLiveSalvata();
        if (b) { b.inCorso = false; localStorage.setItem(CHIAVE_BOZZA_LIVE, JSON.stringify(b)); }
      } catch (e) {}
      stato.workoutIniziato=false; chiudiConfermaUscitaLive(); toast("💜 Bozza salvata sul telefono"); vai(destinazione || "workout"); return;
    }
    annullaLive(); stato.workoutIniziato=false; chiudiConfermaUscitaLive(); toast("Allenamento annullato: serie e note cancellate"); vai(destinazione || "workout");
  }));
  try { carta.querySelector('[data-uscita-live="resta"]').focus(); } catch (e) {}
  return true;
}
function proteggiUscitaLive(destinazione) {
  if (["live","recupero","salva"].indexOf(vista) < 0) return false;
  if (["live","recupero","salva","feedback","fine"].indexOf(destinazione) >= 0) return false;
  return mostraConfermaUscitaLive(destinazione || "workout");
}

/* Passo 85 — il gesto «indietro» del telefono. Con la cronologia a hash funziona
 * da sé (popstate torna alla schermata prima); quando la cronologia è vuota —
 * app riaperta su #live dopo un riavvio — l'app deve comunque tornare a casa
 * invece di chiudersi. Il guscio Android chiama questa funzione. */
window.BD_INDIETRO = function () {
  /* v2.20 — indietro chiude prima tastiera in-app e popup PR, poi il resto. */
  const WV = window.BD_WORKOUT_VIVO;
  if (WV && WV.tastieraAperta && WV.tastieraAperta()) { WV.chiudiTastiera(); return true; }
  if (WV && WV.chiudiPr && document.querySelector("[data-pr-popup]")) { WV.chiudiPr(); return true; }
  /* v2.81 — pre-workout aperto: il gesto indietro non chiude l'app, apre
   * «Sicura di voler chiudere?» (resta / salta e allenati / esci), come in Live. */
  if (document.querySelector("[data-preworkout]")) {
    const P = window.BD_PREWORKOUT;
    if (P && typeof P.indietro === "function") { try { P.indietro(document); } catch (e) { /* resta la schermata */ } }
    return true;
  }
  const M = window.BD_MESSAGGIO_ATLETA;
  if (document.querySelector("[data-messaggio-atleta]")) {
    if (M && typeof M.chiudiPopup === "function") M.chiudiPopup(document);
    else document.querySelector("[data-messaggio-atleta]").remove();
    return true;
  }
  if (document.querySelector("[data-storico-esercizio-modal]")) { document.querySelector("[data-storico-esercizio-modal]").remove(); return true; }
  if (document.querySelector("[data-anteprima-oggi-modal]")) { document.querySelector("[data-anteprima-oggi-modal]").remove(); return true; }
  if (document.querySelector("[data-conferma-cancella-seduta]")) { document.querySelector("[data-conferma-cancella-seduta]").remove(); return true; }
  if (document.querySelector("[data-conferma-uscita-live]")) { chiudiConfermaUscitaLive(); return true; }
  if (vista === "feedback" || vista === "fine") { flushBozzaLive(); vai("workout"); return true; }
  if (["live", "recupero", "salva"].indexOf(vista) >= 0) {
    if (mostraConfermaUscitaLive("workout")) return true;
    vai("workout"); return true;
  }
  if (vista === "logbook") { vai("workout"); return true; }
  if (["circonferenze", "pliche"].indexOf(vista) >= 0) { vai("corpo"); return true; }
  if (["mieidati", "limitazioni", "questionario", "anamnesi", "backup", "aspetto", "notifiche"].indexOf(vista) >= 0) { vai("altro"); return true; }
  if (vista && vista !== "casa") { vai("casa"); return true; }
  return false;
};
applicaCacheSchermate();
daHash();
aggiornaTema();
setTimeout(agganciaSync, 0);
/* Passo 97 — il ciclo: si aspetta il modulo (arriva con sync.js) e la card si
 * ridisegna una volta con la data vera, senza inventare un giorno. */
attendiCiclo();
/* Il salvataggio di una seduta avvisa la griglia con questo evento: chi salva
 * (oggi ancora il mockup, domani il modulo delle sedute) non deve sapere niente
 * né ridisegnare niente. */
window.addEventListener("bd-seduta-salvata", (e) => { segnaSedutaSalvata(e && e.detail); });
/* v2.21 — import Garmin/Health Connect riuscito: passi/sonno/battito/peso
 * compaiono subito in Dashboard e Corpo, cache locale inclusa. */
window.addEventListener("bd-salute-importata", (e) => {
  const det = e && e.detail;
  if (!det || !det.dettagli) return;
  applicaDettaglioSalvato("salute", { ok: true, giorno: det.giorno, dettagli: det.dettagli });
  if (det.dettagli.peso && det.dettagli.peso.kg != null) {
    applicaPesoSalvato({ ok: true, giorno: det.giorno, kg: det.dettagli.peso.kg });
  }
  /* Niente ridisegno in Altro (i campi salute li riempie health-connect)
   * né mentre Alice sta scrivendo: l'import non deve mangiarle l'input. */
  const attivo = document.activeElement;
  const staScrivendo = attivo && /^(INPUT|TEXTAREA|SELECT)$/.test(attivo.tagName || "");
  if (["casa", "corpo"].indexOf(vista) >= 0 && !staScrivendo) vai(vista, false);
});
window.addEventListener("bd-garmin-sedute-recuperate", () => { caricaSeduteProprie(true); });
caricaNumeri();
/* 24/12/2026 — all'avvio (casa compresa): le sedute proprie nel Logbook
 * senza aspettare il PC, e la bozza di una seduta aperta si riprende
 * subito, non solo entrando in Workout. */
caricaSeduteProprie();
setTimeout(() => riprendiBozzaAllAvvio(false), 600);

/* La presa per chi deve controllare o pilotare la pagina (le guardie, e il
 * passo che collegherà i dati veri): schermate, DATI e il giro delle viste. */
/* --- splash di avvio (passo 57) ------------------------------------------
 * È la splash del PC portata qui: si vede quando apri l'app e svanisce da
 * sola appena la schermata è pronta. Almeno 900 ms perché si veda, poi 300 ms
 * di dissolvenza (la stessa transizione del PC, solo con questo tempo). Chi ha
 * chiesto meno movimento la vede comparire e sparire senza dissolvenza.
 * Tolta dal DOM non torna: cambiare schermata non la rimette in scena. */
const SPLASH_MINIMO = 900;
const SPLASH_DISSOLVENZA = 300;

function chiudiSplash() {
  const sp = document.getElementById("premiumSplash");
  if (!sp || sp.classList.contains("is-hidden")) return;
  const menoMovimento = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  sp.classList.add("is-hidden");
  sp.setAttribute("aria-hidden", "true");
  const via = () => { if (sp.parentNode) sp.parentNode.removeChild(sp); };
  if (menoMovimento) via();
  else setTimeout(via, SPLASH_DISSOLVENZA);
}

setTimeout(chiudiSplash, SPLASH_MINIMO);

/* Passo 72 — dopo una seduta salvata la settimana in corso entra subito nella
 * griglia, senza aspettare la ripubblicazione dal PC. Se il salvataggio non è
 * andato (ok !== true) non si aggiunge niente: la griglia non mente. */
function segnaSedutaSalvata(esito) {
  const e = esito || {};
  if (e.ok !== true) return false;
  if (e.data && e.codice) togliEsclusioneLocale({ giornoISO: e.data, codice: String(e.codice).toUpperCase(), id: e.id || null });
  const codice = String(e.codice || DATI.allenamento.scheda || "");
  const settimana = Number(e.settimana || DATI.allenamento.settimana);
  if (!codice || !(settimana > 0)) return false;
  const riga = DATI.progresso.filter((r) => r.codice === codice)[0];
  if (!riga) return false;
  if (!Array.isArray(riga.settimaneFatte)) riga.settimaneFatte = [];
  if (riga.settimaneFatte.indexOf(settimana) < 0) riga.settimaneFatte.push(settimana);
  /* Comparsa immediata Logbook: stessa chiave giorno+scheda, niente doppioni
   * quando poi arriva la ripubblicazione PC. */
  if (e.data) {
    const parti=String(e.data).split("-");
    const titolo="Scheda "+codice+" · S"+settimana;
    DATI.sedute=(DATI.sedute||[]).filter(x=>!(x.anno===parti[0]&&x.mese===MESI_BREVI[Number(parti[1])-1]&&x.giorno===String(Number(parti[2]))&&x.titolo===titolo));
    DATI.sedute.unshift({id:e.id||(e.data+"-"+codice),giornoISO:e.data,codice,settimana,programmaNome:(DATI.programma&&DATI.programma.nome)||"Programma non registrato",fonte:"app",giorno:String(Number(parti[2])),mese:MESI_BREVI[Number(parti[1])-1],anno:parti[0],titolo,esercizi:(e.esercizi||0)+" esercizi",durata:"—",tags:[(e.esercizi||0)+" esercizi","appena salvata"]});
    if(DATI.logbookMeta){DATI.logbookMeta.pubblicate=DATI.sedute.length;DATI.logbookMeta.totale=Math.max(DATI.logbookMeta.totale||0,DATI.sedute.length);DATI.logbookMeta.ultima=e.data;}
    DATI.esempio=false;
    DATI.sedutaLocaleRecente = DATI.sedute[0] || null;
  }
  if (vista === "workout" || vista === "logbook") vai(vista, false);
  /* La riga locale è immediata; subito dopo si rilegge la seduta vera dal
   * cloud, così alla riapertura è già nel Logbook (dedupe giorno+scheda). */
  caricaSeduteProprie(true);
  return true;
}

/* Pubblicazione PC in tempo reale: aggiorna dati/schede/messaggio senza
 * chiedere ad Alice di riaprire Workout. In Live non ridisegna sotto le dita. */
(function ascoltaPc() {
  let giri = 0;
  const attesa = setInterval(() => {
    giri += 1;
    const P = window.BD_PRESCRIZIONE;
    if (P && typeof P.ascoltaDocumento === "function") {
      clearInterval(attesa);
      P.ascoltaDocumento({ sdk: window.firebase, config: window.BD_B, finestra: window,
        suDati: () => { ultimaLetturaNumeri = 0; ultimaLetturaSchede = 0; caricaNumeri(); caricaSchede(); },
        suErrore: () => { DATI.motivoLettura = "sincronizzazione in pausa: riprovo da sola"; }
      }).catch(() => {});
    } else if (giri > 50) clearInterval(attesa);
  }, 100);
})();
window.BD_TELEFONO = { DATI, stato, vai, applicaNumeri, applicaDettaglioSalvato, applicaCacheSchermate, esportaBackupLocale, contenutoLive, mostraConfermaUscitaLive, mostraStoricoEsercizio, mostraAnteprimaOggi, aggiornaSchedaProssima, mostraConfermaCancellaSeduta, annullaCancellazioneSeduta, mostraDettaglioSeduta, mostraModificaSeduta, feedbackPendente, salvaFeedbackPendente, aggiornaFeedbackPendente, ripresaAllenamento, rigaCancellata, tutteEsclusioni, segnaOrarioSeduta, durataSedutaMinuti, inviaFeedbackSeduta, salvaBozzaLive, ripristinaBozzaLive, riprendiBozzaAllAvvio, annullaLive, sincronizzaOra, caricaNumeri, caricaSchede, segnaSedutaSalvata, aggiornaDopoImport, applicaSeduteProprie, caricaSeduteProprie, tipoSchermoDi, aggiornaTipoSchermo, cellaGriglia: classeCella, schermate: Object.keys(SCHERME), vista: () => vista,
  botDiva: bot,
  splash: () => document.getElementById("premiumSplash"), chiudiSplash };

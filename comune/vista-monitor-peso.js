/* Barbell Diva B — la tab «Monitor peso» nella forma della foto 07 (passo 102).
 *
 * La struttura è quella del mockup: in testa il titolo e una riga di
 * spiegazione, a destra il selettore dell'intervallo; poi la carta grande
 * «Andamento peso medio settimanale» con la legenda in testa, l'asse Y in kg,
 * l'asse X a settimane, la linea rosa della media a sette giorni, la
 * tratteggiata verde dell'obiettivo (solo quando è dichiarato), la targhetta
 * sull'ultimo punto e i due riquadri «ultima media 7 giorni» e «obiettivo»;
 * sotto, «Ultime pesate» con data, peso, delta e media a sette giorni.
 *
 * Colori, font e filo sono quelli di Barbell Diva: solo token (nessun colore
 * nuovo). I conti stanno in comune/peso-medie.js; qui c'è solo il disegno.
 * Le pesate arrivano dallo stato di comune/peso-b.js (scheda della coach +
 * telefono, già unite dal ponte): questa pagina non legge niente da sola.
 */

import {
  normalizza, serieMedia7, conDelta, ritaglia, obiettivoKg, settimaneTra,
  kgTesto, deltaTesto, dataTabella, dataBreve, istante, INTERVALLI, intervalloScelto
} from "./peso-medie.js";

const NS = "http://www.w3.org/2000/svg";

function n(doc, tag, classe, testo) {
  const e = doc.createElement(tag);
  if (classe) e.className = classe;
  if (testo != null) e.textContent = String(testo);
  return e;
}

function svg(doc, tag, attr) {
  const e = doc.createElementNS(NS, tag);
  Object.keys(attr || {}).forEach((k) => {
    const v = attr[k];
    if (v != null) e.setAttribute(k, String(v));
  });
  return e;
}

/* Il testo che c'era prima in un nodo (lo scrive qualcun altro, o un giro
 * prima): serve a non rimettere la frase iniziale a ogni ridisegno. */
function testoPrecedente(doc, selettore) {
  const e = doc && doc.querySelector ? doc.querySelector(selettore) : null;
  return e ? String(e.textContent || "") : "";
}

const VUOTO_INIZIALE = "pesate del telefono: sto guardando";

/* ---------- il grafico ---------- */

/* Il passo delle tacche dell'asse Y: 0,2 / 0,5 / 1 / 2 / 5 kg, il più piccolo
 * che tiene quattro righe dentro il disegno. */
function passoAsse(range) {
  const passi = [0.2, 0.5, 1, 2, 5, 10];
  const ideale = range / 5;
  for (let i = 0; i < passi.length; i += 1) if (passi[i] >= ideale) return passi[i];
  return 10;
}

function arrotonda(v, passo) {
  return Math.round(v / passo) * passo;
}

/* Il disegno vero e proprio: un SVG nelle misure del riquadro (altezza 190,
 * la stessa di prima), con assi, linea, obiettivo, targhette. `punti` è la
 * serie della media a sette giorni già ritagliata al periodo. */
export function disegnaGrafico(doc, box, punti, opzioni) {
  if (!doc || !box) return null;
  const o = opzioni || {};
  const lista = (Array.isArray(punti) ? punti : []).filter((p) => p && p.media7 != null);
  if (!lista.length) return null;

  const W = Math.max(300, Math.round(box.clientWidth || box.offsetWidth || 660));
  const H = 190;
  const M = { sx: 46, dx: 58, su: 12, giu: 30 };
  const pw = Math.max(60, W - M.sx - M.dx);
  const ph = Math.max(60, H - M.su - M.giu);

  const obiettivo = obiettivoKg(o.obiettivo);
  const valori = lista.map((p) => p.media7).concat(obiettivo == null ? [] : [obiettivo]);
  let lo = Math.min.apply(null, valori);
  let hi = Math.max.apply(null, valori);
  if (!(hi > lo)) { lo -= 0.6; hi += 0.6; }
  const margine = (hi - lo) * 0.12;
  lo -= margine;
  hi += margine;
  const passo = passoAsse(hi - lo);
  const tLo = arrotonda(lo, passo);
  const tHi = arrotonda(hi, passo);

  const da = o.da || (lista.length ? lista[0].data : null);
  const a = o.a || (lista.length ? lista[lista.length - 1].data : null);
  const t0 = istante(da);
  const t1 = istante(a);
  const x = (iso) => {
    const t = istante(iso);
    if (t == null || t0 == null || t1 == null) return M.sx + pw / 2;
    if (t1 === t0) return M.sx + pw / 2;
    return M.sx + ((t - t0) / (t1 - t0)) * pw;
  };
  const y = (v) => M.su + ph - ((v - tLo) / (tHi - tLo)) * ph;

  const g = svg(doc, "svg", {
    viewBox: "0 0 " + W + " " + H,
    width: "100%",
    height: String(H),
    preserveAspectRatio: "none",
    role: "img",
    "data-grafico": "peso-medio",
    style: "width:100%;height:" + H + "px;display:block;overflow:visible"
  });
  const titolo = svg(doc, "title", {});
  titolo.textContent = "Peso medio a 7 giorni, dal " + dataTabella(da) + " al " + dataTabella(a)
    + (obiettivo == null ? ", obiettivo non dichiarato" : ", obiettivo " + kgTesto(obiettivo) + " kg");
  g.appendChild(titolo);

  /* le righe dell'asse Y con i chili: il trattino non si scrive */
  for (let v = tLo; v <= tHi + passo / 2; v += passo) {
    const yy = y(v);
    g.appendChild(svg(doc, "line", { x1: M.sx, x2: M.sx + pw, y1: yy, y2: yy, stroke: "var(--linea)", "stroke-width": "1", opacity: "0.55" }));
    const t = svg(doc, "text", {
      x: M.sx - 8, y: yy + 3, "text-anchor": "end", "font-family": "var(--mono)", "font-size": "9",
      fill: "var(--muto)", "data-asse-kg": "1"
    });
    t.textContent = kgTesto(v);
    g.appendChild(t);
  }
  /* il nome dell'asse Y, girato come nella foto */
  const nomeY = svg(doc, "text", {
    x: 12, y: M.su + ph / 2, transform: "rotate(-90 12 " + (M.su + ph / 2) + ")",
    "text-anchor": "middle", "font-family": "var(--mono)", "font-size": "9", fill: "var(--fioco)"
  });
  nomeY.textContent = "Peso (kg)";
  g.appendChild(nomeY);

  /* l'asse X: una tacca ogni sette giorni (la settimana), con le date */
  const settimane = settimaneTra(da, a);
  const larghezzaEtichetta = 46;
  const massimo = Math.max(2, Math.floor(pw / larghezzaEtichetta));
  const salto = Math.max(1, Math.ceil(settimane.length / massimo));
  settimane.forEach((iso, i) => {
    const xx = x(iso);
    g.appendChild(svg(doc, "line", { x1: xx, x2: xx, y1: M.su + ph, y2: M.su + ph + 4, stroke: "var(--linea)", "stroke-width": "1" }));
    if (i % salto !== 0) return;
    const t = svg(doc, "text", {
      x: xx, y: M.su + ph + 16, "text-anchor": "middle", "font-family": "var(--mono)", "font-size": "9",
      fill: "var(--fioco)", "data-tacca-settimana": iso
    });
    t.textContent = dataBreve(iso);
    g.appendChild(t);
  });
  g.appendChild(svg(doc, "line", { x1: M.sx, x2: M.sx + pw, y1: M.su + ph, y2: M.su + ph, stroke: "var(--linea)", "stroke-width": "1" }));

  /* l'obiettivo: tratteggiata verde, solo se dichiarato */
  if (obiettivo != null) {
    const yy = y(obiettivo);
    g.appendChild(svg(doc, "line", {
      x1: M.sx, x2: M.sx + pw, y1: yy, y2: yy, stroke: "var(--verde)", "stroke-width": "1.6",
      "stroke-dasharray": "6 5", "data-linea-obiettivo": "1"
    }));
    const largoOb = 40;
    g.appendChild(svg(doc, "rect", {
      x: M.sx + pw + 6, y: yy - 9, width: largoOb, height: 18, rx: 5,
      fill: "var(--verde)", "fill-opacity": "0.16", stroke: "var(--verde)", "stroke-width": "1"
    }));
    const tOb = svg(doc, "text", {
      x: M.sx + pw + 6 + largoOb / 2, y: yy + 3.5, "text-anchor": "middle",
      "font-family": "var(--mono)", "font-size": "10", "font-weight": "800", fill: "var(--verde)", "data-targa-obiettivo": "1"
    });
    tOb.textContent = kgTesto(obiettivo);
    g.appendChild(tOb);
  }

  /* la linea della media a sette giorni e i suoi punti */
  const xy = lista.map((p) => [x(p.data), y(p.media7)]);
  if (xy.length > 1) {
    g.appendChild(svg(doc, "polyline", {
      points: xy.map((q) => q[0].toFixed(1) + "," + q[1].toFixed(1)).join(" "),
      fill: "none", stroke: "var(--pink)", "stroke-width": "2.2", "stroke-linejoin": "round",
      "stroke-linecap": "round", "data-linea-peso": "1"
    }));
  }
  lista.forEach((p, i) => {
    const c = svg(doc, "circle", {
      cx: xy[i][0].toFixed(1), cy: xy[i][1].toFixed(1), r: i === lista.length - 1 ? "4" : "3.2",
      fill: "var(--pink)", "data-punto": "1", "data-giorno": p.data
    });
    const tt = svg(doc, "title", {});
    tt.textContent = dataTabella(p.data) + " · media 7 giorni " + kgTesto(p.media7) + " kg";
    c.appendChild(tt);
    g.appendChild(c);
  });

  /* la targhetta sull'ultimo punto: il numero che si legge nella foto */
  const ultimo = lista[lista.length - 1];
  const ux = x(ultimo.data);
  const uy = Math.min(M.su + ph - 10, Math.max(M.su + 10, y(ultimo.media7)));
  const testoUltimo = kgTesto(ultimo.media7);
  const largo = 12 + testoUltimo.length * 6.4;
  const targa = svg(doc, "g", { "data-targa-ultimo": "1" });
  targa.appendChild(svg(doc, "line", { x1: ux + 4, x2: M.sx + pw + 2, y1: uy, y2: uy, stroke: "var(--pink)", "stroke-width": "1", opacity: "0.5" }));
  targa.appendChild(svg(doc, "rect", {
    x: M.sx + pw + 6, y: uy - 9, width: largo, height: 18, rx: 5,
    fill: "var(--pink)", "fill-opacity": "0.16", stroke: "var(--pink)", "stroke-width": "1"
  }));
  const testo = svg(doc, "text", {
    x: M.sx + pw + 6 + largo / 2, y: uy + 3.5, "text-anchor": "middle",
    "font-family": "var(--mono)", "font-size": "10", "font-weight": "800", fill: "var(--pink)"
  });
  testo.textContent = testoUltimo;
  targa.appendChild(testo);
  g.appendChild(targa);

  box.textContent = "";
  box.appendChild(g);
  return { punti: lista.length, obiettivo: obiettivo != null, larghezza: W };
}

/* Il grafico si ridisegna quando il riquadro cambia larghezza: una pagina
 * nascosta al momento del disegno non resta con le misure sbagliate. */
function disegnaEosserva(doc, box, punti, opzioni) {
  const esito = disegnaGrafico(doc, box, punti, opzioni);
  if (box) box.__pwDati = { punti: punti || [], opzioni: opzioni || {}, larghezza: box.clientWidth || 0 };
  const win = doc && doc.defaultView;
  if (box && win && typeof win.ResizeObserver === "function" && !box.__pwOsserva) {
    box.__pwOsserva = new win.ResizeObserver(() => {
      const largo = Math.round(box.clientWidth || 0);
      if (!largo || !box.__pwDati || !box.__pwDati.punti.length) return;
      if (Math.abs((box.__pwDati.larghezza || 0) - largo) < 4) return;
      box.__pwDati.larghezza = largo;
      disegnaGrafico(doc, box, box.__pwDati.punti, box.__pwDati.opzioni);
    });
    box.__pwOsserva.observe(box);
  }
  return esito;
}

/* ---------- i pezzi della pagina ---------- */

function badge(doc, testo) {
  const b = n(doc, "span", "pw-badge");
  b.id = "mp-badge";
  b.appendChild(n(doc, "i", ""));
  b.appendChild(doc.createTextNode(testo));
  return b;
}

function riquadro(doc, etichetta, valore, unita, sotto, tono) {
  const k = n(doc, "div", "pw-k" + (tono ? " " + tono : ""));
  k.appendChild(n(doc, "span", "pw-kl", etichetta));
  const b = n(doc, "b", "pw-kv");
  b.appendChild(doc.createTextNode(valore));
  if (unita) b.appendChild(n(doc, "small", "", unita));
  k.appendChild(b);
  if (sotto) k.appendChild(n(doc, "i", "pw-kn", sotto));
  return k;
}

const FRASE_SENZA = {
  vuoto: "La linea e la media compaiono appena registri la prima pesata dal telefono (Corpo › Registra peso) o importi la scheda della coach.",
  "non-letto": "Il peso non è stato letto: la pagina non disegna niente invece di mostrare una linea piatta."
};

/* La pagina intera dentro `contenitore`. `opzioni`:
 *   stato        lo stato di comune/peso-b.js (letto / vuoto / non-letto)
 *   obiettivo    il peso obiettivo in kg, se è dichiarato (null altrimenti)
 *   memoria      { intervallo } — il selettore ricorda la scelta tra i giri
 *   testoStato   la frase di stato di comune/peso-b.js (una sola, per tutte le pagine)
 */
export function renderMonitorPeso(doc, contenitore, opzioni) {
  if (!doc || !contenitore) return null;
  const o = opzioni || {};
  const stato = o.stato && typeof o.stato === "object" ? o.stato : { stato: "non-letto", pesate: [], motivo: null };
  const memoria = o.memoria && typeof o.memoria === "object" ? o.memoria : { intervallo: "tutto" };
  if (!intervalloScelto(memoria.intervallo)) memoria.intervallo = "tutto";
  const pesate = normalizza(stato.pesate || []);
  const letto = stato.stato === "letto" && pesate.length > 0;
  const testoStato = typeof o.testoStato === "function"
    ? String(o.testoStato(stato))
    : (stato.motivo || (pesate.length ? pesate.length + " pesate" : "nessuna pesata registrata"));
  const obiettivo = obiettivoKg(o.obiettivo);
  const profilo = testoPrecedente(doc, "[data-peso-profilo]");
  const nomePrecedente = testoPrecedente(doc, "#pag-monitor-peso .mp-who b").trim();
  const telefono = testoPrecedente(doc, "#mp-telefono");

  contenitore.textContent = "";
  contenitore.setAttribute("data-vista-peso", letto ? "letto" : stato.stato === "vuoto" ? "vuoto" : "non-letto");

  /* ---- testa: titolo, spiegazione, stato; a destra l'intervallo ---- */
  const testa = n(doc, "div", "pw-testa");
  const colonna = n(doc, "div", "pw-testa-t");
  colonna.appendChild(n(doc, "div", "v-occhiello", "Alimentazione · Monitor peso"));
  const h = n(doc, "h2");
  h.appendChild(doc.createTextNode("Monitor "));
  h.appendChild(n(doc, "i", "", "peso"));
  colonna.appendChild(h);
  colonna.appendChild(n(doc, "p", "v-testo",
    "L'andamento del peso medio a sette giorni e il confronto con l'obiettivo. Le pesate sono quelle vere, della scheda e del telefono."));
  const riga = n(doc, "div", "pw-stato");
  /* Il nome dell'atleta resta un nodo suo (`.mp-who b`): lo riempie
   * comune/anagrafica-b.js con mostraNomeAtleta, come nelle altre due pagine.
   * Se il disegno ricostruisce la testata, il nome già scritto si tiene. */
  const nome = n(doc, "span", "pw-fi mp-who");
  const nomeB = n(doc, "b", "", nomePrecedente || "atleta");
  nome.appendChild(nomeB);
  riga.appendChild(nome);
  riga.appendChild(badge(doc, testoStato));
  const chi = n(doc, "span", "pw-fi");
  chi.setAttribute("data-peso-profilo", "1");
  chi.textContent = profilo || "altezza e età non registrate";
  riga.appendChild(chi);
  const tel = n(doc, "span", "pw-fi");
  tel.id = "mp-telefono";
  tel.textContent = telefono || VUOTO_INIZIALE;
  riga.appendChild(tel);
  colonna.appendChild(riga);
  testa.appendChild(colonna);

  /* Passo 120 — il periodo in alto a destra sta in una pillola sola con il
   * calendario e il selettore, come la foto 07; e la testata lascia spazio al
   * tasto fluttuante in alto a destra, così non lo copre. */
  const filtri = n(doc, "div", "pw-filtri");
  const periodo = ritaglia(pesate, memoria.intervallo);
  const etichettaPeriodo = n(doc, "span", "pw-periodo");
  etichettaPeriodo.setAttribute("data-pw-periodo", "1");
  etichettaPeriodo.textContent = periodo.da && periodo.a
    ? dataTabella(periodo.da) + " – " + dataTabella(periodo.a)
    : "nessun periodo";
  const sel = n(doc, "select", "pw-sel");
  sel.id = "mp-intervallo";
  sel.setAttribute("aria-label", "Intervallo di date del grafico");
  INTERVALLI.forEach((i) => {
    const opt = n(doc, "option", "", i.testo);
    opt.value = i.chiave;
    if (i.chiave === memoria.intervallo) opt.selected = true;
    sel.appendChild(opt);
  });
  sel.onchange = () => {
    memoria.intervallo = sel.value;
    renderMonitorPeso(doc, contenitore, Object.assign({}, o, { memoria }));
  };
  const pillola = n(doc, "div", "pw-data-pill");
  const cal = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
  cal.setAttribute("viewBox", "0 0 16 16");
  cal.setAttribute("width", "13");
  cal.setAttribute("height", "13");
  cal.setAttribute("fill", "none");
  cal.setAttribute("stroke", "currentColor");
  cal.setAttribute("stroke-width", "1.4");
  cal.setAttribute("stroke-linecap", "round");
  cal.setAttribute("stroke-linejoin", "round");
  cal.setAttribute("aria-hidden", "true");
  const contorno = doc.createElementNS("http://www.w3.org/2000/svg", "rect");
  contorno.setAttribute("x", "2.5"); contorno.setAttribute("y", "3.5");
  contorno.setAttribute("width", "11"); contorno.setAttribute("height", "10"); contorno.setAttribute("rx", "1.5");
  cal.appendChild(contorno);
  const segni = doc.createElementNS("http://www.w3.org/2000/svg", "path");
  segni.setAttribute("d", "M2.5 6.5h11M5.5 2v3M10.5 2v3");
  cal.appendChild(segni);
  pillola.appendChild(cal);
  pillola.appendChild(etichettaPeriodo);
  pillola.appendChild(sel);
  filtri.appendChild(pillola);
  testa.appendChild(filtri);
  contenitore.appendChild(testa);

  /* ---- la carta grande ---- */
  const carta = n(doc, "section", "pw-card");
  const ch = n(doc, "div", "pw-ch");
  /* Passo 120 — titolo e legenda a sinistra, i due riquadri (Ultima media 7
   * giorni · Obiettivo) affiancati in alto a destra, come la foto 07. */
  const chSx = n(doc, "div", "pw-ch-sx");
  chSx.appendChild(n(doc, "h4", "", "Andamento peso medio settimanale"));
  const leg = n(doc, "div", "pw-leg");
  leg.setAttribute("data-pw-legenda", obiettivo == null ? "senza-obiettivo" : "con-obiettivo");
  const vocePeso = n(doc, "span", "pw-legv");
  vocePeso.appendChild(n(doc, "i", "linea-peso"));
  vocePeso.appendChild(doc.createTextNode("Peso medio (7 giorni)"));
  leg.appendChild(vocePeso);
  if (obiettivo != null) {
    const voceOb = n(doc, "span", "pw-legv");
    voceOb.appendChild(n(doc, "i", "linea-obiettivo"));
    voceOb.appendChild(doc.createTextNode("Obiettivo"));
    leg.appendChild(voceOb);
  }
  chSx.appendChild(leg);
  ch.appendChild(chSx);
  const kpi = n(doc, "div", "pw-kpi");
  kpi.id = "mp-kpi";
  ch.appendChild(kpi);
  carta.appendChild(ch);

  const corpo = n(doc, "div", "pw-corpo");
  const grafico = n(doc, "div", "pw-grafico");
  grafico.id = "mp-chart";

  /* La serie con la media a sette giorni e il ritaglio al periodo valgono per
   * tutte e due le carte: si calcolano una volta sola. */
  const serie = letto ? serieMedia7(pesate) : [];
  const dentro = letto && periodo.pesate.length
    ? serie.filter((p) => p.data >= periodo.da && p.data <= periodo.a)
    : [];

  if (!letto) {
    const frase = FRASE_SENZA[stato.stato] || (stato.motivo
      ? "Il peso non si è potuto leggere (" + stato.motivo + ")."
      : FRASE_SENZA["non-letto"]);
    const v = n(doc, "p", "pw-vuoto", frase);
    v.setAttribute("data-pw-vuoto", "1");
    grafico.appendChild(v);
    const vk = n(doc, "p", "pw-vuoto", testoStato + ".");
    vk.setAttribute("data-pw-kpi-vuoto", "1");
    kpi.appendChild(vk);
  } else {
    disegnaEosserva(doc, grafico, dentro, { da: periodo.da, a: periodo.a, obiettivo });
    if (!dentro.length) {
      grafico.appendChild(n(doc, "p", "pw-vuoto", "Nessuna pesata in questo intervallo: scegline uno più largo."));
    }
    const ultima = dentro.length ? dentro[dentro.length - 1] : serie[serie.length - 1];
    const m = ultima ? mediaSetteDi(serie, ultima.data) : null;
    kpi.appendChild(riquadro(doc, "Ultima media 7 giorni",
      m ? kgTesto(m.media) : "—", " kg",
      ultima ? dataTabella(ultima.data) + " · " + (m && m.n === 1 ? "1 pesata nella finestra" : (m ? m.n + " pesate nella finestra" : "nessuna pesata")) : "nessuna pesata",
      "media"));
    kpi.appendChild(riquadro(doc, "Obiettivo",
      obiettivo == null ? "—" : kgTesto(obiettivo), obiettivo == null ? "" : " kg",
      obiettivo == null ? "non dichiarato: la linea tratteggiata compare quando c'è" : "linea tratteggiata verde nel grafico",
      obiettivo == null ? "assente" : "obiettivo"));
  }
  corpo.appendChild(grafico);
  carta.appendChild(corpo);
  if (letto) {
    const nota = n(doc, "p", "pw-nota",
      "Le medie sono calcolate sugli ultimi 7 giorni. Dove in sette giorni c'è una pesata sola, la media è quella pesata.");
    nota.setAttribute("data-pw-nota", "1");
    carta.appendChild(nota);
  }
  contenitore.appendChild(carta);

  /* ---- le ultime pesate ---- */
  const carta2 = n(doc, "section", "pw-card");
  const ch2 = n(doc, "div", "pw-ch");
  ch2.appendChild(n(doc, "h4", "", "Ultime pesate"));
  ch2.appendChild(n(doc, "span", "", letto ? "dalla più recente" : "nessuna da mostrare"));
  carta2.appendChild(ch2);
  const tab = n(doc, "div", "pw-tab");
  tab.setAttribute("role", "table");
  tab.setAttribute("aria-label", "Ultime pesate: data, peso, delta, media a sette giorni");
  const intestazione = n(doc, "div", "pw-th", "");
  intestazione.setAttribute("role", "row");
  tab.appendChild(intestazione);
  ["Data", "Peso (kg)", "Delta", "Media 7 giorni (kg)"].forEach((t, i) => {
    const s = n(doc, "span", i === 0 ? "pw-c1" : "", t);
    s.setAttribute("role", "columnheader");
    tab.firstChild.appendChild(s);
  });
  const righe = n(doc, "div", "pw-righe");
  righe.id = "mp-sett";
  if (letto) {
    const conDeltaTutte = conDelta(pesate);
    const mappa = {};
    conDeltaTutte.forEach((r) => { mappa[r.data] = r; });
    const dellaVista = dentro.length ? dentro : serie;
    const ordinate = dellaVista.slice().sort((x, y) => (x.data < y.data ? 1 : -1));
    if (!ordinate.length) {
      righe.appendChild(n(doc, "p", "pw-vuoto", "Nessuna pesata in questo intervallo."));
    }
    ordinate.forEach((p) => {
      const r = mappa[p.data] || p;
      const riga2 = n(doc, "div", "pw-tr");
      riga2.setAttribute("role", "row");
      riga2.setAttribute("data-riga-peso", p.data);
      const c1 = n(doc, "span", "pw-c1");
      c1.setAttribute("role", "cell");
      c1.appendChild(doc.createTextNode(dataTabella(p.data)));
      if (p.ora) c1.appendChild(n(doc, "small", "pw-ora", p.ora));
      riga2.appendChild(c1);
      const c2 = n(doc, "span", "pw-c2", kgTesto(p.kg));
      c2.setAttribute("role", "cell");
      riga2.appendChild(c2);
      const c3 = n(doc, "span", "pw-c3" + (r.verso ? " " + r.verso : ""));
      c3.setAttribute("role", "cell");
      c3.setAttribute("data-verso", r.verso || "prima");
      c3.textContent = r.delta == null
        ? "—"
        : (r.verso === "su" ? "↑ " : r.verso === "giu" ? "↓ " : "= ") + deltaTesto(r.delta);
      riga2.appendChild(c3);
      const c4 = n(doc, "span", "pw-c4", p.media7 == null ? "—" : kgTesto(p.media7));
      c4.setAttribute("role", "cell");
      riga2.appendChild(c4);
      righe.appendChild(riga2);
    });
  } else {
    righe.appendChild(n(doc, "p", "pw-vuoto", testoStato + "."));
  }
  tab.appendChild(righe);
  carta2.appendChild(tab);
  const fondo = n(doc, "p", "pw-nota",
    "Le medie sono calcolate sugli ultimi 7 giorni; il delta è la differenza con la pesata precedente.");
  carta2.appendChild(fondo);
  contenitore.appendChild(carta2);

  return {
    pesate: pesate.length,
    mostrate: periodo.pesate.length,
    obiettivo: obiettivo,
    intervallo: memoria.intervallo,
    periodo: { da: periodo.da, a: periodo.a }
  };
}

/* La media a sette giorni di un giorno, presa dalla serie già calcolata. */
function mediaSetteDi(serie, giorno) {
  const riga = (serie || []).find((p) => p.data === giorno);
  if (!riga || riga.media7 == null) return null;
  return { media: riga.media7, n: riga.nFinestra };
}

/* Collega la pagina e le lascia il modo di ridisegnarsi quando arrivano le
 * pesate del telefono (il ponte chiama window.BDPESO_PITTA, che chiama qui).
 * `win.BD_MONITOR_PESO.pitta(stato, profilo)` è l'unico ingresso. */
export function collegaMonitorPeso(win, opzioni) {
  const w = win || (typeof window !== "undefined" ? window : null);
  if (!w || !w.document) return null;
  const doc = w.document;
  const P = w.BDPesoB;
  const memoria = { intervallo: "tutto" };
  const base = Object.assign({ memoria }, opzioni || {});

  const pitta = (stato) => {
    /* Lo stato si accetta com'è (quello di comune/peso-b.js), ma se arriva solo
     * l'elenco delle pesate si ricostruisce con leggiPeso: testoPeso ha bisogno
     * di «ultima» per dire la frase, e uno stato monco non deve far cadere la
     * pagina. */
    const grezzo = stato || (P && P.leggiPeso ? P.leggiPeso() : null);
    const st = (P && P.leggiPeso && grezzo && Array.isArray(grezzo.pesate)
      && (grezzo.stato === "letto" || grezzo.stato === "vuoto"))
      ? P.leggiPeso({ pesate: grezzo.pesate })
      : (grezzo || { stato: "non-letto", pesate: [], motivo: "il modulo del peso non è caricato" });
    return renderMonitorPeso(doc, doc.querySelector("#mp-corpo"), Object.assign({}, base, {
      memoria,
      stato: st,
      obiettivo: base.obiettivo != null ? base.obiettivo : obiettivoDichiarato(w),
      testoStato: P && P.testoPeso ? () => P.testoPeso(st) : null
    }));
  };

  w.BD_MONITOR_PESO = { pitta, memoria };
  return pitta();
}

/* L'obiettivo, se qualcuno lo ha dichiarato: il numero in
 * window.BD_OBIETTIVO_PESO (o nell'oggetto {kg}). Oggi nessuno lo dichiara e
 * la pagina lo dice; quando ci sarà (la fase) la linea compare da sola. */
export function obiettivoDichiarato(win) {
  const w = win && win.window ? win.window : win;
  if (!w) return null;
  return obiettivoKg(w.BD_OBIETTIVO_PESO);
}

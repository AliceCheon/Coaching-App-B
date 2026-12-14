/* Barbell Diva B — la ruota del ciclo (passo 98).
 *
 * Alice ha visto una proposta esterna con una ruota a 28 tacche e ha chiesto
 * la stessa idea qui, con le nostre regole: «puoi farlo tu?».
 *
 * Questa ruota è un DISEGNO della regola che vive in `comune/ciclo.js`: una
 * tacca per ogni giorno del ciclo dichiarato (28 di partenza, 30 se la durata
 * è 30), i giorni futuri spenti, oggi acceso con la pallina e l'anello del
 * colore della fase, al centro il giorno con OGGI e il nome della fase.
 *
 * Non ricalcola niente: riceve lo stato di `statoCiclo()` e lo disegna. Se lo
 * stato è neutro (nessuna data, data nel futuro, ciclo finito) la ruota è
 * neutra: le tacche restano spente, il centro dice perché, e nessun giorno
 * viene acceso o inventato.
 *
 * Colori: SOLO i token di Barbell Diva — rosa #FF4FA3 (mestruale, più carico
 * #FF2D95 dove serve), viola #A855F7 (luteale), lilla #C9A7FF (le tacche
 * spente), verde #7BE0A8 (follicolare), giallo #FFE066 (ovulazione). Alice ha
 * chiesto espressamente di non cambiare i colori originali: qui non si
 * inventa una tinta.
 *
 * Le fasi si distinguono anche per FORMA, non solo per colore: la mestruale è
 * una tacca più spessa con l'alone, l'ovulazione una tacca più lunga (una
 * sola, e non sparisce fra le altre), follicolare e luteale sono fine.
 *
 * Funzioni PURE: nessun DOM, nessuna rete, nessuna scrittura. Guardia 02:
 * niente `new Map`, niente `new Set` e nessuna forzatura CSS.
 */

import { DURATA_PREDEFINITA, FASI, faseDi } from "./ciclo.js";

/* I colori, presi dai token di Barbell Diva (uno per fase). */
export const COLORI = Object.freeze({
  mestruale: "#FF4FA3",
  mestrualeCarico: "#FF2D95",
  follicolare: "#7BE0A8",
  ovulazione: "#FFE066",
  luteale: "#A855F7",
  spenta: "#C9A7FF"
});

/* La forma di ogni fase: spessore della tacca, quanto sporge, alone. La tinta
 * da sola non basta a chi non distingue due colori vicini. */
export const FORME = Object.freeze({
  mestruale: Object.freeze({ spessore: 7, lunghezza: 9, alone: true }),
  follicolare: Object.freeze({ spessore: 3, lunghezza: 8, alone: false }),
  ovulazione: Object.freeze({ spessore: 4, lunghezza: 19, alone: false }),
  luteale: Object.freeze({ spessore: 3, lunghezza: 8, alone: false })
});

/* Il disegno: un quadrato di 200 unità, il centro, il raggio da cui partono le
 * tacche. Le misure stanno qui, non nelle pagine: telefono e PC disegnano la
 * stessa ruota. */
export const LATO = 200;
export const RAGGIO = 62;
/* L'anello della fase in corso sta fuori dalle tacche, sopra la più lunga. */
export const RAGGIO_ANELLO = 92;

const senzaFase = Object.freeze({ spessore: 2, lunghezza: 6, alone: false });

export function coloreFase(chiave) {
  return COLORI[String(chiave == null ? "" : chiave)] || COLORI.spenta;
}

export function formaFase(chiave) {
  return FORME[String(chiave == null ? "" : chiave)] || senzaFase;
}

/* La durata dichiarata, letta come numero utile: una durata storta non deve
 * far sparire la ruota, si ricade sulla regola di partenza. */
export function durataRuota(durata) {
  const n = Number(durata);
  return Number.isFinite(n) && n >= 1 ? Math.round(n) : DURATA_PREDEFINITA;
}

/* Vero quando la ruota non può mostrare un giorno: nessuna data, una data nel
 * futuro, oppure il ciclo dichiarato già finito. In tutti e tre i casi le
 * tacche restano spente e il centro lo dice — nessun giorno inventato. */
export function eNeutra(stato) {
  const st = stato || {};
  if (!st.registrato) return true;
  if (st.prima) return true;
  if (st.oltre) return true;
  if (st.giorno == null) return true;
  return false;
}

/* La frase del centro quando la ruota è neutra: dice sempre il perché, mai un
 * numero. */
export function centroNeutro(stato) {
  const st = stato || {};
  /* Nessun numero nel centro: un giorno che non c'è non si disegna. */
  if (!st.registrato) return { etichetta: "NESSUNA DATA", giorno: "", fase: "Data d'inizio non registrata", colore: "" };
  if (st.prima) return { etichetta: "NON INIZIATO", giorno: "", fase: "Il ciclo parte quel giorno", colore: "" };
  if (st.oltre) return { etichetta: "FUORI CICLO", giorno: "", fase: "Aggiorna il primo giorno", colore: "" };
  return { etichetta: "—", giorno: "", fase: "—", colore: "" };
}

/* Le tacche: una per giorno, con colore, spessore e lunghezza della sua fase.
 * `oggi` è la sola accesa; `futuro` è spenta ma tiene la sua forma, così si
 * vede anche quanto manca e dove cade l'ovulazione. */
export function taccheCiclo(stato) {
  const st = stato || {};
  const durata = durataRuota(st.durata);
  const neutra = eNeutra(st);
  const oggiGiorno = neutra ? null : st.giorno;
  const elenco = [];
  for (let g = 1; g <= durata; g += 1) {
    const f = faseDi(g, durata);
    const forma = formaFase(f && f.chiave);
    const oggi = oggiGiorno === g;
    const futuro = oggiGiorno != null && g > oggiGiorno;
    elenco.push({
      giorno: g,
      chiave: neutra ? null : (f ? f.chiave : null),
      nome: !neutra && f ? f.nome : "",
      colore: neutra ? COLORI.spenta : coloreFase(f && f.chiave),
      spessore: neutra ? senzaFase.spessore : forma.spessore,
      lunghezza: neutra ? senzaFase.lunghezza : forma.lunghezza,
      alone: neutra ? false : forma.alone,
      oggi: oggi,
      futuro: futuro,
      /* I giorni futuri sono spenti; la ruota neutra è spenta tutta. */
      opacita: neutra ? 0.3 : (futuro ? 0.28 : 1)
    });
  }
  return elenco;
}

/* Le posizioni: la tacca del giorno 1 sta in alto, le altre girano in senso
 * orario. Numeri arrotondati a due decimali per avere un disegno stabile. */
export function geometria(tacche, opz) {
  const o = opz || {};
  const lato = Number(o.lato) > 0 ? Number(o.lato) : LATO;
  const centro = lato / 2;
  const r0 = Number(o.raggio) > 0 ? Number(o.raggio) : RAGGIO;
  const elenco = tacche || [];
  const passo = elenco.length ? 360 / elenco.length : 0;
  const giro = Math.PI / 180;
  const due = (n) => Math.round(n * 100) / 100;
  return elenco.map((t, i) => {
    const angolo = -90 + i * passo;
    const rad = angolo * giro;
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    const r1 = r0 + t.lunghezza;
    return {
      giorno: t.giorno,
      chiave: t.chiave,
      nome: t.nome,
      colore: t.colore,
      spessore: t.spessore,
      lunghezza: t.lunghezza,
      alone: t.alone,
      oggi: t.oggi,
      futuro: t.futuro,
      opacita: t.opacita,
      angolo: due(angolo),
      x1: due(centro + c * r0),
      y1: due(centro + s * r0),
      x2: due(centro + c * r1),
      y2: due(centro + s * r1),
      /* La pallina dell'oggi sta in punta alla sua tacca, fuori dall'anello. */
      pallina: t.oggi ? { x: due(centro + c * (r1 + 3)), y: due(centro + s * (r1 + 3)), r: 3.4 } : null
    };
  });
}

/* Il colore e la frase del centro: «OGGI · 8 · Fase follicolare» con la fase
 * nel suo colore. Neutra: nessun numero, il perché scritto per esteso. */
export function centroRuota(stato) {
  const st = stato || {};
  if (eNeutra(st)) return centroNeutro(st);
  return {
    etichetta: "OGGI",
    giorno: String(st.giorno),
    fase: st.fase && st.fase.nome ? "Fase " + String(st.fase.nome).toLowerCase() : "Fase non calcolabile",
    colore: st.fase && st.fase.chiave ? coloreFase(st.fase.chiave) : ""
  };
}

/* La legenda: i giorni di ogni fase e quale è quella in corso. L'ultima fase
 * arriva fino alla durata dichiarata, come la regola. */
export function legendaCiclo(stato) {
  const st = stato || {};
  const durata = durataRuota(st.durata);
  const neutra = eNeutra(st);
  const corrente = !neutra && st.fase && st.fase.chiave ? st.fase.chiave : "";
  return FASI.map((f) => {
    const a = f.a == null ? durata : f.a;
    return {
      chiave: f.chiave,
      nome: f.nome,
      colore: coloreFase(f.chiave),
      da: f.da,
      a: a,
      giorni: f.da === a ? String(f.da) : f.da + "–" + a,
      corrente: f.chiave === corrente
    };
  });
}

/* La frase che descrive la ruota a chi non la vede (aria-label). */
export function testoRuota(stato) {
  const st = stato || {};
  const durata = durataRuota(st.durata);
  if (!st.registrato) return "Ruota del ciclo: nessuna data d'inizio, nessun giorno acceso.";
  if (st.prima) return "Ruota del ciclo: non ancora iniziato, nessun giorno acceso.";
  if (st.oltre) return "Ruota del ciclo: giorno " + st.giorno + ", oltre i " + durata + " giorni dichiarati, nessun giorno acceso.";
  return "Ruota del ciclo: giorno " + st.giorno + " di " + durata + ", " +
    (st.fase && st.fase.nome ? "fase " + String(st.fase.nome).toLowerCase() : "fase non calcolabile") + ".";
}

const due = (n) => Math.round(n * 100) / 100;
const esc = (s) => String(s == null ? "" : s)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/* L'SVG delle tacche e dell'anello. Il centro è HTML (sopra), così il testo
 * usa il font della pagina e resta leggibile dagli screen reader. */
export function svgRuota(stato, opz) {
  const o = opz || {};
  const st = stato || {};
  const tacche = geometria(taccheCiclo(st), o);
  const centro = (Number(o.lato) > 0 ? Number(o.lato) : LATO) / 2;
  const anello = (Number(o.raggio) > 0 ? Number(o.raggio) : RAGGIO) + 30;
  const centroTesto = centroRuota(st);

  const pezzi = [];
  pezzi.push('<svg class="rc-svg" viewBox="0 0 ' + LATO + " " + LATO + '" role="img" aria-label="' + esc(testoRuota(st)) + '">');
  if (!eNeutra(st) && centroTesto.colore) {
    /* L'anello del colore della fase: dice a colpo d'occhio dove siamo. */
    pezzi.push('<circle class="rc-anello" cx="' + centro + '" cy="' + centro + '" r="' + anello +
      '" fill="none" stroke="' + centroTesto.colore + '" stroke-width="1.8" opacity=".5"/>');
  }
  pezzi.push('<g class="rc-tacche">');
  tacche.forEach((t) => {
    const dati = ' data-giorno="' + t.giorno + '" data-fase="' + esc(t.chiave || "") +
      '" data-oggi="' + (t.oggi ? "si" : "no") + '" data-futuro="' + (t.futuro ? "si" : "no") + '"';
    if (t.alone) {
      /* L'alone = la stessa tacca più larga e trasparente sotto: la mestruale
       * si riconosce anche senza leggere il colore. */
      pezzi.push('<line class="rc-alone" x1="' + t.x1 + '" y1="' + t.y1 + '" x2="' + t.x2 + '" y2="' + t.y2 +
        '" stroke="' + t.colore + '" stroke-width="' + (t.spessore + 7) + '" stroke-linecap="round" opacity="' +
        due(t.opacita * 0.3) + '"/>');
    }
    pezzi.push('<line class="rc-tacca" x1="' + t.x1 + '" y1="' + t.y1 + '" x2="' + t.x2 + '" y2="' + t.y2 +
      '" stroke="' + t.colore + '" stroke-width="' + t.spessore + '" stroke-linecap="round" opacity="' +
      due(t.opacita) + '"' + dati + "/>");
  });
  pezzi.push("</g>");
  tacche.forEach((t) => {
    if (!t.pallina) return;
    pezzi.push('<circle class="rc-pallina" data-giorno="' + t.giorno + '" cx="' + t.pallina.x + '" cy="' +
      t.pallina.y + '" r="' + t.pallina.r + '" fill="' + t.colore + '" stroke="' + t.colore +
      '" stroke-width="1" opacity="1"/>');
  });
  pezzi.push("</svg>");
  return pezzi.join("");
}

/* La ruota completa da mettere nella card: disegno + centro. `compatto` è per
 * il telefono (stessa ruota, testo un filo più stretto). */
export function ruotaHtml(stato, opz) {
  const o = opz || {};
  const c = centroRuota(stato);
  const classi = "rc-ruota" + (o.compatto ? " rc-ruota--compatto" : "");
  return '<div class="' + classi + '">' + svgRuota(stato, o) +
    '<div class="rc-centro">' +
      '<span class="rc-etichetta" data-ciclo-oggi>' + esc(c.etichetta) + "</span>" +
      '<b class="rc-giorno' + (eNeutra(stato) ? " rc-giorno--nessuno" : "") + '" data-ciclo-numero>' + esc(c.giorno) + "</b>" +
      '<span class="rc-fase" data-ciclo-fase' + (c.colore ? ' style="color:' + c.colore + '"' : "") + ">" + esc(c.fase) + "</span>" +
    "</div></div>";
}

/* La legenda: una riga per fase, con i giorni e quella in corso accesa.
 * `data-corrente="si"` è l'aggancio che le prove guardano. */
export function legendaHtml(stato, opz) {
  const o = opz || {};
  const classe = "rc-legenda" + (o.due ? " rc-legenda--due" : "");
  const righe = legendaCiclo(stato).map((f) =>
    '<li class="rc-voce" data-fase="' + f.chiave + '" data-corrente="' + (f.corrente ? "si" : "no") + '">' +
      '<span class="rc-punto" style="background:' + f.colore + '"></span>' +
      '<span class="rc-nome">' + esc(f.nome) + "</span>" +
      '<span class="rc-giorni">' + esc(f.giorni) + "</span>" +
    "</li>");
  return '<ul class="' + classe + '">' + righe.join("") + "</ul>";
}

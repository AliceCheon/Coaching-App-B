/* comune/diva-facce.js — la Diva di Barbell Diva A, portata a sette espressioni.
 *
 * Fonte del disegno: src/diva-personality.js di A (buildDivaBotSvg) — stessa
 * robottina, stessa griglia (occhi a 93 e 147, y=117; bocca a y≈137), stessi
 * colori di B. Qui non c'è nessuna immagine: solo percorsi SVG in una stringa.
 *
 * Le sette facce richieste dal passo 66 sono felice, arrabbiata, assonnata,
 * triste, carica, studiosa, concentrata. Le prime cinque di A (idle, happy,
 * celebrating, thinking, rest) restano riconoscibili: cambiano i nomi, non il
 * muso. `faccia(nome)` rifiuta un nome che non è fra i sette: meglio un errore
 * esplicito di una faccia inventata che nessuno ha disegnato.
 */

export const ESPRESSIONI_DIVA = Object.freeze([
  "felice",
  "arrabbiata",
  "assonnata",
  "triste",
  "carica",
  "studiosa",
  "concentrata"
]);

export const ETICHETTE_DIVA = Object.freeze({
  felice: "Felice",
  arrabbiata: "Arrabbiata",
  assonnata: "Assonnata",
  triste: "Triste",
  carica: "Carica",
  studiosa: "Studiosa",
  concentrata: "Concentrata"
});

/* Le facce. Tutte sulla stessa griglia: occhi 93/147 a y=117, bocca a y≈137. */
const FACCE = Object.freeze({
  /* felice: occhi ad arco, sorriso pieno, guance (era `happy` di A) */
  felice:
    '<path class="fs" d="M80 119q13-21 26 0M134 119q13-21 26 0"/>' +
    '<path class="fp" d="M101 135q19 24 38 0c-4 28-34 28-38 0Z"/>' +
    '<circle class="gu" cx="76" cy="134" r="6"/><circle class="gu" cx="164" cy="134" r="6"/>',

  /* arrabbiata: sopracciglia a V rovesciata, occhi stretti, bocca in giù */
  arrabbiata:
    '<path class="fs" d="M79 104l27 13M161 104l-27 13"/>' +
    '<circle class="fp" cx="94" cy="120" r="7"/><circle class="fp" cx="146" cy="120" r="7"/>' +
    '<path class="fs" d="M105 144q15-12 30 0"/>' +
    '<path class="fs" d="M60 96l-10-8M180 96l10-8"/>',

  /* assonnata: palpebre chiuse e in giù, bocca piccola, le Z (era `rest`) */
  assonnata:
    '<path class="fs" d="M80 121q13 9 26 0M134 121q13 9 26 0"/>' +
    '<ellipse class="fp" cx="120" cy="142" rx="8" ry="6"/>' +
    '<text class="zz" x="166" y="92">Z</text><text class="zz" x="182" y="76">z</text>',

  /* triste: occhi bassi, sopracciglia alzate all'interno, bocca in giù */
  triste:
    '<circle class="fp" cx="93" cy="121" r="7"/><circle class="fp" cx="147" cy="121" r="7"/>' +
    '<path class="fs" d="M80 112l26-8M160 112l-26-8"/>' +
    '<path class="fs" d="M106 143q14-10 28 0"/>',

  /* carica: sorriso aperto, guance, scintille (l'esultanza di A, `cele`) */
  carica:
    '<path class="fs" d="M80 119q13-21 26 0M134 119q13-21 26 0"/>' +
    '<path class="fp" d="M99 134q21 28 42 0c-6 30-36 30-42 0Z"/>' +
    '<circle class="gu" cx="76" cy="136" r="6"/><circle class="gu" cx="164" cy="136" r="6"/>' +
    '<path class="sc" d="M176 92l10-4-4-10M64 92l-10-4 4-10"/>',

  /* studiosa: occhiali, pupille piccole, mezzo sorriso */
  studiosa:
    '<rect class="fr" x="74" y="103" width="38" height="29" rx="12"/>' +
    '<rect class="fr" x="128" y="103" width="38" height="29" rx="12"/>' +
    '<path class="fs" d="M112 116h16"/>' +
    '<circle class="fp" cx="93" cy="117" r="5"/><circle class="fp" cx="147" cy="117" r="5"/>' +
    '<path class="fs" d="M106 139q14 8 28 0"/>',

  /* concentrata: sopracciglia in dentro, pupille ferme, bocca tirata */
  concentrata:
    '<path class="fs" d="M80 106l26 10M160 106l-26 10"/>' +
    '<circle class="fp" cx="94" cy="122" r="6"/><circle class="fp" cx="146" cy="122" r="6"/>' +
    '<path class="fs" d="M108 140q12-6 24 0"/>'
});

/* Braccia: alzate quando è felice o carica, come nell'esultanza di A. */
function braccia(alzate) {
  const a = alzate ? [130, -130] : [0, 0];
  return (
    '<g class="braccio" transform="rotate(' + a[0] + ' 68 177)">' +
    '<circle class="jt" cx="68" cy="177" r="12"/>' +
    '<path class="sh" d="M64 172c-15 1-24 12-25 26-1 11 6 18 15 15 8-3 12-13 14-27Z"/>' +
    '<circle class="jt" cx="47" cy="208" r="9"/></g>' +
    '<g class="braccio" transform="rotate(' + a[1] + ' 172 177)">' +
    '<circle class="jt" cx="172" cy="177" r="12"/>' +
    '<path class="sh" d="M176 172c15 1 24 12 25 26 1 11-6 18-15 15-8-3-12-13-14-27Z"/>' +
    '<circle class="jt" cx="193" cy="208" r="9"/></g>'
  );
}

const STILE =
  '<style>' +
  '.fs{fill:none;stroke:#ff9ad5;stroke-width:6;stroke-linecap:round;stroke-linejoin:round}' +
  '.fp{fill:#ff9ad5}.fr{fill:none;stroke:#ff9ad5;stroke-width:4}' +
  '.gu{fill:#ff72c2;opacity:.55}.sc{fill:none;stroke:#ffd36e;stroke-width:5;stroke-linecap:round;stroke-linejoin:round}' +
  '.zz{fill:#ff72c2;font:800 20px sans-serif}.sh{fill:#fdfbff;stroke:#b9a6d0;stroke-width:3}' +
  '.jt{fill:#efe6f7;stroke:#b9a6d0;stroke-width:3}' +
  '</style>';

/** Il nome vero di un'espressione: se non è fra i sette, dillo invece di indovinare. */
export function nomeFaccia(nome) {
  if (!Object.prototype.hasOwnProperty.call(FACCE, nome)) {
    throw new Error("espressione sconosciuta: " + String(nome));
  }
  return nome;
}

/** L'SVG completo della Diva con l'espressione chiesta. Un nome inventato è un errore. */
export function faccia(nome) {
  const n = nomeFaccia(nome);
  const alzate = n === "felice" || n === "carica";
  return (
    '<svg class="diva-bot dv-figura" viewBox="0 18 240 256" role="img" ' +
    'aria-label="Diva ' + ETICHETTE_DIVA[n] + '" data-espressione="' + n + '">' +
    STILE +
    '<ellipse cx="120" cy="268" rx="62" ry="6" fill="#000" opacity=".18"/>' +
    '<path d="M120 49V31" fill="none" stroke="#c7b8d8" stroke-width="7" stroke-linecap="round"/>' +
    '<path d="M120 29c-13-15-30 4 0 23 30-19 13-38 0-23Z" fill="#ff72c2" stroke="#ffe1f4" stroke-width="3"/>' +
    '<path class="sh" d="M92 226h24v32q0 8-8 8H86q-8 0-8-8 0-6 8-8l6-4Z"/>' +
    '<path class="sh" d="M148 226h-24v32q0 8 8 8h22q8 0 8-8 0-6-8-8l-6-4Z"/>' +
    '<path d="M82 258h30M128 258h30" stroke="#ff72c2" stroke-width="4" stroke-linecap="round"/>' +
    braccia(alzate) +
    '<path class="sh" d="M76 164c10-14 78-14 88 0l-7 68c-13 16-61 16-74 0Z"/>' +
    '<path d="M86 176h68l-5 42c-13 11-45 11-58 0Z" fill="#ded5e9" stroke="#9f87bb" stroke-width="3"/>' +
    '<path d="M120 189c-10-12-24 3 0 20 24-17 10-32 0-20Z" fill="#ff72c2"/>' +
    '<path class="sh" d="M45 73c15-27 135-27 150 0 12 20 12 72-3 91-21 27-123 27-144 0-15-19-15-71-3-91Z"/>' +
    '<path d="M41 96c-16 5-18 44-1 51m159-51c16 5 18 44 1 51" fill="#efe6f7" stroke="#ff72c2" stroke-width="7" stroke-linecap="round"/>' +
    '<rect x="57" y="83" width="126" height="77" rx="31" fill="#241a2e"/>' +
    '<path d="M75 92c20-8 67-10 91 0-37 1-68 8-92 22-5-8-4-16 1-22Z" fill="#3a2a4a" opacity=".65"/>' +
    '<g class="dv-viso">' + FACCE[n] + '</g>' +
    '</svg>'
  );
}

/** L'espressione da usare quando il nome non è affidabile: `felice`, non un errore. */
export function facciaOppure(nome, ripiego) {
  const r = ripiego || "felice";
  return Object.prototype.hasOwnProperty.call(FACCE, nome) ? nome : r;
}

/* ---------- passo 67: le stesse sette facce dentro il fumetto ----------
 * Il disegno e' uno solo: qui si generano le sette <g> che la flottante
 * mostra una per volta (#bd-diva[data-faccia="..."]) . Nessun SVG a mano
 * nell'HTML: se un'espressione cambia, cambia in un posto solo.
 */
export function gruppiFacce() {
  return ESPRESSIONI_DIVA.map(function (nome) {
    return (
      '<g class="diva-bot-face-' + nome + '" data-espressione="' + nome + '">' +
      FACCE[nome] +
      "</g>"
    );
  }).join("");
}

/** Inietta le sette <g> dentro il viso (una volta sola). `true` se il viso c'era. */
export function iniettaFacce(radice) {
  if (!radice) return false;
  var viso = null;
  if (radice.classList && radice.classList.contains("diva-bot-face")) viso = radice;
  else if (typeof radice.querySelector === "function") viso = radice.querySelector(".diva-bot-face");
  if (!viso) return false;
  if (viso.getAttribute("data-facce") === "sette") return true;
  viso.innerHTML = gruppiFacce();
  viso.setAttribute("data-facce", "sette");
  return true;
}

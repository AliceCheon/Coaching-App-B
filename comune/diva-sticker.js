// comune/diva-sticker.js — LO STICKER CORONA DI DIVA BOT (v2.35, scelta di Alice).
// È un'AGGIUNTA, non una sostituzione: la Diva Bot originale (diva-volto.js)
// resta protagonista ovunque guida e parla. Lo sticker corona è il sigillo
// dei traguardi (PR, card «Continua così» sul PC) e ha le STESSE espressioni
// dell'originale, come chiesto da Alice: idle, happy, focus, tired, worried,
// cele. Disegnato come lo sticker della sua foto: contorno bianco fustellato,
// corona dorata, visiera nera, occhi viola luminosi, corpo crema.

export const ESPRESSIONI_STICKER = Object.freeze(['idle', 'happy', 'focus', 'tired', 'worried', 'cele']);

export const ETICHETTE_STICKER = Object.freeze({
  idle: 'Tranquilla', happy: 'Felice', focus: 'Concentrata',
  tired: 'Stanca', worried: 'Preoccupata', cele: 'Esultanza'
});

function valida(x) { return ESPRESSIONI_STICKER.indexOf(x) >= 0 ? x : 'idle'; }

/** Occhi e bocca per espressione, viola luminosi come nella foto. */
function faccia(x) {
  const occhi = {
    idle: '<circle cx="93" cy="118" r="8"/><circle cx="147" cy="118" r="8"/>',
    happy: '<path d="M80 120q13-22 26 0M134 120q13-22 26 0" fill="none"/>',
    cele: '<path d="M80 120q13-22 26 0M134 120q13-22 26 0" fill="none"/>',
    focus: '<circle cx="94" cy="124" r="7"/><circle cx="146" cy="124" r="7"/><path d="M80 106l26 9M160 106l-26 9" fill="none"/>',
    tired: '<path d="M80 120q13 10 26 0M134 120q13 10 26 0" fill="none"/>',
    worried: '<circle cx="93" cy="122" r="8"/><circle cx="147" cy="122" r="8"/><path d="M80 104l22-8M160 104l-22-8" fill="none"/>'
  }[x];
  const bocca = {
    idle: '<path d="M106 140q14 11 28 0" fill="none"/>',
    happy: '<path d="M102 136q18 22 36 0c-4 24-32 24-36 0Z" fill="#ff9ad5" stroke="none"/>',
    cele: '<path d="M100 134q20 26 40 0c-4 28-36 28-40 0Z" fill="#ff9ad5" stroke="none"/>',
    focus: '<path d="M108 144h24" fill="none"/>',
    tired: '<ellipse cx="120" cy="142" rx="8" ry="6" fill="#ff9ad5" stroke="none"/>',
    worried: '<path d="M106 146q7-8 14 0t14 0" fill="none"/>'
  }[x];
  const extra = x === 'tired'
    ? '<text x="176" y="88" fill="#c084fc" font-size="24" font-weight="800">Z</text><text x="192" y="70" fill="#c084fc" font-size="16" font-weight="800">z</text>'
    : x === 'worried'
      ? '<path d="M176 96q-9 13 0 19 9-6 0-19Z" fill="#8fd3ff"/>'
      : (x === 'happy' || x === 'cele')
        ? '<circle cx="74" cy="134" r="7" fill="#ff72c2" opacity=".55"/><circle cx="166" cy="134" r="7" fill="#ff72c2" opacity=".55"/>'
        : '';
  return '<g fill="#c084fc" stroke="#c084fc" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" style="filter:drop-shadow(0 0 5px #a855f7)">' +
    occhi + bocca + '</g>' + extra;
}

/** Markup SVG dello sticker corona con l'espressione chiesta. */
export function markupSticker(espressione) {
  const x = valida(espressione);
  const su = (x === 'happy' || x === 'cele');
  const braccia = su
    ? '<path d="M70 190q-34-16-40-52" /><path d="M170 190q34-16 40-52" />'
    : '<path d="M70 186q-26 22-18 52" /><path d="M170 186q26 22 18 52" />';
  return '<svg viewBox="0 0 240 300" role="img" aria-label="Sticker Diva Bot con corona, espressione ' +
    ETICHETTE_STICKER[x].toLowerCase() + '" data-sticker-espressione="' + x + '">' +
    '<style>.st-corpo{fill:#fdf6ee;stroke:#2b2135;stroke-width:5;stroke-linejoin:round}' +
    '.st-braccia{fill:none;stroke:#fdf6ee;stroke-width:26;stroke-linecap:round}' +
    '.st-braccia-bordo{fill:none;stroke:#2b2135;stroke-width:34;stroke-linecap:round}</style>' +
    /* contorno bianco fustellato dello sticker */
    '<path d="M120 6l14 22 24-16-4 30c34 4 58 22 64 52 5 24 2 52-8 74 16 30 18 74 4 104-12 26-52 24-94 24s-82 2-94-24c-14-30-12-74 4-104-10-22-13-50-8-74 6-30 30-48 64-52l-4-30 24 16Z" fill="#fff" opacity=".96"/>' +
    /* corona dorata */
    '<path d="M88 62l-6-40 26 20 12-30 12 30 26-20-6 40Z" fill="#ffc93c" stroke="#2b2135" stroke-width="5" stroke-linejoin="round"/>' +
    '<circle cx="82" cy="20" r="7" fill="#ffc93c" stroke="#2b2135" stroke-width="4"/>' +
    '<circle cx="120" cy="10" r="7" fill="#ffc93c" stroke="#2b2135" stroke-width="4"/>' +
    '<circle cx="158" cy="20" r="7" fill="#ffc93c" stroke="#2b2135" stroke-width="4"/>' +
    /* braccia (alzate in esultanza/felice) */
    '<g class="st-braccia-bordo">' + braccia + '</g><g class="st-braccia">' + braccia + '</g>' +
    /* corpo crema */
    '<path class="st-corpo" d="M78 176c8-12 76-12 84 0l-6 76c-12 14-60 14-72 0Z"/>' +
    '<path d="M92 252h20v26q0 8-8 8H92q-8 0-8-8v-18Z" class="st-corpo"/>' +
    '<path d="M148 252h-20v26q0 8 8 8h12q8 0 8-8v-18Z" class="st-corpo"/>' +
    /* testa e visiera nera */
    '<rect x="42" y="58" width="156" height="122" rx="46" class="st-corpo"/>' +
    '<circle cx="40" cy="120" r="15" class="st-corpo"/><circle cx="200" cy="120" r="15" class="st-corpo"/>' +
    '<rect x="60" y="76" width="120" height="86" rx="34" fill="#17121f"/>' +
    faccia(x) +
    '</svg>';
}

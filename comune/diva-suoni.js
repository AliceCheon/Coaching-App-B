/* comune/diva-suoni.js — la voce della Diva: bip sintetizzati, zero file audio.
 *
 * Portato da src/diva-bot-sounds.js di A (SOUND_MAP + blip), con le facce del
 * passo 66: un tono per espressione. Tre regole che vengono da due mesi di
 * console sporca:
 *  - nessun suono al caricamento: l'AudioContext si apre solo dopo un gesto
 *    vero (pointerdown / keydown / touchstart), altrimenti resta chiuso;
 *  - `prefers-reduced-motion` rispettato: chi lo chiede non sente niente;
 *  - niente AudioContext in giro: se il browser non ce l'ha, silenzio e zero
 *    errori. `suona()` risponde `false`, non lancia.
 *
 * L'interruttore «voce» è lo stesso della Diva flottante (`bd.diva.muto` in
 * localStorage): un solo interruttore, due posti che lo leggono.
 */

export const CHIAVE_VOCE = "bd.diva.muto";

export const SUONI = Object.freeze({
  felice: { wave: "triangle", freq: 520, dur: 0.18, vol: 0.10, double: true },
  arrabbiata: { wave: "sawtooth", freq: 360, dur: 0.20, vol: 0.10, sweep: 0.5 },
  assonnata: { wave: "sine", freq: 196, dur: 0.40, vol: 0.09, double: true },
  triste: { wave: "sine", freq: 262, dur: 0.30, vol: 0.09, sweep: 0.8 },
  carica: { wave: "triangle", freq: 660, dur: 0.30, vol: 0.14, arpeggio: [523, 659, 784] },
  studiosa: { wave: "sine", freq: 330, dur: 0.14, vol: 0.08, pulse: 2 },
  concentrata: { wave: "square", freq: 392, dur: 0.12, vol: 0.07 }
});

/** Il tono di un'espressione: se il nome non ha un tono suo, si usa quello di `felice`. */
export function tonoDi(espressione) {
  return SUONI[espressione] || SUONI.felice;
}

function leggiMuto(win) {
  try {
    return win.localStorage.getItem(CHIAVE_VOCE) === "1";
  } catch (_) {
    return false;
  }
}

function scriviMuto(win, muto) {
  try {
    win.localStorage.setItem(CHIAVE_VOCE, muto ? "1" : "0");
  } catch (_) {
    /* storage pieno o negato: la voce resta com'era */
  }
}

function movimentoRidotto(win) {
  try {
    return !!(win.matchMedia && win.matchMedia("(prefers-reduced-motion: reduce)").matches);
  } catch (_) {
    return false;
  }
}

/**
 * Crea il suonatore della Diva. Non apre niente finché non arriva un gesto.
 * Restituisce: suona(espressione) → true/false, sblocca(), vooeAccesa(),
 * impostaVoce(muto), chiudi().
 */
export function creaSuonatore(win, opzioni) {
  const W = win || globalThis;
  const o = opzioni || {};
  const stato = { ctx: null, gesto: false, muto: leggiMuto(W), ultimo: 0 };

  function aggancia() {
    const d = W.document;
    if (!d || typeof d.addEventListener !== "function" || stato.agganciato) return;
    stato.agganciato = true;
    const sblocca = function () { stato.gesto = true; };
    d.addEventListener("pointerdown", sblocca, { once: true, passive: true });
    d.addEventListener("keydown", sblocca, { once: true });
    d.addEventListener("touchstart", sblocca, { once: true, passive: true });
  }
  aggancia();

  function apri() {
    if (stato.ctx) return stato.ctx;
    const AC = W.AudioContext || W.webkitAudioContext;
    if (!AC) return null;
    try {
      stato.ctx = new AC();
    } catch (_) {
      stato.ctx = null;
    }
    return stato.ctx;
  }

  function nota(c, cfg, f, quando, durata, tipo) {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = tipo || cfg.wave;
    osc.frequency.setValueAtTime(f, quando);
    if (cfg.sweep) osc.frequency.exponentialRampToValueAtTime(Math.max(40, f * cfg.sweep), quando + durata);
    gain.gain.setValueAtTime(0, quando);
    gain.gain.linearRampToValueAtTime(cfg.vol, quando + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, quando + durata);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(quando);
    osc.stop(quando + durata + 0.02);
  }

  function blip(c, cfg) {
    const t0 = c.currentTime;
    if (cfg.arpeggio) {
      cfg.arpeggio.forEach(function (f, i) {
        nota(c, cfg, f, t0 + i * cfg.dur * 0.6, cfg.dur * 0.9, "triangle");
      });
      return;
    }
    if (cfg.double) {
      nota(c, cfg, cfg.freq, t0, cfg.dur);
      nota(c, cfg, cfg.freq * 1.25, t0 + cfg.dur * 0.9, cfg.dur);
      return;
    }
    if (cfg.pulse && cfg.pulse > 1) {
      for (let i = 0; i < cfg.pulse; i += 1) nota(c, cfg, cfg.freq, t0 + i * cfg.dur * 0.8, cfg.dur * 0.6);
      return;
    }
    nota(c, cfg, cfg.freq, t0, cfg.dur);
  }

  /** Un bip per l'espressione. `true` solo se hai davvero suonato. */
  function suona(espressione) {
    if (stato.muto) return false;
    if (!stato.gesto && !o.forza) return false;
    if (movimentoRidotto(W)) return false;
    const c = apri();
    if (!c) return false;
    if (c.state === "suspended") {
      try { c.resume(); } catch (_) { /* riprende al prossimo gesto */ }
    }
    const ora = Date.now();
    if (ora - stato.ultimo < 600) return false;
    stato.ultimo = ora;
    try {
      blip(c, tonoDi(espressione));
    } catch (_) {
      /* browser strano: il suono è cosmetico, la pagina non si rompe */
    }
    return true;
  }

  function sblocca() {
    stato.gesto = true;
  }

  function impostaVoce(muto) {
    stato.muto = !!muto;
    scriviMuto(W, stato.muto);
    return stato.muto;
  }

  function voceAccesa() {
    return !stato.muto;
  }

  function chiudi() {
    try { if (stato.ctx && typeof stato.ctx.close === "function") stato.ctx.close(); } catch (_) { /* niente */ }
    stato.ctx = null;
  }

  /* Se l'interruttore della Diva flottante cambia, questo lo segue senza ricaricare. */
  try {
    if (W.addEventListener) {
      W.addEventListener("bd-diva-voce", function (e) {
        stato.muto = !!(e && e.detail && e.detail.muto);
      });
    }
  } catch (_) { /* niente */ }

  return { suona, sblocca, impostaVoce, voceAccesa, chiudi, stato };
}

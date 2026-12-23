/* Barbell Diva B — i numeri veri della Dashboard (passo 108).
 *
 * Alice, 22/12/2026: «Dashboard PC: ci sono zone che non prendono i dati del
 * telefono (e zone che non fanno niente)» e, sui difetti della curva, «niente
 * numeri inventati». La Dashboard aveva ancora tre pezzi scritti a mano nel
 * foglio: il carico della settimana («14321 kg·rip · settimana 44»), il trend
 * per gruppo muscolare (sei righe con +100%, +40%… e la pillola «Petto 100%») e
 * l'elenco dei distretti sotto il Rischio strutturale. Nessuno dei tre veniva
 * dai dati.
 *
 * Qui c'è il conto puro (entra il risultato di `datiCurve`, escono i numeri) e
 * il disegno dentro i posti che la Dashboard ha già. Regola di casa: se il dato
 * non c'è, la riga dice che non c'è — mai uno zero o un trattino muto.
 *
 * Il trend si legge sui CARICHI (parole di Alice: «l'intensità non è data dal
 * numero di reps, ma dal carico»): per ogni distretto si confronta il miglior
 * kg della prima metà delle sedute con quello della seconda metà. Le sedute
 * arrivano dal Logbook, telefono compreso.
 */

const MESI = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];

function numero(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function uno(v) {
  return v == null || !Number.isFinite(Number(v)) ? "—" : (Number(v) < 0 ? "\u2212" : "") + Math.abs(Number(v)).toFixed(1).replace(".", ",");
}

function segnoPct(v) {
  if (v == null || !Number.isFinite(Number(v))) return "—";
  const segno = Number(v) > 0 ? "+" : Number(v) < 0 ? "\u2212" : "";
  return segno + Math.abs(Number(v)).toFixed(0) + "%";
}

/* ---------- il carico della settimana ----------
 * `curve` è il risultato di comune/curve-forza-dati.js: le sue `settimane`
 * portano set e volume (kg × ripetizioni) di ogni settimana del blocco. Il
 * numero grande è l'ultima settimana con sedute; la linea sono le settimane
 * prima, dal più vecchio al più recente. Nessuna settimana senza sedute entra
 * nella linea (non diventa uno zero). */
export function caricoSettimana(curve) {
  const settimane = Array.isArray(curve && curve.settimane) ? curve.settimane.slice()
    .filter((w) => w && numero(w.volume) != null && numero(w.volume) > 0)
    .sort((a, b) => Number(a.numero) - Number(b.numero)) : [];
  if (!settimane.length) {
    return {
      calcolato: false,
      motivo: curve && curve.conteggi && curve.conteggi.seduteConCarico === 0
        ? "nessuna seduta con carichi nel Logbook: i kg arrivano dalle sedute registrate dal telefono"
        : "il Logbook non ha ancora sedute con carichi",
      punti: []
    };
  }
  const ultima = settimane[settimane.length - 1];
  return {
    calcolato: true,
    settimana: Number(ultima.numero),
    kg: Math.round(Number(ultima.volume)),
    serie: numero(ultima.set),
    punti: settimane.slice(-10).map((w) => ({ settimana: Number(w.numero), kg: Math.round(Number(w.volume)) })),
    sedute: numero(ultima.sedute)
  };
}

/* La linea del carico in un riquadro piccolo: un punto per settimana con
 * sedute, nessun punto inventato per le settimane vuote. */
export function lineaCarico(punti, larghezza, altezza) {
  const p = (Array.isArray(punti) ? punti : []).filter((x) => numero(x && x.kg) > 0);
  if (p.length < 2) return "";
  const W = Number(larghezza) || 170, H = Number(altezza) || 34, margine = 3;
  const kg = p.map((x) => Number(x.kg));
  const massimo = Math.max.apply(null, kg);
  const minimo = Math.min.apply(null, kg);
  const campo = massimo - minimo || 1;
  const x = (i) => margine + i * ((W - margine * 2) / (p.length - 1));
  const y = (v) => H - margine - ((v - minimo) / campo) * (H - margine * 2);
  return p.map((v, i) => x(i).toFixed(1) + "," + y(Number(v.kg)).toFixed(1)).join(" ");
}

/* ---------- il trend per distretto, sui carichi ---------- */
export function trendDistretti(curve) {
  const esercizi = Array.isArray(curve && curve.esercizi) ? curve.esercizi : [];
  const perDistretto = Object.create(null);
  esercizi.forEach((e) => {
    const punti = (Array.isArray(e.punti) ? e.punti : []).filter((p) => numero(p && p.kg) > 0);
    if (punti.length < 2) return;
    const meta = Math.ceil(punti.length / 2);
    const primaMeta = punti.slice(0, meta);
    const dopoMeta = punti.slice(meta);
    if (!primaMeta.length || !dopoMeta.length) return;
    const maxPrima = Math.max.apply(null, primaMeta.map((p) => Number(p.kg)));
    const maxDopo = Math.max.apply(null, dopoMeta.map((p) => Number(p.kg)));
    const distretto = String(e.distretto || "").trim();
    if (!distretto) {
      perDistretto["gruppo non riconosciuto"] = perDistretto["gruppo non riconosciuto"] || { nome: "gruppo non riconosciuto", esercizi: 0, somma: 0, conDati: 0, nota: true };
      const g = perDistretto["gruppo non riconosciuto"];
      g.esercizi += 1;
      g.conDati += 1;
      g.somma += ((maxDopo - maxPrima) / maxPrima) * 100;
      return;
    }
    if (!perDistretto[distretto]) perDistretto[distretto] = { nome: distretto, esercizi: 0, somma: 0, conDati: 0 };
    const d = perDistretto[distretto];
    d.esercizi += 1;
    d.conDati += 1;
    d.somma += ((maxDopo - maxPrima) / maxPrima) * 100;
  });
  const righe = Object.keys(perDistretto)
    .map((k) => {
      const d = perDistretto[k];
      return {
        nome: d.nome,
        esercizi: d.esercizi,
        pct: d.conDati ? Math.round((d.somma / d.conDati) * 10) / 10 : null
      };
    })
    .sort((a, b) => (b.pct == null ? -Infinity : b.pct) - (a.pct == null ? -Infinity : a.pct));
  const conPct = righe.filter((r) => r.pct != null && !/non riconosciuto/.test(r.nome));
  const migliore = conPct[0] || null;
  return {
    calcolato: righe.length > 0,
    righe: righe.slice(0, 6),
    migliore: migliore,
    motivo: righe.length ? "" : "nessun esercizio ha carichi in due sedute: il trend non si calcola"
  };
}

/* ---------- il disegno nei posti della Dashboard ---------- */

function testo(nodo, valore) {
  if (!nodo) return;
  nodo.textContent = String(valore);
}

/* Il riquadro «Carico»: valore, unità, nota e linea. */
export function pittaCarico(doc, conto) {
  if (!doc || typeof doc.querySelector !== "function") return { pittato: false };
  const tana = doc.querySelector('[data-ck-met="carico"]');
  if (!tana) return { pittato: false };
  const valore = tana.querySelector(".ck-met-v");
  const nota = tana.querySelector(".ck-met-n");
  const unita = tana.querySelector(".ck-met-u");
  const vecchia = tana.querySelector(".ck-spark");
  if (conto && conto.calcolato) {
    testo(valore, migliaia(conto.kg));
    if (unita) unita.firstChild ? (unita.firstChild.nodeValue = "kg·rip / sett.") : null;
    testo(nota, "settimana " + conto.settimana + " · " + (conto.sedute == null ? "" : conto.sedute + (conto.sedute === 1 ? " seduta" : " sedute")) + " · dal Logbook, telefono compreso");
    if (vecchia) {
      const punti = lineaCarico(conto.punti, 170, 34);
      if (punti) {
        vecchia.innerHTML = '<polyline points="' + punti + '" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>';
        vecchia.setAttribute("aria-label", "carico delle ultime " + conto.punti.length + " settimane");
        vecchia.style.display = "";
      } else {
        vecchia.innerHTML = "";
        vecchia.style.display = "none";
      }
    }
    tana.setAttribute("data-ck-carico", "calcolato");
    return { pittato: true, calcolato: true };
  }
  testo(valore, "—");
  testo(nota, (conto && conto.motivo) || "carico non calcolabile");
  if (vecchia) { vecchia.innerHTML = ""; vecchia.style.display = "none"; }
  tana.setAttribute("data-ck-carico", "non-calcolato");
  return { pittato: true, calcolato: false };
}

/* La carta «Trend gruppi muscolari»: sei righe vere (o nessuna), la pillola
 * sul distretto che sale di più e il piede che dice su cosa si basa. */
export function pittaTrend(doc, trend) {
  if (!doc || typeof doc.querySelector !== "function") return { pittato: false };
  const cassa = doc.querySelector("[data-ck-trend]") || doc.querySelector("[data-ck-vol-spec]");
  if (!cassa) return { pittato: false };
  const pill = doc.querySelector("[data-ck-trend-pill]");
  const piede = doc.querySelector("[data-ck-trend-piede]");
  while (cassa.firstChild) cassa.firstChild.remove();
  if (!trend || !trend.calcolato || !trend.righe.length) {
    const v = doc.createElement("p");
    v.className = "ck-piede-card";
    v.textContent = (trend && trend.motivo) || "nessun carico in due sedute: il trend non si calcola, e non si inventa.";
    cassa.appendChild(v);
    if (pill) { pill.textContent = "non calcolabile"; pill.className = "ck-pill mute"; }
    if (piede) piede.textContent = "Confronto fra il miglior carico della prima metà e quello della seconda metà delle sedute, per distretto. Senza sedute con carichi non c'è niente da confrontare.";
    return { pittato: true, calcolato: false };
  }
  const massimo = Math.max.apply(null, trend.righe.map((r) => Math.abs(r.pct || 0)).concat([1]));
  trend.righe.forEach((r) => {
    const riga = doc.createElement("div");
    riga.className = "ck-riga";
    riga.setAttribute("data-trend-distretto", r.nome);
    const badge = doc.createElement("span");
    badge.className = "ck-badge";
    badge.textContent = String(r.nome).slice(0, 1).toUpperCase();
    const nome = doc.createElement("span");
    nome.className = "ck-nome";
    nome.textContent = r.nome;
    const barra = doc.createElement("span");
    barra.className = "ck-bar";
    const pieno = doc.createElement("i");
    pieno.style.width = Math.max(2, Math.round((Math.abs(r.pct || 0) / massimo) * 100)) + "%";
    pieno.style.background = r.pct == null ? "var(--linea)" : r.pct >= 0 ? "#7BE0A8" : "#FF7AB8";
    barra.appendChild(pieno);
    const num = doc.createElement("span");
    num.className = "ck-num " + (r.pct == null ? "" : r.pct >= 0 ? "su" : "giu");
    num.textContent = r.pct == null ? "—" : segnoPct(r.pct);
    riga.appendChild(badge);
    riga.appendChild(nome);
    riga.appendChild(barra);
    riga.appendChild(num);
    cassa.appendChild(riga);
  });
  if (pill) {
    if (trend.migliore && trend.migliore.pct != null && trend.migliore.pct > 0) {
      pill.className = "ck-pill ok";
      pill.textContent = trend.migliore.nome + " " + segnoPct(trend.migliore.pct);
    } else {
      pill.className = "ck-pill mute";
      pill.textContent = "nessun distretto sale";
    }
  }
  if (piede) {
    const n2 = trend.righe.reduce((a, r) => a + r.esercizi, 0);
    piede.textContent = "Confronto fra il miglior carico della prima metà e quello della seconda metà delle sedute, per distretto: "
      + n2 + (n2 === 1 ? " esercizio" : " esercizi") + " con carichi in due sedute, dal Logbook (telefono compreso). "
      + "I chili, non il volume: con meno serie e più carico il trend sale.";
  }
  return { pittato: true, calcolato: true };
}

/* La carta «Sonno & passi»: i valori veri, o la frase che dice che non
 * arrivano. Prima c'era un testo fermo che diceva «i passi no: nessun sensore
 * collegato», falso da quando l'orologio li manda. */
export function pittaSonnoPassi(doc, schermate) {
  if (!doc || typeof doc.querySelector !== "function") return { pittato: false };
  const cassa = doc.querySelector("[data-ck-sonnopassi]");
  if (!cassa) return { pittato: false };
  const s = schermate || null;
  const passi = s && Array.isArray(s.passi) && s.passi.length ? s.passi[s.passi.length - 1] : null;
  const sonno = s && s.sonno ? s.sonno : null;
  const pezzi = [];
  if (sonno && sonno.oreSonno != null) pezzi.push("<b>" + String(sonno.oreSonno).replace(".", ",") + " h di sonno</b> il " + giorno(sonno.data) + (sonno.qualita != null ? " · qualità " + sonno.qualita + "/5" : ""));
  if (passi) pezzi.push("<b>" + migliaia(passi.passi) + " passi</b> il " + giorno(passi.data));
  cassa.innerHTML = pezzi.length
    ? '<p class="ck-frase">' + pezzi.join(" · ") + ".</p><p class='ck-piede-card'>Dal telefono, dal documento del giorno (orologio compreso).</p>"
    : '<p class="ck-frase">Sonno e passi non sono ancora arrivati dal telefono: senza il documento del giorno qui non c\'è nessun numero.</p><p class="ck-piede-card">Si riempie da solo appena il telefono (o l\'orologio, via Health Connect) salva il giorno.</p>';
  cassa.setAttribute("data-ck-sonnopassi", pezzi.length ? "pieno" : "vuoto");
  return { pittato: true, pieno: pezzi.length > 0 };
}

/* I mille col punto, a mano: `toLocaleString` cambia con l'ambiente (Node senza
 * dati locali scrive «8421»), e la pagina deve dire sempre la stessa cosa. */
function migliaia(n) {
  const v = Math.round(Number(n));
  if (!Number.isFinite(v)) return "—";
  return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

function giorno(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
  return m ? Number(m[3]) + " " + MESI[Number(m[2]) - 1] : "—";
}

/* Il posto sotto il Rischio strutturale che diceva «Spalle, Quadricipiti,
 * Femorali» a mano: adesso o è dichiarato «lo calcola Specializzazione», o
 * prende il nome vero quando glielo passa qualcuno che lo sa. */
export function pittaDistrettiSpecializzazione(doc, elenco) {
  if (!doc || typeof doc.querySelector !== "function") return { pittato: false };
  const nodo = doc.querySelector("[data-ck-spec-distretti]");
  if (!nodo) return { pittato: false };
  const nomi = (Array.isArray(elenco) ? elenco : []).filter(Boolean).map(String);
  nodo.textContent = nomi.length ? nomi.join(", ") : "non calcolato da questa carta: si legge in Specializzazione";
  nodo.classList.toggle("mute", !nomi.length);
  return { pittato: true, quanti: nomi.length };
}

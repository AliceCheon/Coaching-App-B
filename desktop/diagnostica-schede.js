/* Barbell Diva B — la diagnostica delle schede (passo 79).
 *
 * Quando il telefono dice «le schede del programma non sono ancora arrivate»
 * bisogna sapere PERCHE': la pagina Programma legge le schede, il riepilogo
 * sceglie la fonte, `schedePerPubblicazione` decide cosa finisce nel documento.
 * Qui non si indovina niente: si mostrano i dati che la pagina ha già in mano,
 * gli stessi che pubblica.
 *
 * Regole del passo:
 *   - si legge e si mostra soltanto: nessuna scrittura, nessuna lettura nuova
 *     (i dati arrivano da `window.BD_SCHEDE`, riempito da app-v31 con il
 *     riepilogo che serve già alla card «Dati dal telefono»);
 *   - l'ora e i campi dell'ultima pubblicazione restano in memoria: li scrive
 *     prescrivi-telefono.js dopo la sua unica `set`, e qui si leggono;
 *   - niente percorsi di file nel testo: è roba da incollare in chat.
 *
 * Il pannello vive dentro la card «Dati dal telefono» e si riallinea da solo
 * a ogni `bd-settimana`; il tasto copia mette il testo negli appunti, e se il
 * browser non lo permette resta il riquadro selezionabile.
 */

import { schedePerPubblicazione, righePerSettimana } from "../comune/prescrizione-giorno.js?v=b2.53-passo122b-fix-etichette-anagrafica-20261222";

const VUOTO = "—";
/* L'ordine con cui si leggono i campi scritti: prima quelli che dicono cosa è
 * arrivato al telefono, poi il resto (uid, aggiornato). */
const ORDINE = ["scheda", "settimana", "esercizi", "schede", "numeri", "diagnostica", "uid", "aggiornato"];

function testo(v) {
  return v == null ? "" : String(v).trim();
}

const due = (n) => (n < 10 ? "0" : "") + n;

/* --- l'ultima pubblicazione: solo memoria ---------------------------------- */

let ultima = null;

/* Chiamata da prescrivi-telefono.js subito dopo la scrittura buona: registra
 * l'ora e l'elenco dei campi del documento. Non tocca il documento. */
export function ricordaPubblicazione(documento, istante, esitiDestinazioni) {
  const d = documento || {};
  const campi = Object.keys(d).filter((k) => d[k] !== undefined);
  campi.sort((a, b) => {
    const ia = ORDINE.indexOf(a);
    const ib = ORDINE.indexOf(b);
    if (ia === -1 && ib === -1) return a.localeCompare(b);
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  });
  const quando = istante instanceof Date && !isNaN(istante.getTime()) ? istante : new Date();
  const diag = d.diagnostica || {};
  const fatte = diag.settimaneFatte ? Object.keys(diag.settimaneFatte).sort().map((k)=>k+" S"+diag.settimaneFatte[k].join("/S")).join(" · ") : "";
  ultima = { ora: due(quando.getHours()) + ":" + due(quando.getMinutes()), campi: campi,
    buildPc: diag.buildPc || "", scheda: diag.scheda || d.scheda || "", settimana: diag.settimana || d.settimana || "",
    settimaneFatte: fatte || "vuoto",
    destinazioni: (esitiDestinazioni || []).map((x)=>x.tipo+(x.ok?" ✓":" ✗ "+x.motivo)).join(" · "),
    motivoProgresso: diag.diagnosticaProgresso && diag.diagnosticaProgresso.motivo || "" };
  return ultima;
}

export function ultimaPubblicazione() {
  return ultima;
}

export function dimenticaPubblicazione() {
  ultima = null;
}

/* --- la lettura dei dati già in pagina ------------------------------------- */

/* `fonte` è quello che app-v31 lascia in window.BD_SCHEDE:
 * { programma: { nome, id }, fonteSchede, schedeMotivo, settimana, schede, archiviate }.
 * `esercizi` è il numero di righe della settimana in corso: è quello che
 * `schedePerPubblicazione` conta davvero, non il totale della scheda. */
export function leggiSchede(fonte) {
  const f = fonte || {};
  const settimana = Number(f.settimana) > 0 ? Number(f.settimana) : 1;
  const schede = Array.isArray(f.schede) ? f.schede : [];
  const archiviate = Array.isArray(f.archiviate) ? f.archiviate : [];
  const conta = (s) => ({
    codice: testo(s && s.codice),
    nome: testo(s && s.nome),
    esercizi: righePerSettimana(s, settimana).length
  });
  return {
    programma: {
      nome: testo(f.programma && f.programma.nome),
      id: testo(f.programma && f.programma.id)
    },
    settimana: settimana,
    fonteSchede: testo(f.fonteSchede),
    schedeMotivo: testo(f.schedeMotivo),
    lette: schede.map(conta).filter((x) => x.codice),
    archiviate: archiviate.map(conta).filter((x) => x.codice),
    pubblicabili: Object.keys(schedePerPubblicazione(schede, settimana)),
    ultima: ultima
  };
}

/* «A: 12 · B: 10» — codice e righe della settimana, niente altro. */
export function rigaSchede(elenco) {
  if (!elenco || !elenco.length) return VUOTO;
  return elenco.map((s) => s.codice + ": " + s.esercizi).join(" · ");
}

/* Il testo da incollare: una riga per cosa, senza percorsi né identificatori
 * di macchina. Se un dato manca lo dice (—), non lo inventa. */
export function testoDiagnostica(r) {
  const x = r || {};
  const programma = x.programma || { nome: "", id: "" };
  const righe = [];
  righe.push("Diagnostica schede — Barbell Diva B");
  righe.push("Programma: " + (programma.nome || VUOTO) + " (id: " + (programma.id || VUOTO) + ")");
  righe.push("Settimana in corso: " + (x.settimana || 1));
  righe.push("Fonte delle schede: " + (x.fonteSchede || "non dichiarata"));
  if (x.schedeMotivo) righe.push("Motivo: " + x.schedeMotivo);
  righe.push("Schede lette (esercizi nella settimana " + (x.settimana || 1) + "): " + rigaSchede(x.lette));
  righe.push("Schede archiviate: " + rigaSchede(x.archiviate));
  righe.push("Nel documento finirebbero: " + ((x.pubblicabili || []).length ? x.pubblicabili.join(", ") : "nessuna"));
  righe.push("Ultima pubblicazione: " + (x.ultima
    ? x.ultima.ora + " · campi scritti: " + x.ultima.campi.join(", ")
    : "nessuna in questa sessione"));
  if (x.ultima) {
    righe.push("Build PC: " + (x.ultima.buildPc || "non dichiarata"));
    righe.push("Scheda pubblicata: " + (x.ultima.scheda || VUOTO) + " · S" + (x.ultima.settimana || VUOTO));
    righe.push("Progresso pubblicato: " + (x.ultima.settimaneFatte || "vuoto"));
    righe.push("Destinazioni verificate: " + (x.ultima.destinazioni || "non registrate"));
    if (x.ultima.motivoProgresso) righe.push("Motivo progresso: " + x.ultima.motivoProgresso);
  }
  return righe.join("\n");
}

/* --- il pannello ----------------------------------------------------------- */

function rigaFatta(doc, etichetta, chiave) {
  const r = doc.createElement("div");
  r.className = "st-row";
  r.setAttribute("data-diag-riga", chiave);
  const nome = doc.createElement("span");
  nome.textContent = etichetta;
  const valore = doc.createElement("b");
  valore.setAttribute("data-diag", chiave);
  valore.textContent = VUOTO;
  r.appendChild(nome);
  r.appendChild(valore);
  return r;
}

function costruisci(doc) {
  const p = doc.createElement("div");
  p.id = "st-diagnostica-schede";
  p.setAttribute("data-diag-pannello", "1");
  p.setAttribute("style", "margin-top:14px;padding:12px;border:1px solid var(--linea);border-radius:12px;background:var(--surface2)");

  const testa = doc.createElement("div");
  testa.setAttribute("style", "display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px");
  const titolo = doc.createElement("b");
  titolo.textContent = "Diagnostica schede";
  const copia = doc.createElement("button");
  copia.id = "st-diagnostica-copia";
  copia.type = "button";
  copia.textContent = "Copia la diagnostica";
  testa.appendChild(titolo);
  testa.appendChild(copia);
  p.appendChild(testa);

  p.appendChild(rigaFatta(doc, "Programma", "programma"));
  p.appendChild(rigaFatta(doc, "Id del programma", "id"));
  p.appendChild(rigaFatta(doc, "Fonte delle schede", "fonte"));
  p.appendChild(rigaFatta(doc, "Perché", "motivo"));
  p.appendChild(rigaFatta(doc, "Schede lette", "lette"));
  p.appendChild(rigaFatta(doc, "Schede archiviate", "archiviate"));
  p.appendChild(rigaFatta(doc, "Nel documento", "pubblicabili"));
  p.appendChild(rigaFatta(doc, "Ultima pubblicazione", "ultima"));
  p.appendChild(rigaFatta(doc, "Build PC", "buildPc"));
  p.appendChild(rigaFatta(doc, "Progresso pubblicato", "progressoPubblicato"));
  p.appendChild(rigaFatta(doc, "Destinazioni verificate", "destinazioni"));

  const area = doc.createElement("textarea");
  area.id = "st-diagnostica-testo";
  area.readOnly = true;
  area.rows = 9;
  area.setAttribute("spellcheck", "false");
  area.setAttribute("aria-label", "Diagnostica delle schede in testo");
  area.setAttribute("style", "width:100%;box-sizing:border-box;margin-top:8px;padding:9px 11px;border-radius:10px;border:1px solid var(--linea);background:var(--surface);color:var(--testo);font-family:'JetBrains Mono',monospace;font-size:11px;line-height:1.5;resize:vertical");
  p.appendChild(area);

  const nota = doc.createElement("p");
  nota.className = "st-nota";
  nota.id = "st-diagnostica-nota";
  nota.setAttribute("role", "status");
  nota.textContent = "Leggo i dati già in pagina: niente cloud, niente scritture.";
  p.appendChild(nota);
  return p;
}

/* Copia senza librerie: prima gli appunti veri, poi la selezione nel riquadro.
 * Torna come è andata: "appunti", "selezione" o "niente". */
export async function copiaTesto(testo, win) {
  const nav = win && win.navigator;
  if (nav && nav.clipboard && typeof nav.clipboard.writeText === "function") {
    try {
      await nav.clipboard.writeText(testo);
      return "appunti";
    } catch (e) { /* si prova con la selezione */ }
  }
  const doc = win && win.document;
  const area = doc && doc.querySelector ? doc.querySelector("#st-diagnostica-testo") : null;
  if (area && typeof area.select === "function") {
    try {
      area.focus();
      area.select();
    } catch (e) { /* resta com'è */ }
    if (doc.execCommand) {
      try {
        if (doc.execCommand("copy")) return "appunti";
      } catch (e) { /* resta la selezione */ }
    }
    return "selezione";
  }
  return "niente";
}

/* Monta il pannello nella card «Dati dal telefono». Se la pagina non ha la
 * card non fa niente: nessun errore, nessun elemento orfano. */
export function montaDiagnostica(opz) {
  const o = opz || {};
  const doc = o.documento || (typeof document !== "undefined" ? document : null);
  const win = o.finestra || (typeof window !== "undefined" ? window : null);
  if (!doc || !win || typeof doc.querySelector !== "function") return null;
  const nota = doc.querySelector("#st-prescrivi-nota");
  const card = nota && nota.closest ? nota.closest(".st-card") : null;
  if (!card) return null;

  if (!doc.querySelector("#st-diagnostica-schede")) {
    const pannelloNuovo = costruisci(doc);
    if (nota.parentNode === card && typeof card.insertBefore === "function") card.insertBefore(pannelloNuovo, nota.nextSibling);
    else card.appendChild(pannelloNuovo);
  }

  function scriviRiga(chiave, valore, nascosta) {
    const b = doc.querySelector('[data-diag="' + chiave + '"]');
    if (b) b.textContent = valore || VUOTO;
    const r = doc.querySelector('[data-diag-riga="' + chiave + '"]');
    if (r && r.removeAttribute) {
      if (nascosta) r.setAttribute("hidden", "");
      else r.removeAttribute("hidden");
    }
  }

  function aggiorna() {
    const r = leggiSchede(win.BD_SCHEDE || null);
    scriviRiga("programma", r.programma.nome, !r.programma.nome);
    scriviRiga("id", r.programma.id, !r.programma.id);
    scriviRiga("fonte", r.fonteSchede || "non dichiarata");
    scriviRiga("motivo", r.schedeMotivo, !r.schedeMotivo);
    scriviRiga("lette", rigaSchede(r.lette));
    scriviRiga("archiviate", rigaSchede(r.archiviate));
    scriviRiga("pubblicabili", r.pubblicabili.length ? r.pubblicabili.join(", ") : "nessuna");
    scriviRiga("ultima", r.ultima ? r.ultima.ora + " · campi scritti: " + r.ultima.campi.join(", ") : "nessuna in questa sessione");
    scriviRiga("buildPc", r.ultima && r.ultima.buildPc);
    scriviRiga("progressoPubblicato", r.ultima && r.ultima.settimaneFatte);
    scriviRiga("destinazioni", r.ultima && r.ultima.destinazioni);
    const area = doc.querySelector("#st-diagnostica-testo");
    if (area) area.value = testoDiagnostica(r);
    return r;
  }

  const tasto = doc.querySelector("#st-diagnostica-copia");
  if (tasto) {
    tasto.addEventListener("click", async () => {
      const area = doc.querySelector("#st-diagnostica-testo");
      const esito = await copiaTesto(area ? area.value : "", win);
      const notaEsito = doc.querySelector("#st-diagnostica-nota");
      if (notaEsito) {
        notaEsito.textContent = esito === "appunti"
          ? "Copiata: incollala dove serve."
          : esito === "selezione"
            ? "Testo selezionato: premi Ctrl+C per copiarlo."
            : "Non riesco a copiare: seleziona il testo qui sopra.";
        notaEsito.setAttribute("data-esito", esito === "niente" ? "errore" : "ok");
      }
    });
  }

  try { win.addEventListener("bd-settimana", aggiorna); } catch (e) { /* la card resta com'è */ }
  aggiorna();
  return { aggiorna: aggiorna, pannello: doc.querySelector("#st-diagnostica-schede") };
}

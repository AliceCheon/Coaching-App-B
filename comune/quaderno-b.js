/* Barbell Diva B — il quaderno: l'anamnesi si scrive (passo 29).
 *
 * Alice: «rendi scrivibile l'anamnesi così diventa il mio quaderno».
 * «Patologie o infortuni» ha il suo modulo (da lì si ricavano le
 * articolazioni); qui ci sono gli altri: stile di vita, alimentazione,
 * intolleranze, farmaci, integratori, allenamento — «Esercizi visti al
 * check» compreso, che scrive Alice dal PC (scelta 23/12/2026).
 *
 * Telefono e PC scrivono in due posti (check-in del telefono, registro del
 * PC): la regola scelta è «vince il più recente, con origine e data
 * visibili» (risolviAnamnesi). Una correzione dal PC non sparisce più alla
 * ricarica coperta in silenzio dal telefono, e viceversa. Eccezione:
 * «Esercizi visti al check» è roba da coach: se il PC l'ha scritto, il
 * telefono non lo copre mai.
 *
 * Dove finiscono: nel registro della zona B, come ogni altra dichiarazione —
 * `tipo: "anamnesi-campo"`, `campo: <chiave>`, con prima, dopo e versioni.
 * Nessuna raccolta nuova, nessuna regola da chiedere: la stessa strada che
 * funziona dall'inizio.
 *
 * Come si scrive: si tocca il valore (o la riga) e compare la casella con
 * Salva e Annulla. A cedere il campo si torna alla riga in sola lettura, con
 * la data dell'ultima volta. Niente modali, niente pagine nuove.
 */

export const CAMPI_QUADERNO = Object.freeze([
  { chiave: "giornata", etichetta: "Com'è strutturata la giornata", blocco: "Stile di vita", righe: 3, telefono: "giornata" },
  { chiave: "sonno", etichetta: "Come dormi e quante ore", blocco: "Stile di vita", righe: 2, telefono: "sonno_vita" },
  { chiave: "orari-allenamento", etichetta: "Quando e quanto puoi allenarti", blocco: "Stile di vita", righe: 2, telefono: "disponibilita" },
  { chiave: "descriviti", etichetta: "Descriviti come persona", blocco: "Stile di vita", righe: 3, telefono: "descriviti" },
  { chiave: "cibi-preferiti", etichetta: "Alimenti che ti piace mangiare", blocco: "Alimentazione", righe: 2, telefono: "alimenti_preferiti" },
  { chiave: "piano-alimentare", etichetta: "Piano alimentare attuale / cosa mangi", blocco: "Alimentazione", righe: 3, telefono: "piano_alimentare" },
  { chiave: "rapporto-cibo", etichetta: "Rapporto con il cibo", blocco: "Alimentazione", righe: 2, telefono: "rapporto_cibo" },
  { chiave: "macro-preferiti", etichetta: "Macro preferite", blocco: "Alimentazione", righe: 2, telefono: "macro_preferite" },
  { chiave: "grasso-dove", etichetta: "Punto dove accumuli grasso", blocco: "Alimentazione", righe: 1, telefono: "accumulo_grasso" },
  { chiave: "intolleranze", etichetta: "Intolleranze / allergie", blocco: "Salute", righe: 2, dentroAvviso: true, telefono: "intolleranze" },
  { chiave: "farmaci", etichetta: "Assunzione di farmaci", blocco: "Salute", righe: 2, dentroAvviso: true, telefono: "farmaci" },
  { chiave: "integratori-dosi", etichetta: "Integratori e dosi attuali", blocco: "Integratori", righe: 2, telefono: "integratori_attuali" },
  { chiave: "esercizi-no", etichetta: "Esercizi che non ti piace fare", blocco: "Allenamento", righe: 2, telefono: "esercizi_no" },
  { chiave: "esercizi-si", etichetta: "Esercizi che ami fare", blocco: "Allenamento", righe: 2, telefono: "esercizi_amati" },
  { chiave: "esercizi-difficili", etichetta: "Esercizio in cui trovi più difficoltà", blocco: "Allenamento", righe: 2, telefono: "esercizi_difficili" },
  { chiave: "esercizi-check", etichetta: "Esercizi visti al check", blocco: "Allenamento", righe: 3, telefono: "esercizi_check", pcComanda: true }
]);

/* La mappa etichetta PC → risposta del telefono, una sola: la usa chi
 * dipinge le risposte del telefono, così un'etichetta rinominata non
 * scollega più un campo in silenzio (era successo a «Piano alimentare»). */
export const MAPPA_ANAMNESI_TELEFONO = Object.freeze(Object.fromEntries(
  CAMPI_QUADERNO.filter((c) => c.telefono).map((c) => [c.etichetta, c.telefono])
));

/* «Vince il più recente, con origine e data visibili.»
 * `statoPc` è quadernoDalRegistro (chiave → {valore, quando});
 * `anamnesiTelefono` è {data, risposte} del check-in del telefono.
 * Ritorna chiave → {valore, quando, origine: "PC"|"telefono"}.
 * A parità di data vince il PC (la correzione fatta guardando la pagina).
 * «Esercizi visti al check»: se il PC l'ha scritto vince sempre lui. */
export function risolviAnamnesi(statoPc, anamnesiTelefono) {
  const pc = statoPc && typeof statoPc === "object" ? statoPc : {};
  const tel = anamnesiTelefono && typeof anamnesiTelefono === "object" ? anamnesiTelefono : null;
  const risposte = tel && tel.risposte && typeof tel.risposte === "object" ? tel.risposte : {};
  const dataTel = tel ? testo(tel.data) : "";
  const esito = {};
  for (const campo of CAMPI_QUADERNO) {
    const daPc = pc[campo.chiave];
    const valorePc = daPc ? testo(daPc.valore) : "";
    const quandoPc = daPc ? testo(daPc.quando) : "";
    const valoreTel = campo.telefono ? testo(risposte[campo.telefono]) : "";
    if (campo.pcComanda && valorePc) {
      esito[campo.chiave] = { valore: valorePc, quando: quandoPc || null, origine: "PC" };
    } else if (valorePc && valoreTel) {
      esito[campo.chiave] = quandoPc >= dataTel
        ? { valore: valorePc, quando: quandoPc || null, origine: "PC" }
        : { valore: valoreTel, quando: dataTel || null, origine: "telefono" };
    } else if (valorePc) {
      esito[campo.chiave] = { valore: valorePc, quando: quandoPc || null, origine: "PC" };
    } else if (valoreTel) {
      esito[campo.chiave] = { valore: valoreTel, quando: dataTel || null, origine: "telefono" };
    }
  }
  return esito;
}

/* «dal telefono · 23/12/2026» / «dal PC · 23/12/2026»: l'origine si legge. */
export function testoOrigine(voce) {
  if (!voce || !voce.valore) return "";
  const quando = testo(voce.quando);
  const data = /^\d{4}-\d{2}-\d{2}/.test(quando) ? quando.slice(0, 10).split("-").reverse().join("/") : "";
  const da = voce.origine === "telefono" ? "dal telefono" : "dal PC";
  return data ? da + " · " + data : da;
}

const TIPO = "anamnesi-campo";

const testo = (v) => (typeof v === "string" ? v.trim() : "");

/* PASSO 17 — la voce come arriva dalla lettura: `leggiZonaB` restituisce
 * `{ id, dati }`, non la voce piatta. Leggere `v.tipo` sul contenitore dava
 * «niente» per ogni campo, e dopo il refresh il quaderno tornava vuoto.
 * Si accettano le due forme, come fa già `datiVoce` di anamnesi-b. */
function datiDi(voce) {
  if (!voce || typeof voce !== "object") return null;
  const dati = voce.dati && typeof voce.dati === "object" ? voce.dati : voce;
  return dati && typeof dati === "object" ? dati : null;
}

/* Le voci di un tipo, in ordine di data. Il registro non garantisce l'ordine
 * (la lettura lo dà per id documento): l'ultima si sceglie per `quando`. */
function vociPerTipo(registro, tipo) {
  const voci = [];
  (Array.isArray(registro) ? registro : []).forEach((voce, posizione) => {
    const dati = datiDi(voce);
    if (!dati || testo(dati.tipo) !== tipo) return;
    voci.push({ dati: dati, quando: testo(dati.quando), posizione: posizione });
  });
  voci.sort((a, b) => (a.quando === b.quando ? a.posizione - b.posizione : (a.quando < b.quando ? -1 : 1)));
  return voci;
}

/* L'ultima dichiarazione per campo: il valore e quando è stato messo. */
export function quadernoDalRegistro(registro) {
  const esito = {};
  for (const v of vociPerTipo(registro, TIPO)) {
    const campo = testo(v.dati.campo);
    if (!campo) continue;
    esito[campo] = {
      valore: testo(v.dati.dopo),
      quando: v.dati.quando || null,
      versione: Number(v.dati.versioneDopo) || 0
    };
  }
  return esito;
}

export function voceQuaderno({ campo, prima, dopo, quando, versionePrima }) {
  const pulito = testo(dopo);
  if (!campo) return { ok: false, motivo: "campo vuoto" };
  if (pulito === testo(prima)) return { ok: false, motivo: "il testo è identico" };
  return {
    ok: true,
    voce: {
      tipo: TIPO,
      campo,
      prima: testo(prima),
      dopo: pulito,
      quando: quando || new Date().toISOString(),
      versionePrima: Number(versionePrima) || 0,
      versioneDopo: (Number(versionePrima) || 0) + 1
    }
  };
}

/* La riga di un campo nella pagina: un `.dc-f` con la sua etichetta, oppure una
 * riga del riquadro Salute (`<b>etichetta</b><span>valore</span>`). */
function trovaRiga(doc, campo) {
  const etichetta = campo.etichetta;
  for (const f of doc.querySelectorAll(".dc-f")) {
    const lab = f.querySelector(".dc-lbl");
    if (lab && testo(lab.textContent) === etichetta) return f;
  }
  for (const w of doc.querySelectorAll(".dc-warn > div")) {
    const b = w.querySelector("b");
    if (b && testo(b.textContent) === etichetta) return w;
  }
  return null;
}

/* Il nodo che porta il valore, dentro la riga. */
function nodoValore(riga) {
  return riga.querySelector(".dc-val") || riga.querySelector("span:not(.dc-lbl)") || null;
}

/* PASSO 17 — i valori già scritti si riapplicano ai campi montati. La pagina
 * la chiama dopo OGNI lettura riuscita: dopo un refresh la memoria di sessione
 * è vuota, il registro no, e senza questa i campi mostravano «—». Una casella
 * aperta non si tocca (chi sta scrivendo non perde una lettera). */
export function mostraQuaderno(doc, stato) {
  if (!doc) return 0;
  if (!doc.querySelector('[data-pan="anamnesi"]')) return 0;
  const s = stato && typeof stato === "object" ? stato : {};
  let mostrati = 0;
  for (const campo of CAMPI_QUADERNO) {
    const riga = trovaRiga(doc, campo);
    if (!riga) continue;
    const nodo = nodoValore(riga);
    if (!nodo || nodo.dataset.quadernoArea === "1") continue;
    const v = s[campo.chiave];
    nodo.textContent = v && v.valore ? v.valore : "—";
    nodo.classList.toggle("vuoto", !(v && v.valore));
    if (v && v.valore) nodo.title = "un tocco per modificare";
    /* Origine e data visibili accanto al valore: chi ha vinto si legge. */
    let origine = riga.querySelector("[data-dc-origine]");
    const testoO = testoOrigine(v);
    if (testoO) {
      if (!origine) {
        origine = doc.createElement("div");
        origine.className = "dc-nota";
        origine.setAttribute("data-dc-origine", "");
        riga.appendChild(origine);
      }
      origine.textContent = testoO;
      origine.hidden = false;
    } else if (origine) {
      origine.textContent = "";
      origine.hidden = true;
    }
    mostrati += 1;
  }
  return mostrati;
}

export function montaQuaderno(doc, opzioni) {
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  if (!doc) return [];
  const pannello = doc.querySelector('[data-pan="anamnesi"]');
  if (!pannello) return [];

  /* La riga d'esito del quaderno, una sola per tutta la pagina. */
  let esitoEl = doc.getElementById("dc-quaderno-esito");
  if (!esitoEl) {
    const carta = pannello.querySelector(".dc-card") || pannello;
    esitoEl = doc.createElement("div");
    esitoEl.className = "dc-nota";
    esitoEl.id = "dc-quaderno-esito";
    esitoEl.setAttribute("role", "status");
    carta.appendChild(esitoEl);
  }
  /* La conferma sta vicino al campo salvato, non in fondo alla pagina. */
  const scriviEsito = (t, vicino) => {
    if (vicino && vicino.appendChild && esitoEl.parentNode !== vicino) vicino.appendChild(esitoEl);
    esitoEl.textContent = t;
  };

  const stato = o.stato || quadernoDalRegistro(o.registro);
  const annodati = [];

  /* Mostra i valori già scritti, senza creare campi. */
  const disegna = () => { mostraQuaderno(doc, stato); };
  disegna();

  const apri = (campo, riga, nodo) => {
    if (riga.dataset.quadernoAperto === "1") return;
    riga.dataset.quadernoAperto = "1";
    const prima = (stato[campo.chiave] && stato[campo.chiave].valore) || "";
    const area = doc.createElement("textarea");
    area.rows = campo.righe || 2;
    area.className = "dc-area-quaderno";
    area.value = prima;
    area.setAttribute("data-quaderno-area", "1");
    area.setAttribute("aria-label", campo.etichetta);
    area.style.cssText = "width:100%;box-sizing:border-box;background:var(--surface2);border:1px solid var(--linea);border-radius:9px;color:var(--testo);font:600 13px/1.5 'Nunito Sans',sans-serif;padding:8px 10px;margin-top:4px";

    const tasti = doc.createElement("div");
    tasti.style.cssText = "display:flex;gap:6px;margin-top:6px";
    const salva = doc.createElement("button");
    salva.type = "button";
    salva.className = "dc-btn";
    salva.textContent = "Salva";
    const annulla = doc.createElement("button");
    annulla.type = "button";
    annulla.className = "dc-btn ghost";
    annulla.textContent = "Annulla";
    tasti.appendChild(salva);
    tasti.appendChild(annulla);

    nodo.dataset.quadernoArea = "1";
    nodo.style.display = "none";
    riga.appendChild(area);
    riga.appendChild(tasti);
    area.focus();

    const chiudi = () => {
      riga.dataset.quadernoAperto = "0";
      delete nodo.dataset.quadernoArea;
      nodo.style.display = "";
      area.remove();
      tasti.remove();
    };

    annulla.addEventListener("click", () => { chiudi(); scriviEsito("Modifica annullata: non ho scritto niente.", riga); });
    salva.addEventListener("click", () => {
      const dopo = testo(area.value);
      if (dopo === prima) { chiudi(); scriviEsito("Il testo è identico: non ho scritto niente.", riga); return; }
      scriviEsito("Sto salvando «" + campo.etichetta + "»…", riga);
      let esito = null;
      try { esito = o.onSalva ? o.onSalva(campo.chiave, dopo, prima) : null; } catch (e) { scriviEsito("Non ho salvato: " + ((e && e.message) || "errore"), riga); return; }
      const fatto = () => {
        stato[campo.chiave] = { valore: dopo, quando: new Date().toISOString(), origine: "PC" };
        chiudi();
        disegna();
        scriviEsito("Salvato: «" + campo.etichetta + "» — " + (dopo.length > 40 ? dopo.slice(0, 40) + "…" : dopo), riga);
      };
      if (esito && typeof esito.then === "function") esito.then((ok) => { if (ok === false) scriviEsito("Non ho salvato: il valore non è passato.", riga); else fatto(); }, (e) => scriviEsito("Non ho salvato: " + ((e && e.message) || "errore"), riga));
      else fatto();
    });
  };

  for (const campo of CAMPI_QUADERNO) {
    const riga = trovaRiga(doc, campo);
    if (!riga || riga.dataset.quadernoVivo === "1") continue;
    riga.dataset.quadernoVivo = "1";
    const nodo = nodoValore(riga);
    if (!nodo) continue;
    nodo.style.cursor = "pointer";
    nodo.setAttribute("role", "button");
    nodo.setAttribute("tabindex", "0");
    const apriQui = () => apri(campo, riga, nodo);
    nodo.addEventListener("click", apriQui);
    nodo.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); apriQui(); } });
    annodati.push(campo.chiave);
  }

  return annodati;
}

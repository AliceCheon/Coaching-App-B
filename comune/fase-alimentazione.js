/* Barbell Diva B — le fasi di Alimentazione (v2.25, cinque dalla v2.86, con registro dalla v2.102).
 *
 * Elenco delle fasi di Alimentazione: dalla v2.86 (Alice, 29/12/2026) sono
 * cinque — cut (Definizione −20% sul TDEE), mant (Mantenimento), bulk
 * (Crescita +10%), refeed (giorno di ricarica) e mini-cut (taglio breve).
 * «Reset / Bulk / Cut» è il nome della tab sul PC, non una fase.
 * La fase del programma (Bulk/Cut/Recomp/Mantenimento) è un'altra cosa e
 * resta dov'è.
 *
 * La scelta vive in `dettagli.faseAlimentazione` del documento del giorno:
 * campo separato da `dettagli.alimentazione`, così salvare la fase non
 * tocca kcal/macro/pasti/target e viceversa (merge per campo, stesso
 * giorno aggiornato, mai doppioni). L'ultima scelta vince e torna al
 * telefono dentro i numeri pubblicati dal PC.
 *
 * v2.102 (Alice, 30/12/2026): «la data la scrivo io» + «la barretta mi
 * piace, tienila». Nello stesso campo vivono ora:
 *   - `dataInizio` (YYYY-MM-DD): il giorno in cui è cominciata la fase in
 *     corso, scritto a mano dalla coach sul PC;
 *   - `registro`: una voce per ogni fase `{k, nome, inizio, fine}`; `fine`
 *     null = fase in corso. Quando si sceglie una fase nuova, la precedente
 *     si chiude il giorno prima e la nuova comincia dalla data scelta.
 * Qui stanno le regole (pure, senza DOM e senza cloud): le usano il PC per
 * salvare e il telefono per mostrare data e durata. */

export const FASI_ALIMENTAZIONE = Object.freeze([
  Object.freeze({ k: "cut", nome: "Definizione", breve: "definizione −20%", desc: "−20% sul TDEE: il taglio che si tiene per settimane senza crollare." }),
  Object.freeze({ k: "mant", nome: "Mantenimento", breve: "mantenimento", desc: "Il fabbisogno: quello che mangi quando non vuoi muoverti di peso." }),
  Object.freeze({ k: "bulk", nome: "Crescita", breve: "crescita +10%", desc: "+10% sul TDEE: quanto basta a salire senza portarti dietro troppa ciccia." }),
  Object.freeze({ k: "refeed", nome: "Refeed", breve: "refeed · ricarica", desc: "Giorno di ricarica: più carboidrati per un giorno, poi si rientra nel piano." }),
  Object.freeze({ k: "mini-cut", nome: "Mini cut", breve: "mini cut · taglio breve", desc: "Taglio breve e deciso: poche settimane, poi si torna indietro." })
]);

const GIORNO = /^\d{4}-\d{2}-\d{2}$/;

export function faseDaChiave(k) {
  const chiave = String(k == null ? "" : k).trim().toLowerCase();
  return FASI_ALIMENTAZIONE.filter((f) => f.k === chiave || f.nome.toLowerCase() === chiave)[0] || null;
}

/* --- date di calendario (YYYY-MM-DD), senza ore né fusi ------------------ */

export function isoValido(v) {
  return GIORNO.test(String(v == null ? "" : v)) ? String(v) : null;
}

function aData(iso) {
  const p = String(iso).split("-").map(Number);
  return new Date(Date.UTC(p[0], p[1] - 1, p[2]));
}

export function isoDaData(d) {
  const x = d instanceof Date ? d : new Date();
  const due = (n) => (n < 10 ? "0" : "") + n;
  return x.getFullYear() + "-" + due(x.getMonth() + 1) + "-" + due(x.getDate());
}

export function giornoPrima(iso) {
  const d = aData(iso);
  d.setUTCDate(d.getUTCDate() - 1);
  const due = (n) => (n < 10 ? "0" : "") + n;
  return d.getUTCFullYear() + "-" + due(d.getUTCMonth() + 1) + "-" + due(d.getUTCDate());
}

/* Giorni di calendario fra due date (b − a): 12 → 30 dicembre = 18. */
export function giorniTra(daIso, aIso) {
  const a = isoValido(daIso);
  const b = isoValido(aIso);
  if (!a || !b) return null;
  return Math.round((aData(b).getTime() - aData(a).getTime()) / 86400000);
}

export function durataGiorni(g) {
  const n = Math.max(0, Math.round(Number(g) || 0));
  if (n === 0) return "oggi";
  return n === 1 ? "1 giorno" : n + " giorni";
}

export function durataSettimane(g) {
  const n = Math.max(0, Math.round(Number(g) || 0));
  if (n < 7) return "";
  const s = Math.floor(n / 7);
  const r = n % 7;
  const sett = s === 1 ? "1 settimana" : s + " settimane";
  if (!r) return sett;
  return sett + " e " + (r === 1 ? "1 giorno" : r + " giorni");
}

/* --- registro delle fasi ------------------------------------------------- */

export function validaRegistroFasi(v) {
  if (!Array.isArray(v)) return null;
  const righe = [];
  v.forEach((r) => {
    if (!r || typeof r !== "object") return;
    const fase = faseDaChiave(r.k || r.nome || r.fase);
    const inizio = isoValido(r.inizio);
    if (!fase || !inizio) return;
    const fine = isoValido(r.fine);
    righe.push({ k: fase.k, nome: fase.nome, inizio, fine: fine && fine >= inizio ? fine : null });
  });
  /* Una sola fase può stare in corso: per sicurezza chiude tutto quello che
   * sta prima dell'ultima voce aperta. Mai righe con fine < inizio. */
  for (let i = 0; i < righe.length - 1; i++) {
    if (!righe[i].fine) righe[i].fine = giornoPrima(righe[i + 1].inizio);
    if (righe[i].fine && righe[i].fine < righe[i].inizio) righe[i].fine = righe[i].inizio;
  }
  return righe;
}

/* Un valore salvato (telefono o cloud) diventa una fase leggibile o null:
 * chiave fuori elenco = non registrata, mai indovinata. Data d'inizio e
 * registro si portano dietro solo se ci sono: chi salvava prima (v2.25)
 * scarica un oggetto identico a prima, senza campi in più. */
export function validaFaseAlimentazione(v) {
  if (!v || typeof v !== "object") return null;
  const fase = faseDaChiave(v.k || v.chiave || v.nome || v.fase);
  if (!fase) return null;
  const data = isoValido(v.data);
  const uscita = {
    k: fase.k,
    nome: fase.nome,
    breve: fase.breve,
    data,
    fonte: String(v.fonte || "telefono, scelta a mano")
  };
  const registro = validaRegistroFasi(v.registro);
  if (registro && registro.length) {
    const ultima = registro[registro.length - 1];
    uscita.dataInizio = isoValido(v.dataInizio) || (!ultima.fine ? ultima.inizio : null);
    uscita.registro = registro;
  } else if (isoValido(v.dataInizio)) {
    uscita.dataInizio = String(v.dataInizio);
  }
  return uscita;
}

/* La mossa: `az.tipo` = "scegli" (tasto Fase del calcolatore), "inizio"
 * (tasto «Salva inizio») o "chiudi" (tasto «Chiudi questa fase oggi»).
 *   - scegli: se non c'è registro apre la prima riga; se la fase in corso è
 *     la stessa non fa niente (nessun doppione); se è diversa chiude quella
 *     in corso il giorno prima del nuovo inizio e apre la nuova.
 *   - inizio: scrive la data sul registro per la fase scelta (stessa fase in
 *     corso = corregge l'inizio; fase chiusa = la riapre; fase diversa =
 *     chiude la precedente e apre la nuova con quella data).
 *   - chiudi: mette la data di oggi come fine della fase in corso. Da lì i
 *     giri del calcolatore sulla stessa fase non la riaprono (serve
 *     «Salva inizio» o un'altra fase). */
export function aggiornaRegistroFasi(precedente, azione) {
  const az = azione || {};
  const fase = faseDaChiave(az.k);
  const prev = validaFaseAlimentazione(precedente);
  if (!fase) return prev;
  const oggi = isoValido(az.oggi) || isoDaData(new Date());
  const tipo = az.tipo === "inizio" || az.tipo === "chiudi" ? az.tipo : "scegli";
  const registro = prev && Array.isArray(prev.registro) ? prev.registro.map((r) => Object.assign({}, r)) : [];
  const scelta = isoValido(az.dataInizio) || oggi;
  const ultima = registro.length ? registro[registro.length - 1] : null;
  const aperta = ultima && !ultima.fine ? ultima : null;
  const apri = () => { registro.push({ k: fase.k, nome: fase.nome, inizio: scelta, fine: null }); };
  /* Chiude la voce aperta: le tocca il giorno prima del nuovo inizio; se
   * quella data cadrebbe prima dell'inizio, la voce non è mai esistita. */
  const chiudiAperta = () => {
    if (!aperta) return;
    const fine = giornoPrima(scelta);
    if (fine >= aperta.inizio) aperta.fine = fine;
    else registro.pop();
  };

  if (tipo === "chiudi") {
    if (aperta) aperta.fine = oggi >= aperta.inizio ? oggi : aperta.inizio;
  } else if (tipo === "inizio") {
    if (aperta && aperta.k === fase.k) aperta.inizio = scelta;
    else if (aperta) { chiudiAperta(); apri(); }
    else if (ultima && ultima.k === fase.k) { ultima.inizio = scelta; ultima.fine = null; }
    else apri();
  } else if (!registro.length) {
    apri();
  } else if (aperta) {
    if (aperta.k !== fase.k) { chiudiAperta(); apri(); }
  } else if (ultima.k !== fase.k) {
    apri();
  }

  const inCorso = registro.length && !registro[registro.length - 1].fine ? registro[registro.length - 1] : null;
  return validaFaseAlimentazione({
    k: fase.k,
    nome: fase.nome,
    breve: fase.breve,
    data: isoValido(az.data) || oggi,
    fonte: String(az.fonte || "PC, scelta della coach"),
    dataInizio: inCorso ? inCorso.inizio : null,
    registro
  });
}

/* Durata di una voce: in corso = giorni passati dall'inizio a oggi («da 18
 * giorni»); chiusa = giorni vissuti, dal primo all'ultimo compreso. */
export function durataFase(voce, oggi) {
  if (!voce || !isoValido(voce.inizio)) return 0;
  if (voce.fine) return Math.max(0, (giorniTra(voce.inizio, voce.fine) || 0) + 1);
  const o = isoValido(oggi) || isoDaData(new Date());
  return Math.max(0, giorniTra(voce.inizio, o) || 0);
}

/* Tutto quello che serve a card e registro per disegnarsi: fase, voce in
 * corso, ultima voce, inizio/fine, giorni e testo della durata. */
export function statoFase(fase, oggi) {
  const o = isoValido(oggi) || isoDaData(new Date());
  const f = validaFaseAlimentazione(fase);
  const vuoto = { fase: null, registro: [], inCorso: false, ultima: null, inizio: null, fine: null, giorni: null, giorniTesto: "", settimane: "", k: null, nome: null };
  if (!f) return vuoto;
  const registro = Array.isArray(f.registro) ? f.registro : [];
  const ultima = registro.length ? registro[registro.length - 1] : null;
  const inCorso = !!(ultima && !ultima.fine);
  const rif = ultima || null;
  const inizio = rif ? rif.inizio : (f.dataInizio || f.data || null);
  const fine = rif ? rif.fine : null;
  const giorni = inizio ? durataFase({ inizio, fine }, o) : null;
  return {
    fase: f,
    registro,
    inCorso,
    ultima: rif,
    inizio,
    fine,
    giorni,
    giorniTesto: giorni == null ? "" : durataGiorni(giorni),
    settimane: giorni == null ? "" : durataSettimane(giorni),
    k: rif ? rif.k : f.k,
    nome: rif ? rif.nome : f.nome
  };
}

/* Quanto si è stati in ogni fase: somma delle righe del registro. */
export function totaliFasi(registro, oggi) {
  const o = isoValido(oggi) || isoDaData(new Date());
  const tot = Object.create(null);
  (registro || []).forEach((r) => {
    if (!r || !isoValido(r.inizio)) return;
    const g = durataFase(r, o);
    let voce = tot[r.k];
    if (!voce) voce = tot[r.k] = { k: r.k, nome: r.nome, giorni: 0, inCorso: false };
    voce.giorni += g;
    if (!r.fine) voce.inCorso = true;
  });
  return Object.keys(tot).map((k) => tot[k]).sort((a, b) => b.giorni - a.giorni);
}

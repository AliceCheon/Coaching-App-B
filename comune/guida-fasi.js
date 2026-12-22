/* Barbell Diva B — la guida delle fasi: quanto tagliare o alzare sul TDEE.
 *
 * Passo 114 (22/12/2026), richiesta di Alice: «fai delle ricerche su cosa sono
 * cut, bulk, mini cut ecc così il PC mi dà le indicazioni su come seguire
 * queste diete e su quanta % di calorie aumentare/diminuire in base al TDEE».
 *
 * Qui stanno SOLO le indicazioni, in un posto solo, e ognuna porta la sua
 * fonte: sono numeri di letteratura, non prescrizioni. La fase che Alice
 * dichiara (telefono, Alimentazione › Fase) resta un'altra cosa e non viene
 * toccata: questo modulo non salva niente, disegna.
 *
 * Fonti:
 *  - Helms et al. 2023 (PMC10620361): surplus 5–20% sopra il mantenimento,
 *    ritmo 0,25–0,5% del peso a settimana, più lenti i più esperti.
 *  - Garthe et al. 2011: 0,7%/settimana conserva massa magra e prestazione,
 *    1,4%/settimana no.
 *  - Siedler et al. 2023 (PMC10170537): le pause al mantenimento non
 *    migliorano composizione né metabolismo in 6 settimane, ma aiutano a
 *    tenere la dieta (aderenza): per questo refeed e reset restano.
 */

export const FASI_GUIDA = Object.freeze([
  Object.freeze({
    k: "reset", nome: "Reset · mantenimento", pct: [0, 0],
    ritmo: "peso fermo (±1%)", durata: "2–4 settimane (fino a 8 dopo un taglio lungo)",
    come: "Mangi al fabbisogno: serve a fermare il calo, rimettere in riga fame e sonno e ripartire da una base stabile. Proteine ferme, allenamento normale.",
    fonte: "Siedler 2023"
  }),
  Object.freeze({
    k: "cut", nome: "Cut · definizione", pct: [-25, -20],
    ritmo: "0,5–1% del peso a settimana (0,5–0,7% se sei già asciutta)", durata: "8–16 settimane, poi reset",
    come: "Deficit del 20–25%: si scende tenendo i carichi. Se il calo si ferma due settimane di fila togli 100–150 kcal, non 500.",
    fonte: "Garthe 2011"
  }),
  Object.freeze({
    k: "minicut", nome: "Mini-cut", pct: [-30, -25],
    ritmo: "0,7–1% del peso a settimana", durata: "3–6 settimane",
    come: "Taglio corto e deciso dopo un periodo di crescita o prima di un evento: si entra e si esce, non si tiene per mesi.",
    fonte: "Garthe 2011 · pratica di coaching"
  }),
  Object.freeze({
    k: "refeed", nome: "Refeed", pct: [0, 0],
    ritmo: "1–2 giorni al fabbisogno", durata: "ogni 7–14 giorni dentro un cut",
    come: "Due giorni a mantenimento, carboidrati su e proteine uguali: non è uno sgarro, è una pausa programmata che tiene su la testa (e la spinta in palestra).",
    fonte: "Siedler 2023 · Examine 2024"
  }),
  Object.freeze({
    k: "bulk", nome: "Bulk · crescita", pct: [5, 20],
    ritmo: "0,25–0,5% del peso a settimana (più lenta se ti alleni da anni)", durata: "12–24 settimane",
    come: "Surplus piccolo: 5–10% se ti alleni da anni, 15–20% se sei agli inizi. Il surplus grande aggiunge grasso più che muscolo.",
    fonte: "Helms 2023"
  })
]);

/* La percentuale da scrivere, già leggibile: «−20/−25%», «+5/+20%», «0%». */
export function testoPct(fase) {
  if (!fase) return "";
  const [a, b] = fase.pct;
  if (a === 0 && b === 0) return "0%";
  if (a === b) return (a > 0 ? "+" : "\u2212") + Math.abs(a) + "%";
  const basso = Math.min(Math.abs(a), Math.abs(b));
  const alto = Math.max(Math.abs(a), Math.abs(b));
  return (a < 0 || b < 0 ? "\u2212" : "+") + basso + "/" + (a < 0 || b < 0 ? "\u2212" : "+") + alto + "%";
}

/* Le kcal della fase sul TDEE dichiarato: numero intero o null se il TDEE
 * non c'è (mai un numero inventato). */
export function kcalFase(fase, tdee, quale) {
  const t = Number(tdee);
  if (!fase || !Number.isFinite(t) || t <= 0) return null;
  const pct = quale === "max" ? Math.max(fase.pct[0], fase.pct[1]) : Math.min(fase.pct[0], fase.pct[1]);
  return Math.round((t * (100 + pct)) / 100);
}

function e(doc, tag, classe, testo) {
  const n = doc.createElement(tag);
  if (classe) n.className = classe;
  if (testo != null) n.textContent = String(testo);
  return n;
}

/* Il disegno: una riga per fase. `tdee` viene dal calcolatore della pagina
 * (#tb-tdee): se c'è, ogni riga porta anche le sue kcal. */
export function renderGuidaFasi(doc, contenitore, opzioni) {
  if (!doc || !contenitore) return null;
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const tdee = Number.isFinite(Number(o.tdee)) && Number(o.tdee) > 0 ? Math.round(Number(o.tdee)) : null;
  contenitore.textContent = "";

  const tabella = e(doc, "table", "gf-tab");
  const thead = e(doc, "thead");
  const trh = e(doc, "tr");
  ["Fase", "Calorie sul TDEE", "Ritmo", "Durata"].forEach((t) => trh.appendChild(e(doc, "th", "", t)));
  thead.appendChild(trh);
  tabella.appendChild(thead);

  const corpo = e(doc, "tbody");
  FASI_GUIDA.forEach((fase) => {
    const tr = e(doc, "tr");
    tr.setAttribute("data-guida-fase", fase.k);

    const nome = e(doc, "td", "gf-fase");
    nome.appendChild(e(doc, "b", "", fase.nome));
    nome.appendChild(e(doc, "em", "", fase.come));
    tr.appendChild(nome);

    const kcal = e(doc, "td", "gf-kcal");
    kcal.appendChild(e(doc, "b", "", testoPct(fase)));
    if (tdee) {
      const giu = kcalFase(fase, tdee, "min");
      const su = kcalFase(fase, tdee, "max");
      kcal.appendChild(e(doc, "span", "", giu === su
        ? String(su) + " kcal"
        : String(giu) + "\u2013" + String(su) + " kcal"));
    } else {
      kcal.appendChild(e(doc, "span", "", "TDEE non ancora calcolato"));
    }
    tr.appendChild(kcal);

    tr.appendChild(e(doc, "td", "gf-ritmo", fase.ritmo));
    const dur = e(doc, "td", "gf-durata");
    dur.appendChild(e(doc, "b", "", fase.durata));
    dur.appendChild(e(doc, "span", "", "fonte: " + fase.fonte));
    tr.appendChild(dur);

    corpo.appendChild(tr);
  });
  tabella.appendChild(corpo);
  contenitore.appendChild(tabella);

  contenitore.appendChild(e(doc, "p", "gf-nota",
    "Percentuali sul TDEE stimato qui sopra, non prescrizioni: sono le forche che la letteratura riporta (Helms 2023 per la crescita, Garthe 2011 per il ritmo del calo, Siedler 2023 per le pause). La fase la decidi tu con chi ti segue."));
  return { tdee: tdee, fasi: FASI_GUIDA };
}

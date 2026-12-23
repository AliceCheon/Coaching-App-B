/* ---- Le guide che non facevano niente (passo 19) -------------------------
 * Due tasti «? Guida» erano disegnati nella pagina e nessuno li ascoltava:
 * in Dati cliente e in Database esercizi. Non si toglie il tasto (chi non sa
 * cosa vuol dire «set base» o «sinergia» non ha dove chiederlo), si fa
 * comparire un riquadro con la spiegazione, e il secondo tocco lo chiude.
 * Il testo non promette niente che l'app non faccia davvero. */
export const GUIDE_VIVE = [
  {
    selettore: ".dc-guida",
    id: "dc-guida-box",
    dopo: ".dc-head",
    html: "<b>Due linguette: Anagrafica e Anamnesi.</b> In cima, la scheda anagrafica è quella del telefono (Altro › I miei dati) e comanda lei: "
      + "età, altezza, esperienza, obiettivo, frequenza e attrezzatura si cambiano dal telefono e arrivano qui da soli. "
      + "In <b>Anagrafica</b> dal PC restano solo gli altri dati della cliente: sesso, cognome e note generali; peso e massa magra sono in sola lettura dal telefono/Fitdays. "
      + "In <b>Anamnesi</b> clicca un campo per scriverlo: le risposte del telefono arrivano qui, e se correggi dal PC vale la risposta più recente, con origine e data scritte accanto. "
      + "Dolori e limitazioni stanno in un posto solo, in Salute: telefono e «Patologie o infortuni» alimentano insieme Carico sulle articolazioni e i consigli della Diva. "
      + "«Esercizi visti al check» lo scrivi tu dal PC."
  },
  {
    selettore: "#db-guida",
    id: "db-guida-box",
    dopo: ".db-testa",
    /* Passo 106 — la guida dice le colonne che ci sono ADESSO. Il set base, la
     * sovrapposizione e il TUT non sono spariti: sono passati nel pannello che
     * si apre cliccando la riga, e la guida lo dice. */
    html: "<b>Come si legge una riga.</b> <i>Codice</i>: un codice nostro (BB-gruppo-numero), non un identificativo del gestionale. "
      + "<i>Attrezzo</i>: ricavato dal nome con la regola scritta sotto la tabella. <i>Serie</i>: quante ne prescrive la scheda del programma attivo. "
      + "<i>Ultimo carico</i>: l'ultima seduta del Logbook in cui l'esercizio compare, con la data. "
      + "Cliccando la riga si aprono il distretto, il <i>set base</i>, la <i>sovrapposizione</i> muscolare (il lavoro che conta due volte) e il <i>TUT</i>, il tempo sotto tensione. "
      + "<b>I prehab qui mancano</b>: nel backup non c'è quella categoria, e non li inventiamo."
  },
  {
    selettore: "#sp-guida",
    id: "sp-guida-box",
    dopo: ".sp-testa",
    html: "<b>Come si legge.</b> Il volume è quello <i>programmato</i> nelle schede attive, diviso per distretto: la classifica dice chi prende più lavoro e in quale settimana. "
      + "Le <i>sinergie</i> sono i distretti secondari degli esercizi, cioè il lavoro che un esercizio fa anche altrove. "
      + "Se un esercizio non ha distretti secondari registrati, la sua sinergia non si vede — e non vuol dire che non ci sia."
  },
  {
    selettore: ".ck-guida",
    id: "ck-guida-box",
    dopo: ".ck-top",
    html: "<b>Come si legge la Dashboard.</b> <i>Readiness</i>: l'energia del check-in, con i cinque segnali nelle chip; se il check-in non è arrivato restano i trattini, e la pagina lo dice. "
      + "<i>Carico sulle articolazioni</i> legge le tue schede e l'anamnesi: le articolazioni dichiarate portano il segno «dichiarata», e da lì apri l'Anamnesi. "
      + "<i>Cosa fare questa settimana</i> è una lettura dai tuoi dati (check-in, RPE, sedute): la decisione resta tua. "
      + "<i>Quadro atleta</i>: la ciambella è il volume programmato per distretto e la Specializzazione sono i tre distretti che ne prendono di più; «Apri analisi completa» porta alla pagina Specializzazione. "
      + "Quello che arriva dal telefono è dichiarato come tale: se manca, non si inventa."
  }
];


/* Le guide che nascono dai moduli (Dashboard, Overview, Pianificazione): il tasto
 * lo crea la vista, il testo sta qui. La chiave sta in `data-guida`. */
export const TESTI_GUIDA = {
  dashboard: "<b>Come si legge la Dashboard.</b> <i>Readiness</i>: l'energia del check-in, con i cinque segnali nelle chip; se il check-in non è arrivato restano i trattini, e la pagina lo dice. "
    + "<i>Carico sulle articolazioni</i> legge le tue schede e l'anamnesi: le articolazioni dichiarate portano il segno «dichiarata», e da lì apri l'Anamnesi. "
    + "<i>Cosa fare questa settimana</i> è una lettura dai tuoi dati (check-in, RPE, sedute): la decisione resta tua. "
    + "<i>Quadro atleta</i>: la ciambella è il volume programmato per distretto e la Specializzazione sono i tre distretti che ne prendono di più; «Apri analisi completa» porta alla pagina Specializzazione. "
    + "Quello che arriva dal telefono è dichiarato come tale: se manca, non si inventa.",
  overview: "<b>Come si legge l'Overview.</b> Aderenza e carico vengono dal logbook: le sedute che hai registrato davvero, non quelle previste. "
    + "Se in una finestra non c'è nessuna seduta, la pagina dice «non registrato» invece di scrivere 0%: uno zero vorrebbe dire «non ti sei allenata», ed è un'altra cosa.",
  pianificazione: "<b>Come si legge la Pianificazione.</b> La settimana in corso del programma, lunedì in testa: in ogni riga la scheda prevista, la durata stimata e lo stato. "
    + "Completata vuol dire che nel Logbook c'è una seduta in quel giorno; in programma, che il giorno è oggi o dopo; da confermare, che è passato senza una seduta registrata. "
    + "Le settimane senza schede restano riposo, non un allenamento inventato."
};

/* Attacca UNA guida a un tasto che il modulo ha appena creato. Si chiama
 * quando il tasto non e' ancora nel documento (la vista lo restituisce e la
 * pagina lo inserisce dopo): per questo non si cerca con querySelector. */
export function attaccaGuida(doc, tasto, chiave) {
  if (!tasto || !TESTI_GUIDA[chiave] || tasto.dataset.guidaViva === "1") return false;
  tasto.dataset.guidaViva = "1";
  tasto.dataset.guida = chiave;
  tasto.disabled = false;
  tasto.removeAttribute("title");
  tasto.type = "button";
  tasto.setAttribute("aria-expanded", "false");
  tasto.addEventListener("click", () => {
    const idBox = "guida-" + chiave + "-box";
    const aperto = doc.getElementById(idBox);
    if (aperto) { aperto.remove(); tasto.setAttribute("aria-expanded", "false"); return; }
    const box = doc.createElement("div");
    box.className = "v-guida-box";
    box.id = idBox;
    box.innerHTML = TESTI_GUIDA[chiave];
    const dove = tasto.closest(".v-testa") || tasto.closest(".ck-testa") || tasto.closest(".pz-testa");
    if (dove) dove.after(box); else tasto.after(box);
    tasto.setAttribute("aria-expanded", "true");
  });
  return true;
}

/* Attacca i tasti. Se un tasto non c'e' (pagina diversa, vista ridisegnata) si
 * salta: non e' un errore. Il tasto ricorda di essere gia' annodato, cosi'
 * chiamare due volte non fa aprire due riquadri. */
export function annodaGuideVive(doc) {
  const annodati = [];
  for (const guida of GUIDE_VIVE) {
    const tasto = doc.querySelector(guida.selettore);
    if (!tasto || tasto.dataset.guidaViva === "1") continue;
    tasto.dataset.guidaViva = "1";
    tasto.type = "button";
    /* Il «?» davanti al nome non serve: il tasto resta «Guida …», senza simbolo. */
    tasto.textContent = String(tasto.textContent || "").replace(/^\s*\?\s*/, "");
    tasto.setAttribute("aria-expanded", "false");
    tasto.addEventListener("click", () => {
      const aperto = doc.getElementById(guida.id);
      if (aperto) {
        aperto.remove();
        tasto.setAttribute("aria-expanded", "false");
        return;
      }
      const box = doc.createElement("div");
      box.className = "v-guida-box";
      box.id = guida.id;
      box.innerHTML = guida.html;
      const dove = tasto.closest(guida.dopo);
      if (dove) dove.after(box); else tasto.after(box);
      tasto.setAttribute("aria-expanded", "true");
    });
    annodati.push(guida.selettore);
  }
  return annodati;
}

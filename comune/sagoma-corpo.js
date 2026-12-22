/* Barbell Diva B — le sagome del corpo, una volta per tutte le tab.
 *
 * Le figure sono quelle del mockup di Alice (15-specializzazione.png): il corpo
 * con le ombre e le fibre, non due omini disegnati. Alice, 11/12: «voglio
 * queste figure al posto degli omini».
 *
 * Come sono fatte: `scripts/sagoma-da-mockup.py` ritaglia le due figure dalla
 * foto e ne ricava, per ogni distretto, un pezzo con la luce della foto e il
 * colore del tema. I file stanno in `comune/sagoma/` e questo modulo sa solo
 * dove metterli: il corpo sotto, i distretti accesi sopra, allo stesso
 * ingrandimento — se l'ingrandimento non e' lo stesso, i muscoli scivolano.
 *
 * PASSO 101 — il colore non e' piu' «acceso/spento»: e' la FASCIA di volume
 * del distretto (sopra la media rosa, in linea verde, sotto giallo). E due
 * gruppi che prima non avevano una forma — femorali e addominali — adesso ce
 * l'hanno: lo script li ritaglia dallo stesso disegno (il corpo li aveva, solo
 * non colorati). Bicipiti e tricipiti restano senza: nel disegno il deltoide
 * copre tutto il braccio, e un ritaglio sarebbe una fascia intorno al braccio,
 * non un muscolo. Per loro resta la riga, e la nota lo dice.
 */

/* L'ingombro dei due ritagli e il posto di ogni pezzo, in pixel della foto.
 * Gli stessi numeri stanno in `comune/sagoma/indice.json`, che scrive lo
 * script: la prova 239 confronta i due, cosi' non possono divergere. */
export const PEZZI = {
  fronte: {
    larghezza: 196, altezza: 473,
    distretti: {
      pettorali: { x: 58, y: 84, larghezza: 76, altezza: 59 },
      spalle: { x: 43, y: 94, larghezza: 111, altezza: 75 },
      quadricipiti: { x: 53, y: 222, larghezza: 91, altezza: 118 },
      addominali: { x: 81, y: 145, larghezza: 36, altezza: 59 }
    }
  },
  retro: {
    larghezza: 197, altezza: 469,
    distretti: {
      "centro schiena": { x: 93, y: 77, larghezza: 16, altezza: 111 },
      dorsali: { x: 43, y: 79, larghezza: 114, altezza: 97 },
      glutei: { x: 66, y: 195, larghezza: 68, altezza: 42 },
      polpacci: { x: 56, y: 308, larghezza: 88, altezza: 101 },
      femorali: { x: 53, y: 231, larghezza: 92, altezza: 70 }
    }
  }
};

/* Il distretto dell'app che ha una forma sul disegno, e su quale vista. */
export const FORME = {
  P: { vista: "fronte", nome: "pettorali" },
  S: { vista: "fronte", nome: "spalle" },
  Q: { vista: "fronte", nome: "quadricipiti" },
  A: { vista: "fronte", nome: "addominali" },
  D: { vista: "retro", nome: "dorsali" },
  CS: { vista: "retro", nome: "centro schiena" },
  G: { vista: "retro", nome: "glutei" },
  Z: { vista: "retro", nome: "polpacci" },
  E: { vista: "retro", nome: "femorali" }
};

/* I distretti che il disegno non sa accendere. Chi disegna la pagina lo dice
 * a parole: qui c'e' l'elenco, non un muscolo acceso a caso.
 * PASSO 101 — restano bicipiti e tricipiti: la prova e' che il ritaglio del
 * braccio viene una fascia intorno al braccio, non un muscolo (vedi il riporto
 * del passo). Femorali e addominali sono usciti dal gruppo. */
export const SENZA_FORMA = ["B", "T"];

/* Le tre fasce di volume, nell'ordine in cui la pagina le legge. Il nome e'
 * quello della fascia: e' anche il nome del file del pezzo. */
export const FASCE_CORPO = ["sopra", "linea", "sotto"];

export function haForma(codice) {
  return Object.prototype.hasOwnProperty.call(FORME, String(codice || "").trim());
}

/* La forma di un distretto, guardando anche il NOME: il codice «Q» lo portano
 * due distretti (quadricipiti e adduttori), ma nel disegno c'e' solo il
 * quadricipite. Senza questo controllo l'adduttore accenderebbe la coscia, cioe'
 * il muscolo sbagliato: meglio nessuna forma che una forma sbagliata. */
export function formaDi(codice, nome) {
  const f = FORME[String(codice == null ? "" : codice).trim()];
  if (!f) return null;
  const scritto = String(nome == null ? "" : nome).trim().toLowerCase().replace(/\s+/g, " ");
  return scritto && scritto === f.nome ? f : null;
}

export function etichettaVista(vista) {
  return vista === "retro" ? "RETRO" : "FRONTE";
}

function n(doc, tag, classe, testo) {
  const e = doc.createElement(tag);
  if (classe) e.className = classe;
  if (testo != null) e.textContent = String(testo);
  return e;
}

function filePezzo(vista, nome, stato) {
  return "../comune/sagoma/" + vista + "-" + nome.replace(/ /g, "-") + "-" + stato + ".png";
}

function fileCorpo(vista) {
  return "../comune/sagoma/" + vista + "-corpo.png";
}

/* Una figura sola, gia' in scala. `larghezza` sono i pixel che occupa sul
 * schermo; dentro il piano resta a misura della foto, e si ingrandisce con una
 * trasformazione sola, cosi' corpo e muscoli restano incollati. */
export function figura(doc, vista, opzioni) {
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const dati = PEZZI[vista];
  if (!dati) return null;
  const larghezza = Number.isFinite(Number(o.larghezza)) && Number(o.larghezza) > 0
    ? Number(o.larghezza) : 150;
  const scala = larghezza / dati.larghezza;

  const colonna = n(doc, "div", "sg-col");
  /* Passo 105 — l'etichetta si può cambiare: la tab Misure scrive «DIETRO»
   * come la foto 04, le altre tab tengono «RETRO» (che è la parola di sempre
   * qui dentro). Senza `etichetta` non cambia niente. */
  colonna.appendChild(n(doc, "span", "sg-vista", o.etichetta || etichettaVista(vista)));

  const scatola = n(doc, "div", "sg-fig");
  scatola.setAttribute("data-vista", vista);
  scatola.style.width = Math.round(larghezza) + "px";
  scatola.style.height = Math.round(dati.altezza * scala) + "px";

  const piano = n(doc, "div", "sg-piano");
  piano.style.width = dati.larghezza + "px";
  piano.style.height = dati.altezza + "px";
  piano.style.transform = "scale(" + scala + ")";

  const corpo = n(doc, "img", "sg-corpo");
  corpo.src = fileCorpo(vista);
  corpo.alt = "";
  corpo.setAttribute("aria-hidden", "true");
  piano.appendChild(corpo);

  /* Il muscolo si puo' cliccare quando il chiamante sa cosa aprirgli: il
   * pezzo e' gia' un'area vera, e con tabindex e' anche un tasto (Alice,
   * 14/12: «ogni singolo muscolo cliccabile», da mouse, da tastiera e col
   * dito). Chi non ha una forma nel disegno non e' qui: la sua riga
   * nell'elenco fa lo stesso lavoro.
   * Passo 127 — `etichettaZona(codice, nome)` cambia il testo letto dal
   * lettore di schermo: nella tab Misure la zona non apre un pannello, porta
   * alla riga della tabella. Senza, resta l'etichetta di sempre. */
  const apribile = typeof o.apribile === "function" ? o.apribile : null;
  const etichettaZona = typeof o.etichettaZona === "function" ? o.etichettaZona : null;
  Object.keys(dati.distretti).forEach((nome) => {
    const p = dati.distretti[nome];
    const codice = Object.keys(FORME).find((c) => FORME[c].vista === vista && FORME[c].nome === nome);
    if (!codice) return;
    const m = n(doc, "img", "sg-m");
    m.setAttribute("data-cod", codice);
    m.setAttribute("data-nome", nome);
    m.alt = "";
    m.setAttribute("aria-hidden", "true");
    m.style.left = p.x + "px";
    m.style.top = p.y + "px";
    m.style.width = p.larghezza + "px";
    m.style.height = p.altezza + "px";
    if (apribile) {
      m.className = "sg-m sg-m-clic";
      m.setAttribute("role", "button");
      m.setAttribute("aria-label", etichettaZona ? etichettaZona(codice, nome) : "Apri i numeri di " + nome);
      const apri = () => { apribile(codice, nome); };
      m.onclick = (ev) => { if (ev && ev.stopPropagation) ev.stopPropagation(); apri(); };
      m.onkeydown = (ev) => {
        const k = ev && ev.key;
        if (k !== "Enter" && k !== " " && k !== "Spacebar") return;
        if (ev.preventDefault) ev.preventDefault();
        apri();
      };
    }
    piano.appendChild(m);
  });

  scatola.appendChild(piano);
  colonna.appendChild(scatola);
  return colonna;
}

/* Il muscolo in piccolo, per la riga dell'elenco: e' lo stesso pezzo della
 * figura, rimpicciolito — l'icona del mockup senza disegnare un'icona nuova. */
export function icona(doc, codice, banda, larghezza) {
  const f = FORME[String(codice == null ? "" : codice).trim()];
  if (!f || !doc) return null;
  const b = FASCE_CORPO.indexOf(banda) === -1 ? "linea" : banda;
  const img = doc.createElement("img");
  img.className = "sg-ic " + b;
  img.src = filePezzo(f.vista, f.nome, b);
  img.alt = "";
  img.setAttribute("aria-hidden", "true");
  if (Number(larghezza) > 0) img.style.width = Number(larghezza) + "px";
  return img;
}

/* Le due figure con la legenda: quello che il mockup mette a destra.
 * `bande` e' { S: "sopra", G: "sotto" } — chi non c'e' non ha una fascia, e la
 * sua riga nell'elenco resta il modo per aprirlo. */
export function sagoma(doc, accesi, opzioni) {
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const larghezza = Number.isFinite(Number(o.larghezza)) && Number(o.larghezza) > 0
    ? Number(o.larghezza) : 132;
  const tela = n(doc, "div", "sg");
  if (o.classe) tela.className += " " + o.classe;

  const coppia = n(doc, "div", "sg-coppia");
  /* Le due figure ricevono le stesse opzioni: se il muscolo si clicca su una,
   * si clicca anche sull'altra. */
  const opzioniFigura = { larghezza: larghezza, apribile: o.apribile };
  coppia.appendChild(figura(doc, "fronte", opzioniFigura));
  coppia.appendChild(figura(doc, "retro", opzioniFigura));
  tela.appendChild(coppia);

  const legenda = n(doc, "div", "sg-legenda");
  const voce = (banda, testo) => {
    const v = n(doc, "span", "sg-voce");
    v.setAttribute("data-banda", banda);
    v.appendChild(n(doc, "i", "sg-pallino " + banda));
    v.appendChild(n(doc, "span", "", testo));
    return v;
  };
  legenda.appendChild(voce("sopra", o.testoSopra || "Sopra la media"));
  legenda.appendChild(voce("linea", o.testoLinea || "In linea"));
  legenda.appendChild(voce("sotto", o.testoSotto || "Sotto la media"));
  tela.appendChild(legenda);

  const nota = n(doc, "p", "sg-nota");
  nota.textContent = o.nota || "";
  if (!o.nota) nota.setAttribute("hidden", "");
  tela.appendChild(nota);

  accendi(tela, accesi);
  return tela;
}

/* Accende i distretti: la stessa funzione la usa chi ridisegna la pagina dopo
 * un clic, e chi la disegna la prima volta. */
export function accendi(tela, accesi) {
  if (!tela || !tela.querySelectorAll) return 0;
  const mappa = accesi && typeof accesi === "object" ? accesi : {};
  let quanti = 0;
  tela.querySelectorAll(".sg-m").forEach((m) => {
    const cod = m.getAttribute("data-cod");
    const nome = m.getAttribute("data-nome");
    const vista = m.parentNode.parentNode.getAttribute("data-vista");
    const stato = mappa[cod];
    const cliccabile = m.classList.contains("sg-m-clic");
    if (!stato || FASCE_CORPO.indexOf(stato) === -1) {
      m.classList.remove("on", "sopra", "linea", "sotto");
      m.removeAttribute("src");
      /* Un muscolo spento non sta nella pagina: non deve stare nemmeno nel
       * giro del Tab (Tab + Invio vale solo dove c'e' qualcosa da aprire), e
       * non e' nemmeno un tasto per il lettore di schermo (passo 127: una zona
       * spenta non deve diventare un bottone finto). */
      if (cliccabile) {
        m.removeAttribute("tabindex");
        m.removeAttribute("role");
        m.setAttribute("aria-hidden", "true");
      }
      return;
    }
    const src = filePezzo(vista, nome, stato);
    if (m.getAttribute("src") !== src) m.setAttribute("src", src);
    m.classList.add("on", stato);
    if (cliccabile) {
      m.setAttribute("tabindex", "0");
      m.setAttribute("role", "button");
      m.setAttribute("aria-hidden", "false");
    }
    quanti += 1;
  });
  return quanti;
}

/* Che distretti la figura sa accendere, in fila: lo usano le pagine per dire
 * «la figura accende questi» senza tenere una copia della mappa. */
export function distrettiConForma() {
  return Object.keys(FORME);
}

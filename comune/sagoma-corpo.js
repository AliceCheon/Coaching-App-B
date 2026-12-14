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
 * La mappa qui sotto non e' il conto: dice solo quale distretto ha una forma
 * nel disegno. Chi non ce l'ha (femorali, tricipiti, addominali, bicipiti,
 * adduttori) resta spento, e la pagina lo dice invece di accendere il muscolo
 * sbagliato.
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
      quadricipiti: { x: 53, y: 222, larghezza: 91, altezza: 118 }
    }
  },
  retro: {
    larghezza: 197, altezza: 469,
    distretti: {
      "centro schiena": { x: 93, y: 77, larghezza: 16, altezza: 111 },
      dorsali: { x: 43, y: 79, larghezza: 114, altezza: 97 },
      glutei: { x: 66, y: 195, larghezza: 68, altezza: 42 },
      polpacci: { x: 56, y: 308, larghezza: 88, altezza: 101 }
    }
  }
};

/* Il distretto dell'app che ha una forma sul disegno, e su quale vista. */
export const FORME = {
  P: { vista: "fronte", nome: "pettorali" },
  S: { vista: "fronte", nome: "spalle" },
  Q: { vista: "fronte", nome: "quadricipiti" },
  D: { vista: "retro", nome: "dorsali" },
  CS: { vista: "retro", nome: "centro schiena" },
  G: { vista: "retro", nome: "glutei" },
  Z: { vista: "retro", nome: "polpacci" }
};

/* I distretti che il disegno non sa accendere. Chi disegna la pagina lo dice
 * a parole: qui c'e' l'elenco, non un muscolo acceso a caso. */
export const SENZA_FORMA = ["E", "B", "T", "A"];

export function haForma(codice) {
  return Object.prototype.hasOwnProperty.call(FORME, String(codice || "").trim());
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
  colonna.appendChild(n(doc, "span", "sg-vista", etichettaVista(vista)));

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
   * nell'elenco fa lo stesso lavoro. */
  const apribile = typeof o.apribile === "function" ? o.apribile : null;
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
      m.setAttribute("aria-label", "Apri i numeri di " + nome);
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
export function icona(doc, codice, stato, larghezza) {
  const f = FORME[String(codice == null ? "" : codice).trim()];
  if (!f || !doc) return null;
  const img = doc.createElement("img");
  img.className = "sg-ic" + (stato === "cand" ? " cand" : "");
  img.src = filePezzo(f.vista, f.nome, stato === "cand" ? "cand" : "fuoco");
  img.alt = "";
  img.setAttribute("aria-hidden", "true");
  if (Number(larghezza) > 0) img.style.width = Number(larghezza) + "px";
  return img;
}

/* Le due figure con la legenda: quello che il mockup mette a destra.
 * `accesi` e' { S: "fuoco", G: "cand" } — chi non c'e' resta spento. */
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
  const voce = (stato, testo) => {
    const v = n(doc, "span", "sg-voce");
    const p = n(doc, "i", "sg-pallino " + stato);
    v.appendChild(p);
    v.appendChild(n(doc, "span", "", testo));
    return v;
  };
  legenda.appendChild(voce("fuoco", o.testoFuoco || "Sopra la media"));
  legenda.appendChild(voce("cand", o.testoCand || "Sotto la media"));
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
    if (!stato || (stato !== "fuoco" && stato !== "cand")) {
      m.classList.remove("on", "fuoco", "cand");
      m.removeAttribute("src");
      /* Un muscolo spento non sta nella pagina: non deve stare nemmeno nel
       * giro del Tab (Tab + Invio vale solo dove c'e' qualcosa da aprire). */
      if (cliccabile) {
        m.removeAttribute("tabindex");
        m.setAttribute("aria-hidden", "true");
      }
      return;
    }
    const src = filePezzo(vista, nome, stato);
    if (m.getAttribute("src") !== src) m.setAttribute("src", src);
    m.classList.add("on", stato);
    if (cliccabile) {
      m.setAttribute("tabindex", "0");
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

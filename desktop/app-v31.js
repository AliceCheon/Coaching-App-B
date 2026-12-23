/* Barbell Diva B — passo 3a: Programma attivo con i dati veri, in sola lettura.
 * Passo 3b: striscia in alto per pagina, ripulita dal markup, e guardia sulla Fase.
 *
 * Il file index.html è il v31: qui si collegano solo queste cose, nient'altro.
 *  1. il login Google, con la card di accesso (solo quando non c'è sessione);
 *  2. la lettura una tantum di documento radice, sedute, programmi e schede,
 *     con i moduli che già esistono in comune/ (niente riscritture);
 *  3. il render del Programma attivo dentro #programma-attivo, con i
 *     controlli che scrivono spenti (la vista li mostra ma non li attiva);
 *  4. il nastro in alto aggiornato al cambio pagina (nel file è scritto fisso
 *     per la Dashboard) e ripulito dal markup che il v31 stampa come testo;
 *  5. la Fase: se il campo del documento ripete il nome del programma, non è
 *     una fase — resta a «non registrato» invece di mostrare un valore sbagliato.
 *
 * Dove un dato non c'è: "non registrato". Mai inventato.
 */

import { inizializzaAppB, authDi, firestoreDi, persistenzaLocale } from "../comune/firebase-client.js";
import { righePerSettimana, scegliScheda } from "../comune/prescrizione-giorno.js?v=b2.59-passo128-audit-dashboard-20261223";
import { nomePulito } from "../comune/nome-pulito.js";
import { testoNastro } from "../comune/nastro-b.js";
import { conteggioCatalogoB } from "../comune/catalogo-esercizi-b.js";
import { entraConGoogle, ascoltaStato, esci, utenteGoogleValido, motivoAccessoPc } from "../comune/accesso.js";
import { promemoriaAccesso, ricordaAccesso, dimenticaAccesso, testoEntra, testoNota, testoSpiegazione } from "../comune/promemoria-accesso.js";
import { programmaAttivo } from "../comune/lettura-dati.js";
import { leggiZonaBCompleta } from "../comune/lettura-b.js?v=b2.59-passo128-audit-dashboard-20261223";
import { leggiZonaB, leggiFotografia, scriviVoceRegistro, senzaUndefined, leggiScheletriB, leggiScheletroB, salvaScheletroConVersione, eliminaScheletroB } from "../comune/scritture-b.js";
import { creaEditorSchede } from "../comune/editor-schede-b.js";
import { elencoVecchie, unisciSenzaDoppioni } from "../comune/progressioni-libreria-b.js";
import { ultimaAnnullabile } from "../comune/modifiche-b.js";
import { riepilogoProgramma, schedePerProgramma, profiloProgramma } from "../comune/programma.js?v=b2.59-passo128-audit-dashboard-20261223";
import { schedePerPubblicazione } from "../comune/prescrizione-giorno.js?v=b2.59-passo128-audit-dashboard-20261223";
import { riepilogoSettimana } from "../comune/pianificazione-settimana.js";
import { renderPianificazione } from "../comune/vista-pianificazione.js";
import { elencoScheletri, salvaScheletroCostruito } from "../comune/scheletri.js";
import { montaPaginaScheletri } from "../comune/vista-scheletri-pagina.js";
import { programmaDaScheletro, scriviProgrammaNuovo } from "../comune/nuovo-programma-b.js";
import { renderProgramma } from "../comune/vista-programma.js";
import { montaPaginaProgressioni } from "../comune/vista-progressioni-pagina.js";
import { CATALOGO_ESERCIZI_B } from "../comune/catalogo-esercizi-b.js";

/* Passo 33 — il catalogo vivo per gli script non-modulo della pagina */
if (typeof window !== "undefined" && window) window.BD_CATALOGO = CATALOGO_ESERCIZI_B;
import { collegaPiano } from "../comune/piano-vivo.js";
import { pianiDalleSchede } from "../comune/piano-scheda.js";
import { chiedeRilettura } from "../comune/ridisegno-b.js";
import { renderVolume } from "../comune/vista-volume.js";
import { renderProgressioni } from "../comune/vista-progressioni.js";
import { renderSpecializzazione } from "../comune/vista-specializzazione.js";
import { elencoArchivio, renderArchivio } from "../comune/vista-archivio.js";
import { esportaProgramma, esportaArchivio } from "../comune/esporta-esercizi-b.js";
import { apriConsultabile } from "../comune/vista-programma-consultabile.js";
import { pianoCopiaProgramma, scriviProgrammaCopiato } from "../comune/salva-come-programma.js";
import { seduteLogbook } from "../comune/logbook.js";
import { avviaSeduteTelefono, conTelefono, leSedute as seduteTelefonoLette, pittaPillole as pilloleTelefono, ripetiConTelefono } from "./sedute-telefono-pc.js";
import { renderCurvaForza } from "../comune/vista-curva-forza.js";
import { datiCurve } from "../comune/curve-forza-dati.js";
import { caricoSettimana, trendDistretti, pittaCarico, pittaTrend, pittaSonnoPassi, pittaDistrettiSpecializzazione } from "../comune/vista-dashboard-dati.js";
import { schermateDaDocumenti } from "../comune/checkin-telefono.js";
import { risolutoreDistretti } from "../comune/curve-forza-dati.js";
import { collegaMonitorPeso } from "../comune/vista-monitor-peso.js";
import { collegaMisure } from "../comune/vista-misure.js";
import { collegaMonitorAnnuale } from "../comune/vista-monitor-annuale.js";
import { collegaDatabaseEsercizi } from "../comune/vista-database-esercizi.js";
import { montaEditorCatalogo, pubblicaCatalogo, leggiEserciziCustom, documentoConEsercizi } from "../comune/esercizi-custom-b.js";
import { contaUsi } from "../comune/doppioni-b.js";
import { normalizzaNome } from "../comune/riconoscimento-esercizio.js";
import { leggiCatalogoEsercizi, salvaCatalogoEserciziConVersione } from "../comune/scritture-b.js";
import { applicaEsclusioni } from "../comune/esclusioni.js";
import { riempiRischioDaZonaBSicuro } from "../comune/vista-reds.js";
import { riconosciArticolazioni, dichiarazioneDalRegistro } from "../comune/anamnesi-b.js";
import { creaPonteAnamnesi } from "../comune/anamnesi-viva.js";
import { montaCampoAnamnesi } from "../comune/vista-anamnesi.js";
import { annodaGuideVive } from "../comune/guide-vive.js";
import { montaAnagrafica, mostraAnagrafica, anagraficaDalRegistro, versioneDi, voceAnagrafica, aggiornaBannerCognome, nomeAtleta, mostraNomeAtleta } from "../comune/anagrafica-b.js";
import { montaImpostazioni, mostraVersione } from "../comune/impostazioni-b.js";
import { montaQuaderno, mostraQuaderno, quadernoDalRegistro, voceQuaderno, CAMPI_QUADERNO, risolviAnamnesi } from "../comune/quaderno-b.js";
import { aggiornaProfiloCalcoli } from "../comune/vista-dati-cliente.js";
import { pitturaCiambella } from "../comune/ciambella-volume.js";

/* v2.15 — sedute telefono (Google+vecchio codice) entrano anche nella
 * pubblicazione Logbook/storico, dedupe giorno+scheda. */
function unisciSedutePubblicazione(base) {
  const out=Array.isArray(base)?base.slice():[]; const viste=Object.create(null);
  const chiave=(x)=>{const c=x&&x.dati?(x.dati.session||x.dati):x;const d=String((c&&(c.data||c.date||c.dateInput||c.d||c.giorno))||"");const iso=/^(\d{4})-(\d{2})-(\d{2})/.exec(d);const it=/^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(d);const g=iso?iso[1]+"-"+iso[2]+"-"+iso[3]:(it?it[3]+"-"+String(it[2]).padStart(2,"0")+"-"+String(it[1]).padStart(2,"0"):"");const codice=String((c&&(c.sessionCode||c.codice||c.sc||c.scheda))||"").replace(/^scheda\s+/i,"").toUpperCase();return g&&codice?g+"|"+codice:"";};
  const ricchezza=(x)=>{const c=x&&x.dati?(x.dati.session||x.dati):x;const ex=(c&&(c.exercises||c.esercizi||c.ex))||[];let serie=0,note=0;ex.forEach(e=>{if(e&&(e.nota||e.note))note++;serie+=((e&&(e.sets||e.serie||e.cs))||[]).length;});return [ex.length,serie,note];};
  out.forEach((x,i)=>{const k=chiave(x);if(k&&viste[k]==null)viste[k]=i;});
  try{(seduteTelefonoLette()||[]).forEach(x=>{const k=chiave(x);if(!k){out.push(x);return;}if(viste[k]==null){viste[k]=out.length;out.push(x);return;}const i=viste[k],rt=ricchezza(x),rb=ricchezza(out[i]);let migliore=false;for(let j=0;j<rt.length;j++){if(rt[j]!==rb[j]){migliore=rt[j]>rb[j];break;}}if(migliore)out[i]=x;});}catch(e){}
  return out;
}

/* PASSO 14d — l'esito della dichiarazione sopravvive ai ridisegni: se no,
 * «Salvato alle 15:04» sparirebbe al primo giro di pagina. */
let esitoAnamnesi = null;
let tokenAnamnesi = 0;
/* PASSO 27 — l'anagrafica ricorda cosa è già stato scritto in questa sessione:
 * le versioni avanzano senza dover rileggere il registro a ogni clic. */
const statoAnagrafica = Object.create(null);
const contatoriAnagrafica = Object.create(null);
/* PASSO 29 — il quaderno ricorda i valori scritti in questa sessione. */
const statoQuaderno = Object.create(null);
const contatoriQuaderno = Object.create(null);
/* PASSO 29 — l'ultimo registro letto: il quaderno lo usa per mostrare i testi
 * già scritti senza rileggere il cloud a ogni disegno. */
let registroLetto = [];
/* Dati cliente, scelta Alice 23/12: telefono e PC uniti, mai coperti in
 * silenzio. Il lettore del telefono pubblica BD_TELEFONO; qui si unisce
 * col registro PC con la regola «vince il più recente, origine visibile». */
function datiTelefono() {
  const w = typeof window !== "undefined" ? window : null;
  return w && w.BD_TELEFONO && typeof w.BD_TELEFONO === "object" ? w.BD_TELEFONO : null;
}
function anamnesiTelefono() {
  const t = datiTelefono();
  return t && t.anamnesiTelefono ? t.anamnesiTelefono : null;
}
/* «Patologie o infortuni»: PC (registro) e telefono (risposta patologie)
 * sono la stessa verità; vince la più recente. Editare dal PC scrive una
 * voce nuova nel registro, che da lì in poi è la più recente. */
function patologieUnita(dichiarazionePc) {
  const pc = dichiarazionePc && typeof dichiarazionePc === "object" ? dichiarazionePc : { presente: false, testo: "", aggiornato: "" };
  if (pc.errore) return pc;
  const tel = anamnesiTelefono();
  const testoTel = tel && tel.risposte ? String(tel.risposte.patologie || "").trim() : "";
  if (!testoTel) return pc;
  const dataTel = String(tel.data || "");
  const dataPc = String(pc.aggiornato || "");
  if (pc.presente && dataPc >= dataTel) return pc;
  return { presente: true, testo: testoTel, aggiornato: dataTel, versione: pc.versione || 0, origine: "telefono" };
}
/* Le articolazioni dichiarate, da TUTTI i dolori: patologie unite +
 * limitazioni del telefono. Alimentano Carico articolazioni, RED-S/Stress
 * e il consiglio Diva: un posto solo, non due verità separate. */
function articolazioniUnite(dichiarazionePc) {
  const unita = patologieUnita(dichiarazionePc);
  const testi = [unita && unita.testo ? unita.testo : ""];
  const t = datiTelefono();
  const lim = t && t.limitazioni ? t.limitazioni : null;
  if (lim) {
    (Array.isArray(lim.distretti) ? lim.distretti : []).forEach((d) => testi.push(String(d || "")));
    (Array.isArray(lim.voci) ? lim.voci : []).forEach((d) => testi.push(String(d || "")));
    if (lim.nota) testi.push(String(lim.nota));
  }
  const tel = anamnesiTelefono();
  if (tel && tel.risposte && tel.risposte.patologie) testi.push(String(tel.risposte.patologie));
  return riconosciArticolazioni(testi.join(". ")).articolazioni;
}
function doloriTelefonoElenco() {
  const t = datiTelefono();
  const lim = t && t.limitazioni ? t.limitazioni : null;
  if (!lim) return [];
  const voci = [];
  (Array.isArray(lim.distretti) ? lim.distretti : []).forEach((d) => { if (d) voci.push(String(d)); });
  (Array.isArray(lim.voci) ? lim.voci : []).forEach((d) => { if (d) voci.push(String(d)); });
  return voci;
}
/* PASSO 19 — l'account in uso, per il banner del cognome. Lo conosce la
 * callback dell'accesso (dentro avvia), ma il montaggio dei tasti vive fuori:
 * questa è la sua copia, aggiornata a ogni cambio di sessione. */
let utenteInUso = null;
/* PASSO 19 — il banner del cognome si accende solo DOPO che il registro è
 * stato letto: prima non si sa se il cognome c'è già, e mostrarlo per poi
 * ritirarlo sarebbe una bugia a schermo. */
let anagraficaLetta = false;

/* ---------- il foglio di stile di B --------------------------------------
 * Il file index.html e' il v31 e porta dentro di se' una copia vecchia delle
 * regole di B (tabella compresa). Il foglio vero e' comune/dashboard-b.css: lo
 * si carica qui, per ultimo nel body, cosi' le misure della tabella e le celle
 * di Rec e TUT sono quelle del foglio che si mantiene, non quelle della copia.
 */
function caricaFoglioB(doc, base) {
  if (!doc || !doc.body || doc.getElementById("foglio-b")) return;
  const l = doc.createElement("link");
  l.id = "foglio-b";
  l.rel = "stylesheet";
  /* Passo 26 — anche il foglio porta la build nella URL: come i moduli, non
   * deve arrivare dalla cache la versione di ieri. */
  const versione = doc.defaultView && doc.defaultView.BD_B && doc.defaultView.BD_B.build
    ? "?v=" + encodeURIComponent(String(doc.defaultView.BD_B.build)) : "";
  l.href = new URL("../comune/dashboard-b.css", base || import.meta.url).href + versione;
  doc.body.appendChild(l);
}
if (typeof document !== "undefined") caricaFoglioB(document);

/* ---------- PASSO 23 — le tre cose che erano scritte a mano ----------
 *
 * 1. La settimana del blocco: UNA funzione (comune/settimana-blocco.js) per
 *    Dashboard, Overview e Pianificazione. Qui la chiamata, con i valori del
 *    programma letto; se i dati mancano, `etichetta` è la stessa frase in
 *    tutte e tre le pagine e porta il perché.
 * 2. Il nastro: gli esercizi sono quelli del programma aperto (il conto della
 *    carta), non il costruttore d'esempio del v31.
 * 3. La riga «Versione» di Impostazioni: build vera, schede ed esercizi contati
 *    dai dati (comune/impostazioni-b.js).
 */
function settimanaCorrente(rp, attivo, oggi) {
  const modulo = typeof globalThis !== "undefined" ? globalThis.BDSettimana : null;
  if (!modulo || typeof modulo.settimanaDelBlocco !== "function") {
    return {
      numero: null, totale: rp && rp.profilo ? rp.profilo.durata : null,
      motivo: "manca il modulo della settimana",
      etichetta: "settimana non registrata: manca il modulo della settimana"
    };
  }
  return modulo.settimanaDelBlocco({
    programmaPresente: Boolean(attivo && attivo.programma),
    inizio: rp && rp.profilo ? rp.profilo.inizio : "",
    durata: rp && rp.profilo ? rp.profilo.durata : null,
    oggi: oggi || new Date()
  });
}

/* La testata della Dashboard: nome del programma e settimana del blocco.
 * Prima erano «Intensità ottobre-dicembre» e «settimana 1 di 8», scritti nel
 * file del v31. */
function aggiornaTestataDashboard(doc, rp, settimana, attivo) {
  const nome = doc.getElementById("ck-programma-nome");
  if (nome) nome.textContent = attivo && attivo.programma && rp.profilo.presente
    ? nomePulito(rp.profilo.nome)
    : "nessun programma letto";
  const sett = doc.getElementById("ck-settimana");
  if (sett) sett.textContent = settimana && settimana.etichetta ? settimana.etichetta : "settimana non registrata: motivo non registrato";
}

/* Il pezzo destro del nastro: esercizi del programma letto + ultima seduta del
 * logbook. Se il programma non c'è, lo dice. */
function aggiornaNastroEsercizi(doc, rp, sedute, programmaPresente) {
  const fr = doc.getElementById("fr-nastro");
  if (!fr) return;
  const ultima = Array.isArray(sedute) && sedute[0] && sedute[0].d ? String(sedute[0].d) : "";
  fr.textContent = testoNastro({
    programmaPresente: Boolean(programmaPresente),
    esercizi: rp && rp.esercizi != null ? rp.esercizi : null,
    ultima: ultima
  });
}

/* Passo 18 — la memoria del dispositivo, provata davvero: se il browser la
 * nega (finestra privata, storage bloccato) resta null e la carta lo dice,
 * invece di promettere un ricordo che non c'è. */
function memoriaDispositivo(win) {
  try {
    const m = win && win.localStorage;
    if (!m) return null;
    const prova = "bd-b.v1.prova-di-scrittura";
    m.setItem(prova, "1");
    m.removeItem(prova);
    return m;
  } catch (e) {
    return null;
  }
}

/* L'uscita esplicita: la sessione se ne va, e con lei l'email ricordata.
 * Il tasto vive in Impostazioni, accanto alla riga che dice chi sei entrata. */
function montaEsci(doc, auth, memoria, prefisso) {
  const riga = doc.getElementById("st-sync-firebase");
  const card = riga && riga.closest ? riga.closest(".st-card") : null;
  const act = card ? card.querySelector(".st-act") : null;
  if (!act || doc.getElementById("st-esci")) return;
  const tasto = doc.createElement("button");
  tasto.id = "st-esci";
  tasto.type = "button";
  tasto.textContent = "Esci da questo dispositivo";
  tasto.title = "Chiude la sessione e toglie l'email ricordata: il prossimo accesso lo chiederà";
  tasto.addEventListener("click", async () => {
    tasto.disabled = true;
    tasto.textContent = "esco…";
    try {
      await esci(auth);
      dimenticaAccesso(memoria, prefisso);
      /* La carta la mostra onAuthStateChanged (utente null): qui si aggiorna
       * solo il tasto, che resta a dire cosa è successo. */
      tasto.textContent = "uscito · l'accesso lo chiederò";
    } catch (e) {
      tasto.disabled = false;
      tasto.textContent = "non sono riuscita a uscire · riprova";
    }
  });
  act.appendChild(tasto);
}

/* La card di accesso: compare SOLO quando l'SDK dice che la sessione non c'è.
 *
 * Passo 18 — prima nasceva visibile e a ogni apertura si vedeva il tasto
 * «Entra con Google» finché Firebase non rispondeva: la pagina sembrava
 * chiedere il login anche a chi era già dentro. Ora nasce spenta; la mostra
 * chi sa che la sessione manca (`mostra`), o chi aspetta da troppo (`lento`).
 * L'aspetto usa i gettoni del v31 (le stesse variabili CSS). */
function montaCartaAccesso(doc) {
  const velo = doc.createElement("div");
  velo.id = "veloAccesso31";
  velo.setAttribute("style", "position:fixed;inset:0;z-index:99990;display:none;align-items:center;justify-content:center;background:var(--bg,#101018)");
  const carta = doc.createElement("div");
  carta.setAttribute("style", "background:var(--card,#181822);border:1px solid var(--line,#2a2a38);border-radius:22px;padding:30px 32px;max-width:340px;text-align:center;color:var(--text,#eee);box-shadow:0 18px 50px rgba(0,0,0,.45)");
  const titolo = doc.createElement("div");
  titolo.setAttribute("style", "font-size:19px;font-weight:800;letter-spacing:.02em;margin-bottom:6px");
  titolo.textContent = "Barbell Diva B";
  const sottotitolo = doc.createElement("div");
  sottotitolo.setAttribute("style", "font-size:12px;opacity:.7;margin-bottom:22px");
  sottotitolo.textContent = "i tuoi dati, sul tuo account";
  const bottone = doc.createElement("button");
  bottone.type = "button";
  bottone.textContent = "Entra con Google";
  bottone.setAttribute("style", "font:700 14px/1 inherit;font-family:inherit;color:var(--text,#eee);background:var(--card-2,#20202c);border:1px solid var(--lav,#8b8bf5);border-radius:12px;padding:12px 22px;cursor:pointer");
  const nota = doc.createElement("div");
  nota.setAttribute("style", "font-size:11px;opacity:.6;margin-top:14px;line-height:1.5");
  nota.textContent = "l'accesso resta su questo dispositivo";
  /* «Non sei tu?»: c'è solo quando sappiamo chi è l'ultima entrata. Toglie il
   * promemoria (l'email), non la sessione: qui non c'è sessione aperta. */
  const cambia = doc.createElement("button");
  cambia.type = "button";
  cambia.textContent = "Non sei tu? Usa un altro account";
  cambia.setAttribute("style", "font:600 11px/1 inherit;font-family:inherit;color:var(--lav,#8b8bf5);background:none;border:0;padding:10px 0 0;cursor:pointer;text-decoration:underline;display:none");
  const lento = doc.createElement("div");
  lento.setAttribute("style", "font-size:11px;opacity:.55;margin-top:10px;display:none");
  lento.textContent = "sto controllando l'accesso: se non compare, controlla la rete";
  const errore = doc.createElement("div");
  errore.setAttribute("style", "font-size:12px;color:var(--pink,#f06292);margin-top:12px;display:none;line-height:1.5");
  carta.appendChild(titolo);
  carta.appendChild(sottotitolo);
  carta.appendChild(bottone);
  carta.appendChild(cambia);
  carta.appendChild(nota);
  carta.appendChild(lento);
  carta.appendChild(errore);
  velo.appendChild(carta);
  doc.body.appendChild(velo);
  return {
    velo,
    bottone,
    cambia,
    /* La carta d'accesso vera: chi è l'ultima entrata, e cosa fa la pagina. */
    mostra(fatti) {
      const f = fatti || {};
      const p = f.promemoria || null;
      bottone.style.display = "";
      bottone.textContent = testoEntra(p);
      cambia.style.display = p ? "inline" : "none";
      nota.textContent = testoNota({ memoria: f.memoria !== false, persistenza: f.persistenza, promemoria: p });
      lento.style.display = f.lento ? "block" : "none";
      /* Fase 1: se la sessione c'è ma non è un account Google (es. quella
       * anonima del telefono), la carta dice perché chiede l'accesso. */
      errore.textContent = f.motivo ? String(f.motivo) : "";
      errore.style.display = f.motivo ? "block" : "none";
      velo.style.display = "flex";
    },
    /* Errore di lettura: la sessione c'è, quindi il tasto d'accesso qui
     * sarebbe una bugia. Resta il messaggio e come uscirne. */
    mostraErrore(messaggio) {
      bottone.style.display = "none";
      cambia.style.display = "none";
      lento.style.display = "none";
      nota.textContent = "ricarica la pagina; se resta così, la lettura dal cloud non è passata";
      this.segnala(messaggio);
      velo.style.display = "flex";
    },
    nascondi() {
      velo.style.display = "none";
    },
    segnala(messaggio) {
      errore.textContent = messaggio;
      errore.style.display = "block";
    }
  };
}

/* ---------- il nastro in alto (la striscia) ----------
 * Nel file il nastro è scritto fisso per la Dashboard («Dashboard /
 * readiness, carico, questionari…») e nessun codice del v31 lo aggiorna al
 * cambio pagina; il pezzo destro (#fr-nastro) viene scritto con textContent
 * su una stringa che contiene un tag, e il browser lo stampa come testo.
 * Il vecchio B teneva il nastro con il suo app.js, per pagina: qui si rifà
 * quello. Il titolo è il testo della voce di menu del v31 (quella stessa che
 * la voce di menu mostra); il sottotitolo per le pagine previste è il testo
 * che usava il vecchio B; per le altre pagine il sottotitolo della Dashboard
 * sparisce invece di restare appiccicato. Nessun testo inventato. */
const SOTTOTITOLI_NASTRO = {
  "overview-atleta": "overview atleta · conti sulle sedute lette",
  "pianificazione": "pianificazione · il calendario che i logbook dimostrano",
  "programma-1": "programma attivo · il documento del programma e i logbook",
  "archivio": "archivio programmi · la stessa scheda, aperta per scelta"
};

function aggiornaStriscia(doc, id) {
  const nastro = doc.querySelector(".nastro");
  if (!nastro) return;
  const titolo = nastro.querySelector("b");
  const sotto = nastro.querySelector("span:not([class])");
  if (id === "dashboard") {
    if (titolo) titolo.textContent = "Dashboard";
    if (sotto) { sotto.textContent = "readiness, carico, questionari, quadro atleta"; sotto.style.display = ""; }
    return;
  }
  const voce = doc.querySelector('.voce[data-vista="' + id + '"] .tx');
  if (titolo && voce) {
    const prima = voce.childNodes[0] && voce.childNodes[0].textContent ? voce.childNodes[0].textContent : voce.textContent;
    titolo.textContent = String(prima).trim();
  }
  if (sotto) {
    const s = SOTTOTITOLI_NASTRO[id];
    if (s) { sotto.textContent = s; sotto.style.display = ""; }
    else { sotto.textContent = ""; sotto.style.display = "none"; }
  }
}

/* Il pezzo destro del nastro: il v31 lo scrive con textContent su una stringa
 * che contiene un tag <span>; qui si toglie solo il markup, il contenuto
 * (conteggio esercizi e ultima seduta, o il puntino) resta quello calcolato
 * dal v31. */
function ripulisciNastroDestro(doc) {
  const fr = doc.getElementById("fr-nastro");
  if (!fr) return;
  const t = fr.textContent;
  if (t.indexOf('<span data-lb-kpi="ultima">') === -1) return;
  fr.textContent = t.replace('<span data-lb-kpi="ultima">', "").replace("</span>", "");
}

/* Passo 3c — i filtri del Logbook: accesi dove il campo vero c'è, spenti con
 * «non registrato» dove non c'è; la dichiarazione finisce nella carta. */
function notaLogbook(doc, lb) {
  const d = lb.dichiarazioni || {};
  const righe = [];
  const fprog = doc.getElementById("lb-fprog");
  if (fprog) {
    if (d.conProgramma > 0) {
      righe.push("Programma: derivato dal codice della scheda, e solo quando quel codice appartiene a un programma solo (" + d.conProgramma + " sedute su " + d.tenute + "); per le altre " + d.senzaProgramma + " il codice manca o ricorre in più programmi e restano \u00ab\u2014\u00bb");
    } else {
      fprog.disabled = true;
      const o0 = fprog.options && fprog.options[0];
      if (o0) o0.textContent = "Programma: non registrato";
      righe.push("Programma: non registrato \u2014 le sedute non portano il programma e il codice della scheda ricorre in più programmi: attribuirlo sarebbe inventare");
    }
  }
  const fmostra = doc.getElementById("lb-fmostra");
  if (fmostra) {
    if (d.haStato) {
      righe.push("Stato: acceso sul campo vero (" + (d.statiValori || []).join(", ") + ")");
    } else {
      fmostra.disabled = true;
      const o0 = fmostra.options && fmostra.options[0];
      if (o0) o0.textContent = "Stato: non registrato";
      righe.push("Stato: non registrato \u2014 le sedute lette non portano né status né done");
    }
  }
  const ffonte = doc.getElementById("lb-ffonte");
  if (ffonte) {
    if (d.haFonte) {
      righe.push("Provenienza: acceso sul campo source (" + (d.fontiValori || []).join(", ") + "); le altre voci del tendine del v31 restano ma non trovano sedute");
    } else {
      ffonte.disabled = true;
      const o0 = ffonte.options && ffonte.options[0];
      if (o0) o0.textContent = "Fonte: non registrato";
      righe.push("Provenienza: non registrato \u2014 le sedute lette non portano source");
    }
  }
  if (d.conJournal === 0) righe.push("Journal: non collegato \u2014 il diario non è nella sottoraccolta sedute letta da B");
  righe.push("Esclusi: " + (d.escluseDaAlice || 0) + (d.escluseDaAlice === 1 ? " seduta" : " sedute") + " escluse da Alice, lette dalla sottoraccolta esclusioni di B: la seduta resta in A, sparisce solo qui");
  if (d.doppioniContenuto) righe.push("Contenuto doppio: " + d.doppioniContenuto + (d.doppioniContenuto === 1 ? " seduta" : " sedute") + " con la stessa data, la stessa scheda e gli stessi esercizi di un\u0027altra: A ne mostra una sola (r.3948), B fa lo stesso. Assorbita: " + (d.assorbite || []).map(function (x) { return (x.id || "senza id") + (x.data ? " del " + x.data : "") + (x.tenuta ? " \u2192 tenuta " + x.tenuta : ""); }).join("; "));
  const info = d.documenti != null && (d.senzaId || d.duplicati) ? " Letti " + d.tenute + " documenti validi su " + d.documenti + " (" + d.senzaId + " senza id, " + d.duplicati + " doppioni): come A, gli scartati non contano." : "";
  /* PASSO 23 — la nota era un verbale da sviluppatori («Passo 3c», «il seme di
   * esempio del v31 ne aveva 120», «la sottoraccolta sedute»). Adesso è una
   * frase per chi legge: quante sedute ci sono davvero, e cosa non è
   * collegato. I tendini dei filtri restano spiegati dal loro testo, non da
   * questa riga. */
  const nota = doc.getElementById("lb-nota-b");
  if (nota) {
    const quante = Number(d.tenute) || 0;
    let frase = quante + (quante === 1 ? " seduta letta dal logbook" : " sedute lette dal logbook");
    const escluse = Number(d.escluseDaAlice) || 0;
    if (escluse) frase += "; " + escluse + (escluse === 1 ? " esclusa da te, resta in A" : " escluse da te, restano in A");
    if (d.conJournal === 0) frase += "; il diario non è collegato";
    nota.textContent = frase + ".";
    nota.hidden = false;
  }
}

/* La zona B vuota o incompleta si dice a parole, nei tre posti che mostrano
 * programmi, archivio e sedute. Il Logbook viene azzerato davvero (non
 * lasciato al seme di esempio del v31): un numero inventato sarebbe peggio di
 * un numero assente. L'aspetto delle schermate non cambia: questo riquadro si
 * vede solo quando non c'e' niente da mostrare. */
/* Passo 9 — la riga di stato delle modifiche. Sta FUORI dal contenitore del
 * Programma, cosi' il ridisegno della tabella non la cancella: l'avviso resta
 * leggibile finche' non arriva il successivo. */
let rigaStato = null;

function creaRigaStato(doc) {
  const contenitore = doc.querySelector("#programma-attivo");
  if (!contenitore || !contenitore.parentNode) return null;
  const riga = doc.createElement("div");
  riga.id = "modifica-stato";
  riga.className = "pr-hint";
  riga.hidden = true;
  contenitore.parentNode.insertBefore(riga, contenitore.nextSibling);
  return riga;
}

function segnalaModifica(testo, tono) {
  if (!rigaStato) return;
  rigaStato.textContent = testo || "";
  rigaStato.hidden = !testo;
  rigaStato.setAttribute("data-tono", tono || "");
}

function oraBreve(iso) {
  const d = new Date(String(iso));
  if (Number.isNaN(d.getTime())) return "ora non leggibile";
  return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
}

function kb(byte) {
  const n = Number(byte) || 0;
  return n < 1024 ? n + " B" : Math.round(n / 1024) + " KB";
}

function mostraZonaBIncompleta(doc, win, avviso) {
  const testo = avviso || "La zona B non e' pronta: fai prima la copia.";
  const contenitore = doc.querySelector("#programma-attivo");
  if (contenitore) {
    contenitore.innerHTML = "";
    const carta = doc.createElement("div");
    carta.setAttribute("style", "background:var(--card,#181822);border:1px solid var(--pink,#f06292);border-radius:18px;padding:20px 22px;color:var(--text,#eee);font-size:14px;line-height:1.5");
    carta.textContent = testo;
    contenitore.appendChild(carta);
  }
  const nomeVoce = doc.querySelector("#nomeProgrammaAttivo");
  if (nomeVoce) nomeVoce.textContent = "nessun programma letto";
  const corpoArchivio = doc.getElementById("archivio-corpo");
  if (corpoArchivio) {
    corpoArchivio.innerHTML = "";
    const riga = doc.createElement("tr");
    const cella = doc.createElement("td");
    cella.setAttribute("colspan", "8");
    cella.textContent = testo;
    riga.appendChild(cella);
    corpoArchivio.appendChild(riga);
  }
  if (win && win.BD_LB) {
    win.BD_LB_SEED = { fonte: "zona B non ancora copiata", sedute: [] };
    win.BD_LB._prende(win.BD_LB_SEED);
    win.BD_LB.tutto();
    const ovSed = doc.getElementById("ov-sed");
    if (ovSed && win.BD_LB.chips) ovSed.innerHTML = win.BD_LB.chips();
  }
  const nota = doc.getElementById("lb-nota-b");
  if (nota) { nota.textContent = testo; nota.hidden = false; }
}

/* ---------- Passo 16: il ridisegno automatico --------------------------- */

/* L'impronta dei dati letti. Guarda la STRUTTURA (quali programmi, quali
 * schede con quali esercizi e in che ordine, quante sedute, quante voci nel
 * registro) e non i valori di serie/reps/rec/TUT: quei valori li aggiorna la
 * cella che li scrive, e rileggerli per ridisegnarli era il difetto del passo
 * 15. Due letture con la stessa impronta non toccano la pagina. */
export function improntaDati(pezzi) {
  const p = pezzi || {};
  const datiDi = (d) => (d && d.dati != null ? d.dati : d) || {};
  const programmi = (p.programmi || []).map((d) => {
    const meta = datiDi(d).programMeta || datiDi(d);
    return [String((d && d.id) || meta.id || ""), String(meta.name || ""), String(meta.status || ""),
      String(meta.phase || ""), String(meta.startDate || ""), Number(meta.durationWeeks) || 0].join("|");
  }).sort();
  const schede = (p.schede || []).map((d) => {
    const g = datiDi(d);
    const s = g.sheet || g;
    const esercizi = (s.exercises || []).map((e) => String(e.id || e.exerciseId || e.name || "")).join(",");
    return [String((d && d.id) || g.id || ""), String(g.programId || ""), String(s.code || ""),
      String(s.name || ""), esercizi].join("|");
  }).sort();
  const sedute = (p.sedute || []).map((s) => {
    const g = s || {};
    const sessione = g.session || g;
    return [String(g.id || sessione.id || ""), String(sessione.dateInput || sessione.date || ""),
      String(sessione.sessionCode || ""), (sessione.exercises || []).length].join("|");
  }).sort();
  const esclusioni = (p.esclusioni || []).map((e) => String((e && (e.id || e.sedutaId)) || e || "")).sort();
  /* Il registro non fa parte della struttura: una voce nuova a ogni scrittura
   * non deve far ridisegnare la pagina (10/11/2026). */
  return JSON.stringify({ programmi, schede, sedute, esclusioni });
}

/* Lo scorrimento: si prende prima di svuotare il contenitore e si rimette
 * dopo. Ogni nodo che scorre si ritrova dal suo percorso di tag e classi (la
 * struttura del ridisegno e' la stessa), non dall'indice, che cambia. */
export function prendiScorrimento(doc, win) {
  const preso = { finestra: Number((win && (win.scrollY || win.pageYOffset)) || 0), elementi: [] };
  const att = doc && doc.querySelector ? doc.querySelector("#programma-attivo") : null;
  if (!att || !att.querySelectorAll) return preso;
  const tutti = att.querySelectorAll("*");
  for (let i = 0; i < tutti.length; i += 1) {
    const el = tutti[i];
    if (el && el.scrollTop) preso.elementi.push({ percorso: percorsoNodo(att, el), cima: el.scrollTop });
  }
  return preso;
}

function percorsoNodo(radice, el) {
  const pezzi = [];
  let qui = el;
  while (qui && qui !== radice) {
    const tag = qui.tagName ? String(qui.tagName).toLowerCase() : "";
    const classi = qui.getAttribute ? String(qui.getAttribute("class") || "").trim().split(/\s+/).filter(Boolean) : [];
    pezzi.unshift(tag + classi.map((c) => "." + c).join(""));
    qui = qui.parentNode;
  }
  return pezzi.join(">");
}

export function rimettiScorrimento(doc, win, preso) {
  if (!preso) return;
  if (win) win.__bdScorrimentoApp = Date.now();
  if (doc && doc.querySelector && doc.querySelector(".prog-panel:not([data-progp])")) return;
  if (win && typeof win.scrollTo === "function" && preso.finestra) win.scrollTo(0, preso.finestra);
  const att = doc && doc.querySelector ? doc.querySelector("#programma-attivo") : null;
  if (!att || !att.querySelector) return;
  (preso.elementi || []).forEach((v) => {
    let nodo = null;
    try { nodo = v.percorso ? att.querySelector(v.percorso) : null; } catch (e) { nodo = null; }
    if (nodo) nodo.scrollTop = v.cima;
  });
}

/* Passo 24 — il messaggio che Alice ha chiesto per le progressioni, e quello
 * di sempre (salvato alle...) per le celle. Qui e' provato: la pagina lo mostra
 * nella riga di stato. */
export function testoEsito(richiesta, esito) {
  const r = richiesta || {};
  const v = (esito && esito.voce) || {};
  if (r.campo === "progressione") {
    return "progressione «" + (v.nomeProgressione || r.progressione || "") + "» applicata alle 8 settimane · Annulla per annullare";
  }
  if (r.campo === "progressione-scheda") {
    return "progressione «" + (v.nomeProgressione || r.progressione || "") + "» applicata alle 8 settimane di tutte le righe · Annulla per annullare";
  }
  if (r.campo === "sposta-riga") {
    return String(v.dopoTesto || "riga spostata") + " \u00b7 Annulla per rimetterla dov'era";
  }
  if (r.campo === "superserie") {
    return "superserie: " + (v.dopoTesto || "gruppo aggiornato") + " · Annulla per rimetterla";
  }
  if (r.campo === "sostituzione-riga") {
    return "esercizio sostituito: «" + nomePulito((v.prima || {}).nome || "") + "» con «" + nomePulito(v.esercizio || "") + "» · Annulla per rimetterlo";
  }
  if (r.campo === "riga") {
    return "riga tolta · Annulla per rimetterla";
  }
  if (r.campo === "nota-esercizio") {
    return "descr./setup di «" + nomePulito(v.esercizio || "") + "» " + (String((v.dopo == null ? "" : v.dopo)).trim() ? "salvata" : "tolto") +
      " · Annulla per rimettere com'era";
  }
  if (r.campo === "applica-scheletro") {
    return (esito && esito.testo) || "scheletro applicato: righe senza carichi \u00b7 Annulla per rimettere com'era";
  }
  if (r.campo === "elimina-scheletro") {
    return (esito && esito.testo) || "scheletro eliminato dalla raccolta";
  }
  if (r.campo === "salva-scheletro") {
    return (esito && esito.testo) || "scheletro salvato";
  }
  return "salvato alle " + oraBreve(new Date().toISOString()) + " · scheda " + v.codice + " · " + doveVoce(v) + ": " + ((v.dopoTesto || v.dopo) || "vuoto") +
    " · peso radice " + kb((esito.peso || {}).radice) + ", scheda " + kb((esito.peso || {}).scheda);
}

export async function avvia(doc, win) {
  const config = win.BD_B;
  const sdk = win.firebase;
  const carta = montaCartaAccesso(doc);
  ripulisciNastroDestro(doc);
  /* Passo 3c: «Importa backup» e «Dimentica» restano visibili ma spenti:
   * il logbook della coach è in sola lettura. */
  const btnImportaLb = doc.getElementById("lb-importa");
  const btnDimenticaLb = doc.getElementById("lb-dimentica");
  /* Passo 31 — spenti, ma ognuno dice perché: un tasto spento senza motivo
   * è la stessa cosa di un tasto che non funziona. */
  if (btnImportaLb) {
    btnImportaLb.disabled = true;
    btnImportaLb.title = "Il logbook si legge dal cloud: non c'è un backup da importare a mano";
  }
  if (btnDimenticaLb) {
    btnDimenticaLb.disabled = true;
    btnDimenticaLb.title = "Il logbook è in sola lettura: non si cancella da qui";
  }
  const motivoLb = doc.getElementById("lb-fonte");
  if (motivoLb && !String(motivoLb.textContent || "").trim()) {
    motivoLb.textContent = "letto dal cloud · in sola lettura";
  }
  doc.addEventListener("click", (e) => {
    const v = e.target && e.target.closest ? e.target.closest(".voce[data-vista]") : null;
    if (v) aggiornaStriscia(doc, v.getAttribute("data-vista"));
  }, true);
  if (!config || !sdk) {
    carta.mostraErrore("configurazione o SDK mancanti: ricarica la pagina");
    return;
  }
  const app = inizializzaAppB(sdk, config);
  const auth = authDi(app);
  /* Passo 18 — il promemoria dell'ultimo accesso vive qui: la memoria del
   * dispositivo può mancare (finestra privata) e in quel caso lo DICIAMO
   * invece di far finta di ricordare. */
  const memoria = memoriaDispositivo(win);
  const prefisso = config.prefissoChiavi || undefined;
  const persistenza = { esito: null };
  persistenzaLocale(auth, sdk)
    .then(() => { persistenza.esito = "ok"; })
    .catch(() => { persistenza.esito = "rifiutata"; });
  const db = firestoreDi(app);

  const fattiAccesso = (extra) => Object.assign({
    memoria: !!memoria,
    persistenza: persistenza.esito,
    promemoria: promemoriaAccesso(memoria, prefisso)
  }, extra || {});

  carta.bottone.addEventListener("click", async () => {
    try {
      await entraConGoogle(sdk, auth, { mobile: false });
    } catch (e) {
      const perche = testoSpiegazione(fattiAccesso());
      carta.segnala("accesso non riuscito: " + (e && e.code ? e.code : "errore sconosciuto") + (perche ? " · " + perche : ""));
    }
  });
  /* «Non sei tu?»: si toglie solo l'email ricordata, non la sessione (qui non
   * ce n'è una: la carta compare proprio quando manca). */
  carta.cambia.addEventListener("click", () => {
    dimenticaAccesso(memoria, prefisso);
    carta.mostra(fattiAccesso());
  });
  /* Passo 18 — un'uscita esplicita, che prima in questa pagina non c'era:
   * senza, l'unico modo di togliere l'accesso era svuotare il browser. */
  globalThis.BD_ESCI = () => esci(auth).then(() => {
    dimenticaAccesso(memoria, prefisso);
    return true;
  });
  montaEsci(doc, auth, memoria, prefisso);

  /* Passo 16 — lo stato che sopravvive a un ridisegno. Prima viveva dentro
   * leggi: ogni ridisegno lo azzerava, e una scrittura partita prima del
   * ridisegno diventava invisibile al controllo che doveva aspettarla. */
  let modificheInVolo = 0;
  let sincronizzazione = null;
  let sincronizzazioneRichiesta = false;
  let rinvioAutomatico = false;
  let utenteCorrente = null;
  let sincronizzaEsterno = null;
  let ricaricaInAttesa = null;
  globalThis.BD_RICARICA = (motivo) => {
    if (typeof sincronizzaEsterno === "function" && utenteCorrente) return sincronizzaEsterno(utenteCorrente, { forza: true, motivo: String(motivo || "richiesta") });
    ricaricaInAttesa = String(motivo || "richiesta");
    return Promise.resolve({ rimandato: true });
  };
  let editorCorrente = null;
  /* Passo 31 — la migrazione delle progressioni custom si fa una volta per
   * sessione: dopo, la libreria e' la sola fonte. */
  let migrazioneProgressioni = null;
  /* B.21 — la fotografia di APERTURA delle schede: si prende una volta sola,
   * alla prima lettura riuscita della sessione, e non si rinfresca più.
   * Dopo ogni scrittura la pagina rilegge (sincronizza -> leggi): se la
   * fotografia si aggiornasse, coinciderebbe sempre con lo stato attuale e
   * «Ripristina scheda» non farebbe mai niente. */
  const aperturaSchede = Object.create(null);
  const stato = (win.BD_B_STATO = win.BD_B_STATO || { ridisegni: 0, letture: 0, rimandati: 0, impronta: null });

  const leggi = async (utente, opzioni) => {
    const o = opzioni || {};
    /* Passo 8 — la fonte e' la zona B (bdB_atleti), non piu' i dati di A.
     * Le letture da «barbellDivaAccounts» restano solo nella pagina Copia, che
     * serve a copiare. Se la zona e' vuota o manca un pezzo si dichiara qui
     * sotto e non si mostra niente: nessun ripiego silenzioso su A, perche'
     * mostrare i numeri di A dicendo che sono di B e' peggio di un vuoto. */
    const zona = await leggiZonaBCompleta(db, utente.uid);
    if (!zona.esito.completa) {
      mostraZonaBIncompleta(doc, win, zona.esito.avviso);
      return;
    }
    /* Passo 47 (30/11/2026) — il catalogo con gli esercizi custom e le
     * categorie cambiate si pubblica a OGNI lettura, non solo montando la
     * pagina Database: il selettore dei Programmi legge `BD_CATALOGO` e prima
     * restava fermo al catalogo di partenza. Se la raccolta non si è letta
     * non si tocca niente: un catalogo vuoto farebbe sparire le modifiche di
     * Alice, e «non lo so» non è «non ce ne sono». */
    if (!zona.erroriLettura.progressioni) pubblicaCatalogo(win, zona.catalogoEsercizi);
    const sedute = zona.sedute;
    /* Le esclusioni decise da Alice vivono in bdB_atleti/{uid}/esclusioni:
     * arrivano con la zona B e si applicano prima di qualunque schermata.
     * Logbook, riepilogo del programma e card «Tutto insieme» (che si alimenta
     * dalle chips del Logbook) vedono le stesse sedute. */
    const esclusioni = zona.esclusioni;
    const sedutePulite = applicaEsclusioni(sedute.sedute, esclusioni);
    const programmi = { programmi: zona.programmi };
    /* Passo 31 — le progressioni custom: prima la raccolta (una sola per
     * utente, visibile da ogni programma), poi quelle che stanno ancora dentro
     * i programmi e non sono ancora state copiate. Stesso nome e stesse otto
     * settimane = una voce sola: niente doppioni a schermo. */
    const vecchieProgressioni = elencoVecchie(zona.programmi);
    const progressioniCustom = unisciSenzaDoppioni(zona.progressioni || [], vecchieProgressioni);
    /* 29/11/2026 — le formule del v31 che Alice ha tolto di mezzo: l'elenco
     * arriva dal documento `preferenze-libreria` della stessa raccolta e non
     * e' una progressione. Serve alla pagina e ai pannelli per non proporre
     * quello che ha nascosto.
     * Se le progressioni non si sono lette non si nasconde niente: un elenco
     * vuoto mostrerebbe tutte le formule come se non avesse mai nascosto
     * niente, e non e' la stessa cosa di «non lo so». */
    const formuleNascoste = zona.preferenzeProgressioni && !zona.erroriLettura.progressioni
      ? (zona.preferenzeProgressioni.nascoste || []).slice()
      : [];
    const schedeV2 = zona.schedeV2;
    /* PASSO 14d — «Patologie o infortuni» vive nel registro: la dichiarazione
     * e' l'ultima voce che nessuno ha annullato. Se il registro non si e' letto,
     * la dichiarazione porta l'errore e la pagina lo DICE. */
    const anamnesiDichiarazione = zona.registroErrore
      ? { presente: false, testo: "", aggiornato: "", versione: 0, voce: null, idVoce: "", errore: zona.registroErrore }
      : dichiarazioneDalRegistro(zona.registro || []);
    if (!rigaStato) rigaStato = creaRigaStato(doc);
    /* Passo 9 — l'editor delle schede: serie e ripetizioni di una settimana,
     * scritte SOLO nella zona B, una alla volta e con il controllo di versione. */
    const schedeGrezze = await leggiZonaB(db, utente.uid, "schede");
    const registroB = await leggiZonaB(db, utente.uid, "registro");
    registroLetto = Array.isArray(registroB) ? registroB : [];
    /* PASSO 17 — i salvataggi tornano dopo il refresh. La memoria di sessione
     * (statoAnagrafica/statoQuaderno) e' vuota a pagina nuova, il registro no:
     * qui si rilegge da li' e si riapplica ai campi. Una scrittura appena fatta
     * resta la piu' nuova e vince; il contatore delle versioni riparte dal
     * registro, cosi' la voce nuova non nasce con una versione gia' usata. */
    try {
      const salvatiAnagrafica = anagraficaDalRegistro(registroLetto);
      Object.keys(salvatiAnagrafica).forEach((campo) => {
        if (!statoAnagrafica[campo]) statoAnagrafica[campo] = salvatiAnagrafica[campo].valore;
        contatoriAnagrafica[campo] = versioneDi(registroLetto, campo);
      });
      /* Passo 19 — il banner del cognome riceve l'account in uso: il cognome
       * da riportare è quello della sessione, non una costante nel codice.
       * Il registro è stato letto: da qui il banner può dire la verità. */
      anagraficaLetta = true;
      mostraAnagrafica(doc, statoAnagrafica, utente);
      /* Telefono comanda (23/12): età/altezza per BMR e Reset/Bulk/Cut
       * vengono dal profilo telefono; il PC resta ripiego dichiarato e
       * porta il sesso coach. aggiornaProfiloCalcoli avvisa la pagina. */
      try {
        aggiornaProfiloCalcoli(window, { anagraficaPc: statoAnagrafica });
        if (typeof window.BDPESO_PITTA === "function") window.BDPESO_PITTA();
      } catch (e) { /* il Reset dichiara i mancanti */ }
      aggiornaBannerCognome(doc, statoAnagrafica, utente);
      /* Passo 23 — il nome nei cinque punti scritti a mano, e il tasto
       * (il tasto doppione dell'anamnesi è uscito il 23/12). */
      mostraNomeAtleta(doc, nomeAtleta(utente, statoAnagrafica));
      const salvatiQuaderno = quadernoDalRegistro(registroLetto);
      Object.keys(salvatiQuaderno).forEach((campo) => {
        const voce = salvatiQuaderno[campo];
        if (!statoQuaderno[campo]) statoQuaderno[campo] = { valore: voce.valore, quando: voce.quando };
        if (voce.versione > (contatoriQuaderno[campo] || 0)) contatoriQuaderno[campo] = voce.versione;
      });
      /* Stato PC pubblicato per il lettore telefono + vista unita:
       * vince il più recente, con origine e data visibili. */
      window.BD_QUADERNO_PC = statoQuaderno;
      mostraQuaderno(doc, risolviAnamnesi(statoQuaderno, anamnesiTelefono()));
    } catch (e) { /* se un campo non si riapplica, gli altri restano */ }
    const fotografiaB = await leggiFotografia(db, utente.uid);
    /* B.21 — la fotografia di apertura, presa adesso se manca. Chi c'e' non
     * si tocca: la prima vince, per tutta la sessione. */
    (Array.isArray(schedeGrezze) ? schedeGrezze : []).forEach((d) => {
      const id = String((d && d.id) || "");
      if (!id || aperturaSchede[id] !== undefined) return;
      const dati = (d && d.dati) || {};
      const f = dati.sheet && typeof dati.sheet === "object" ? dati.sheet : null;
      if (!f) return;
      const chiave = Array.isArray(f.exercises) ? "exercises" : (Array.isArray(f.esercizi) ? "esercizi" : "");
      if (!chiave) return;
      aperturaSchede[id] = {
        scheda: String(f.code || f.codice || f.letter || f.id || ""),
        elenco: JSON.parse(JSON.stringify(f[chiave])),
        quando: new Date().toISOString()
      };
    });
    /* Passo 16 — l'impronta dei dati letti: se e' la stessa che sta a schermo
     * non c'e' niente da ridisegnare (ed e' il caso normale di un giro di
     * sessione o di un controllo dopo un salvataggio). */
    const impronta = improntaDati({ programmi: programmi.programmi, schede: schedeGrezze, sedute: sedutePulite.sedute, esclusioni: esclusioni, registro: registroB });
    const improntaPrima = stato.impronta;
    stato.letture += 1;

    /* Niente da ridisegnare: si esce con l'esito della lettura, senza toccare
     * la pagina. (`esito` qui non esiste: prima questa riga lanciava
     * «esito is not defined» a ogni giro in cui i dati erano già a schermo.) */
    if (o.forza !== true && impronta === improntaPrima && win.BD_SETTIMANA && win.BD_SETTIMANA.programma && Array.isArray(win.BD_SETTIMANA.sedute)) {
      try { win.dispatchEvent(new (win.CustomEvent || win.Event)("bd-settimana")); } catch (e) {}
      return { ridisegnato: false };
    }
    /* l'impronta si aggiorna quando il disegno parte davvero: un secondo giro
     * che arriva mentre il primo disegna non puo' ridisegnare lo stesso stato. */
    /* Passo 46 — esercizi custom e categorie cambiate, nella pagina Database. */
    if (doc.querySelector("#db-body")) {
      montaEditorCatalogo(doc, {
        /* Passo 55 — quante volte un nome compare: dai dati già letti per la
         * pagina (Logbook e schede), senza aprire nessuna lettura nuova. */
        usi: contaUsi(sedutePulite.sedute, schedeGrezze),
        leggi: () => leggiCatalogoEsercizi(db, utente.uid).then((letto) => {
          /* Anche qui: il catalogo modificato vale per il selettore esercizi. */
          const dati = letto && letto.dati && typeof letto.dati === "object" ? letto.dati : {};
          pubblicaCatalogo(win, dati);
          return letto;
        }),
        salva: (documento, versione) => Promise.resolve(salvaCatalogoEserciziConVersione(db, utente.uid, documento, versione))
          .then((esito) => {
            /* Il documento appena scritto è il catalogo più fresco che abbiamo:
             * si pubblica subito, così il selettore non aspetta la rilettura. */
            pubblicaCatalogo(win, documento);
            return esito;
          })
      });
    }
    stato.impronta = impronta;
    /* nel frattempo puo' essersi aperta una cella: si ricontrolla prima di
     * toccare la pagina, non dopo */
    const aperto1 = programmaAttivo(programmi.programmi || []);
    /* 29/11/2026 — il programma aperto serve a scegliere fra due documenti con
     * lo stesso id di scheda (il caso della scheda A). `attivo` nasce più sotto
     * e qui non c'è ancora: si legge dai programmi già letti. */
    const editor = creaEditorSchede({
      db: db,
      uid: utente.uid,
      idProgramma: aperto1 && aperto1.programma ? String(aperto1.programma.id || "") : "",
      idProgrammaDoc: aperto1 && aperto1.programma ? String(aperto1.programma.docId || "") : "",
      documenti: schedeGrezze,
      fotografia: fotografiaB,
      fotografiaApertura: aperturaSchede,
      ultimaVoce: ultimaAnnullabile(registroB)
    });
    editorCorrente = editor;
    /* Passo 31 — le progressioni custom che stavano dentro i programmi si
     * copiano nella raccolta una volta sola (id stabile: riaprire non
     * duplica). Se la raccolta non si e' letta non si tocca niente: senza
     * sapere cosa c'e' gia', una copia potrebbe raddoppiare. */
    if (!migrazioneProgressioni && vecchieProgressioni.length && !zona.erroriLettura.progressioni) {
      modificheInVolo += 1;
      migrazioneProgressioni = editor.migraProgressioniCustom(programmi.programmi).then((esito) => {
        modificheInVolo = Math.max(0, modificheInVolo - 1);
        if (esito && esito.copiate > 0) {
          segnalaModifica((esito.testo || "progressioni spostate nella libreria") + " \u00b7 ora si vedono da tutti i programmi", "ok");
          return sincronizza(utente, { forza: true, motivo: "progressioni migrate" }).then(() => esito);
        }
        return esito;
      }, (e) => {
        modificheInVolo = Math.max(0, modificheInVolo - 1);
        return { ok: false, motivo: e && e.message ? e.message : "migrazione non riuscita" };
      });
    }
    /* Passo 35 — aprire il programma appena creato passa dallo stesso «Attiva»
     * di sempre: una voce di registro, l'Annulla che rimette com'era. */
    globalThis.BD_ATTIVA_PROGRAMMA = (idProgramma) => {
      if (!editor || typeof editor.attivaProgramma !== "function") {
        return Promise.resolve({ ok: false, motivo: "la pagina non ha un editor collegato: non ho scritto niente" });
      }
      return editor.attivaProgramma(String(idProgramma)).then((esito) => {
        if (esito && esito.ok) {
          segnalaModifica(esito.testo || "programma attivo in B", "ok");
          return sincronizza(utenteCorrente, { forza: true, motivo: "programma nuovo aperto" }).then(() => esito);
        }
        segnalaModifica((esito && esito.motivo) || "apertura non riuscita", "errore");
        return esito || { ok: false };
      });
    };

    /* Una cella e' in modifica se il fuoco e' dentro un campo scrivibile, o se
     * c'e' una cella aperta (classe "scrittura") anche quando il fuoco e' sul
     * pulsantino +: li' dentro c'e' una modifica che non e' ancora partita. */
    const cellaInModifica = () => {
      const attivoQui = doc.activeElement;
      /* Passo 16b — mentre si scrive in un campo della testata (descrizione,
       * messaggio, settimane, rotazione…) la pagina non si ridisegna: il
       * ridisegno staccava il campo dal documento, il testo restava a metà e la
       * pagina saltava in basso. La scrittura parte al cambio, il disegno dopo. */
      if (attivoQui && attivoQui.closest && attivoQui.closest("#programma-attivo")) {
        const dentro = attivoQui.closest("[data-pr-c]");
        if (dentro && /^(INPUT|TEXTAREA|SELECT)$/.test(String(attivoQui.tagName || ""))) return true;
      }
      if (attivoQui && attivoQui.getAttribute && attivoQui.getAttribute("contenteditable") === "true") return true;
      const aperte = doc.querySelectorAll("#programma-attivo [contenteditable='true']");
      for (let i = 0; i < aperte.length; i += 1) {
        if (aperte[i].classList && aperte[i].classList.contains("scrittura")) return true;
      }
      return false;
    };
    const rimanda = () => { rinvioAutomatico = true; stato.rimandati += 1; };
    /* Passo 37 — una rilettura a richiesta da fuori (la pagina Scheletri dopo
     * una scrittura): passa dallo stesso sincronizza di sempre. Prima queste
     * chiamate stavano in un punto che sincronizza non lo vedeva. */
    globalThis.BD_RICARICA = (motivo) => sincronizza(utenteCorrente, { forza: true, motivo: String(motivo || "richiesta") });

    const sincronizza = (chi, opzioni) => {
      const o = opzioni || {};
      if (modificheInVolo > 0 || sincronizzazione !== null) { sincronizzazioneRichiesta = true; return Promise.resolve(); }
      if (cellaInModifica()) { rimanda(); return Promise.resolve(); }
      const opzLettura = Object.assign({}, o, {
        motivo: o.motivo || (typeof chi === "string" ? chi : "sessione")
      });
      sincronizzazione = leggi(chi, opzLettura).then((esito) => {
        sincronizzazione = null;
        if (sincronizzazioneRichiesta) { sincronizzazioneRichiesta = false; return sincronizza(chi, o); }
        return esito;
      }, (e) => {
        sincronizzazione = null;
        sincronizzazioneRichiesta = false;
        segnalaModifica("sincronizzazione non riuscita: " + (e && e.message ? e.message : "errore"), "errore");
      });
      return sincronizzazione;
    };
    sincronizzaEsterno = sincronizza;
    if (ricaricaInAttesa) { const m = ricaricaInAttesa; ricaricaInAttesa = null; sincronizza(utenteCorrente || utente, { forza: true, motivo: m }); }
    /* Niente letture mentre si scrive: si rimanda, non si insiste. Le
     * funzioni sono dichiarate qui sopra, quindi si possono usare. */
    if (modificheInVolo > 0 || cellaInModifica()) { rimanda(); return { ridisegnato: false, rimandato: true }; }
    const attivo = programmaAttivo(programmi.programmi || []);
    /* Passo 6c — la carta «Rischio strutturale (RED-S)» della Dashboard legge la
     * scheda attiva dalla zona B già letta qui sopra: nessuna scrittura, nessun
     * tasto. Se non c'è un programma attivo la carta lo dice, non mostra zeri. */
    /* 6c-fix-3: dentro c'è il try/catch — un difetto della carta non deve
     * poter rompere la Dashboard. */
    /* PASSO 14d — il campo «Patologie o infortuni» e il ponte col registro.
     * Salva = UNA voce di registro (dichiarazione-anamnesi); Annulla = una voce
     * che la cita. Dopo ogni scrittura si rilegge: il campo mostra il registro. */
    let ponteAnamnesi = null;
    const disegnaAnamnesi = (st) => montaCampoAnamnesi(doc, patologieUnita(st.dichiarazione), {
      onSalva: (t2) => ponteAnamnesi.salva(t2),
      erroreLettura: st.erroreLettura || zona.registroErrore || null,
      esito: st.esito,
      token: st.token,
      scrivendo: st.scrivendo === true,
      doloriTelefono: doloriTelefonoElenco()
    });
    ponteAnamnesi = creaPonteAnamnesi({
      db: db,
      uid: utente.uid,
      dichiarazione: anamnesiDichiarazione,
      erroreLettura: zona.registroErrore || null,
      esito: esitoAnamnesi,
      token: tokenAnamnesi,
      segnala: segnalaModifica,
      monta: disegnaAnamnesi,
      suStato: (st) => { esitoAnamnesi = st.esito; tokenAnamnesi = st.token; },
      ricarica: () => sincronizza(utente, { forza: true, motivo: "anamnesi" })
    });
    disegnaAnamnesi(ponteAnamnesi.quadro);
    const dichiarateUnite = zona.registroErrore ? [] : articolazioniUnite(anamnesiDichiarazione);
    const lettureRischio = {
      programmi: programmi.programmi || [],
      sedute: sedutePulite.sedute,
      schedeV2: schedeV2,
      dichiarate: dichiarateUnite
    };
    riempiRischioDaZonaBSicuro(doc, lettureRischio);
    /* Quando i dati del telefono arrivano dopo, carte e anamnesi si
     * ridipingono con i dolori uniti, senza aspettare una rilettura. */
    globalThis.BD_RIDISEGNA_DOLORI = () => {
      try {
        disegnaAnamnesi(ponteAnamnesi.quadro);
        riempiRischioDaZonaBSicuro(doc, Object.assign({}, lettureRischio, {
          dichiarate: zona.registroErrore ? [] : articolazioniUnite(anamnesiDichiarazione)
        }));
        mostraQuaderno(doc, risolviAnamnesi(statoQuaderno, anamnesiTelefono()));
      } catch (e) { /* le carte restano come sono */ }
    };
    const contenitore = doc.querySelector("#programma-attivo");
    const nomeVoce = doc.querySelector("#nomeProgrammaAttivo");
    const rp = riepilogoProgramma(attivo ? attivo.programma : null, sedutePulite.sedute, {
      indice: 0,
      totaleProgrammi: (programmi.programmi || []).length,
      schedeV2,
      oggi: new Date(),
      quante: 8
    });
    /* Passo 23 — la settimana del blocco: stesso conto per Dashboard, Overview
     * e Pianificazione (comune/settimana-blocco.js). */
    const settimanaBlocco = settimanaCorrente(rp, attivo, new Date());

    /* Passo 64 — il prescritto della settimana, per il tasto di Impostazioni.
     * Nessun conto nuovo: la scheda è quella che la rotazione indica e la
     * settimana è quella già calcolata qui sopra; i numeri vengono da
     * valoriSettimana, gli stessi che disegnano la pagina Programma. La
     * scrittura non avviene qui: la fa desktop/prescrivi-telefono.js, e solo
     * in `prescrizioniTelefono/{codice}`. */
    try {
      const scelta = scegliScheda(rp.schede, sedutePulite.sedute, {
        programmaId: rp.profilo.id, aliasId: rp.profilo.aliasId, nome: rp.profilo.nome, fase: rp.profilo.fase,
        inizio: rp.profilo.inizio,
        settimane: (settimanaBlocco && settimanaBlocco.totale) || rp.profilo.durata,
        oggi: new Date()
      });
      const numero = (settimanaBlocco && settimanaBlocco.numero) || 1;
      /* Passo 79 — la diagnostica delle schede legge da qui, in sola lettura:
       * sono gli stessi dati già calcolati per questa card, niente letture
       * nuove e niente scritture: schede e archiviate arrivano dal riepilogo. */
      win.BD_SCHEDE = {
        programma: { nome: rp.profilo.nome, id: rp.profilo.id },
        fonteSchede: rp.fonteSchede,
        schedeMotivo: rp.schedeMotivo,
        settimana: numero,
        schede: rp.schede,
        archiviate: rp.archiviate
      };
      if (scelta && scelta.scheda) {
        /* Passo 78 — tutte le schede della settimana, non solo quella della
         * rotazione: il telefono accende i tasti di quelle che ci sono. */
        const schedeSettimana = schedePerPubblicazione(rp.schede, numero);
        win.BD_SETTIMANA = {
          scheda: String(scelta.scheda.codice || ""),
          settimana: numero,
          settimane: (settimanaBlocco && settimanaBlocco.totale) || null,
          esercizi: righePerSettimana(scelta.scheda, numero),
          schede: schedeSettimana,
          /* v2.05 — il messaggio per l'atleta del programma: senza questo
           * passaggio non arrivava mai nel documento pubblicato. */
          messaggioAtleta: rp.profilo.messaggio || "",
          programma: { nome: rp.profilo.nome, id: rp.profilo.id, aliasId: rp.profilo.aliasId || [], fase: rp.profilo.fase || "", inizio: rp.profilo.inizio || null },
          programmi: (programmi.programmi || []).map((p) => { const pr = profiloProgramma(p); return { id: pr.id, nome: pr.nome, aliasId: pr.aliasId || [], fase: pr.fase || "" }; }),
          sedute: unisciSedutePubblicazione(sedutePulite.sedute),
          motivo: scelta.motivo
        };
      } else {
        /* Senza scheda attiva si pubblicano numeri e messaggio: il popup
         * Workout resta vuoto finché non c'è una scheda, ma il messaggio
         * cancellato sul PC non resta fantasma sul telefono. */
        win.BD_SETTIMANA = {
          messaggioAtleta: rp.profilo.messaggio || "",
          programma: { nome: rp.profilo.nome, id: rp.profilo.id, aliasId: rp.profilo.aliasId || [], fase: rp.profilo.fase || "", inizio: rp.profilo.inizio || null },
          programmi: (programmi.programmi || []).map((p) => { const pr = profiloProgramma(p); return { id: pr.id, nome: pr.nome, aliasId: pr.aliasId || [], fase: pr.fase || "" }; }),
          sedute: unisciSedutePubblicazione(sedutePulite.sedute)
        };
      }
      try { win.dispatchEvent(new win.Event("bd-settimana")); } catch (e) { /* senza Event la card si riallinea da sola */ }
    } catch (e) {
      win.BD_SETTIMANA = null;
      win.BD_SCHEDE = null;
    }
    /* Passo 103 — la Pianificazione ha la struttura della foto: la settimana
     * in corso del programma, sette righe (scheda, durata stimata, stato) e i
     * tre blocchi FATTO / IN CORSO / A VENIRE. I conti stanno in
     * comune/pianificazione-settimana.js; qui si passano i dati che la pagina
     * ha gia' letto (programma, schede, rotazione, sedute): nessuna seconda
     * lettura. La settimana e' quella calcolata da settimana-blocco.js, la
     * stessa di Dashboard e Overview. */
    const piazzaP = doc.querySelector("#pianificazione-viva");
    if (piazzaP) {
      /* Passo 108 — le sedute sono quelle del Logbook PIÙ quelle registrate dal
       * telefono (le uniche che Alice registra): senza il telefono la settimana
       * risultava tutta «da confermare» e la pagina sembrava inventata. La
       * stessa funzione ridisegna quando la lettura del telefono arriva. */
      const disegnaPianificazione = (seduteVive) => {
        const sedute = unisciSedutePubblicazione(Array.isArray(seduteVive) ? seduteVive : sedutePulite.sedute);
        const daTelefono = Math.max(0, sedute.length - sedutePulite.sedute.length);
        renderPianificazione(doc, piazzaP, riepilogoSettimana({
          programma: rp.profilo && rp.profilo.presente ? rp.profilo.nome : "",
          inizio: rp.profilo && rp.profilo.inizio,
          durata: rp.profilo && rp.profilo.durata,
          giorni: rp.profilo && rp.profilo.giorni,
          schede: rp.schede,
          rotazione: rp.rotazione && rp.rotazione.codici,
          sedute: sedute,
          daTelefono: daTelefono,
          settimana: settimanaBlocco,
          oggi: new Date()
        }));
      };
      win.BD_RIDISEGNA_PIANIFICAZIONE = disegnaPianificazione;
      disegnaPianificazione(null);
    }
    /* La Fase: se il campo del documento ripete il nome del programma, non è
     * una fase. Non lo mostro: il campo resta a «non registrato». La pagina
     * desktop/diagnosi.html (temporanea) dice quali nomi usa davvero il
     * documento; quando li sapremo si collega il campo giusto. */
    if (rp.profilo && rp.profilo.presente && rp.profilo.fase && rp.profilo.fase === rp.profilo.nome) rp.profilo.fase = "";
    /* extra-3 — la linguetta Scheletri legge la raccolta arrivata con la zona B. */
    rp.scheletri = elencoScheletri(zona.scheletri);
    /* v2.27 — Suggerimenti/Stress leggono Logbook vero; telefono/check-in
     * arrivano via evento bd-schermate-telefono e aggiornano i pannelli. */
    rp.sedute = unisciSedutePubblicazione(sedutePulite.sedute);
    /* Passo 42 — «Salva come nuovo programma»: crea SOLO documenti nuovi, con
     * le funzioni di scritture-b (schede prima, programma dopo). Niente che
     * esista già viene toccato; dopo la scrittura la pagina rilegge. */
    const salvaComeNuovoProgramma = (idProgramma, nome) => {
      const id = String(idProgramma == null ? "" : idProgramma);
      const documento = (programmi.programmi || []).filter((p) => String((p && p.id) || "") === id)[0] || null;
      if (!documento) return Promise.resolve({ ok: false, motivo: "il programma non è più fra quelli letti in B: non ho scritto niente" });
      const piano = pianoCopiaProgramma(documento, schedeGrezze, { nome: nome, quando: new Date() });
      if (!piano.ok) return Promise.resolve(piano);
      return scriviProgrammaCopiato(db, utente.uid, piano).then((esito) => {
        if (esito && esito.ok && typeof globalThis.BD_RICARICA === "function") {
          globalThis.BD_RICARICA("programma copiato");
        }
        return esito;
      });
    };

    /* Passo 41 — «Cambia»: l'elenco dei programmi di B, con lo stato di ognuno.
     * Passo 42 — ogni voce porta il documento vero e le sue schede: da lì si
     * apre la vista di sola lettura («Guarda») e il confronto, senza rileggere
     * niente e senza indovinare l'id. */
    rp.altriProgrammi = (programmi.programmi || []).map((p) => {
      /* lettura dei campi del documento (non testo da disegnare) */
      const stato = String((p && (p.status || p["stato"])) || "").toLowerCase();
      const attivo = Boolean(p && p.active) || stato === "active";
      const cerca = schedePerProgramma(schedeV2, profiloProgramma(p));
      const quante = cerca.gruppo && Array.isArray(cerca.gruppo.schede) ? cerca.gruppo.schede.length : 0;
      return {
        id: String((p && p.id) || ""),
        nome: (p && (p.name || p["nome"])) || "",
        attivo: attivo,
        bozza: stato === "draft",
        archiviato: Boolean(p && p.archivedAt) || stato === "archived",
        dettaglio: quante ? (quante + (quante === 1 ? " scheda" : " schede")) : "",
        programma: p,
        gruppo: cerca.gruppo
      };
    });
    rp.onSalvaCome = salvaComeNuovoProgramma;

    /* Passo 21 — le progressioni custom: un salvataggio, la riga di stato che
     * dice cosa è successo, e la rilettura della pagina (l'elenco sta nel
     * documento del programma, non nella scheda). La usano il pannello della
     * scheda e la pagina «Progressioni». */
    const salvaProgressioneCustom = (richiesta) => {
      modificheInVolo += 1;
      return editor.progressioniLibreria(richiesta).then((esito) => {
        modificheInVolo = Math.max(0, modificheInVolo - 1);
        if (esito && esito.ok) {
          segnalaModifica((esito.testo || "progressione custom salvata") + (esito.avvisoRegistro ? " \u00b7 MA: " + esito.avvisoRegistro : ""), "ok");
        } else {
          segnalaModifica((esito && esito.motivo) || "non ho scritto niente", "errore");
        }
        return sincronizza(utente, { forza: true, motivo: "progressioni custom" }).then(() => esito);
      }, (e) => {
        modificheInVolo = Math.max(0, modificheInVolo - 1);
        segnalaModifica("progressione custom non salvata: " + (e && e.message ? e.message : "errore"), "errore");
        return sincronizza(utente, { forza: true, motivo: "progressioni custom non riuscite" })
          .then(() => ({ ok: false, motivo: e && e.message ? e.message : "errore" }));
      });
    };
    /* 29/11/2026 — nascondere una formula della libreria (o riportarle tutte
     * indietro): una scrittura sola, con versione, voce di registro e Annulla.
     * La usa la pagina «Progressioni». */
    const salvaPreferenzeLibreria = (richiesta) => {
      modificheInVolo += 1;
      return editor.preferenzeLibreria(richiesta).then((esito) => {
        modificheInVolo = Math.max(0, modificheInVolo - 1);
        if (esito && esito.ok) {
          segnalaModifica((esito.testo || "formule della libreria aggiornate") + (esito.avvisoRegistro ? " \u00b7 MA: " + esito.avvisoRegistro : ""), "ok");
        } else {
          segnalaModifica((esito && esito.motivo) || "non ho scritto niente", "errore");
        }
        return sincronizza(utente, { forza: true, motivo: "formule nascoste" }).then(() => esito);
      }, (e) => {
        modificheInVolo = Math.max(0, modificheInVolo - 1);
        segnalaModifica("formule della libreria non salvate: " + (e && e.message ? e.message : "errore"), "errore");
        return sincronizza(utente, { forza: true, motivo: "formule nascoste non riuscite" })
          .then(() => ({ ok: false, motivo: e && e.message ? e.message : "errore" }));
      });
    };
    const scorrimentoPrima = prendiScorrimento(doc, win);
    if (contenitore) {
      stato.ridisegni += 1;

    }
    if (contenitore) renderProgramma(doc, contenitore, { presente: Boolean(attivo) }, Object.assign({}, rp, {
      /* Passo 31 — le progressioni custom arrivano dalla raccolta condivisa
       * (una sola per utente), quindi il pannello le mostra da qualunque
       * programma si sia aperto. `id` resta per i tasti che scrivono. */
      progressioni: {
        id: attivo && attivo.programma ? String(attivo.programma.docId || attivo.programma.id || "") : "",
        custom: progressioniCustom,
        /* 29/11/2026 — le formule tolte di mezzo: il pannello «Applica
         * progressione» non le propone. */
        nascoste: formuleNascoste
      },
      modifica: {
        attivo: true,
        get annullabile() { return editor.annullabile; },
        /* B.21 — i conti per la conferma e lo svuotamento del programma. */
        conta: (idScheda) => editor.conta(idScheda),
        svuotaProgramma: () => {
          modificheInVolo += 1;
          return editor.svuotaProgramma().then((esito) => {
            modificheInVolo -= 1;
            segnalaModifica(esito.ok
              ? "programma svuotato \u00b7 " + esito.quanto.schede + " schede, " + esito.quanto.esercizi + " esercizi, " + esito.quanto.tecniche + " righe tecnica"
              : (esito.motivo || "non ho scritto niente"), esito.ok ? "ok" : "errore");
            return sincronizza(utente, { forza: true, motivo: "igiene" });
          }, (e) => {
            modificheInVolo = Math.max(0, modificheInVolo - 1);
            segnalaModifica("svuotamento non riuscito: " + (e && e.message ? e.message : "errore"), "errore");
            return sincronizza(utente, { forza: true, motivo: "igiene non riuscita" });
          });
        },
        /* B.21 PASSO 2a — «Attiva»: scrive in B e rilegge. La riga di stato
         * dice cosa e' successo, e se l'altro programma ha smesso di esserlo. */
        onAttiva: (idProgramma) => {
          modificheInVolo += 1;
          return editor.attivaProgramma(idProgramma).then((esito) => {
            modificheInVolo -= 1;
            /* PASSO 3d — se il programma non e' fra i documenti di B, il motivo
             * torna alla pagina: li' c'e' il nome, e il conteggio dei programmi. */
            /* EXTRA-4 - il silenzio: se il programma non e' fra i documenti di B
             * la pagina apre il suo riquadro, ma chi chiama da altrove non lo
             * vedrebbe. Il messaggio si scrive comunque, prima di tornare. */
            if (esito && esito.ok === false && esito.nonInB === true) {
              segnalaModifica((esito && esito.motivo) || "il programma non e' fra quelli di B: non ho scritto niente", "errore");
              return esito;
            }
            if (esito && esito.ok) {
              segnalaModifica(esito.gia
                ? esito.testo
                : esito.testo + (esito.altri && esito.altri.length ? " · non e' piu' attivo: «" + esito.altri.join("», «") + "»" : "") + (esito.avvisoRegistro ? " · MA: " + esito.avvisoRegistro : ""), "ok");
            } else {
              segnalaModifica((esito && esito.motivo) || "non ho scritto niente", "errore");
            }
            return sincronizza(utente, { forza: true, motivo: "programma attivo" });
          }, (e) => {
            modificheInVolo = Math.max(0, modificheInVolo - 1);
            segnalaModifica("attivazione non riuscita: " + (e && e.message ? e.message : "errore"), "errore");
            return sincronizza(utente, { forza: true, motivo: "attivazione non riuscita" });
          });
        },
        /* B.21 PASSO 2c \u2014 \u00abMetti in bozza\u00bb: scrive in B e rilegge. La riga di
         * stato dice cosa e' successo, senza promettere cosa fara' il telefono. */
        onBozza: (idProgramma) => {
          modificheInVolo += 1;
          return editor.mettiInBozza(idProgramma).then((esito) => {
            modificheInVolo -= 1;
            /* PASSO 3d — se il programma non e' fra i documenti di B, il motivo
             * torna alla pagina: li' c'e' il nome, e il conteggio dei programmi. */
            /* EXTRA-4 - il silenzio: se il programma non e' fra i documenti di B
             * la pagina apre il suo riquadro, ma chi chiama da altrove non lo
             * vedrebbe. Il messaggio si scrive comunque, prima di tornare. */
            if (esito && esito.ok === false && esito.nonInB === true) {
              segnalaModifica((esito && esito.motivo) || "il programma non e' fra quelli di B: non ho scritto niente", "errore");
              return esito;
            }
            if (esito && esito.ok) {
              segnalaModifica(esito.gia
                ? esito.testo
                : esito.testo + " \u00b7 non e' pi\u00f9 attivo: il telefono non lo vedr\u00e0" + (esito.avvisoRegistro ? " \u00b7 MA: " + esito.avvisoRegistro : ""), "ok");
            } else {
              segnalaModifica((esito && esito.motivo) || "non ho scritto niente", "errore");
            }
            return sincronizza(utente, { forza: true, motivo: "programma in bozza" });
          }, (e) => {
            modificheInVolo = Math.max(0, modificheInVolo - 1);
            segnalaModifica("passaggio in bozza non riuscito: " + (e && e.message ? e.message : "errore"), "errore");
            return sincronizza(utente, { forza: true, motivo: "passaggio in bozza non riuscito" });
          });
        },
        /* 4d: il tasto 4d cerca queste funzioni sull'editor che la pagina riceve qui. */
        proponiScaricoTutte: (richiesta) => editor.proponiScaricoTutte(richiesta),
        applicaScaricoTutte: (richiesta) => {
          modificheInVolo += 1;
          return editor.applicaScaricoTutte(richiesta).then((esito) => {
            modificheInVolo = Math.max(0, modificheInVolo - 1);
            return esito;
          }, (e) => {
            modificheInVolo = Math.max(0, modificheInVolo - 1);
            throw e;
          });
        },
        rilegge: () => sincronizza(utente, { forza: true, motivo: "applica sett./scarico a tutte le schede" }),
        copiaEsercizi: (richiesta) => {
          modificheInVolo += 1;
          return editor.copiaEsercizi(richiesta).then((esito) => {
            modificheInVolo -= 1;
            if (esito && esito.ok) {
              segnalaModifica((esito.testo || "esercizi copiati") + (esito.avvisoRegistro ? " · MA: " + esito.avvisoRegistro : ""), "ok");
            } else {
              segnalaModifica((esito && esito.motivo) || "non ho scritto niente", "errore");
            }
            return sincronizza(utente, { forza: true, motivo: "copia esercizi" });
          }, (e) => {
            modificheInVolo = Math.max(0, modificheInVolo - 1);
            segnalaModifica("copia non riuscita: " + (e && e.message ? e.message : "errore"), "errore");
            return sincronizza(utente, { forza: true, motivo: "copia non riuscita" });
          });
        },
        /* Passo 43 — «⭐ Salva in Libreria»: il programma diventa uno scheletro
         * nella raccolta Scheletri. La riga di stato lo dice, e la pagina si
         * rilegge: lo scheletro compare in «Miei scheletri». */
        salvaProgrammaInLibreria: (richiesta) => {
          modificheInVolo += 1;
          return editor.salvaProgrammaInLibreria(richiesta).then((esito) => {
            modificheInVolo -= 1;
            if (esito && esito.ok) {
              segnalaModifica((esito.testo || "scheletro salvato") + (esito.avvisoRegistro ? " · MA: " + esito.avvisoRegistro : ""), "ok");
            } else {
              segnalaModifica("non ho salvato niente · " + ((esito && esito.motivo) || "motivo non dichiarato"), "errore");
            }
            return sincronizza(utente, { forza: true, motivo: "salva in libreria" }).then(() => esito);
          }, (e) => {
            modificheInVolo = Math.max(0, modificheInVolo - 1);
            segnalaModifica("salvataggio non riuscito: " + (e && e.message ? e.message : "errore"), "errore");
            return sincronizza(utente, { forza: true, motivo: "salvataggio non riuscito" }).then(() => ({ ok: false, motivo: e && e.message ? e.message : "errore" }));
          });
        },
        /* Passo 43 — «Copia da un altro programma»: accoda le righe in fondo
         * alla scheda scelta di QUESTO programma. Stessa riga di stato della
         * copia fra due schede, e la pagina si rilegge per mostrare le righe. */
        copiaDaAltroProgramma: (richiesta) => {
          modificheInVolo += 1;
          return editor.copiaDaAltroProgramma(richiesta).then((esito) => {
            modificheInVolo -= 1;
            if (esito && esito.ok) {
              segnalaModifica((esito.testo || "esercizi copiati") + (esito.avvisoRegistro ? " · MA: " + esito.avvisoRegistro : ""), "ok");
            } else {
              segnalaModifica((esito && (esito.motivo || esito.testo)) || "non ho scritto niente", "errore");
            }
            return sincronizza(utente, { forza: true, motivo: "copia da un altro programma" }).then(() => esito);
          }, (e) => {
            modificheInVolo = Math.max(0, modificheInVolo - 1);
            segnalaModifica("copia non riuscita: " + (e && e.message ? e.message : "errore"), "errore");
            return sincronizza(utente, { forza: true, motivo: "copia non riuscita" }).then(() => ({ ok: false, motivo: e && e.message ? e.message : "errore" }));
          });
        },
        /* Passo 21 — le progressioni custom (la funzione sta sopra: la usa
         * anche la pagina «Progressioni»). */
        onProgressioniCustom: salvaProgressioneCustom,
        /* 29/11/2026 — le formule tolte di mezzo nella libreria. */
        onPreferenzeLibreria: salvaPreferenzeLibreria,
        onAnnulla: () => {
          editor.annulla().then((esito) => {
            segnalaModifica(esito.ok
              ? "annullato \u00b7 " + ((esito.voce && esito.voce.campo === "programma") ? "programma attivo rimesso com'era" : doveVoce(esito.voce)) + (esito.voce && ["serie", "ripetizioni", "recupero", "tempo"].indexOf(String(esito.voce.campo || "")) !== -1 ? " torna a " + String(esito.voce.dopo == null ? "vuoto" : esito.voce.dopo) : "")
              : (esito.motivo || "non c'e' niente da annullare"), esito.ok ? "ok" : "errore");
            return sincronizza(utente, { forza: true, motivo: "annulla" });
          }, (e) => {
            segnalaModifica("annullamento non riuscito: " + (e && e.message ? e.message : "errore"), "errore");
          });
        },
        /* Passo 13 — il dato appena scritto sta a schermo SUBITO (lo mostra la
         * cella), la riga di stato dice quando, e la rilettura arriva una sola
         * volta a coda vuota: mai uno stato vecchio sopra una modifica fresca. */
        onCambia: (richiesta) => {
          modificheInVolo += 1;
          return editor.modifica(richiesta).then((esito) => {
            modificheInVolo -= 1;

            if (esito.ok) {
              // Passo 29: una cella salvata riattiva Annulla senza ridisegnare.
              const annullaB = doc.querySelector("#programma-attivo button.pg-undo");
              if (annullaB && richiesta && ["serie", "ripetizioni", "recupero", "tempo"].indexOf(richiesta.campo) !== -1) annullaB.disabled = !editor.annullabile;
              /* Passo 24 — il messaggio di Alice, con l'avviso del registro
               * se la voce non e' passata (il salvataggio resta valido). */
              const doppia = typeof editor.avvisoSchedaDoppia === "function" ? editor.avvisoSchedaDoppia() : "";
              segnalaModifica(testoEsito(richiesta, esito) + (esito.avvisoRegistro ? " · MA: " + esito.avvisoRegistro : "")
                + (doppia ? " · attenzione: " + doppia : ""), "ok");
            } else {
              segnalaModifica(esito.motivo || "non ho scritto niente", "errore");
              /* Passo 16/24 — una scrittura non riuscita puo' voler dire che il
               * dato a schermo non e' piu' quello del disco: qui si rilegge
               * DAVVERO (prima il commento lo diceva e il codice tornava senza
               * rileggere: cosi' il rifiuto per versione taceva in eterno). */
              return sincronizza(utente, { forza: true, motivo: "scrittura rifiutata" })
                .then(() => {
                  const programma = doc.querySelector("#programma-attivo");
                  if (rigaStato && programma && programma.parentNode) {
                    programma.parentNode.insertBefore(rigaStato, programma);
                    segnalaModifica(esito.motivo || "non ho scritto niente", "errore");
                    if (typeof rigaStato.scrollIntoView === "function") rigaStato.scrollIntoView({ block: "start" });
                  }
                  return { ok: false, motivo: esito.motivo || "non ho scritto niente" };
                });
            }
            /* Passo 36 — prima la rilettura che serve DAVVERO.
             *
             * Un campo che cambia le righe disegnate (progressione, aggiunta,
             * rimozione…) deve rileggere e ridisegnare, sempre: l'impronta
             * della pagina guarda la STRUTTURA (schede, id degli esercizi) e
             * non le settimane, quindi un «Applica progressione» che ha scritto
             * otto settimane nuove non cambiava l'impronta. Se in quel momento
             * c'era anche un controllo rimandato, il ramo qui sotto prendeva
             * la rilettura senza «forza», che usciva subito: la scrittura in B
             * era giusta e la tabella restava coi numeri vecchi.
             */
            if (chiedeRilettura(richiesta)) {
              return sincronizza(utente, { forza: true, motivo: "progressione" });
            }
            /* Passo 16 — il dato appena scritto e' gia' nella cella: non si
             * rilegge e non si ridisegna da zero. Se un controllo era stato
             * rimandato perche' si stava scrivendo, ora si puo' fare: l'impronta
             * (struttura) dira' se c'e' davvero qualcosa di nuovo. */
            if (rinvioAutomatico) { rinvioAutomatico = false; return sincronizza(utente, { motivo: "controllo rimandato" }); }
            return Object.assign({ ridisegnato: false }, esito);
          }, (e) => {
            /* Passo 24 — un rifiuto non puo' piu' bloccare la pagina: si
             * scende di uno, si dice la causa e si rilegge, cosi' la versione
             * a schermo torna quella del disco e i tasti riprendono a valere. */
            modificheInVolo = Math.max(0, modificheInVolo - 1);
            segnalaModifica("scrittura non riuscita: " + (e && e.message ? e.message : "errore"), "errore");
            return sincronizza(utente, { forza: true, motivo: "scrittura fallita" })
              .then(() => ({ ok: false, motivo: e && e.message ? e.message : "errore" }));
          });
        }
      }
    }));

    /* PASSO 4a — i campi vivi della testata: scarico (settimana e
     * percentuale), test, data di inizio, fase. I valori si leggono dai
     * documenti appena letti: dopo ogni scrittura la pagina rilegge e li
     * rimette a schermo, anche dopo un Annulla. */
    /* PASSO 4a — i campi vivi della testata: scarico (settimana e
     * percentuale), test, data di inizio, fase. I piani si raccolgono con la
     * funzione che usano anche i test: scrittura e lettura passano dalle
     * stesse chiavi, altrimenti il valore scritto sparisce dal campo. */
    /* 4d \u2014 il tasto \u00abApplica a tutte le schede\u00bb scrive fuori da onCambia:
     * dopo la scrittura la pagina deve rileggere, o la colonna dello scarico
     * resta quella di prima. */
    if (editor && typeof editor === "object") editor.rilegge = () => sincronizza(utente, { forza: true, motivo: "applica sett./scarico a tutte le schede" });
    const pianiSchede = pianiDalleSchede(schedeGrezze, {
      idProgramma: attivo && attivo.programma ? String(attivo.programma.id || "") : "",
      idProgrammaDoc: attivo && attivo.programma ? String(attivo.programma.docId || "") : ""
    });
    collegaPiano(doc, {
      editor: editor,
      piani: pianiSchede,
      programma: {
        /* Passo 15b — l'id del DOCUMENTO, non quello del meta: la scrittura
         * della testata cerca il documento in B e con «prg-…» non lo trovava. */
        id: attivo && attivo.programma ? String(attivo.programma.docId || attivo.programma.id || "") : "",
        inizio: rp.profilo.inizio,
        fase: nomePulito(rp.profilo.fase),
        /* Punto 15 — anche giorni, settimane e rotazione si scrivono dalla
         * stessa testata: i valori salvati arrivano qui, e il campo vuoto
         * vuol dire «non registrato», non zero. */
        giorni: rp.profilo.giorni,
        settimane: rp.profilo.durata,
        rotazione: rp.rotazione && rp.rotazione.fonte === "campo del programma"
          ? rp.rotazione.codici.join(" ")
          : "",
        /* Passo 16 — i due testi liberi, perché dopo il salvataggio la pagina
         * ridisegna e i campi devono ritrovare quello che è stato scritto. */
        descrizione: nomePulito(rp.profilo.descrizione),
        messaggio: nomePulito(rp.profilo.messaggio)
      },
      segnala: segnalaModifica,
      sincronizza: () => sincronizza(utente, { forza: true, motivo: "piano della scheda" })
    });

    /* Passo 21 — la pagina «Progressioni» del menu: la stessa libreria del
     * pannello (21 formule della riga, 13 della scheda, le custom), con Vedi,
     * Modifica e, per le custom, Elimina. Dal passo 31 le custom arrivano
     * dalla raccolta condivisa: le stesse da ogni programma. Si ridisegna a
     * ogni rilettura. */
    montaPaginaProgressioni(doc, {
      idProgramma: attivo && attivo.programma ? String(attivo.programma.docId || attivo.programma.id || "") : "",
      custom: progressioniCustom,
      salvaCustom: salvaProgressioneCustom,
      /* 29/11/2026 — «Elimina» sulle formule del v31: non si cancellano, si
       * nascondono (il documento `preferenze-libreria`), e si riportano con
       * un tasto solo. */
      nascoste: formuleNascoste,
      salvaPreferenze: salvaPreferenzeLibreria
    });

    if (nomeVoce) nomeVoce.textContent = attivo ? nomePulito(rp.profilo.nome) : "nessun programma letto";
    /* v2.30: #programma-strumenti rimosso in v2.27; niente riferimento residuo. */
    /* Il Logbook (passo 3c): le sedute vere dentro la carta del v31, nella
     * stessa forma del seme tolto; niente scritture, controlli spenti. */
    const lb = seduteLogbook(sedutePulite.sedute, { programmi: programmi.programmi || [], schedeV2, oggi: new Date(), escluse: sedutePulite.escluse, infoSedute: { documenti: sedute.documenti, senzaId: sedute.senzaId, duplicati: sedute.duplicati } });
    /* Passo 74 — le sedute salvate dal telefono entrano qui, accanto a quelle
     * della zona B, con la pillola 📲 telefono. Se il telefono non ha ancora
     * risposto non aggiungono niente: la zona B resta la sua. */
    lb.sedute = conTelefono(lb.sedute).sedute;
    if (win.BD_LB) {
      win.BD_LB_SEED = { fonte: lb.fonte, sedute: lb.sedute };
      win.BD_LB._prende(win.BD_LB_SEED);
      win.BD_LB.tutto();
      const ovSed = doc.getElementById("ov-sed");
      if (ovSed && win.BD_LB.chips) ovSed.innerHTML = win.BD_LB.chips();
      pilloleTelefono(doc, lb.sedute);
    }
    /* Passo 74 — la lettura del telefono parte una volta sola. Quando arriva,
     * Logbook e Curve si rifanno con le sedute trovate; se non arriva (o il
     * codice non c'è) non cambia niente e la zona B resta com'era. */
    if (utente && utente.uid) {
      avviaSeduteTelefono({
        documento: doc,
        finestra: win,
        sdk: win.firebase,
        utente: utente,
        suLettura: () => {
          if (win.BD_SETTIMANA) { win.BD_SETTIMANA.sedute = unisciSedutePubblicazione(win.BD_SETTIMANA.sedute); try{win.dispatchEvent(new win.Event("bd-sedute"));}catch(e){} }
          const conTel = ripetiConTelefono();
          if (!conTel || !win.BD_LB) return;
          win.BD_LB_SEED = { fonte: lb.fonte, sedute: conTel.sedute };
          win.BD_LB._prende(win.BD_LB_SEED);
          win.BD_LB.tutto();
          const ovSed2 = doc.getElementById("ov-sed");
          if (ovSed2 && win.BD_LB.chips) ovSed2.innerHTML = win.BD_LB.chips();
          pilloleTelefono(doc, conTel.sedute);
          if (typeof win.BD_RIDISEGNA_CURVE === "function") win.BD_RIDISEGNA_CURVE(conTel.sedute);
          if (typeof win.BD_RIDISEGNA_VOLUME === "function") win.BD_RIDISEGNA_VOLUME(conTel.sedute);
          if (typeof win.BD_RIDISEGNA_PROGRESSIONI === "function") win.BD_RIDISEGNA_PROGRESSIONI(conTel.sedute);
          if (typeof win.BD_RIDISEGNA_DASHBOARD === "function") win.BD_RIDISEGNA_DASHBOARD(conTel.sedute);
          if (typeof win.BD_RIDISEGNA_PIANIFICAZIONE === "function") win.BD_RIDISEGNA_PIANIFICAZIONE(conTel.sedute);
          win.BD_SEDUTE_VIVE = () => conTel.sedute;
        }
      });
    }
    /* L'Archivio (passo 3b): la tabella del v31 con i programmi veri.
     * Passo 42 — «Guarda» apre il programma in sola lettura; il confronto è
     * sempre con il programma in uso, che qui è quello aperto in Programmi. */
    const corpoArchivio = doc.getElementById("archivio-corpo");
    if (corpoArchivio) {
      const gruppoInUso = attivo && attivo.programma
        ? schedePerProgramma(schedeV2, profiloProgramma(attivo.programma)).gruppo : null;
      /* Passo 111 — la stessa lista serve alla tabella e al tasto «Esporta
       * archivio» in testa: si calcola una volta sola. */
      const righeArchivio = elencoArchivio(programmi.programmi || [], { attivoId: attivo ? String(attivo.programma.id || "") : "", schedeV2, sedute: lb.sedute });
      const tastoArchivio = doc.getElementById("ar-esporta");
      if (tastoArchivio && !tastoArchivio.dataset.legato) {
        tastoArchivio.dataset.legato = "1";
        tastoArchivio.addEventListener("click", () => {
          const esito = esportaArchivio(doc, righeArchivio, { oggi: new Date() });
          if (esito.ok === true) {
            segnalaModifica("Archivio scaricato: " + esito.programmi + " programmi in un file · " + esito.nomeFile, "ok");
          } else {
            segnalaModifica(esito.motivo || "non ho potuto scaricare l'archivio", "errore");
          }
        });
      }
      renderArchivio(doc, corpoArchivio, {
        righe: righeArchivio,
        apri: (riga) => apriConsultabile(doc, {
          programma: riga.programma,
          gruppo: riga.gruppo,
          attivo: attivo && attivo.programma
            ? { programma: attivo.programma, gruppo: gruppoInUso } : null,
          nomeInUso: rp.profilo ? nomePulito(rp.profilo.nome) : "",
          bottone: null,
          onSalvaCome: salvaComeNuovoProgramma
        }),
        /* Passo 25 — UN cestino per programma, in questa tabella. Eliminando,
         * il documento del programma resta in B con il marchio `eliminato`:
         * sparisce da Archivio, Cambia, Confronto, Prospetto e non risulta più
         * attivo. Prima la conferma dice cosa esce e cosa non si tocca; il
         * programma in uso ha il tasto spento e l'editor lo rifiuta comunque. */
        elimina: (riga, richiesta) => {
          modificheInVolo += 1;
          return editor.eliminaProgramma(Object.assign({}, richiesta, {
            idProgramma: String(riga.id || ""),
            attivo: riga.attivo === true
          })).then((esito) => {
            modificheInVolo = Math.max(0, modificheInVolo - 1);
            if (esito && esito.ok) {
              segnalaModifica((esito.testo || "programma eliminato") + (esito.avvisoRegistro ? " \u00b7 MA: " + esito.avvisoRegistro : ""), "ok");
            } else {
              segnalaModifica((esito && esito.motivo) || "non ho scritto niente", "errore");
            }
            return sincronizza(utente, { forza: true, motivo: "programma eliminato" }).then(() => esito);
          }, (e) => {
            modificheInVolo = Math.max(0, modificheInVolo - 1);
            segnalaModifica("programma non eliminato: " + (e && e.message ? e.message : "errore"), "errore");
            return sincronizza(utente, { forza: true, motivo: "eliminazione non riuscita" }).then(() => ({ ok: false, motivo: e && e.message ? e.message : "errore" }));
          });
        },
        /* Passo 35 — «Esporta esercizi» sulla riga del programma: lo stesso
         * file che si scarica da Programmi, senza doverlo prima aprire. */
        esporta: (riga) => {
          const esito = esportaProgramma(doc, {
            profilo: profiloProgramma(riga.programma),
            schede: riga.gruppo && riga.gruppo.schede,
            archiviate: riga.gruppo && riga.gruppo.archiviate
          });
          if (esito.ok === true) {
            segnalaModifica("File scaricato: " + esito.esercizi + " esercizi da " + esito.schede + " schede · " + esito.nomeFile, "ok");
          } else {
            segnalaModifica(esito.motivo || "non ho potuto scaricare il file", "errore");
          }
        }
      });
    }
    /* B.14f: il volume è solo quello programmato (le schede).
     * Passo 43 — le due pagine dicono SU COSA contano: il nome del programma
     * arriva qui, e la scheda la sceglie il selettore (o resta «tutte»). */
    /* Passo 104 — il Riepilogo volume nella forma della foto: le sedute del
     * registro e i chili dei gruppi si leggono dal Logbook (le stesse sedute
     * di qui sopra, telefono compreso: nessuna lettura nuova), le serie a
     * settimana restano quelle delle schede. Il distretto di un nome lo
     * risolve la stessa funzione delle Curve di forza (catalogo vivo, poi le
     * categorie a mano, poi la mappa di B): un nome spostato nel Database
     * conta dove Alice l'ha messo. */
    const disegnaVolume = (seduteVolume) => renderVolume(doc, doc.querySelector("#rv-vivo"), rp.schede, {
      quante: 8,
      programma: rp.profilo && rp.profilo.presente ? nomePulito(rp.profilo.nome) : "",
      /* Passo 44 — la settimana che sta facendo: la stessa della Dashboard. */
      settimanaCorrente: settimanaBlocco && settimanaBlocco.numero ? settimanaBlocco.numero : null,
      sedute: seduteVolume,
      distrettoDi: risolutoreDistretti({
        catalogo: win.BD_CATALOGO || null,
        categorie: win.BD_CATEGORIE || null,
        alias: win.BD_ALIAS || null
      })
    });
    disegnaVolume(lb.sedute);
    /* Passo 104 — quando arrivano le sedute del telefono il registro si rifà,
     * come fanno le Curve: le sedute del telefono sono sedute vere. */
    win.BD_RIDISEGNA_VOLUME = disegnaVolume;
    /* Passo 107 — «Progressioni» nella forma della foto 13: la linea dei blocchi
     * con i mesi, le barre delle serie per settimana e la linea dell'intensità
     * in RM. Il volume è lo stesso conto del Riepilogo volume, quindi il blocco
     * in corso si conta sulle STESSE schede (`rp.schede`); i blocchi prima sono
     * i programmi chiusi già letti (`schedeV2`), ognuno col suo nome e la sua
     * data d'inizio — l'app un blocco lo chiama programma, e i mesocicli con un
     * nome non sono nel dato. Nessuna lettura nuova: sono le stesse del Volume e
     * dell'Archivio. L'intensità non passa da nessuna percentuale di 1RM: sono
     * le ripetizioni prescritte. */
    const gruppoProgramma = (p, attivoQ) => {
      const profilo = profiloProgramma(p);
      if (!profilo.presente) return null;
      /* Il gruppo delle schede si cerca con la funzione tollerante di sempre
       * (id nudo o id del documento): un programma senza schede resta fuori e
       * la pagina dice perché. */
      const cerca = schedePerProgramma(schedeV2, profilo).gruppo;
      const sue = attivoQ && Array.isArray(rp.schede) && rp.schede.length
        ? rp.schede
        : (cerca && Array.isArray(cerca.schede) ? cerca.schede : []);
      return {
        id: profilo.id,
        nome: nomePulito(profilo.nome),
        inizio: profilo.inizio,
        durata: profilo.durata,
        attivo: attivoQ,
        ordine: String(p.createdAt || p.created || profilo.aggiornato || ""),
        schede: sue
      };
    };
    const datiProgressioni = () => {
      const elenco = Array.isArray(programmi.programmi) ? programmi.programmi : [];
      const attivoId = attivo && attivo.programma ? String((rp.profilo && rp.profilo.id) || "") : "";
      const gruppi = [];
      let vistoAttivo = false;
      elenco.forEach((p) => {
        const profilo = profiloProgramma(p);
        if (!profilo.presente || profilo.archiviato || profilo.bozza) return;
        const attivoQ = attivoId !== "" && String(profilo.id || "") === attivoId;
        if (attivoQ) vistoAttivo = true;
        const g = gruppoProgramma(p, attivoQ);
        if (g) gruppi.push(g);
      });
      /* Il blocco in corso c'è sempre: se l'elenco dei programmi non lo porta
       * (una lettura a metà), si aggiunge con quello che la pagina ha in mano. */
      if (!vistoAttivo && attivo && attivo.programma) {
        const g = gruppoProgramma(attivo.programma, true);
        if (g) gruppi.push(g);
      }
      return gruppi;
    };
    /* La tab si aggancia ALLA PRIMA APERTURA, non al caricamento: la pagina
     * disegna un grafico e due carte che servono solo a chi guarda questa tab,
     * e montarle all'avvio sposta il montaggio del resto (l'accesso compreso) —
     * la lezione del passo 106. Chi apre la tab trova i dati già qui; se è già
     * aperta quando i dati arrivano, `__BD_APRI_PROGRESSIONI` la disegna. */
    win.BD_RIDISEGNA_PROGRESSIONI = (seduteProgressioni) => renderProgressioni(doc, doc.querySelector("#pv-vivo"), datiProgressioni(), {
      programma: rp.profilo && rp.profilo.presente ? nomePulito(rp.profilo.nome) : "",
      settimanaCorrente: settimanaBlocco && settimanaBlocco.numero ? settimanaBlocco.numero : null,
      /* L'intensità sono i chili delle sedute: le stesse del Logbook, telefono
       * compreso. Nessuna lettura nuova. */
      sedute: Array.isArray(seduteProgressioni) ? seduteProgressioni : (lb.sedute || [])
    });
    if (typeof win.__BD_APRI_PROGRESSIONI === "function") {
      try { win.__BD_APRI_PROGRESSIONI(); } catch (eProg) { /* la tab resta com'è */ }
    }
    /* Passo 94 — la ciambella del Quadro atleta sullo stesso conteggio del
     * Riepilogo volume: se i due numeri non coincidono è un difetto. */
    pitturaCiambella(doc, rp.schede, { quante: 8 });
    /* Passo 106 — le due colonne del Database che vengono dai dati: le serie
     * prescritte dalle schede del programma attivo e l'ultimo carico dal
     * Logbook. Sono le stesse schede e le stesse sedute già lette qui sopra:
     * nessuna lettura nuova. I dati restano qui anche per chi apre la tab più
     * tardi: la tab si aggancia alla prima apertura (vedi `apriDatabase`), non
     * al caricamento della pagina. */
    win.BD_DATI_DATABASE = { schede: rp.schede || [], sedute: lb.sedute || [] };
    if (win.BD_DATABASE && typeof win.BD_DATABASE.pitta === "function") {
      try { win.BD_DATABASE.pitta(win.BD_DATI_DATABASE); } catch (e2) { /* la tab resta com'è */ }
    }
    /* B.14k: la Specializzazione conta dal programma attivo, stessa regola del Riepilogo volume. */
    /* Passo 45 — la curva di forza: carico massimo per seduta, dal Logbook.
     * Passo 48 — la pagina rifatta sul mockup ha bisogno anche delle schede
     * (vista atleta) e del nome del programma. Stesse letture di prima: qui
     * non si aggiunge nessun documento letto. */
    const disegnaCurve = (sedute) => renderCurvaForza(doc, doc.querySelector("#cv-real"), sedute, {
      schede: rp.schede,
      programma: rp.profilo && rp.profilo.presente ? nomePulito(rp.profilo.nome) : "",
      settimana: settimanaBlocco && settimanaBlocco.numero ? settimanaBlocco.numero : 0,
      settimane: rp.profilo && rp.profilo.durata ? rp.profilo.durata : 0,
      /* Passo 54 — «Nomi da sistemare»: le categorie assegnate a mano
       * stanno nel documento del catalogo che la pagina Database legge già.
       * Qui si rilegge quello stesso documento (nessuna raccolta nuova) e si
       * scrive con il controllo di versione, come fa il Database. */
      categorie: win.BD_CATEGORIE || null,
      /* Passo 55 — i nomi uniti: le sedute vecchie contano nel distretto del
       * nome che resta. */
      alias: win.BD_ALIAS || null,
      caricaCategorie: () => leggiCatalogoEsercizi(db, utente.uid).then((letto) => {
        const datiCatalogo = letto && letto.dati && typeof letto.dati === "object" ? letto.dati : {};
        pubblicaCatalogo(win, datiCatalogo);
        return leggiEserciziCustom(datiCatalogo).categorie;
      }, () => null),
      salvaDistretto: (nome, distretto) => leggiCatalogoEsercizi(db, utente.uid).then((letto) => {
        const datiCatalogo = letto && letto.dati && typeof letto.dati === "object" ? letto.dati : {};
        const versione = Number(datiCatalogo.versione) || 0;
        const lettoOra = leggiEserciziCustom(datiCatalogo);
        const mappa = Object.assign(Object.create(null), lettoOra.categorie);
        mappa[normalizzaNome(nome)] = distretto;
        const documento = documentoConEsercizi(datiCatalogo, lettoOra.custom, mappa, lettoOra.extra, lettoOra.alias, lettoOra.ignorati);
        return Promise.resolve(salvaCatalogoEserciziConVersione(db, utente.uid, documento, versione))
          .then((esito) => {
            pubblicaCatalogo(win, documento);
            return esito;
          });
      })
    });
    /* Passo 74 — le Curve leggono le stesse sedute del Logbook, telefono
     * compreso; il disegno si può rifare quando la lettura arriva. */
    disegnaCurve(lb.sedute);
    win.BD_RIDISEGNA_CURVE = disegnaCurve;
    /* Passo 108 — la Dashboard non ha più numeri scritti a mano: il carico
     * della settimana e il trend per gruppo muscolare si contano dalle stesse
     * sedute del Logbook (telefono compreso), e dove il dato non c'è la riga
     * lo dice. Stesso conto delle Curve: nessuna lettura nuova. */
    const pittaDashboardViva = (seduteVive) => {
      try {
        const curve = datiCurve(Array.isArray(seduteVive) ? seduteVive : lb.sedute, {
          catalogo: win.BD_CATALOGO && win.BD_CATALOGO.length ? win.BD_CATALOGO : null,
          categorie: win.BD_CATEGORIE || null,
          alias: win.BD_ALIAS || null
        });
        pittaCarico(doc, caricoSettimana(curve));
        pittaTrend(doc, trendDistretti(curve));
      } catch (e) { /* la Dashboard resta com'è */ }
      try { pittaSonnoPassi(doc, win.BD_TELEFONO_SCHERMATE || null); } catch (e) { /* idem */ }
      try { pittaDistrettiSpecializzazione(doc, null); } catch (e) { /* idem */ }
    };
    win.BD_RIDISEGNA_DASHBOARD = pittaDashboardViva;
    pittaDashboardViva(lb.sedute);
    if (!win.__bdDashboardTelefono) {
      win.__bdDashboardTelefono = true;
      /* Il documento del giorno arriva dopo (check-in e sedute): quando c'è,
       * la carta Sonno & passi e il carico si rifanno con i dati veri. */
      win.addEventListener("bd-schermate-telefono", (ev) => {
        try {
          const elenco = ev && ev.detail && Array.isArray(ev.detail.elenco) ? ev.detail.elenco : [];
          win.BD_TELEFONO_SCHERMATE = schermateDaDocumenti(elenco);
        } catch (e) { win.BD_TELEFONO_SCHERMATE = null; }
        try { pittaSonnoPassi(doc, win.BD_TELEFONO_SCHERMATE); } catch (e) { /* la carta resta com'è */ }
        if (typeof win.BD_RIDISEGNA_DASHBOARD === "function") {
          try { win.BD_RIDISEGNA_DASHBOARD(typeof win.BD_SEDUTE_VIVE === "function" ? win.BD_SEDUTE_VIVE() : null); } catch (e) { /* idem */ }
        }
      });
    }
    /* Passo 49 — la pagina è piena: il fumetto della Diva si riposiziona dopo
     * il disegno (e si chiude se non c'è un posto libero) invece di restare
     * sopra la colonna della Lettura. Il richiamo c'è anche dentro
     * renderCurvaForza, a ogni cambio linguetta; questo copre il primo giro. */
    if (win.BDDIVA && typeof win.BDDIVA.sistema === "function") win.BDDIVA.sistema(false);
    renderSpecializzazione(doc, doc.querySelector("#sp-corpo"), rp.schede, {
      quante: 8,
      programma: rp.profilo && rp.profilo.presente ? nomePulito(rp.profilo.nome) : "",
      settimanaCorrente: settimanaBlocco && settimanaBlocco.numero ? settimanaBlocco.numero : null,
      /* Passo 100 — il muscolo cliccabile apre i suoi numeri: le sedute sono le
       * stesse del Logbook lette qui sopra (nessuna lettura nuova), e la
       * rotazione e' quella del programma, per dire «Scheda B · giorno 2». */
      sedute: lb.sedute,
      rotazione: rp.rotazione && Array.isArray(rp.rotazione.codici) ? rp.rotazione.codici : [],
      giorniSettimana: rp.profilo && rp.profilo.giorni ? rp.profilo.giorni : null
    });
    notaLogbook(doc, lb);
    /* Passo 23 — i tre numeri che erano scritti a mano. */
    aggiornaTestataDashboard(doc, rp, settimanaBlocco, attivo);
    aggiornaNastroEsercizi(doc, rp, lb.sedute, Boolean(attivo && attivo.programma));
    mostraVersione(doc, {
      build: win.BD_B && win.BD_B.build,
      schede: rp.schede ? rp.schede.length : null,
      esercizi: conteggioCatalogoB()
    });
    rimettiScorrimento(doc, win, scorrimentoPrima);
    return { ridisegnato: true };
  };

  /* Passo 16 — onAuthStateChanged torna anche quando l'SDK rinnova il token,
   * con lo stesso utente: quel giro non e' un motivo per rileggere e
   * ridisegnare. Il primo (o un cambio di account) legge; i successivi passano
   * dal controllo d'impronta, che con i dati uguali non tocca la pagina. */
  doc.addEventListener("focusout", (evento) => {
    /* Spostarsi da un campo all'altro della stessa carta non è «ho finito»:
     * senza questa riga ogni passaggio faceva rileggere e ridisegnare tutto, e
     * il testo appena scritto spariva. */
    const verso = evento && evento.relatedTarget;
    if (verso && verso.closest && verso.closest("#programma-attivo")) return;
    if (!rinvioAutomatico || modificheInVolo > 0 || sincronizzazione !== null) return;
    rinvioAutomatico = false;
    setTimeout(() => {
      if (typeof sincronizzaEsterno === "function" && utenteCorrente) sincronizzaEsterno(utenteCorrente);
    }, 0);
  }, true);
  /* ---------- Passo 23 — il ripristino mirato (?ripristina=) ------------- */
  const ripristina = new URLSearchParams(win.location.search).get("ripristina");
  let ripristinoGiaperto = false;

  function descrizioneVoce(v) {
    const t = String(v.tipo || "");
    const nome = nomePulito(v.esercizio || "");
    if (t === "modifica-progressione") return "progressione «" + (v.nomeProgressione || v.progressione || "") + "» su " + nome;
    if (t === "modifica-progressione-scheda") return "progressione «" + (v.nomeProgressione || "") + "» su " + ((v.righe || []).length) + " righe";
    if (t === "cancella-riga") return "riga tolta: " + nome;
    if (t === "sostituzione-riga") return "sostituzione: " + nome;
    if (t === "superserie") return "superserie: " + nome;
    if (t === "modifica-serie-ripetizioni") return "S" + (v.settimana || "?") + " " + String(v.campo || "") + " di " + nome;
    if (t === "modifica-rec-tut") return (v.campo === "recupero" ? "Rec" : "TUT") + " di " + nome;
    return t || "voce";
  }

  async function apriRipristino(idCercata) {
    if (!utenteCorrente || !editorCorrente) return;
    let registro = [];
    try { registro = await leggiZonaB(db, utenteCorrente.uid, "registro"); } catch (e) { registro = []; }
    const tutte = (Array.isArray(registro) ? registro : [])
      .filter((d) => d && d.dati && TIPI_RIPRISTINABILI.indexOf(String(d.dati.tipo || "")) !== -1)
      .map((d) => Object.assign({}, d.dati, { idVoce: String(d.dati.idVoce || d.id || "") }));
    const rifatte = {};
    (Array.isArray(registro) ? registro : []).forEach((d) => {
      if (d && d.dati && d.dati.annullaDi) rifatte[String(d.dati.annullaDi)] = true;
    });
    const voci = tutte
      .filter((v) => !rifatte[v.idVoce] && (!idCercata || v.idVoce === idCercata))
      .sort((a, b) => String(b.quando || "").localeCompare(String(a.quando || "")));
    const vecchio = doc.getElementById("pannello-ripristino");
    if (vecchio) vecchio.remove();
    const velo = doc.createElement("div");
    velo.id = "pannello-ripristino";
    velo.setAttribute("style", "position:fixed;inset:0;z-index:99991;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.55)");
    const carta = doc.createElement("div");
    carta.setAttribute("style", "background:var(--card,#181822);border:1px solid var(--line,#2a2a38);border-radius:18px;padding:22px 24px;max-width:540px;max-height:70vh;overflow:auto;color:var(--text,#eee);font-size:13px;line-height:1.5");
    const t1 = doc.createElement("div");
    t1.setAttribute("style", "font-size:16px;font-weight:800;margin-bottom:4px");
    t1.textContent = "Ripristino dai valori di prima";
    const t2 = doc.createElement("div");
    t2.setAttribute("style", "opacity:.65;margin-bottom:14px");
    t2.textContent = idCercata
      ? "voce " + idCercata + ": i valori tornano quelli di prima, con una voce nuova nel registro (versione +1). Niente si cancella."
      : "le voci di registro ancora annullabili, dalla più recente: il ripristino riscrive i valori di prima con una voce nuova (versione +1). Niente si cancella.";
    carta.appendChild(t1);
    carta.appendChild(t2);
    if (!voci.length) {
      const vuoto = doc.createElement("div");
      vuoto.setAttribute("style", "opacity:.75");
      vuoto.textContent = idCercata
        ? "nel registro non c'e' nessuna voce ancora annullabile con l'id " + idCercata + "."
        : "nel registro non c'e' nessuna voce ancora annullabile.";
      carta.appendChild(vuoto);
    }
    voci.forEach((v) => {
      const riga = doc.createElement("div");
      riga.setAttribute("style", "border-top:1px solid var(--line,#2a2a38);padding:10px 0");
      const q = doc.createElement("div");
      q.textContent = String(v.quando || "senza data").replace("T", " ").replace(/..*/, "") + " · " + descrizioneVoce(v);
      riga.appendChild(q);
      const idv = doc.createElement("div");
      idv.setAttribute("style", "opacity:.55;font-size:11px;margin:2px 0 8px");
      idv.textContent = v.idVoce;
      riga.appendChild(idv);
      const bottone = doc.createElement("button");
      bottone.type = "button";
      bottone.textContent = "Ripristina i valori di prima";
      bottone.setAttribute("style", "font:700 13px/1 inherit;font-family:inherit;color:var(--text,#eee);background:var(--card-2,#20202c);border:1px solid var(--lav,#8b8bf5);border-radius:10px;padding:9px 14px;cursor:pointer");
      bottone.addEventListener("click", () => {
        bottone.disabled = true;
        bottone.textContent = "scrittura in corso…";
        editorCorrente.annullaVoce(v.idVoce).then((esito) => {
          if (esito.ok) {
            segnalaModifica("ripristinato · " + descrizioneVoce(esito.voce || v) + " torna ai valori di prima" + (esito.avvisoRegistro ? " · MA: " + esito.avvisoRegistro : ""), "ok");
            velo.remove();
            if (typeof sincronizzaEsterno === "function") sincronizzaEsterno(utenteCorrente, { forza: true, motivo: "ripristino" });
          } else {
            bottone.disabled = false;
            bottone.textContent = "Ripristina i valori di prima";
            const why = doc.createElement("div");
            why.setAttribute("style", "color:var(--pink,#f06292);margin-top:6px");
            why.textContent = esito.motivo || "non ho scritto niente";
            riga.appendChild(why);
          }
        }).catch((e) => {
          bottone.disabled = false;
          bottone.textContent = "Ripristina i valori di prima";
          const why = doc.createElement("div");
          why.setAttribute("style", "color:var(--pink,#f06292);margin-top:6px");
          why.textContent = "ripristino non riuscito: " + (e && e.message ? e.message : "errore");
          riga.appendChild(why);
        });
      });
      riga.appendChild(bottone);
      carta.appendChild(riga);
    });
    const chiudiB = doc.createElement("button");
    chiudiB.type = "button";
    chiudiB.textContent = "Chiudi";
    chiudiB.setAttribute("style", "margin-top:14px;font:700 13px/1 inherit;font-family:inherit;color:var(--text,#eee);background:transparent;border:1px solid var(--line,#2a2a38);border-radius:10px;padding:9px 14px;cursor:pointer");
    chiudiB.addEventListener("click", () => velo.remove());
    carta.appendChild(chiudiB);
    velo.appendChild(carta);
    doc.body.appendChild(velo);
  }

  let uidLetto = null;
  /* Passo 18 — se l'SDK non risponde entro tre secondi la pagina non resta
   * muta: mostra la carta dicendo che sta ancora controllando. Se poi la
   * sessione arriva, la carta sparisce come sempre. */
  let primoStato = false;
  const svegliaAccesso = setTimeout(() => {
    if (primoStato) return;
    carta.mostra(fattiAccesso({ lento: true }));
  }, 3000);

  ascoltaStato(auth, (utente) => {
    primoStato = true;
    clearTimeout(svegliaAccesso);
    /* Fase 1 (privacy e accesso): sul PC vale solo un account Google vero.
     * La sessione anonima creata dalla versione telefono (stessa app
     * Firebase, stessa origine) NON sblocca più il PC: vale come nessuna
     * sessione e la carta chiede l'accesso Google, dicendo il perché. */
    if (!utenteGoogleValido(utente)) {
      uidLetto = null;
      utenteCorrente = null;
      utenteInUso = null;
      anagraficaLetta = false;
      stato.impronta = null;
      carta.mostra(fattiAccesso({ motivo: motivoAccessoPc(utente) }));
      return;
    }
    carta.nascondi();
    /* L'accesso è verificato: via il velo iniziale che copriva la pagina
     * fin dal primo disegno (niente anteprima della dashboard). */
    const veloIniziale = doc.getElementById("veloAccessoIniziale");
    if (veloIniziale) veloIniziale.remove();
    /* L'email in Dati cliente viene dall'account entrato, non dal codice:
     * nel file pubblico non c'è più nessun indirizzo scritto a mano. */
    try {
      const mail = doc.querySelector("[data-dc-mail]");
      if (mail) mail.textContent = String(utente.email || "email non registrata");
    } catch (e) { /* la pagina senza Dati cliente non è un errore */ }
    /* La sessione c'è: si ricorda l'email (solo quella) per la prossima volta
     * in cui cadrà. Sessione e promemoria vivono su due piani diversi. */
    ricordaAccesso(memoria, utente, null, prefisso);
    utenteCorrente = utente;
    utenteInUso = utente;
    /* Passo 25 — Impostazioni deve dire lo stato vero: chi sei entrata e
     * quando la lettura è riuscita. La riga del v31 diceva «non collegato»
     * proprio sulla parte che funziona. */
    try {
      const riga = doc.getElementById("st-sync-firebase");
      if (riga) riga.textContent = "collegato · " + String(utente.email || utente.uid || "");
      const tastoVerifica = doc.getElementById("st-verifica");
      if (tastoVerifica && tastoVerifica.dataset.vivo !== "1") {
        tastoVerifica.dataset.vivo = "1";
        tastoVerifica.addEventListener("click", () => {
          const r = doc.getElementById("st-sync-firebase");
          if (r) r.textContent = "collegato · " + String(utente.email || utente.uid || "") + " · lettura " + new Date().toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
          const n = doc.getElementById("st-sync-net");
          if (n) n.textContent = navigator.onLine ? "online" : "offline";
          tastoVerifica.textContent = "verificato";
          setTimeout(() => { tastoVerifica.textContent = "Verifica connessione"; }, 2000);
        }, true);
      }
    } catch (e) { /* se la pagina non ha Impostazioni non è un errore */ }
    /* Passo 26/30 — l'anagrafica si scrive: la scrittura vive qui (db + uid),
     * il montaggio dei tasti sta fuori, a caricamento pagina, così i tasti
     * rispondono anche se questa callback non è ancora passata. */
    globalThis.BD_SALVA_ANAGRAFICA = async (campo, valore, prima) => {
      const esito = voceAnagrafica({ campo, prima, dopo: valore, versionePrima: contatoriAnagrafica[campo] || 0 });
      if (!esito.ok) throw new Error(esito.motivo || "valore non valido");
      const quando = String(esito.voce.quando).replace(/[^0-9]/g, "").slice(0, 17);
      const id = "mod-" + quando + "-" + campo + "-v" + esito.voce.versioneDopo;
      await scriviVoceRegistro(db, utente.uid, id, senzaUndefined(esito.voce));
      contatoriAnagrafica[campo] = esito.voce.versioneDopo;
      statoAnagrafica[campo] = valore;
      try { aggiornaProfiloCalcoli(window, { anagraficaPc: statoAnagrafica }); } catch (e) { /* niente */ }
      return true;
    };
    /* Passo 19 — «Esporta modifiche» in Impostazioni scarica il registro VERO:
     * si legge da B al momento del clic, così il file è quello di adesso e non
     * l'ultimo visto. Se la sessione non è più questa, si rifiuta invece di
     * consegnare il registro di un altro account. */
    globalThis.BD_REGISTRO_B = async () => {
      if (!utenteCorrente || utenteCorrente.uid !== utente.uid) throw new Error("entra con Google: il registro delle modifiche sta in B");
      const letto = await leggiZonaB(db, utente.uid, "registro");
      registroLetto = Array.isArray(letto) ? letto : [];
      return registroLetto;
    };
    /* Passo 34 — la pagina Scheletri legge e scrive la sua raccolta: db e uid
     * vivono qui, la pagina chiede e basta. La scrittura passa dalla stessa
     * strada della scheda (salvaScheletroDalCostruttore → scritture-b). */
    /* La pagina riceve i documenti interi: le serve il dettaglio (schede ed
     * esercizi) oltre ai conteggi, e così non si legge due volte. */
    globalThis.BD_LEGGI_SCHELETRI = async () => leggiScheletriB(db, utente.uid);
    globalThis.BD_SALVA_SCHELETRO = (documento, opzioni) => salvaScheletroCostruito(documento, { db, uid: utente.uid, id: opzioni && opzioni.id }).then((esito) => {
      /* Il salvataggio cambia la raccolta: la pagina Programmi la rilegge, così
       * il suo elenco non resta indietro (era il caso dello scheletro «che non
       * compare in Programma 1»). */
      if (esito && esito.ok && typeof globalThis.BD_RICARICA === "function") globalThis.BD_RICARICA("scheletro salvato");
      return esito;
    });
    /* Rinominare uno scheletro: si rilegge, si cambia il nome, si riscrive.
     * Passa da scritture-b come tutto il resto. */
    globalThis.BD_RINOMINA_SCHELETRO = async (id, nome) => {
      const idSk = String(id == null ? "" : id);
      const nuovo = String(nome == null ? "" : nome).trim();
      if (!idSk) return { ok: false, motivo: "manca lo scheletro da rinominare" };
      if (!nuovo) return { ok: false, motivo: "il nome non può restare vuoto" };
      const letto = await leggiScheletroB(db, utente.uid, idSk);
      if (!letto || !letto.esiste) return { ok: false, motivo: "lo scheletro non è più nella raccolta" };
      const dati = Object.assign({}, letto.dati || {}, { nome: nuovo, aggiornatoIl: new Date().toISOString() });
      await salvaScheletroConVersione(db, utente.uid, idSk, dati);
      if (typeof globalThis.BD_RICARICA === "function") globalThis.BD_RICARICA("scheletro rinominato");
      return { ok: true, id: idSk, nome: nuovo };
    };
    globalThis.BD_ELIMINA_SCHELETRO = async (id) => {
      const idSk = String(id == null ? "" : id);
      if (!idSk) return { ok: false, motivo: "manca lo scheletro da eliminare" };
      await eliminaScheletroB(db, utente.uid, idSk);
      if (typeof globalThis.BD_RICARICA === "function") globalThis.BD_RICARICA("scheletro eliminato");
      return { ok: true, id: idSk };
    };
    /* Passo 35 — da uno scheletro nasce un programma NUOVO, in bozza: qui si
     * costruiscono e si scrivono solo documenti nuovi, niente che esista già. */
    globalThis.BD_CREA_PROGRAMMA = (scheletro, richiesta) => {
      const r = richiesta || {};
      /* Il nome che scrive lei diventa il nome del programma: si legge con le
       * parentesi perché è un valore da salvare, non un testo da disegnare. */
      const piano = programmaDaScheletro(scheletro, { nome: r["nome"], descrizione: r["descrizione"], quando: new Date() });
      if (!piano.ok) return Promise.resolve(piano);
      return scriviProgrammaNuovo(db, utente.uid, piano).then((esito) => {
        /* Il programma nuovo deve comparire subito in «Cambia» e in Programmi:
         * senza questa rilettura la pagina restava con l'elenco di prima. */
        if (esito && esito.ok && typeof globalThis.BD_RICARICA === "function") globalThis.BD_RICARICA("programma nuovo");
        return esito;
      });
    };
    if (globalThis.BD_SCHELETRI_PAGINA && typeof globalThis.BD_SCHELETRI_PAGINA.ricarica === "function") {
      globalThis.BD_SCHELETRI_PAGINA.ricarica();
    }

    /* Passo 29 — il quaderno: gli altri campi dell'anamnesi si scrivono, una
     * voce di registro per campo. «Patologie o infortuni» resta al suo modulo,
     * che da lì ricava le articolazioni. */
    try {
      const statoPcQuaderno = Object.assign(quadernoDalRegistro(registroLetto), statoQuaderno);
      window.BD_QUADERNO_PC = statoPcQuaderno;
      const montati = montaQuaderno(doc, {
        stato: risolviAnamnesi(statoPcQuaderno, anamnesiTelefono()),
        onSalva: async (campo, dopo, prima) => {
          const esito = voceQuaderno({ campo, prima, dopo, versionePrima: contatoriQuaderno[campo] || 0 });
          if (!esito.ok) throw new Error(esito.motivo || "testo non valido");
          const quando = String(esito.voce.quando).replace(/[^0-9]/g, "").slice(0, 17);
          const id = "mod-" + quando + "-" + campo + "-v" + esito.voce.versioneDopo;
          await scriviVoceRegistro(db, utente.uid, id, senzaUndefined(esito.voce));
          contatoriQuaderno[campo] = esito.voce.versioneDopo;
          statoQuaderno[campo] = { valore: dopo, quando: esito.voce.quando };
          window.BD_QUADERNO_PC = Object.assign({}, window.BD_QUADERNO_PC || {}, statoQuaderno);
          return true;
        }
      });
      if (montati.length) stato.quaderno = montati.length;
    } catch (e) { /* il quaderno resta com'è */ }
    if (uidLetto === utente.uid) {
      if (typeof sincronizzaEsterno === "function") sincronizzaEsterno(utente);
      return;
    }
    uidLetto = utente.uid;
    leggi(utente).catch((e) => {
      carta.mostraErrore("lettura non riuscita: " + (e && e.code ? e.code : (e && e.message ? e.message : "errore sconosciuto")));
    }).then(() => {
      /* Passo 23 — ?ripristina=<id voce> (o senza id, per l'elenco). */
      if (ripristina === null || ripristinoGiaperto) return;
      ripristinoGiaperto = true;
      const idCercata = ripristina === "" || ripristina === "1" || ripristina === "elenco" ? "" : ripristina;
      apriRipristino(idCercata).catch((e) => {
        if (typeof console !== "undefined") console.warn("ripristino: ", e);
      });
    });
  });
}

const TIPI_RIPRISTINABILI = ["modifica-serie-ripetizioni", "modifica-rec-tut", "modifica-progressione", "modifica-progressione-scheda", "cancella-riga", "sostituzione-riga", "superserie"];

if (typeof document !== "undefined" && typeof window !== "undefined") {
  avvia(document, window).catch((e) => { if (typeof console !== "undefined") console.warn("avvio: ", e); });
}

/* Dove e' finita la modifica: la settimana per serie e ripetizioni, l'esercizio
 * per recupero e TUT (quei due campi sono dell'esercizio, non della settimana). */
function doveVoce(voce) {
  const v = voce || {};
  const tipo = String(v.tipo || "");
  if (tipo === "modifica-progressione") {
    return "progressione «" + (v.nomeProgressione || v.progressione || "") + "» di " + nomePulito(v.esercizio || "");
  }
  if (tipo === "modifica-progressione-scheda") {
    return "progressione «" + (v.nomeProgressione || "") + "» su " + ((v.righe || []).length) + " righe";
  }
  if (tipo === "nota-esercizio") return "descr./setup di " + nomePulito(v.esercizio || "");
  if (tipo === "progressioni-libreria") return "progressione «" + nomePulito(v.nome || "") + "» nella libreria";
  if (tipo === "progressioni-preferenze") return "le formule tolte di mezzo nella libreria";
  if (tipo === "cancella-riga") return "riga tolta: " + nomePulito(v.esercizio || "");
  if (tipo === "sostituzione-riga") return "sostituzione: «" + nomePulito((v.prima || {}).nome || "") + "» con «" + nomePulito(v.esercizio || "") + "»";
  if (tipo === "annulla-modifica") {
    if (v.campo === "riga") return "la riga «" + nomePulito(v.esercizio || "") + "» rimessa";
    if (v.campo === "progressione") return "progressione di " + nomePulito(v.esercizio || "") + " riportata indietro";
    if (v.campo === "progressione-scheda") return "progressione di scheda riportata indietro";
    if (v.campo === "superserie") return "superserie rimessa come prima";
    if (v.campo === "nota-esercizio") return "la descr./setup di «" + nomePulito(v.esercizio || "") + "» rimessa";
    if (v.campo === "progressioni-libreria") return "le progressioni della libreria rimesse com'erano";
    if (v.campo === "progressioni-preferenze") return "le formule nascoste della libreria rimesse com'erano";
  }
  if (v.settimana) return "S" + v.settimana + " " + v.campo;
  const nome = v.campo === "recupero" ? "rec" : "TUT";
  return v.esercizio ? nome + " di " + nomePulito(v.esercizio) : nome;
}

/* Passo 101 — il Monitor peso ha la struttura della foto 07: la tab la disegna
 * comune/vista-monitor-peso.js, con le pesate di comune/peso-b.js (scheda della
 * coach + telefono, gia' unite dal ponte). Nessuna lettura nuova: il primo
 * disegno parte da qui, i successivi arrivano col pittore del peso
 * (window.BDPESO_PITTA) quando il telefono risponde. */
if (typeof document !== "undefined" && typeof window !== "undefined") {
  const collegaPeso = () => {
    try { collegaMonitorPeso(window); } catch (e) { /* la tab resta com'è */ }
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", collegaPeso);
  else collegaPeso();
}

/* Passo 106 — «Database esercizi» ha la struttura della foto 11: ricerca,
 * filtri, la riga dei gruppi, la tabella a sei colonne e la carta del gruppo
 * con le due sagome. Le righe sono il catalogo che sta già in pagina; le due
 * colonne che nessuno scriveva (SERIE e ULTIMO CARICO) le riempie questa vista
 * con le schede del programma attivo e le sedute del Logbook, che la pagina ha
 * già letto (`BD_DATI_DATABASE`, riempito dove il programma è in mano).
 *
 * La tab si aggancia ALLA PRIMA APERTURA, non al caricamento: 551 righe e i
 * loro codici sono lavoro che serve solo a chi guarda questa tab, e montarlo
 * all'avvio sposta il montaggio di tutto il resto (l'accesso compreso). Chi
 * apre la tab dopo una lettura trova i dati già lì (`BD_DATI_DATABASE`); se la
 * tab è già aperta quando il modulo arriva, si aggancia subito. */
if (typeof document !== "undefined" && typeof window !== "undefined") {
  const apriDatabase = () => {
    if (window.BD_DATABASE) return true;
    const sezione = document.getElementById("pag-database-esercizi");
    if (!sezione || !sezione.classList.contains("on")) return false;
    const dati = window.BD_DATI_DATABASE && typeof window.BD_DATI_DATABASE === "object" ? window.BD_DATI_DATABASE : {};
    try {
      collegaDatabaseEsercizi(window, {
        differito: true,
        schede: Array.isArray(dati.schede) ? dati.schede : [],
        sedute: Array.isArray(dati.sedute) ? dati.sedute : []
      });
    } catch (e) { /* la tab resta com'è */ }
    return Boolean(window.BD_DATABASE);
  };
  window.__BD_APRI_DATABASE = apriDatabase;
  /* Passo 107 — la stessa cosa per «Progressioni»: i conti e il disegno si
   * fanno quando la tab si apre davvero (o quando i dati arrivano con la tab
   * già aperta), non al caricamento della pagina. */
  const apriProgressioni = () => {
    if (window.BD_PROGRESSIONI) return true;
    const sezione = document.getElementById("pag-progressioni");
    if (!sezione || !sezione.classList.contains("on")) return false;
    if (typeof window.BD_RIDISEGNA_PROGRESSIONI !== "function") return false;
    try { window.BD_RIDISEGNA_PROGRESSIONI(); } catch (e) { return false; }
    window.BD_PROGRESSIONI = true;
    return true;
  };
  window.__BD_APRI_PROGRESSIONI = apriProgressioni;
  /* `BDVAI` è l'unico modo con cui la pagina cambia tab (la rotaia e i rimandi
   * interni passano tutti di lì): si aggancia l'apertura senza toccare la
   * funzione, e si ricorda l'originale per non incatenarsi due volte. */
  const vai = window.BDVAI;
  if (typeof vai === "function" && !vai.__conDatabase) {
    const conDatabase = function (id) {
      const esito = vai.apply(this, arguments);
      try { if (String(id) === "database-esercizi") apriDatabase(); } catch (e) { /* niente */ }
      try { if (String(id) === "progressioni") apriProgressioni(); } catch (e) { /* niente */ }
      return esito;
    };
    conDatabase.__conDatabase = true;
    window.BDVAI = conDatabase;
  }
  const avvia = () => {
    try { apriDatabase(); } catch (e) { /* la tab resta com'è */ }
    try { apriProgressioni(); } catch (e) { /* la tab resta com'è */ }
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", avvia);
  else avvia();
}

/* Passo 105 — «Misure & plicometria» ha la struttura della foto 04: le due
 * tabelle, il selettore della data e le due sagome. La tab la disegna
 * comune/vista-misure.js leggendo l'archivio della pagina Misure (window.BDM:
 * telefono + PC + importati, le stesse fonti di prima). Il primo disegno parte
 * da qui; i successivi li chiede lo script della tab quando l'archivio cambia
 * (window.BD_MISURE.pitta). */
if (typeof document !== "undefined" && typeof window !== "undefined") {
  const collegaMisureTelefono = () => {
    try { collegaMisure(window); } catch (e) { /* la tab resta com'è */ }
    /* Passo 119 — Monitor annuale: griglia e quattro numeri dal logbook. */
    try { collegaMonitorAnnuale(window); } catch (e) { /* la tab resta com'è */ }
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", collegaMisureTelefono);
  else collegaMisureTelefono();
}

/* Le guide che nel v31 non facevano niente (passo 19): il tasto apre un
 * riquadro con la spiegazione. Il modulo sta in comune/guide-vive.js, cosi'
 * le prove lo possono far girare senza caricare tutta la pagina. */
if (typeof document !== "undefined") {
  const attacca = () => annodaGuideVive(document);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", attacca);
  else attacca();
}

/* ---- I tasti che sembrano cliccabili e non lo sono (passo 21) -------------
 * Due casi trovati cliccando la pagina vera nel browser:
 *  - «Apri analisi completa →» in Dashboard: aveva `data-vai="volume"`, ma
 *    nessuna voce del menu si chiama `volume` (la pagina è `riepilogo-volume`),
 *    quindi il gestore esistente non trovava niente e il tocco cadeva nel vuoto.
 *    Ora la pagina è quella giusta e il gestore del v31 la apre.
 *  - la data di una seduta nel Logbook dell'Overview: un tasto che non portava
 *    da nessuna parte. Ora porta all'Archivio, dove le sedute stanno davvero.
 * La coppia «Pesate / Mesi» di Monitor peso invece non è stata collegata: la
 * vista per mese non esiste, quindi è stata tolta dalla pagina. */
if (typeof document !== "undefined") {
  document.addEventListener("click", (ev) => {
    const data = ev.target && ev.target.closest ? ev.target.closest(".lb-link[data-lb]") : null;
    if (!data) return;
    const voce = document.querySelector('.voce[data-vista="archivio"]');
    if (voce) voce.click();
  });
}

/* ---- I due «Apri» della Dashboard anche da tastiera (passo 28) -----------
 * Il gestore del v31 risponde solo al clic. Con role="button" e tabindex, chi
 * naviga da tastiera deve poterli premere con Invio o spazio: stessa strada. */
if (typeof document !== "undefined") {
  document.addEventListener("keydown", (ev) => {
    if (ev.key !== "Enter" && ev.key !== " ") return;
    const t = ev.target && ev.target.closest ? ev.target.closest("[data-vai][role='button']") : null;
    if (!t) return;
    ev.preventDefault();
    const voce = document.querySelector('.voce[data-vista="' + t.dataset.vai + '"]');
    if (voce) voce.click();
  });
}

/* Dati del telefono arrivati dopo la lettura del registro: anamnesi e
 * carte dolori si ridipingono unite (telefono + PC), senza ricaricare. */
if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
  window.addEventListener("bd-dati-telefono", () => {
    try {
      if (typeof globalThis.BD_RIDISEGNA_DOLORI === "function") globalThis.BD_RIDISEGNA_DOLORI();
      else if (typeof document !== "undefined") {
        mostraQuaderno(document, risolviAnamnesi(statoQuaderno, anamnesiTelefono()));
      }
    } catch (e) { /* la pagina resta com'è */ }
  });
}

/* ---- Anagrafica e quaderno: i tasti rispondono appena la pagina è pronta ----
 * Prima il montaggio stava dentro la callback dell'accesso: se quella non
 * arrivava (o arrivava dopo), i tasti restavano muti e nessuno lo diceva.
 * Ora si attaccano al caricamento; la scrittura arriva dopo, quando c'è. */
if (typeof document !== "undefined") {
  const collegaTutto = () => {
    montaAnagrafica(document, {
      stato: statoAnagrafica,
      /* Passo 19 — chi è l'account in uso, letto al momento del clic: il
       * cognome da riportare è il suo, mai una costante nel codice. */
      account: () => (anagraficaLetta ? utenteInUso : null),
      onCambia: (campo, valore, prima) => {
        if (typeof globalThis.BD_SALVA_ANAGRAFICA !== "function") {
          return Promise.reject(new Error("non sei ancora collegata: entra con Google e riprova"));
        }
        return globalThis.BD_SALVA_ANAGRAFICA(campo, valore, prima);
      }
    });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", collegaTutto);
  else collegaTutto();
}

/* Passo 19 — Impostazioni: «Modifiche in coda», «Esporta modifiche» e «Azzera
 * modifiche locali» si montano al caricamento, come l'anagrafica. La coda
 * locale si legge subito (non serve l'accesso); il registro delle modifiche e
 * la memoria del dispositivo arrivano quando si preme il tasto. */
if (typeof document !== "undefined") {
  const collegaImpostazioni = () => {
    montaImpostazioni(document, {
      archivio: () => {
        try { return typeof window !== "undefined" ? window.localStorage : null; } catch (e) { return null; }
      },
      registro: () => (typeof globalThis.BD_REGISTRO_B === "function"
        ? globalThis.BD_REGISTRO_B()
        : Promise.reject(new Error("entra con Google: il registro delle modifiche sta in B")))
    });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", collegaImpostazioni);
  else collegaImpostazioni();
}

/* Passo 21 — la pagina «Progressioni»: si monta subito, così il v31 non
 * lascia le sue tredici schede con «Applica alla scheda» (un tasto che agiva su
 * una tabella statica). Prima dell'accesso le custom non si vedono e i tasti
 * che scrivono sono spenti; dopo la lettura si rimonta con i dati veri. */
if (typeof document !== "undefined") {
  const collegaProgressioni = () => { montaPaginaProgressioni(document, {}); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", collegaProgressioni);
  else collegaProgressioni();
}

/* Passo 34 — la pagina Scheletri: le linguette e «Miei scheletri» si montano al
 * caricamento; lettura e scrittura arrivano dopo l'accesso, come l'anagrafica. */
if (typeof document !== "undefined") {
  const collegaScheletri = () => {
    const inAttesa = () => {
      const e = new Error("la lettura della raccolta non è ancora pronta");
      e.inAttesa = true;
      return e;
    };
    const pagina = montaPaginaScheletri(document, {
      costruttore: () => (typeof globalThis.BD_COSTRUTTORE_SCHELETRI === "function" ? globalThis.BD_COSTRUTTORE_SCHELETRI() : { schede: [] }),
      leggi: () => (typeof globalThis.BD_LEGGI_SCHELETRI === "function" ? globalThis.BD_LEGGI_SCHELETRI() : Promise.reject(inAttesa())),
      salva: (documento, opzioni) => {
        if (typeof globalThis.BD_SALVA_SCHELETRO !== "function") {
          return Promise.reject(new Error("i dati del tuo account non sono ancora pronti"));
        }
        /* con un id, lo scheletro esistente si aggiorna invece di crearne uno nuovo */
        return globalThis.BD_SALVA_SCHELETRO(documento, opzioni);
      },
      /* La scrittura e la rilettura vivono nell'app (db, uid, sincronizza):
       * qui si passa solo la richiesta. */
      rinomina: (scheletro, nuovoNome) => {
        if (typeof globalThis.BD_RINOMINA_SCHELETRO !== "function") {
          return Promise.reject(new Error("i dati del tuo account non sono ancora pronti"));
        }
        return globalThis.BD_RINOMINA_SCHELETRO(scheletro.id, nuovoNome);
      },
      elimina: (scheletro) => {
        if (typeof globalThis.BD_ELIMINA_SCHELETRO !== "function") {
          return Promise.reject(new Error("i dati del tuo account non sono ancora pronti"));
        }
        return globalThis.BD_ELIMINA_SCHELETRO(scheletro.id);
      },
      modifica: (scheletro) => {
        if (typeof globalThis.BD_CARICA_SCHELETRO !== "function") {
          throw new Error("il costruttore non è ancora pronto: ricarica la pagina");
        }
        return globalThis.BD_CARICA_SCHELETRO(Object.assign({ id: scheletro.id }, scheletro.dati || {}));
      },
      creaProgramma: (documento, richiesta) => {
        if (typeof globalThis.BD_CREA_PROGRAMMA !== "function") {
          return Promise.reject(new Error("i dati del tuo account non sono ancora pronti"));
        }
        return globalThis.BD_CREA_PROGRAMMA(documento, richiesta);
      },
      /* Passo 41 — l'apertura del programma nuovo è collegata: da adesso c'è
       * «Cambia» in Programmi, quindi si può sempre tornare a quello di prima. */
      apriProgramma: (id) => {
        if (typeof globalThis.BD_ATTIVA_PROGRAMMA !== "function") {
          return Promise.reject(new Error("la pagina non ha ancora il programma sotto mano"));
        }
        return globalThis.BD_ATTIVA_PROGRAMMA(id);
      },
      nomeAttivo: () => {
        const n = document.getElementById("nomeProgrammaAttivo");
        return n ? String(n.textContent || "").trim() : "";
      },
      nonCollegata: "La raccolta non è ancora stata letta: mancano i dati del tuo account su questo computer."
    });
    if (pagina) globalThis.BD_SCHELETRI_PAGINA = pagina;
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", collegaScheletri);
  else collegaScheletri();
}

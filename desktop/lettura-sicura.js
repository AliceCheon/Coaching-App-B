/* Barbell Diva B — leggere il telefono solo con l'utente vero (passo 63).
 *
 * Il guaio che questo modulo chiude: al refresh la sessione Google non era
 * ancora ripristinata quando partiva la lettura del telefono, e un
 * `signInAnonymously()` prendeva il posto dell'utente. Tre volte in un giorno
 * l'app del PC è finita in una sessione anonima e ha mostrato la zona B vuota,
 * e Alice ha dovuto fare Esci/rientra con Google.
 *
 * Regola, qui e in tutto il PC:
 *   - nessun `signIn*`, nessun `signOut`, nessuna `setPersistence`, nessun
 *     `initializeApp` dentro le letture: questo modulo non tocca l'accesso;
 *   - una lettura parte solo se c'è un utente vero (`uid` presente e
 *     `isAnonymous === false`);
 *   - prima del primo `onAuthStateChanged` non si legge niente: si aspetta. Se
 *     la sessione tarda, lo si dice; non si prova a "risolvere" da soli.
 *
 * Ogni funzione è pura o asincrona e non conosce Firestore: si può provare
 * senza rete (tests/201-lettura-telefono-sicura.test.mjs).
 */

/* L'unica domanda che conta prima di leggere: chi sei? Anonimo o assente
 * valgono uguale — nessuna lettura. */
export function puoLeggere(utente) {
  return !!(utente && utente.uid && utente.isAnonymous === false);
}

/* L'account con cui si sta leggendo, per la card di Impostazioni: l'email vera
 * se c'è, altrimenti lo uid. Mai un nome inventato. */
export function descriviUtente(utente) {
  if (!puoLeggere(utente)) return "";
  return String(utente.email || utente.displayName || utente.uid);
}

export function testoErrore(e) {
  return (e && (e.message || e.code)) || "errore sconosciuto";
}

/* Cosa scrivere nella card, per stato. Il testo dell'utente anonimo è quello
 * chiesto alla lettera: «Collega il PC con il tuo account per leggere i dati
 * del telefono». */
export function messaggioSessione(stato, utente) {
  if (stato === "utente") {
    return { esito: "ok", testo: "Collegato come " + descriviUtente(utente) + ": la lettura dal telefono è attiva." };
  }
  if (stato === "anonimo") {
    return { esito: "avviso", testo: "Sessione anonima su questo PC: non leggo dal telefono. Collega il PC con il tuo account per leggere i dati del telefono." };
  }
  if (stato === "attesa") {
    return { esito: "attesa", testo: "Aspetto la sessione: non leggo niente finché il PC non sa con quale account è collegato." };
  }
  if (stato === "lento") {
    return { esito: "avviso", testo: "La sessione non è ancora arrivata: non leggo niente. Se resta così, esci e rientra con Google." };
  }
  if (stato === "errore") {
    return { esito: "errore", testo: "Lo stato della sessione non si legge: non leggo dal telefono." };
  }
  return { esito: "avviso", testo: "Collega il PC con il tuo account per leggere i dati del telefono." };
}

/* Aspetta il PRIMO `onAuthStateChanged` e dice chi c'è.
 *
 * Torna una promessa che si risolve una volta sola con:
 *   { stato: "utente"  , utente }   utente vero, si può leggere
 *   { stato: "anonimo" , utente }   c'è una sessione, ma non è un account
 *   { stato: "assente" , utente: null }
 *   { stato: "lento"   , utente: null }  la sveglia è scattata prima
 *   { stato: "errore"  , motivo }
 *
 * Opzioni: `entro` (ms) mette una sveglia — a sveglia scattata si risolve
 * «lento» e NON si legge; `dopo(esito)` viene chiamato per ogni cambio di
 * stato successivo al primo (uscita, rientro con Google), così la card resta
 * vera senza che nessuno legga due volte.
 *
 * Nessuna chiamata di accesso: solo `onAuthStateChanged`, che è un ascolto. */
export function attendiSessione(auth, opz) {
  const o = opz || {};
  const entro = Number(o.entro) > 0 ? Number(o.entro) : 0;
  return new Promise((risolvi) => {
    let deciso = false;
    let sveglia = null;
    const decidi = (esito) => {
      if (deciso) {
        if (typeof o.dopo === "function") {
          try { o.dopo(esito); } catch (e) { /* un guasto della card non ferma l'ascolto */ }
        }
        return;
      }
      deciso = true;
      if (sveglia) clearTimeout(sveglia);
      risolvi(esito);
    };
    if (!auth || typeof auth.onAuthStateChanged !== "function") {
      decidi({ stato: "errore", utente: null, motivo: "SDK di accesso non caricato nella pagina" });
      return;
    }
    try {
      auth.onAuthStateChanged(
        (utente) => {
          if (puoLeggere(utente)) decidi({ stato: "utente", utente });
          else if (utente) decidi({ stato: "anonimo", utente });
          else decidi({ stato: "assente", utente: null });
        },
        (e) => decidi({ stato: "errore", utente: null, motivo: testoErrore(e) })
      );
    } catch (e) {
      decidi({ stato: "errore", utente: null, motivo: testoErrore(e) });
      return;
    }
    if (entro) sveglia = setTimeout(() => decidi({ stato: "lento", utente: null }), entro);
  });
}

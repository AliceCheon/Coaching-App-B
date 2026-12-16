# Fase 3 — Rifiniture e pagina Impostazioni (16 dicembre 2026)

Dopo Fase 1 (privacy e accesso), correzione Backup, Fase 2 (sincronizzazione)
e correzione degli stati, questa fase sistema testi e coerenza. Nessun cambio
a regole Firebase, app A, dati reali o grafica/layout generale del PC
(territorio di Sparki).

## Cosa è cambiato

- **Ingresso**: via «sola lettura · fase 2» e «B legge e non scrive», non più
  veri. Ora dice che sul PC si creano le schede, sul telefono si registra in
  palestra e i dati si sincronizzano con l'account Google.
- **Impostazioni PC, in parole semplici**: via «zona B», «localStorage»,
  «uid anonimo» e `prescrizioniTelefono` dai testi visibili. La card
  «Dati dal telefono» ora include le pliche tra i dati che arrivano (prima
  diceva «non ancora», ma il PC le legge già) e ricorda che il codice è una
  chiave da non condividere. «Modifiche in coda» diventa «Vecchie modifiche
  locali», con la nota che le modifiche nuove si salvano online da sole.
- **«Cosa non funziona, e perché» → «Cosa manca ancora»**: tolte le righe
  datate su cloud e login (già spiegate nella card Sincronizzazione); restano
  le assenze vere: invio schede ai clienti, notifiche, passi automatici da
  orologio.
- **Diva Bot**: le pagine lasciano 150px di spazio in fondo, così la
  robottina in basso a destra non copre testo e pulsanti dell'ultima card.
- **Caricamenti onesti**: «Calcolo in corso…» e «lettura in corso…» diventano
  «In attesa dei dati…»: se i dati non arrivano, la scritta non promette un
  calcolo che non sta avvenendo.
- **Telefono**: le notifiche non dicono più «Attive» (non lo sono): ora
  «Non ancora attive», anche sulla campanella. Il piede di Altro dice
  «numeri e testi sono esempi» solo quando i dati sono davvero d'esempio.
- **README**: aggiornato allo stato reale (accesso Google sul PC, codice sul
  telefono, regole pubblicate, sincronizzazione, cosa manca), senza
  promettere invio ai clienti o multi-cliente.

## Scelte rimandate, da decidere insieme

- **Catalogo esercizi**: duplicati, refusi e circa 234 esercizi senza
  attrezzatura indicata. Non si inventano attrezzature: serve una revisione
  dei dati con Alice, o una regola esplicita per i duplicati evidenti.
- **Pianificazione vuota** e altri caricamenti appesi fuori da Impostazioni:
  da verificare dal vivo schermata per schermata prima di toccare il codice.
- **Codice di abbinamento più lungo** (uid intero) e **check-in per
  telefono** (`checkins/{uid}/giorni/{data}`): già documentati in
  `docs/fase2-sincronizzazione.md`, richiedono anche nuove regole in console.
- **Grafica/layout PC**: resta a Sparki; qui solo testi, coerenza e lo spazio
  in fondo alle pagine per Diva Bot.

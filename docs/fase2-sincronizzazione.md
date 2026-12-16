# Fase 2 — Sincronizzazione PC-telefono

## Cosa non funzionava

1. **Scheda cambiata, niente pubblicazione.** La pubblicazione automatica
   confrontava solo l'impronta dei *numeri*: se cambiava la scheda ma i
   numeri restavano uguali, non scriveva niente — e la card del PC diceva
   comunque «aggiornato».
2. **Schede vecchie che restano.** La scrittura usa `merge: true`: senza
   scheda attiva, i campi `scheda`/`esercizi`/`schede` vecchi restavano nel
   documento e il telefono continuava a vedere una scheda che sul PC non
   c'era più.
3. **«Tutto aggiornato» fisso sul telefono.** La pillola in Altro era testo
   scritto a mano, sempre verde, anche senza abbinamento: contraddiceva
   Workout («le schede non sono ancora arrivate»).
4. **Lettura schede una sola volta.** Se il PC non aveva ancora pubblicato
   (o la rete cadeva) alla prima apertura di Workout, i tasti scheda
   restavano spenti per tutta la sessione, anche dopo la pubblicazione.

## Cosa cambia

- L'impronta copre tutto il contenuto pubblicato: scheda, settimana,
  esercizi, schede e numeri (`contenuto` da `pubblicaSettimana`).
- I campi della scheda si riscrivono sempre, anche vuoti: niente schede
  fantasma nel documento.
- La card PC dice «aggiornato oggi/ieri/il 16 dic alle HH:MM».
- Sul telefono, Altro dice «Non ancora collegato» finché non legge una
  pubblicazione vera, poi «Collegato al PC» con data e ora dell'ultima
  pubblicazione letta (`aggiornato` del documento).
- Le schede si rileggono a ogni ritorno su Workout finché non arrivano,
  e sotto i tasti si legge il motivo vero (vuoto o errore).

## Compatibilità con le regole già pubblicate

Nessun cambio di regole nella console: si scrive e si legge negli stessi
documenti di prima (`prescrizioniTelefono/{codice}`), con gli stessi campi
più gli azzeramenti espliciti. App A non è toccata.

## Passi separati, non in questa fase

- **Codice di abbinamento più lungo**: oggi è l'inizio (8 caratteri) dello
  uid anonimo. Passare allo uid intero come nome del documento richiede di
  ripubblicare dal PC con il nuovo codice e verificare il telefono: va
  fatto insieme ad Alice, non in silenzio. Le regole attive lo permettono
  già (`get` per firmati su qualsiasi `{codice}`).
- **`checkins/{uid}/giorni/{data}`**: la forma attuale `checkins/{giorno}`
  è condivisa tra telefoni. Migrarla richiede cambio di codice su telefono
  e PC **e** nuove regole nella console: passo separato da decidere.

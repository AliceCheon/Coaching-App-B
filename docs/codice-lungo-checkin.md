# Codice lungo e check-in separati per telefono

> Stato: codice pronto in proposta, **regole nuove non ancora pubblicate**.
> Le regole Fase 1 sono già attive e verificate; queste le sostituiscono
> aggiungendo la nuova posizione dei check-in, senza chiudere la vecchia
> finché la transizione non è finita.

## Cosa cambia

- Il telefono mostra il **codice lungo** (uid intero), mascherato, con
  «Mostra codice» e «Copia codice». È una chiave: non condividerlo.
- Il PC pubblica schede e numeri in `prescrizioniTelefono/{uid intero}`.
  Se sul PC c'è ancora il vecchio codice di 8 caratteri ma lo uid si
  risolve dai check-in, la pubblicazione va già sul documento lungo e il PC
  ricorda il codice lungo. Il vecchio documento non viene più aggiornato:
  niente doppia pubblicazione.
- Il telefono legge prima il documento lungo; se non c'è ancora, ripiega
  temporaneamente sul vecchio documento di 8 caratteri e lo dichiara.
- I check-in nuovi si scrivono in `checkins/{uid}/giorni/{data}`, separati
  per telefono. Il PC li legge uniti allo storico vecchio
  `checkins/{data}` filtrato per uid: a parità di giorno vince il nuovo.
  Nessuno storico si perde.
- Se le regole nuove non sono ancora pubblicate, la scrittura nella nuova
  posizione viene negata e il telefono ripiega sulla vecchia posizione,
  dicendolo. I valori restano anche in memoria locale finché il salvataggio
  non riesce.

## Ordine di rilascio sicuro (passo passo per Alice)

1. **Prima le regole**: in console Firebase incolla le regole aggiornate qui
   sotto (salva prima quelle attuali, come sempre), provale nel simulatore
   e pubblicale. Sono compatibili con vecchio e nuovo insieme, quindi
   l'app attuale continua a funzionare.
2. **Poi il merge** di questa proposta, con l'ok di Alice.
3. Sul telefono apri Altro › Dati sul PC, premi «Copia codice» e incolla il
   codice lungo nel PC, in Impostazioni › Dati dal telefono. Salva e leggi.
   (Se il PC ha già migrato da solo risolvendo lo uid, il codice lungo è
   già salvato: incollarlo lo conferma.)
4. Dal PC premi «Ripubblica ora» e verifica sul telefono: Altro deve dire
   «Collegato al PC» con l'ora giusta e Workout deve mostrare le schede.
5. Salva un check-in dal telefono e verifica sul PC che arrivi.
6. **Solo dopo queste verifiche** il vecchio documento
   `prescrizioniTelefono/{vecchio codice di 8 caratteri}` si può cancellare
   dalla console (Firestore › Dati › prescrizioniTelefono › documento
   vecchio › Elimina documento). Finché esiste, chi indovina gli 8
   caratteri può leggere quella vecchia pubblicazione ormai ferma: per
   questo va cancellato appena la verifica è andata bene.
7. Lo storico vecchio `checkins/{data}` resta leggibile dal PC; la sua
   rimozione dalle regole è un passo futuro, quando non servirà più.

Se qualcosa non va dopo il merge: le regole nuove accettano anche la
vecchia posizione, quindi si può tornare indietro col codice senza perdere
check-in. Se le regole danno problemi, rimetti quelle salvate al punto 1.

## Regole aggiornate complete (da incollare in console)

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    function firmato() {
      return request.auth != null;
    }
    function google() {
      return firmato()
        && request.auth.token.firebase.sign_in_provider == 'google.com';
    }
    function proprietario(uid) {
      return google() && request.auth.uid == uid;
    }

    // App A: i dati di un account li tocca solo quell'account Google.
    match /barbellDivaAccounts/{uid}/{document=**} {
      allow read, write: if proprietario(uid);
    }

    // App B, zona B: stessa regola.
    match /bdB_atleti/{uid}/{document=**} {
      allow read, write: if proprietario(uid);
    }

    // Schede e numeri pubblicati dal PC per il telefono.
    // Il documento si chiama con lo uid intero del telefono (codice lungo).
    // Il PC (Google) scrive e cancella; il telefono legge il suo documento.
    // Niente elenco: senza conoscere il codice lungo non si scopre niente.
    match /prescrizioniTelefono/{codice} {
      allow get: if firmato();
      allow list: if false;
      allow create, update, delete: if google();
    }

    // Check-in nuovi: separati per telefono. Il telefono scrive e legge
    // solo i propri giorni; il PC (Google) legge per la Dashboard.
    match /checkins/{uid} {
      allow get, list: if google() || (firmato() && request.auth.uid == uid);
      allow create, update: if firmato() && request.auth.uid == uid;
      allow delete: if false;
      match /giorni/{giorno} {
        allow get, list: if google() || (firmato() && request.auth.uid == uid);
        allow create, update: if firmato()
          && request.auth.uid == uid
          && request.resource.data.uid == uid;
        allow delete: if false;
      }
    }

    // Check-in vecchi (storico, transizione): un documento per giorno.
    // Lettura al PC (Google) e al telefono proprietario del documento;
    // scrittura solo con il proprio uid. Da rimuovere dalle regole quando
    // lo storico vecchio non servirà più.
    // Nota: questa regola e la precedente convivono perché {giorno} qui è
    // una data e {uid} sopra è lo uid del telefono; Firestore le applica
    // entrambe e concede se almeno una concede.
    match /checkins/{giorno} {
      allow get: if google()
        || (firmato() && resource.data.uid == request.auth.uid);
      allow list: if google();
      allow create, update: if firmato()
        && request.resource.data.uid == request.auth.uid;
      allow delete: if false;
    }

    // Sedute del telefono: il telefono scrive solo sotto il proprio uid;
    // il PC (Google) legge elenco e sedute per risolvere il codice.
    match /seduteTelefono/{uid} {
      allow get, list: if google();
      allow create, update: if firmato() && request.auth.uid == uid;
      allow delete: if false;
      match /sedute/{seduta} {
        allow get, list: if google() || (firmato() && request.auth.uid == uid);
        allow create, update: if firmato() && request.auth.uid == uid;
        allow delete: if false;
      }
    }

    // Tutto il resto: negato.
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

Attenzione alla convivenza `checkins/{uid}` e `checkins/{giorno}`: sono lo
stesso livello. Un documento vecchio chiamato come una data e un documento
nuovo chiamato come uno uid non si confondono, ma le regole si sommano:
per questo la scrittura nuova pretende `request.resource.data.uid == uid`
e quella vecchia pretende il proprio uid nel documento. Nel simulatore
prova almeno:

- scrittura anonima in `checkins/<uid del telefono>/giorni/2026-12-16`
  con `uid` uguale a quello del telefono → consentita;
- stessa scrittura con `uid` diverso → negata;
- lettura anonima di `checkins/<altro uid>/giorni/2026-12-16` → negata;
- lettura Google di `checkins/<uid>/giorni/2026-12-16` → consentita;
- lettura anonima di `prescrizioniTelefono/<codice lungo>` → consentita;
- lettura anonima di `bdB_atleti/<uid>` → negata;
- lettura Google dello storico `checkins/2026-12-16` → consentita.

## Nota per Sparki

Nessuna grafica PC toccata. Cambiano: codice mostrato dal telefono (lungo,
copiabile), destinazione della pubblicazione (documento uid intero),
posizione dei check-in nuovi e letture unite vecchio+nuovo. Il vecchio
codice di 8 caratteri resta accettato sul PC solo in transizione.

# Fase 1 — Regole Firestore proposte (da applicare a mano nella console)

> Aggiornamento: per codice lungo e check-in separati per telefono ci sono
> regole aggiornate in `docs/codice-lungo-checkin.md`, da pubblicare prima
> del merge di quella proposta. Questo documento resta come storia della
> Fase 1 già pubblicata e verificata.

> **Attenzione, leggi prima di toccare qualsiasi cosa.**
> Le regole Firestore sono del **progetto** Firebase, non di questa repo:
> da qui non si possono cambiare, vanno incollate nella console Firebase.
> Lo stesso progetto è usato anche dalla **vecchia app A**: regole troppo
> strette possono rompere A, regole troppo larghe lasciano la porta aperta.
> Prima di pubblicare: copia le regole attuali in un file tuo (per tornare
> indietro), prova le nuove nel **simulatore** della console, e dopo la
> pubblicazione verifica subito app A, Dashboard PC di B e telefono.

## Perché serve

Oggi, da quanto scritto nel codice (`comune/scritture-b.js`), le regole sono
una riga sola: lettura e scrittura permesse a chiunque abbia una sessione
(`allow read, write: if request.auth != null`). La versione telefono crea una
sessione **anonima** a chiunque apra il link pubblico: in pratica chiunque
potrebbe leggere e scrivere nel database, dati dell'app A compresi.

Le regole proposte qui sotto dicono invece:

- i dati di un account (`barbellDivaAccounts`, `bdB_atleti`) li legge e li
  scrive **solo quell'account, entrato con Google**;
- il telefono (sessione anonima) può scrivere **solo i propri** check-in e
  le proprie sedute, e leggere **solo** il documento di prescrizione del suo
  codice di abbinamento;
- il PC (account Google) può leggere check-in e sedute del telefono per
  mostrarli in Dashboard;
- tutto il resto è negato.

## Le regole proposte

Da incollare in console Firebase → Firestore Database → Regole.
**Prima** confronta i nomi delle raccolte con quelle che vedi davvero nella
console: se l'app A usa raccolte diverse da `barbellDivaAccounts`, aggiungile
con la stessa forma "solo proprietario Google" prima di pubblicare, altrimenti
A smette di leggerle.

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
    // Il PC (Google) scrive; il telefono legge il documento del suo codice.
    // Niente elenco: senza conoscere il codice non si scopre niente.
    match /prescrizioniTelefono/{codice} {
      allow get: if firmato();
      allow list: if false;
      allow create, update, delete: if google();
    }

    // Check-in del telefono: un documento per giorno, con dentro lo uid
    // del telefono. Il telefono scrive solo documenti col proprio uid;
    // la lettura (singola e in elenco) è riservata all'account Google del PC.
    match /checkins/{giorno} {
      allow get, list: if google();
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

## Limiti noti di queste regole (da sapere, non da nascondere)

1. **Il codice di abbinamento resta una chiave debole finché è di 8
   caratteri.** `prescrizioniTelefono/{codice}` si legge conoscendo il
   codice: 8 caratteri sono indovinabili con pazienza. In Fase 2 conviene
   pubblicare con lo **uid intero** del telefono come nome del documento
   (il PC già accetta codici più lunghi) e trattare il codice come una
   chiave da non condividere. Nel frattempo il codice sul telefono resta
   nascosto finché non premi «Mostra codice».
2. **`checkins` usa la data come nome del documento.** Due telefoni diversi
   lo stesso giorno scrivono sullo stesso documento. Con un solo telefono
   non è un problema pratico, ma la forma giusta a regime è
   `checkins/{uid}/giorni/{data}`: è un cambio di codice (Fase 2), non solo
   di regole.
3. **Se l'app A usa altre raccolte** oltre a `barbellDivaAccounts`, con
   queste regole A non le legge più. Controlla in console l'elenco delle
   raccolte e aggiungi quelle di A con la forma "solo proprietario Google"
   prima di pubblicare.

## Come applicarle, passo passo

1. Apri la [console Firebase](https://console.firebase.google.com/) ed entra
   col tuo account Google.
2. Scegli il progetto di Barbell Diva, poi **Firestore Database** →
   scheda **Regole**.
3. **Copia le regole attuali** e salvale in un file sul tuo PC (nome e data):
   è la tua via di ritorno se qualcosa si rompe.
4. Guarda l'elenco delle raccolte in **Dati**: se ci sono raccolte dell'app A
   diverse da `barbellDivaAccounts`, annotale e aggiungile alle regole
   proposte con la stessa forma, prima di incollarle.
5. Incolla le regole proposte e usa il **simulatore** (Playground delle
   regole) per provare almeno questi casi:
   - lettura di `bdB_atleti/<tuo uid>` da utente Google con lo stesso uid → consentita;
   - stessa lettura da utente anonimo → negata;
   - lettura di `prescrizioniTelefono/<codice>` da utente anonimo → consentita;
   - scrittura in `checkins/<data>` da anonimo con `uid` diverso dal suo → negata.
6. Pubblica (**Pubblica** in alto a destra) solo se il simulatore risponde
   come sopra.
7. Subito dopo, verifica con le tue mani: apri l'**app A**, la **Dashboard
   PC** di B (entra con Google) e la **versione telefono** (check-in e
   schede). Se qualcosa non legge più, rimetti le regole salvate al punto 3
   e ripubblica: torni com'eri in un minuto.
8. Quando tutto funziona, segna qui sotto data e ora della pubblicazione.

Pubblicate il: ____________

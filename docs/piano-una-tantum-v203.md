# Piano una tantum Barbell Diva v2.03

Obiettivo: usare la nuova app in palestra al posto della vecchia, con login Google sul telefono e aggiornamenti installabili sopra senza perdere account o dati.

## Stato verificato prima di iniziare

- PR #12 aperta, ramo `pallino/app-android-apk`, nessun merge.
- Build codice `b2.03-google-migrazione-20261217`, versionCode 203.
- L'artifact v2.03 già compilato NON è quello finale: il workflow remoto non usa ancora la chiave stabile. `googleWebClientId` pubblico è stato inserito in `app-config-b.js` il 17 dicembre 2026.
- Il PC live non ha ancora il codice PR #12 che pubblica anche su `prescrizioniTelefono/{uid Google}`: serve il merge approvato da Alice prima della verifica finale.
- Regole Firestore attuali sufficienti per la transizione: nessuna modifica regole ora. Restrizione futura solo dopo verifica Google.
- Import logbook Barbell Diva A JSON separato e successivo: non blocca l'uso in palestra con programma/schede correnti, ma la vecchia app resta finché import e conteggi non sono verificati.

## Sequenza guidata

1. [x] **Chiave personale sul PC.** Prima controllare che `keytool` esista. Creare `barbell-diva.jks` alias `barbell-diva`, password lunga salvata nel gestore password. Due backup del file `.jks` fuori dal repository, in posti separati. Mai inviare in chat file chiave, Base64 o password.
2. [x] **Impronte pubbliche.** Con `keytool -list -v` leggere SHA-1 e SHA-256. Sono impronte pubbliche: SHA-1 serve a Firebase, SHA-256 serve a verificare che ogni APK abbia la stessa firma.
3. [x] **Firebase Android.** Firebase Console, progetto esistente, Impostazioni progetto, Le tue app, Aggiungi app Android. Package `it.barbelldiva.coaching`, nickname facoltativo, SHA-1 della chiave stabile, Registra app. `google-services.json` non serve per questa implementazione.
4. [x] **Web client ID.** Firebase Console, Authentication, Sign-in method, Google, Web SDK configuration: copiare il Web client ID e darlo a Pallino. È un identificativo pubblico OAuth, non una password. Fatto il 17 dicembre 2026: chiave personale creata con backup, app Android Firebase registrata con SHA-1 stabile e Web client ID pubblico inserito in `app-config-b.js` sul ramo PR #12 senza merge.
5. **Quattro GitHub Secrets.** Repository GitHub, Settings, Secrets and variables, Actions, New repository secret, uno alla volta: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` con valore `barbell-diva`, `ANDROID_KEY_PASSWORD`. Base64 e password si incollano solo nei campi GitHub Secret, mai in chat. Svuotare gli appunti dopo.
6. **Workflow firmato, modifica manuale Alice.** Sul ramo `pallino/app-android-apk`, aprire `.github/workflows/android-apk.yml`, matita Edit. Inserire il blocco Firma stabile da segreti di `docs/google-firma-stabile.md` prima di Compila APK debug; aggiungere env firma allo step compilazione; sostituire verifica/caricamento con artifact nominato per versione e controllo SHA-256. Conservare Node 24 e Gradle 9.8.2. Commit changes sullo stesso ramo.
7. **Build finale.** La modifica workflow fa partire il robot. Deve essere verde e produrre artifact `barbell-diva-2.03-v203` con `barbell-diva-2.03-v203.apk`; SHA-256 nel log uguale a quello della chiave personale. Se rosso o impronta diversa, fermarsi: niente disinstallazione.
8. **Merge PR #12 solo con ok esplicito Alice.** Serve perché PC live pubblichi anche sull'uid Google e usi la stessa configurazione. Prima del merge dire cosa cambia, cosa resta uguale e come tornare indietro. Sparki: grafica PC non stravolta, nota in PR.
9. **Ultima disinstallazione guidata.** Solo con APK finale scaricato e verificato: disinstallare la vecchia APK dal telefono, installare `barbell-diva-2.03-v203.apk`, consentire installazione da quella sorgente se Android la chiede. Questa disinstallazione cancella sessione anonima locale e codice lungo vecchio; dati cloud vecchi non vengono cancellati, PC continua a leggerli col vecchio codice durante transizione.
10. **Login Google telefono.** Aprire app, Altro, Account Google, Entra con Google, stessa email del PC. Deve dire collegata come quella email. Codice lungo solo ripiego temporaneo.
11. **Ripubblicazione PC e verifica palestra.** Sul PC aggiornato, Impostazioni, Dati dal telefono, Ripubblica ora. Sul telefono Altro deve dire Collegato al PC con data/ora nuove e programma Blocco volume dicembre-febbraio; Workout deve mostrare schede A-D, settimana corrente, fatte viola, oggi rosa, future spente; avviare una scheda e controllare esercizi/serie senza salvare dati finti. Salvare un check-in vero o di prova concordato e verificarlo sul PC.
12. **Cover e Diva Bot.** Chiudere telefono, aprire da schermo esterno: intro BD viola/rosa, app piena senza banda nera sotto, card Proposta A una colonna, barra in fondo, Diva Bot visibile con fumetto leggibile che non copre pulsanti. Aprire telefono e verificare continuità.
13. **Prova aggiornamento sopra successiva.** Alla prossima versione firmata con stessa chiave e versionCode maggiore, installare sopra senza disinstallare: login Google, dati e permessi devono restare. Finché questa prova non è fatta, non dichiarare aggiornamenti futuri garantiti.
14. **Solo dopo verifica:** si può cancellare scorciatoia web telefono. PC web resta pannello coach. Vecchi documenti codice/check-in non cancellare senza backup e verifica.

## Import logbook A JSON, separato

Dopo app nuova verificata in palestra: esportare backup sedute B attuali, aprire JSON A in dry-run, confrontare conteggi/date/duplicati, importare solo con ok Alice, verificare logbook e possibilità Annulla import. Vecchia app A resta finché import non è verificato.

## Non condividere mai in chat

File `.jks`, Base64 della chiave, password chiave/keystore, valori GitHub Secrets, codice lungo telefono. Si possono condividere SHA-1/SHA-256 pubblici e Web client ID pubblico.

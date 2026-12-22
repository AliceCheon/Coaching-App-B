# Barbell Diva: vera app Android APK

> Nota per Alice e Sparki. Questa proposta prepara la fondazione dell'app
> Android installabile. **Non è una pubblicazione sullo store** e non va
> unita alla app vera senza l'ok esplicito di Alice.

## Scelta tecnica

Percorso scelto: **Capacitor**, cioè un guscio Android vero che impacchetta la
versione telefono esistente (`mobile/` + `comune/`), più un piccolo plugin
nativo Kotlin per **Health Connect**.

Perché:

- riusa schermate, codice lungo, Firebase e sincronizzazione già verificati;
- la pagina web da sola non può leggere Health Connect; una PWA/TWA resta
  troppo limitata per questo obiettivo;
- un'app Kotlin separata duplicherebbe interfaccia e sincronizzazione;
- grafica PC, regole Firestore e vecchia app A non vengono toccate.

Identità proposta: nome **Barbell Diva**, package id
`it.barbelldiva.coaching`. Il package id va confermato prima di una release:
cambiarlo dopo significa un'altra app per Android/Play.

## Cosa è pronto in questa proposta

- `capacitor.config.json` e progetto `android/` generato da Capacitor 9.2.
- Script `npm run android:prepara`: crea `www-android/` solo con `mobile/`,
  `comune/` e `app-config-b.js`; niente desktop/Study dentro l'APK.
- Pulsante **Importa da Health Connect** nella card Salute e Garmin.
  Sul web resta il fallback onesto: copia a mano. Nell'app Android il pulsante
  chiama il plugin nativo.
- Plugin `HealthConnectDivaPlugin.kt`: sola lettura di passi, sonno, battito a
  riposo e peso. Scrive negli stessi dettagli check-in già usati dalla card
  manuale, con fonte `Health Connect (Garmin)`. Nessuna seconda fonte confusa,
  nessun numero inventato se Health Connect è vuoto.
- Manifest con soli permessi Health Connect di lettura, schermata italiana che
  spiega perché servono, alias richiesto da Android 14+.
- Icona adattiva vettoriale viola/rosa con bilanciere e tema viola/nero.
- Test web `tests/260-app-android-apk.test.mjs`.

Sonno: il plugin somma le sessioni dalla mezzanotte precedente a mezzogiorno
del giorno scelto, così la notte appena finita entra nel giorno del risveglio.
Va verificato con dati Garmin reali: eventuali pisolini nella stessa finestra
potrebbero essere sommati.

## Schermo esterno Z Flip7: requisito centrale

Requisito di Alice: sul cover screen l'app deve stare **a schermo intero,
senza banda nera sotto e senza restare piccola**.

Verifiche fatte:

- Cover screen Z Flip7: circa **948×1048 px**, rapporto larghezza/altezza
  **0,905**, quasi quadrato.
- Prima, la media query “schermo largo” partiva da rapporto `1/1`: a 0,905
  rischiava di non scattare e lasciare la colonna telefono larga al massimo
  430 px, con bande laterali.
- Ora scatta da `4/5`; nel blocco cover `4/5–6/5` il contenitore è
  `width:100%; height:100%; max-width:none; margin:0; border-radius:0`,
  senza padding esterno, con safe area per barre/notch/camera e barra di
  navigazione ancorata in fondo.
- Manifest: `resizeableActivity=true`, supporto cambi dimensione, **nessun**
  `minAspectRatio`/`maxAspectRatio`, nessun blocco orientamento: sono le
  cause classiche di letterbox/bande nere Android.
- Screenshot locali Chromium a **474×524** e **316×349** (stesso rapporto del
  cover): contenitore esattamente 474×524 e 316×349, barra inferiore con
  fondo a 524/349, nessuno scroll orizzontale, nessuna banda nera sotto.
  Telefono aperto 412×915 resta a tutto schermo.

Limite onesto Samsung: il guscio web non può da solo obbligare Samsung a
mostrare un'app non ottimizzata sul cover screen, né scegliere sempre il
rapporto pieno. Su alcuni Flip bisogna abilitarla in
**Impostazioni → Funzioni avanzate → Labs → App consentite sulla schermata di
copertina** (nomi esatti possono variare col software), oppure con
**Good Lock → MultiStar → I ♡ Galaxy Foldable** e launcher cover. Samsung
avvisa che Labs/Good Lock non sono supporto ufficiale e le app possono
comportarsi in modo inatteso. Se compare l'icona del rapporto schermo,
scegliere il formato più pieno/quasi quadrato, non 16:9.

Prova che deve fare Alice sul suo Z Flip7 dopo installazione:

1. abilita Barbell Diva sul cover screen se Samsung la chiede;
2. chiudi il telefono e aprila dallo schermo esterno;
3. controlla che riempia tutta larghezza e altezza, barra Dashboard/Workout/
   Alimentazione/Corpo/Altro in fondo, nessuna banda nera sotto;
4. controlla che fotocamere/barre non coprano pulsanti importanti, scorri e
   tocca Altro → Salute e Garmin;
5. apri il telefono: deve continuare senza restare piccola o tagliata.

## Build e installazione: cosa manca

In questo ambiente di lavoro mancavano Java/Android SDK. JDK 21, SDK 37 e
Gradle sono stati scaricati localmente per provare, ma il daemon Gradle non
riesce a comunicare col client in questo ambiente (`Could not dispatch a
message to the daemon`, riprovato anche con `--no-daemon`, heap ridotto e
Gradle diretto): **l'APK non è stato compilato né verificato qui**.
Non dichiararlo pronto finché una build debug non finisce e non gira sul
telefono.

### Robot GitHub Actions (via consigliata)

`.github/workflows/android-apk.yml` compila l'APK debug sui server GitHub
(Node 24, Java 21, SDK del runner) e lo carica come artifact scaricabile
`barbell-diva-apk-debug`, senza segreti e senza store. Parte a mano da
GitHub → Actions → "APK debug Barbell Diva" → Run workflow, oppure a ogni
push sul ramo `pallino/app-android-apk` che tocca app Android/mobile.

Pallino ha provato a pubblicare il workflow il 16 dicembre 2026 con
approvazione di Alice, ma GitHub ha rifiutato la scrittura del file workflow
(403, permesso workflow non concesso all'integrazione). Alice lo ha creato a
mano correttamente sul ramo; la prima run è partita ma è fallita subito.
Capacitor 9 richiede Node 24 o superiore, quindi nel workflow
`node-version` deve essere `'24'`, non `'22'`. Inoltre
`android/gradle/wrapper/gradle-wrapper.jar` è un file binario e non è
arrivato nella repo con la pubblicazione testuale: la run #3 è fallita con
`Unable to access jarfile .../gradle-wrapper.jar`. Per questo il workflow
non usa `./gradlew`: installa Gradle 9.8.2 (versione dichiarata in
`gradle-wrapper.properties`, compatibile col progetto) con
`gradle/actions/setup-gradle@v6` e compila con `gradle`. Finché una run
non è verde e l'artifact non è presente, l'APK non esiste ancora.

Passo manuale per Alice (2 minuti, dal PC):
1. Apri la repo su GitHub e scegli il ramo `pallino/app-android-apk`.
2. Add file → Create new file, nome `.github/workflows/android-apk.yml`.
3. Incolla il contenuto qui sotto, Commit changes sullo stesso ramo.
4. Vai in Actions → "APK debug Barbell Diva" → Run workflow sul ramo.
5. A run verde, scarica l'artifact `barbell-diva-apk-debug`.

```yaml
name: APK debug Barbell Diva

# Compila l'APK debug sul robot GitHub e lo carica come artifact
# scaricabile. Nessun segreto: firma debug di sviluppo, niente store.
# Parte a mano (workflow_dispatch) o quando cambia il ramo APK.

on:
  workflow_dispatch:
  push:
    branches:
      - pallino/app-android-apk
    paths:
      - 'android/**'
      - 'mobile/**'
      - 'comune/**'
      - 'scripts/prepara-android.mjs'
      - 'capacitor.config.json'
      - 'package.json'
      - 'package-lock.json'
      - '.github/workflows/android-apk.yml'

permissions:
  contents: read

jobs:
  apk-debug:
    runs-on: ubuntu-24.04
    timeout-minutes: 30
    steps:
      - name: Codice
        uses: actions/checkout@v4

      - name: Node
        uses: actions/setup-node@v4
        with:
          node-version: '24'
          cache: npm

      - name: Java 21
        uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: '21'

      - name: Gradle 9.8.2
        uses: gradle/actions/setup-gradle@v6
        with:
          gradle-version: '9.8.2'

      - name: Dipendenze web
        run: npm ci --ignore-scripts

      - name: Prepara www-android e sincronizza Capacitor
        run: |
          node scripts/prepara-android.mjs
          npx cap sync android

      - name: Licenze SDK Android
        run: yes | "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" --licenses > /dev/null || true

      - name: Compila APK debug
        working-directory: android
        run: gradle --no-daemon assembleDebug

      - name: Verifica APK
        run: |
          APK=android/app/build/outputs/apk/debug/app-debug.apk
          test -f "$APK"
          ls -lh "$APK"
          "$ANDROID_HOME/build-tools/37.0.0/aapt" dump badging "$APK" | head -5 || \
            find "$ANDROID_HOME/build-tools" -name aapt -exec {} dump badging "$APK" \; | head -5

      - name: Carica APK scaricabile
        uses: actions/upload-artifact@v4
        with:
          name: barbell-diva-apk-debug
          path: android/app/build/outputs/apk/debug/app-debug.apk
          retention-days: 30
          if-no-files-found: error
```

Scaricare e installare: GitHub → Actions → run verde → Artifacts →
`barbell-diva-apk-debug` → scarica lo zip, estrai `app-debug.apk`, copialo
sullo Z Flip7, aprilo e consenti l'installazione da quella sorgente se
Android la chiede. Poi verifica cover screen pieno senza banda nera,
telefono aperto, codice lungo e Importa da Health Connect col Garmin.

Su un PC con Android Studio:

```bash
npm install
npm run android:sync
npx cap open android
```

In Android Studio: lascia scaricare SDK/JDK richiesti, collega lo Z Flip7 con
debug USB oppure usa Run sul dispositivo. Da terminale, con JDK e Android SDK
configurati:

```bash
npm run android:debug
```

APK debug atteso:
`android/app/build/outputs/apk/debug/app-debug.apk`.
Installazione manuale: copia l'APK sul telefono, aprilo e consenti
l'installazione da quella sorgente se Android la chiede. La debug è firmata
con chiave di sviluppo: va bene per provare, non per distribuire.

Release: serve una chiave di firma privata custodita fuori dal repository,
con backup sicuro; mai committare keystore o password. Per Play serve AAB,
account sviluppatore, privacy policy pubblica, Data Safety e dichiarazione
Health Apps con giustificazione di ogni tipo di dato salute. Health Connect
richiede permessi minimi e spiegazione coerente con la privacy policy.

Nota snapshot GitHub: file binari generati (wrapper jar, PNG, asset copiati,
`www-android/`, build) non vanno nella proposta testuale. Dopo clone:
`npm install`, `npm run android:prepara`, `npx cap sync android`; se manca il
wrapper, Android Studio/Gradle lo rigenera.

## Garmin e Health Connect, domani

1. Carica e accoppia il Venu 3S con Garmin Connect; indossalo la notte.
2. In Garmin Connect cerca la condivisione con Health Connect e attivala se
   proposta; sincronizza.
3. Apri Barbell Diva APK → Altro → Salute e Garmin → **Importa da Health
   Connect**; concedi solo passi, sonno, battito a riposo e peso.
4. Verifica giorno, valori e fonte; poi controlla sul PC che il check-in sia
   arrivato. Se manca qualcosa, resta la copia manuale.

## Sicurezza e privacy

- Codice lungo e regole Firestore invariati.
- Permessi salute solo lettura; nessuna scrittura in Health Connect.
- Dati salute sensibili: salvati nel check-in Firebase già protetto dalle
  regole; fonte marcata.
- Prima di Play o distribuzione ad altre persone: privacy policy pubblica,
  consenso chiaro, revoca permessi spiegata, dichiarazione Health Apps.

## Roadmap

1. Alice approva o corregge questa proposta; conferma package id.
2. Build debug su PC/Android Studio; correggere eventuali errori Kotlin.
3. Installazione Z Flip7: prova cover screen, telefono aperto, codice lungo.
4. Prova Health Connect con Garmin reale e confronto valori.
5. Solo dopo: firma release, privacy policy pubblica, eventuale Play interno.
6. Notifiche/sincronizzazione automatica in background solo in una fase
   successiva, con permessi espliciti.

### Correzione risorse 16 dicembre 2026

La run con Gradle ufficiale ha superato il wrapper mancante e si è fermata su
`Duplicate resources` per `color/ic_launcher_background`, definito sia in
`values/colors.xml` sia in `values/ic_launcher_background.xml`. La correzione
lascia una sola definizione viola in `values/ic_launcher_background.xml`,
rende splash e icona adattiva testuali/vettoriali senza PNG binari e punta il
foreground a `@drawable/ic_launcher_foreground`. Il push sul ramo
`pallino/app-android-apk` fa ripartire il robot; APK e verifica cover screen
restano da confermare solo con run verde e artifact presente.

## Aggiornamento dentro l'app

L'app Android controlla `versione-android.json` sul ramo APK. Il banner
"Nuova versione disponibile" appare solo se il `versionCode` pubblicato è
strettamente maggiore di quello installato (`BD_B.versionCodeAndroid`) E
`apkUrl` è un link HTTPS configurato a un `.apk` reale: nessun download
silenzioso, Android chiede conferma e permesso di installazione se necessario.
Con `apkUrl` vuoto (nessuna Release ancora) non appare nessun banner e nessun
pulsante verso un 404. Build corrente: `b2.01-cover-a-20261217`,
`versionCode 201`, `versionName 2.01`, `apkUrl` vuoto finché non esiste una
Release con l'asset.

Per pubblicare un aggiornamento: compila con il robot incrementando
`versionCode`/`versionName`/`versionCodeAndroid`, crea una GitHub Release
pubblica e carica `app-debug.apk` come asset, poi aggiorna `build`,
`versionCode` e `apkUrl` (link diretto all'asset della Release) in
`versione-android.json`. Gli artifact Actions non bastano perché richiedono
login GitHub.

## Avvio bloccato su vecchia schermata (17 dicembre 2026)

Alice ha installato l'APK con intro BD ma vedeva ancora la vecchia schermata
piatta "Barbell Diva…" bloccata. Il pacchetto `www-android` generato si avvia
correttamente in locale (intro BD, redirect a `mobile/index.html`, Dashboard):
il blocco viene dalla vecchia APK/cache WebView sul telefono. Tutte le prime
APK avevano `versionCode 1` / `versionName 1.95`, indistinguibili per Android
e per Alice (zip artifact con lo stesso nome in Download).

Correzione build `b1.99-avvio-20261217`: `versionCode 199`,
`versionName 1.99` (da incrementare a ogni APK), redirect iniziale con
cache-busting `mobile/index.html?v=...`, meta no-cache, e al primo avvio di
una versionCode nuova l'app svuota solo la cache pagine WebView e ricarica
(dati locali e codice di abbinamento intatti). Niente disinstallazione:
installare sopra; in Impostazioni app la versione deve dire 1.99.


## Cover Proposta A e progresso Workout (17 dicembre 2026)

Alice ha scelto la **Proposta A · Card piene** per lo schermo esterno Z Flip7:
una sola colonna a tutta larghezza su Dashboard, Workout, Alimentazione,
Corpo e Altro, card piene, testi a capo, barra inferiore ancorata e cover
sempre pieno senza banda nera. Diva Bot resta visibile e protagonista dove
già presente, con fumetto leggibile che non copre pulsanti o contenuti.
Telefono aperto invariato.

Progresso Workout dai dati reali pubblicati dal PC: settimane fatte viola,
scheda consigliata da fare oggi rosa acceso, future spente, con legenda
«Fatta / Da fare oggi / Ancora da fare». Se il PC non manda le settimane
fatte, niente conteggi d'esempio: griglia spenta e avviso di ripubblicare.
Build `b2.01-cover-a-20261217`, `versionCode 201`, `versionName 2.01`.

## Aggiornamento 17 dicembre 2026: firma stabile e Google

Vedi `docs/google-firma-stabile.md`. Causa aggiornamenti rifiutati: chiave
debug effimera diversa a ogni run. Serve chiave personale nei GitHub Secrets,
modifica workflow manuale di Alice e un'ultima disinstallazione. Telefono:
pulsante Entra con Google nativo, codice lungo solo ripiego; PC pubblica anche
sull'uid Google. Configurazione Firebase Web client ID + SHA-1 stabile da
completare una volta prima di dichiarare Google funzionante sul telefono.

## v2.04 progresso programma attivo e cover Dashboard completa

Causa griglia A-D S1-S8 tutta viola: il PC pubblicava `settimaneFatte`
contando tutte le sedute storiche B, senza filtrare programma attivo, periodo
o completamento. Lo storico dei blocchi precedenti riempiva quindi ogni cella
del programma nuovo. Ora contano solo sedute completate con `programId` del
programma attivo, oppure senza `programId` ma con data dentro il periodo del
programma; bozze, future e sedute prima dell'inizio sono escluse. La scheda
consigliata usa lo stesso filtro e la seduta reale più recente. Se B non ha
ancora sedute del programma attivo (import A non ancora fatto), il PC pubblica
vuoto dichiarato: griglia spenta, solo oggi rosa, avviso «nessuna seduta di
questo programma registrata ancora». Nessun completamento inventato.

Cover Z Flip7: la media query quasi quadrata già scattava, ma dentro la card
check-in restavano righe strette e pulsanti piccoli da telefono aperto. Solo
nella cover Dashboard ora card piene in una colonna, etichetta check-in sopra e
cinque pulsanti larghi 48px sotto, pulsanti principali minimo 52px, metriche
2x2 grandi, Diva Bot protagonista, barra a fondo, nessuno scroll orizzontale.
Telefono aperto invariato. Build `b2.04-progresso-20261217`, versionCode 204,
versionName 2.04; installare sopra la 2.03 firmata stabile, login Google e
dati restano, cache WebView svuotata al cambio versione.

Nota per Sparki: non toccare grafica/layout PC; qui cambia solo la logica di
pubblicazione progresso/consigliata e CSS cover telefono. Non reintrodurre
conteggi storici senza filtro programma: dopo import A, le sedute importate
devono portare `programId`, data, settimana e stato completato per colorare
solo il programma giusto.

## v2.05 popup messaggio atleta e promemoria locali

Popup Workout: causa assenza, il campo PC «Messaggio per l'atleta
(all'apertura)» (`profilo.messaggio`, campo vivo
`data-pr-c="programma-messaggio"`; `#pr-msg` è la copia statica nascosta
negli strumenti) non entrava in `BD_SETTIMANA` né in
`documentoPrescrizione`, quindi non veniva mai pubblicato. Ora viaggia
come `messaggioAtleta` in `prescrizioniTelefono/{uid}` (anche vuoto, così
cancellarlo sul PC lo toglie dal telefono), entra nell'impronta della
pubblicazione automatica e il telefono lo legge con le schede. Alla prima
entrata in Workout del giorno per quella scheda/settimana, Diva Bot lo
presenta in un popup (frase breve a rotazione + espressione esistente,
messaggio protagonista, X resta in Workout, «Inizia» va in Live). Una
volta per giorno+programma+scheda+settimana+testo: rientrare non lo
rimostra, un messaggio nuovo della coach si rivede una volta. Vuoto:
nessun popup. Cover e aperto pieni, niente banda sotto.

Promemoria locali Android veri, generati dal telefono (nessun server):
check-in ogni giorno 11:00 → Dashboard, dopo pranzo 14:30 →
Alimentazione, questionario lunedì 12:00, peso lunedì 11:00 → Corpo,
pliche/circonferenze 1° del mese 11:00 → Corpo › Pliche. Orari
Europe/Rome, voci accendibili/spegnibili e orari modificabili in
Altro › Promemoria della Diva (campanella in testata). Lato nativo
Kotlin (`PromemoriaDiva`, `NotificheDivaPlugin`, ricevitori allarme e
avvio): impostazioni in SharedPreferences, riprogrammazione a ogni
avvio app, dopo riavvio telefono, aggiornamento app e cambio ora/fuso.
Permesso notifiche chiesto una volta al primo avvio v2.05 e poi dal
tasto in impostazioni. Precisione onesta: allarme esatto solo se Android
consente «allarmi precisi» per l'app (tasto dedicato in impostazioni,
consenso di Alice in Android); altrimenti allarme inesatto che può
slittare di qualche minuto. Niente permesso sveglia riservato. Sul web
le impostazioni si salvano ma i promemoria non suonano, e la schermata
lo dichiara. Il tocco sulla notifica apre la sezione giusta sia ad app
chiusa sia ad app già aperta.

Build `b2.05-popup-notifiche-20261217`, versionCode 205, versionName
2.05: installare sopra la 2.04 firmata stabile, login Google e dati
restano, cache WebView svuotata al cambio versione. Il workflow
esistente compila già sui rami `pallino/**` quando cambiano
android/mobile/comune: nessuna modifica workflow necessaria.

Nota per Sparki: grafica/layout PC non toccati. In `desktop/index.html`
cambiano solo le query di cache-busting di `app-v31.js` e
`prescrivi-telefono.js`; in `desktop/app-v31.js` solo il passaggio di
`messaggioAtleta` in `BD_SETTIMANA`. Non rimuovere `messaggioAtleta`
da pubblicazione/impronta: senza, il popup torna muto.

## v2.09 pubblicazione non bloccata (nota per Sparki)
- Il tasto manuale non resta più «Pubblico…»: uid Google corrente letto prima, timeout 15s su lettura/scrittura/rilettura, pulsante sempre riabilitato.
- L'ascolto auth PC non scade dopo 20 secondi se Firebase B parte tardi.
- Consigliata dopo import A: A/B/C fatte nel periodo attivo => D, come progresso.
- Grafica PC non toccata.

## v2.10 autopubblicazione robusta, popup solo Avvia, gesto indietro

- PC controllo versione no-store 60s/focus/online/visibilità, ricarica sola se build cambia (rimanda se Alice scrive, anti-loop). Niente Ctrl+F5 routine dopo pagina v2.10 caricata; pagina pre-v2.10 in cache non può ricevere guard finché non scade/riapre.
- Watchdog 30s, retry auth/dati, niente pubblicazione vuota prima programma+sedute, impronta destinazioni, verifica server scheda/settimaneFatte. Ripubblica ora solo emergenza.
- Colori reali A/B/C S1 viola, D S1 rosa, future spente; D con settimaneFatte vuoto dichiarato non sincronizzato, viola non inventati sul telefono.
- Popup solo Avvia workout/Inizia allenamento, mai apertura/Workout. X/indietro chiudono e segnano visto; Inizia va Live.
- Back Samsung: OnBackPressedCallback chiama BD_INDIETRO: popup, workout, sottopagine, sezioni, Dashboard background.
- Build b2.10, versionCode 210, apkUrl vuoto finché Release firmata verificata. Grafica PC Sparki intatta.

## v2.11 sync vero e progresso A/B/C
- Causa: sedute reali A/B/C source App con programId copia A diverso da programma B e fase diversa; meta B poteva perdere id/startDate top-level. Ora id canonico/campi documento conservati, alias riconosciuti, sedute completate coerenti con periodo+settimana del programma attivo colorano A/B/C S1, storico fuori periodo escluso, consigliata D.
- Telefono: «Sincronizza ora» non è più salva finto: invia coda, forza rilettura numeri+schede bypassando freno 10s, toast/stato onesti se progresso incompleto.
- Build b2.11-sync-progresso-20261218, versionCode 211, apkUrl vuoto finché Release firmata verificata. Grafica PC Sparki intatta. Nota Sparki: non reintrodurre data-salva sincronizzazione; identità programma deve restare canonica con alias.

## v2.12 sync cloud: causa radice e diagnostica (nota per Sparki)
- Causa principale screenshot PC: autopubblicazione chiamava il pubblicatore senza sdk/finestra/build, quindi diceva «app PC non accesa» anche con Google valido. Ora sdk/finestra/build sono iniettati e risolti dinamicamente.
- Pubblicazione manuale: prima scriveva/verificava il vecchio codice e, se la verifica falliva, non raggiungeva mai il documento Google letto dal telefono. Ora Google prima, tutte le destinazioni tentate, esiti per tipo (google/codice, mai valori), successo se Google o almeno una destinazione verifica.
- Verifica cloud canonica: ordine chiavi mappa Firestore e ordine settimane non sono mismatch; motivo specifico (scheda/progresso/build).
- Programma: meta vuoti non cancellano startDate/fase top-level, Timestamp/{seconds} e date italiane normalizzati ISO, inizio invalido non diventa oggi, alias programma ampliati. Diagnostica progresso con motivo.
- Telefono: attende primo stato auth prima di anonimo, identità cambiata aggiorna collegamento/listener; lettura sceglie pubblicazione più nuova/completa tra lungo/corto.
- Diagnostica visibile PC e telefono Altro: build PC/telefono, scheda/settimana, progresso A/B/C, motivo, destinazione letta/verificata per tipo. Nessun uid/codice mostrato.
- Stati coerenti: «Dati pronti» non implica cloud; successo autopubblicazione sostituisce vecchio errore manuale.
- Build b2.12-sync-cloud-20261218, versionCode 212, versionName 2.12, apkUrl vuoto finché Release firmata verificata. Grafica/layout PC Sparki intatti; non toccare iniettori sdk/destinazioni/verifica canonica.

- v2.13: pubblicazione PC sovrascrive documento completo (niente merge che conserva settimaneFatte storiche annidate); canonico tipi misti/lowercase; telefono normalizza A-D e spegne avviso se progresso coerente. Non reintrodurre merge:true su prescrizioniTelefono.

## v2.14 Logbook telefono completo (nota per Sparki)
- Causa: Logbook telefono restava mockup 31/29/27 ottobre: `applicaNumeri` non sostituiva `DATI.sedute`; PC pubblicava solo `seduteRecenti` max 20 e telefono le ignorava.
- PC pubblica `numeri.logbookTelefono`: tutte sedute completate/importate in riassunto (data ISO, scheda, settimana, esercizi, durata, volume, fonte), deduplicate, ordinate più recente prima, cap dichiarato 240 con totale/troncato/ultima. Dati reali backup 18/12: 119/119, ultima 17/12 C S1, payload ~19 KB.
- Telefono sostituisce sempre mockup quando legge pubblicazione, mostra tutte con scroll e conteggio; fallback `seduteRecenti` per pubblicazioni vecchie. Niente cestino finto su importate: correzioni dal PC. Diagnostica Altro dichiara sedute Logbook pubblicate/ultima.
- Build b2.19-garmin-auto-20261218, versionCode 214, apkUrl vuoto finché Release firmata verificata. Grafica/layout PC Sparki intatti.

- v2.14 uscita Live: indietro/cambio sezione con serie o note apre popup Diva Bot (Resta / Salva bozza sul telefono ed esci / Esci senza salvare). Bozza locale per giorno+scheda+settimana, ripristinata rientrando in Live; non cloud, così non sembra seduta completata. Annulla svuota sessione e quaderno; salvataggio finale cancella bozza.

Nota Sparki v2.15: storico esercizio Live vero da `storicoEserciziTelefono` pubblicato dal PC (alias catalogo, ultime 12 occorrenze, serie kg/reps/RPE/RIR/note); feedback fine e orari inizio/fine salvano nello stesso documento seduta telefono; PC legge sedute telefono sia da vecchio codice sia da account Google e le unisce senza doppioni a Logbook/storico pubblicato. Grafica/layout PC non toccati.


## v2.16 Logbook cestino/origine, anteprima oggi, uscita Live
- Ogni seduta Logbook mostra programma di origine (programId/alias/fase risolti sul PC); cestino con conferma Diva Bot, tombstone esclusione bdB + deletedAt copia B/telefono, Annulla ripristina; non torna da sync/import.
- Card Oggi tappabile: anteprima esercizi serie×reps/kg/note, Diva Bot ironica.
- Indietro/freccia Live chiede conferma sempre a workout iniziato, anche senza serie; resta/bozza/esci. Grafica PC Sparki intatta.

## v2.17 recupero seduta / anti-perdita (proposta, non unita)

Caso 18/12 scheda D: prova cancellata e seduta vera condividono id
`giorno-scheda`; `merge:true` conservava `deletedAt`, il PC scartava la
completa e una copia prova da altra identità ricompariva. Ora: nuovo
salvataggio azzera `deletedAt`, archivia `versionePrecedente` nello stesso
documento, PC/logbook riconoscono `completedAt > deletedAt` e deduplicano
giorno+scheda tenendo la più completa. Bozza Live automatica a ogni
scrittura/visibilità/resize, banner "Bozza ritrovata". Non cancellare
documenti cloud per recuperare: usare `recuperaSedutaPiuCompleta`.
Nota per Sparki: non reintrodurre merge senza azzerare deletedAt sulle
sedute telefono, né dedupe per solo id nel Logbook.

## v2.18 Garmin/Health Connect (proposta, nota per Sparki)
Import riempie i campi e dichiara valori/mancanti. Plugin legge anche
ExerciseSession + calorie attive + battito medio/max, aggancia alla seduta
del giorno (campo `garmin`) e il Logbook mostra durata/kcal/bpm. Body
Battery resta solo Garmin Connect (non passa da Health Connect).

## v2.19 import Garmin/Health Connect automatico (proposta, nota per Sparki)

L'import non aspetta più il pulsante: parte da solo all'apertura dell'app
(ritardato ~3 s, dopo splash/login), entrando in Altro e a fine workout
appena la seduta è salvata (aggancio Garmin immediato nel Logbook).
Anti-ripetizione: un import alla volta; apertura max ogni 15 minuti, Altro
ogni 2 minuti, fine workout sempre. Idempotenza: stesso documento del
giorno con merge, aggancio sulla stessa seduta, impronta dei valori in
`bd-b.v1.healthAuto` — valori identici non si riscrivono, nessun duplicato.
Stato onesto persistito e mostrato nella card Altro › Salute e Garmin e
nella schermata fine workout. Automatico silenzioso: senza permessi Health
Connect NON compare il popup permessi; lo stato lo dice e il pulsante
«Importa da Health Connect» resta per concederli/forzare (plugin nativo:
parametro `silenzioso`). Sul web niente automatico, inserimento a mano.
Build `b2.19-garmin-auto-20261218`, versionCode 219, versionName 2.19,
`apkUrl` vuoto finché Release firmata verificata.
Nota per Sparki: grafica/layout PC intatti (solo stringa build aggiornata
nei riferimenti anti-cache). Cover Z Flip7 full-screen senza banda, Diva
Bot, login Google e installazione sopra senza disinstallare non toccati.
Non rimuovere throttle/impronta/silenzioso: senza, ogni apertura riscrive
e il popup permessi spunta a sorpresa.

## v2.20 workout vivo (proposta, nota per Sparki)

Dopo la prova in palestra, solo mobile/ + test + versioni (grafica PC tua
intatta, solo stringa build anti-cache): nuovo `mobile/workout-vivo.js`
(importato da `mobile/sync.js`) con spunta «fatto» per serie (persistita in
sessione/bozza/seduta `fatto:true`), timer recupero automatico alla spunta
(REC scheda o default dichiarato 1:30, +30s/annulla, bip+vibrazione; timer
generale a «Completa esercizio» resta con +30s/annulla), metronomo TUT vero
(fasi eccentrica/pausa/concentrica dal TUT scheda, default dichiarato 2-0-2,
start/stop, bip cambio fase), tastiera numerica in-app per kg/reps/RPE/RIR
(campi `readonly inputmode="none"`, niente tastiera telefono; nota con
tastiera lettere compatta + anteprima leggibile e layout spostato; back
chiude tastiera/popup PR prima di uscire), «Condividi allenamento» vero
(Web Share → copia appunti → motivo onesto), colori workout/live più
luminosi rosa/viola gradiente (solo sezione workout, cover Proposta A
intatta), Diva Bot attiva con frasi contestuali e drag touch/mouse
(posizione ricordata `bd-b.v1.divaPos`, mai sopra la nav), popup PR con
fuochi CSS contro lo storico pubblicato dal PC (una volta per
esercizio/seduta, flag in bozza). Build `b2.27-audit-decisioni-20261219`,
versionCode 220, versionName 2.20, `apkUrl` vuoto finché Release firmata
verificata. Screenshot anteprima in `v220-screenshot/` (2 varianti colori:
A applicata, B pastello solo mockup). Non rimuovere readonly/inputmode
none né il flag PR: tornano tastiera telefono e fuochi a ripetizione.

v2.21 schermate collegate: nessun `data-salva` finto sul telefono. Passi
(Dashboard), sonno/recupero, alimentazione/macro/pasti/target, integratori
(elenco e spunte), «I miei dati», Anamnesi, Limitazioni e Questionario
salvano nei dettagli del giorno (`checkins/{uid}/giorni/{data}`, merge,
stesso giorno = aggiornamento, mai doppioni/cancellazioni); peso/misure/
pliche e Garmin Health Connect automatico v2.19 restano, con Dashboard
aggiornata subito all'import e pesata manuale Corpo non sovrascritta dal
peso Garmin. Il PC legge le schermate dai documenti telefono, le mostra
(tile Dashboard, Salute e recupero, Integratori, Dati cliente › Anamnesi)
e le ripubblica dentro `numeri` (prima passi/peso/macro sparivano alla
ripubblicazione). Backup telefono = file locale vero (export/import copie
locali, cloud intatto). Build `b2.27-audit-decisioni-20261219`,
versionCode 221, versionName 2.21, `apkUrl` vuoto finché Release firmata
verificata. Screenshot anteprima in `v221-screenshot/`.

## v2.27 decisioni audit — nota per Sparki (19/12/2026)

Proposta OTA sopra APK v2.23, build `b2.27-audit-decisioni-20261219`, **non unire senza ok esplicito di Alice dopo anteprima**. Dashboard dati veri; Integratori PC collegata; Misure PC nel cloud telefono; Reset/Bulk/Cut salva scelte senza imporre fase/target; tile Alimentazione e integratori / Tema ed espressioni; emergenza in «Se qualcosa non va»; Backup export cloud completo (import resta locale, dichiarato); Cerca esercizio collegata; chip F=Forza/R=Range reps veri; Stress vero da check-in/volume/tecniche; Prehab nascosta finché vuota; Suggerimenti Diva Bot giudizio 1–10 dai dati reali (volume, intensità, fase, nutrizione, peso/obiettivo, ordine, quantità dati) con fonti dichiarate; toggle ON/OFF suggerimenti in costruzione scheletri salvato sul PC.

Blocco nascosto gigante `#programma-strumenti` e modale `#pg-lib` rimossi da `desktop/index.html` su decisione Alice; preservato `#pr-mspiega` per Spiegazioni viva. Grafica/layout PC non ridisegnati. Cover Z Flip7 piena senza banda nera, Diva Bot protagonista, popup solo Avvia workout, back chiude popup/workout, niente disinstallazioni/codici/download routine.

## v2.28 Fitdays
Build `b2.28-fitdays-20261219`, versionCode 228, Release firmata pubblicata.
Diagnosi peso Fitdays assente (19/12): Barbell Diva aveva già READ_WEIGHT (l'import Garmin riusciva, e il plugin richiedeva tutti i permessi base); Fitdays "Connessione sanitaria SU" non basta se in Health Connect manca la scrittura Peso/Grasso per Fitdays o se la pesata è precedente all'attivazione: serve pesata nuova dopo i permessi.
Novità: plugin legge anche BodyFat/LeanBodyMass/BodyWaterMass/BoneMass/BasalMetabolicRate (permessi opzionali: negarne uno non rompe Garmin), peso con fonte; web salva `dettagli.composizione`, Corpo mostra card Fitdays, PC la mostra e la ripubblica nei numeri; stato import dichiara peso/composizione mancanti con guida permessi. Circonferenze metro Fitdays: Health Connect non ha un tipo circonferenze, non possono passare da lì; campi Corpo › Misure già pronti per copia da Fitdays, nota onesta in pagina.
Serve un APK v2.28 sopra v2.23 (permessi nativi nuovi, sola lettura, firma stabile, login/dati intatti); poi OTA web come sempre. Nota Sparki: grafica PC non ridisegnata, solo riga composizione nei dati telefono.


## v2.30 fix urgente PC + Fitdays Dashboard (proposta OTA, non unire senza ok Alice dopo anteprima)
Build `b2.30-pc-strumenti-fitdays-20261219`, nativo minimo 228, nessun nuovo APK. Fix urgente: rimosso riferimento residuo `strumenti` in desktop/app-v31.js dopo cancellazione #programma-strumenti v2.27, causa «lettura non riuscita: strumenti is not defined» sul PC.
Diagnosi 19/12: composizione v2.28 era solo in Corpo; Dashboard peso leggeva solo numeri ripubblicati PC e storico pesate partiva solo entrando in Corpo, quindi pesata salvata/importata poteva restare trattino in home. Fix: storico caricato anche in Dashboard e ridisegno home al cambio, peso salute/cache come fallback immediato, card Composizione Fitdays visibile sotto metriche Dashboard e in Corpo, stato import/guida permessi esatta se manca. Nota Sparki: grafica PC non toccata; non rimuovere card/stato, Alice deve vedere dove arrivano i dati.

## v2.32 decisioni + feedback veri (proposta, non unire senza ok Alice dopo anteprima)
Build `b2.32-decisioni-feedback-20261219`, nativo minimo 228, OTA sopra v2.28, nessun APK.
«Cosa fare questa settimana» non è più «motore non attivo»: decisione onesta da check-in recenti + RPE ultime sedute + sedute 7 giorni, con confidenza e fonti (desktop/decisioni-feedback-pc.js, sola lettura, classi ck-* esistenti). Storico decisioni ricostruito per settimana dalle sedute registrate, dichiarato come ricostruzione. Feedback post-allenamento legge le sedute vere (feedback telefono pump/fatica/dolore/energia/RPE, journal importato, RPE serie), non più solo journal da backup (0 voci con 119 sedute). Nota Sparki: grafica PC non ridisegnata, solo agganci data-decisione-*/data-storico-decisioni in desktop/index.html.

## v2.33 diagnosi notifiche (proposta, non unita)

Alice il 20/12/2026 ha detto che i promemoria 11:00 e 14:30 non arrivano.
La proposta aggiunge in Altro > Promemoria: diagnosi vera di permesso,
notifiche attive, importanza canale Samsung, orari precisi, batteria libera,
ultimo esito; prova immediata e prova programmata tra 1 minuto; scorciatoie
a impostazioni notifiche/batteria. Serve APK v2.33 sopra v2.28 (nativo nuovo),
login/dati intatti, niente disinstallare. Verifica solo su Z Flip7 di Alice.
Nota per Sparki: grafica PC non toccata.

## v2.34 Cosa fare minimale + tempo stimato + Diva Bot vera (proposta, non unire senza ok Alice dopo anteprima)

Build `b2.34-cosa-fare-minimale-20261220`, OTA web sopra APK v2.33 (nativo minimo 233), nessun nuovo APK/download/disinstallazione.
Alice ha scelto C Minimale elegante: «✦ Continua così», pill sedute/confidenza/RPE, storico «Ultime settimane» a righe pulite; via «avanti come da scheda». Tempo attivo/totale: stima dichiarata da serie×rip×TUT (cadenza 2-0-2=4s) + recuperi + 3′ transizione tra esercizi; TUT/recupero mancanti stimati (3s / 90s) e dichiarati, non più «non registrato» se ci sono serie/rip. Suggerimenti: Diva Bot giudica con la robottina vera SVG (comune/diva-volto.js, espressione dal voto), non emoji; stessa figura nel giudizio scheletri.
Nota per Sparki: grafica/layout PC non ridisegnati, solo classi ck-fare-*/ck-storico-* nella card esistente; mockup Anelli Deboli più carino preparato a parte, nessuna scelta ancora.

## v2.35 sticker corona + v2.36 sticker solo popup PR (proposta, non unire senza ok Alice dopo anteprima)

v2.35 (unita 20/12/2026): sticker corona Diva Bot con le 6 espressioni
(comune/diva-sticker.js), Diva Bot originale resta protagonista.
Alice poi ha detto che nella card PC «Cosa fare» lo sticker copriva le
scritte: v2.36 lo toglie da quella card (desktop/index.html +
desktop/decisioni-feedback-pc.js), resta solo nel popup PR del workout
(mobile/workout-vivo.js). Build `b2.36-sticker-solo-pr-20261220`, OTA web
sopra APK v2.33 (nativo minimo 233), nessun nuovo APK/download/disinstallazione.
Nota per Sparki: grafica/layout PC non ridisegnati, rimossi solo div/CSS
.ck-sticker dalla card; non rimettere lo sticker lì.

## v2.37 notifiche vere (proposta, non unita, anteprima per Alice — 21/12/2026)

Build `b2.53-passo122b-fix-etichette-anagrafica-20261222`, versionCode 237, versionName 2.37,
nativo richiesto 237, `apkUrl` vuoto finché la Release firmata v2.37 non è
verificata (niente banner verso un file inesistente). Serve APK v2.37 sopra
v2.33 con firma stabile: login/dati intatti, mai disinstallare.

Contesto: lunedì 21/12/2026 i promemoria veri 11:00 (check-in + peso) non
sono arrivati sullo Z Flip7 di Alice; diagnosi v2.33 alle 11:38: permesso
sì, notifiche attive sì, canale importanza 4, orari precisi sì, batteria
libera NO, ultimo esito «prova 1 minuto mostrata» (notify() chiamato, non
prova che Alice l'abbia vista). Anche dopo batteria senza restrizioni,
nessuna notifica.

Fix mirato: (1) `MainActivity.onResume` riprogramma gli allarmi e il JS al
ritorno visibile risalva/riprogramma e ridipinge la diagnosi (ritorno da
impostazioni batteria Samsung non era più un vicolo cieco); (2) diagnosi
vera aggiuntiva: Non disturbare/Modalità (`currentInterruptionFilter`),
canale bypass DND/lockscreen/suono, notifiche in tendina
(`getActiveNotifications`), prossimo allarme persistito per voce con esito
pianificazione per voce (errori dichiarati, non ingoiati), ultimo esito per
voce non più sovrascritto dalla prova; (3) recupero una tantum del
promemoria perso oggi entro 3 ore (dopo 90 s di grazia) all'apertura/
ripresa, marcato id+data, dichiarato «Recuperato», senza duplicare se già
mostrato o in tendina; (4) «Prova VERA check-in tra 2 minuti»: stessa
voce/ricevitore/canale/allarme preciso, PendingIntent separato, allarme
vero delle 11:00 non cancellato né riprogrammato; (5) visibilità notifica
e canale `VISIBILITY_PUBLIC` (blocco/cover).

Nota per Sparki: grafica/layout PC non toccati; Diva Bot originale resta
protagonista, sticker solo popup PR; cover Z Flip7 piena senza banda nera
(Proposta A intatta); popup solo «Avvia workout», back chiude popup/
workout. Non unire senza ok esplicito di Alice dopo anteprima; verifica
vera solo sul suo Z Flip7 (prova vera vista + un promemoria vero arrivato).

## v2.41 workout: tastiera note, storico, scheda prossima (proposta, anteprima per Alice — 22/12/2026)

Ramo `pallino/workout-tastiera-storico-scheda`, partito da main
`b2.41-workout-nota-storico-20261222` (Sparki/Genny sul PC). OTA web sopra
APK v2.37 (nativo 237), nessun nuovo APK/download/disinstallazione,
login/dati/bozze intatti. NON unire senza ok esplicito di Alice dopo
l'anteprima; verifica vera solo sul suo Z Flip7.

Pacchetto confermato da Alice: (1) note esercizio con tastiera Samsung
(campo nativo, in vista sopra la tastiera), tastierino numerico in-app
resta per kg/rip/RPE/RIR; (2) note nello storico esercizio, anche la sola
nota senza serie (salvataggio → lettura PC → pubblicazione → schermata);
(3) scheda prossima dall'ultima fatta davvero: la settimana si apre con
la A, dopo la A tocca alla B anche di lunedì (causa D: le sedute dal
telefono con `source: telefono` erano escluse dal conto PC; ora contano,
e il telefono ricalcola dal Logbook con motivo visibile in Workout);
(4) via la Diva Bot fluttuante/spostabile, resta la Diva fissa della
striscia che dice le frasi e gli avvisi. Diva Bot originale protagonista,
sticker corona solo popup PR, cover piena senza banda nera, popup solo
«Avvia workout», back chiude prima dell'app.

Nota per Sparki/Genny: grafica/layout PC non toccati (solo `?v=` di
versione e la lettura sedute che tiene la sola nota). Coordinamento in
`docs/coordinamento-ai.md`: chi tocca cosa, da quale main, merge solo con
ok di Alice.

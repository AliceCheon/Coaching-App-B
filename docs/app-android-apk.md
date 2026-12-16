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
(Node 22, Java 21, SDK del runner) e lo carica come artifact scaricabile
`barbell-diva-apk-debug`, senza segreti e senza store. Parte a mano da
GitHub → Actions → "APK debug Barbell Diva" → Run workflow, oppure a ogni
push sul ramo `pallino/app-android-apk` che tocca app Android/mobile.

Per farlo girare serve che il workflow sia su GitHub: push di questo ramo
(con approvazione di Alice) oppure merge. Finché una run non è verde e
l'artifact non è presente, l'APK non esiste ancora.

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

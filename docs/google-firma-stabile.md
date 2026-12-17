# Firma stabile e accesso Google telefono

## Perché Android rifiutava gli aggiornamenti

Il robot GitHub compilava `assembleDebug` senza chiave configurata. Ogni
macchina virtuale nuova generava un `debug.keystore` diverso: package uguale,
certificato diverso, Android rifiuta l'aggiornamento sopra. Disinstallare
cancellava sessione anonima e quindi cambiava il codice lungo.

Non è colpa del telefono. La vecchia chiave privata debug non è recuperabile
dall'APK, quindi serve **un'ultima disinstallazione** per passare alla firma
stabile. Dopo, aggiornamenti sopra senza perdere account/dati/permessi.

## 1. Chiave personale, una sola volta

Sul PC Windows di Alice, PowerShell con JDK/Android Studio:

```powershell
New-Item -ItemType Directory -Force "$HOME\BarbellDivaChiave"
keytool -genkeypair -v -keystore "$HOME\BarbellDivaChiave\barbell-diva.jks" -storetype PKCS12 -alias barbell-diva -keyalg RSA -keysize 4096 -validity 10000
[Convert]::ToBase64String([IO.File]::ReadAllBytes("$HOME\BarbellDivaChiave\barbell-diva.jks")) | Set-Clipboard
```

Password lunga nel gestore password, due backup del `.jks` fuori dal repo.
Mai inviare chiave/password in chat o committarle.

GitHub repo → Settings → Secrets and variables → Actions, creare:

- `ANDROID_KEYSTORE_BASE64`: Base64 negli appunti
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`: `barbell-diva`
- `ANDROID_KEY_PASSWORD`: stessa password se Invio alla richiesta separata

Poi svuotare appunti: `Set-Clipboard $null`.

SHA-1/SHA-256 pubblici della chiave:

```powershell
keytool -list -v -keystore "$HOME\BarbellDivaChiave\barbell-diva.jks" -alias barbell-diva
```

## 2. Workflow: modifica manuale di Alice

Pallino non ha permesso workflow. Nel file remoto attuale conservare Node 24
e Gradle 9.8.2 già funzionanti. Prima di “Compila APK debug” inserire:

```yaml
      - name: Firma stabile da segreti
        env:
          ANDROID_KEYSTORE_BASE64: ${{ secrets.ANDROID_KEYSTORE_BASE64 }}
          ANDROID_KEYSTORE_PASSWORD: ${{ secrets.ANDROID_KEYSTORE_PASSWORD }}
          ANDROID_KEY_ALIAS: ${{ secrets.ANDROID_KEY_ALIAS }}
          ANDROID_KEY_PASSWORD: ${{ secrets.ANDROID_KEY_PASSWORD }}
        run: |
          test -n "$ANDROID_KEYSTORE_BASE64" || { echo "::error::Manca ANDROID_KEYSTORE_BASE64"; exit 1; }
          test -n "$ANDROID_KEYSTORE_PASSWORD" || { echo "::error::Manca ANDROID_KEYSTORE_PASSWORD"; exit 1; }
          test -n "$ANDROID_KEY_ALIAS" || { echo "::error::Manca ANDROID_KEY_ALIAS"; exit 1; }
          test -n "$ANDROID_KEY_PASSWORD" || { echo "::error::Manca ANDROID_KEY_PASSWORD"; exit 1; }
          printf '%s' "$ANDROID_KEYSTORE_BASE64" | base64 --decode > "$RUNNER_TEMP/barbell-diva.jks"
          chmod 600 "$RUNNER_TEMP/barbell-diva.jks"
```

Nello step compilazione aggiungere env, comando invariato:

```yaml
        env:
          ANDROID_KEYSTORE_PATH: ${{ runner.temp }}/barbell-diva.jks
          ANDROID_KEYSTORE_PASSWORD: ${{ secrets.ANDROID_KEYSTORE_PASSWORD }}
          ANDROID_KEY_ALIAS: ${{ secrets.ANDROID_KEY_ALIAS }}
          ANDROID_KEY_PASSWORD: ${{ secrets.ANDROID_KEY_PASSWORD }}
```

Verifica artifact con nome versione e impronta pubblica:

```yaml
      - name: Verifica APK
        run: |
          APK=android/app/build/outputs/apk/debug/app-debug.apk
          VERSIONE=$(sed -n 's/.*versionName "\([^"]*\)".*/\1/p' android/app/build.gradle | head -1)
          CODICE=$(sed -n 's/.*versionCode \([0-9][0-9]*\).*/\1/p' android/app/build.gradle | head -1)
          NOME="barbell-diva-$VERSIONE-v$CODICE.apk"
          cp "$APK" "$NOME"
          echo "BD_APK_FILE=$NOME" >> "$GITHUB_ENV"
          echo "BD_ARTIFACT=barbell-diva-$VERSIONE-v$CODICE" >> "$GITHUB_ENV"
          APKSIGNER=$(find "$ANDROID_HOME/build-tools" -name apksigner | sort -V | tail -1)
          "$APKSIGNER" verify --print-certs "$NOME" | grep -i "SHA-256"
      - name: Carica APK scaricabile
        uses: actions/upload-artifact@v4
        with:
          name: ${{ env.BD_ARTIFACT }}
          path: ${{ env.BD_APK_FILE }}
          retention-days: 30
          if-no-files-found: error
```

L'impronta SHA-256 deve restare identica a ogni run.

## 3. Firebase/Google una sola volta

1. Firebase Console → progetto esistente → Aggiungi app Android.
2. Package: `it.barbelldiva.coaching`.
3. Aggiungi impronta SHA-1 della chiave stabile.
4. Authentication → Sign-in method → Google già attivo per PC: copia
   **Web client ID** (`...apps.googleusercontent.com`).
5. Inserirlo in `app-config-b.js` come `googleWebClientId`. È un identificativo
   pubblico OAuth, non una password.
6. `google-services.json` non è necessario per Credential Manager in questa
   implementazione; serve invece client Android package+SHA-1 creato dalla
   registrazione Firebase.

Senza Web client ID/SHA-1 il pulsante dichiara configurazione mancante e il
codice ripiego resta disponibile: non fingere che Google funzioni prima.

## 4. Migrazione account

- Telefono Altro → **Entra con Google**, stessa email del PC.
- Se Google è già account PC, Firebase entra in quell'uid: PC e telefono
  condividono identità. Il PC pubblica schede sia sul vecchio codice ripiego
  sia su `prescrizioniTelefono/{uid Google}` durante transizione.
- Nuovi check-in/sedute telefono vanno sotto uid Google; storico anonimo
  resta nel cloud e PC continua a leggerlo col vecchio codice finché serve.
- Dopo verifica schede/check-in, codice non serve più nelle reinstallazioni:
  basta Google. Non cancellare documenti vecchi senza backup/verifica.

Regole Firestore attuali già consentono: Google scrive prescrizioni, utente
scrive solo `checkins/{proprio uid}` e `seduteTelefono/{proprio uid}`.
Proposta successiva, da pubblicare solo con Alice dopo migrazione: restringere
`prescrizioniTelefono/{codice}` get a proprietario Google oppure anonimo con
codice ripiego; non cambiare regole alla cieca ora.

## 5. Stile nuovo non visibile

Cause possibili: APK vecchio con stesso nome, installazione rifiutata per
firma, WebView cache. Ora: versionCode crescente, nome artifact con versione,
build visibile in Altro, cache WebView svuotata al cambio versionCode e
cache-busting di tutti gli import nel pacchetto APK.

# Aggiornamenti automatici OTA — v2.22

Alice non scarica più un APK a ogni correzione web. L'APK serve solo per
cambiamenti nativi (plugin, permessi, Capacitor).

## Come funziona

1. **Pubblicazione**: a ogni bump `scripts/bump-b.sh` rigenera
   `ota-manifest.json` + `ota-intro.html` (`scripts/genera-manifest-ota.mjs`).
   Il manifest elenca il bundle web identico a quello nell'APK
   (`index.html` intro ← `ota-intro.html`, `mobile/`, `comune/`,
   `app-config-b.js`: 172 file, ~3 MB) con SHA-256 e byte di ogni file,
   `hashBundle` complessivo e `versionCodeNativoMinimo`. GitHub Pages lo
   pubblica insieme al repo.
2. **Controllo** (`mobile/aggiornamento.js`, solo APK, max ogni 6 ore o
   «Controlla ora» in Altro): scarica il manifest SOLO da
   `https://alicecheon.github.io/Coaching-App-B/`, valida schema, build,
   percorsi (solo `mobile/`, `comune/`, `index.html`, `app-config-b.js`;
   niente `..`, niente desktop/nativi) e decide: scarica / già aggiornata /
   in attesa / rifiutata / serve APK.
3. **Download verificato**: ogni file viene scaricato dalla stessa origine
   e verificato (byte + SHA-256) prima di essere parcheggiato dal plugin
   nativo `OtaDiva` in `filesDir/ota/<build>/`; il nativo riverifica gli
   hash su disco. Un solo file sbagliato = tutto scartato, versione attuale
   intatta. Niente codice arbitrario: solo il bundle del repo, hashato.
4. **Applicazione alla riapertura**: mai a metà sessione/workout. Al
   prossimo avvio `OtaDiva.preparaAvvio` (in `MainActivity` prima di
   `super.onCreate`) punta Capacitor (`CAP_SERVER_PATH`) al nuovo bundle.
   Origine sempre `https://localhost`: login Google, dati, bozze live e
   coda sync in localStorage/IndexedDB non vengono toccati.
5. **Conferma o rollback**: il nuovo bundle deve confermare l'avvio
   (schermata renderizzata, entro 10 s lato JS / watchdog nativo 15 s in
   primo piano). Se non conferma — o per due avvii di fila — rollback
   automatico al bundle precedente o agli asset dell'APK, e quella build
   viene rifiutata per sempre (niente loop). In Altro: stato visibile,
   «Controlla ora» e «Torna alla versione precedente» se esiste.
6. **APK solo nativo**: il banner appare solo se
   `versionCodeNativoRichiesto` in `versione-android.json` è maggiore di
   quello installato E `apkUrl` è un HTTPS `.apk` reale. Se un bundle web
   richiede un nativo più nuovo (`versionCodeNativoMinimo`), non viene
   applicato: si aspetta l'APK.
7. **APK nuovo**: al cambio di versionCode i bundle OTA vengono azzerati e
   si riparte dagli asset appena installati (come fa Capacitor).

## Limiti onesti

- **Primo APK v2.22 necessario**: le versioni precedenti non hanno il
  plugin OTA, quindi questo aggiornamento va installato una volta sopra,
  senza disinstallare. Da lì in poi le modifiche web arrivano da sole.
- L'aggiornamento si applica alla **riapertura**, non istantaneamente:
  è voluto, per non interrompere workout/bozze.
- Serve connessione per scaricare (~3 MB); offline l'app resta sulla
  versione in uso, senza errori in faccia.
- La fiducia è: HTTPS verso `alicecheon.github.io` + hash nel manifest
  pubblicato dallo stesso repo. Non c'è firma crittografica separata del
  manifest: chi compromettesse il repo/Pages potrebbe pubblicare un
  bundle malevolo coerente con i suoi hash. Stesso livello di fiducia
  della pubblicazione web attuale; una firma Ed25519 con chiave pubblica
  nel nativo è il possibile passo successivo.
- Il rollback copre «non si avvia / schermata vuota». Un bundle che si
  avvia ma ha un difetto funzionale si corregge pubblicando una build
  più nuova (o con «Torna alla versione precedente» in Altro).
- Grafica PC (Sparki) intatta: `desktop/` non è nel bundle OTA; il bump
  aggiorna solo le query `?v=` come sempre.

## Procedura per chi pubblica (Pallino/Sparki)

1. Modifiche web → `bash scripts/bump-b.sh "b2.XX-nome-AAAAMMGG"`
   (aggiorna build, `?v=` e rigenera `ota-manifest.json`).
2. Se il web richiede nativo nuovo: alza `versionCodeNativoMinimo` nel
   manifest (via `versionCodeAndroid` in `app-config-b.js`) e
   `versionCodeNativoRichiesto` + `apkUrl` reale in
   `versione-android.json`, e pubblica la Release APK firmata.
3. Mai modificare file del bundle dopo aver generato il manifest senza
   rigenerarlo: l'app rifiuterebbe l'update per hash errato (sicuro, ma
   l'aggiornamento non arriverebbe). Test 279.7 lo verifica in locale.

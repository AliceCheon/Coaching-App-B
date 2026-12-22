# Coordinamento Pallino ↔ Genny/Sparki

Per non sovrapporci (Alice, 21/12: «non vorrei che si sovrapponesse
tutto»). Regole semplici:

- **Chi fa cosa**: Genny/Sparki = restyling e grafica/layout PC
  (`desktop/`); Pallino = telefono/APK/workout (`mobile/`, moduli
  `comune/` condivisi solo per logica dati, mai grafica PC).
- **Partenza dichiarata**: ogni proposta dice da quale main/build parte.
  Se main è avanzato nel frattempo, chi propone riallinea la sua proposta
  prima di chiedere il merge, senza sovrascrivere il lavoro dell'altro.
- **Merge solo con ok esplicito di Alice**, dopo anteprima per i
  cambiamenti visivi. Nessuno dei due pubblica «a sorpresa».
- **Build**: una sola stringa build per volta (`app-config-b.js`); chi
  bumpa aggiorna `?v=`, manifest OTA e `versione-android.json` insieme.
  La build DEVE finire con la data `-AAAAMMGG`: il confronto OTA sui
  telefoni già installati riconosce solo quel formato, e le build PC
  b2.38–b2.42 senza data hanno tenuto il telefono di Alice fermo a
  b2.37 per giorni («Controlla ora» diceva già aggiornato). Il parser
  nuovo accetta anche build senza data, ma la data resta la regola.
- **Finestra OTA dopo un bump**: chi bumpa la build avvisa l'altro e
  NESSUNO pusha su main finché Alice non conferma che l'aggiornamento è
  arrivato sul telefono (o finché manifest Pages e file non sono
  verificati coerenti). Il 22/12 le spinte ravvicinate (sblocco b2.42
  12:09, Integratori b2.43 12:17–12:18, redirect PC 12:36) hanno fatto
  leggere al telefono un manifest vecchio in cache CDN con i file già
  nuovi: «byte diversi per comune/checkin-telefono.js» e telefono fermo
  a b2.37. Non era lavoro cancellato: era deploy misto.
- **Regole che non si rompono**: cover Z Flip7 piena senza banda nera,
  Diva Bot originale protagonista (sticker corona solo popup PR, mai
  sopra scritte/tasti), popup solo «Avvia workout», back chiude
  popup/workout prima dell'app, niente routine manuali (disinstallare,
  codici, «Ripubblica ora», Ctrl+F5, import a mano, download), dati veri
  o dichiarati mancanti/stimati, niente tasti finti.

## In corso

- **Pallino** — proposta `pallino/ota-byte-diversi` da main 626a6a1
  (b2.43 passo113 di Sparki + redirect pc/index.html): manifest letto
  con cache-bust, secondo tentativo con cache-bust per il file che non
  torna, errore visibile sul «Controlla ora» manuale. NESSUN bump build
  in questa proposta: il bump lo fa chi mergea, dopo l'ok di Alice e
  con la finestra OTA qui sopra. Anteprima per Alice, non unita.
- **Genny/Sparki** — restyling PC (passo 113 Integratori su main,
  b2.43 datata: grazie, la convenzione data ha funzionato). Mentre la
  proposta Pallino è in anteprima: niente push su main senza avvisare,
  così Alice riesce a ricevere b2.43 sul telefono fermo a b2.37.

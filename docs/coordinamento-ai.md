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
- **Regole che non si rompono**: cover Z Flip7 piena senza banda nera,
  Diva Bot originale protagonista (sticker corona solo popup PR, mai
  sopra scritte/tasti), popup solo «Avvia workout», back chiude
  popup/workout prima dell'app, niente routine manuali (disinstallare,
  codici, «Ripubblica ora», Ctrl+F5, import a mano, download), dati veri
  o dichiarati mancanti/stimati, niente tasti finti.

## In corso

- **Pallino** — v2.41 workout unita sopra Archivio passo111 (PR #49,
  ok Alice 22/12); poi build b2.42 passo112 di Sparki senza data ha
  bloccato l'OTA sul telefono (fermo a b2.37). Proposta
  `pallino/ota-build-data`: stessa b2.42 con data in coda
  (`b2.53-passo122b-fix-etichette-anagrafica-20261222`) + confronto OTA tollerante
  + testo Fitdays aggiornato. Anteprima per Alice, non unita.
- **Genny/Sparki** — restyling PC (passi 107–112 su main fino a
  b2.42, 4f8cd8e). Se spinge oltre mentre la proposta Pallino è in
  anteprima, Pallino riallinea prima del merge; le sue prossime build
  con data in coda, come sopra.

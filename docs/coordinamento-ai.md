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
- **Regole che non si rompono**: cover Z Flip7 piena senza banda nera,
  Diva Bot originale protagonista (sticker corona solo popup PR, mai
  sopra scritte/tasti), popup solo «Avvia workout», back chiude
  popup/workout prima dell'app, niente routine manuali (disinstallare,
  codici, «Ripubblica ora», Ctrl+F5, import a mano, download), dati veri
  o dichiarati mancanti/stimati, niente tasti finti.

## In corso

- **Pallino** — ramo `pallino/workout-tastiera-storico-scheda`, da main
  b2.40 (8e3bf49): note tastiera Samsung + tastierino numerico, note
  nello storico, scheda prossima dall'ultima fatta, via Diva
  fluttuante (fissa resta). Anteprima per Alice, non unito.
- **Genny/Sparki** — restyling PC (passi 107–110 su main fino a b2.40).
  Se spinge oltre b2.40 mentre la proposta Pallino è in anteprima,
  Pallino riallinea prima del merge.

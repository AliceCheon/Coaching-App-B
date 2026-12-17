# Barbell Diva B — PC e telefono sincronizzati

B è l'evoluzione dell'app di allenamento Barbell Diva (A): stesso progetto
Firebase, ma struttura nuova. Sul **PC** crei e segui le schede; sul
**telefono** registri in palestra. I dati si sincronizzano da soli.

Stato al 16 dicembre 2026 (Fasi 1-3):

1. **Accesso**: sul PC si entra solo con l'account Google; chi non è entrato
   vede solo la carta di accesso. Sul telefono niente login Google: si usa il
   codice di abbinamento, nascosto finché non premi «Mostra codice» e da
   trattare come una chiave.
2. **Regole del database**: pubblicate nella console Firebase. I dati di un
   account li legge e scrive solo quell'account Google; il telefono scrive
   solo i propri check-in e le proprie sedute e legge solo la scheda del suo
   codice; tutto il resto è negato. Progetto condiviso con la vecchia app A:
   prima di cambiare le regole, salvare quelle attuali e provare nel
   simulatore (vedi `docs/regole-firestore-fase1.md`).
3. **Sincronizzazione**: il PC pubblica scheda e numeri sul telefono e dice
   data e ora dell'ultima pubblicazione riuscita; il telefono dice
   «Collegato al PC» con la stessa ora, oppure «Non ancora collegato».
   Finché il PC non pubblica, il telefono mostra dati d'esempio etichettati
   come tali e il Backup resta bloccato.
4. **Cosa manca ancora**: invio delle schede ai clienti (serve un server),
   passi automatici da orologio, gestione multi-cliente. I promemoria
   locali Android ci sono dalla v2.05 (Altro › Promemoria della Diva).
   L'app per ora è per una sola atleta.

Dove un dato non c'è, le schermate lo dicono: nessun numero di riempimento.

## Prova locale (senza pubblicare niente)

I moduli ES vogliono un server (non il doppio clic sul file). Porta diversa da
quella di A (che usa la 8767, vedi LEGGIMI-AVVIO-SICURO di A):

```
cd Coaching-App-B
py -m http.server 8769        # oppure: python3 -m http.server 8769
                              # oppure: npx http-server -p 8769
```

Aprire `http://127.0.0.1:8769/desktop/` (PC) e
`http://127.0.0.1:8769/mobile/` (telefono). Con la porta 8769 l'origine è
`localhost`, che Firebase autorizza per lo sviluppo: il login Google si prova
davvero, senza toccare la console.

## Pubblicazione

Il sito è pubblicato con GitHub Pages dal ramo `main` di questa repository
(cartella radice). Le modifiche si preparano su un ramo separato e entrano
nell'app solo dopo il merge approvato da Alice; GitHub Pages aggiorna il sito
in qualche minuto.

## Cosa legge B (percorsi esatti, con il riferimento nel codice di A)

| Card | Percorso del dato in A | Riferimento (src/app-main.js di main, verificato il 2/11/2026) |
|---|---|---|
| Sedute registrate | sottoraccolta `sessions` — documenti con `session.id` valido, senza doppioni per id | r.6257 (collezione), r.6365 (campo `session`), filtro r.5581 |
| Controllo sedute | `sessionCount` di primo livello nella radice (A lo scrive a ogni salvataggio) | r.5937; la card lo confronta con i documenti veri e dichiara l'eventuale differenza |
| Sedute per-seduta | sottoraccolta `sessions`, campo `session` | r.6257 (accesso alla sottoraccolta), r.6365 (`data()?.session \|\| data()`) |
| Ultima seduta | sottoraccolta `sessions` — campi `dateInput`, `sessionCode`, `sessionName` | ordinamento come latestAppWorkout r.6894-6898 |
| Peso corrente | `state.metrics.weight` | scrittore dal v148.38 r.15034; timbratura sulle sedute r.15603 |
| Ultimo check-in | `state.quiz.questionnaireHistory` | nome canonico r.4777; struttura voce (date/createdAt/questionnaireId/answers/wellness) r.15021 |
| Programma attivo | sottoraccolta `nutritionPhotos`, SOLO documenti `program-v1-…` e `program-v2-meta-…` (query per intervallo di id), filtrati per `programIds` e deduplicati per `programId` | id e formati r.5224-5234, r.5396-5417; ricostruzione r.5586-5642; filtro r.5591 e r.5600; v1 scartato se già in v2 r.5636-5639; regola attivo r.7019-7027 |
| Controllo programmi | `programCount` di primo livello nella radice, confrontato con i programmi ricostruiti | r.5933 (scrittura), r.5640 («cloud programs missing») |
| Settimana | campo `week` della seduta App più recente (dalla sottoraccolta `sessions`), altrimenti il numero in coda al codice scheda | r.6882-6899; senza sedute App B mostra «non registrata» |
| Blobbi di stato | sottoraccolta `stateBlobs`, documenti `blob-v1-<campo>` | campi di stato sopra 120000 byte (r.5340-5365); B ricarica dai blob i campi mancanti in radice |

### Perché la radice non è più la fonte (fase 1, 2 novembre 2026)

A ha spostato i dati fuori dal documento radice, e B segue A:

- **sedute**: `state.training.sessions` viene azzerato a ogni salvataggio
  (r.5888) e le sedute viaggiano una per documento nella sottoraccolta
  `sessions` (r.6257, r.6365). La radice conserva solo `sessionCount` (r.5937),
  che B mostra come **controllo**: se il conteggio della radice e i documenti
  validi non coincidono, la card lo dichiara.
- **programmi**: `programs` viene tolto dal payload della radice (r.5854) e
  salvato nella sottoraccolta `nutritionPhotos` con id prefissati
  (`program-v1-…`, `program-v2-meta-…`, `program-v2-sheet-…`,
  `program-v2-exercise-…`, `program-v2-archived-…`). B legge **solo** i
  metadati, con due query per intervallo di id: mai l'intera sottoraccolta,
  che contiene anche le foto di nutrizione. E come A, non basta leggere:
  - **programmi cancellati**: la radice porta l'elenco dei `programIds` vivi
    (r.5934); un documento con un `programId` fuori elenco è la traccia di un
    programma cancellato e va scartato (r.5591, r.5600). Elenco assente o
    vuoto = nessun filtro, esattamente come A.
  - **doppioni v1/v2**: il formato vecchio salva il programma intero (`program-v1-…`),
    il nuovo i soli metadati (`program-v2-meta-…`). Durante la migrazione
    convivono, e A usa il v1 solo se quel `programId` non è già arrivato in v2
    (r.5636-5639). Deduplicare per id del documento — come faceva la prima
    stesura di B — li contava come due programmi.
  - **conteggio**: se `programCount` (r.5933) dice che ci sono programmi e la
    ricostruzione non ne trova nessuno, A lancia «cloud programs missing»
    (r.5640); B non lancia, ma lo scrive nella card.
- La lettura della radice resta per **peso** e **check-in**, che vivono
  davvero lì (`state.metrics.weight`, `state.quiz.questionnaireHistory`).

Il documento radice porta lo stato dentro il campo `state` (commento a
r.6080); per prudenza B accetta anche il formato piatto dei documenti più
vecchi. Le regole Firestore sono quelle pubblicate il 16 dicembre 2026 (vedi sopra
e `docs/regole-firestore-fase1.md`): solo proprietario Google per i dati
dell'account, telefono limitato ai propri documenti.

## Sessione di login

- A e B condividono il progetto Firebase, ma B si registra con nome app «B»:
  la sessione è separata da quella di A.
- Sul PC la sessione Google resta sul dispositivo finché non esci; una
  sessione anonima (quella del telefono) non apre la Dashboard PC.
- Il codice di abbinamento del telefono resta salvato sul PC; non va
  condiviso, perché chi lo conosce può leggere la scheda pubblicata per quel
  telefono.

## Versione a sorgente unico

La build vive solo in `app-config-b.js` (`build: "b0.2-fase1-programmi"`); i file HTML
la leggono da lì. Bump: `bash scripts/bump-b.sh "b0.2-nome-scelto"` (aggiorna
solo quel file e rilancia il test di guardia).

## Test

```
npm install
npm test
```

Suite `node --test` con jsdom e Firestore finto: letture senza scritture,
elenco chiuso dei percorsi, prefisso `bd-b.v1.` delle chiavi (mai le chiavi di
A), nome app «B», rendering con stati vuoti, tema doppio, manifest, scansione
di privacy (seme di dati, email, chiavi, percorsi Windows).

## Cosa NON è verificabile da qui (e come lo provi tu)

| Cosa | Come la provi |
|---|---|
| Login Google vero | Primo accesso su `desktop/` o `mobile/` dopo il deploy (o su 127.0.0.1:8769) |
| Firestore reale (numeri veri) | Aprire la dashboard: le card mostrano i tuoi numeri con la fonte; su console Firebase, scheda Utilizzo, le letture |
| Telefono fisico (Z Flip) | Aprire `mobile/` nel browser del telefono; girare e piegare; tema chiaro/scuro |
| Sessione Auth separata | DevTools → Application → IndexedDB (vedi sopra) |
| Service worker | DevTools → Application → Service Workers sulla pagina di B: B non ne registra nessuno; se comparisse quello di A, segnalalo (non deve) |

## Fuori dal perimetro, per ora

Invio schede ai clienti e gestione multi-cliente, passi
automatici da orologio/sensori, service worker. (APK Android e
promemoria locali esistono dalla v2.05: vedi docs/app-android-apk.md.)

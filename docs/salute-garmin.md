# Salute e Garmin Venu 3S — guida per Alice

## Cosa era finto

La card «Sincronizza con Salute» era un mockup: prometteva importazione
automatica da Health Connect e il tasto rispondeva con il messaggio del
mockup. Nessun dato veniva importato o salvato da quella card.

## La verità tecnica, in parole semplici

Barbell Diva B sul telefono è una pagina web (GitHub Pages). Una pagina web
**non può leggere Health Connect** da sola: Health Connect concede i dati
solo ad app Android installate, con permessi approvati dall'utente.

Il Garmin Venu 3S si sincronizza con l'app **Garmin Connect** sul telefono.
Garmin Connect può condividere alcuni dati con Health Connect su Android,
ma Barbell Diva, essendo web, non può prenderli da lì in automatico.

Vie reali per il collegamento automatico, passo separato da decidere:
1. Una piccola app Android (o wrapper) con permessi Health Connect che
   scrive i dati nel database di Barbell Diva.
2. Le API ufficiali Garmin, che richiedono approvazione come sviluppatore
   e un server che riceva i dati.
3. Import da file esportato (Garmin Connect / Health Connect), se e quando
   il formato esportato si rivela comodo e affidabile.

## Cosa funziona da questa proposta

In Altro › **Salute e Garmin** copi a mano i numeri del giorno che
l'orologio mostra: passi, ore di sonno, battito a riposo e peso
(facoltativo). Il salvataggio è vero: va nei dettagli del giorno
(`dettagli.passi`, `dettagli.oreSonno`, `dettagli.battitoRiposo`,
`dettagli.peso`, più `dettagli.salute` con la fonte), lo stesso documento
che il PC già legge per sonno e peso. Niente valori inventati: campo vuoto
= non salvato, numero illeggibile = errore spiegato.

## Domani, quando arriva il Garmin — passo passo

1. Carica il Venu 3S e installa **Garmin Connect** sul telefono.
2. Abbina l'orologio in Garmin Connect e completa la configurazione
   (sonno, battito, passi attivi).
3. Indossalo, soprattutto di notte per il sonno.
4. La mattina apri Garmin Connect e aspetta la sincronizzazione.
5. Apri Barbell Diva sul telefono › Altro › Salute e Garmin: copia
   passi di ieri/oggi, ore di sonno, battito a riposo. Salva.
6. Sul PC i dati arrivano col check-in del giorno.

Se in Garmin Connect trovi l'opzione di condivisione con Health Connect,
attivala pure: servirà quando ci sarà l'app Android. Per ora non cambia
niente per Barbell Diva web.

## Nota per Sparki

Nessuna grafica PC toccata. Telefono: card Salute onesta con inserimento
guidato vero (`leggiSalute` in mobile/checkin-dettagli.js, comando
`data-dettagli="salute"`), toast mockup rimosso, build aggiornata.
Collegamento automatico Health Connect/Garmin: progetto separato, serve
app Android o API Garmin approvate.

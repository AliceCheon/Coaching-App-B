# Pianificazione che funziona

La sezione Pianificazione del PC esisteva già (passo 103): settimana in
corso, sette giorni con scheda prevista, durata stimata e stato dal Logbook.
Sembrava vuota perché prima del caricamento dati il contenitore era vuoto,
e quando il programma non copre la settimana le righe dicevano solo
«fuori», senza nome del programma, prossima scheda né azione chiara.

## Cosa mostra ora

- Nome del programma attivo in testa, con settimana e periodo.
- **Prossima scheda**: la prima prevista oggi o dopo con una scheda vera;
  se questa settimana non ne ha più, lo dichiara invece di inventarla.
- Sette giorni come prima: scheda, durata stimata, stato
  (Completata / In programma / Da confermare) dalle sedute registrate.
- **Tutte le settimane del programma**: periodo, schede in rotazione,
  sedute registrate in quel periodo e stato Passata / In corso / A venire.
  Senza data d'inizio o durata non viene disegnato nessun calendario.
- Stato vuoto spiegato: motivo vero e tasto verso il Programma attivo per
  controllare data d'inizio, durata e schede.
- Durante il caricamento si legge cosa sta leggendo, invece del vuoto.

Nessuna nuova raccolta, nessuna nuova regola: riusa programma attivo,
schede, rotazione e sedute già letti dalla pagina. Niente calendario con
notifiche promesso: i giorni sono quelli della rotazione, come già
dichiarato nell'app.

## Nota per Sparki

Grafica PC generale intatta. Toccati: `comune/pianificazione-settimana.js`
(prossima + settimane), `comune/vista-pianificazione.js` (nome programma,
prossima, settimane, stato vuoto), `desktop/app-v31.js` (passa il nome),
placeholder in `desktop/index.html`, CSS `.pz-*` aggiuntivo.
Build `b1.94-pianificazione-20261216`.

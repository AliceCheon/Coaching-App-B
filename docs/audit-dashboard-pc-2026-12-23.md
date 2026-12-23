# Audit Dashboard PC — proposta Pallino 23/12/2026

Base: main def47bf (b2.58). Ramo: pallino/audit-dashboard-pc. Non unito: serve ok Alice.
Sparki: non ho toccato app-config-b.js, versione-android.json, ota-manifest.json; build/manifest da alzare una volta sola al merge, poi freeze finché Alice conferma sul PC.

## Corretto in proposta
- Specializzazione dipinta nella sua card (prima scriveva nel Trend e restava fissa 18/11/10).
- Tolti numeri fissi ciambella/legenda/radar e pittore dal programma incorporato.
- Feedback: vecchio pittore journal non sovrascrive più quello dai dati veri.
- Readiness dichiarata per quello che è oggi: energia del check-in, cinque chip; nota e Guida allineate.
- Pillole «dati veri» oneste; storico con parole descrittive.
- Carico sulle articolazioni: via barra senza valore, righe morte, «0 = leggero» corretto in serie.
- Macro senza dati: «non arrivato dal telefono». Banner Diva nascosto se senza consigli. Piede senza «istantanea incorporata».

## Scelte Alice 23/12, applicate
- Prime tre B: Readiness solo energia; Dashboard pulita (via Andamento peso, Sonno & passi, tabella Questionari di check-in — resta in Salute e recupero —, Radar, Stress allenamento); nome «Carico sulle articolazioni» al posto di RED-S.
- 1A: riquadro Diva cliccabile, compare solo con consigli.
- 2B: Guida Dashboard spiega anche Quadro atleta e Cosa fare.
- 3: questionario collegato al telefono e card pulita/ordinata con risposte principali. Cause trovate: unione documenti che lasciava il questionario nuovo in forma puntata sotto il vecchio annidato; ordinamento sul Timestamp come testo; card non dipinta con elenco vuoto; lettura da Impostazioni che non dipingeva la card.
- 4: rimando ad Anamnesi (Dati cliente, linguetta Anamnesi già aperta) da Cosa fare e dalla card Carico; consiglio Diva Bot su dolori/rischi (riposo, scheda, volume) dai dati veri, e limitazioni del telefono finalmente passate alla Diva (prima la regola dolore non riceveva mai niente).
- 5: via il link Readiness da Cosa fare.
- 6B: «Apri analisi completa» porta alla pagina Specializzazione.
- 7A (incerta): tenuti entrambi i modi per scorrere i consigli Diva.

## Resta aperto
Codice morto grande (fumetto Diva, Monitor peso) da togliere in un giro separato con render di tutte le tab. Prove esistenti che nominano le card tolte (130/131/135/137/138/140/148/235/299/304) vanno riallineate da Sparki al merge: i pittori restano guardati e non cadono senza i nodi.

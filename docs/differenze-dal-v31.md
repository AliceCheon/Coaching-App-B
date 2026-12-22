# Differenze del desktop dal v31

Regola di casa (guardia 42): `desktop/index.html` può differire da `pc/index.html` — il v31 congelato — **solo nelle righe elencate qui sotto**. Ogni modifica futura aggiunge un blocco a questo documento, altrimenti la suite è rossa.

- `pc/index.html` resta congelato — sha256 di pc/index.html: `c612e2bbdae952546a250ed0ea58d7eab825178e6b1551b0bc6a6981af78a7c8`
- file nuovo (non cambia il v31): `desktop/app-v31.js` — login Google + lettura in sola lettura + render del Programma attivo
- `tests/09` continua a guardare `desktop/index.html`; `tests/01` e le scansioni di `tests/02` e `tests/08` lo lasciano escluso come prima (l'editor statico nascosto porta dentro il seme di esempio del v31: finché resta nascosto non viene mostrato, e le scansioni non lo leggono)
- i dati di esempio del Programma attivo non si vedono più (editor statico nascosto); `window.BD_LB_SEED` resta nel file: lo usano le schermate non ancora collegate (Dashboard, Overview, Riepilogo volume…)

## Le righe cambiate (numeri di desktop/index.html)

Ogni blocco qui sotto e un pezzo di diff vero fra `pc/index.html` (il v31 congelato) e `desktop/index.html`: il numero e la riga che cambia, non un margine largo. Se un blocco non combacia piu, si corregge il numero guardando il diff, mai allargando il blocco.

### Passo 8 - via i numeri del mockup da Curve di forza, Pianificazione, Misure e Dashboard

Curve di forza: sezione ridotta a `data-curva="non-calcolata"`. Pianificazione: `#pianificazione-viva` con `renderPianificazione`/`riepilogoPianificazione` e CSS `.pz-*`. Misure: non si seminano piu' le misure di esempio. Dashboard: readiness a trattino, «non registrato», nessuna media inventata.

### Riparazione del passo 8 - le quattro tab tornate al v31

Scheletri, Programma 1 (`#programma-attivo`), Impostazioni e Study time erano state cancellate per errore insieme alle sezioni riscritte: sono state ripristinate identiche al v31, e per questo nel diff non compaiono come righe cambiate.

### I blocchi

Una riga per blocco: il numero di riga (o l'intervallo) in `desktop/index.html` e la prima riga cambiata. Se una modifica futura non sta qui, la guardia `tests/42-identita-desktop-pc.test.mjs` diventa rossa.

- righe 5-6 — <meta http-equiv="Cache-Control" content="no-cache, no-store, must-revalidate">
- righe 42-56 — --zebra-a: #fffafd;
- righe 61-62 — --line: #9C7ABF;
- righe 65-68 — --dim: #6A5478;
- righe 83-91 — --zebra-a: #14132d;
- righe 115-120 — /* ---- Tema chiaro: testi che stanno direttamente sul fondo lilla (non dentro una card) ----
- righe 127 — body[data-theme="light"] .ck-sez *{color:var(--text-primary)}
- righe 153-162 — /* ---- TENDINE: il menu nativo segue il tema (UN SOLO posto) ----
- righe 192 — --pink:#FF4FA3; --purple:#A855F7; --lav:#C9A7FF; --giallo:var(--core);
- righe 241 — .nastro{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:7px 12px;margin:0 58px 20px 
- righe 617-649 — /* Passo 98 - la ruota del ciclo: una tacca per giorno del ciclo dichiarato.
- righe 656-678 — .ck-red-cla{margin-top:11px;border-top:1px solid var(--linea);padding-top:9px;display:flex;flex-dire
- righe 704-714 — .ck-fare{position:relative}
- righe 868-870 — /* Passo 34: una linguetta spenta si vede che è spenta (e il motivo sta nel tooltip). */
- righe 882-884 — /* Passo 36: qui c'era overflow:hidden - l'elenco degli esercizi, che esce sotto la
- righe 918-921 — .sk-sug.on{display:block;z-index:90}
- righe 937-944 — /* Passo 35: il secondo tasto - crea un programma nuovo, non tocca l'attivo. */
- righe 949-952 — /* Passo 39: la riga che dice «stai modificando questo scheletro». */
- righe 970 — #sk-legenda{padding:0 12px 10px;display:flex;flex-direction:column;gap:5px}
- righe 1119-1121 — /* La guida che si apre sotto il tasto (passo 19): un riquadro di testo, niente di piu'. */
- righe 1149 — .dc-banner[hidden]{display:none}
- righe 1162-1171 — /* v2.34 Anelli Deboli A Minimale elegante: via scatola tratteggiata centrata */
- righe 1202-1204 — #pag-study-time{--st-fig-h:150px}
- righe 1210-1222 — #pag-study-time .st-fig{flex:0 0 auto;margin:0;width:clamp(150px,32%,250px);min-height:var(--st-fig-
- righe 1239-1243 — #pag-study-time .st-card.st-wide{flex-direction:column;padding-bottom:34px;position:relative}
- righe 1249-1282 — /* passo 67 - una sola faccia per volta, scelta da data-faccia.
- righe 1294-1298 — <style id="fase3-diva-spazio">
- righe 1349-1351 — /* le facce le accende #dv-facce-fix (passo 67) */
- righe 1548-1549 — .st-nota{margin:2px 0 0;font:600 11.5px/1.45 'Nunito Sans',sans-serif;color:#C7AEE2}
- righe 1602-1735 — </style>
- righe 1740-1749 — <!-- Fase 1 (privacy e accesso): velo iniziale. Copre la pagina dal primo
- righe 1761 — var b=document.getElementById('bd-ver');if(b)b.textContent=buildVera()+' \u00b7 '+id;
- righe 1765-1781 — /* Versione dell'app: un punto solo. Il menu qui sotto, Impostazioni -> Build e
- righe 1787-1788 — <div class="chi">atleta<em>coach</em></div>
- righe 1813 — <button class="voce" data-vista="programma-1" onclick="BDVAI(this.getAttribute('data-vista'),this)">
- righe 1832 — <span style="display:inline-block;margin-top:7px;color:#8A6FA8">Versione B &middot; in prova sui tuo
- righe 1839 — <span>Readiness, carico, questionari, quadro atleta</span>
- righe 1851 — (riga vuota)
- righe 1859-1860 — <h2>Benvenuta, <i id="ck-nome">atleta</i>!</h2>
- righe 1872 — <text x="48" y="52" text-anchor="middle" class="ck-gauge-num">&mdash;</text>
- righe 1878-1886 — <h3>Readiness media <span class="ck-slash">-</span> <b>non registrato</b></h3>
- righe 1889-1891 — <p><b>Da dove viene.</b> L'energia del check-in di oggi, sulla scala 1-5 (1-2 basso, 3 medio, 4-5 bu
- righe 1895-1902 — <!-- ============ 1b · QUESTIONARI DI CHECK-IN (passo 114: la tabella della foto 01, solo aggiunta) 
- righe 1906 — <div class="ck-mets">            <article class="ck-met"><div class="ck-met-t"><svg class="ck-ic" vi
- righe 1911-1917 — <header class="ck-h"><h4><svg class="ck-ic" viewBox="0 0 16 16" width="12" height="12" fill="none" s
- righe 1920-1930 — <p data-ciclo-perche>Nessuna data d'inizio del ciclo dal telefono: giorno e fase non si calcolano, n
- righe 1934 — <!-- ============ 4 · PESO + SONNO ============ -->
- righe 1937-1941 — <header class="ck-h"><h4><svg class="ck-ic" viewBox="0 0 16 16" width="12" height="12" fill="none" s
- righe 1944 — <article class="ck-card" data-ck-sonnopassi="attesa">
- righe 1948-1949 — <div><b>Da dove arrivano</b>
- righe 1961 — <div class="ck-red-num"><b data-reds-num>-</b><span class="ck-pill mute" data-reds-stato>non calcola
- righe 1964 — <div class="ck-red-cla" data-reds-classifica></div>
- righe 1967-1968 — <div class="ck-dove-r"><svg class="ck-ic" viewBox="0 0 16 16" width="12" height="12" fill="none" str
- righe 1971-1972 — <div class="ck-avviso"><svg class="ck-ic" viewBox="0 0 16 16" width="12" height="12" fill="none" str
- righe 1975 — <!-- ============ 6 · QUESTIONARI ATLETA (rimando a Salute e recupero) ============ -->
- righe 1979-1982 — <article class="ck-card ck-rimando" data-ck-rimando data-vai="salute-recupero" role="button" tabinde
- righe 1991-1997 — <header class="ck-h"><h4><svg class="ck-ic" viewBox="0 0 16 16" width="12" height="12" fill="none" s
- righe 2000-2006 — <header class="ck-h"><h4><svg class="ck-ic" viewBox="0 0 16 16" width="12" height="12" fill="none" s
- righe 2026-2033 — <article class="ck-card" data-ck-vol>
- righe 2056 — <polygon class="ck-area" data-ck-vol-radar points="96.0,34.0 124.5,56.8 140.0,81.7 137.7,109.5 121.8
- righe 2077-2083 — <button class="ck-link" type="button" data-vai="riepilogo-volume">Apri analisi completa →</button>
- righe 2100-2166 — <!-- Passo 115 - la tab Dati cliente nella forma della foto 02: titolo, «Torna alla lista»
- righe 2169-2174 — <div class="dc-av">-</div>
- righe 2179 — <p>Anagrafica e Anamnesi</p>
- righe 2184 — (riga vuota)
- righe 2198-2200 — <div class="dc-banner" id="dc-banner-cognome" hidden>
- righe 2203 — <div class="dc-f"><label class="dc-lbl">Età</label><div class="dc-val vuoto">-</div></div> <div clas
- righe 2228 — <div class="dc-f"><label class="dc-lbl">Esperienza</label><div class="dc-val vuoto">-</div><div clas
- righe 2234-2235 — <p class="dc-sub">Schemi motori e distretti che chiedono attenzione, dal telefono.</p>
- righe 2242-2248 — <!-- Passo 25: «Domande» esce (tornerà quando ci sarà un senso), e
- righe 2277 — (riga vuota)
- righe 2287-2290 — <h2>Salute <i>e recupero</i></h2>
- righe 2293-2328 — <!-- Passo 116 - Salute e recupero nella forma della foto 03: le quattro card
- righe 2331-2341 — <section class="mk-card sr2-reg">
- righe 2345-2353 — <div class="sr-boxh"><b data-sr-ck-tit>Check-in di oggi</b><span class="sr-legend">scala 1-5 · 5 = i
- righe 2360 — <p class="sr-legend" style="margin:10px 0 0">RPE medio <b style="color:var(--core)" id="sr-mrpe">-</
- righe 2364-2380 — <div class="sr-boxh"><b>Check-in settimanali</b><span class="sr-legend">dal telefono, come li hai co
- righe 2383 — <script>
- righe 2401-2406 — <!-- Passo 105: la tab nella forma della foto 04 - le due tabelle, il selettore
- righe 2410-2412 — <div class="v-occhiello">Alimentazione · Registrare e ritrovare le misure</div>
- righe 2436-2438 — <div class="ms-k"><span>BMI</span><b id="ms-bmi">-</b><i id="ms-bmih">mancano altezza e peso</i></di
- righe 2447-2449 — <div id="ms-copy-esito" role="status"></div>
- righe 2455 — <div class="ms-note2" id="ms-perche"></div>
- righe 2466 — <label class="ms-mini">Sesso <select id="p7-sesso"><option value="">non dichiarato</option><option v
- righe 2505 — <div class="ms-note2" id="ms-perche-gra"><b>Perch&eacute; ora &egrave; vuoto.</b> Servono due sessio
- righe 2524 — <div class="ms-note2"><b>Le pliche del telefono non passano di qui.</b> Il telefono le salva da s&ea
- righe 2530 — <div id="ms-import-esito" role="status"></div>
- righe 2536-2537 — <div class="ms-note2" id="ms-telefono-stato" role="status">Le pliche del telefono: sto guardando se 
- righe 2542 — (riga vuota)
- righe 2555-2562 — /* Passo 96 - i nomi dei siti della plicometria come li manda il telefono
- righe 2567-2570 — /* Passo 105 - le chiavi della schermata del telefono per la radice coscia
- righe 2583-2587 — /* Passo 96 - senza età E senza sesso dichiarato non c'è formula: prima il
- righe 2591 — if(sesso!=="d"&&sesso!=="u")return null;
- righe 2608-2639 — /* Passo 96 - la somma dei sette siti la calcola anche il telefono, ma qui serve
- righe 2648-2649 — for(var k3 in p7){ var kk=String(k3).toLowerCase().replace(/[^a-z]/g,""); var tgt=PL_ALIAS[kk]//null
- righe 2660-2665 — var ST={v:V,config:{altezza:null,sesso:null,eta:null},sessioni:[],sync:null};
- righe 2673 — var S=null;
- righe 2719 — function cfg(){ var u=ultimaSess(); var c={altezza:ST.config.altezza,sesso:ST.config.sesso//null,eta
- righe 2723-2740 — /* Passo 96 - le sessioni del telefono entrano da qui: prima si tolgono le
- righe 2745-2749 — /* Passo 23: le sessioni salvate in locale si rileggono all'apertura. Prima
- righe 2754-2763 — /* La riga sotto il titolo dice da dove arrivano i numeri: è la prima cosa
- righe 2768-2770 — b.innerHTML='<i></i>Caricati dalla scheda · '+ST.sessioni.length+(ST.sessioni.length===1?' sessione'
- righe 2795-2806 — if(q("ms-bmih")){
- righe 2850 — '<br><span id="ms-cn">Ora: '+serie7.length+' rilevazion'+(serie7.length===1?"e":"i")+' utilizzabil'+
- righe 2853-2859 — var notaG=q("ms-perche-gra");
- righe 2884-2888 — function report(r,txt,dove){
- righe 2893-2898 — var corpo=h+(txt?'<p class="ms-note2">'+txt+'</p>':"");
- righe 2916-2919 — /* Passo 96 - la somma delle pliche si mostra anche quando i siti non sono
- righe 2923-2926 — var c=cfg(), hh="";
- righe 2929-2933 — '<span>'+txtSomma+'</span>'+
- righe 2936-2944 — /* Il perché della % assente, scritto sotto la tabella invece di lasciarlo
- righe 2947-2957 — righe();kpi();pl7();pl3();graph();stor();badge();chi();
- righe 2984-2986 — /* Passo 96 - l'età e il sesso valgono per tutte le sessioni, anche quelle
- righe 2989-2994 — e.oninput=function(){
- righe 2997-2998 — e.onchange=function(){ BO.sesso=e.value//null; ST.config.sesso=e.value//null; save(); pl3(); stor();
- righe 3006 — try{ window.dispatchEvent(new CustomEvent("bd-misure-pc-salvate",{detail:{sessioni:[s],origine:"salv
- righe 3010 — report(r,"Sessione salvata sul PC e in invio al cloud del telefono: stessa data, la sessione viene u
- righe 3018-3030 — render();
- righe 3034-3088 — var de=q("ms-copy-esito");
- righe 3100 — else if(q("p7-sesso"))q("p7-sesso").value="";
- righe 3118-3129 — <!-- Passo 118 - la tab nella forma della foto 05: titolo, linea del tempo con
- righe 3145-3172 — </div>
- righe 3188 — <div class="p7-note3"><b>Da dove vengono i numeri:</b> il peso dalle <b>pesate del telefono</b> e da
- righe 3194-3199 — <!-- Passo 101 - la tab ha la struttura della foto 07: andamento del peso
- righe 3202-3206 — <!-- Passo 113 - la tab nella forma della foto 08: prodotto, dose, momento,
- righe 3215-3224 — <!-- Passo 112 - la striscia della foto 09: peso, BMR, TDEE, target in cima.
- righe 3232 — <div class="dperche" id="ov-p1">programma non ancora letto</div>
- righe 3239 — <div class="dperche" id="ov-p2">logbook non ancora letto</div>
- righe 3273 — <p class="p7-note2" id="lb-nota-b" hidden></p>
- righe 3279 — <div class="p7-note3"><b>Cosa non c&rsquo;&egrave; e perch&eacute;:</b> sonno, battito, passi e macr
- righe 3287-3290 — var sed=function(){return (window.BD_LB_SEED&&window.BD_LB_SEED.sedute)//[];};
- righe 3304 — var cand=sed().filter(function(x){return x.d===dd;});
- righe 3317 — aggiornaMappa();
- righe 3330 — if(cnt&&(fv//fo))cnt.textContent=vis+" di "+sed().length+" sedute";
- righe 3342 — <div id="pianificazione-viva"><p class="pz-caricamento">Pianificazione: leggo programma attivo, sche
- righe 3347-3948 — <div class="db2 db-foto">
- righe 3951-3964 — <aside class="db-carta" id="db-carta" aria-live="polite"></aside>
- righe 3970-4015 — <div class="pv" id="pv-vivo"></div><style>/* passo 107 · Progressioni nella forma della foto 13 */
- righe 4018-4019 — <h1>Le regole</h1>
- righe 4029 — <div class="rv" id="rv-vivo"></div><style>.rv,.sp,.db2{display:block}
- righe 4036-4047 — /* Passo 94 - «Da dove arrivano i sinergici»: una riga per distretto, il dettaglio degli esercizi si
- righe 4072-4087 — /* PASSO 93 (11/12/2026) - la tabella completa del Riepilogo volume:
- righe 4092-4183 — /* PASSO 44 (30/11/2026) - il disegno del mockup: barre, numeri, colonne.
- righe 4207-4298 — /* ---------- passo 106 · Database esercizi nella forma della foto 11 ----------
- righe 4301-4337 — .db-dett .db-dett-piede{display:block;margin-top:6px;padding-top:6px;border-top:1px solid var(--line
- righe 4341-4883 — body[data-theme="light"] .rv-btn,body[data-theme="light"] .sp-btn,body[data-theme="light"] .db-btn{c
- righe 4915-4917 — /* --- Database esercizi: filtri, ordinamento, righe e dettaglio li
- righe 4927 — (riga vuota)
- righe 4930 — (riga vuota)
- righe 4936-4939 — <!-- Passo 44: la testata la disegna la vista (comune/vista-specializzazione.js),
- righe 4943 — (riga vuota)
- righe 4945-4949 — <!-- Passo 45: il contenuto lo disegna comune/vista-curva-forza.js dai carichi
- righe 4955 — scegli le serie. Quando salvi, lo scheletro entra nella tua raccolta e da lì lo applichi a una sched
- righe 4959-4960 — <button class="sk-tab" type="button" disabled aria-disabled="true" title="spento: i template della l
- righe 4976-4978 — <label class="sk-check" title="C'è una sola atleta: non c'è a chi altro renderlo disponibile"><input
- righe 4981 — <button class="sk-crea" id="sk-crea-programma" type="button" title="dallo scheletro nasce un program
- righe 4990 — (riga vuota)
- righe 4999 — <section class="voce-pag" id="pag-programma-1"><div class="pg-wrap"><div id="programma-attivo"></div
- righe 5006-5007 — <div><b>Scarico</b><p>La settimana che la scheda segna come scarico tiene la tecnica e toglie volume
- righe 5012-5014 — </div></section><section class="voce-pag" id="pag-impostazioni">
- righe 5017-5023 — <p><span class="st-badge on" id="st-sync-badge">● online · account Google</span></p>
- righe 5026-5063 — <p class="st-nota" id="st-esporta-nota" role="status" hidden></p>
- righe 5072-5076 — <div class="st-row"><span>Build</span><b id="st-ver"></b></div>
- righe 5079-5084 — <div class="st-card"><h3>Cosa manca ancora</h3>
- righe 5117-5120 — <article class="st-card st-wide"><div class="st-txt"><h4>Muscoli posteriori della coscia</h4><p>Bici
- righe 5123 — <article class="st-card"><div class="st-txt"><h4>Anatomia del quadricipite femorale</h4><p>Quadricip
- righe 5126-5128 — <article class="st-card"><div class="st-txt"><h4>Anatomia dei muscoli glutei</h4><p>Gluteus Medius A
- righe 5131-5133 — <article class="st-card"><div class="st-txt"><h4>Anatomia del Gran Pettorale</h4><p>Clavicola; Gran 
- righe 5136-5141 — <article class="st-card"><div class="st-txt"><h4>Muscolo gran dorsale (Latissimus dorsi)</h4><p>Musc
- righe 5144-5146 — <article class="st-card"><div class="st-txt"><h4>Anatomia e biomeccanica della spalla</h4><p>@anatom
- righe 5149-5154 — <article class="st-card"><div class="st-txt"><h4>Muscolo brachioradiale</h4><p>Brachioradialis muscl
- righe 5157-5161 — <article class="st-card"><div class="st-txt"><h4>Retto dell&#x27;addome</h4><p>Retto dell&#x27;addom
- righe 5164-5169 — <article class="st-card"><div class="st-txt"><h4>Regole per l&#x27;allenamento e il cardio</h4><p>Ti
- righe 5172 — <article class="st-card"><div class="st-txt"><h4>Che cosa e&#x27; la torque?</h4><p>CHE COSA E&#x27;
- righe 5178-5183 — <article class="st-card"><div class="st-txt"><h4>Principiante, no atletico</h4><p>Principiante, no a
- righe 5186-5188 — <article class="st-card"><div class="st-txt"><h4>Triangolo delle capacità motorie (Forza, Velocità, 
- righe 5191-5195 — <article class="st-card"><div class="st-txt"><h4>Grafico lineare dell&#x27;intensità, volume e tonne
- righe 5198-5200 — <article class="st-card"><div class="st-txt"><h4>Esempi di accumulo di lavoro</h4><p>ESEMPI DI ACCUM
- righe 5203 — <article class="st-card"><div class="st-txt"><h4>Tipologie di split che utilizzo</h4><p>TIPOLOGIE DI
- righe 5206 — <article class="st-card"><div class="st-txt"><h4>Linee guida per gruppi carenti</h4><p>GRUPPI CARENT
- righe 5300-5301 — <article class="st-card"><div class="st-txt"><h4>Tabella Livelli di Sforzo e RIR</h4><p>Livelli di S
- righe 5465-5468 — <article class="st-card st-wide"><div class="st-txt"><h4>Volumi di allenamento per i quadricipiti</h
- righe 5471-5490 — <article class="st-card st-wide"><div class="st-txt"><h4>Tabella di programmazione dell&#x27;allenam
- righe 5493-5495 — <article class="st-card"><div class="st-txt"><h4>Macchinario da palestra Technogym Pure Strength</h4
- righe 5681-5691 — <article class="st-card"><div class="st-txt"><h4>Esempio soggetto con poca intensità di carico: Bloc
- righe 5694-5696 — <article class="st-card st-wide"><div class="st-txt"><h4>Divisione settimanale PUSH/PULL/LEGS</h4><p
- righe 5699-5700 — <article class="st-card st-wide"><div class="st-txt"><h4>Cut Phase nella programmazione annuale</h4>
- righe 5703-5704 — <article class="st-card st-wide"><div class="st-txt"><h4>Surplus calorico in salita graduale</h4><p>
- righe 5726-5755 — <!-- Passo 111 - la tab nella forma della foto 17: una riga per programma con
- righe 6891-6899 — { /* B.14l: il testo a pezzi, la data dentro uno span vero: prima il tag si
- righe 6985 — (riga vuota)
- righe 6987-6990 — /* Passo 39: quando uno scheletro viene riaperto dal suo elenco, qui resta il
- righe 6997-7005 — /* PASSO 33 - il suggerimento degli scheletri leggeva la COPIA del catalogo
- righe 7008 — var out = catalogoVivo().filter(function(e){
- righe 7097 — (riga vuota)
- righe 7162 — apriSug(sug, t);
- righe 7179 — apriSug(sug, t);
- righe 7183-7210 — /* L'elenco si apre sotto, ma se la riga è in fondo alla finestra si apre
- righe 7213-7214 — function rinumera(){
- righe 7224 — stato.idModificato = null;
- righe 7229 — (riga vuota)
- righe 7232-7280 — /* Passo 34: «Salva Scheletro» scrive nella raccolta vera (comune/vista-scheletri-pagina.js).
- righe 7442-7501 — /* ---------- passo 102 · Monitor peso: la struttura della foto 07 ----------
- righe 7531-7532 — #bd-diva .ava{width:90px;height:102px}
- righe 7539 — (riga vuota)
- righe 7547 — #bd-diva.pop .ava{animation:dvPop .45s cubic-bezier(.2,.9,.25,1.3)}
- righe 7603 — "pag-salute-recupero":[["Il conto lo paga il riposo.","Sei sedute a RPE quasi 9 e dormi cinque ore. 
- righe 7611 — "pag-database-esercizi":[["Cinquecentoquarantasei esercizi veri.","Nell'OVERLAP il pallino pieno è i
- righe 7624 — var LABEL={"pag-dashboard":"Dashboard","pag-dati-cliente":"Dati cliente","pag-salute-recupero":"Salu
- righe 7631 — (riga vuota)
- righe 7664 — var av=document.querySelector("#bd-diva .ava");var nf=stateFor(page);
- righe 7670 — function refresh(){ var p=cur(); var sem=/study-time/.test(p); var st=sem?stanzaIdx():lastStanza; va
- righe 7680 — (riga vuota)
- righe 7840 — <div id="bd-diva" class="dv-on" data-faccia="studiosa" role="complementary" aria-label="Diva Bot"><d
- righe 7846 — "impostazioni":["Impostazioni","Quello che l'app sa di s\u00e9: dove salva, cosa manca, che versione
- righe 7872-7875 — /* Passo 67 - un solo meccanismo: sette facce, un attributo. Gli stati della
- righe 7880-7990 — /* Passo 67 - un solo suono: toni, stato del muto (bd.diva.muto) e tasto
- righe 7995-7997 — mettiFaccia(v[2]); sistema(true);
- righe 8011-8012 — ava.addEventListener('pointerup',function(){ if(!on)return; on=false; if(mv) sistema(); });
- righe 8016-8020 — if(v){ setTimeout(parla,120); setTimeout(function(){ if(!chiusaQui()&&!window.BD_DIVA_PC) sistema();
- righe 8030 — <!-- v2.27 / nota Sparki: rimossa modale #pg-lib irraggiungibile (183 tasti mockup); Database eserci
- righe 8075-8079 — /* la spia «Test» (B.16a-2): un insieme solo - nascosta senza .on, visibile
- righe 8214 — <input id="bdsw-q" type="text" placeholder="cerca un esercizio nel catalogo…" autocomplete="off">
- righe 8586 — (riga vuota)
- righe 8592-8594 — /* v2.26 audit tasti: «Verifica connessione» ha un solo gestore, quello vero
- righe 8747-8748 — <!-- beacon Cloudflare tolto (passo 16b): su GitHub Pages chiamava il collettore RUM di Cloudflare e
- righe 8813-8819 — #pag-programma-1 .pr-sw.off,
- righe 8882-8918 — #pag-programma-1 .pr-shd-f{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:flex-end
- righe 9030-9325 — /* Passo 41/42: il pannello di «Cambia» - l'elenco dei programmi di B.
- righe 9356 — (riga vuota)
- righe 9383-9410 — /* ---- zebra (B.14h): un tono per esercizio, classi z-a/z-b; i due toni per
- righe 9414-9429 — html body #pag-programma-1 .p8-r td.c-ese{padding:5px 6px 5px 27px!important;position:relative}
- righe 9470 — html body #pag-programma-1 td.c-rec .rec,html body #pag-programma-1 td.c-ese .ese-name{white-space:n
- righe 9516 — (riga vuota)
- righe 9556-9561 — /* 29/11/2026 - le carte custom hanno TRE tasti («Vedi la tabella», «Modifica»,
- righe 9571-9572 — /* ---- settimane: due celle, SER e REPS affiancate (niente RM) ---- */
- righe 9645 — html body .p7-donut .dperche{max-width:150px;text-align:center;font:500 9px/1.3 'Inter',system-ui,sa
- righe 9710 — html body .p7-fase.on{border-color:var(--pink);box-shadow:0 0 0 1px var(--pink) inset}
- righe 9925 — window.BD_LB_SEED = null; /* passo 3c: tolto il seme di esempio del logbook; le sedute vere arrivano
- righe 10082 — ese.push('<div class="lb-ex"><b>' + sc(e.np // e.n) + '</b>' + (window.BD_LB_EXCAT && BD_LB_EXCAT[e.
- righe 10184 — if (cont) cont.textContent = this.filtrate().length + (this.filtrate().length === 1 ? ' seduta' : ' 
- righe 10188-10190 — for (i2 = 0; i2 < a2.length; i2++) a2[i2].textContent = (this.fonte // 'istantanea incorporata') + '
- righe 10389 — listaModal('Confronta con un altro programma', 'Confronto tra programmi: nel mockup la vista di diff
- righe 10394 — listaModal('Copia da un altro programma', 'I programmi della Libreria: la copia reale non è collegat
- righe 10470-10471 — /* Passo B.20b: anche la Stampa da Compilare vive in comune/vista-programma.js
- righe 10474-10475 — /* v2.23 fix tasti morti: i suggerimenti automatici non esistono ancora,
- righe 10921 — var SEED = {config:{}, sessioni:[]};
- righe 10936-10939 — var P_ST = window.BDPesoB ? window.BDPesoB.leggiPeso() : { stato:'non-letto', pesate:[], motivo:'il 
- righe 10963-10966 — var P_PROF = window.BDPesoB ? window.BDPesoB.leggiProfilo(window.__BDPROFILO_ANAGRAFICA // null) : {
- righe 10973-11024 — /* ---------- Passo 18: l'Overview conta dal programma letto e dal logbook ----------
- righe 11027-11066 — var aderE = OV ? OV.aderenza({ sedute: LV.sedute, letto: LV.letto, motivoLogbook: LV.motivo, giorni:
- righe 11079-11110 — var delta = (ultimo && primo) ? (ultimo.w - primo.w) : null;
- righe 11113 — return '<div class="p7-k' + (k.on ? '' : ' nd') + '"' + (k.id ? ' id="' + k.id + '"' : '') + '><div 
- righe 11119 — PV.righe.forEach(function(r){ var v = r.serie[0]; if(!r.dist // r.dist === '-' // v === null) return
- righe 11127-11129 — el('ov-barsn').textContent = PV.letto
- righe 11132-11135 — /* Passo 32: disegno nelle misure vere del riquadro (prima era un 100x34
- righe 11139-11146 — var xdi = function(i){ return 8 + i * ((W - 18) / (pesi.length - 1)); };
- righe 11149 — el('ov-pesot').textContent = 'Andamento peso · ' + P_TESTO;
- righe 11157-11180 — el('ov-sed').innerHTML = '<span class="p7-chip">' + (LV.letto ? 'nessuna seduta nel logbook' : LV.mo
- righe 11183-11268 — function pittaReset(){
- righe 11300-11307 — /* Passo 112 - la stessa cifra, una volta sola: la striscia di Overview
- righe 11315 — bf = GRASSO === null ? ' · massa magra non registrata: Katch non calcolabile' : ' · grasso stimato '
- righe 11331 — el('tb-fasi').innerHTML = fasiHtml(t0, fase);
- righe 11342 — fase = f.getAttribute('data-fase'); rebuild(); render();
- righe 11354-11355 — var tt = bmr(stato.formula) * stato.att;
- righe 11359-11362 — }
- righe 11365 — if(false){
- righe 11562 — '<div class="ese-chips2">' +
- righe 12113-12116 — /* I riquadri dell'analisi non sono in pagina (la linguetta mostra la tabella):
- righe 12121 — kpi.innerHTML =
- righe 12296-12305 — // Passo 30: nei campi si lascia al browser la cronologia del testo.
- righe 12415 — (riga vuota)
- righe 12459-12755 — <!-- beacon Cloudflare tolto (passo 16b): su GitHub Pages chiamava il collettore RUM di Cloudflare e

### Cosa è cambiato, per passi (prosa, non blocchi)












- **Passo 8** — via i numeri del mockup da Curve di forza, Pianificazione, Misure e Dashboard; le quattro tab cancellate per errore (Scheletri, Programma 1, Impostazioni, Study time) sono state ripristinate identiche al v31.
- **Passo 15** — Dati cliente: tolte le linguette Wearable e Personalizzati con i loro pannelli.
- **Passo 16** — via dal codice il questionario personale di Scheletri, il link Cloudflare dell'email, le tre versioni ridotte a una (`window.BD_VERSIONE`), e la funzione che scriveva in riquadri inesistenti (`#t9-kpi`).
- **Passo 16b** — via la quarta versione rimasta nel menu, il beacon Cloudflare, un'icona mancante, e l'`AudioContext` creato prima di un gesto dell'utente.
- **Passo 17** — il peso ha una fonte sola (`comune/peso-b.js`): via le cinque pesate scritte nella pagina, via «178 cm · 31 anni», via il ripiego del profilo nei calcoli.
- **Passo 18** — nessun numero fisso si presenta come dato di oggi: la carta «Biofeedback settimanale» della Dashboard e il «Check-in di oggi» di Salute & recupero leggono il check-in da una fonte sola (`comune/checkin-b.js`, scala 1-5 dichiarata) e, senza check-in, dicono che non è arrivato; via «21/10/2026 · 6 note», i punteggi «/ 10» e il giudizio «la scala dice metà»; l'Overview conta aderenza e carico dal logbook e dal programma vivi (`comune/overview-vivo-b.js`) invece che dalla tabella nascosta del mockup, e dove il conto non si fa scrive il perché.
- **Passo 19** — i quattro tasti «? Guida» che non facevano niente ora aprono un riquadro con la spiegazione.
- **Passo 20** — via il «?» dai tasti Guida; anche Dashboard, Overview e Pianificazione ora spiegano invece di restare spenti.
- **Passo 26** — anagrafica scrivibile (sesso, lingua, obiettivo, cognome) con le voci nel registro; «Compila / Modifica» apre l'editor dell'anamnesi.
- **Passo 28** — i due «Apri» della carta «Cosa fare questa settimana» sembrano tasti (bordo, freccia, animazione, tastiera), e la frase della carta invita invece di scoraggiare.
- **Passo 107 — le Progressioni nella forma della foto 13 (b2.38)** — Alice: la settima tab del restyling. La pagina ha la struttura della foto e sopra la libreria delle progressioni, che resta com'era: in testa il titolo e la riga del contesto (programma, blocchi sulla linea, periodo, settimana del blocco in corso); la carta **Blocchi** con un segmento per blocco, il nome dentro, lo stato («in corso» / «chiuso»), sotto i mesi ricavati dalla data d'inizio e il tratteggio sul confine; la carta **Volume settimanale e intensità** con le barre delle serie per settimana, la linea dell'intensità, la legenda e i due piedi che dicono come si leggono. I conti stanno in `comune/progressioni-dati.js`, il disegno in `comune/vista-progressioni.js`; la pagina si monta in `#pv-vivo` (nuovo punto di montaggio) e l'app la ridisegna quando arrivano i dati (`BD_RIDISEGNA_PROGRESSIONI`). Le tre regole del brief sono scritte in pagina: **l'intensità si legge dalle ripetizioni** (6, 8, 10, 12 RM; un intervallo vale il numero più basso, e l'asse ha i numeri che scendono salendo perché 6 RM è più pesante di 12 RM) e la percentuale del massimo non compare in nessuna forma, né in pagina né in legenda né in un titolo; **i blocchi sono quelli veri** — in questa app un blocco è un programma, quindi la linea mostra i programmi letti con il loro nome, la loro data d'inizio e le loro settimane, e una riga dice che i nomi dei mesocicli (Ipertrofia 1, Peak) non sono nel dato; **il volume è lo stesso conto del Riepilogo volume** (`contaSerieIntere`, una serie una volta sul distretto principale): le settimane del blocco in corso sono identiche alle S1–S8, perché sono la stessa funzione sulle stesse righe. Una settimana senza ripetizioni **interrompe la linea** invece di farla scendere a zero (due tratti, non un punto sullo zero). Prove `tests/250` (14), mutation check colto sette volte (intervallo letto come massimo, media al posto della mediana pesata, buco a zero, serie del blocco contate due volte, asse non rovesciato, tetto delle settimane ignorato, tratteggio sul primo blocco). Blocchi rigenerati: 270 blocchi, 334 hunk.
- **Passo 109 — le due correzioni di Alice sulle Progressioni (b2.39)** — appena pubblicata, Alice ha visto due cose sbagliate e sono state sistemate. **(1) Le prime otto settimane a zero**: in `comune/serie-intere-b.js` una riga senza un distretto primario riconosciuto veniva buttata (`senzaDistretto += 1; return;`), quindi la sua settimana restava senza serie mentre le ripetizioni si leggevano lo stesso — per questo la linea c'era e le barre no. Ora quelle serie non si buttano: finiscono in un insieme **dichiarato** (`nonRiconosciuto`: quante serie, in quali settimane, di quali esercizi) che entra nella settimana e nel totale e in **nessun distretto**; il Riepilogo volume le mostra come riga sua («Gruppo non riconosciuto», in fondo, con i nomi nel titolo) e la Progressioni le dichiara sotto il grafico. Una riga senza nemmeno il nome resta fuori, come prima. **(2) L'intensità è il carico, non le ripetizioni**: la linea si calcola dai chili delle sedute di quella settimana (`carichiDelBlocco`: media dei kg per serie, dalla data d'inizio del blocco; le serie senza carico scritto e quelle a corpo libero, 0 kg, restano fuori e si dichiarano). Le RM restano la **prescrizione** e si leggono come riga di contesto sopra i piedi, mai come linea; la percentuale del massimo resta vietata. Senza la data d'inizio del blocco i carichi non si collocano e la pagina lo dice; una settimana senza carichi registrati interrompe la linea, non la fa scendere a zero. L'app passa alla vista le sedute del Logbook (telefono compreso) e la ridisegna quando arrivano. Prove: `tests/250` aggiornate e allargate (16: carichi medi, corpo libero escluso, buco, asse in kg, prescrizione come contesto, secchio dichiarato) e `tests/251` nuova (4: secchio non buttato, settimane e totali, riga del Riepilogo con la nota, conti che tornano); mutation check colto nove volte.
- **Passo 29** — il quaderno: i quattordici campi dell'anamnesi si scrivono (voci `anamnesi-campo` nel registro); i due tasti si attaccano al caricamento, non più dopo l'accesso; badge della carta riscritti.
- **Passo 31** — Integratori: via la frase «mandami lo screen»; i due tasti spenti del Logbook dicono perché; la casella «Rendi disponibile» spenta con il motivo.
- **Passo 32** — la linea del peso si disegna nelle misure vere del riquadro (larghezza in pixel del contenitore, altezza uguale al riquadro, punti e spessore coerenti). Prima il disegno era un riquadro 100×N allungato a sette volte l'altezza senza rapporto: dentro la carta Peso, in «Andamento peso» e in Monitor peso usciva una striscia schiacciata con macchie al posto dei punti. Ora si ridisegna anche quando il riquadro cambia larghezza.
- **Passo 33** — «Spiegazioni (4/4)» è acceso: apre un pannello con le quattro voci (TUT, ondata 10-x, scarico, rotazione schede), si chiude col ×, col clic fuori e con Esc, e il fuoco torna al tasto. I testi di scarico e rotazione dicono solo cose vere: la settimana e la percentuale dello scarico si leggono dai campi «Scarico» e «Vol −%» della scheda (non da un «qui S4» fisso), e la rotazione prevista non essendo nei documenti letti si vede solo quella osservata nel logbook. «Suggerimenti» resta al suo posto: serve alla robottina.
- **Passo 34** — la pagina Scheletri parla con la zona B. «Miei scheletri» è acceso e mostra la raccolta vera (nome, data, esercizi, schede, serie), con il conteggio letto e non più scritto a mano; «Template» e «Libreria Coach» restano spenti col motivo nel tooltip e senza i numeri 5 e 34. «Salva Scheletro» scrive lo scheletro nella raccolta (`bdB_atleti/<uid>/scheletri`) con la stessa strada della scheda, lo mostra subito in «Miei scheletri» e non crea più un «Programma 2» in memoria: la frase «ti ho portato lì» e la promessa «diventa un programma nuovo» sono sparite. Sistemato anche `leggiScheletriB`, che chiedeva un id a un riferimento di raccolta e quindi non riusciva a leggere niente.
- **Passo 34b** — un rifiuto di permesso non si mostra più in inglese: la linguetta «Miei scheletri» dice che manca un permesso alla raccolta degli scheletri e che il resto della pagina funziona.
- **Passo 35** — dallo scheletro nasce un **programma nuovo**. La pagina Scheletri ha il tasto «Crea un programma nuovo»: chiede conferma dicendo nome, schede ed esercizi e che il programma in uso non viene toccato; scrive solo documenti nuovi (`schede` prima, `programmi` dopo, in zona B), il programma nasce in **bozza** e non attivo. Aprirlo è una seconda scelta esplicita, che passa dall'«Attiva» già esistente (una voce di registro e l'Annulla che rimette com'era). Il tasto «Salva Scheletro» resta com'è: salva lo scheletro nella sua raccolta.
- **Passo 36** — l'elenco degli esercizi della pagina Scheletri non resta più tagliato: la scheda non ha più `overflow:hidden` (era quello a nascondere le voci sulle ultime righe), l'elenco sta sopra il resto della pagina e, quando la riga è in fondo allo schermo, si apre verso l'alto.
- **Passo 37** — «Miei scheletri» non è più un elenco muto: ogni riga ha «Vedi gli esercizi» (il dettaglio vero, con le schede, gli esercizi e le serie scritte), «Rinomina» (campo + Salva, scrive in B), «Modifica nel costruttore» (riapre lo scheletro nel costruttore per rimetterlo a posto) ed «Elimina» (con conferma: toglie lo scheletro dalla raccolta, non tocca nessuna scheda). Dopo una scrittura la pagina Programmi si rilegge da sola, così lo scheletro nuovo compare anche lì senza ricaricare. Inoltre l'elenco degli esercizi si chiude uscendo dal campo o con Esc, e non copre più il tasto «Salva Scheletro».
- **Passo 38** — «Modifica nel costruttore» funziona davvero: caricava i dati ma lasciava visibile la linguetta della raccolta, quindi sembrava non fare niente. Ora porta alla linguetta «Scheletri», scorre al costruttore, riempie nome, schede ed esercizi e lo dice con una riga d'esito; se il costruttore non prende lo scheletro, il motivo si legge.
- **Passo 39** — «Salva Scheletro» aggiorna lo scheletro che stai modificando (stesso documento, versione che avanza) invece di crearne un altro identico. Sopra i tasti una riga dice «Stai modificando «X»: «Salva Scheletro» lo aggiorna. «Annulla» ricomincia da uno nuovo», e l'esito dice «aggiornato» quando è un aggiornamento e «salvato» quando è nuovo.
- **Passo 40** — «Mesi» in Monitor peso funziona: le due linguette «Pesate / Mesi» accendono i loro pannelli (prima erano due disegni e il clic non faceva niente), e la tabella dei mesi mostra, per ogni mese con pesate, quante rilevazioni, la media, il minimo e il massimo, e la differenza dal mese prima. Nessun mese inventato: se un mese non ha pesate non compare. Sistemato anche il raggruppamento (`perMese` ora raggruppa per chiave e ordina, prima due pesate dello stesso mese separate da un'altra data facevano due mesi uguali) e la collisione di nome fra `.pg-tab` (tabella) e `.pg-tab` (linguetta del cruscotto), che rendeva inline-flex ogni tabella della pagina: le righe finivano schiacciate a destra.
- **Passo 41** — «Cambia» in Programmi non è più «in arrivo»: apre l'elenco dei programmi che stanno in B, con nome, stato (in uso, in bozza, disponibile, archiviato), quante schede e il tasto «Apri». Il programma in uso è segnato e non si riapre; un archiviato resta spento col motivo; l'apertura passa dalla conferma di sempre («quello di adesso resta salvato com'è») e dalla scrittura in zona B con la voce di registro. Con un programma solo il pannello lo dice. Collegata anche l'apertura del programma creato dallo scheletro: adesso c'è sempre una strada per tornare indietro.
- **Passo 42** — il pannello di «Cambia» sta **sopra** la pagina invece di allungarla: è una finestrella ancorata al tasto (posizione fissa, z-index alto), non entra più nella carta, si apre verso l'alto quando sotto non c'è spazio e si chiude col clic fuori, con Esc e con «Chiudi»; a 1280 px le voci restano leggibili. I programmi **archiviati si guardano**: «Guarda» (nel pannello e nella tabella dell'Archivio) apre una vista di sola lettura con nome, periodo, fase, rotazione e le schede con esercizi, serie, ripetizioni e recuperi presi dai documenti veri — non attiva niente e non scrive niente. Dalla stessa vista «Confronta con quello in uso» affianca i due programmi solo su grandezze che stanno nei dati: schede, esercizi, serie a settimana (totale e per distretto, contate sul distretto scritto nell'esercizio) e densità = serie ÷ minuti di recupero scritti (Σ serie × recupero ÷ 60, formula dichiarata), con la variazione in % dove il valore c'è da entrambe le parti; l'**intensità di carico** è dichiarata non disponibile col motivo (i carichi vivono nel logbook, non nelle schede) e dove i recuperi mancano la densità non si calcola invece di valere zero. «Salva come nuovo programma» crea un programma **nuovo in bozza** copiando schede ed esercizi di quello scelto (nome proposto «<nome> · copia», id nuovi, legami delle tecniche rimessi): scrive solo documenti nuovi, schede prima e programma dopo, con le funzioni di `comune/scritture-b.js`. «Confronta con…» nella carta del programma non è più «in arrivo»: apre lo stesso elenco in modo confronto.
- **Passo 43** — il confronto fra due programmi diventa quello del mockup approvato: si apre in una **finestra alta quanto lo schermo** (88vh, fino a 1080 px) che **scorre dentro di sé**, con la barra delle settimane ferma in cima, e non allunga la pagina. I tasti delle settimane sono tanti quante sono quelle dei due programmi (il massimo fra i due, mai meno di 8; dieci se i dati ne hanno dieci), ognuno col **range di ripetizioni** scritto in quella settimana oppure «**scarico**» quando la settimana è segnata così nei dati, e quello scelto resta evidenziato. Dentro, i due programmi sono **impilati** (il consultato sopra, quello in uso sotto): una riga compatta di pastiglie col distretto e la somma delle serie di quella settimana; poi le **schede vere**, una sotto l'altra, col titolo «Scheda A — <nome>» e la tabella Esercizio · Distretto · Serie · Rip. · Rec. coi valori **della settimana scelta** presi da `progression.weeks` (i recuperi come sono scritti, senza normalizzarli; «—» dove la progressione non scrive quella settimana, mai uno zero); poi i **totali** (serie a settimana, esercizi, densità = serie × recupero ÷ 60, formula dichiarata). Sotto, le **differenze per distretto** della settimana scelta con Δ verde/rosso, e «**non registrato**» dove il distretto sta in un programma solo. Restano le dichiarazioni: intensità di carico **non disponibile** (i carichi vivono nel logbook) e, se in una scheda i recuperi mancano, la densità non si calcola e si dice in quale scheda. Restano i tasti «Confronta con quello in uso» e «Salva come nuovo programma»; la vista di sola lettura lascia il posto alla finestra del confronto invece di impilarcisi sopra.
- **Passo 43c** — il confronto cambia disposizione, come ha chiesto Alice: **due colonne**, il programma consultato a sinistra e quello in uso a destra (nome, pallino e stato in cima a ogni colonna, e i due nomi anche nell'intestazione ferma), e **due file di tab in cima**, tutte e due ferme mentre il corpo scorre: prima le **settimane** (col range di ripetizioni o «scarico»), subito sotto le **schede** — tutte le lettere presenti in almeno uno dei due programmi, in ordine alfabetico (una scheda senza lettera finisce in fondo come «Senza lettera»). Settimana e scheda scelte valgono per tutte e due le colonne, così si guarda «settimana 1, scheda C» nei due programmi affiancati. Ogni colonna mostra le pastiglie del volume di quella settimana, il titolo della scheda («Scheda A — …») e la tabella Esercizio · Serie · Rip. · Rec. (il distretto su una riga piccola sotto il nome), coi valori di quella settimana e «—» dove la progressione non li scrive. Le righe delle due colonne sono **allineate**: si costruisce un ordine unico (prima gli esercizi della colonna di sinistra nel loro ordine, poi quelli che stanno solo a destra) e ogni colonna riempie la sua cella col trattino dove l'esercizio non c'è. Se un programma non ha quella scheda, la sua colonna lo dice in chiaro («Scheda C non presente in questo programma») invece di mostrare una tabella vuota. Restano i totali per colonna (serie, esercizi, densità in serie/min), il blocco delle differenze per distretto con Δ e «non registrato», le dichiarazioni (carico non disponibile, formula della densità), la finestra a 88vh con lo scorrimento dentro e la chiusura con ×, Esc e clic fuori. Sotto i ~900 px le due colonne si mettono una sopra l'altra.

- **Passo 43e · punto 15 della lista** — nella carta «Programma» **giorni a settimana**, **settimane** e **rotazione delle schede** si scrivono come Data inizio e Fase: «Gg/sett» è una tendina da 1 a 7, «Settimane» un campo numerico (1…52), «Rotazione schede» un campo di testo che accetta «A B C D», «A,B,C,D» e «ABCD» (normalizza in maiuscolo e toglie spazi e virgole). Le pastiglie restano come anteprima di quello che è scritto e il «+» aggiunge al campo la lettera successiva. La scrittura passa dalla stessa strada di Data e Fase (`cambiaTestataProgramma` → `comune/scritture-b.js`, versione che avanza, marchio e voce di registro con `prima`/`dopo`), quindi lo stesso Annulla rimette il valore di prima — rotazione compresa. Il campo vuoto toglie il valore («giorni a settimana tolti dal programma», «rotazione tolta dal programma»); un rifiuto (0 giorni, 99 settimane, lettere ripetute o più di sette) non scrive niente, dice il motivo in italiano accanto al campo e lascia il valore scritto per correggerlo. Il prospetto delle settimane segue `durationWeeks` (8 settimane = 8 righe, 12 = 12) e con 7 giorni a settimana mostra 7 colonne. Schede, scarico e il resto della pagina restano come sono.
- **Passo 43f · i salvataggi (primo punto della lista)** — quello che si scrive in **anagrafica** e nel **quaderno** torna dopo il refresh. Prima la voce finiva nel registro e la pagina, a pagina nuova, mostrava «—»: la lettura consegna `{ id, dati }` e i due lettori (`anagraficaDalRegistro`, `quadernoDalRegistro`) cercavano `tipo` e `dopo` sul contenitore invece che dentro `dati`, quindi non trovavano niente. Ora leggono le due forme (piatto e `{ id, dati }`, come fa già `datiVoce` dell'anamnesi) e prendono l'ultima voce **per data**, non per posizione nell'elenco. In più, dopo ogni lettura riuscita la pagina riapplica i valori ai campi già montati: l'anagrafica si riempie dal registro (prima solo dalla memoria di sessione), il quaderno pure, e i tasti a scelta (Sesso, Lingua, Obiettivo) tornano accesi. Il contatore delle versioni riparte dal registro, così la voce nuova dopo un refresh è `v2` e non di nuovo `v1`. Una casella aperta non si tocca: chi sta scrivendo non perde una lettera. «Patologie o infortuni» funzionava già e resta com'è.
- **Passo 23 (giro di controllo, primo blocco)** — le voci che si potevano correggere senza decidere niente di nuovo, una per una. (1) Il nastro non dice più «35 esercizi» dal costruttore d'esempio del v31: conta gli esercizi del programma aperto (lo stesso numero della carta, «1 scheda · 6 esercizi») e, senza programma, dice che non c'è; la data dell'ultima seduta resta quella vera del logbook. (2) «Compila / Modifica» in Dati cliente → Anamnesi non è più muto: apre la riga «Patologie o infortuni», le mette il fuoco e lo dice nella riga d'avviso; non scrive niente da sé. (3) «Importa» e «Copia i dati (JSON)» di Misure scrivono l'esito DOVE SI GUARDA: accanto al tasto e nella riga di stato (prima finiva nella linguetta Misure, nascosta); l'errore del JSON e il rifiuto degli appunti si leggono anche loro lì. (4) Il Database esercizi usa il catalogo condiviso col selettore: i dieci doppioni da codifica (il simbolo ° letto come «Â°») sono uniti, 186 → **176** voci, e restano come alias nel riconoscimento; la tabella è rigenerata dal catalogo, con i sette esercizi del passo 20 che prima mancavano (senza BS/TUT, dichiarato nella riga). (5) La settimana del blocco è UNA funzione, `comune/settimana-blocco.js`, usata da Dashboard, Overview e Pianificazione: le tre dicono «settimana 8 di 8» (o la stessa frase col motivo quando i dati mancano). (6) Archivio: Sedute e Ultima leggono lo stesso logbook dell'Overview (una seduta si attribuisce a un programma solo se il codice della scheda è di un programma solo) — 1 e 26/10/2026, non più «non registrato»; quelle non attribuibili restano fuori e la nota lo dice. (7) Impostazioni mostra la build vera di `app-config-b.js` e conta schede ed esercizi dai dati; «Alice Clemente» scritto a mano in cinque punti (barra laterale, Dati cliente, Salute, Misure, Monitor peso) ora viene dall'account e dall'anagrafica: senza cognome nel profilo si legge solo «Alice». (9) La nota da sviluppatori nell'Overview è una frase per l'utente: «1 seduta letta dal logbook; il diario non è collegato». (12) Il BMI dice QUALE dato manca (con il peso e senza altezza: «manca l'altezza»), e «SESSIONI» è diventato «Sessioni di plicometria». Minori: «Suggerimenti: non disponibili» col perché nel titolo, il pannello «Applica progressione» si chiude con Esc, i singolari («1 seduta», «1 sessione»), e «Confronta con un altro programma» / «Copia da un altro programma» scritti interi. Mascotte, fumetto, Study time e lampadina restano al blocco dopo (impaginazione da guardare insieme). I dieci doppioni uniti nel catalogo (copia rovinata dalla codifica → nome tenuto): «Alzata laterale su panca inclinata 30Â°» → «Alzata laterale su panca inclinata 30°»; «Alzate laterali + alzate frontali panca 70Â°» → «… 70°»; «Crunch gambe 90Â°» → «Crunch gambe 90°»; «Curls martello panca inlinata 45Â°» → «… 45°»; «Curls panca 45Â°» → «Curls panca 45°»; «French press panca 40Â°» → «French press panca 40°»; «Military al multypower panca70Â°» → «… panca70°»; «Pressa 45Â°» → «Pressa 45°»; «Pressa45Â° piedi alti schienale chiuso» → «Pressa45° piedi alti schienale chiuso»; «Rematore manubri panca 30Â°» → «Rematore manubri panca 30°».

- **Passo 32 — il catalogo si prende gli esercizi di Barbell Diva A** — dal backup di A (587 record) entrano **370 esercizi** che B non aveva, con il distretto preso dai muscoli del record, dal distretto che A scrive, o dal nome (parole di palestra, non la ricerca grezza: «lat» dentro «laterali» avrebbe dato Dorsali a tutte le alzate laterali). I nomi sono puliti (niente underscore) e in ordine alfabetico; le 176 voci di prima non cambiano nome né distretto. Restano fuori **31 nomi** senza un distretto riconoscibile (o con due esercizi in una riga) e **19 righe** che non sono esercizi (2 frasi, 1 segnaposto, 16 nomi di WOD). Il catalogo passa da 176 a **546**. Le 370 righe nuove non stanno nel DOM all'avvio: stanno nel blocco `#db-aggiunte` e la tabella le prende la prima volta che si apre **Database esercizi** (la guardia 183 le confronta nome per nome); il filtro per distretto guadagna «Adduttori» e «Attivazione». Le articolazioni dei nuovi non sono inventate: le voci che non hanno una riga nella tabella di Alice escono «non mappate», senza punti (guardia 129 aggiornata). Il diff col v31 ha superato 1 MB e `execFileSync` lo troncava: `maxBuffer` alzato nella guardia 42 e in `rigenera-blocchi`.

- **Tema chiaro, build b0.82 (passo 38 della serie b0.8x) — i colori di Barbell Diva A, non i neri del passo 36** — Alice: «le scritte sono troppo nere e lo sfondo si è un po' scurito». Il gradiente lilla resta quello di prima (è identico al suo mockup, stop per stop): era il nero dei testi e dei fili a farlo sembrare cupo. I quattro grigi del tema chiaro tornano ai valori del mockup — secondari `#4A3364` (erano `#705b82`, 2,9:1), `--dim #6A5478`, `--line #9C7ABF`, `--line-soft #DFCFEE` — insieme all'ombra morbida del mockup (`0 18px 44px rgba(78,37,111,.16)`), che con i 60px al 18% di prima scuriva gli spazi fra le carte. Il testo principale resta il viola profondo `#241238`: via i `#170a26` di `desktop/index.html` e i `#25103A`/`#2E1246`/`#3A1660`/`#4A2468`/`#4A1F72`/`#3D1A5C` del passo 36, sostituiti da `var(--text-primary)`, `var(--text-secondary)` e `var(--dim)` secondo il fondo vero (sul lilla passa solo il viola profondo; dentro le carte i secondari fanno 10,4:1 e le didascalie 6,4:1). I fili delle tabelle restano chiari (`--line-soft`), il bordo `#9C7ABF` resta ai controlli come nel mockup. La guardia 185.5 ora scioglie i `var()` e controlla i nuovi punti; 185.6 e la nuova guardia 186 pretendono che nessun testo del tema chiaro sia più scuro di `#241238` e che i token del chiaro siano quelli del mockup, uno per uno. Il tema scuro non è stato toccato.

- **Passo 97 — il ciclo mestruale diventa uno stato vero** — Alice: «il ciclo fallo partire oggi, primo giorno, 11 dicembre 2026. e poi da oggi se lo calcola da solo le varie fasi ecc. però mi dai la possibilità di aggiustarlo caso mai mi arriva prima/dopo». La card «Ciclo mestruale» della Dashboard non è più un riquadro fermo su «Fase non registrata»: legge il primo giorno che il telefono salva in `checkins/{AAAA-MM-GG}.dettagli.ciclo`, con lo stesso ponte e lo stesso codice di 8 caratteri di plicometria e pesate (`desktop/ciclo-telefono-pc.js`), e mostra giorno e fase veri. La regola vive in un posto solo, `comune/ciclo.js`: durata dichiarata di partenza 28 giorni (fra 21 e 45) e fasi 1-5 mestruale, 6-13 follicolare, 14 ovulazione, 15-28 luteale, con l'ultima fase che arriva fino alla durata scelta. Sul telefono la card ha il campo «Primo giorno» e la «Durata (giorni)» più due tasti: «È iniziato oggi» scrive la data del telefono, «Salva la data d'inizio» quella del campo — così la data si sposta quando il ciclo arriva prima o dopo e giorno e fase si ricalcolano subito. Il valore finto del mockup (giorno 21, «Fase luteale») è sparito. Senza una data la card del telefono e quella del PC continuano a dire che manca, senza inventare un giorno; oltre la durata la fase non si calcola e la frase chiede di aggiornare il primo giorno; una data nel futuro non è un giorno 0. Il salvataggio scrive anche in locale (`bd.ciclo.v1`), così la card risponde prima che il PC ripubblichi, e se il cloud non risponde lo dice («sul telefono sì, al PC non è ancora arrivato»). Prove: `tests/237-ciclo-vero.test.mjs`.

- **Passo 97b — i dettagli del telefono arrivano davvero al PC** — Alice: «su pc mi esce ancora così, su telefono funziona». La card del PC leggeva `dettagli.ciclo`, ma nel documento della raccolta `checkins` quel dettaglio non è una mappa annidata: `salvaDettagli` scrive la chiave puntata (`dettagli.ciclo`) e Firestore, con `set({ merge: true })`, lascia il **punto nel nome del campo**. Verificato sui documenti veri (13/12/2026: `data`, `uid`, `aggiornato`, `dettagli.ciclo`). Il nuovo `dettagliGrezzi` in `comune/checkin-telefono.js` restituisce le due forme con le chiavi vere, e `leggiDettagli` (che ora porta anche `ciclo`, `circonferenze`, `pliche`, `nutrizione`) è l'unico lettore: ci passano la card del ciclo, la pesata, le pliche, lo storico, il questionario e la nutrizione. Così tornano visibili anche i dettagli già scritti (peso, circonferenze, pliche, questionario) senza riscriverli, e la data del ciclo salvata dal telefono compare sulla Dashboard del PC al primo ricaricamento. Commenti di `salvaDettagli` corretti: dicono come i campi sono scritti davvero. Prove: 237.16 e 237.17, più 237.5/237.6 (il giorno del salvataggio è quello chiesto, non quello di sistema).

- **Passo 97c — la card del ciclo non dice più due cose insieme** — Alice: «adesso esce ma esce un doppio messaggio uno dice che non c'è e l'altro che c'è». Il riquadro «Fase non registrata» veniva nascosto con l'attributo `hidden`, ma `.ck-vuoto-c` ha `display:flex` nel foglio della pagina e una regola del foglio batte l'attributo: restava visibile sopra il giorno vero. Ora `pittaCiclo` mette anche `display` (senza `!important`) su riquadro vuoto, blocco dei valori e pillola; con i dati letti la riga in fondo sparisce, perché il piede della card dice già da dove vengono e con quale regola. Prova 237.12 allargata: il riquadro «manca» non deve essere visibile quando il giorno c'è.

- **Passo 106 — il Database esercizi nella forma della foto 11 (b1.90)** — Alice: la sesta tab del restyling. La pagina ha la struttura della foto: in testa il titolo «DATABASE ESERCIZI» con «Nuovo esercizio» a destra (è il tasto vero del catalogo, `#ec-crea`), sotto la ricerca con «Filtri avanzati», la riga dei gruppi (tutti e quattordici del catalogo, con quante voci ha ciascuno), la tabella a sei colonne con le frecce di ordinamento e le righe zebrate, e a destra la carta «Gruppo muscolare selezionato» con le due sagome di `comune/sagoma/` che accendono il gruppo scelto e, in fondo, il suggerimento. Le righe sono le 551 del catalogo condiviso col selettore (nessuna copia): la tabella le ridisegna, non le riscrive. Le colonne che il catalogo non ha hanno una regola sola, scritta sotto la tabella: **CODICE** è nostro (`BB-gruppo-numero`, progressivo alfabetico dentro il gruppo, quindi stabile a ogni riordino); **ATTREZZO** si deduce dal nome e vince la parola più a sinistra, prima gli attrezzi che si impugnano e poi le macchine e il corpo libero, e se il nome non dice niente è «non indicato»; **SERIE** sono quelle prescritte nella scheda del programma attivo (la più frequente fra le settimane, a pari frequenza la più recente); **ULTIMO CARICO** è l'ultima seduta del Logbook con un carico, il più alto di quella seduta, con la data accanto, e senza seduta resta il trattino. Le due colonne del v31 che escono (set base e TUT/REC) non si perdono: passano in `data-bs`/`data-tut` sulla riga e il pannello che si apre cliccando la riga le scrive, insieme al codice e all'attrezzo. Conti in `comune/database-esercizi.js` (codici, regola dell'attrezzo, indice delle serie, indice dei carichi), disegno in `comune/vista-database-esercizi.js`; le righe sono state rifatte nella forma nuova da `scripts/riga-database-foto.mjs` (551 righe, rilanciabile). Sotto la tabella restano le tre regole scritte e il blocco della Libreria Prehab, che era una linguetta e non è più un guscio. Prove `tests/249` (9), mutation check colto due volte (la seduta senza carico e il progressivo del codice). Sistemato di passaggio: dentro `.guscio` i gettoni `--surface2`/`--card-2` puntavano a un `--raised` che il desktop non carica, e nel tema chiaro i riquadri della tab restavano senza fondo (ora solo dentro questa tab il nome vecchio punta al gettone giusto), e il codice e il gruppo nel chiaro prendono il rosa scuro del tema perché il lilla spariva sul bianco.

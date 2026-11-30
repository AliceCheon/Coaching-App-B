/* Barbell Diva B — passo 55 (01/12/2026): doppioni e nomi uguali nel catalogo.
 *
 * Alice: «alcuni nomi sono lo stesso esercizio scritto in due modi. Oggi il
 * selettore e le statistiche li trattano come esercizi diversi».
 *
 * Qui stanno i conti, senza toccare il DOM: le coppie candidate, il nome che
 * conviene tenere e quante volte i due nomi compaiono nel Logbook e nelle
 * schede. Le coppie sono una PROPOSTA: nessuna unione parte da sola.
 *
 * Regole della proposta (dette in chiaro anche nella pagina):
 *  - stessa forma normalizzata (anche senza spazi, perché «Pull down sbarra»
 *    e «pulldown sbarra» sono lo stesso nome scritto attaccato);
 *  - oppure uno dei due sta dentro l'altro, con il più corto di almeno 8
 *    caratteri;
 *  - oppure distanza di edit 2 o meno, con tutti e due di almeno 8 caratteri.
 */

function testo(valore) {
  return valore == null ? "" : String(valore).trim();
}

/* La chiave del nome: come nel resto della pagina (minuscole, spazi
 * compattati). */
export function chiaveNome(nome) {
  return testo(nome).toLowerCase().replace(/\s+/g, " ");
}

/* Per l'uguaglianza «scritto attaccato»: via spazi, apostrofi, trattini,
 * punti e underscore. «Pull down sbarra» e «pulldown sbarra» cadono qui. */
function senzaSeparatori(nome) {
  return chiaveNome(nome).replace(/[\s'\u2019`\-_.]/g, "");
}

/* La chiave della coppia: i due nomi normalizzati e in ordine, così
 * «A|B» e «B|A» sono la stessa coppia. */
export function chiaveCoppia(a, b) {
  const x = [chiaveNome(a), chiaveNome(b)].sort();
  return x[0] + "|" + x[1];
}

/* Distanza di edit con taglio: appena tutte le strade superano `max` si
 * smette. Serve solo a dire «sì, vicini» o «no». */
function distanzaEdit(a, b, max) {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prima = [];
  for (let j = 0; j <= b.length; j += 1) prima[j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    const riga = [i];
    let minimo = i;
    for (let j = 1; j <= b.length; j += 1) {
      const costo = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1;
      const v = Math.min(prima[j] + 1, riga[j - 1] + 1, prima[j - 1] + costo);
      riga[j] = v;
      if (v < minimo) minimo = v;
    }
    if (minimo > max) return max + 1;
    prima = riga;
  }
  return prima[b.length];
}

/* Quante volte un nome compare: `usi` è `{logbook:{chiave:n}, schede:{chiave:n}}`
 * (lo costruisce `contaUsi`). */
export function usoDi(usi, nome) {
  const u = usi && typeof usi === "object" ? usi : {};
  const k = chiaveNome(nome);
  const logbook = Number((u.logbook && u.logbook[k]) || 0) || 0;
  const schede = Number((u.schede && u.schede[k]) || 0) || 0;
  return { logbook: logbook, schede: schede, totale: logbook + schede };
}

/* Quanto è «scritto bene» un nome: iniziale maiuscola, niente spazi doppi,
 * iniziali delle parole in maiuscolo; tutto minuscolo perde un punto. Serve
 * solo a sciogliere la parità quando i due nomi si usano uguale. */
function qualitaNome(nome) {
  let q = 0;
  if (/^[A-ZÀ-Þ]/.test(nome)) q += 1;
  if (!/\s{2,}/.test(nome)) q += 1;
  if (/[A-ZÀ-Þ]/.test(nome.slice(1))) q += 1;
  if (nome === nome.toLowerCase()) q -= 1;
  return q;
}

/* Quale dei due nomi resta: quello usato di più (Logbook + schede); a parità
 * quello scritto meglio; se sono pari anche lì, il più corto. */
export function chiResta(a, b, usi) {
  const ua = usoDi(usi, a).totale;
  const ub = usoDi(usi, b).totale;
  if (ua !== ub) return { vince: ua > ub ? a : b, perche: "lo usi di più" };
  const qa = qualitaNome(a);
  const qb = qualitaNome(b);
  if (qa !== qb) return { vince: qa > qb ? a : b, perche: "è scritto meglio" };
  /* Stesse lettere attaccate («pull down» / «pulldown»): vince chi tiene le
   * parole separate, che è la scrittura giusta. */
  const sa = (a.match(/\s/g) || []).length;
  const sb = (b.match(/\s/g) || []).length;
  if (sa !== sb && senzaSeparatori(a) === senzaSeparatori(b)) {
    return { vince: sa > sb ? a : b, perche: "è scritto meglio" };
  }
  return { vince: a.length <= b.length ? a : b, perche: "è più corto" };
}

/* Le coppie candidate dal catalogo vivo. `opzioni`:
 *  - alias: i nomi già uniti (il perdente non entra proprio);
 *  - ignorati: le chiavi delle coppie segnate «Sono diversi»;
 *  - usi: i conteggi per ordinare e per il nome predefinito. */
export function coppieDoppioni(catalogo, opzioni) {
  const o = opzioni && typeof opzioni === "object" ? opzioni : {};
  const alias = o.alias && typeof o.alias === "object" ? o.alias : Object.create(null);
  const ignora = Object.create(null);
  (Array.isArray(o.ignorati) ? o.ignorati : []).forEach((k) => { if (k) ignora[k] = true; });

  const visti = Object.create(null);
  const voci = [];
  (Array.isArray(catalogo) ? catalogo : []).forEach((v) => {
    const nome = testo(v && (v.n || v.nome || v.name));
    const k = chiaveNome(nome);
    if (!nome || !k || visti[k]) return;
    visti[k] = true;
    if (alias[k]) return;
    voci.push({
      nome: nome,
      chiave: k,
      distretto: testo(v && (v.distretto || v.g || v.muscolo)),
      attaccato: senzaSeparatori(nome)
    });
  });

  const gia = Object.create(null);
  const coppie = [];
  for (let i = 0; i < voci.length; i += 1) {
    for (let j = i + 1; j < voci.length; j += 1) {
      const a = voci[i];
      const b = voci[j];
      let tipo = "";
      let peso = 9;
      let distanza = 0;
      if (a.chiave === b.chiave || a.attaccato === b.attaccato) {
        tipo = "esatto";
        peso = 0;
      } else if (Math.min(a.chiave.length, b.chiave.length) >= 8
        && (a.chiave.indexOf(b.chiave) !== -1 || b.chiave.indexOf(a.chiave) !== -1)) {
        tipo = "dentro";
        peso = 2;
      } else if (a.chiave.length >= 8 && b.chiave.length >= 8) {
        distanza = distanzaEdit(a.chiave, b.chiave, 2);
        if (distanza <= 2) {
          tipo = "vicino";
          peso = distanza === 1 ? 1 : 3;
        }
      }
      if (!tipo) continue;
      const kk = chiaveCoppia(a.nome, b.nome);
      if (ignora[kk] || gia[kk]) continue;
      gia[kk] = true;
      coppie.push({
        tipo: tipo,
        peso: peso,
        distanza: distanza,
        chiave: kk,
        a: a,
        b: b,
        usoA: usoDi(o.usi, a.nome),
        usoB: usoDi(o.usi, b.nome)
      });
    }
  }
  coppie.sort((x, y) => {
    if (x.peso !== y.peso) return x.peso - y.peso;
    const tx = x.usoA.totale + x.usoB.totale;
    const ty = y.usoA.totale + y.usoB.totale;
    if (tx !== ty) return ty - tx;
    return x.chiave < y.chiave ? -1 : (x.chiave > y.chiave ? 1 : 0);
  });
  return coppie;
}

/* I nomi dentro una seduta o una scheda, senza sapere il formato esatto:
 * `n`, `nome`, `name`, `nomePulito`. Si scende di due livelli (gli esercizi
 * stanno dentro `ex`/`exercises`/`esercizi`/`elenco`). */
function nomiDentro(cosa, profondita) {
  const fuori = [];
  const prof = profondita || 0;
  if (prof > 2 || !cosa) return fuori;
  if (Array.isArray(cosa)) {
    cosa.forEach((x) => { fuori.push.apply(fuori, nomiDentro(x, prof + 1)); });
    return fuori;
  }
  if (typeof cosa !== "object") return fuori;
  const nome = testo(cosa.n || cosa.nome || cosa.name || cosa.nomePulito || cosa.esercizio);
  if (nome) fuori.push(nome);
  ["ex", "exercises", "esercizi", "serie", "sets", "elenco"].forEach((campo) => {
    if (cosa[campo] !== undefined) fuori.push.apply(fuori, nomiDentro(cosa[campo], prof + 1));
  });
  return fuori;
}

/* Quante volte ogni nome compare nel Logbook (una per seduta in cui c'è) e
 * nelle schede (una per scheda in cui è prescritto). Lavora su quello che la
 * pagina ha già letto: nessuna lettura nuova. */
export function contaUsi(sedute, schede) {
  const logbook = Object.create(null);
  const perSchede = Object.create(null);
  const aggiungi = (mappa, nome) => {
    const k = chiaveNome(nome);
    if (!k) return;
    mappa[k] = (mappa[k] || 0) + 1;
  };
  (Array.isArray(sedute) ? sedute : []).forEach((s) => {
    if (!s || typeof s !== "object") return;
    nomiDentro(s.ex || s.exercises || s.esercizi, 0).forEach((n) => aggiungi(logbook, n));
  });
  (Array.isArray(schede) ? schede : []).forEach((d) => {
    const dati = (d && d.dati && typeof d.dati === "object") ? d.dati : (d || {});
    const foglio = dati.sheet && typeof dati.sheet === "object" ? dati.sheet : dati;
    nomiDentro(foglio.exercises || foglio.esercizi || foglio.elenco, 0).forEach((n) => aggiungi(perSchede, n));
  });
  return { logbook: logbook, schede: perSchede };
}

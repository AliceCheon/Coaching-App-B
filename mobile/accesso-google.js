/* Accesso Google telefono: niente codice lungo come strada principale.
 * APK: Credential Manager nativo restituisce idToken.
 * Web: popup Firebase. Se Google appartiene già all'account PC (caso Alice),
 * linkWithCredential fallisce credential-already-in-use e si entra in quell'account:
 * PC e telefono condividono lo stesso uid. Il vecchio uid anonimo resta solo
 * ripiego locale dichiarato, i dati cloud vecchi non vengono cancellati. */

export function utenteGoogle(utente) {
  return Boolean(utente && !utente.isAnonymous &&
    Array.isArray(utente.providerData) &&
    utente.providerData.some((p) => p && p.providerId === "google.com"));
}

export async function entraConCredenzialeGoogle(auth, sdk, idToken) {
  if (!auth || !sdk?.auth?.GoogleAuthProvider) throw new Error("Firebase Auth non pronto");
  const credenziale = sdk.auth.GoogleAuthProvider.credential(idToken);
  const corrente = auth.currentUser;
  if (corrente?.isAnonymous && typeof corrente.linkWithCredential === "function") {
    try {
      const esito = await corrente.linkWithCredential(credenziale);
      return { utente: esito.user, collegatoUidPrecedente: true };
    } catch (e) {
      if (!/credential-already-in-use|account-exists-with-different-credential/.test(String(e?.code || e?.message || e))) throw e;
      // Account Google già esistente sul PC: entra lì, stesso uid PC/telefono.
    }
  }
  const esito = await auth.signInWithCredential(credenziale);
  return { utente: esito.user, collegatoUidPrecedente: false };
}

export async function migraDatiTelefono(db, uidVecchio, uidNuovo) {
  if (!db || !uidVecchio || !uidNuovo || uidVecchio === uidNuovo) return { copiati: 0 };
  let copiati = 0;
  const copia = async (origine, destinazione, trasforma) => {
    const snap = await origine.get();
    for (const doc of snap.docs || []) {
      const dest = destinazione.doc(doc.id);
      const esistente = await dest.get();
      /* v2.31: se la destinazione esiste già (giorno sparso sotto Google),
         unisci campo per campo riempiendo solo i buchi: mai sovrascrivere
         un valore vero, mai cancellare l'origine. */
      if (!esistente.exists) { await dest.set(trasforma(doc.data() || {}), { merge: true }); copiati++; }
      else {
        const vecchio = trasforma(doc.data() || {});
        const nuovo = esistente.data() || {};
        const riempi = {};
        for (const [k, v] of Object.entries(vecchio)) {
          if (k === "dettagli" && v && typeof v === "object") {
            const detNuovo = nuovo.dettagli && typeof nuovo.dettagli === "object" ? nuovo.dettagli : {};
            for (const [dk, dv] of Object.entries(v)) {
              if (dv != null && detNuovo[dk] == null && nuovo["dettagli." + dk] == null) riempi["dettagli." + dk] = dv;
            }
          } else if (v != null && nuovo[k] == null) riempi[k] = v;
        }
        if (Object.keys(riempi).length) { await dest.set(riempi, { merge: true }); copiati++; }
      }
    }
  };
  await copia(db.collection("checkins").doc(uidVecchio).collection("giorni"),
    db.collection("checkins").doc(uidNuovo).collection("giorni"),
    (d) => ({ ...d, uid: uidNuovo, migratoDaTelefonoAnonimo: true }));
  await copia(db.collection("seduteTelefono").doc(uidVecchio).collection("sedute"),
    db.collection("seduteTelefono").doc(uidNuovo).collection("sedute"),
    (d) => ({ ...d, uid: uidNuovo, migratoDaTelefonoAnonimo: true }));
  return { copiati };
}

async function idTokenNativo(finestra, config) {
  const plugin = finestra.Capacitor?.Plugins?.GoogleAccessoDiva;
  if (!plugin?.entra) throw new Error("plugin Google non disponibile in questa versione");
  const clientId = String(config?.googleWebClientId || "").trim();
  if (!clientId) throw new Error("manca il Web client ID Firebase: va inserito una volta nella configurazione");
  const esito = await plugin.entra({ serverClientId: clientId });
  if (!esito?.idToken) throw new Error("Google non ha restituito il token di accesso");
  return esito.idToken;
}

export function montaAccessoGoogle(opz = {}) {
  const doc = opz.documento || document;
  const win = opz.finestra || window;
  if (doc.querySelector("[data-accesso-google]")) return;
  const codice = doc.querySelector("[data-codice-telefono]")?.closest(".card");
  if (!codice) return;
  const card = doc.createElement("div");
  card.className = "card";
  card.setAttribute("data-accesso-google", "");
  card.innerHTML = `<div class="ch"><h3>🔐 Account Google</h3><span class="pill" data-google-pill>controllo…</span></div>
    <div class="sub" data-google-stato>Entra con la stessa email Google del PC: niente codice da copiare a ogni reinstallazione.</div>
    <button class="btn" type="button" data-google-entra>Entra con Google</button>
    <div class="sub">Il codice lungo qui sotto resta solo come ripiego temporaneo.</div>`;
  codice.parentNode.insertBefore(card, codice);
  const tasto = card.querySelector("[data-google-entra]");
  const stato = card.querySelector("[data-google-stato]");
  const pill = card.querySelector("[data-google-pill]");

  const aggiorna = async () => {
    try {
      const c = await opz.collega();
      if (utenteGoogle(c.utente)) {
        pill.textContent = "collegato";
        pill.classList.add("ok");
        stato.textContent = `Collegata come ${c.utente.email || "account Google"}. PC e telefono usano lo stesso account.`;
        tasto.textContent = "Account Google collegato";
        tasto.disabled = true;
      } else {
        pill.textContent = "da collegare";
        stato.textContent = "Entra con la stessa email Google del PC: niente codice da copiare a ogni reinstallazione.";
      }
    } catch (_) { pill.textContent = "da collegare"; }
  };
  aggiorna();

  tasto.addEventListener("click", async () => {
    tasto.disabled = true;
    stato.textContent = "Apro Google…";
    try {
      const c = await opz.collega();
      const vecchioUid = c.utente?.isAnonymous ? c.uid : "";
      if (vecchioUid) {
        try { win.localStorage.setItem("bd-b.v1.uidAnonimoPrecedente", vecchioUid); } catch (_) {}
      }
      let esito;
      if (win.Capacitor?.isNativePlatform?.()) {
        esito = await entraConCredenzialeGoogle(c.auth, win.firebase, await idTokenNativo(win, win.BD_B));
      } else {
        const provider = new win.firebase.auth.GoogleAuthProvider();
        try { esito = { utente: (await c.auth.signInWithPopup(provider)).user }; }
        catch (e) {
          if (/popup-blocked|operation-not-supported/.test(String(e?.code || ""))) {
            await c.auth.signInWithRedirect(provider); return;
          }
          throw e;
        }
      }
      if (vecchioUid && esito.utente?.uid) await migraDatiTelefono(c.db, vecchioUid, esito.utente.uid);
      stato.textContent = `Collegata come ${esito.utente?.email || "account Google"}. Ricarico i dati…`;
      win.setTimeout(() => win.location.reload(), 500);
    } catch (e) {
      stato.textContent = "Accesso Google non riuscito: " + (e?.message || e) + ". Il codice ripiego resta disponibile.";
      tasto.disabled = false;
    }
  });
}

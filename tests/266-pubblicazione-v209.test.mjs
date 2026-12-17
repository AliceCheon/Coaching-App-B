import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { scegliScheda } from "../comune/prescrizione-giorno.js";
import { pubblicaSettimana, conTimeout } from "../desktop/prescrivi-telefono.js";
const leggi=(p)=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("266.1 consigliata D dopo A B C importate da A",()=>{
 const schede=["A","B","C","D"].map(codice=>({codice,esercizi:[{}]}));
 const sedute=[["A","14/12/2026"],["B","15/12/2026"],["C","17/12/2026"]].map(([codice,date],i)=>({id:"a-"+i,dati:{session:{sessionCode:codice,date,week:1,status:"completed",programId:"vecchio-a",source:"A-import"}}}));
 const s=scegliScheda(schede,sedute,{programmaId:"b",inizio:"2026-12-14",settimane:8,oggi:"2026-12-18"});
 assert.equal(s.scheda.codice,"D");
});
test("266.2 manuale senza uid usa Google corrente, niente blocco TDZ",async()=>{
 let scritto=null;
 const app={name:"B",auth:()=>({currentUser:{uid:"google-uid-lungo-123456"}}),firestore:()=>({collection:()=>({doc:(id)=>({set:async(doc)=>{scritto={id,doc}}})})})};
 const esito=await pubblicaSettimana({sdk:{apps:[app],firestore:{FieldValue:{serverTimestamp:()=>new Date()}}},codice:"",dati:{scheda:"D",settimana:1,esercizi:[{nome:"x"}],schede:{D:{esercizi:[{nome:"x"}]}},programma:{nome:"Blocco",id:"b",inizio:"2026-12-14"},sedute:[]}});
 assert.equal(esito.ok,true);assert.equal(scritto.id,"google-uid-lungo-123456");assert.equal(scritto.doc.scheda,"D");
});
test("266.3 timeout e pulsante sempre riabilitato",async()=>{
 await assert.rejects(conTimeout(new Promise(()=>{}),5,"troppo lenta"),/troppo lenta/);
 const s=leggi("desktop/prescrivi-telefono.js");assert.match(s,/finally \{[\s\S]*removeAttribute\("disabled"\)/);assert.match(s,/conTimeout\(pubblicaSettimana/);
});
test("266.4 auth listener non scade dopo 20s",()=>{
 const s=leggi("desktop/pubblica-auto.js");assert.doesNotMatch(s,/setTimeout\(\(\) => clearInterval\(riprova\), 20000\)/);assert.match(s,/aspetto che l'app del PC si accenda/);
});

import test from "node:test";import assert from "node:assert/strict";import fs from "node:fs";
import {settimanePerScheda,istante} from "../comune/numeri-telefono.js";
const leggi=f=>fs.readFileSync(new URL("../"+f,import.meta.url),"utf8");
test("265.1 date italiane importate A B C settimana 1",()=>{
 assert.equal(istante("14/12/2026").getDate(),14);
 const sedute=["A|14/12/2026","B|15/12/2026","C|17/12/2026"].map(x=>{const [c,d]=x.split("|");return{date:d,sessionCode:c,week:"1",programId:"p1",status:"completed"}});
 assert.deepEqual({...settimanePerScheda(sedute,8,{programmaId:"p1",inizio:"2026-12-14",settimane:8,oggi:new Date("2026-12-18T00:14:00")})},{A:[1],B:[1],C:[1]});
});
test("265.2 import aggiorna memoria e avvisa autopubblicazione",()=>{
 const s=leggi("desktop/importa-storico-a.js");
 assert.match(s,/BD_SETTIMANA\.sedute/);assert.match(s,/new Evento\("bd-sedute"\)/);
 assert.match(leggi("desktop/pubblica-auto.js"),/"bd-sedute"/);
});

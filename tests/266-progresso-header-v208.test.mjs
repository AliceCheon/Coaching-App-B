import test from "node:test";import assert from "node:assert/strict";import fs from "node:fs";
import {settimanePerScheda} from "../comune/numeri-telefono.js";
const leggi=f=>fs.readFileSync(new URL("../"+f,import.meta.url),"utf8");
test("266.1 import A programId diverso ma periodo attivo colora A B C",()=>{
 const sedute=["A|14/12/2026","B|15/12/2026","C|17/12/2026"].map(x=>{const[c,d]=x.split("|");return{id:"a-"+d+"-"+c,date:d,sessionCode:c,week:"1",programId:"program-A",phase:"volume",status:"completed",source:"A-import"}});
 assert.deepEqual({...settimanePerScheda(sedute,8,{programmaId:"program-B",nome:"Blocco volume dicembre-febbraio",fase:"volume",inizio:"2026-12-14",settimane:8,oggi:new Date("2026-12-18T00:20:00")})},{A:[1],B:[1],C:[1]});
});
test("266.2 altro programma non importato resta escluso",()=>{
 const s=[{date:"15/12/2026",sessionCode:"B",week:1,programId:"altro",status:"completed"}];
 assert.deepEqual({...settimanePerScheda(s,8,{programmaId:"B",inizio:"2026-12-14",settimane:8,oggi:new Date("2026-12-18")})},{});
});
test("266.3 import ricarica logbook e autopubblica",()=>{const s=leggi("desktop/importa-storico-a.js");assert.match(s,/BD_RICARICA\("import storico A"\)/);assert.match(leggi("desktop/index.html"),/importa-storico-a\.js\?v=b2\.11/);assert.match(leggi("desktop/pubblica-auto.js"),/autopubblicazione\.b2\.11/);});
test("266.4 header sotto status bar cover e aperto",()=>{const s=leggi("mobile/index.html");assert.match(s,/max\(env\(safe-area-inset-top\),28px\)/);assert.match(s,/#testata \.brand\{min-width:0/);});

import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createContext,runInContext} from 'node:vm';
import {generateKeyPairSync,sign,createHash} from 'node:crypto';
let checks=0;
const {publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const n=Buffer.from(publicKey.export({format:'jwk'}).n,'base64url').toString('hex');
const receiverSource=(await readFile(new URL('./Code.gs',import.meta.url),'utf8')).replace(/const ANGELS_RSA_N = '[^']+';/,`const ANGELS_RSA_N = '${n}';`);
const rows=new Map(),formats=[];let columns=30;
const fakeRange=(row,column,height=1)=>({getDisplayValue:()=>column===29?'ID заявки':column===31?'Усі UTM':'',createTextFinder:id=>({matchEntireCell(){return this;},findNext(){return [...rows.values()].some(r=>r[28]===id)?{}:null;}}),copyTo(){},setValues(values){rows.set(row,values[0]);},setNumberFormat(value){formats.push(value);}});
const fakeTab={getMaxColumns:()=>columns,getLastRow:()=>rows.size?Math.max(...rows.keys()):2,getRange:fakeRange,getMaxRows:()=>1025,insertRowsAfter(){}};
const receiver=createContext({console,Utilities:{base64Decode:value=>[...Buffer.from(value,'base64')],computeDigest:(_algorithm,value)=>[...createHash('sha256').update(value).digest()],DigestAlgorithm:{SHA_256:'SHA-256'},Charset:{UTF_8:'UTF-8'},formatDate:()=> '2026-12-11|14:00:00'},LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},SpreadsheetApp:{openById:id=>{assert.equal(id,'1T4A_NTEsCT7QemxgSS2CBBc2vTz9RR_VVT_sKBoiQFo');return {getSheetById:()=>fakeTab};},CopyPasteType:{PASTE_FORMAT:'FORMAT',PASTE_DATA_VALIDATION:'VALIDATION'},flush(){}},ContentService:{MimeType:{JSON:'json'},createTextOutput:value=>({setMimeType(){return JSON.parse(value);}})}});
runInContext(receiverSource,receiver);
const testLead={id:'booking_12345678-1234-1234-1234-123456789abc',name:'=IMPORTXML("evil")',phone:'+48000000000',date:'2026-12-12',time:'21:00',guests:'4',lang:'uk',received_at:new Date().toISOString(),attribution:{source:'instagram',channel:'paid_social',utm_campaign:'Winter'}};
function signed(lead=testLead,offset=0){const payload=JSON.stringify(lead),timestamp=Math.floor(Date.now()/1000)+offset;return {postData:{contents:JSON.stringify({payload,timestamp,signature:sign('RSA-SHA256',Buffer.from(timestamp+'.'+payload),privateKey).toString('base64')})}};}
assert.equal(receiver.doPost(signed()).ok,true);assert.equal(rows.size,1);assert.ok(rows.get(3)[0].startsWith("'="));assert.equal(rows.get(3)[14],'4');assert.equal(rows.get(3)[8],'');assert.equal(rows.get(3)[11],'');checks++;
assert.equal(receiver.doPost(signed()).duplicate,true);assert.equal(rows.size,1);checks++;
assert.equal(receiver.doPost(signed(testLead,-600)).code,'invalid_request');checks++;
const tampered=signed();tampered.postData.contents=tampered.postData.contents.replace('Winter','Summer');assert.equal(receiver.doPost(tampered).code,'unauthorized');checks++;
assert.equal(receiver.doPost({postData:{contents:'{}'}}).ok,false);checks++;
columns=31;
const custom={...testLead,id:'booking_12345678-1234-1234-1234-123456789abd',attribution:{utm_all:{utm_custom:['one','two'],utm_long:['x'.repeat(3000)]}}};
assert.equal(receiver.doPost(signed(custom)).ok,true);assert.deepEqual(JSON.parse(rows.get(4)[30]),custom.attribution.utm_all);checks++;
const legacy={...testLead,id:'booking_12345678-1234-1234-1234-123456789abe'};
assert.equal(receiver.doPost(signed(legacy)).ok,true);assert.equal(JSON.parse(rows.get(5)[30]).utm_campaign,'Winter');checks++;
console.log(`RSA receiver checks passed: ${checks} mocked cases. No real bookings or network requests.`);


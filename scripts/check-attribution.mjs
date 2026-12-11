import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../dist/booking-attribution.js',import.meta.url),'utf8');
const storage=new Map();
function visit(href){
 const ctx={URL,location:{href},document:{referrer:''},window:{},sessionStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}};
 runInNewContext(source,ctx);return JSON.parse(JSON.stringify(ctx.window.ANGELS_BOOKING_ATTRIBUTION.get()));
}
const exact='https://angelskaraoke.pl/?utm_source=utm_source&utm_medium=utm_medium&utm_campaign=utm_campaign&utm_content=utm_content&utm_term=utm_term&lang=uk#booking';
let a=visit(exact);
for(const k of ['utm_source','utm_medium','utm_campaign','utm_content','utm_term']){assert.equal(a[k],k);assert.deepEqual(a.utm_all[k],[k]);}
a=visit('https://angelskaraoke.pl/?utm_custom=one&utm_custom=two&UTM_ID=123&utm_source=ig&utm_medium=paid_social&utm_label=A%26B%3D%D1%82%D0%B5%D1%81%D1%82&name=private&token=private');
assert.deepEqual(a.utm_all.utm_custom,['one','two']);assert.deepEqual(a.utm_all.UTM_ID,['123']);assert.deepEqual(a.utm_all.utm_label,['A&B=тест']);
assert.equal(a.utm_all.name,undefined);assert.equal(a.utm_all.token,undefined);
const b=visit('https://angelskaraoke.pl/menu.html?lang=pl');assert.deepEqual(b.utm_all,a.utm_all);assert.equal(b.source,'instagram');
a=visit('https://angelskaraoke.pl/?utm_new_parameter=only-custom');assert.deepEqual(a.utm_all,{utm_new_parameter:['only-custom']});assert.equal(a.utm_source,undefined);
a=visit('https://angelskaraoke.pl/?utm_empty=&utm_long='+ 'x'.repeat(1500));assert.equal(a.utm_all.utm_long[0].length,1500);assert.deepEqual(a.utm_all.utm_empty,['']);
console.log('Attribution checks passed: exact customer URL, arbitrary names, repeated keys, Unicode, session navigation, replacement, long/empty values and non-UTM exclusion.');

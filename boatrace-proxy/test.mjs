import assert from 'node:assert/strict';
import worker,{parseOfficialOdds,parseOfficialPreview} from './worker.mjs';
const sample=(values,heading='締切時オッズ')=>'<div>'+heading+'</div><table><tr><th></th><th>ボートレーサー</th><th>単勝オッズ</th></tr>'+values.map((x,i)=>'<tr><td><span>'+(i+1)+'</span></td><td>選手</td><td>'+x+'</td></tr>').join('')+'</table>';
const actual=[1.5,8,2.7,9.6,23.4,14];
assert.deepEqual(parseOfficialOdds(sample(actual)),{values:actual,fixed:true,updated:''});
assert.deepEqual(parseOfficialOdds(sample([1.5,0,2.7,'-',23.4,14],'オッズ更新時間 16:31')),{values:[1.5,0,2.7,null,23.4,14],fixed:false,updated:'16:31'});
assert.throws(()=>parseOfficialOdds(sample([1,2,3,4,5])));
assert.equal((await worker.fetch(new Request('https://example.test/other'))).status,404);
assert.equal((await worker.fetch(new Request('https://example.test/odds?hd=20261208&jcd=15&rno=12&url=https://example.test'))).status,400);
assert.equal((await worker.fetch(new Request('https://example.test/odds?hd=20261208&jcd=15&rno=12',{headers:{Origin:'https://unapproved.example'}}))).status,403);
assert.equal((await worker.fetch(new Request('https://example.test/odds?hd=20261208&jcd=15&rno=12',{method:'POST'}))).status,405);
const oldFetch=globalThis.fetch;let called='';
globalThis.fetch=async url=>{called=url;return new Response(sample(actual),{headers:{'content-type':'text/html; charset=UTF-8'}})};
const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()).replaceAll('-','');
const r=await worker.fetch(new Request('https://example.test/odds?hd='+day+'&jcd=15&rno=12',{headers:{Origin:'https://gomatoday.github.io'}}));
assert.equal(r.status,200);
assert.equal(called,'https://www.boatrace.jp/owpc/pc/race/oddstf?hd='+day+'&jcd=15&rno=12');
assert.deepEqual((await r.json()).values,actual);
globalThis.fetch=oldFetch;
console.log('OFFICIAL_ODDS_RELAY_TEST_OK');

const exhibition=order=>order.map((b,i)=>'<div><span class="table1_boatImage1Number is-type'+b+'">'+b+'</span><span class="table1_boatImage1Time">.'+(i+10)+'</span></div>').join('');
assert.deepEqual(parseOfficialPreview(exhibition([1,3,2,4,6,5])),{order:[1,3,2,4,6,5]});
assert.throws(()=>parseOfficialPreview(exhibition([1,1,2,4,5,6])));
assert.throws(()=>parseOfficialPreview(exhibition([1,2,3,4,5])));
assert.throws(()=>parseOfficialPreview(exhibition([1,2,3,4,5,6]).replaceAll('table1_boatImage1Time','unknown')));
globalThis.fetch=async url=>{called=url;return new Response(exhibition([1,3,2,4,6,5]),{headers:{'content-type':'text/html; charset=UTF-8'}})};
const preview=await worker.fetch(new Request('https://example.test/preview?hd='+day+'&jcd=02&rno=1',{headers:{Origin:'https://gomatoday.github.io'}}));
assert.equal(preview.status,200);
assert.equal(called,'https://www.boatrace.jp/owpc/pc/race/beforeinfo?hd='+day+'&jcd=02&rno=1');
assert.deepEqual((await preview.json()).order,[1,3,2,4,6,5]);
globalThis.fetch=oldFetch;
console.log('OFFICIAL_PREVIEW_RELAY_TEST_OK');
// One-day diagnostic requested for Toda 1R, no raw data stored or republished.
// This is not used to generate any live predictions or to poll the source.
if(day==='20261209'){
 const root='https://www.boatrace.jp/owpc/pc/race/';
 for(const [kind,parser] of [['oddstf',parseOfficialOdds],['beforeinfo',parseOfficialPreview]]){
  try{
   const response=await fetch(root+kind+'?hd=20261209&jcd=02&rno=1',{redirect:'manual',signal:AbortSignal.timeout(8000),headers:{Accept:'text/html','Accept-Language':'ja'}});
   console.log('TODA1R_OFFICIAL',kind,'HTTP',response.status,'CORS',response.headers.get('access-control-allow-origin')||'none');
   if(response.ok){
    try{const p=parser(await response.text());console.log('TODA1R_PARSE',kind,kind==='oddstf'?JSON.stringify({valid:p.values.filter(x=>typeof x==='number'&&x>=1).length,fixed:p.fixed,updated:p.updated}):JSON.stringify({complete:p.order.length===6}));}
    catch(e){console.log('TODA1R_PARSE',kind,e.message)}
   }
  }catch(e){console.log('TODA1R_OFFICIAL',kind,'NETWORK_ERROR',e.cause?.code||e.name);}
 }
 try{
  const response=await fetch('https://boatraceopenapi.github.io/api/v1/today.json',{signal:AbortSignal.timeout(8000)});
  console.log('TODA1R_OPEN_API_HTTP',response.status);
  if(response.ok){const j=await response.json();const x=j?.programs?.stadiums?.['2']?.races?.['1'];console.log('TODA1R_OPEN_API',JSON.stringify({date:x?.date??null,stadium:x?.stadium_number??null,race:x?.race_number??null,closed_at:x?.closed_at??null,previewComplete:x?.date==='2026-12-09'&&[1,2,3,4,5,6].every(b=>Number.isInteger(x.preview?.racers?.[b]?.course_number)),resultPresent:x?.date==='2026-12-09'&&[1,2,3,4,5,6].some(b=>x.result?.racers?.[b]?.place_number!=null)}));}
 }catch(e){console.log('TODA1R_OPEN_API','NETWORK_ERROR',e.cause?.code||e.name)}
 try{
  const response=await fetch('https://boatrace-data-proxy.gomagomatoday.workers.dev/odds?hd=20261209&jcd=02&rno=1',{signal:AbortSignal.timeout(8000)});
  console.log('TODA1R_RELAY_HTTP',response.status);
 }catch(e){console.log('TODA1R_RELAY','NETWORK_ERROR',e.cause?.code||e.name)}
}

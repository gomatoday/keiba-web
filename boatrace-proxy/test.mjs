import assert from 'node:assert/strict';
import worker,{parseOfficialOdds,parseOfficialPreview,parseOfficialResult} from './worker.mjs';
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

const fixture='<table><tr><th>着</th><th>枠</th><th>ボートレーサー</th><th>レースタイム</th></tr>'+[1,4,3,2,6,5].map((b,i)=>'<tr><td>'+(i+1)+'</td><td>'+b+'</td><td>1234 選手</td><td></td></tr>').join('')+'</table>'+
 '<table><tr><th>スタート情報</th></tr><tr><td>'+exhibition([1,3,2,4,5,6])+'</td></tr></table><table><tr><th>返還</th></tr><tr><td>&nbsp;</td></tr></table>'+
 '<table><tr><th>勝式</th><th>組番</th><th>払戻金</th><th>人気</th></tr>'+
 [['3連単','1-4-3','2,990'],['3連複','1=3=4','530'],['2連単','1-4','1,310'],['2連複','1=4','710'],['拡連複','1=4','350'],['1=3','190'],['3=4','290'],['単勝','1','160'],['複勝','1','190'],['4','400']].map(row=>'<tr>'+row.map((x,i)=>'<td>'+(i===row.length-1?'&yen;':'')+x+'</td>').join('')+'<td></td></tr>').join('')+'</table>';
const result=parseOfficialResult(fixture);
assert.equal(result.complete,true);
assert.equal(result.racers[3].course_number,2);
assert.equal(result.payouts.trifecta[0].amount,2990);
assert.equal(result.payouts.quinella_place.length,3);
assert.equal(parseOfficialResult(fixture.replace('2,990','')).complete,false);
assert.equal(parseOfficialResult(fixture.replace('&nbsp;','2')).complete,false);
assert.throws(()=>parseOfficialResult('<html>未発表</html>'));
globalThis.fetch=async url=>{called=url;return new Response(fixture,{headers:{'content-type':'text/html'}})};
const resultResponse=await worker.fetch(new Request('https://example.test/result?hd='+day+'&jcd=02&rno=1',{headers:{Origin:'https://gomatoday.github.io'}}));
assert.equal(resultResponse.status,200);assert.equal((await resultResponse.json()).complete,true);
assert.equal(called,'https://www.boatrace.jp/owpc/pc/race/raceresult?hd='+day+'&jcd=02&rno=1');
globalThis.fetch=oldFetch;
console.log('OFFICIAL_RESULT_RELAY_TEST_OK');

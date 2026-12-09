// Read-only official BOAT RACE single-win odds relay.
// No betting actions, storage, or arbitrary destinations.
const ORIGIN='https://gomatoday.github.io';
const UPSTREAM='https://www.boatrace.jp/owpc/pc/race/';
const SIX=[1,2,3,4,5,6];
const jstDate=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()).replace(/-/g,'');
function plain(html){
 return html.replace(/<!--[\s\S]*?-->/g,'').replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;|&#xA0;/gi,' ').replace(/&yen;|&#165;|&#xA5;/gi,'¥').replace(/&#(\d+);/g,(_,n)=>Number(n)<=65535?String.fromCharCode(Number(n)):'').replace(/[\s\u3000]+/g,' ').trim();
}
export function parseOfficialOdds(html){
 const visible=plain(html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,''));
 const fixed=/(?:^|\s)締切時オッズ(?:\s|$)/.test(visible);
 const updated=visible.match(/オッズ更新(?:時間|時刻)?\s*[:：]?\s*([0-2]\d:[0-5]\d)/)?.[1]||'';
 for(const table of html.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)){
  const headers=[...table[1].matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/gi)].map(x=>plain(x[1]).replace(/\s/g,''));
  if(!headers.includes('単勝オッズ'))continue;
  const found=new Map();
  for(const row of table[1].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)){
   const cells=[...row[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(x=>plain(x[1]));
   if(cells.length!==3)continue;
   const b=Number(cells[0]);if(!SIX.includes(b))continue;
   if(found.has(b))throw Error('duplicate_boat');
   found.set(b,/^\d+(?:\.\d+)?$/.test(cells[2])?Number(cells[2]):null);
  }
  if(found.size!==6)continue;
  return {values:SIX.map(b=>found.get(b)),fixed,updated};
 }
 throw Error('official_odds_table_unavailable');
}
export function parseOfficialPreview(html){
 // The six boat-image rows of the official start exhibition are ordered by course, not boat number.
 const matches=[...html.matchAll(/<span\b[^>]*class\s*=\s*["'][^"']*\btable1_boatImage1Number\b[^"']*["'][^>]*>([\s\S]*?)<\/span>/gi)];
 const order=matches.map(m=>Number(plain(m[1])));
 if(order.length!==6||[...order].sort((a,b)=>a-b).some((b,i)=>b!==i+1))throw Error('official_preview_unavailable');
 // Avoid an unannounced/default drawing: require six start exhibition timing elements.
 const times=[...html.matchAll(/<span\b[^>]*class\s*=\s*["'][^"']*\btable1_boatImage1Time\b[^"']*["'][^>]*>([\s\S]*?)<\/span>/gi)].map(m=>plain(m[1]));
 if(times.length!==6||!times.every(t=>/^(?:F\.?\s*)?(?:\d+\.\d+|\.\d+)$|^L$/.test(t)))throw Error('official_preview_unavailable');
 return {order};
}

const RESULT_BETS={'単勝':'win','複勝':'place','2連単':'exacta','2連複':'quinella','拡連複':'quinella_place','3連単':'trifecta','3連複':'trio'};
const BET_LENGTH={win:1,place:1,exacta:2,quinella:2,quinella_place:2,trifecta:3,trio:3};
const norm=s=>plain(s).normalize('NFKC').replace(/\s/g,'');
function cells(row,tag='td'){return [...row.matchAll(new RegExp('<'+tag+'\\b[^>]*>([\\s\\S]*?)<\\/'+tag+'>','gi'))].map(m=>plain(m[1]).normalize('NFKC'))}
function permutation(a){return a.length===6&&[...a].sort((a,b)=>a-b).every((x,i)=>x===i+1)}
function expectedPayouts(order){
 const [a,b,c]=order;
 const pair=(x,y)=>[x,y].sort((u,v)=>u-v).join('=');
 return {win:[String(a)],place:[String(a),String(b)],exacta:[a+'-'+b],quinella:[pair(a,b)],quinella_place:[pair(a,b),pair(a,c),pair(b,c)],trifecta:[a+'-'+b+'-'+c],trio:[[a,b,c].sort((u,v)=>u-v).join('=')]};
}
export function parseOfficialResult(html){
 const tables=[...html.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)].map(x=>x[1]);
 const racers={},payouts={};let course=[],refunds=null;
 for(const table of tables){
  const headers=cells(table,'th').map(x=>x.replace(/\s/g,''));
  const rows=[...table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map(x=>x[1]);
  if(headers.includes('着')&&headers.includes('枠')&&headers.includes('ボートレーサー')){
   for(const row of rows){
    const c=cells(row);if(c.length<3)continue;
    const b=Number(c[1]),place=Number(c[0]);if(!SIX.includes(b)||!SIX.includes(place))continue;
    if(racers[b])throw Error('official_result_duplicate_boat');
    racers[b]={entry_number:b,place_number:place,course_number:null,name:c[2].replace(/^\d{4}\s*/,'').trim()};
   }
  }
  if(headers.includes('スタート情報')){
   course=[...table.matchAll(/<span\b[^>]*class\s*=\s*["'][^"']*\btable1_boatImage1Number\b[^"']*["'][^>]*>([\s\S]*?)<\/span>/gi)].map(m=>Number(norm(m[1])));
  }
  if(headers.includes('返還')){
   const val=rows.flatMap(row=>cells(row)).join('').replace(/\s/g,'');
   if(!val||val==='なし'||val==='－'||val==='-')refunds=[];
   else if(/^[1-6]+$/.test(val))refunds=[...new Set([...val].map(Number))];
  }
  if(headers.includes('勝式')&&headers.includes('組番')&&headers.includes('払戻金')){
   let bet=null;
   for(const row of rows){
    const c=cells(row).map(x=>x.replace(/\s/g,''));if(c.length<2)continue;
    if(RESULT_BETS[c[0]])bet=RESULT_BETS[c.shift()];
    else if(c[0]==='')c.shift();
    if(!bet||c.length<2)continue;
    const combo=c[0],k=BET_LENGTH[bet];
    if(!/^[1-6](?:[-=][1-6]){0,2}$/.test(combo))continue;
    const ns=combo.split(/[-=]/).map(Number);if(ns.length!==k||new Set(ns).size!==k)continue;
    if(!/^(?:¥|￥)?[\d,]+(?:円)?$/.test(c[1]))continue;
    const amount=Number(c[1].replace(/[¥￥,円]/g,''));if(!Number.isSafeInteger(amount)||amount<=0)continue;
    const ordered=bet==='exacta'||bet==='trifecta',combination=(ordered?ns:ns.sort((a,b)=>a-b)).join(ordered?'-':'=');
    (payouts[bet]??=[]).push({combination,amount,label:null});
   }
  }
 }
 if(permutation(course))course.forEach((b,i)=>{if(racers[b])racers[b].course_number=i+1});
 if(!Object.keys(payouts).length&&!Object.keys(racers).length)throw Error('official_result_unavailable');
 const finish=Object.values(racers).sort((a,b)=>a.place_number-b.place_number).map(r=>r.entry_number);
 let complete=permutation(finish)&&permutation(Object.values(racers).map(r=>r.place_number))&&permutation(course)&&Array.isArray(refunds)&&refunds.length===0;
 if(complete){const expected=expectedPayouts(finish);complete=Object.entries(expected).every(([k,v])=>Array.isArray(payouts[k])&&payouts[k].length===v.length&&v.every(c=>payouts[k].some(q=>q.combination===c)))}
 return {racers,payouts,refunds,complete};
}
function validDate(hd){
 if(!/^\d{8}$/.test(hd)||hd<'20100101'||hd>jstDate())return false;
 const d=new Date(hd.slice(0,4)+'-'+hd.slice(4,6)+'-'+hd.slice(6,8)+'T00:00:00Z');
 return !isNaN(d)&&d.toISOString().slice(0,10).replace(/-/g,'')===hd;
}
function response(body,status=200){
 return new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Access-Control-Allow-Origin':ORIGIN,'Vary':'Origin','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}
export default {
 async fetch(request){
  const u=new URL(request.url);
  if(request.method!=='GET')return response({error:'method_not_allowed'},405);
  if(!['/odds','/preview','/result'].includes(u.pathname))return response({error:'not_found'},404);
  const origin=request.headers.get('Origin');
  if(origin&&origin!==ORIGIN)return response({error:'origin_not_allowed'},403);
  const allowed=['hd','jcd','rno'];
  if([...u.searchParams.keys()].some(k=>!allowed.includes(k))||allowed.some(k=>u.searchParams.getAll(k).length!==1))return response({error:'invalid_parameters'},400);
  const hd=u.searchParams.get('hd'),jcd=u.searchParams.get('jcd'),rno=u.searchParams.get('rno');
  if(!validDate(hd)||!/^(0[1-9]|1[0-9]|2[0-4])$/.test(jcd)||!/^(?:[1-9]|1[0-2])$/.test(rno))return response({error:'invalid_race'},400);
  const source=UPSTREAM+(u.pathname==='/odds'?'oddstf':u.pathname==='/preview'?'beforeinfo':'raceresult')+'?'+new URLSearchParams({hd,jcd,rno});
  const started=Date.now();let phase='response_headers';
  try{
   const res=await fetch(source,{method:'GET',redirect:'manual',headers:{'Accept':'text/html','Accept-Language':'ja'},signal:AbortSignal.timeout(20000)});
   if(!res.ok)return response({error:'official_http_'+res.status,phase,elapsedMs:Date.now()-started},502);
   if(!res.headers.get('content-type')?.includes('text/html'))return response({error:'official_content_type'},502);
   phase='response_body';const html=await res.text();
   phase='parse';
   if(html.length>2000000)return response({error:'official_response_too_large'},502);
   const parsed=u.pathname==='/odds'?parseOfficialOdds(html):u.pathname==='/preview'?parseOfficialPreview(html):parseOfficialResult(html);
   return response({hd,jcd,rno,source,fetchedAt:new Date().toISOString(),...parsed,elapsedMs:Date.now()-started});
  }catch(e){return response({error:e.name==='TimeoutError'?'official_timeout':['official_odds_table_unavailable','official_preview_unavailable','official_result_unavailable','official_result_duplicate_boat'].includes(e.message)?e.message:'official_fetch_or_parse_failed',phase,elapsedMs:Date.now()-started},502)}
 }
};

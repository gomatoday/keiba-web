import assert from 'node:assert/strict';
import worker,{validPath} from './worker.mjs';
const origin='https://gomatoday.github.io';
const req=(path,opts={})=>new Request('https://relay.example'+path,{headers:{Origin:origin},...opts});
for(const x of ['/calendar/202610.do','/program/20261211190101.do','/uma_shosai/2026121119010101.do','/oddsJS/2026121119010101.do','/result/2026121119010101.do'])assert(validPath(x),x);
for(const x of ['https://example.com/','//example.com/','/calendar/202611.do','/result/2026121199010101.do','/calendar/202610.do?x=1','/../calendar/202610.do','/login.do'])assert(!validPath(x),x);
let count=0;
const original=globalThis.fetch;
try{
 globalThis.fetch=async (url,opts)=>{count++;assert.equal(url,'https://www.nankankeiba.com/calendar/202610.do');assert.equal(opts.redirect,'manual');return new Response(Uint8Array.of(0x82,0xa0,0x31));};
 let r=await worker.fetch(req('/health'));assert.equal(r.status,200);assert.equal((await r.json()).ok,true);
 r=await worker.fetch(req('/page?path='+encodeURIComponent('/calendar/202610.do')));assert.equal(r.status,200);assert.equal(r.headers.get('access-control-allow-origin'),origin);assert.equal(r.headers.get('x-nankan-path'),'/calendar/202610.do');assert.deepEqual([...new Uint8Array(await r.arrayBuffer())],[0x82,0xa0,0x31]);assert.equal(count,1);
 for(const suffix of ['/page?path=https://example.com','/page?path=/login.do','/page?path=/calendar/202610.do&path=/calendar/202607.do'])assert.equal((await worker.fetch(req(suffix))).status,400);
 assert.equal((await worker.fetch(req('/page?path=/calendar/202610.do',{method:'POST'}))).status,405);
 assert.equal((await worker.fetch(req('/health',{headers:{Origin:'https://example.com'}}))).status,403);assert.equal(count,1);
 for(const status of [301,403,429,503]){globalThis.fetch=async()=>new Response(null,{status});r=await worker.fetch(req('/page?path=/calendar/202610.do'));assert.equal(r.status,502);assert.equal((await r.json()).error,'upstream_http_'+status);}
 globalThis.fetch=async()=>{throw new TypeError('network')};r=await worker.fetch(req('/page?path=/calendar/202610.do'));assert.equal((await r.json()).error,'upstream_network_error');
 console.log('NANKAN RELAY TEST PASS');
}finally{globalThis.fetch=original}

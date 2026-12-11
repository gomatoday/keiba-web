// Read-only relay for public Nankan race pages. No authentication, betting, or arbitrary URLs.
const ORIGIN="https://gomatoday.github.io";
const UPSTREAM="https://www.nankankeiba.com";
const MAX=5*1024*1024;
export function validPath(path){
 return typeof path==="string" && (/^\/calendar\/20\d{2}(?:01|04|07|10)\.do$/.test(path)||/^\/program\/20\d{6}(?:18|19|20|21)\d{4}\.do$/.test(path)||/^\/(?:uma_shosai|oddsJS|result)\/20\d{6}(?:18|19|20|21)\d{6}\.do$/.test(path));
}
const headers={"Access-Control-Allow-Origin":ORIGIN,"Vary":"Origin","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"};
const error=(code,status)=>new Response(JSON.stringify({error:code}),{status,headers:{...headers,"Content-Type":"application/json; charset=utf-8"}});
export default {async fetch(request){
 const u=new URL(request.url),origin=request.headers.get("Origin");
 if(origin&&origin!==ORIGIN)return error("origin_not_allowed",403);
 if(request.method!=="GET")return error("method_not_allowed",405);
 if(u.pathname==="/health"&&!u.search)return new Response(JSON.stringify({ok:true,version:1}),{headers:{...headers,"Content-Type":"application/json"}});
 if(u.pathname!=="/page"||[...u.searchParams.keys()].some(k=>k!=="path")||u.searchParams.getAll("path").length!==1)return error("invalid_request",400);
 const path=u.searchParams.get("path");if(!validPath(path))return error("invalid_path",400);
 try{
  const r=await fetch(UPSTREAM+path,{method:"GET",redirect:"manual",headers:{"Accept":path.startsWith("/oddsJS/")?"application/javascript, text/javascript, */*":"text/html","Accept-Language":"ja"},signal:AbortSignal.timeout(12000)});
  if(!r.ok)return error("upstream_http_"+r.status,502);
  if(Number(r.headers.get("Content-Length"))>MAX)return error("response_too_large",502);
  const reader=r.body?.getReader();if(!reader)return error("empty_response",502);
  const chunks=[];let size=0;while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX){await reader.cancel();return error("response_too_large",502)}chunks.push(value);}
  if(!size)return error("empty_response",502);
  const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
  // Retain exact source bytes (including Shift-JIS); never substitute stale odds/results.
  return new Response(bytes,{headers:{...headers,"Content-Type":"application/octet-stream","X-Nankan-Path":path,"Access-Control-Expose-Headers":"X-Nankan-Path"}});
 }catch(e){return error(e.name==="TimeoutError"||e.name==="AbortError"?"upstream_timeout":"upstream_network_error",502);}
}};

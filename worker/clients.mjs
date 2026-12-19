// Explicit, case-sensitive trusted client IDs. No wildcard or implicit fallback.
export function trustedClients(e){
 const valid=v=>typeof v==='string'&&v.length>0&&v.length<=2048&&!/[\s\x00-\x1f\x7f*]/u.test(v);
 const legacy=e.AUTH_CLIENT_ID, raw=e.AUTH_CLIENT_IDS;
 if(raw===undefined)return valid(legacy)?[legacy]:null;
 if(typeof raw!=='string'||raw.length>65536)return null;
 let ids;try{ids=JSON.parse(raw)}catch{return null}
 if(!Array.isArray(ids)||ids.length<1||ids.length>32||!ids.every(valid)||new Set(ids).size!==ids.length)return null;
 if(legacy!==undefined&&legacy!==''&&(!valid(legacy)||!ids.includes(legacy)))return null;
 return ids;
}
export function trustedClaim(p,ids){
 if(!ids)return false;
 const a=p.azp,b=p.client_id;
 if(a!==undefined&&b!==undefined&&a!==b)return false;
 return ids.includes(a===undefined?b:a);
}

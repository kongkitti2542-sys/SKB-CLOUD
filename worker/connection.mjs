import { trustedClients } from './clients.mjs';
// Pure browser helper. Requires the validated output of buildSetup.
export function buildConnection(config,selectedClient){
 const ids=trustedClients(config);if(!ids)throw Error('Invalid trusted client allowlist');
 const client=selectedClient??(config.AUTH_CLIENT_ID||ids[0]);if(!ids.includes(client))throw Error('Untrusted client selection');
 const resource=new URL(config.RESOURCE_URL),issuer=new URL(config.AUTH_ISSUER);
 if(resource.protocol!=='https:'||resource.pathname!=='/mcp'||resource.username||resource.password||resource.search||resource.hash||issuer.protocol!=='https:'||issuer.username||issuer.password||issuer.search||issuer.hash||!issuer.pathname.endsWith('/'))throw Error('Invalid connection configuration');
 // Shell quoting prevents URL characters from being interpreted by POSIX shells.
 const quote=s=>"'"+s.replace(/'/g,"'\\''")+"'";
 return {endpoint:resource.href,protected_resource_metadata:resource.origin+'/.well-known/oauth-protected-resource/mcp',issuer:config.AUTH_ISSUER,jwks_uri_required:new URL('.well-known/jwks.json',issuer).href,scopes:['skb:read','skb:write'],client_mode:'provided',trusted_client_ids:ids,chatgpt:{name:'SKB-CLOUD',url:resource.href,authentication:'OAuth',client_id:client},codex:{client_id:client,add:'codex mcp add skb-cloud --url '+quote(resource.href),login:'codex mcp login skb-cloud',note:'Use only if the OAuth client identity matches the selected trusted client ID. Automatic registration may not match.'},qualification:'format_only'};
}

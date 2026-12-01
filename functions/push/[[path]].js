// Y Axis Tuition push relay (Cloudflare Pages Function, free). Needs KV binding SUBS and secret VAPID_JWK.
const PROJECT='yaxis-tuition-ac94f',OWNER='8056564791',VAPID_PUB='BOHrKZ9DJOxjtE8g1EG5eZy4BghFxwnRlDe3f1D55gEgZngPjK2XUdNIMAaN4vYDsWdKiwTDG05oL_jhY4xEt4o';
const ORIGINS=['https://yaxistuition.com','https://www.yaxistuition.com','https://yaxis-tuition-website.pages.dev'];
const enc=new TextEncoder();
const b64u=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const unb64u=s=>{s=s.replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';return Uint8Array.from(atob(s),c=>c.charCodeAt(0))};
const cat=(...a)=>{const n=a.reduce((x,y)=>x+y.length,0),o=new Uint8Array(n);let i=0;for(const y of a){o.set(y,i);i+=y.length}return o};
let JWKS=null,JWKT=0;
async function verifyToken(tok){
  const [h,p,s]=(tok||'').split('.');if(!s)throw new Error('bad token');
  const hd=JSON.parse(new TextDecoder().decode(unb64u(h))),pl=JSON.parse(new TextDecoder().decode(unb64u(p)));
  if(!JWKS||Date.now()-JWKT>3600000){const r=await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com');JWKS=(await r.json()).keys;JWKT=Date.now()}
  const jw=JWKS.find(k=>k.kid===hd.kid);if(!jw)throw new Error('no key');
  const key=await crypto.subtle.importKey('jwk',jw,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
  const ok=await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,unb64u(s),enc.encode(h+'.'+p));
  const now=Date.now()/1000;
  if(!ok||pl.aud!==PROJECT||pl.iss!=='https://securetoken.google.com/'+PROJECT||pl.exp<now||!pl.sub)throw new Error('invalid token');
  return pl;
}
const phoneOf=pl=>{const m=(pl.email||'').match(/^(\d{10})/);return m?m[1]:''};
async function roleOf(tok,uid){
  const r=await fetch('https://firestore.googleapis.com/v1/projects/'+PROJECT+'/databases/(default)/documents/users/'+uid,{headers:{Authorization:'Bearer '+tok}});
  if(!r.ok)return '';const j=await r.json();return (j.fields&&j.fields.role&&j.fields.role.stringValue)||'';
}
async function hkdf(salt,ikm,info,len){
  const k=await crypto.subtle.importKey('raw',ikm,'HKDF',false,['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt,info},k,len*8));
}
async function encryptPayload(sub,payload){
  const ua=unb64u(sub.keys.p256dh),auth=unb64u(sub.keys.auth);
  const eph=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
  const asPub=new Uint8Array(await crypto.subtle.exportKey('raw',eph.publicKey));
  const uaKey=await crypto.subtle.importKey('raw',ua,{name:'ECDH',namedCurve:'P-256'},false,[]);
  const ecdh=new Uint8Array(await crypto.subtle.deriveBits({name:'ECDH',public:uaKey},eph.privateKey,256));
  const prk=await hkdf(auth,ecdh,cat(enc.encode('WebPush: info\0'),ua,asPub),32);
  const salt=crypto.getRandomValues(new Uint8Array(16));
  const cek=await hkdf(salt,prk,enc.encode('Content-Encoding: aes128gcm\0'),16);
  const nonce=await hkdf(salt,prk,enc.encode('Content-Encoding: nonce\0'),12);
  const ck=await crypto.subtle.importKey('raw',cek,'AES-GCM',false,['encrypt']);
  const ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv:nonce},ck,cat(payload,new Uint8Array([2]))));
  const rs=new Uint8Array([0,0,0x10,0]);
  return cat(salt,rs,new Uint8Array([65]),asPub,ct);
}
async function vapidHeader(endpoint,VAPID_JWK){
  const aud=new URL(endpoint).origin;
  const h=b64u(enc.encode(JSON.stringify({typ:'JWT',alg:'ES256'}))),c=b64u(enc.encode(JSON.stringify({aud,exp:Math.floor(Date.now()/1000)+43200,sub:'mailto:yaxistuitioncentre@gmail.com'})));
  const key=await crypto.subtle.importKey('jwk',VAPID_JWK,{name:'ECDSA',namedCurve:'P-256'},false,['sign']);
  const sig=new Uint8Array(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,enc.encode(h+'.'+c)));
  return 'vapid t='+h+'.'+c+'.'+b64u(sig)+', k='+VAPID_PUB;
}
async function sendOne(sub,msg,jwk){
  const body=await encryptPayload(sub,enc.encode(JSON.stringify(msg)));
  return fetch(sub.endpoint,{method:'POST',headers:{Authorization:await vapidHeader(sub.endpoint,jwk),'Content-Encoding':'aes128gcm','Content-Type':'application/octet-stream',TTL:'86400',Urgency:'high'},body});
}
const cors=o=>({'Access-Control-Allow-Origin':ORIGINS.includes(o)?o:ORIGINS[0],'Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Methods':'POST,OPTIONS','Vary':'Origin'});
export async function onRequest(ctx){
  const req=ctx.request,env=ctx.env,JWK=env.VAPID_JWK?JSON.parse(env.VAPID_JWK):null;
    const o=req.headers.get('Origin')||'',H=cors(o),J=(x,s=200)=>new Response(JSON.stringify(x),{status:s,headers:{...H,'Content-Type':'application/json'}});
    if(req.method==='OPTIONS')return new Response(null,{headers:H});
    if(req.method!=='POST')return J({ok:true,service:'yaxis-push'});
    if(!ORIGINS.includes(o))return J({error:'origin'},403);
    if(new URL(req.url).pathname.endsWith('/apply')){try{const now=Date.now(),last=Number(await env.SUBS.get('rl:apply')||0);if(now-last<15000)return J({ok:true,skipped:1});await env.SUBS.put('rl:apply',String(now));let list=[];try{list=JSON.parse(await env.SUBS.get('s:'+OWNER)||'[]')}catch(e){}const msg={title:'Y Axis – புதிய வேலை விண்ணப்பம்',body:'ஒரு ஆசிரியர் விண்ணப்பம் அனுப்பியுள்ளார். Applications பகுதியில் பார்க்கவும்.',url:'/app/'};let sent=0;for(const s of list){try{const r=await sendOne(s,msg,JWK);if(r.ok)sent++}catch(e){}}return J({ok:true,sent})}catch(e){return J({ok:true})}}
    try{
      const url=new URL(req.url),b=await req.json(),pl=await verifyToken(b.token),me=phoneOf(pl);
      if(!me)return J({error:'phone'},401);
      if(url.pathname.endsWith('/sub')){
        const s=b.sub;if(!s||!s.endpoint||!s.keys)return J({error:'sub'},400);
        let list=[];try{list=JSON.parse(await env.SUBS.get('s:'+me)||'[]')}catch(e){}
        list=list.filter(x=>x.endpoint!==s.endpoint);list.unshift({endpoint:s.endpoint,keys:s.keys});list=list.slice(0,5);
        await env.SUBS.put('s:'+me,JSON.stringify(list));return J({ok:true});
      }
      if(url.pathname.endsWith('/send')){
        const to=[...new Set((b.to||[]).map(String).filter(x=>/^\d{10}$/.test(x)))].slice(0,150);
        if(!(to.length===1&&to[0]===me)){const role=await roleOf(b.token,pl.sub);if(role!=='owner'&&role!=='teacher')return J({error:'role'},403)}
        const msg={title:String(b.title||'Y Axis Tuition').slice(0,80),body:String(b.body||'').slice(0,200),url:'/app/'};
        let sent=0,failed=0;
        await Promise.all(to.map(async ph=>{
          let list=[];try{list=JSON.parse(await env.SUBS.get('s:'+ph)||'[]')}catch(e){}
          if(!list.length)return;const keep=[];
          for(const s of list){try{const r=await sendOne(s,msg,JWK);if(r.status===404||r.status===410){}else{keep.push(s);if(r.ok)sent++;else failed++}}catch(e){keep.push(s);failed++}}
          if(keep.length!==list.length)await env.SUBS.put('s:'+ph,JSON.stringify(keep));
        }));
        return J({ok:true,sent,failed});
      }
      return J({error:'path'},404);
    }catch(e){return J({error:String(e&&e.message||e)},401)}
  }

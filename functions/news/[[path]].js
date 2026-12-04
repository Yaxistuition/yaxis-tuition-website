// Y Axis Tuition education-news relay (Cloudflare Pages Function, free). Official sources only.
const SRC=[{id:'cbse',name:'CBSE',url:'https://www.cbse.gov.in/cbsenew/cbse.html'}];
const dec=s=>s.replace(/&amp;/g,'&').replace(/&#39;|&apos;/g,"'").replace(/&quot;/g,'"').replace(/&nbsp;/g,' ').replace(/&lt;/g,'<').replace(/&gt;/g,'>');
async function cbse(s){
  const r=await fetch(s.url,{headers:{'User-Agent':'Mozilla/5.0 (compatible; YAxisNews/1.0)'},cf:{cacheTtl:1800,cacheEverything:true}});
  if(!r.ok)throw new Error('http '+r.status);
  const h=await r.text();const a=h.indexOf('Latest @ CBSE');if(a<0)throw new Error('layout changed');
  const seg=h.slice(a,a+60000),out=[];
  const re=/<li[^>]*>\s*<a href="([^"]+)"[^>]*>(?:<i[^>]*><\/i>)?([\s\S]*?)<\/a>\s*(\d{2})\/(\d{2})\/(\d{4})/g;let m;
  while((m=re.exec(seg))&&out.length<30){
    const t=dec(m[2].replace(/<[^>]+>/g,'')).replace(/\s+/g,' ').trim().replace(/\s*\(\d+(\.\d+)?\s*[KM]B\)\s*$/i,'');
    let u;try{u=new URL(m[1].trim(),s.url).href}catch(e){continue}
    if(!/^https:\/\/(www\.)?cbse\.gov\.in\//.test(u))continue;
    out.push({src:s.id,srcName:s.name,title:t,url:u,date:m[5]+'-'+m[4]+'-'+m[3]});
  }
  return out;
}
export async function onRequest(){
  const hd={'Content-Type':'application/json; charset=utf-8','Access-Control-Allow-Origin':'*','Cache-Control':'public, max-age=900'};
  const items=[],errs=[];
  for(const s of SRC){try{items.push(...await cbse(s))}catch(e){errs.push(s.id+': '+e.message)}}
  items.sort((x,y)=>y.date.localeCompare(x.date));
  return new Response(JSON.stringify({ok:items.length>0,items,errs,at:new Date().toISOString()}),{headers:hd});
}

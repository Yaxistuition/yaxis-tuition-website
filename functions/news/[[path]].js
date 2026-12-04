// Y Axis Tuition education-news relay (Cloudflare Pages Function, free).
// Official: CBSE circulars. Press: Tamil Nadu education headlines via Google News RSS, ONLY from an allow-list of known newspapers. Titles + links only.
const SRC=[{id:'cbse',name:'CBSE',url:'https://www.cbse.gov.in/cbsenew/cbse.html'}];
const PRESS_OK=['thehindu.com','dtnext.in','dinamalar.com','newindianexpress.com','timesofindia.indiatimes.com','indianexpress.com','hindustantimes.com','dinamani.com','dailythanthi.com','hindutamil.in'];
const QS=['Tamil Nadu school education','Tamil Nadu SSLC HSC public exam','Tamil Nadu Samacheer textbook syllabus'];
const UA={'User-Agent':'Mozilla/5.0 (compatible; YAxisNews/1.0)'};
const dec=s=>s.replace(/&amp;/g,'&').replace(/&#39;|&apos;/g,"'").replace(/&quot;/g,'"').replace(/&nbsp;/g,' ').replace(/&lt;/g,'<').replace(/&gt;/g,'>');
async function cbse(s){
  const r=await fetch(s.url,{headers:UA,cf:{cacheTtl:1800,cacheEverything:true}});
  if(!r.ok)throw new Error('http '+r.status);
  const h=await r.text();const a=h.indexOf('Latest @ CBSE');if(a<0)throw new Error('layout changed');
  const seg=h.slice(a,a+60000),out=[];
  const re=/<li[^>]*>\s*<a href="([^"]+)"[^>]*>(?:<i[^>]*><\/i>)?([\s\S]*?)<\/a>\s*(\d{2})\/(\d{2})\/(\d{4})/g;let m;
  while((m=re.exec(seg))&&out.length<30){
    const t=dec(m[2].replace(/<[^>]+>/g,'')).replace(/\s+/g,' ').trim().replace(/\s*\(\d+(\.\d+)?\s*[KM]B\)\s*$/i,'');
    let u;try{u=new URL(m[1].trim(),s.url).href}catch(e){continue}
    if(!/^https:\/\/(www\.)?cbse\.gov\.in\//.test(u))continue;
    out.push({src:s.id,kind:'official',srcName:s.name,title:t,url:u,date:m[5]+'-'+m[4]+'-'+m[3]});
  }
  return out;
}
async function press(){
  const out=[],seen=new Set();
  for(const q of QS){
    const u='https://news.google.com/rss/search?q='+encodeURIComponent(q+' when:30d')+'&hl=en-IN&gl=IN&ceid=IN:en';
    const r=await fetch(u,{headers:UA,cf:{cacheTtl:1800,cacheEverything:true}});
    if(!r.ok)throw new Error('http '+r.status);
    const x=await r.text();
    for(const it of x.split('<item>').slice(1)){
      const g=t=>{const m=it.match(new RegExp('<'+t+'>([\\s\\S]*?)</'+t+'>'));return m?m[1].replace(/^\s*<!\[CDATA\[|\]\]>\s*$/g,'').trim():''};
      const sm=it.match(/<source url="([^"]+)"[^>]*>([\s\S]*?)<\/source>/);if(!sm)continue;
      let host='';try{host=new URL(sm[1]).hostname.replace(/^www\./,'')}catch(e){continue}
      if(!PRESS_OK.some(d=>host===d||host.endsWith('.'+d)))continue;
      const name=dec(sm[2]).trim();let title=dec(g('title')).replace(/\s+/g,' ').trim();
      if(title.endsWith(' - '+name))title=title.slice(0,-(name.length+3)).trim();
      const link=g('link');if(!/^https:\/\/news\.google\.com\//.test(link))continue;
      const d=new Date(g('pubDate'));if(isNaN(d))continue;
      const key=title.toLowerCase().slice(0,80);if(seen.has(key))continue;seen.add(key);
      out.push({src:'press',kind:'press',srcName:name,title:dec(title),url:link,date:d.toISOString().slice(0,10)});
    }
  }
  return out;
}
export async function onRequest(){
  const hd={'Content-Type':'application/json; charset=utf-8','Access-Control-Allow-Origin':'*','Cache-Control':'public, max-age=900'};
  const items=[],errs=[];
  for(const s of SRC){try{items.push(...await cbse(s))}catch(e){errs.push(s.id+': '+e.message)}}
  try{items.push(...(await press()).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,25))}catch(e){errs.push('press: '+e.message)}
  items.sort((x,y)=>y.date.localeCompare(x.date));
  return new Response(JSON.stringify({ok:items.length>0,items,errs,at:new Date().toISOString()}),{headers:hd});
}

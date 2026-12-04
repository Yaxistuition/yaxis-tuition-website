// Y Axis Tuition education-news relay (Cloudflare Pages Function, free).
// official = CBSE site; news = Google News RSS filtered to an allow-list of known publishers (titles + links only).
const OFFICIAL=[{id:'cbse',name:'CBSE',url:'https://www.cbse.gov.in/cbsenew/cbse.html'}];
const QEN=['Tamil Nadu school education','Tamil Nadu SSLC HSC board exam','Samacheer Kalvi textbook Tamil Nadu','Tamil Nadu school education department circular'];
const QTA=['தமிழ்நாடு பள்ளிக் கல்வித் துறை','தமிழ்நாடு பொதுத் தேர்வு'];
const OKPUB=['the hindu','dt next','dinamalar','indian express','times of india','hindustan times','dinamani','hindu tamil','dinakaran','daily thanthi'];
const UA={'User-Agent':'Mozilla/5.0 (compatible; YAxisNews/1.0)'};
const dec=s=>s.replace(/<!\[CDATA\[|\]\]>/g,'').replace(/&amp;/g,'&').replace(/&#39;|&apos;/g,"'").replace(/&quot;/g,'"').replace(/&nbsp;/g,' ').replace(/&lt;/g,'<').replace(/&gt;/g,'>');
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
    out.push({kind:'official',src:s.id,srcName:s.name,title:t,url:u,date:m[5]+'-'+m[4]+'-'+m[3]});
  }
  return out;
}
async function gnews(q,ta){
  const url='https://news.google.com/rss/search?q='+encodeURIComponent(q+' when:14d')+(ta?'&hl=ta&gl=IN&ceid=IN:ta':'&hl=en-IN&gl=IN&ceid=IN:en');
  const r=await fetch(url,{headers:UA,cf:{cacheTtl:1800,cacheEverything:true}});
  if(!r.ok)throw new Error('gn http '+r.status);
  const x=await r.text(),out=[],re=/<item>([\s\S]*?)<\/item>/g;let m;
  while((m=re.exec(x))&&out.length<20){
    const b=m[1],g=t=>{const k=b.match(new RegExp('<'+t+'[^>]*>([\\s\\S]*?)</'+t+'>'));return k?dec(k[1]).trim():''};
    let title=g('title'),pub=g('source'),link=g('link');const d=new Date(g('pubDate'));
    if(!title||!link||isNaN(d))continue;
    if(pub&&title.endsWith(' - '+pub))title=title.slice(0,-(pub.length+3)).trim();
    const pl=pub.toLowerCase();if(!OKPUB.some(p=>pl.includes(p)))continue;
    if(!/^https:\/\/news\.google\.com\//.test(link))continue;
    out.push({kind:'news',src:'gn',srcName:pub,title,url:link,date:d.toISOString().slice(0,10)});
  }
  return out;
}
export async function onRequest(){
  const hd={'Content-Type':'application/json; charset=utf-8','Access-Control-Allow-Origin':'*','Cache-Control':'public, max-age=900'};
  const items=[],errs=[];
  for(const s of OFFICIAL){try{items.push(...await cbse(s))}catch(e){errs.push(s.id+': '+e.message)}}
  const jobs=QEN.map(q=>gnews(q,false)).concat(QTA.map(q=>gnews(q,true)));
  const res=await Promise.allSettled(jobs);
  const seen=new Set(),news=[];
  res.forEach(r=>{if(r.status==='fulfilled')r.value.forEach(i=>{const k=i.title.toLowerCase().replace(/[^a-z0-9஀-௿]+/g,'').slice(0,60);if(!seen.has(k)){seen.add(k);news.push(i)}});else errs.push('gn: '+r.reason.message)});
  news.sort((a,b)=>b.date.localeCompare(a.date));
  items.push(...news.slice(0,25));
  items.sort((x,y)=>y.date.localeCompare(x.date));
  return new Response(JSON.stringify({ok:items.length>0,items,errs,at:new Date().toISOString()}),{headers:hd});
}

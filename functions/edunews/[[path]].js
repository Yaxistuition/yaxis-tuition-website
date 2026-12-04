// Y Axis Tuition education-news relay (Cloudflare Pages Function, free).
// official = CBSE website; news = The Hindu RSS (Education + Tamil Nadu feeds). Titles + links only, nothing copied.
const OFFICIAL=[{id:'cbse',name:'CBSE',url:'https://www.cbse.gov.in/cbsenew/cbse.html'}];
const FEEDS=[
 {name:'The Hindu',url:'https://www.thehindu.com/education/feeder/default.rss',host:'https://www.thehindu.com/',all:true,max:15},
 {name:'The Hindu',url:'https://www.thehindu.com/news/national/tamil-nadu/feeder/default.rss',host:'https://www.thehindu.com/',all:false,max:15}
];
const EDU=/school|student|exam|education|board|textbook|teacher|sslc|hsc|college|universit|neet|tnpsc|syllabus|curriculum|samacheer|scholarship/i;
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
    out.push({kind:'official',src:'cbse',srcName:s.name,title:t,url:u,date:m[5]+'-'+m[4]+'-'+m[3]});
  }
  return out;
}
async function rss(f){
  const r=await fetch(f.url,{headers:UA,cf:{cacheTtl:1800,cacheEverything:true}});
  if(!r.ok)throw new Error(f.url.split('/').slice(-3,-1).join('/')+' http '+r.status);
  const x=await r.text(),out=[],re=/<item>([\s\S]*?)<\/item>/g;let m;
  while((m=re.exec(x))&&out.length<f.max){
    const b=m[1],g=t=>{const k=b.match(new RegExp('<'+t+'[^>]*>([\\s\\S]*?)</'+t+'>'));return k?dec(k[1]).trim():''};
    const title=g('title'),link=g('link'),d=new Date(g('pubDate'));
    if(!title||!link||isNaN(d))continue;
    if(link.indexOf(f.host)!==0)continue;
    if(!f.all&&!EDU.test(title))continue;
    out.push({kind:'news',src:'hindu',srcName:f.name,title,url:link,date:d.toISOString().slice(0,10)});
  }
  return out;
}
export async function onRequest(){
  const hd={'Content-Type':'application/json; charset=utf-8','Access-Control-Allow-Origin':'*','Cache-Control':'public, max-age=900'};
  const items=[],errs=[];
  for(const s of OFFICIAL){try{items.push(...await cbse(s))}catch(e){errs.push(s.id+': '+e.message)}}
  const res=await Promise.allSettled(FEEDS.map(rss));
  const seen=new Set(),news=[];
  res.forEach(r=>{if(r.status==='fulfilled')r.value.forEach(i=>{const k=i.url;if(!seen.has(k)){seen.add(k);news.push(i)}});else errs.push('news: '+r.reason.message)});
  news.sort((a,b)=>b.date.localeCompare(a.date));
  items.push(...news.slice(0,25));
  items.sort((x,y)=>y.date.localeCompare(x.date));
  return new Response(JSON.stringify({ok:items.length>0,items,errs,at:new Date().toISOString()}),{headers:hd});
}

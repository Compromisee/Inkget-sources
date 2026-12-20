'use strict';
// Publicly accessible gallery pages only; no account, paywall, or challenge bypass.
const cheerio=require('cheerio');
const {fetchText}=require('../http');
const createPaged=require('./source-pages');
const tagSnapshot=require('./hentaifox-tags');
const BASE='https://hentaifox.com',ID='hentaifox',headers={Referer:BASE+'/'};
const fetch=u=>fetchText(u,{headers});
function safeUrl(value){const u=new URL(value,BASE);if(u.protocol!=='https:'||!(u.hostname==='hentaifox.com'||/^i\d*\.(?:hentaifox|hentaifoxcd)\.com$/.test(u.hostname)))throw Error('Invalid HentaiFox URL.');return u.href;}
function gallery(id){id=String(id||'');if(!/^\d+$/.test(id))throw Error('Invalid gallery ID.');return `${BASE}/gallery/${id}/`}
function parseInput(value=''){try{let u=new URL(value);if(u.protocol!=='https:'||u.hostname!=='hentaifox.com')return null;let m=u.pathname.match(/^\/(gallery|g)\/(\d+)(?:\/\d+)?\/?$/);if(!m)return null;return{source:ID,type:m[1]==='g'?'chapter':'series',id:m[2],titleId:m[2],url:gallery(m[2])}}catch{return null}}
function language(value){let v=String(value||'any').toLowerCase();return ({en:'english',ja:'japanese',japanese:'japanese',zh:'chinese',chinese:'chinese',all:'any'})[v]||(['english','any','french','spanish','korean'].includes(v)?v:'any')}
// Local directory snapshot: no catalogue-wide network crawl before a search.
const vocabulary=tagSnapshot.map(([name,slug,count])=>({name,slug,count}));
const tagLookup=new Map();
for(const entry of vocabulary) { tagLookup.set(entry.name.toLowerCase(),entry); tagLookup.set(entry.slug.toLowerCase(),entry); }
async function tags(){return vocabulary}
function lookupTag(value){
 const text=String(value||'').trim().toLowerCase();
 const known=tagLookup.get(text); if(known)return known;
 // New tags may not be present in the snapshot; the site's tag index is the
 // authority, not this spelling heuristic. Never silently drop selected tags.
 const slug=text.replace(/\s+/g,'-');
 if(!slug || slug.length>200 || !/^[\p{L}\p{N}_-]+$/u.test(slug)) throw Error('Unknown HentaiFox tag.');
 return {name:text,slug};
}
const details=new Map(), detailPending=new Map();
async function fetchDetail(id){id=String(id||'');let hit=details.get(id);if(hit&&Date.now()-hit.at<600000)return hit.value;const $=cheerio.load(await fetch(gallery(id))),title=$('h1').first().text().trim(),cover=$('.cover img').first().attr('src'),langs=$('a[href^="/language/"]').toArray().map(e=>($(e).attr('href').split('/')[2]||'').toLowerCase()),labels=$('ul.tags a[href^="/tag/"]').toArray().map(e=>({slug:decodeURIComponent($(e).attr('href').split('/')[2]),name:$(e).clone().children().remove().end().text().trim()}));let count=Number(($('.i_text.pages').toArray().map(e=>$(e).text()).find(x=>/Pages:/i.test(x))||'').match(/\d+/)?.[0]||0);if(!title||!count)throw Error('HentaiFox gallery unavailable.');let value={id,title,cover:cover?safeUrl(cover):null,langs,labels,count};details.set(id,{at:Date.now(),value});if(details.size>250)details.delete(details.keys().next().value);return value;}
async function detail(id){
 id=String(id||'');
 if(detailPending.has(id))return detailPending.get(id);
 const pending=fetchDetail(id); detailPending.set(id,pending);
 try{return await pending}finally{if(detailPending.get(id)===pending)detailPending.delete(id)}
}
async function fetchPage(query='',options={}){
 const page=Math.max(1,Number(options.page)||1),lang=language(options.language),wanted=Array.isArray(options.tags)?options.tags:[];
 const selected=wanted.map(lookupTag), tagPage=!query && selected.length>0;
 if(tagPage && selected.length>1) selected.sort((a,b)=>(a.count||Infinity)-(b.count||Infinity));
 let path;
 if(query) path=`/search/?q=${encodeURIComponent(query)}&page=${page}`;
 else if(tagPage) path=`/tag/${encodeURIComponent(selected[0].slug)}/${page>1?`pag/${page}/`:''}`;
 else if(lang!=='any') path=`/language/${encodeURIComponent(lang)}/${page>1?`pag/${page}/`:''}`;
 else path=page>1?`/pag/${page}/`:'/';
 const $=cheerio.load(await fetch(BASE+path));
 const cards=$('.thumb').toArray().map(e=>{const card=$(e),a=card.find('h2.g_title a[href^="/gallery/"]').first(),m=(a.attr('href')||'').match(/^\/gallery\/(\d+)\//);return m?{id:m[1],title:a.text().trim(),cover:card.find('img[data-src]').first().attr('data-src')}:null}).filter(Boolean);
 const hasMore=$('.pagination a').toArray().some(e=>$(e).text().trim()==='Next' && !$(e).parent().hasClass('disabled'));
 const cardResult=c=>({source:ID,id:c.id,title:c.title,url:gallery(c.id),coverUrl:c.cover?safeUrl(c.cover):null,tags:tagPage?[selected[0].name]:[],authors:[]});
 // An index guarantees its first tag, and a language index guarantees its
 // language. Only fetch detail pages for constraints not guaranteed by the URL.
 const required=tagPage?selected.slice(1):selected;
 const needLanguage=lang!=='any' && (Boolean(query)||tagPage);
 if(!required.length&&!needLanguage)return{items:cards.map(cardResult),hasMore};
 let found=Array(cards.length),next=0;
 await Promise.all(Array.from({length:Math.min(8,cards.length)},async()=>{for(;;){let i=next++;if(i>=cards.length)return;const d=await detail(cards[i].id);if((!needLanguage||d.langs.includes(lang))&&required.every(t=>d.labels.some(x=>x.slug===t.slug)))found[i]={source:ID,id:d.id,title:d.title,url:gallery(d.id),coverUrl:d.cover||cardResult(cards[i]).coverUrl,tags:d.labels.map(x=>x.name),authors:[]}}}));
 return{items:found.filter(Boolean),hasMore};
}
const searchPage=createPaged(fetchPage,{maxFetchPages:(q,opts)=> (opts.tags?.length>1 || (q && opts.tags?.length) || (opts.language && opts.language!=='any' && (q || opts.tags?.length))) ? 1 : 5});
const search=(q,o)=>searchPage(q,o).then(x=>x.items);
async function getSeries(ref){const d=await detail(String(ref.id||''));const chapter={source:ID,id:d.id,titleId:d.id,name:'Gallery',number:1,url:gallery(d.id)};return{source:ID,id:d.id,title:d.title,url:gallery(d.id),coverUrl:d.cover,tags:d.labels.map(x=>x.name),authors:[],chapters:[chapter],chapterCount:1,latestChapter:chapter};}
async function resolveChapter(ref){return {source:ID,id:String(ref.titleId||ref.id),url:gallery(ref.titleId||ref.id)}}
async function getChapterImages(ref){
 const id=String(ref.titleId||ref.id||''),d=await detail(id);if(d.count>2000)throw Error('Gallery is too large to load safely.');
 const reader=await fetch(`${BASE}/g/${id}/1/`),$=cheerio.load(reader),first=$('#gimg').attr('data-src')||$('#gimg').attr('src');
 const match=reader.match(/var\s+g_th\s*=\s*\$\.parseJSON\('([^']+)'\)/);if(!first||!match)throw Error('HentaiFox page manifest unavailable.');
 let manifest;try{manifest=JSON.parse(match[1])}catch{throw Error('Invalid HentaiFox page manifest.')}
 const firstUrl=new URL(safeUrl(first)),dir=$('#image_dir').val(),galleryId=$('#gallery_id').val();if(!/^\d+$/.test(String(dir))||!/^\d+$/.test(String(galleryId)))throw Error('Invalid HentaiFox image path.');
 const ext={j:'jpg',p:'png',b:'bmp',g:'gif',w:'webp'},images=[];for(let n=1;n<=d.count;n++){const code=String(manifest[n]||'').split(',')[0];if(!ext[code])throw Error(`Page ${n} is unavailable.`);images.push(safeUrl(`${firstUrl.origin}/${dir}/${galleryId}/${n}.${ext[code]}`));}return {images,referer:gallery(id)};
}
module.exports={id:ID,label:'HentaiFox',short:'HF',homepage:BASE,hosts:['hentaifox.com'],hasTags:true,exactTags:true,tagVocabularyComplete:false,tags,parseInput,search,searchPage,getSeries,getChapterImages,resolveChapter,trending:({limit}={})=>search('',{limit}),recommendations:({limit}={})=>search('',{limit})};

// Optional bulk capabilities are supplied by the repository, not the app.
module.exports.bulk=require('./bulk-support').capability(module.exports.id);

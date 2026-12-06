'use strict';
// Only public gallery pages. Tags are intersected using gallery metadata.
const cheerio=require('cheerio');
const {fetchText}=require('../http');
const paged=require('./source-pages');
const tagSnapshot=require('./hentaienvy-tags');
const BASE='https://hentaienvy.com',ID='hentaienvy';
const fetch=u=>fetchText(u,{headers:{Referer:BASE+'/'}});
function url(v){let u=new URL(v,BASE);if(u.protocol!=='https:'||!(u.hostname==='hentaienvy.com'||/^m\d+\.hentaienvy\.com$/.test(u.hostname)))throw Error('Invalid HentaiEnvy URL');return u.href}
function gallery(id){if(!/^\d+$/.test(String(id)))throw Error('Invalid gallery ID');return `${BASE}/gallery/${id}/`}
function parseInput(input){try{const u=new URL(input);if(u.protocol!=='https:'||u.hostname!=='hentaienvy.com')return null;let m=u.pathname.match(/^\/(gallery|g)\/(\d+)(?:\/\d+)?\/?$/);return m?{source:ID,type:m[1]==='g'?'chapter':'series',id:m[2],titleId:m[2],url:gallery(m[2])}:null}catch{return null}}
function lang(v){v=String(v||'any').toLowerCase();return ({en:'english',ja:'japanese',zh:'chinese',all:'any'})[v]||(['english','any','japanese','chinese','french','spanish','korean'].includes(v)?v:'any')}
// A complete directory snapshot avoids 113 requests before the tag menu or a
// search can open. The snapshot is periodically refreshed with the source.
const vocabulary=tagSnapshot.map(([name,slug,count])=>({name,slug,count}));
const vocabularyLookup=new Map();
for(const tag of vocabulary){vocabularyLookup.set(tag.name.toLowerCase(),tag);vocabularyLookup.set(tag.slug.toLowerCase(),tag)}
async function tags(){return vocabulary}

const cache=new Map();
async function detail(id){id=String(id);let cached=cache.get(id);if(cached&&Date.now()-cached.at<600000)return cached.value;const $=cheerio.load(await fetch(gallery(id))),title=$('#gallery-title').text().trim(),cover=$('img[src*="/cover."]').first().attr('src'),count=Number($('#js-thumbs-grid').attr('data-total-pages')),langs=$('a[href^="/language/"]').toArray().map(e=>($(e).attr('href').split('/')[2]||'').toLowerCase()),labels=$('a[href^="/tag/"]').toArray().map(e=>({slug:decodeURIComponent($(e).attr('href').split('/')[2]),name:$(e).find('.hnv-gallery-tag__name').first().text().trim()||$(e).clone().children().remove().end().text().trim()||$(e).attr('href').split('/')[2].replace(/-/g,' ')}));if(!title||!count)throw Error('Gallery unavailable');let value={id,title,cover:cover?url(cover):null,count,langs,labels};cache.set(id,{at:Date.now(),value});if(cache.size>250)cache.delete(cache.keys().next().value);return value}
async function fetchPage(query='',opts={}) {
 const page=Math.max(1,Number(opts.page)||1),language=lang(opts.language),wanted=Array.isArray(opts.tags)?opts.tags:[];
 const selected=wanted.map(t=>vocabularyLookup.get(String(t).toLowerCase()));
 if(selected.some(x=>!x))throw Error('Unknown HentaiEnvy tag');
 // A tag page itself guarantees the first selected tag. The language is already
 // printed on each card, so neither case needs a request per gallery.
 const tagPage=!query && selected.length>0;
 const ordered=tagPage?[...selected].sort((a,b)=>(a.count||Infinity)-(b.count||Infinity)):selected;
 const path=query?`/search/?key=${encodeURIComponent(query)}&page=${page}`:tagPage?`/tag/${encodeURIComponent(ordered[0].slug)}/?page=${page}`:language!=='any'?`/language/${encodeURIComponent(language)}/?page=${page}`:`/?page=${page}`;
 const $=cheerio.load(await fetch(BASE+path));
 const cards=$('article.hnv-gallery-card').toArray().map(e=>{
  const card=$(e),a=card.find('h2 a[href^="/gallery/"]').first(),m=(a.attr('href')||'').match(/^\/gallery\/(\d+)\//);
  const languageHref=card.find('a[href^="/language/"]').first().attr('href')||'';
  return m?{id:m[1],title:a.text().trim(),cover:card.find('img[src*="hentaienvy.com"]').first().attr('src'),language:languageHref.split('/')[2]?.toLowerCase()||''}:null;
 }).filter(Boolean);
 const hasMore=Boolean($('a[rel="next"][href*="page="]').length) || $('a[href*="page="]').toArray().some(e=>/^Next/i.test($(e).text().trim()));
 const candidates=cards.filter(c=>language==='any'||c.language===language);
 const required=tagPage?ordered.slice(1):selected;
 const cardResult=c=>({source:ID,id:c.id,title:c.title,url:gallery(c.id),coverUrl:c.cover?url(c.cover):null,tags:tagPage?[ordered[0].name]:[],authors:[]});
 if(!required.length)return {items:candidates.map(cardResult),hasMore};
 // Multi-tag AND and query+tag searches still require gallery metadata; fail a
 // page explicitly on request errors rather than silently losing matches.
 const out=Array(candidates.length);let next=0;
 await Promise.all(Array.from({length:Math.min(6,candidates.length)},async()=>{for(;;){const i=next++;if(i>=candidates.length)return;const d=await detail(candidates[i].id);if(required.every(t=>d.labels.some(x=>x.slug===t.slug)))out[i]={source:ID,id:d.id,title:d.title,url:gallery(d.id),coverUrl:d.cover||cardResult(candidates[i]).coverUrl,tags:d.labels.map(x=>x.name),authors:[]}}}));
 return {items:out.filter(Boolean),hasMore};
}
const searchPage=paged(fetchPage),search=(q,o)=>searchPage(q,o).then(x=>x.items);
async function getSeries(ref){let d=await detail(ref.id),chapter={source:ID,id:d.id,titleId:d.id,name:'Gallery',number:1,url:gallery(d.id)};return{source:ID,id:d.id,title:d.title,url:gallery(d.id),coverUrl:d.cover,tags:d.labels.map(x=>x.name),authors:[],chapters:[chapter],chapterCount:1,latestChapter:chapter}}
async function getChapterImages(ref){const id=String(ref.titleId||ref.id),d=await detail(id);if(d.count>2000)throw Error('Gallery too large');const $=cheerio.load(await fetch(`${BASE}/g/${id}/1/`)),first=$('#readerImg').attr('src');let pages;try{pages=JSON.parse($('#readerPagesJson').text())}catch{throw Error('Reader manifest unavailable')}if(!first||!Array.isArray(pages)||pages.length!==d.count)throw Error('Incomplete reader manifest');const firstUrl=new URL(url(first));let match=firstUrl.pathname.match(/^(.*\/)1\.[a-z0-9]+$/i);if(!match)throw Error('Invalid image path');const images=pages.map((p,i)=>{if(p.page!==i+1||!['jpg','jpeg','png','webp','gif'].includes(p.ext))throw Error('Invalid reader manifest');return url(`${firstUrl.origin}${match[1]}${p.page}.${p.ext}`)});return {images,referer:gallery(id)}}
module.exports={id:ID,label:'HentaiEnvy',short:'HE',homepage:BASE,hosts:['hentaienvy.com'],hasTags:true,exactTags:true,tags,parseInput,search,searchPage,getSeries,getChapterImages,resolveChapter:async ref=>({source:ID,id:String(ref.titleId||ref.id),url:gallery(ref.titleId||ref.id)}),trending:({limit}={})=>search('',{limit}),recommendations:({limit}={})=>search('',{limit})};

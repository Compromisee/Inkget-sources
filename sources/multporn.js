'use strict';
// Public comic galleries, one comic per series. No login or challenge bypass.
const cheerio=require('cheerio'),{fetchText}=require('../http'),paged=require('./source-pages');
const id='multporn',base='https://multporn.net';
function parseInput(v=''){try{let u=new URL(v,base);if(u.protocol!=='https:'||u.hostname!=='multporn.net')return null;let m=u.pathname.match(/^\/comics\/([\w-]+)\/?$/);return m?{source:id,type:'series',id:m[1],url:`${base}/comics/${m[1]}`}:null}catch{return null}}
async function fetchPage(q='',{page=1}={}){page=Math.max(1,Number(page)||1);let n=page-1,path=q?`/search?search_api_views_fulltext=${encodeURIComponent(q)}&page=${n}`:`/comics/all?page=0%2C${n}`, $=cheerio.load(await fetchText(base+path)),items=[],seen=new Set();$('.views-field-title a[href^="/comics/"]').each((_,e)=>{let a=$(e),p=parseInput(a.attr('href')),container=a.closest('td, .views-row');if(!p||!container.length||seen.has(p.id))return;let img=container.find('img').first(),title=a.text().trim();if(!title||!img.length)return;seen.add(p.id);items.push({source:id,id:p.id,url:p.url,title,coverUrl:img.attr('data-src')||img.attr('src')||null,tags:[]})});return{items,hasMore:$('.pager-next a').length>0};}
const regularPage=paged(fetchPage);
const normalize=s=>String(s||'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
function matches(value, names){const v=normalize(value);return names.some(x=>normalize(x)===v);}
async function scanPage(spec,opts={}){
 const query=String(spec.query||'').trim(),categories=Array.isArray(spec.categories)?spec.categories:[],tags=Array.isArray(spec.tags)?spec.tags:[];
 const result=await fetchPage(query,opts);if(!categories.length&&!tags.length)return result;
 const out=Array(result.items.length), workers=Math.min(4,result.items.length);let next=0;
 await Promise.all(Array.from({length:workers},async()=>{for(;;){const i=next++;if(i>=result.items.length)return;const item=result.items[i],$=cheerio.load(await fetchText(item.url));
 const names=sel=>$(sel).toArray().flatMap(e=>{let a=$(e),href=a.attr('href')||'',slug=href.split('?')[0].split('/').pop().replace(/_tag(?:_\d+)?$/,'');return [a.text().trim(),slug]});
 const categoryNames=names('.field-name-field-category a, .field-name-field-com-group a');
 const tagNames=names('.field-name-field-category a, .field-name-field-user-tags a');
 if(categories.every(x=>matches(x,categoryNames))&&tags.every(x=>matches(x,tagNames)))out[i]=item;
 }}));return{items:out.filter(Boolean),hasMore:result.hasMore};
}
const searchPage=(q,o={})=>{if(String(q||'').startsWith('multscan:')){let spec;try{spec=JSON.parse(q.slice(9))}catch{throw Error('Invalid Multporn scan')};return scanPage(spec,o)}return regularPage(q,o)};
const search=(q,o)=>searchPage(q,o).then(x=>x.items);
async function getSeries(ref={}){let p=parseInput(ref.url||`${base}/comics/${ref.id}`);if(!p)throw Error('Invalid Multporn comic');let $=cheerio.load(await fetchText(p.url),{scriptingEnabled:false}),title=$('h1#page-title').text().trim();if(!title||!$('.juicebox-container .jb-image').length)throw Error('Multporn did not provide this comic');let chapter={source:id,id:p.id,titleId:p.id,name:'Comic',number:1,url:p.url};return{source:id,id:p.id,url:p.url,title,coverUrl:$('meta[property="og:image"]').attr('content')||null,tags:[],authors:$('.field-name-field-author a').map((_,e)=>$(e).text().trim()).get(),chapters:[chapter],chapterCount:1,latestChapter:chapter};}
async function getChapterImages(ref={}){let p=parseInput(ref.url||`${base}/comics/${ref.titleId||ref.id}`);if(!p)throw Error('Invalid Multporn comic');let html=await fetchText(p.url),m=html.match(/"configUrl":"((?:\\.|[^"\\])+)"/),images=[];if(m){let path;try{path=JSON.parse('"'+m[1]+'"')}catch{};if(path){let u=new URL(path,base);if(u.protocol==='https:'&&u.hostname==='multporn.net'&&u.pathname.startsWith('/juicebox/xml/')){let xml=cheerio.load(await fetchText(u.href),{xmlMode:true});xml('image').each((_,e)=>{let src=xml(e).attr('largeImageURL')||xml(e).attr('imageURL');try{let v=new URL(src);if(v.protocol==='https:'&&v.hostname==='multporn.net'&&!images.includes(v.href))images.push(v.href)}catch{}})}}}if(!images.length){let $=cheerio.load(html,{scriptingEnabled:false});$('.juicebox-container .jb-image img').each((_,e)=>{let src=$(e).attr('src');try{let v=new URL(src);if(v.protocol==='https:'&&v.hostname==='multporn.net'&&!images.includes(v.href))images.push(v.href)}catch{}})}if(!images.length)throw Error('Multporn comic pages unavailable');return{images,referer:base+'/'};}
const trending=({limit=24}={})=>search('',{limit});module.exports={id,label:'Multporn',short:'MP',homepage:base,hosts:['multporn.net'],hidden:true,hasTags:false,parseInput,search,searchPage,getSeries,getChapterImages,trending,recommendations:trending};

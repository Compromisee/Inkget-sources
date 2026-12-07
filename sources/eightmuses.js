'use strict';
// Public 8muses albums; collections without pictures are not treated as books.
const cheerio=require('cheerio'),{fetchText}=require('../http'),paged=require('./source-pages'),scan=require('./comic-scan');
const base='https://comics.8muses.com',id='eightmuses';
// Reuse the initial collection page opened by getSeries for a short time.
const pageCache=new Map();
async function collectionText(url){
 const old=pageCache.get(url);if(old&&Date.now()-old.at<15000)return old.promise;
 const promise=fetchText(url);const entry={at:Date.now(),promise};pageCache.set(url,entry);
 if(pageCache.size>128)pageCache.delete(pageCache.keys().next().value);
 try{return await promise}catch(error){if(pageCache.get(url)===entry)pageCache.delete(url);throw error}
} 
function parseInput(v=''){try{let u=new URL(v,base);if(u.protocol!=='https:'||u.hostname!=='comics.8muses.com'||!/^\/porn\/album\/[a-z0-9%_./-]+$/i.test(u.pathname)||u.pathname.includes('..'))return null;let path=u.pathname.replace(/\/$/,'');return{source:id,type:'series',id:path.slice('/porn/album/'.length),url:base+path}}catch{return null}}
async function fetchPage(q='',{page=1,scanSpec}={}){page=Math.max(1,Number(page)||1);let path;if(q)path=`/search?q=${encodeURIComponent(q)}&page=${page}`;else if(scanSpec?.tags?.length)path=`/porn/tag/${encodeURIComponent(scanSpec.tags[0].trim().toLowerCase().replace(/\s+/g,'-'))}${page>1?'/'+page:''}`;else path=page===1?'/porn':`/porn?page=${page}`;let $=cheerio.load(await fetchText(base+path)),items=[],seen=new Set();$('a.c-tile[href^="/porn/album/"]').each((_,e)=>{let a=$(e),p=parseInput(a.attr('href'));if(!p||seen.has(p.id))return;let title=a.find('.title-text').text().trim()||a.text().trim(),img=a.find('img').first(),src=img.attr('data-src')||img.attr('src');if(!title)return;seen.add(p.id);items.push({source:id,id:p.id,url:p.url,title,coverUrl:src?new URL(src,base).href:null,tags:[]})});let hasMore=$('a[href]').toArray().some(e=>{try{let u=new URL($(e).attr('href'),base);return u.hostname==='comics.8muses.com'&&(Number(u.searchParams.get('page'))===page+1||u.pathname===(path.split('?')[0].replace(/\/\d+$/,'')+'/'+(page+1)))}catch{return false}});return{items,hasMore};}
async function getSeries(ref={}){let p=parseInput(ref.url||`${base}/porn/album/${ref.id}`);if(!p)throw Error('Invalid 8muses album');let $=cheerio.load(await collectionText(p.url)),title=$('h1').first().text().trim(),pics=$('a.c-tile[href^="/porn/picture/"]').length;if(!title)throw Error('8muses album unavailable.');if(!pics){if(!$('a.c-tile[href^="/porn/album/"]').length)throw Error('8muses album is empty or unavailable.');return{source:id,id:p.id,url:p.url,title,collection:true,description:'An 8muses collection of albums.',chapters:[]}}let tags=$('.page-tags a[href^="/porn/tag/"]').toArray().flatMap(e=>{let a=$(e),slug=(a.attr('href')||'').split('/').pop();return[a.text().trim(),slug]}),categories=$('ol a[href^="/porn/album/"]').toArray().map(e=>$(e).text().trim()).filter(Boolean);let chapter={source:id,id:p.id,titleId:p.id,url:p.url,name:'Album',number:1};let first=$('a.c-tile[href^="/porn/picture/"] img').first().attr('src');return{source:id,id:p.id,url:p.url,title,coverUrl:first?new URL(first,base).href:null,tags,categories,authors:[],chapters:[chapter],chapterCount:1,latestChapter:chapter};}
async function getChapterImages(ref={}){let p=parseInput(ref.url||`${base}/porn/album/${ref.titleId||ref.id}`);if(!p)throw Error('Invalid 8muses album');let links=[],seen=new Set(),page=1;for(;;){let $=cheerio.load(await fetchText(`${p.url}${page>1?'/'+page:''}`));$('a.c-tile[href^="/porn/picture/"]').each((_,e)=>{let u=new URL($(e).attr('href'),base);if(u.hostname==='comics.8muses.com'&&!seen.has(u.href)){seen.add(u.href);links.push(u.href)}});let hasNext=$('a[href]').toArray().some(e=>{try{let u=new URL($(e).attr('href'),base);return (u.pathname===new URL(p.url).pathname&&Number(u.searchParams.get('page'))===page+1)||u.pathname===new URL(p.url).pathname+'/'+(page+1)}catch{return false}});if(!hasNext)break;if(++page>200)throw Error('8muses gallery is too large');}if(!links.length||links.length>2000)throw Error('8muses image list unavailable');let images=Array(links.length),next=0;await Promise.all(Array.from({length:Math.min(4,links.length)},async()=>{for(;;){let i=next++;if(i>=links.length)return;let $=cheerio.load(await fetchText(links[i]));let src=$('img.image[src^="/image/fm/"]').first().attr('src');if(src)images[i]=new URL(src,base).href}}));if(Array.from({length:images.length},(_,i)=>images[i]).some(x=>!x))throw Error('8muses did not provide every page');return{images,referer:base+'/'};}
// Walk descendant album pages breadth-first; fail explicitly rather than return
// a silently incomplete list when the site or a safety bound interrupts a scan.
async function getList(ref={}) {
 const root=parseInput(ref.url||`${base}/porn/album/${ref.id}`);if(!root)throw Error('Invalid 8muses collection');
 let pending=[root], seen=new Set([root.id]), items=[], added=new Set(),title='',requests=0;
 async function walk(folder){
  let page=1,found=[],children=[];
  for(;;){
   if(++requests>2500)throw Error('Collection exceeds the 2500-page safety limit; choose a smaller collection.');
   const $=cheerio.load(await collectionText(`${folder.url}${page>1?'/'+page:''}`));
   const heading=$('h1').first().text().trim();if(folder.id===root.id&&!title)title=heading;
   const pictures=$('a.c-tile[href^="/porn/picture/"]');
   if(pictures.length&&!found.length){let src=pictures.first().find('img').attr('src');found.push({source:id,id:folder.id,url:folder.url,title:heading||folder.id.split('/').pop(),coverUrl:src?new URL(src,base).href:null});}
   const links=$('a.c-tile[href^="/porn/album/"]');
   if(!pictures.length&&!links.length)throw Error('An 8muses collection page is empty or unavailable; the list is incomplete.');
   links.each((_,e)=>{let child=parseInput($(e).attr('href'));if(child&&child.id.startsWith(root.id+'/'))children.push(child)});
   let next=$('.pagination a[href]').toArray().some(e=>{try{let u=new URL($(e).attr('href'),base);return u.hostname==='comics.8muses.com'&&(u.pathname===new URL(folder.url).pathname+'/'+(page+1)||(u.pathname===new URL(folder.url).pathname&&Number(u.searchParams.get('page'))===page+1))}catch{return false}});
   if(!next)break;if(++page>200)throw Error('Collection page limit exceeded; choose a smaller collection.');
  }
  return {found,children};
 }
 // Breadth-first batches: bounded parallel requests and deterministic result order.
 while(pending.length){
  const batch=pending.splice(0,4),results=await Promise.all(batch.map(walk));
  for(const result of results){
   for(const item of result.found)if(!added.has(item.id)){added.add(item.id);items.push(item)}
   for(const child of result.children)if(!seen.has(child.id)){seen.add(child.id);pending.push(child)}
   if(items.length>5000||seen.size>5000)throw Error('Collection too large; choose a smaller collection.');
  }
 }
 if(!items.length)throw Error('No downloadable albums found in this collection.');
 return{source:id,title:title||'8muses collection',url:root.url,items};
}
const regular=paged(fetchPage),searchPage=(q,o={})=>{if(String(q||'').startsWith('multscan:')){let spec;try{spec=JSON.parse(q.slice(9))}catch{throw Error('Invalid scan')};if(!spec.query&&!spec.tags?.length)throw Error('Enter a query or tag to scan 8muses.');return scan((query,opts)=>fetchPage(query,{...opts,scanSpec:spec}),getSeries,spec,o)}return regular(q,o)},search=(q,o)=>searchPage(q,o).then(x=>x.items),trending=({limit=24}={})=>search('',{limit});module.exports={id,label:'8muses',short:'8M',homepage:base,hosts:['comics.8muses.com'],hidden:true,hasTags:false,parseInput,search,searchPage,getSeries,getList,getChapterImages,trending,recommendations:trending};

// Optional bulk capabilities are supplied by the repository, not the app.
module.exports.bulk=require('./bulk-support').capability(module.exports.id);

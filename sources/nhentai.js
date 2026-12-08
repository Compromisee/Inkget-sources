'use strict';
// nhentai.net's public v2 API. Never switch catalogues or submit age details.
const {fetchText,notifyUserAction}=require('../http');
const createPaged=require('./source-pages');
const BASE='https://nhentai.net', ID='nhentai';
function parseInput(text=''){
 const value=String(text).trim(); let n;
 if(/^\d{3,9}$/.test(value)) n=value;
 else {try{const u=new URL(/^(?:https?:)?\/\//i.test(value)?value:`https://${value}`),m=u.pathname.match(/^\/g\/(\d{3,9})\/?$/);if(!m||!['http:','https:'].includes(u.protocol)||!['nhentai.net','www.nhentai.net'].includes(u.hostname)||u.username||u.password||u.port)return null;n=m[1]}catch{return null}}
 return {type:'series',source:ID,id:`net-${n}`,slug:n,url:`${BASE}/g/${n}/`};
}
function galleryRef(ref={}){
 if(ref.url){const p=parseInput(ref.url);if(!p)throw Error('That is not a supported gallery link.');return p}
 const match=String(ref.id||ref.slug||'').match(/^net-(\d{3,9})$/);
 if(!match)throw Error('This older gallery reference has no verified link. Paste the original site URL to open it.');
 return parseInput(match[1]);
}
const cache=new Map();
async function api(path){
 const url=new URL(path,BASE);if(url.origin!==BASE||!url.pathname.startsWith('/api/v2/'))throw Error('Invalid API URL.');
 const key=url.href, previous=cache.get(key);if(previous&&Date.now()-previous.at<30000)return previous.promise;
 const promise=(async()=>{
  const text=await fetchText(key,{headers:{Accept:'application/json'},retries:0});
  if(/are you 18 or older/i.test(text)&&/date of birth/i.test(text)){notifyUserAction?.(`${BASE}/`,'age-verification');throw Error('Complete the site age prompt in the source verification window, then retry.')}
  let data;try{data=JSON.parse(text)}catch{throw Error('The site did not return valid API data. Complete any site verification and retry.')}
  if(!data||typeof data!=='object'||data.error)throw Error(`Source API error: ${String(data?.error||'invalid response').slice(0,200)}`);
  return data;
 })();
 cache.set(key,{at:Date.now(),promise});if(cache.size>100)cache.delete(cache.keys().next().value);
 try{return await promise}catch(error){if(cache.get(key)?.promise===promise)cache.delete(key);throw error}
}
function media(path,kind){
 const value=String(path||'');
 if(!/^galleries\/\d+\/(?:\d+|cover|thumb)(?:t)?\.(?:jpe?g|png|webp|gif)(?:\.webp)?$/i.test(value))return null;
 return `https://${kind==='image'?'i':'t'}.nhentai.net/${value}`;
}
function card(row){
 const p=parseInput(String(row.id||''));if(!p)return null;
 return {...p,title:String(row.english_title||row.japanese_title||`Gallery ${row.id}`).trim(),coverUrl:media(row.thumbnail,'thumb'),type:'Gallery',tags:[],chapterCount:Number(row.num_pages)||null,latestChapter:null};
}
function searchTerm(tag){const t=String(tag||'').trim().replace(/^[a-z]+:/i,'').replace(/[_-]+/g,' ').trim();if(!t||t.length>200||/["\\\r\n]/.test(t))throw Error('Invalid tag.');return `tag:"${t}"`}
async function fetchSearchPage(query='',{tags=[],language='any',page=1}={}){
 const parts=[String(query||'').trim(),...tags.map(searchTerm)];
 if(language&&language!=='any'&&!/\blanguage:/i.test(parts[0])){if(!/^[a-z-]+$/i.test(language))throw Error('Invalid language.');parts.push(`language:${language}`)}
 const value=parts.filter(Boolean).join(' '),url=new URL(`${BASE}/api/v2/${value?'search':'galleries'}`);
 if(value)url.searchParams.set('query',value);url.searchParams.set('page',String(Math.max(1,Number(page)||1)));
 const data=await api(url.href);if(!Array.isArray(data.result)||!Number.isFinite(Number(data.num_pages)))throw Error('The source returned an unexpected search response.');
 const items=data.result.map(card).filter(Boolean);if(items.length!==data.result.length)throw Error('Some source results could not be parsed.');
 return {items,hasMore:Number(page)<Number(data.num_pages)};
}
const searchPage=createPaged(fetchSearchPage);
async function search(q,options={}){return(await searchPage(q,options)).items}
async function tags(){
 // First page is intentionally partial: don't download dozens of pages on
 // every startup or pretend it is a complete vocabulary.
 const data=await api('/api/v2/tags/tag?page=1');if(!Array.isArray(data.result))throw Error('Source tags are unavailable.');
 return data.result.filter(x=>x&&typeof x.name==='string'&&typeof x.slug==='string').map(x=>({name:x.name,slug:x.slug,count:Number(x.count)||null}));
}
async function getData(ref){const p=galleryRef(ref),data=await api(`/api/v2/galleries/${p.slug}`);if(String(data.id)!==p.slug||!data.title||!Array.isArray(data.tags))throw Error('The source returned an unexpected gallery response.');return {p,data}}
async function getSeries(ref){
 const {p,data}=await getData(ref),title=String(data.title.english||data.title.pretty||data.title.japanese||'').trim();if(!title)throw Error('Gallery title is unavailable.');
 const tags=data.tags.filter(t=>t&&typeof t.name==='string'),languages=tags.filter(t=>t.type==='language').map(t=>t.name), pages=Number(data.num_pages)||0;
 const chapter={source:ID,id:p.id,titleId:p.id,name:`${pages} pages`,number:1,url:p.url,pages};
 return {...p,title,coverUrl:media(data.cover?.path,'thumb'),type:'Gallery',description:'',authors:tags.filter(t=>t.type==='artist').map(t=>t.name),tags:tags.filter(t=>t.type!=='language').map(t=>['artist','group','parody','character'].includes(t.type)?`${t.type}:${t.name}`:t.name),tagNames:tags.filter(t=>t.type==='tag').map(t=>t.name),language:languages.find(x=>x!=='translated')||languages[0]||null,chapters:pages?[chapter]:[],chapterCount:pages?1:0,latestChapter:pages?chapter:null};
}
async function getChapterImages(ref){
 const {p,data}=await getData(ref),count=Number(data.num_pages),pages=data.pages;
 if(!Number.isSafeInteger(count)||count<1||count>10000||!Array.isArray(pages)||pages.length!==count)throw Error('Gallery page list is incomplete. Retry later.');
 const result=Array(count);for(const page of pages){const n=Number(page.number),path=String(page.path||''),image=media(path,'image');if(!Number.isSafeInteger(n)||n<1||n>count||result[n-1]||!image||!path.startsWith(`galleries/${data.media_id}/${n}.`))throw Error('Gallery page list is invalid or incomplete.');result[n-1]=image}
 if(result.some(x=>!x))throw Error('Gallery page list is incomplete.');
 return {images:result,referer:p.url};
}
async function trending({limit=24}={}){return search('',{limit})}
module.exports={id:ID,label:'nhentai',short:'NH',homepage:BASE,hosts:['nhentai.net','www.nhentai.net'],hasTags:true,tagVocabularyComplete:false,parseInput,search,searchPage,tags,getSeries,getChapterImages,trending,recommendations:trending,invalidateCaches:()=>cache.clear()};
module.exports.bulk=require('./bulk-support').capability(ID);

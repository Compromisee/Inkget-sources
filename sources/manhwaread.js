'use strict';
// Experimental: listing/chapters use the site's publicly documented selectors.
// The live site was challenged during development; its scripted reader has not
// been verified. Never evaluate remote scripts in the app process.
const cheerio = require('cheerio'), { isIP } = require('node:net');
const { fetchText } = require('../http');
const paged = require('./source-pages');
const id = 'manhwaread', base = 'https://manhwaread.com';
function parseInput(value = '') {
  try {
    const u = new URL(value, base);
    if (!['http:', 'https:'].includes(u.protocol) || !['manhwaread.com', 'www.manhwaread.com'].includes(u.hostname) || u.username || u.password || u.port) return null;
    const m = u.pathname.match(/^\/manhwa\/([a-z0-9-]+)(?:\/(chapter-[a-z0-9.-]+))?\/?$/i);
    if (!m) return null;
    const slug = m[1], chapter = m[2];
    return { source: id, type: chapter ? 'chapter' : 'series', id: chapter ? `${slug}/${chapter}` : slug, slug, url: `${base}/manhwa/${slug}/${chapter ? `${chapter}/` : ''}` };
  } catch { return null; }
}
function image(value, page) { try { if (!String(value || '').trim()) return null; const u=new URL(String(value).trim(),page), host=u.hostname.toLowerCase(); return u.protocol==='https:' && !u.username && !u.password && !u.port && !isIP(host.replace(/^\[|\]$/g,'')) && host.includes('.') && !host.endsWith('.local') ? u.href : null; } catch { return null; } }
async function fetchPage(query = '', {page = 1} = {}) {
  page = Math.max(1, Math.floor(Number(page) || 1));
  const url = `${base}/manhwa/${page > 1 ? `page/${page}/` : ''}`;
  const $ = cheerio.load(await fetchText(url)), items=[], seen=new Set();
  const cards = $('a.manga-item__link');
  if (!cards.length) throw Error('ManhwaRead catalogue could not be parsed; this experimental source may have changed or require verification.');
  cards.each((_, el) => {
    const a=$(el), p=parseInput(a.attr('href')); if (!p || p.type !== 'series' || seen.has(p.id)) return;
    const img=a.find('img').first(), title=(a.attr('title') || img.attr('alt') || a.text()).trim();
    if (!title) return; seen.add(p.id);
    if (query && !title.toLowerCase().includes(query.trim().toLowerCase())) return;
    items.push({...p,title,coverUrl:image(img.attr('data-src') || img.attr('src'),url),tags:[]});
  });
  const hasMore=$('a[href]').toArray().some(el=>{try{let u=new URL($(el).attr('href'),base);return ['manhwaread.com','www.manhwaread.com'].includes(u.hostname) && u.pathname.replace(/\/$/,'')===`/manhwa/page/${page+1}`}catch{return false}});
  return {items,hasMore};
}
const searchPage=paged(fetchPage), search=(q,o)=>searchPage(q,o).then(x=>x.items);
async function getSeries(ref={}) {
  const p=parseInput(ref.url || `${base}/manhwa/${ref.slug || ref.id}/`);if(!p || p.type!=='series')throw Error('Invalid ManhwaRead title.');
  const $=cheerio.load(await fetchText(p.url)),title=$('div.manga-titles h1').first().text().trim(),chapters=[],seen=new Set();
  if(!title)throw Error('ManhwaRead title could not be parsed; complete verification or retry later.');
  $('div#chaptersList a.chapter-item').each((_,el)=>{const a=$(el),c=parseInput(a.attr('href'));if(!c || c.type!=='chapter'||c.slug!==p.slug||seen.has(c.id))return;seen.add(c.id);const name=a.text().replace(/\s+/g,' ').trim(),n=name.match(/chapter\s*([0-9]+(?:\.[0-9]+)?)/i);chapters.push({source:id,id:c.id,titleId:p.id,name,number:n?Number(n[1]):null,url:c.url,publishedAt:a.find('span.chapter-item__date').text().trim()||null})});
  if(!chapters.length)throw Error('ManhwaRead chapters could not be parsed; this experimental source may have changed.');
  chapters.sort((a,b)=>(a.number??0)-(b.number??0));
  return {...p,title,coverUrl:image($('meta[property="og:image"]').attr('content'),p.url),description:$('meta[name="description"]').attr('content')||'',tags:[],authors:[],chapters,chapterCount:chapters.length,latestChapter:chapters.at(-1)};
}
async function getChapterImages(ref={}) {
  const p=parseInput(ref.url);if(!p || p.type!=='chapter')throw Error('Invalid ManhwaRead chapter.');
  const $=cheerio.load(await fetchText(p.url),{scriptingEnabled:false}), images=[];
  $('#readerarea img, .reading-content img, .reader-content img').each((_,el)=>{const src=image($(el).attr('data-src')||$(el).attr('src'),p.url);if(src&&!images.includes(src))images.push(src)});
  if(!images.length)throw Error('ManhwaRead uses a scripted reader that this experimental adapter cannot yet parse.');
  return {images,referer:p.url};
}
const trending=({limit=24}={})=>search('',{limit});
module.exports={id,label:'ManhwaRead (experimental)',short:'MR',homepage:base,hosts:['manhwaread.com','www.manhwaread.com'],cloudflare:true,hasTags:false,parseInput,search,searchPage,getSeries,getChapterImages,trending,recommendations:trending};

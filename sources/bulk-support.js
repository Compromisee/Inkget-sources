'use strict';
// Only known URL shapes are interpreted as filter pages; all others go to the provider parser.
const hosts = {multporn:'multporn.net',myhotcomix:'myhotcomix.com',svscomics:'read.svscomics.com',hentainame:'www.hentai.name',eightmuses:'comics.8muses.com',sexkomix2:'sexkomix2.com',nhentai:'nhentai.net',ehentai:'e-hentai.org',hentaifox:'hentaifox.com'};
function parseBulkUrl(source, input, vocabulary = []) {
  let url; try { url = new URL(input); } catch { throw Error('Enter a complete HTTPS source URL.'); }
  if (url.username || url.password || url.port || !(url.hostname === hosts[source] || source === 'nhentai' && url.hostname === 'www.nhentai.net' || source === 'hentainame' && url.hostname === 'hentai.name') || !(url.protocol === 'https:' || ['hentainame','nhentai'].includes(source) && url.protocol === 'http:')) throw Error('The URL must use HTTPS and belong to the selected source.');
  if (source === 'nhentai') { url.protocol = 'https:'; url.hostname = url.hostname.replace(/^www\./,''); }
  if (source === 'hentainame') { url.protocol = 'https:'; url.hostname = 'www.hentai.name'; }
  const path = url.pathname.replace(/\/+$/, '');
  let type, slug, match;
  if (source === 'multporn' && (match=path.match(/^\/category\/([^/]+)$/i))) [type,slug]=['categories',match[1]];
  else if (source === 'myhotcomix' && (match=path.match(/^\/(tag|category)\/([^/]+)$/i))) [type,slug]=[match[1].toLowerCase()==='tag'?'tags':'categories',match[2]];
  else if (source === 'svscomics' && (match=path.match(/^\/tags\/([^/]+)$/i))) [type,slug]=['tags',match[1]];
  else if (source === 'hentainame' && (match=path.match(/^\/(tag|category)\/([^/]+)$/i))) [type,slug]=[match[1].toLowerCase()==='tag'?'tags':'categories',match[2]];
  else if (source === 'eightmuses' && (match=path.match(/^\/porn\/tag\/([^/]+)$/i))) [type,slug]=['tags',match[1]];
  else if (['nhentai','hentaifox'].includes(source) && (match=path.match(/^\/tag\/([^/]+)$/i))) [type,slug]=['tags',match[1]];
  else if (source === 'sexkomix2' && path === '/tag_pagex' && url.searchParams.get('t')) [type,slug]=['tags',url.searchParams.get('t')];
  if (!type) {
    const result={kind:'book', url:url.href};
    if (source === 'hentaifox' && (match=path.match(/^\/(?:gallery|g)\/(\d+)(?:\/\d+)?$/))) result.id=match[1];
    if (source === 'nhentai' && (match=path.match(/^\/g\/(\d+)$/))) result.id=match[1];
    if (source === 'ehentai' && (match=path.match(/^\/g\/(\d+)\/([a-z0-9]+)$/i))) { result.id=match[1]; result.slug=match[2]; }
    return result;
  }
  if (source !== 'sexkomix2') { try { slug = decodeURIComponent(slug); } catch { throw Error('Invalid URL encoding.'); } }
  if (!slug.trim() || slug.length > 200 || /[\/\\]/.test(slug)) throw Error('Invalid tag or category URL.');
  const known = (type === 'tags' || source === 'multporn') && vocabulary.find(entry=>String(entry.slug || '').toLowerCase()===slug.toLowerCase());
  return {kind:'filter',type,value:known?.name || slug};
}

const GALLERIES=new Set(['nhentai','ehentai','hentaifox']);
const NO_CATEGORIES=new Set(['sexkomix2','nhentai','ehentai','hentaifox']);
function capability(id){return {mode:GALLERIES.has(id)?'search':'scan',scanPrefix:GALLERIES.has(id)?null:'multscan:',categories:!NO_CATEGORIES.has(id),categoryUsesTags:id==='multporn',acceptsUnlistedTags:['nhentai','ehentai'].includes(id),verifiedTagSearch:id==='nhentai',parseUrl:(url,vocab)=>parseBulkUrl(id,url,vocab)};}
module.exports={capability,parseBulkUrl};

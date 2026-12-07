'use strict';

/**
 * The primary catalogue only. Links and tag indexes never switch to a mirror.
 * Network and image-host behavior depend on the site's current access policy.
 */

const cheerio = require('cheerio');
const { fetchText, notifyUserAction } = require('../http');
const createPaged = require('./source-pages');

const BASE = 'https://nhentai.net';
const TAG_CACHE = 'nhentai.net.tags.v1';
const TAG_TTL = 1000 * 60 * 60 * 24 * 3;

let tagCache = null;

const idOf = (url = '') => String(url).match(/\/g\/(\d+)/)?.[1] || null;

// A successful HTTP response may be an age gate rather than the requested
// catalogue. The user must complete the site's own form in the shared session.
function checkAccess(html) {
  const $ = cheerio.load(html);
  const text = $('body').text().replace(/\s+/g, ' ').trim();
  if ((/are you 18 or older/i.test(text) && /date of birth/i.test(text)) ||
      (/date of birth/i.test(text) && /(?:age verification|verify your age|adult[s]? only)/i.test(text))) {
    notifyUserAction?.(`${BASE}/`, 'age-verification');
    throw Object.assign(new Error('This site requires age verification. Complete its prompt in the source verification window, then retry.'), { code:'SOURCE_AGE_VERIFICATION_REQUIRED' });
  }
}
async function pageText(url, options) {
  const html = await fetchText(url, options);
  checkAccess(html);
  return html;
}

/** Cards ship a 250px thumbnail; the same gallery folder holds the real cover. */
const coverOf = (src) => (src ? String(src).replace(/\/thumb\.(jpg|jpeg|webp|png)$/i, '/cover.$1') : null);

function parseInput(text = '') {
  const value = String(text).trim();
  if (/^\d{3,9}$/.test(value)) return { type: 'series', source: 'nhentai', id: `net-${value}`, slug: value, url: `${BASE}/g/${value}/` };
  try {
    const u = new URL(/^(?:https?:)?\/\//i.test(value) ? value : `https://${value}`);
    const m = u.pathname.match(/^\/g\/(\d{3,9})\/?$/);
    if (!m || !['http:', 'https:'].includes(u.protocol) || !['nhentai.net','www.nhentai.net'].includes(u.hostname) || u.username || u.password || u.port) return null;
    return { type:'series', source:'nhentai', id:`net-${m[1]}`, slug:m[1], url:`${BASE}/g/${m[1]}/` };
  } catch { return null; }
}
function galleryRef(ref = {}) {
  if (ref.url) {
    const parsed = parseInput(ref.url);
    if (!parsed) throw Error('That is not a supported gallery link.');
    return {id: parsed.id, url: parsed.url};
  }
  const id=String(ref.id || ref.slug || '');
  const official=id.match(/^net-(\d{3,9})$/);
  if (official) return {id, url:`https://nhentai.net/g/${official[1]}/`};
  throw Error('This older gallery reference has no verified link. Paste the original site URL to open it.');
}

/**
 * A query is the site's own: space separated terms that all have to match.
 *
 * The site's tags are un-namespaced, so an E-Hentai style `female:collar` is
 * reduced to `collar` before it is sent; a `language:` term becomes the search
 * form's own language filter instead of a tag.
 */
const LANGUAGE_OF = (text = '') => String(text).match(/language:([a-z_-]+)/i)?.[1]?.toLowerCase() || null;

function buildQuery(query, { language = 'any', tags = [] } = {}) {
  const parts = [String(query || '').trim(), ...(tags || []).map((tag) => String(tag).trim())].filter(Boolean);
  const wanted = (language && language !== 'any' ? `language:${language}` : '');
  const terms = parts
    .join(' ')
    .replace(/language:[a-z_-]+/gi, ' ')
    .replace(/\b(?:female|male|mixed|other|reclass|cosplayer|studio|artist|group|parody|character|series|circle):/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  return { query: terms, language: LANGUAGE_OF(parts.join(' ')) || (wanted ? language : null) };
}

function parseCards(html) {
  const $ = cheerio.load(html);
  const items = [];

  $('.gallery, div.gallery').each((_, card) => {
    const link = $(card).find('a.cover, a[href^="/g/"]').first();
    const href = link.attr('href') || '';
    const id = idOf(href);
    if (!id) return;

    const image = $(card).find('img').first();
    const caption = $(card).find('.caption').first().text().trim();
    const title = (image.attr('alt') || caption || `Gallery ${id}`).replace(/\s+/g, ' ').trim();
    const count = $(card).find('.count, .num-pages').first().text().replace(/[^\d]/g, '');

    items.push({
      source: 'nhentai',
      id: `net-${id}`,
      slug: id,
      title,
      url: `${BASE}/g/${id}/`,
      // The feed lazy-loads: `src` is often an inline base64 placeholder and
      // the real thumbnail sits in `data-src`.
      coverUrl: coverOf(
        [image.attr('data-src'), image.attr('data-original'), image.attr('src')].find(
          (value) => value && !/^data:/i.test(value),
        ),
      ),
      type: 'Gallery',
      status: null,
      year: null,
      tags: [],
      chapterCount: Number(count) || null,
      latestChapter: null,
    });
  });

  // Older/newer layouts list the same cards without the wrapper class.
  if (!items.length) {
    const seen = new Set();
    $('a[href^="/g/"]').each((_, anchor) => {
      const href = $(anchor).attr('href') || '';
      const id = idOf(href);
      if (!id || seen.has(id)) return;
      const image = $(anchor).find('img').first();
      const title = (image.attr('alt') || $(anchor).find('.caption').text() || '').replace(/\s+/g, ' ').trim();
      if (!title) return;
      seen.add(id);
      items.push({
        source: 'nhentai',
        id: `net-${id}`,
        slug: id,
        title,
        url: `${BASE}/g/${id}/`,
        // The feed lazy-loads: `src` is often an inline base64 placeholder and
      // the real thumbnail sits in `data-src`.
      coverUrl: coverOf(
        [image.attr('data-src'), image.attr('data-original'), image.attr('src')].find(
          (value) => value && !/^data:/i.test(value),
        ),
      ),
        type: 'Gallery',
        status: null,
        year: null,
        tags: [],
        chapterCount: null,
        latestChapter: null,
      });
    });
  }

  return items;
}

const tagKey = value => String(value || '').toLowerCase().replace(/^[a-z]+:/, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
function tagSlug(value) {
  const key = tagKey(value);
  const known = tagCache?.find(entry => tagKey(entry.name) === key || tagKey(entry.slug) === key);
  const slug = String(known?.slug || key.replace(/\s+/g, '-')).trim();
  if (!slug || slug.length > 200 || /[\/\\]/.test(slug)) throw Error('Invalid tag.');
  return slug;
}
async function fetchSearchPage(query = '', { tags = [], language = 'any', page = 1 } = {}) {
  const selected = Array.isArray(tags) ? tags.filter(Boolean) : [];
  const search = buildQuery(query, { language, tags: [] });
  const url = selected.length ? new URL(`${BASE}/tag/${encodeURIComponent(tagSlug(selected[0]))}/`) : new URL(`${BASE}/search/`);
  if (!selected.length) {
    url.searchParams.set('q', [search.query, search.language ? `language:${search.language}` : ''].filter(Boolean).join(' '));
  }
  if (page > 1) url.searchParams.set('page', String(page));
  const html = await pageText(url.toString());
  const $ = cheerio.load(html), cards = parseCards(html);
  const hasMore = $('.pagination a[rel=next], .pagination a.next').length > 0;
  if (!selected.length) return { items: cards, hasMore };
  const queryText = search.query.toLowerCase();
  const candidates = cards.filter(item => !queryText || item.title.toLowerCase().includes(queryText));
  const remaining = selected.slice(1).map(tagKey), wantedLanguage = search.language && tagKey(search.language);
  // The first tag is guaranteed by its index. Verify every remaining selected
  // tag and requested language against the detail, with bounded concurrency.
  if (!remaining.length && !wantedLanguage) return { items:candidates, hasMore };
  const output = Array(candidates.length); let next=0;
  await Promise.all(Array.from({length:Math.min(4,candidates.length)},async()=>{for(;;){
    const i=next++;if(i>=candidates.length)return;
    const detail=await getSeries(candidates[i]), actual = new Set((detail.tagNames || []).map(tagKey));
    if (remaining.every(tag => actual.has(tag)) && (!wantedLanguage || tagKey(detail.language) === wantedLanguage)) output[i]=candidates[i];
  }}));
  return { items:output.filter(Boolean), hasMore };
}
const searchPage = createPaged(fetchSearchPage);
async function search(query, options = {}) {
  const { items } = await searchPage(query, { ...options, page: 1 });
  return items;
}

/* --------------------------------------------------------------- tags -- */

/**
 * The whole directory, walked page by page.
 *
 * Each directory page lists a few hundred tags with their counts; the loop stops
 * when a page adds nothing new, and the result is cached for three days.
 */
async function tags() {
  if (tagCache) return tagCache;
  try {
    const path = require('node:path');
    const os = require('node:os');
    const fs = require('node:fs/promises');
    const raw = JSON.parse(await fs.readFile(path.join(os.tmpdir(), `${TAG_CACHE}.json`), 'utf8'));
    if (raw && Date.now() - raw.at < TAG_TTL && Array.isArray(raw.items) && raw.items.length > 200) {
      tagCache = raw.items;
      return tagCache;
    }
  } catch {
    /* First run. */
  }

  const seen = new Map();
  let last = 120;
  for (let page = 1; page <= last; page += 1) {
    let html;
    try {
      html = await pageText(`${BASE}/tags/?page=${page}`, {});
    } catch {
      break;
    }
    const $ = cheerio.load(html);
    // The letter nav links the final page, so the walk knows when to stop.
    const hint = Math.max(0, ...[...html.matchAll(/\?page=(\d+)#/g)].map((match) => Number(match[1])));
    if (hint) last = Math.min(last, hint);
    let added = 0;
    $('a[href^="/tag/"]').each((_, anchor) => {
      const slug = String($(anchor).attr('href') || '').replace(/^\/tag\//, '').replace(/\/$/, '');
      const name = $(anchor).find('.name').first().text().trim() || $(anchor).text().replace(/\s+/g, ' ').trim();
      const count = Number(($(anchor).find('.count').first().text() || '').replace(/[^\d]/g, '')) || null;
      if (!slug || !name || seen.has(slug)) return;
      added += 1;
      seen.set(slug, { name: name.replace(/\s+\d+$/, ''), slug, count });
    });
    if (!added) break;
  }

  const list = [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
  if (list.length) {
    tagCache = list;
    try {
      const path = require('node:path');
      const os = require('node:os');
      const fs = require('node:fs/promises');
      await fs.writeFile(path.join(os.tmpdir(), `${TAG_CACHE}.json`), JSON.stringify({ at: Date.now(), items: list }), 'utf8');
    } catch {
      /* Caching is an optimisation. */
    }
  }
  return list;
}

/* ------------------------------------------------------------- series -- */

/** The gallery's own blocks: "Tags", "Pages", "Languages", "Artists", … */
function readSections($) {
  const out = {};
  $('.tag-container').each((_, block) => {
    const label = $(block)
      .clone()
      .children()
      .remove()
      .end()
      .text()
      .replace(/[:\s]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
    if (!label) return;
    const values = $(block)
      .find('a.tag, a[href^="/tag/"]')
      .map((__, anchor) => $(anchor).find('.name').first().text().trim() || $(anchor).text().replace(/\s+/g, ' ').trim())
      .get()
      .filter(Boolean);
    if (values.length) out[label] = values;
  });
  return out;
}

async function getSeries(ref = {}) {
  const { id, url } = galleryRef(ref);
  const html = await pageText(url, {});
  const $ = cheerio.load(html);

  const title = ($('h1').first().text() || $('title').text() || '').replace(/\s+/g, ' ').trim();
  if (!title) throw new Error('nhentai did not return that gallery.');

  const sections = readSections($);
  const pages = Number(String((sections.pages || [])[0] || '').replace(/[^\d]/g, '')) ||
    Number(HTMLPageCount(html)) ||
    0;
  const languages = sections.languages || [];
  // "translated" says a translation exists, not which language; prefer the real one.
  const language = languages.find((value) => value !== 'translated') || languages[0] || null;
  const tags = [
    ...(sections.tags || []).map((tag) => tag.toLowerCase()),
    ...(sections.parodies || []).map((tag) => `parody:${tag.toLowerCase()}`),
    ...(sections.characters || []).map((tag) => `character:${tag.toLowerCase()}`),
    ...(sections.artists || []).map((tag) => `artist:${tag.toLowerCase()}`),
    ...(sections.groups || []).map((tag) => `group:${tag.toLowerCase()}`),
    ...(sections.categories || []).map((tag) => tag.toLowerCase()),
  ];
  const cover = $('img').map((__, img) => $(img).attr('src')).get().find((src) => /\/cover\.(jpg|webp|png)$/i.test(src || '')) ||
    $('a[href^="/g/"] img').first().attr('src') ||
    null;

  return {
    source: 'nhentai',
    id,
    slug: id,
    title,
    url,
    coverUrl: cover,
    type: 'Gallery',
    status: null,
    released: null,
    description: '',
    authors: sections.artists || [],
    associatedNames: [],
    tags: [...new Set(tags)],
    tagNames: sections.tags || [],
    language,
    adultContent: 'Yes',
    downloadName: title.replace(/[[\]]/g, '').slice(0, 80),
    chapters: pages
      ? [{ source: 'nhentai', id, name: `${pages} pages`, number: 1, url, official: false, publishedAt: null, pages }]
      : [],
    chapterCount: pages ? 1 : 0,
    latestChapter: null,
    fetchedAt: new Date().toISOString(),
  };
}

const HTMLPageCount = (html) => html.match(/Pages:?[\s\S]{0,200}?<span class="name">(\d+)<\/span>/)?.[1] || '';

/**
 * Every page of a gallery.
 *
 * The gallery page already lists one thumbnail per page; the full image is the
 * same file without the `t` suffix, so no extra request is needed to discover
 * them.
 */
async function getChapterImages(chapter = {}) {
  const { url } = galleryRef(chapter);
  const html = await pageText(url);
  const $ = cheerio.load(html), sections = readSections($);
  const expected = Number(String((sections.pages || [])[0] || '').replace(/[^\d]/g, '')) || Number(HTMLPageCount(html)) || Number(chapter.pages) || 0;
  const byPage = new Map();
  $('#thumbnail-container img').each((_, img) => {
    const element = $(img), src = [element.attr('data-src'), element.attr('data-original'), element.attr('src')].find(value => value && !/^data:/i.test(value));
    if (!src) return;
    try {
      const image = new URL(src, url);
      const match = image.pathname.match(/^\/galleries\/(\d+)\/(\d+)t\.(jpe?g|webp|png)$/i);
      if (image.protocol !== 'https:' || image.username || image.password || image.port || !match) return;
      const number = Number(match[2]); if (!number || byPage.has(number)) return;
      // The site separates thumbnail and full-size image hosts.
      if (new URL(url).hostname === 'nhentai.net') {
        if (!/^t\d*\.nhentai\.net$/i.test(image.hostname)) return;
        image.hostname = image.hostname.replace(/^t/i, 'i');
      }
      image.pathname=image.pathname.replace(/(\d+)t\.(jpe?g|webp|png)$/i,'$1.$2');
      byPage.set(number,image.href);
    } catch { /* Ignore malformed thumbnail URLs. */ }
  });
  if (!byPage.size) throw Error('No gallery pages were found. The source may require verification or have changed its layout.');
  const count=expected || Math.max(...byPage.keys());
  if (!Number.isSafeInteger(count) || count > 10000 || byPage.size !== count || Array.from({length:count},(_,i)=>i+1).some(n=>!byPage.has(n))) {
    throw Error(`Gallery page list is incomplete: found ${byPage.size}${expected ? ` of ${expected}` : ''} pages. Retry after source verification.`);
  }
  return { images:Array.from({length:count},(_,i)=>byPage.get(i+1)), referer:url };
}

async function trending({ limit = 24 } = {}) {
  const html = await pageText(`${BASE}/`, {});
  const cards = parseCards(html);
  if (!cards.length) throw Error('The source homepage did not contain recognizable galleries. Complete any site prompts or the page layout may have changed.');
  return cards.slice(0, limit);
}

async function recommendations({ limit = 12 } = {}) {
  return trending({ limit });
}

module.exports = {
  id: 'nhentai',
  label: 'nhentai',
  short: 'NH',
  homepage: BASE,
  hosts: ['nhentai.net', 'www.nhentai.net'],
  hasTags: true,
  tagVocabularyComplete: false,
  parseInput,
  search,
  searchPage,
  tags,
  getSeries,
  getChapterImages,
  trending,
  recommendations,
};

// Optional bulk capabilities are supplied by the repository, not the app.
module.exports.bulk=require('./bulk-support').capability(module.exports.id);

// Generated from typescript/mangabats.ts; run npm run build:sources.
/* MangaBat source. Compiled to sources/mangabats.js for Inkget's CommonJS loader. */
'use strict';
const cheerio = require('cheerio');
const { fetchText } = require('../http');
const paged = require('./source-pages');
const ID = 'mangabats';
const BASE = 'https://www.mangabats.com';
const HOSTS = ['www.mangabats.com', 'mangabats.com'];
const slugPattern = /^[a-z0-9][a-z0-9._-]{0,179}$/i;
function parseInput(value = '') {
    try {
        const u = new URL(value);
        if (u.protocol !== 'https:' || !HOSTS.includes(u.hostname) || u.username || u.password || u.port)
            return null;
        const parts = u.pathname.replace(/^\/+|\/+$/g, '').split('/');
        if ((parts.length !== 2 && parts.length !== 3) || parts[0] !== 'manga' || !slugPattern.test(parts[1]) || (parts[2] && (!slugPattern.test(parts[2]) || !parts[2].startsWith('chapter-'))))
            return null;
        const slug = parts[1], chapter = parts[2];
        return { type: chapter ? 'chapter' : 'series', source: ID, id: chapter ? `${slug}/${chapter}` : slug, titleId: slug, slug, url: `${BASE}/manga/${slug}${chapter ? `/${chapter}` : ''}` };
    }
    catch {
        return null;
    }
}
function media(value) {
    try {
        const u = new URL(value || '');
        if (u.protocol !== 'https:' || u.username || u.password || u.port || !(u.hostname === '2xstorage.com' || u.hostname.endsWith('.2xstorage.com') || u.hostname === 'storage.waitst.com'))
            return null;
        return u.href;
    }
    catch {
        return null;
    }
}
function cards(html, page) {
    const $ = cheerio.load(html), seen = new Set(), items = [];
    $('.story_item, .list-comic-item-wrap').each((_, el) => {
        const card = $(el), a = card.find('.story_name a, h3 a').first(), ref = parseInput(a.attr('href'));
        const title = a.text().trim();
        if (!ref || ref.type !== 'series' || !title || seen.has(ref.id))
            return;
        seen.add(ref.id);
        items.push({ source: ID, id: ref.id, title, url: ref.url, coverUrl: media(card.find('img').first().attr('data-src')) || media(card.find('img').first().attr('src')), authors: [], tags: [] });
    });
    let hasMore = false;
    $('.panel_page_number a[href]').each((_, el) => {
        try {
            const a = $(el), url = new URL(a.attr('href'), BASE);
            if (HOSTS.includes(url.hostname) && (a.text().trim().toLowerCase() === 'next' || Number(url.searchParams.get('page')) > page))
                hasMore = true;
        }
        catch { }
    });
    return { items, hasMore };
}
let genreCache = null;
let genrePending = null;
function genreSlug(value) {
    try {
        const u = new URL(value, BASE);
        if (u.protocol !== 'https:' || !HOSTS.includes(u.hostname) || u.username || u.password || u.port)
            return null;
        const match = u.pathname.match(/^\/genre\/([a-z0-9][a-z0-9_-]{0,179})\/?$/i);
        return match && match[1].toLowerCase() !== 'all' ? match[1].toLowerCase() : null;
    }
    catch {
        return null;
    }
}
async function tags() {
    if (genreCache && Date.now() - genreCache.at < 60 * 60 * 1000)
        return genreCache.items;
    if (genrePending)
        return genrePending;
    genrePending = (async () => {
        const $ = cheerio.load(await fetchText(`${BASE}/manga-list/latest-manga`)), seen = new Set(), items = [];
        $('a[href*="/genre/"]').each((_, el) => {
            const a = $(el), slug = genreSlug(a.attr('href')), name = a.text().replace(/\s+/g, ' ').trim();
            if (!slug || !name || seen.has(slug))
                return;
            seen.add(slug);
            items.push({ name, slug });
        });
        if (!items.length)
            throw Error('MangaBat genres are unavailable.');
        genreCache = { at: Date.now(), items };
        return items;
    })();
    try {
        return await genrePending;
    }
    finally {
        genrePending = null;
    }
}
function genreSelection(wanted, vocabulary) {
    if (!Array.isArray(wanted) || wanted.length > 50)
        throw Error('Invalid MangaBat tags.');
    const selected = [], seen = new Set();
    for (const value of wanted) {
        if (typeof value !== 'string' || value.length > 180)
            throw Error('Invalid MangaBat tag.');
        const key = value.trim().toLowerCase();
        const matches = vocabulary.filter(t => t.slug === key || t.name.toLowerCase() === key);
        // Prefer an exact slug. A name that ambiguously labels different slugs is not guessed.
        const exact = matches.find(t => t.slug === key);
        if (!exact && matches.length !== 1)
            throw Error(`Unknown or ambiguous MangaBat tag: ${value}`);
        const item = exact || matches[0];
        if (!seen.has(item.slug)) {
            seen.add(item.slug);
            selected.push(item);
        }
    }
    return selected;
}
async function inspectGenres(item) {
    const ref = parseInput(item.url);
    if (!ref || ref.type !== 'series' || ref.id !== item.id)
        throw Error('Invalid MangaBat search result.');
    const $ = cheerio.load(await fetchText(ref.url));
    if (!$('.manga-info-content h1').first().text().trim() || !$('.manga-info-text .genres').length)
        throw Error('MangaBat genre details are unavailable; search results are incomplete.');
    const result = [];
    $('.manga-info-text .genres a').each((_, el) => {
        const slug = genreSlug($(el).attr('href'));
        if (slug && !result.includes(slug))
            result.push(slug);
    });
    return result;
}
async function upstream(query = '', options = {}) {
    const page = Math.max(1, Math.floor(Number(options.page) || 1));
    if (page > 1000 || query.length > 2000)
        throw Error('Invalid MangaBat search.');
    const selected = options.tags?.length ? genreSelection(options.tags, await tags()) : [];
    // Search terms use the site's text search; a tag-only search starts with one
    // genre index. In both cases validate every requested tag against details.
    const endpoint = query.trim() ? `/search/story/${encodeURIComponent(query.trim())}` : selected.length ? `/genre/${encodeURIComponent(selected[0].slug)}` : '/manga-list/latest-manga';
    const url = new URL(endpoint, BASE);
    url.searchParams.set('page', String(page));
    const result = cards(await fetchText(url.href), page);
    if (!selected.length)
        return result;
    const accepted = [];
    for (let i = 0; i < result.items.length; i += 4) {
        const batch = result.items.slice(i, i + 4);
        const genres = await Promise.all(batch.map(inspectGenres));
        for (let j = 0; j < batch.length; j++) {
            if (selected.every(t => genres[j].includes(t.slug)))
                accepted.push({ ...batch[j], tags: genres[j] });
        }
    }
    return { items: accepted, hasMore: result.hasMore };
}
const searchPage = paged(upstream);
async function search(query, options = {}) { return (await searchPage(query, options)).items; }
async function getSeries(ref = {}) {
    const slug = ref.slug || ref.id || parseInput(ref.url || '')?.slug;
    if (!slug || !slugPattern.test(slug))
        throw Error('Invalid MangaBat series.');
    const url = `${BASE}/manga/${slug}`, $ = cheerio.load(await fetchText(url));
    const title = $('.manga-info-content h1').first().text().trim();
    if (!title)
        throw Error('MangaBat series unavailable.');
    const coverUrl = media($('meta[property="og:image"]').attr('content'));
    const description = $('#contentBox').clone().children('h2').remove().end().text().trim();
    const tags = $('.manga-info-text .genres a').map((_, e) => $(e).text().trim()).get().filter(Boolean);
    const chapters = [], seen = new Set();
    let offset = 0;
    while (true) {
        const api = new URL(`/api/manga/${slug}/chapters`, BASE);
        api.searchParams.set('offset', String(offset));
        api.searchParams.set('limit', '50');
        let data;
        try {
            data = JSON.parse(await fetchText(api.href));
        }
        catch {
            throw Error('MangaBat chapter list unavailable.');
        }
        if (data?.success !== true || !Array.isArray(data?.data?.chapters) || typeof data?.data?.pagination?.has_more !== 'boolean')
            throw Error('Invalid MangaBat chapter response.');
        for (const chapter of data.data.chapters) {
            const chapterSlug = chapter?.chapter_slug;
            if (typeof chapterSlug !== 'string' || !slugPattern.test(chapterSlug) || !chapterSlug.startsWith('chapter-'))
                throw Error('Invalid MangaBat chapter.');
            if (seen.has(chapterSlug))
                continue;
            seen.add(chapterSlug);
            chapters.push({ source: ID, id: `${slug}/${chapterSlug}`, titleId: slug, name: typeof chapter.chapter_name === 'string' ? chapter.chapter_name : chapterSlug, number: Number.isFinite(Number(chapter.chapter_num)) ? Number(chapter.chapter_num) : null, url: `${url}/${chapterSlug}`, publishedAt: chapter.updated_at || null });
        }
        if (!data.data.pagination.has_more)
            break;
        if (!data.data.chapters.length || offset + data.data.chapters.length > 20000)
            throw Error('MangaBat chapter list incomplete.');
        offset += data.data.chapters.length;
    }
    chapters.reverse();
    return { source: ID, id: slug, slug, title, url, coverUrl, description, tags, authors: [], chapters, chapterCount: chapters.length, latestChapter: chapters.at(-1) || null };
}
async function getChapterImages(chapter = {}) {
    const ref = parseInput(chapter.url || '');
    if (!ref || ref.type !== 'chapter')
        throw Error('Invalid MangaBat chapter URL.');
    const $ = cheerio.load(await fetchText(ref.url)), images = [];
    let invalid = false;
    $('.container-chapter-reader img').each((_, el) => { const url = media($(el).attr('src')); if (!url)
        invalid = true;
    else
        images.push(url); });
    if (invalid || !images.length || images.length > 5000)
        throw Error('MangaBat chapter pages are unavailable or incomplete.');
    return { images, referer: ref.url };
}
function resolveChapter(ref) { const parsed = parseInput(ref.url || ''); if (!parsed || parsed.type !== 'chapter')
    throw Error('Invalid MangaBat chapter.'); return { source: ID, id: parsed.titleId, slug: parsed.slug, url: `${BASE}/manga/${parsed.slug}` }; }
const trending = ({ limit = 24 } = {}) => search('', { limit });
module.exports = { id: ID, label: 'MangaBat', short: 'MBT', homepage: BASE, hosts: HOSTS, hasTags: true, tagVocabularyComplete: false, parseInput, tags, search, searchPage, getSeries, getChapterImages, resolveChapter, trending, recommendations: trending, cards };

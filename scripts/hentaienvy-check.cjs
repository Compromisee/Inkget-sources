'use strict';
// Run from the Inkget workspace with its dependencies installed.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const appRoot=process.argv[2]||path.resolve(__dirname,'..');
const cheerio=require(require.resolve('cheerio',{paths:[appRoot]}));
const base=path.resolve(__dirname,'../sources');
const files=[];
const card=(id,language)=>`<article class="hnv-gallery-card"><h2><a href="/gallery/${id}/">Title ${id}</a></h2><img src="https://m1.hentaienvy.com/${id}/thumb.jpg"><a href="/language/${language}/">language</a></article>`;
const fetchText=async url=>{files.push(url);const u=new URL(url);if(u.pathname.startsWith('/gallery/'))return `<h1 id="gallery-title">Title</h1><div id="js-thumbs-grid" data-total-pages="1"></div><a href="/tag/halo/"><span class="hnv-gallery-tag__name">halo</span></a><a href="/tag/big-breasts/"><span class="hnv-gallery-tag__name">big breasts</span></a>`;const n=Number(u.searchParams.get('page')||1);return card(n*10+1,'english')+card(n*10+2,'japanese')+(n<3?`<a rel="next" href="?page=${n+1}">Next</a>`:'')};
const fn=vm.runInThisContext(`(function(require,module,exports){${fs.readFileSync(path.join(base,'hentaienvy.js'),'utf8')}\n})`);const mod={exports:{}};
fn(id=>id==='cheerio'?cheerio:id==='../http'?{fetchText}:require(path.join(base,id)),mod,mod.exports);
(async()=>{const p=mod.exports;assert((await p.tags()).length>16000);assert.equal(files.length,0);const a=await p.searchPage('',{tags:['big breasts'],page:1,limit:2});assert.equal(a.items.length,2);assert.equal(a.hasMore,true);assert.equal(files.filter(x=>x.includes('/gallery/')).length,0);assert.equal(a.items[1].id,'12');const b=await p.searchPage('',{tags:['big breasts'],page:2,limit:2});assert.equal(b.items[0].id,'21');const english=await p.searchPage('',{tags:['big breasts'],page:1,limit:1,language:'english'});assert.equal(english.items[0].id,'11');assert(!files.some(x=>x.includes('/tags/')));const before=files.length;const multi=await p.searchPage('',{tags:['big breasts','halo'],page:1,limit:1});assert.equal(multi.items.length,1);assert(files.slice(before).some(x=>x.includes('/tag/halo/')));assert(multi.items[0].tags.includes('halo'));console.log('PASS HentaiEnvy snapshot, unrestricted and language-filtered cards, pagination, rarest-tag AND');})().catch(e=>{console.error(e);process.exitCode=1});

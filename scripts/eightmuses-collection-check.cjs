'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const app=process.argv[2]||path.resolve(__dirname,'../../inkget'),base=path.resolve(__dirname,'../sources'),cheerio=require(require.resolve('cheerio',{paths:[app]}));
const row=(p,t)=>`<a class="c-tile" href="/porn/album/${p}"><span class="title-text">${t}</span></a>`;
const pic=p=>`<a class="c-tile" href="/porn/picture/${p}/1"><img src="/cover.jpg"></a>`;
const docs={
 '/porn/album/root':`<h1>Root</h1>${row('root/A','A')}<nav class="pagination"><a href="/porn/album/root/2">2</a></nav>`,
 '/porn/album/root/2':`<h1>Root</h1>${row('root/B','B')}`,
 '/porn/album/root/A':`<h1>A</h1>${row('root/A/child','child')}`,
 '/porn/album/root/A/child':`<h1>child</h1>${pic('root/A/child')}`,
 '/porn/album/root/B':`<h1>B</h1>${pic('root/B')}`,
};let visited=[];const fetchText=async u=>{let path=new URL(u).pathname;visited.push(path);if(!(path in docs))throw Error('Unexpected request '+path);return docs[path]};let m={exports:{}};
vm.runInThisContext(`(function(require,module,exports){${fs.readFileSync(path.join(base,'eightmuses.js'),'utf8')}\n})`)(x=>x==='cheerio'?cheerio:x==='../http'?{fetchText}:require(path.join(base,x)),m,m.exports);
(async()=>{let p=m.exports,root={url:'https://comics.8muses.com/porn/album/root'};assert((await p.getSeries(root)).collection);let list=await p.getList(root);assert.equal(list.items.length,2);assert.deepEqual(list.items.map(x=>x.id).sort(),['root/A/child','root/B']);assert(visited.includes('/porn/album/root/2'));assert.equal(visited.filter(x=>x==='/porn/album/root').length,1,'series preview should reuse the root fetch');assert(!p.parseInput('https://evil.example/porn/album/root'));console.log('PASS 8muses collections: pagination, nested albums, leaf detection and host validation');})().catch(e=>{console.error(e);process.exitCode=1});

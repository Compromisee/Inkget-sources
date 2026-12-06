'use strict';
// Filter one upstream page; errors are propagated so callers never call a partial scan complete.
const normalize=x=>String(x||'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
module.exports=async function scan(fetchPage,detail,spec,opts){
 const query=String(spec.query||'').trim(),categories=Array.isArray(spec.categories)?spec.categories:[],tags=Array.isArray(spec.tags)?spec.tags:[];
 const page=await fetchPage(query,opts);if(!categories.length&&!tags.length)return page;
 const out=Array(page.items.length);let next=0;const matches=(required,actual)=>required.every(w=>actual.some(v=>normalize(w)===normalize(v)));
 await Promise.all(Array.from({length:Math.min(4,page.items.length)},async()=>{for(;;){const i=next++;if(i>=page.items.length)return;const item=page.items[i],record=await detail(item);if(record.collection)throw Error('This result is a collection. Open it directly to review its albums; the filtered scan is incomplete.');if(matches(categories,record.categories||[])&&matches(tags,record.tags||[]))out[i]=item;}}));
 return{items:out.filter(Boolean),hasMore:page.hasMore};
};

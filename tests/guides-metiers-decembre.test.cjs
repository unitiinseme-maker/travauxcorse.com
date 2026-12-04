'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{test}=require('node:test');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const src=p=>read('content/'+p+'.txt').trim().split(/\r?\n/).map(x=>x.split('|'));
const trades=src('guides-metiers-decembre'),towns=src('guides-communes-decembre');
test('14 spécialités sur les 30 communes, sans doublons de contenu ni liens manquants',()=>{
 assert.equal(trades.length,14);assert.equal(towns.length,30);
 const seen=new Set(),titles=new Set(),index=read('conseils/tous-les-guides/index.html');
 for(const [trade] of trades)for(const [slug,city] of towns){
  const route='/conseils/'+trade+'-'+slug+'/', html=read(route.slice(1)+'index.html');
  assert.ok(html.includes('tc-guide-metiers-decembre'));assert.ok(html.includes('href="/deposer-une-demande/"'));assert.ok(index.includes('href="'+route+'"'));
  const title=html.match(/<h1>(.*?)<\/h1>/)[1]; assert.ok(title.includes(city));assert.ok(!titles.has(title));titles.add(title);
  const article=html.match(/<article\b[^>]*>(.*?)<\/article>/s)[1].split('<div class="content-gallery">')[0];
  const normalized=article.replaceAll(city,'COMMUNE');
  assert.ok(!seen.has(normalized),route+' repeats another body');seen.add(normalized);
  for(const [,link] of html.matchAll(/href="(\/conseils\/[^"#]+\/)"/g))assert.ok(fs.existsSync(path.join(root,link.slice(1),'index.html')),link);
 }
 assert.equal(seen.size,420);
});

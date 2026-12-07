'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{test}=require('node:test');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
test('Variante : guides métiers + articles locaux sourcés, sans la série de 420',()=>{
 const rows=read('content/guides-regionaux-variante.txt').trim().split('\n').map(s=>s.split('|')[0]);
 const local=[...require('../content/guides-locaux-variante.cjs'),...require('../content/guides-locaux-suite.cjs')];
 const index=read('conseils/tous-les-guides/index.html');
 const routes=[...rows.map(r=>r+'-corse'),...local.map(x=>x.slug)];
 assert.equal(routes.length,26);
 assert.equal(new Set(routes).size,routes.length);
 for(const slug of routes){
  const html=read('conseils/'+slug+'/index.html');
  assert.match(html,/tc-guide-qualite/); assert.ok(index.includes('href="/conseils/'+slug+'/"'));
  assert.ok(html.includes('href="/deposer-une-demande/"'));
 }
 for(const x of local){
  const html=read('conseils/'+x.slug+'/index.html');
  assert.ok(html.includes('Sources et démarches'));
  assert.ok(html.includes(x.source[1].replaceAll('&','&amp;')));
  assert.ok(html.includes('href="/conseils/'+x.parent+'-corse/"'));
 }
 assert.ok(!fs.existsSync(path.join(root,'conseils/terrassement-belgodere/index.html')));
});

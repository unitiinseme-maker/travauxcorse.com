'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'), f=p=>path.join(root,p);
const {page,e}=require('../lib/content-render');
const {SITE_ORIGIN}=require('../lib/site-config');
const local=[...require('../content/guides-locaux-variante.cjs'),...require('../content/guides-locaux-suite.cjs')];
const rows=fs.readFileSync(f('content/guides-regionaux-variante.txt'),'utf8').trim().split(/\r?\n/).map(x=>x.split('|'));
const refs={terrassement:['macon-bastia'],etancheite:['couvreur-calvi'], 'portails-clotures':['menuiseries-exterieures-bastia'], 'serrurerie-metallerie':['menuiseries-exterieures-bastia'],parquet:['carreleur-calvi'],'cuisine-agencement':['menuiseries-interieures-bastia','plombier-bastia'],photovoltaique:['couvreur-calvi'],'borne-recharge':['electricien-borgo'],piscine:['terrassement-corse'],paysagisme:['terrassement-corse'],assainissement:['terrassement-corse','plombier-lucciana'],'architecture-maitrise-oeuvre':['renover-maison-corse'],'etudes-diagnostics':['renover-maison-corse'],'decoration-design':['menuiseries-interieures-bastia']};
const link=(slug,text)=>'<a href="/conseils/'+e(slug)+'/">'+e(text)+'</a>';
const regionKeys=new Set(rows.map(([slug])=>slug+'-corse'));
const routes=[];
function write(doc, related, sources=[]){
 const target=f('conseils/'+doc.slug+'/index.html');
 if(fs.existsSync(target)&&!fs.readFileSync(target,'utf8').includes('tc-guide-qualite'))throw Error('Collision : '+doc.slug);
 const internal='<h2>Pour aller plus loin</h2><ul>'+related.map(([s,t])=>'<li>'+link(s,t)+'</li>').join('')+'<li>'+link('comparer-devis-travaux','Comparer des devis sur le même périmètre')+'</li><li>'+link('tous-les-guides','Revenir à l’annuaire des guides')+'</li></ul>';
 const external=sources.length?'<h2>Sources et démarches</h2><ul>'+sources.map(([t,u])=>'<li><a href="'+e(u)+'">'+e(t)+'</a></li>').join('')+'</ul>':'';
 const html=page({...doc, kind:'guide',images:[]}).replace('</article>',external+internal+'</article>').replace('<!doctype html>','<!doctype html><!-- tc-guide-qualite -->');
 fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,html);routes.push('/conseils/'+doc.slug+'/');
}
const titleFor=slug=>{if(regionKeys.has(slug))return rows.find(r=>r[0]+'-corse'===slug)?.[1]; const p=f('conseils/'+slug+'/index.html');return fs.existsSync(p)?fs.readFileSync(p,'utf8').match(/<h1>(.*?)<\/h1>/)?.[1].replace(/&amp;/g,'&').replace(/&#39;/g,"'"):null;};
for(const [slug,title,intro,a,b,c] of rows){
 const detail=local.filter(x=>x.parent===slug).map(x=>[x.slug,x.title]);
 const related=(refs[slug]||[]).map(s=>[s,titleFor(s)]).filter(x=>x[1]).concat(detail);
 const summary=intro.split(/(?<=[.!?])\s+/)[0]+' Préparez votre chantier en Corse et les questions à poser avant de demander un devis.';
 write({slug:slug+'-corse',title,summary,body:[intro,'## Premier point à vérifier',a,'## Les choix qui changent le chantier',b,'## Ce qu’il faut faire préciser au devis',c,'## Présenter le projet','Indiquez la commune, le contexte du bien et l’échéance. Ajoutez un croquis et les éléments déjà constatés. TravauxCorse facilite la mise en relation ; le professionnel confirme sa disponibilité, vérifie les contraintes et établit son devis.'].join('\n\n')},related);
}
for(const x of local){
 const {slug,title,summary,city,parent,body,source,second}=x;
 write({slug,title,summary,commune:city,body:[...body.flatMap(([h,t])=>['## '+h,t]),'## Préparer votre demande','Indiquez les points qui restent à vérifier, joignez les plans utiles et précisez le délai souhaité. TravauxCorse vous aide à présenter le projet et à trouver un interlocuteur adapté ; l’entreprise établit son devis après vérification.'].join('\n\n')},[[parent+'-corse','Lire le guide métier pour la Corse']],second?[source,second]:[source]);
}
const sitemap=f('sitemap.xml');
let xml=fs.readFileSync(sitemap,'utf8');
const listed=new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]));
const entries=routes.filter(p=>!listed.has(SITE_ORIGIN+p)).map(p=>'<url><loc>'+SITE_ORIGIN+p+'</loc></url>');
if(entries.length)fs.writeFileSync(sitemap,xml.replace(/<\/urlset>\s*$/u,entries.join('\n')+'\n</urlset>\n'));
require('./build-guide-directory.cjs').buildGuideDirectory(root);
console.log(routes.length+' guides : '+rows.length+' métiers et '+local.length+' études de cas locales.');

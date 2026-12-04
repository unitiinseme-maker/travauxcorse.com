'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'), f=p=>path.join(root,p);
const {page,e}=require('../lib/content-render');
const {SITE_ORIGIN}=require('../lib/site-config');
const read=p=>fs.readFileSync(f(p),'utf8').trim().split(/\r?\n/).map(x=>x.split('|'));
const trades=read('content/guides-metiers-decembre.txt');
const towns=read('content/guides-communes-decembre.txt');
const angles={
 terrassement:['Faites figurer sur les offres les cotes finales et les points de niveau à préserver. Cette précision évite de comparer deux plateformes aux dimensions différentes.','Demandez si la longueur de tranchée est mesurée sur un même parcours, et ce qui est prévu aux traversées et au rebouchage.','Demandez si les matériaux peuvent être réemployés sur la parcelle et si le transport est forfaitaire ou variable selon le poids.'],
 etancheite:['Notez le délai entre la pluie et les traces intérieures afin d’aider le prestataire à distinguer infiltration, condensation et problème d’évacuation.','Dites si l’existence d’une terrasse accessible ou non doit être maintenue. Demandez comment les travaux sont phasés si le local du dessous reste occupé.','Faites inscrire au devis les raccords aux menuiseries, les relevés périphériques et l’essai ou contrôle de fin de chantier.'],
 'portails-clotures':['Vérifiez sur un croquis si les vantaux peuvent ouvrir sans gêner une place de stationnement ni une zone de passage.','Indiquez quels poteaux sont à conserver et si une clôture temporaire est nécessaire entre la dépose et la pose.','Décrivez les commandes souhaitées, le nombre d’utilisateurs et la solution d’ouverture en cas de coupure.'],
 'serrurerie-metallerie':['Précisez si le défaut concerne l’ouverture, la fermeture ou l’alignement de la porte. Demandez un prix pour le diagnostic avant de commander une pièce.','Demandez une vue cotée et l’identification du support de fixation avant fabrication. Convenez de la finition, y compris les reprises après pose.','Indiquez si l’accès doit rester utilisable pendant l’intervention et mentionnez les équipements associés : contrôle d’accès, ferme-porte ou interphone.'],
 parquet:['Demandez si la prestation inclut le traitement des lames abîmées, le ponçage des bords et la protection des pièces voisines.','Signalez les pièces chauffées par le sol, les différences de niveau et les portes qui risquent de devoir être ajustées.','Choisissez les positions des seuils avec les autres entreprises avant de fixer les hauteurs de finition.'],
 'cuisine-agencement':['Demandez au cuisiniste de valider l’emplacement réel des prises et de la plomberie sur le plan avant commande.','Comparez d’abord la configuration intérieure des meubles, l’ouverture et l’entretien des surfaces, puis le prix de finition.','Faites confirmer par écrit qui réceptionne les meubles, quels travaux doivent être terminés avant la pose et qui reprend une réserve.'],
 photovoltaique:['Demandez quel profil de consommation a été retenu et si la simulation distingue la production, l’usage sur place et l’énergie injectée.','Avant de signer, faites vérifier la couverture, les réserves existantes et la répartition des responsabilités entre le couvreur et l’installateur.','Comparez deux scénarios établis sur les mêmes usages en faisant détailler la batterie, le remplacement éventuel et les alternatives de programmation.'],
 'borne-recharge':['Faites vérifier la puissance disponible et la capacité du tableau. Montrez où stationne le véhicule et où vous souhaitez brancher le câble.','Faites confirmer les conditions d’accès au parking et le parcours des câbles avec le gestionnaire avant de comparer des offres.','Décrivez la fréquence d’utilisation et le temps disponible chaque nuit, en distinguant recharge quotidienne et longs trajets.'],
 piscine:['Demandez comment le terrassement, les éventuels soutènements et les abords sont traités si le bassin n’est pas posé au niveau naturel.','Expliquez si le besoin concerne la fuite, le revêtement, la filtration ou la remise en service et demandez ce qui sera contrôlé avant dépose.','Comparez l’accès aux équipements, le bruit et la possibilité d’entretien avant de retenir un local technique.'],
 paysagisme:['Convenez de ce que vous souhaitez faire vous-même et de ce qui doit rester simple à entretenir pendant les absences.','Listez les ressources en eau à vérifier, les zones à arroser et les équipements dont il faut prévoir l’accès pour l’entretien.','Tracez les passages réellement utilisés, puis comparez les revêtements selon leurs usages et la manière dont ils gèrent l’eau.'],
 assainissement:['Demandez le point de raccordement exact et les prestations du domaine public à distinguer du chantier dans votre parcelle.','Avant de retenir une filière, faites cadrer les contrôles requis et les conditions du terrain avec le service compétent et un professionnel.','Notez les appareils touchés, les périodes et les symptômes sans tenter de démonter des éléments de l’installation.'],
 'architecture-maitrise-oeuvre':['Préparez une liste de ce qui doit rester en usage pendant la rénovation et des décisions que vous voulez déléguer au prestataire.','Distinguez le volume souhaité, la liaison au bâti existant et les usages à obtenir. Demandez à quel moment les contraintes locales seront vérifiées.','Comparez le nombre de variantes, le niveau de détail des pièces et la fréquence de suivi prévue avant de comparer les honoraires.'],
 'etudes-diagnostics':['Précisez les éléments qui vont être modifiés, l’objectif de l’étude et la date à laquelle son rapport doit être disponible.','Montrez l’évolution du désordre au moyen de photos datées. Demandez comment le rapport distingue constats, hypothèses et investigations complémentaires.','Organisez les dossiers par date et plan, indiquez les zones inaccessibles et transmettez les travaux envisagés avant la visite.'],
 'decoration-design':['Identifiez ce qui peut changer sans modifier les réseaux et partez du mobilier que vous souhaitez conserver.','Demandez les références et les conditions de remplacement d’un matériau, et comparez des échantillons avec la lumière réelle de la pièce.','Séparez phase de conception, achats et suivi des entreprises, et faites préciser ce qui reste à votre charge.']
};
const generated=[];
const routes=new Set(trades.flatMap(([t])=>towns.map(([c])=>t+'-'+c)));
const exists=slug=>routes.has(slug)||fs.existsSync(f('conseils/'+slug+'/index.html'));
for(const [ti,[slug,label,term,a,b,c,detail,compare,piece1,piece2,related]] of trades.entries()){
 const topics=[a,b,c];
 for(const [ci,[citykey,city,local]] of towns.entries()){
  const key=slug+'-'+citykey, file=f('conseils/'+key+'/index.html');
  if(fs.existsSync(file)&&!fs.readFileSync(file,'utf8').includes('tc-guide-metiers-decembre'))throw Error('Collision: '+key);
  const vi=(ci+ti)%topics.length, topic=topics[vi], low=topic[0].toLowerCase()+topic.slice(1);
  const at=citykey==='ile-rousse'?'à '+city:'à '+city;
  const title=term[0].toUpperCase()+term.slice(1)+' '+at+' : '+low;
  const summary=term[0].toUpperCase()+term.slice(1)+' '+at+' : '+low+'. Préparez la visite, comparez les postes du devis et présentez votre projet.';
  const body=[
   'Vous avez un projet de '+term+' '+at+' ? Commencez par expliquer ce que vous souhaitez faire et ce que vous voulez préserver autour de la zone de travaux. Un descriptif court, accompagné de photos ou d’un plan, aide à estimer si une visite est nécessaire.',
   '## '+topic, angles[slug][vi],detail,
   '## Les points à vérifier pour le chantier '+at,local,
   'Avant la visite, choisissez ce que la personne pourra effectivement voir : la zone des travaux, les accès et les ouvrages voisins. Si vous ne pouvez pas être présent, transmettez les conditions d’accès sans publier de codes ni d’informations privées.',
   '## Préparer le devis et comparer les offres',compare,
   'Demandez ensuite de préciser les délais, les exclusions et la gestion des imprévus. Comparez les offres sur le même descriptif. Une proposition établie sur photos doit préciser ce qui reste à contrôler sur place.',
   '## Ce qu’il faut joindre à votre demande','- '+piece1+'\n- '+piece2+'\n- La commune exacte, l’échéance et les contraintes de visite.',
   'TravauxCorse facilite la mise en relation. Le professionnel confirme sa disponibilité, vérifie le chantier et établit son devis. Vous restez libre de donner suite.'
  ].join('\n\n');
  const siblings=[towns[(ci+1)%towns.length],towns[(ci+2)%towns.length]];
  const adjacent=exists(related+'-'+citykey)?'/conseils/'+related+'-'+citykey+'/':'/conseils/tous-les-guides/';
  const links='<div class="guide-related"><h2>Autres repères pour votre projet</h2><ul><li><a href="/conseils/comparer-devis-travaux/">Comparer les devis de travaux</a></li><li><a href="'+adjacent+'">Préparer un métier complémentaire</a></li>'+siblings.map(([s,n])=>'<li><a href="/conseils/'+slug+'-'+s+'/">'+e(label+' : guide pour '+n)+'</a></li>').join('')+'<li><a href="/conseils/tous-les-guides/">Tous les guides par métier et commune</a></li></ul></div>';
  const html=page({kind:'guide',slug:key,title,summary,commune:city,trades:label,body,images:[]}).replace('</article>',links+'</article>').replace('<!doctype html>','<!doctype html><!-- tc-guide-metiers-decembre -->');
  fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,html);
  generated.push('/conseils/'+key+'/');
 }
}
const sitemap=f('sitemap.xml');
let xml=fs.readFileSync(sitemap,'utf8');
const listed=new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]));
const entries=generated.filter(p=>!listed.has(SITE_ORIGIN+p)).map(p=>'<url><loc>'+SITE_ORIGIN+p+'</loc></url>');
if(entries.length)fs.writeFileSync(sitemap,xml.replace(/<\/urlset>\s*$/u,entries.join('\n')+'\n</urlset>\n'));
require('./build-guide-directory.cjs').buildGuideDirectory(root);
console.log(generated.length+' guides : '+trades.length+' spécialités × '+towns.length+' communes.');

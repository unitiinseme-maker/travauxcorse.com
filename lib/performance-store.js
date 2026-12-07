const {get,put}=require('@vercel/blob');
const PATH='analytics/performance.json';
const SOURCES=['ga4','searchConsole','metricool'];
function validate(input){
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!SOURCES.includes(k)))throw Error('Sources invalides');
  const result={};
  for(const [key,value] of Object.entries(input)){
    const date=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&new Date(s).toISOString().slice(0,10)===s;
    if(!value||!date(value.start)||!date(value.end)||value.start>value.end||!['ok','limited','unavailable'].includes(value.status)||!Array.isArray(value.rows)||value.rows.length>100)throw Error('Relevé invalide');
    const metrics={ga4:['sessions','users','keyEvents'],searchConsole:['clicks','impressions'],metricool:['facebookImpressions','instagramImpressions','tiktokImpressions','youtubeImpressions','publications']}[key];
    const rows=value.rows.map(row=>{
      if(!metrics.includes(row.metric)||!(row.value===null||(Number.isFinite(row.value)&&row.value>=0&&row.value<=1e12)))throw Error('Indicateur invalide');
      return {metric:row.metric,value:row.value};
    });
    if(new Set(rows.map(r=>r.metric)).size!==rows.length)throw Error('Indicateur dupliqué');
    const notes={ga4:'Propriété GA4 créée le 07/12/2026 : historique antérieur indisponible.',searchConsole:'Journées Search Console en heure du Pacifique ; données récentes retardées.',metricool:'Impressions des contenus publiés sur la période, non audience unique. TikTok à zéro peut indiquer une remontée incomplète.'};
    result[key]={start:value.start,end:value.end,status:value.status,rows,note:notes[key],updatedAt:new Date().toISOString()};
  }
  if(!Object.keys(result).length)throw Error('Relevé vide');
  return result;
}
async function load(){const blob=await get(PATH,{access:'private',useCache:false});if(!blob)return {};if(blob.statusCode!==200)throw Error('Stockage indisponible');return JSON.parse(await new Response(blob.stream).text());}
async function save(input){const clean=validate(input),previous=await load();const value={...previous,...clean};await put(PATH,JSON.stringify(value),{access:'private',allowOverwrite:true,addRandomSuffix:false,contentType:'application/json',cacheControlMaxAge:60});return value;}
module.exports={load,save,validate};

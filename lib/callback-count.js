const {list} = require('@vercel/blob');
const VALID_DAYS=[1,7,30];
const TTL=300000, LIMIT=10000;
// Count stored records, not people or Analytics events. Only read object names, never contents.
function createRequestCounter({listBlobs=list,configured=()=>Boolean(process.env.BLOB_STORE_ID||process.env.BLOB_READ_WRITE_TOKEN),clock=Date.now}={}) {
  let cached, pending;
  async function getPaths(){
    if(cached && cached.until>clock())return cached.paths;
    if(!pending)pending=(async()=>{
      const paths=new Set(),cursors=new Set();let cursor,visited=0;
      do{
        const page=await listBlobs({prefix:'requests/',limit:1000,cursor});
        if(!Array.isArray(page?.blobs))throw Error('Request count unavailable');
        visited+=page.blobs.length;if(visited>LIMIT)throw Error('Request count limit');
        for(const blob of page.blobs)if(typeof blob?.pathname==='string')paths.add(blob.pathname);
        if(!page.hasMore)break;
        if(!page.cursor||cursors.has(page.cursor))throw Error('Incomplete request count');
        cursor=page.cursor;cursors.add(cursor);
      }while(cursor);
      cached={paths:[...paths],until:clock()+TTL};
      return cached.paths;
    })().finally(()=>{pending=undefined;});
    return pending;
  }
  return async function requestCounts(days,now=new Date()){
    if(!VALID_DAYS.includes(days))throw Error('Invalid period');
    if(!configured())return null;
    const end=now.toISOString().slice(0,10),start=new Date(Date.parse(end)-(days-1)*86400000).toISOString().slice(0,10);
    const paths=await getPaths();
    let callbackRequests=0,detailRequests=0;
    for(const pathname of paths){
      const m=pathname.match(/^requests\/(callbacks\/)?(\d{4}-\d{2}-\d{2})\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.json$/i);
      if(!m||m[2]<start||m[2]>end)continue;
      if(m[1])callbackRequests++;else detailRequests++;
    }
    return {start,end,timezone:'UTC',callbackRequests,detailRequests,totalRequests:callbackRequests+detailRequests};
  };
}
const requestCounts=createRequestCounter();
async function callbackCount(days,now){return (await requestCounts(days,now))?.callbackRequests??null;}
module.exports={callbackCount,requestCounts,createRequestCounter};

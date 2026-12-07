const {test}=require('node:test');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const decode=require('jsqr');
const qr=require('../lib/campaign-qr');
const {campaign}=require('../lib/campaign');
const {validate}=require('../lib/performance-store');
const handler=require('../api/audience');
const {Writable}=require('node:stream');
function readQR(matrix){const scale=6,n=(matrix.length+8)*scale,bytes=new Uint8ClampedArray(n*n*4).fill(255);for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(matrix[Math.floor(y/scale)-4]?.[Math.floor(x/scale)-4]){const k=(y*n+x)*4;bytes[k]=bytes[k+1]=bytes[k+2]=0;}return decode(bytes,n,n)?.data;}
test('partner QR codes decode to the exact campaign URL including the maximum permitted slugs',()=>{
 for(const url of ['https://www.travauxcorse.com/deposer-une-demande/?utm_source=partenaire&utm_medium=qr&utm_campaign=decembre_2026&utm_content=magasin_01','https://www.travauxcorse.com/deposer-une-demande/?utm_source=facebook_groups&utm_medium=social&utm_campaign='+('a'.repeat(60))+'&utm_content='+('b'.repeat(60))])assert.equal(readQR(qr(url)),url);
 assert.throws(()=>qr('a'.repeat(368)));
});
test('attribution only preserves controlled public campaign codes',()=>{
 assert.deepEqual(campaign({utm_source:'partenaire',utm_medium:'qr',utm_campaign:'decembre_2026',email:'private@example.com'}),{utm_source:'partenaire',utm_medium:'qr',utm_campaign:'decembre_2026'});
 assert.deepEqual(campaign({utm_source:'private@example.com'}),{});
 assert.deepEqual(campaign({utm_source:'facebook',utm_campaign:'telephone0612345678',utm_content:'john@example.com'}),{utm_source:'facebook'});
});
test('external snapshots reject personal data, duplicate metrics, invalid ranges, negatives and unknown sources',()=>{
 const good={searchConsole:{start:'2026-11-27',end:'2026-12-03',status:'ok',rows:[{metric:'clicks',value:3},{metric:'impressions',value:414}]}};
 const result=validate(good);assert.equal(result.searchConsole.rows[1].value,414);assert(result.searchConsole.updatedAt);
 for(const change of [x=>x.searchConsole.rows.push({metric:'email',value:1}),x=>x.searchConsole.rows[0].value=-1,x=>x.searchConsole.start='2026-12-04',x=>x.searchConsole.rows.push({metric:'clicks',value:3}),x=>x.private={...x.searchConsole}]){const value=structuredClone(good);change(value);assert.throws(()=>validate(value));}
 assert.equal(validate({ga4:{start:'2026-11-30',end:'2026-12-06',status:'unavailable',rows:[{metric:'sessions',value:null}]}}).ga4.rows[0].value,null);
});
function session(){process.env.CMS_SECRET='test-secret-for-session-signing-123456789';process.env.CMS_ADMIN_PASSWORD='test-password-123456789';const payload=Buffer.from(JSON.stringify({exp:Date.now()+60000,nonce:'test',password:crypto.createHash('sha256').update(process.env.CMS_ADMIN_PASSWORD).digest('hex')})).toString('base64url');return '__Host-tc-editor='+payload+'.'+crypto.createHmac('sha256',process.env.CMS_SECRET).update(payload).digest('base64url');}
async function call(url,method='GET',headers={},body){const chunks=[];const response=new Writable({write(chunk,enc,next){chunks.push(chunk);next();}});response.headers={};response.setHeader=(k,v)=>response.headers[k]=v;await handler({url,method,headers,body},response);if(!response.writableFinished)await new Promise(resolve=>response.on('finish',resolve));return {status:response.statusCode,headers:response.headers,body:Buffer.concat(chunks)};}
test('snapshot reads and imports require the existing admin session and CSRF; QR endpoint rejects unsafe links',async()=>{
 assert.equal((await call('/api/audience?view=performance')).status,401);
 assert.equal((await call('/api/audience?view=performance','POST',{'content-type':'application/json'},{})).status,401);
 const cookie=session();
 assert.equal((await call('/api/audience?view=performance','POST',{cookie,origin:'https://evil.example','content-type':'application/json'},{})).status,403);
 for(const url of ['https://evil.example/','https://www.travauxcorse.com/deposer-une-demande/?utm_source=partenaire&utm_medium=qr&utm_campaign=test&email=private','https://www.travauxcorse.com/deposer-une-demande/?utm_source=partenaire&utm_source=facebook&utm_medium=qr&utm_campaign=test'])assert.equal((await call('/api/audience?qr='+encodeURIComponent(url),'GET',{cookie})).status,400);
 const result=await call('/api/audience?qr='+encodeURIComponent('https://www.travauxcorse.com/deposer-une-demande/?utm_source=partenaire&utm_medium=qr&utm_campaign=test'),'GET',{cookie});
 assert.equal(result.headers['Content-Type'],'application/pdf');assert(result.body.subarray(0,5).equals(Buffer.from('%PDF-')));
});
const fs=require('node:fs'),vm=require('node:vm');
function analyticsPage(url,choice,session=new Map()){
 const calls=[],scripts=[],local=new Map([['tc-analytics-consent-v1',JSON.stringify({value:choice,at:Date.now()})]]);
 const self={},document={referrer:'',body:{append(){},},cookie:'',querySelectorAll:()=>[],head:{append:x=>scripts.push(x)},createElement:()=>({dataset:{}}),};
 const location=new URL(url);location.reload=()=>{};
 const context={window:{self,top:self,addEventListener(){}},location,document,URL,Date,JSON,localStorage:{getItem:k=>local.get(k),setItem:(k,v)=>local.set(k,v)},sessionStorage:{getItem:k=>session.get(k),setItem:(k,v)=>session.set(k,v)},MutationObserver:class{observe(){}}};
 context.gtag=(...args)=>calls.push(args);
 const text=fs.readFileSync('navigation.js','utf8').split('// Google Analytics:')[1].split('// Free Cloudflare')[0];
 vm.runInNewContext(text.slice(text.indexOf('(()=>{')),context);
 return {context,calls,scripts,session};
}
test('UTM attribution survives navigation only after consent and never transmits unrelated URL parameters',()=>{
 const url='https://www.travauxcorse.com/?utm_source=partenaire&utm_medium=qr&utm_campaign=decembre_2026&email=private@example.com';
 const accepted=analyticsPage(url,'accepted');
 assert.equal(accepted.scripts.length,2);
 assert.equal(accepted.context.window.tcCampaign().utm_campaign,'decembre_2026');
 assert(!JSON.stringify(accepted.calls).includes('private@example.com'));
 const next=analyticsPage('https://www.travauxcorse.com/deposer-une-demande/','accepted',accepted.session);
 assert.equal(next.context.window.tcCampaign().utm_source,'partenaire');
 const refused=analyticsPage(url,'refused');assert.equal(refused.scripts.length,0);assert.equal(refused.session.size,0);assert.equal(refused.context.window.tcCampaign,undefined);
});
test('campaign attribution survives private request normalization and discards identifiers',()=>{
 const {normalizeRequest}=require('../lib/project-request');
 const raw={trades:'Plomberie',title:'Rappel',email:'',campaign:{utm_source:'partenaire',utm_content:'magasin_01',email:'private@example.com'}};
 assert.deepEqual(normalizeRequest(raw).campaign,{utm_source:'partenaire',utm_content:'magasin_01'});
 const form=normalizeRequest({form_data:{name:'Client',email:'client@example.com',commune:'Bastia','Métiers demandés':'Plomberie',Projet:'Salle de bains',Campagne:JSON.stringify(raw.campaign)}});
 assert.deepEqual(form.campaign,{utm_source:'partenaire',utm_content:'magasin_01'});
});

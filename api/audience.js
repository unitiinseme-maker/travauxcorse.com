const {cmsConfig, cmsSession} = require('./editorial');
const {audience} = require('../lib/audience');
const {callbackCount, requestCounts} = require('../lib/callback-count');
module.exports = async function(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  const send = (status, value) => {res.statusCode = status; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.end(JSON.stringify(value));};
  const query = new URL(req.url, 'https://www.travauxcorse.com').searchParams;
  if(req.method==='POST' && query.get('view')==='performance'){
    const crypto=require('node:crypto'),config=cmsConfig();
    const auth=config.secret&&config.password&&cmsSession(req,config);
    if(!auth)return send(401,{error:'Connexion administrateur nécessaire.'});
    const expected=crypto.createHmac('sha256',config.secret).update(auth.nonce).digest('base64url');
    if(!require('../lib/site-config').allowedAdminOrigin(req)||req.headers['x-csrf-token']!==expected)return send(403,{error:'Session invalide. Rechargez la page.'});
    if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return send(415,{error:'JSON nécessaire.'});
    try{
      let body=req.body;
      if(body===undefined){let raw='';for await(const chunk of req){raw+=chunk;if(Buffer.byteLength(raw)>30000)return send(413,{error:'Relevé trop volumineux.'});}body=JSON.parse(raw);}
      if(typeof body==='string')body=JSON.parse(body);
      if(Buffer.byteLength(JSON.stringify(body))>30000)return send(413,{error:'Relevé trop volumineux.'});
      require('../lib/performance-store').validate(body);
      await require('../lib/performance-store').save(body);
      return send(200,{saved:true});
    }catch(error){return send(error.message.includes('invalide')||error.message.includes('dupliqué')||error instanceof SyntaxError?400:503,{error:'Synchronisation non confirmée.'});}
  }
  if (req.method !== 'GET') {res.setHeader('Allow', 'GET'); return send(405, {error: 'Méthode non autorisée.'});}
  const config = cmsConfig();
  if (!config.secret || !config.password || !cmsSession(req, config)) return send(401, {error: 'Connexion administrateur nécessaire.'});
  if(query.get('view')==='performance'){
    try{return send(200,{csrf:require('node:crypto').createHmac('sha256',config.secret).update(cmsSession(req,config).nonce).digest('base64url'),sources:await require('../lib/performance-store').load(),mode:'connector_snapshots',autonomousSync:false});}
    catch{return send(503,{error:'Relevés externes momentanément indisponibles.'});}
  }
  const qr = new URL(req.url, 'https://www.travauxcorse.com').searchParams.get('qr');
  if(qr!==null){
    try{
      const u=new URL(qr);
      const sources=['facebook','facebook_groups','instagram','tiktok','youtube','partenaire','newsletter','google'];
      const media=['social','qr','referral','email','organic'];
      const valid=s=>typeof s==='string'&&/^[a-z][a-z0-9_-]{0,59}$/.test(s)&&!/\d{7,}/.test(s);
      if(u.origin!=='https://www.travauxcorse.com'||u.pathname!=='/deposer-une-demande/'||u.hash||u.username||u.password||!sources.includes(u.searchParams.get('utm_source'))||!media.includes(u.searchParams.get('utm_medium'))||!valid(u.searchParams.get('utm_campaign'))||(u.searchParams.has('utm_content')&&!valid(u.searchParams.get('utm_content')))||[...u.searchParams.keys()].some(k=>!['utm_source','utm_medium','utm_campaign','utm_content'].includes(k)||u.searchParams.getAll(k).length!==1))return send(400,{error:'Lien de campagne invalide.'});
      const PDFDocument=require('pdfkit');
      const matrix=require('../lib/campaign-qr')(u.href);
      const doc=new PDFDocument({size:'A5',margin:32});
      res.setHeader('Content-Type','application/pdf');res.setHeader('Content-Disposition','attachment; filename="TravauxCorse-QR-partenaire.pdf"');
      doc.pipe(res);
      doc.fillColor('#d96b20').fontSize(25).text('TravauxCorse',{align:'center'});
      doc.moveDown().fillColor('#252525').fontSize(17).text('Vous avez un projet de travaux ?', {align:'center'});
      doc.moveDown(.5).fontSize(11).text('Scannez ce code pour déposer votre demande.',{align:'center'});
      const step=3.5, width=(matrix.length+8)*step,x=(doc.page.width-width)/2,y=doc.y+20;
      doc.rect(x,y,width,width).fill('#ffffff');doc.fillColor('#000000');
      matrix.forEach((row,i)=>row.forEach((on,j)=>{if(on)doc.rect(x+(j+4)*step,y+(i+4)*step,step,step).fill();}));
      doc.y=y+width+12;doc.fillColor('#252525').fontSize(12).text('www.travauxcorse.com',{align:'center'});
      doc.fontSize(9).text('Mise en relation avec des professionnels adaptés à votre projet.',{align:'center'});
      return doc.end();
    }catch(error){if(!res.headersSent)return send(400,{error:'Impossible de générer le QR code.'});return res.end();}
  }
  const raw = new URL(req.url, 'https://www.travauxcorse.com').searchParams.get('days') || '7';
  if (!['1', '7', '30'].includes(raw)) return send(400, {error: 'Choisissez aujourd’hui, les 7 ou les 30 derniers jours.'});
  // Independent of Cloudflare and GA4; authenticated, aggregated private record counts only.
  if(query.get('view')==='requests'){
    try{
      const counts=await requestCounts(Number(raw));
      if(!counts)return send(503,{error:'Stockage des demandes non configuré.'});
      return send(200,counts);
    }catch{return send(503,{error:'Comptage des dossiers indisponible. Réessayez plus tard.'});}
  }
  const token = process.env.CLOUDFLARE_ANALYTICS_TOKEN, account = process.env.CLOUDFLARE_ANALYTICS_ACCOUNT_ID;
  if (!token || !account) return send(503, {error: 'La connexion aux statistiques n’est pas encore configurée.'});
  try {
    const [report, callbacks] = await Promise.all([audience({token, account, days: Number(raw)}), callbackCount(Number(raw)).catch(() => null)]);
    return send(200, {...report, callbackRequests:callbacks});
  }
  catch {return send(503, {error: 'Cloudflare ne répond pas ou l’accès a expiré. Réessayez plus tard.'});}
};

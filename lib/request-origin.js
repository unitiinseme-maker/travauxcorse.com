// Contact context: only public page paths, never a full URL, query string or arbitrary private route.
function requestOrigin(value){
  if(typeof value!=='string')return '';
  return (/^\/(?:conseils(?:\/[a-z][a-z0-9-]{0,100})?|realisations|travaux-energetiques|partenaires|deposer-une-demande|etre-rappele)\/$/.test(value)||value==='/')&&!/\d{7,}/.test(value)?value:'';
}
module.exports={requestOrigin};

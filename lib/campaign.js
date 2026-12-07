function campaign(input){
  if(!input||typeof input!=='object'||Array.isArray(input))return {};
  const sources=['facebook','facebook_groups','instagram','tiktok','youtube','partenaire','google','newsletter'];
  const media=['social','organic_social','referral','qr','email','organic','cpc'];
  if(!sources.includes(input.utm_source))return {};
  const value={utm_source:input.utm_source};
  if(media.includes(input.utm_medium))value.utm_medium=input.utm_medium;
  for(const key of ['utm_campaign','utm_content'])if(typeof input[key]==='string'&&/^[a-z][a-z0-9_-]{0,59}$/.test(input[key])&&!/\d{7,}/.test(input[key]))value[key]=input[key];
  return value;
}
module.exports={campaign};

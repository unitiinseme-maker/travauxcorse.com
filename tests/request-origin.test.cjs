const {test}=require('node:test');
const assert=require('node:assert/strict');
const {requestOrigin}=require('../lib/request-origin');
const {normalizeRequest}=require('../lib/project-request');
test('Public page context excludes private routes, query strings, external URLs and suspicious identifiers',()=>{
  for(const path of ['/','/conseils/travaux-bastia/','/conseils/travaux-porto-vecchio/','/deposer-une-demande/','/etre-rappele/','/travaux-energetiques/'])assert.equal(requestOrigin(path),path);
  for(const path of ['https://example.com/conseils/travaux-bastia/','//evil.com/','/admin/demandes/','/conseils/travaux-bastia/?email=test','/conseils/foo-0123456789/','/conseils/a/b/','/conseils/%20/','/api/submissions/',null,{}])assert.equal(requestOrigin(path),'');
});
test('Source context survives normalization of detailed webhook and stored request; absent is unknown',()=>{
  const data={name:'Test local',email:'test@example.invalid','Métiers demandés':'Plomberie',Projet:'Test',Commune:'Bastia','Page d’origine':'/conseils/travaux-bastia/'};
  const item=normalizeRequest({form_data:data});assert.equal(item.originPath,'/conseils/travaux-bastia/');assert.equal(normalizeRequest(item).originPath,item.originPath);
  assert.equal(normalizeRequest({form_data:{...data,'Page d’origine':'/admin/demandes/'}}).originPath,'');
  delete data['Page d’origine'];assert.equal(normalizeRequest({form_data:data}).originPath,'');
});

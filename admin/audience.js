(() => {
  const $ = id => document.getElementById(id);
  const login = $('audience-login'), panel = $('audience-panel'), status = $('audience-status');
  const format = new Intl.NumberFormat('fr-FR');
  let data, requestStats, csrf, busy = false;
  async function json(response) {
    const result = await response.json();
    if (!response.ok) {
      if (response.status === 401) {login.dataset.authenticated='false';panel.hidden = true; login.hidden = false; data = null;}
      throw Error(result.error || 'Statistiques indisponibles.');
    }
    if(response.ok)login.dataset.authenticated='true';
    return result;
  }
  function rows(id, values, columns) {
    const body = $(id); body.replaceChildren();
    for (const value of values) {
      const tr = document.createElement('tr');
      for (const column of columns) {const td = document.createElement('td'); td.textContent = column(value); tr.append(td);}
      body.append(tr);
    }
    if (!values.length) {
      const tr = document.createElement('tr'), td = document.createElement('td');
      td.colSpan = columns.length; td.textContent = 'Aucune donnée reçue pour cette période.'; tr.append(td); body.append(tr);
    }
  }
  async function loadPerformance(){
    const message=$('performance-status');
    try{
      const report=await json(await fetch('/api/audience?view=performance',{credentials:'same-origin',cache:'no-store'}));
      csrf=report.csrf;login.hidden=true;panel.hidden=false;
      const labels={ga4:'Google Analytics',searchConsole:'Search Console',metricool:'Metricool'};
      const metrics={sessions:'Sessions',users:'Utilisateurs actifs',keyEvents:'Événements clés',clicks:'Clics Google',impressions:'Impressions Google',facebookImpressions:'Impressions Facebook',instagramImpressions:'Impressions Instagram',tiktokImpressions:'Impressions TikTok',youtubeImpressions:'Impressions YouTube',publications:'Contenus publiés'};
      const values=[];
      for(const source of ['ga4','searchConsole','metricool']){
        const item=report.sources[source];
        if(!item){values.push({label:labels[source],value:'Pas de relevé synchronisé',period:'—',at:'—'});continue;}
        for(const row of item.rows)values.push({label:labels[source]+' — '+metrics[row.metric],value:row.value===null?'Indisponible':format.format(row.value)+(item.status==='limited'?' (partiel)':''),period:item.start+' → '+item.end,at:new Date(item.updatedAt).toLocaleString('fr-FR')});
      }
      rows('performance-rows',values,[r=>r.label,r=>r.value,r=>r.period,r=>r.at]);
      message.textContent='Relevés issus des applications connectées. Synchronisation continue serveur non activée. '+Object.values(report.sources).map(s=>s.note).join(' ');
    }catch(error){message.textContent=error.message;rows('performance-rows',[],[]);}
  }
  function renderRatio(){
    const samePeriod=data&&requestStats&&data.start===requestStats.start&&data.end===requestStats.end;
    $('acq-rate').textContent = samePeriod && Number.isFinite(requestStats.totalRequests) && Number.isFinite(data.visits) && data.visits>0 ? new Intl.NumberFormat('fr-FR',{style:'percent',maximumFractionDigits:2}).format(requestStats.totalRequests/data.visits) : 'Indisponible';
  }
  async function loadRequests(){
    requestStats=null;
    const ids=['audience-total','audience-callbacks','audience-details'];
    for(const id of ids)$(id).textContent='—';
    $('requests-status').textContent='Comptage des dossiers en cours…';
    try{
      const report=await json(await fetch('/api/audience?view=requests&days='+$('audience-period').value,{credentials:'same-origin',cache:'no-store'}));
      if(!['totalRequests','callbackRequests','detailRequests'].every(key=>Number.isSafeInteger(report[key])&&report[key]>=0)||report.totalRequests!==report.callbackRequests+report.detailRequests)throw Error('Comptage incomplet.');
      requestStats=report;
      login.hidden=true;panel.hidden=false;
      $('audience-total').textContent=format.format(report.totalRequests);
      $('audience-callbacks').textContent=format.format(report.callbackRequests);
      $('audience-details').textContent=format.format(report.detailRequests);
      const date=s=>new Date(s+'T00:00:00Z').toLocaleDateString('fr-FR',{timeZone:'UTC'});
      $('requests-status').textContent='Du '+date(report.start)+' au '+date(report.end)+' inclus (UTC).';
    }catch(error){requestStats=null;for(const id of ids)$(id).textContent='Indisponible';$('requests-status').textContent=error.message;}
    finally{renderRatio();}
  }
  async function load() {
    if (busy) return;
    busy = true; $('audience-period').disabled = true; $('audience-refresh').disabled = true; $('audience-export').disabled = true;
    status.textContent = 'Récupération des statistiques…';
    data=null;requestStats=null;$('audience-range').textContent='';renderRatio();
    const performance=loadPerformance(),requests=loadRequests();
    try {
      data = await json(await fetch(`/api/audience?days=${$('audience-period').value}`, {credentials: 'same-origin', cache: 'no-store'}));
      login.hidden = true; panel.hidden = false;
      $('audience-views').textContent = format.format(data.pageViews);
      $('audience-visits').textContent = format.format(data.visits);
      renderRatio();
      const date = s => new Date(`${s}T00:00:00Z`).toLocaleDateString('fr-FR', {timeZone: 'UTC'});
      $('audience-range').textContent = `Du ${date(data.start)} au ${date(data.end)} inclus.`;
      rows('audience-daily', [...data.daily].reverse(), [r => date(r.date), r => format.format(r.pageViews), r => format.format(r.visits)]);
      rows('audience-pages', data.pages, [r => r.path || '/', r => format.format(r.pageViews)]);
      rows('audience-sources', data.sources, [r => r.host || 'Origine non transmise', r => format.format(r.pageViews)]);
      status.textContent = `Dernière récupération : ${new Date(data.updatedAt).toLocaleString('fr-FR')}. Cache de 5 minutes maximum.`;

    } catch (error) {data = null; for(const id of ['audience-views','audience-visits','acq-rate'])$(id).textContent='Indisponible'; for(const id of ['audience-daily','audience-pages','audience-sources'])rows(id,[],[r=>r]); status.textContent = error.message; if(login.dataset.authenticated==='true'){login.hidden=true;panel.hidden=false;} }
    finally {await Promise.all([performance,requests]);busy=false;$('audience-period').disabled=false;$('audience-refresh').disabled=false;$('audience-export').disabled=!data&&!requestStats;renderRatio();}
  }
  login.addEventListener('submit', async event => {
    event.preventDefault(); if (busy) return;
    const button = login.querySelector('button'); button.disabled = true;
    try {
      await json(await fetch('/api/editorial', {method: 'POST', credentials: 'same-origin', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({action: 'login', password: $('audience-password').value})}));
      $('audience-password').value = ''; await load();
    } catch (error) {status.textContent = error.message;}
    finally {button.disabled = false;}
  });
  $('audience-refresh').addEventListener('click', load);
  $('audience-period').addEventListener('change', load);
  $('audience-export').addEventListener('click', () => {
    if (!data&&!requestStats) return;
    const period=requestStats||data;
    const quote = value => `"${String(value).replace(/^[=+@\-\t\r]/, "'$&").replaceAll('"', '""')}"`;
    const records = [['Période UTC', period.start, period.end], ['Mesure', 'Valeur'], ['Pages vues', data?.pageViews ?? 'Indisponible'], ['Visites Cloudflare', data?.visits ?? 'Indisponible'], ['Total dossiers enregistrés', requestStats?.totalRequests ?? 'Indisponible'], ['Demandes de rappel enregistrées', requestStats?.callbackRequests ?? 'Indisponible'], ['Formulaires détaillés enregistrés', requestStats?.detailRequests ?? 'Indisponible'], [], ['Date UTC', 'Pages vues', 'Visites Cloudflare'], ...(data?.daily||[]).map(r => [r.date, r.pageViews, r.visits]), [], ['Page', 'Pages vues'], ...(data?.pages||[]).map(r => [r.path || '/', r.pageViews]), [], ['Origine', 'Pages vues'], ...(data?.sources||[]).map(r => [r.host || 'Origine non transmise', r.pageViews])];
    const url = URL.createObjectURL(new Blob(['\ufeff' + records.map(row => row.map(quote).join(';')).join('\r\n')], {type: 'text/csv;charset=utf-8'}));
    const a = document.createElement('a'); a.href = url; a.download = `TravauxCorse-statistiques-${period.start}-${period.end}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  $('performance-import').addEventListener('change',async event=>{
    const input=event.target,file=input.files[0];if(!file)return;
    try{
      if(file.size>30000)throw Error('Relevé trop volumineux.');
      if(!csrf)throw Error('Reconnectez-vous avant l’import.');
      const body=JSON.parse(await file.text());
      await json(await fetch('/api/audience?view=performance',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify(body)}));
      await loadPerformance();
    }catch(error){$('performance-status').textContent=error.message;}finally{input.value='';}
  });
  $('acq-campaign').addEventListener('submit' , event => {
    event.preventDefault();
    const name=$('acq-name').value.trim(), content=$('acq-content').value.trim();
    const valid=s=>/^[a-z][a-z0-9_-]{0,59}$/.test(s)&&!/\d{7,}/.test(s);
    if(!valid(name)||(content&&!valid(content))){$('acq-message').textContent='Utilisez uniquement des codes de campagne publics valides.';return;}
    const url=new URL('https://www.travauxcorse.com/deposer-une-demande/');
    url.searchParams.set('utm_source',$('acq-source').value);
    url.searchParams.set('utm_medium',$('acq-medium').value);
    url.searchParams.set('utm_campaign',name);
    if(content)url.searchParams.set('utm_content',content);
    $('acq-link').value=url.href;$('acq-qr').disabled=false;$('acq-message').textContent='Lien prêt à partager.';
  });
  $('acq-campaign').addEventListener('input',()=>{$('acq-link').value='';$('acq-qr').disabled=true;$('acq-message').textContent='Générez le lien après modification.';});
  $('acq-copy').addEventListener('click',async()=>{
    if(!$('acq-link').value)return;
    try{await navigator.clipboard.writeText($('acq-link').value);$('acq-message').textContent='Lien copié.';}
    catch{$('acq-link').select();$('acq-message').textContent='Copiez le lien sélectionné.';}
  });
  $('acq-qr').addEventListener('click',async()=>{
    const link=$('acq-link').value;if(!link)return;
    const button=$('acq-qr');button.disabled=true;
    try{
      const response=await fetch('/api/audience?qr='+encodeURIComponent(link),{credentials:'same-origin',cache:'no-store'});
      if(!response.ok)throw Error('QR code indisponible.');
      const blob=await response.blob(),url=URL.createObjectURL(blob),a=document.createElement('a');
      a.href=url;a.download='TravauxCorse-QR-partenaire.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
      $('acq-message').textContent='PDF téléchargé.';
    }catch(error){$('acq-message').textContent=error.message;}finally{button.disabled=false;}
  });
  setInterval(() => {if (!document.hidden && !panel.hidden) load();}, 300000);
  load();
})();

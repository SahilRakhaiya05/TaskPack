const $=s=>document.querySelector(s);
const dialog=$('#dialog');
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const icon=n=>'<i data-lucide="'+n+'"></i>';
const fmt=n=>n===undefined?'—':n<1000?n+' B':(n/1000).toFixed(2)+' kB';
const time=x=>new Date(x).toLocaleTimeString([], {hour12:false});
const date=x=>new Date(x).toLocaleString([], {month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
const tag=(text,style='',symbol='check')=>'<span class="pill '+style+'">'+icon(symbol)+esc(text)+'</span>';
const badge=r=>r?r.pass?tag('Passed'):tag('Failed','fail','x'):tag('Pending','idle','minus');
const btn=(id,name,symbol,cls='btn')=>'<button data-act="'+id+'" class="'+cls+'">'+icon(symbol)+name+'</button>';
const pages={overview:'Overview',lab:'Proof lab',workflows:'Workflows',history:'Run history',settings:'Settings'};
const getPage=()=>Object.hasOwn(pages,location.hash.slice(1))?location.hash.slice(1):'overview';
const phaseNames={online:'Recording online controls',before:'Checking offline access',repair:'Preparing a repair',after:'Testing the candidate',controls:'Checking failure detection',sweep:'Testing file removals',review:'Writing the report'};
const stages=Object.keys(phaseNames);
let data,run,selected='',last='',toastTimer;
const count=part=>part?.rows.filter(r=>r.pass).length;
const live=()=>run&&(run.id===data.busy||run.status==='running'||run.status==='queued');
const url=f=>'/runs/'+run.id+'/'+f;
const download=(file,label)=>'<a class="btn" href="'+url(file)+'" download="taskpack-'+run.id+'-'+file+'">'+icon('download')+label+'</a>';
function draw(){
  window.lucide.createIcons({attrs:{'aria-hidden':'true'}});
}
function toast(text){
  $('#toast').textContent=text;$('#toast').hidden=false;
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').hidden=true,4000);
}
function modal(title,body){
  dialog.innerHTML='<div class="dialoghead"><h2>'+esc(title)+'</h2><button class="icon" aria-label="Close" data-act="close">'+icon('x')+'</button></div><div class="dialogbody">'+body+'</div>';
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;draw();
}
function artwork(){
  let lines='';
  for(let i=0;i<42;i++){
    const y=i*6;
    lines+='<path d="M-30 '+(y+30)+' C100 '+(y-120)+' 165 '+(y+95)+' 285 '+(y+3)+' S475 '+(y-102)+' 595 '+(y-38)+'" fill="none" stroke="#9ee9bf" opacity="'+(0.07+i/600)+'" stroke-width=".75"/>';
  }
  return '<svg class="art" viewBox="0 0 540 220" preserveAspectRatio="xMaxYMid slice" aria-hidden="true"><defs><linearGradient id="fade"><stop stop-color="white" stop-opacity="0"/><stop offset=".46" stop-color="white"/></linearGradient><mask id="clip"><rect width="540" height="220" fill="url(#fade)"/></mask><linearGradient id="glass" x2=".9" y2="1"><stop stop-color="#65c8a3"/><stop offset="1" stop-color="#285853"/></linearGradient><linearGradient id="top" x1=".12" x2=".85" y2="1"><stop stop-color="#d2ffd5"/><stop offset="1" stop-color="#52d8a7"/></linearGradient></defs><g mask="url(#clip)">'+lines+'</g><g transform="translate(350,102)" stroke-linejoin="round">'+
    [41,17,-7].map((d,i)=>'<g transform="translate(0,'+d+')"><path d="M-92 -5 0 44 92 -5V5L0 54 -92 5Z" fill="'+(i===2?'#288667':'#16413c')+'" stroke="#68c8aa"/><path d="M-92 -5 0 -54 92 -5 0 44Z" fill="'+(i===2?'url(#top)':'url(#glass)')+'" stroke="'+(i===2?'#e4ffef':'#a6f6cf')+'" stroke-width="1.3"/><path d="M0 44v10" stroke="#abecd0"/></g>').join('')+
    '<path d="M-29 -9 -8 2 27 -19" stroke="#135241" stroke-width="8" stroke-linecap="round" fill="none"/><g stroke="#9fe4c7" fill="#183d39"><path d="M-91 13h-50l-27 -28h-39M92 15h35l20-20h42M0-61v-32" fill="none" stroke-dasharray="3 4"/><circle cx="-208" cy="-15" r="4"/><circle cx="147" cy="-5" r="4"/><circle cy="-91" r="4"/></g></g></svg>';
}
function runButtons(){
  if(live()&&!data.busy)return '<span class="pill idle">Running from CLI</span>';
  if(live())return btn('stop','Stop worker','square');
  if(data.busy)return btn('current','View active run','activity','btn primary');
  const resume=run&&['interrupted','failed'].includes(run.status);
  return (resume?btn('resume','Resume','rotate-ccw'):run?.review?download('report.md','Report'):'')+btn('new','Run check','play','btn primary');
}
function hero(){
  const done=run?.status==='done',review=run?.review;
  const n=run?.workflows.length;
  let title='Test a real disconnect',desc='Record online behavior, cut the connection and verify each offline task.',action=btn('new','Choose check','arrow-right'),eyebrow='Ready to run';
  if(done){
    const good=['Review patch','Verified'].includes(review.decision);
    const added=run.repair.added.length;
    title=good?'All '+n+' workflows pass offline':review.decision;
    desc=good?(added?added+' file'+(added===1?'':'s')+' added to the candidate cache. Review the change before merging.':'The original cache passed every selected check.'):'Review the test evidence and fix outstanding problems before deployment.';
    action=run.repair.patch?btn('diff','Review patch','git-pull-request'):btn('log','View evidence','list-checks');
    eyebrow=good?'Verified in Chromium':'Review required';
  }else if(run){
    title=live()?phaseNames[run.phase]||'Starting the worker':run.status==='failed'?'Check failed':'Check interrupted';
    desc=live()?(run.events.at(-1)?.message||'Preparing Chromium and Omega…'):'Completed stages are saved. Review the log before resuming.';
    action=btn('log','View run log','logs');
    eyebrow=live()?'Running · Omega':'Attention needed';
  }
  return '<section class="hero">'+artwork()+'<div class="eyebrow">'+esc(eyebrow)+'</div><h2>'+esc(title)+'</h2><p>'+esc(desc)+'</p>'+action+(live()?'<div class="stage">'+stages.filter(p=>p!=='sweep'||run.sweepRequested).map(p=>'<span class="'+(run.completed.includes(p)?'ok':p===run.phase?'on':'')+'"></span>').join('')+'</div>':'')+'</section>';
}
function metric(label,symbol,value,foot){
 return '<div class="box metric"><div class="metricline">'+icon(symbol)+label+'</div><strong>'+value+'</strong><p>'+esc(foot)+'</p></div>';
}
function metrics(){
 const n=run?.workflows.length||data.workflows.length;
 const number=p=>p?count(p)+' <small>/ '+n+'</small>':'—';
 const before=run?.before,after=run?.after;
 const size=after?.cache.bytes??before?.cache.bytes;
 const seconds=run?.finished?(Date.parse(run.finished)-Date.parse(run.started))/1000:null;
 return '<div class="metrics">'+metric('Original cache','wifi-off',number(before),before?n-count(before)+' failed offline':'Before repair')+metric('Candidate','circle-check',number(after),after?(count(after)===n?'All checks passed':'Review failures'):'After repair')+metric('Cache size','database',fmt(size),'Budget '+fmt(run?.budget||data.budget))+metric('Run time','timer',seconds?Math.floor(seconds/60)+'m '+Math.round(seconds%60)+'s':'—',run?.attempts>1?run.attempts===2?'Resumed once':'Resumed '+(run.attempts-1)+' times':run?.status==='done'?'Uninterrupted':'Browser + worker')+'</div>';
}
function table(){
 const items=run?.workflows||data.workflows;
 return '<section class="box"><div class="bar"><h2>Workflow results</h2><span class="summary">'+items.length+' tasks</span></div><div class="tablewrap"><table class="wftable"><thead><tr><th>Workflow</th><th class="optional">Online</th><th>Original</th><th>Candidate</th><th class="optional">Duration</th><th></th></tr></thead><tbody>'+
 items.map((name,i)=>{
   const r=run?.after?.rows[i];
   return '<tr class="row" data-act="inspect:'+i+'"><td><div class="inline"><span class="symbol">'+icon(['file-text','clipboard-check','package-search'][i]||'workflow')+'</span>'+esc(name)+'</div></td><td class="optional">'+badge(run?.online?.rows[i])+'</td><td>'+badge(run?.before?.rows[i])+'</td><td>'+badge(r)+'</td><td class="mono optional">'+(r?r.ms+' ms':'—')+'</td><td><div class="right"><button class="icon" aria-label="Inspect '+esc(name)+'" data-act="inspect:'+i+'">'+icon('chevron-right')+'</button></div></td></tr>';
 }).join('')+'</tbody></table></div></section>';
}
function events(all){
 return '<div class="timeline">'+[...run.events].reverse().slice(0,all?undefined:4).map(e=>'<div class="event"><span class="mono">'+time(e.time)+'</span><span>'+esc(e.message)+'</span></div>').join('')+'</div>';
}
function sweepPanel(){
 const sweep=run?.sweep;
 if(!sweep?.total)return '';
 const errors=sweep.falsePass+sweep.falseFail;
 const files=[...new Set(sweep.outcomes.map(x=>x.file))];
 return '<section class="box sweep"><div class="bar"><h2>'+icon('scan-line')+'File removal tests</h2>'+tag(errors?errors+' mismatches':'All predictions matched',errors?'fail':'',errors?'x':'check')+'</div>'+
 '<div class="panel"><p>'+sweep.probes+' selected probes · '+sweep.total+' exhaustive checks · '+(sweep.total-sweep.probes)+' probes avoided by the planner. Each cell shows what happened when one file was removed.</p></div><div class="tablewrap"><table><thead><tr><th>Removed file</th>'+run.workflows.map(name=>'<th>'+esc(name)+'</th>').join('')+'</tr></thead><tbody>'+
 files.map(file=>'<tr><td class="mono">'+esc(file)+'</td>'+sweep.outcomes.filter(x=>x.file===file).map(x=>'<td><div class="inline">'+(x.actual?tag('Works'):tag('Breaks','fail','x'))+'<span class="summary">'+esc(x.reason)+'</span></div></td>').join('')+'</tr>').join('')+'</tbody></table></div></section>';
}
function bottom(){
 if(!run)return '';
 return '<div class="grid"><section class="box"><div class="bar"><h2>'+icon('activity')+'Run activity</h2>'+btn('log','Full log','arrow-up-right','link')+'</div><div class="panel">'+events(false)+'</div></section><section class="box"><div class="bar"><h2>'+icon('git-branch')+'Repair details</h2>'+(run.repair?tag(run.repair.author,'idle','wrench'):'')+'</div><div class="panel stack">'+
 (run.repair?.added.length?'<div class="patchline">'+run.repair.added.map(p=>'+ '+esc(p)).join('<br>')+'</div>':'<p>No candidate changes recorded.</p>')+
 '<div class="footerline"><span class="muted">SonarQube Cloud</span>'+tag(run.review?.gate.status||'Pending','idle','cloud')+'</div>'+
 (run.controls?.length?'<p>'+run.controls.filter(x=>!x.pass).length+' of '+run.controls.length+' file removals caught.</p>':'')+'</div></section></div>';
}
function historyPage(){
 if(!data.history.length)return '<div class="box empty">No checks yet. Start a check to record results.</div>';
 return '<section class="box"><div class="tablewrap"><table><thead><tr><th>Started</th><th>Mode</th><th>Result</th><th class="optional">Worker starts</th><th></th></tr></thead><tbody>'+data.history.map(x=>'<tr class="row" data-act="select:'+x.id+'"><td>'+date(x.started)+'<div class="mono">'+x.id+'</div></td><td>'+esc(x.mode)+'</td><td>'+esc(x.decision||x.status)+'</td><td class="optional">'+x.attempts+'</td><td>'+btn('select:'+x.id,'Open','arrow-right','link')+'</td></tr>').join('')+'</tbody></table></div></section>';
}
function settings(){
 return '<div class="stack"><section class="box"><div class="bar"><h2>Project configuration</h2></div><div class="panel">'+[['Project',data.name],['Build directory',data.site],['Manifest',data.manifest],['Cache budget',fmt(data.budget)]].map(([k,v])=>'<div class="line"><span>'+k+'</span><code>'+esc(v)+'</code></div>').join('')+'<p>Edit <code>taskpack.json</code> in the project folder to point at your static build and define checks.</p></div></section>'+
 '<section class="box"><div class="bar"><h2>Integrations</h2>'+btn('refresh','Refresh','refresh-cw','link')+'</div><div class="panel">'+[['Tirion',data.connected?'Provider configured':'Not connected'],['SonarQube Cloud',data.gateConfigured?'Project configured':'Not connected'],['Omega Core','Installed']].map(([k,v])=>'<div class="line"><b>'+k+'</b>'+tag(v,v==='Not connected'?'idle':'','plug')+'</div>').join('')+'<p>Use Tirion’s provider setup and the environment variables documented in the README. This dashboard never asks for keys.</p></div></section></div>';
}
function render(){
 const page=getPage();
 $('#project').textContent=page==='lab'?'Open source':data.name;
 $('#place').textContent=pages[page];
 $('#service').textContent=data.busy?'Worker running':'Local runner';
 for(const a of document.querySelectorAll('nav a'))a.classList.toggle('active',a.hash==='#'+page);
 if(page==='lab'){
   $('#main').innerHTML='<div class="title"><div><h1>Proof lab</h1><p class="subtitle">Replay real offline failures, repairs and removal tests.</p></div>'+btn('setup','Connect an app','plus','btn primary')+'</div>'+lab();
   draw();return;
 }
 const heading=page==='overview'?'Offline readiness':pages[page];
 const desc=page==='settings'?'Project files and connections':page==='history'?'Select a saved check to inspect its evidence.':run?'Run '+run.id.slice(-6)+' · '+date(run.started)+' · '+(run.drill?'Crash drill':'Standard check'):'No previous checks';
 $('#main').innerHTML='<div class="title"><div><h1></h1><p class="subtitle">'+esc(desc)+'</p></div><div class="buttons">'+(page==='settings'?btn('setup','Connect an app','plus','btn primary'):(page==='overview'?'<a class="btn" href="#lab">'+icon('flask-conical')+'Proof lab</a>':'')+runButtons())+'</div></div>'+
 (run?.error&&page==='overview'?'<div class="notice">'+esc(run.error)+'</div>':'')+
 (page==='overview'?hero()+metrics()+table()+bottom()+sweepPanel():page==='history'?historyPage():page==='settings'?settings():table()+sweepPanel()+bottom());
 $('#main h1').textContent=heading;
 draw();
}
function inspect(i,which){
 const name=(run?.workflows||data.workflows)[i];
 if(!run?.online?.rows[i])return toast('No evidence yet. Run a check first.');
 const parts=[['online','Online'],['before','Original'],['after','Candidate']].filter(([key])=>run[key]?.rows[i]);
 which=which||parts.at(-1)[0];
 const row=run[which].rows[i];
 modal(name,'<div class="footerline"><div class="tabs">'+parts.map(([key,label])=>'<button class="btn '+(which===key?'active':'')+'" data-act="inspect:'+i+':'+key+'">'+label+'</button>').join('')+'</div>'+badge(row)+'</div>'+
 '<img src="'+url(row.img)+'" alt="Chromium screenshot for '+which+'">'+(row.error?'<div class="notice">'+esc(row.error)+'<br>Unavailable: '+esc(row.misses.join(', ')||'see screenshot')+'</div>':'')+
 '<div><h3>Loaded files · '+row.ms+' ms</h3><div class="mono">'+row.requests.map(esc).join('<br>')+'</div></div>');
}
function options(){
 const choice=(key,title,text,checked,disabled)=>'<label class="choice"><input name="mode" type="radio" value="'+key+'" '+(checked?'checked':'')+' '+(disabled?'disabled':'')+'><span><b>'+title+'</b><small>'+text+'</small></span></label>';
 modal('Run an offline check','<p>Open '+esc(data.name)+' in clean Chromium sessions, then disconnect the origin. Changes stay in the run folder.</p>'+
   choice('rules','Manifest repair','Add observed missing files using a deterministic rule. No model calls.',true,false)+
   choice('tirion','Tirion repair',data.connected?'Send asset paths and task names to your configured model. Provider usage may cost money.':'Connect a provider in Tirion to enable this mode.',false,!data.connected)+
   choice('audit','Audit only','Check the current manifest without proposing changes.',false,false)+
   '<label class="inline"><input type="checkbox" id="sweep"> Compare selective testing with every single-file removal</label><label class="inline"><input type="checkbox" id="drill"> Crash the worker after the offline test and auto-resume</label><div class="right">'+btn('start','Start check','play','btn primary')+'</div>');
}
async function request(route){
 const response=await fetch('/api/'+route,{method:'POST',headers:{'X-TaskPack':'dashboard'}});
 const body=await response.json();
 if(!response.ok)throw Error(body.error||'Request failed');
 return body;
}
async function act(action){
 const [key,value,stage]=action.split(':');
 if(key==='close')return dialog.close();
 if(key==='case'){chooseCase(Number(value));return render()}
 if(key==='stage'){chooseStage(Number(value));return render()}
 if(key==='setup')return setupForm();
 if(key==='traces')return showTraces();
 if(key==='enlarge')return modal('Browser evidence','<img class="capture" alt="Recorded task" src="'+esc($('.frame img').src)+'">');
 if(key==='new')return options();
 if(key==='inspect')return inspect(Number(value),stage);
 if(key==='diff')return modal('Candidate patch','<div class="inline">'+tag(run.repair.author,'idle','wrench')+'<span>Source manifest unchanged</span></div><pre>'+esc(run.review.diff)+'</pre><p>Review this patch before applying it. Project gate status does not approve the candidate.</p><div class="footerline">'+download('candidate.json','Manifest')+download('repair.patch','Patch')+'</div>');
 if(key==='log')return modal('Run '+run.id,events(true)+'<div class="footerline">'+download('state.json','Evidence JSON')+(run.review?download('report.md','Report'):'')+'</div>');
 if(key==='refresh'){await request('refresh');toast('Integration status refreshed')}
 if(key==='start'){
   const mode=dialog.querySelector('input[name=mode]:checked').value;
   const drill=$('#drill').checked,sweep=$('#sweep').checked;
   dialog.close();
   const response=await request('start?mode='+mode+'&drill='+Number(drill)+'&sweep='+Number(sweep));
   selected=response.id;
 }
 if(key==='resume'){await request('resume?id='+run.id);toast('Restoring completed stages…')}
 if(key==='stop')return modal('Stop the worker?','<p>Completed stages are saved. An unfinished stage may run again when resumed.</p><div class="right">'+btn('confirmstop','Stop now','square','btn primary')+'</div>');
 if(key==='confirmstop'){dialog.close();await request('stop?id='+run.id)}
 if(key==='select')selected=value;
 if(key==='current')selected=data.busy;
 if(['start','select','current','resume'].includes(key))location.hash='overview';
 await refresh(true);
}
let serial=0;
async function refresh(force=false){
 const seq=++serial;
 try{
   const response=await fetch('/api/state?id='+selected);
   const next=await response.json();
   if(!response.ok)throw Error(next.error||'Unable to load project');
   if(seq!==serial)return;
   data=next;run=data.selected;
   const stamp=[getPage(),data.busy,data.connected,run?.id,run?.updated,data.history.length].join('|');
   if(force||stamp!==last){render();last=stamp}
 }catch(e){$('#service').textContent='Runner unavailable';if(!data)$('#main').textContent=e.message}
}
document.addEventListener('click',e=>{
 const action=e.target.closest('[data-act]')?.dataset.act;
 if(action)act(action).catch(e=>toast(e.message));
});
window.addEventListener('hashchange',()=>{dialog.close();void refresh(true);window.scrollTo(0,0)});
void refresh(true);setInterval(()=>refresh(),1800);

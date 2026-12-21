let activeCase=0,activeStage=2;
const gh='https://github.com/';
const repoURL=gh+'SahilRakhaiya05/TaskPack';
const outbound=(href,name)=>'<a class="link" href="'+esc(href)+'" target="_blank" rel="noopener noreferrer">'+esc(name)+icon('arrow-up-right')+'</a>';
function lab(){
 const cases=data.proofs;
 if(!cases.length)return '<p>No verified upstream reports in this checkout.</p>';
 const item=cases[activeCase];
 const stage=item.stages[activeStage];
 const tasks=['Online','Offline','Patched','File removed'];
 const descriptions=[
   'The original task works with the server available.',
   'The original service worker serves the page, but the task breaks.',
   'A fresh installation passes with the candidate service worker.',
   'Removing '+item.omit+' makes the task fail again.'];
 const switching=cases.map((x,i)=>'<button class="choice" aria-pressed="'+(i===activeCase)+'" data-act="case:'+i+'">'+icon(x.id==='sai'?'calendar-days':'braces')+esc(x.repo.split('/')[1])+'</button>').join('');
 const rail=item.stages.map((s,i)=>'<button class="probe" aria-pressed="'+(i===activeStage)+'" data-act="stage:'+i+'"><span class="'+(s.pass?'pass':'miss')+'">'+icon(s.pass?'check':'x')+'</span>'+tasks[i]+'</button>').join('');
 const moves=item.add.map(x=>'<li>'+icon('plus')+'<code>'+esc(x)+'</code></li>').join('');
 const src='/proof/'+item.id+'/'+stage.label+'.png';
 return `<div class="labbar"><div class="switching">${switching}</div>${outbound(repoURL+'/actions/runs/'+item.run,'GitHub run')}</div>
 <div class="labgrid"><section class="box playback"><div class="labtitle"><div class="eyeline">RECORDED IN CHROMIUM</div><h2>${esc(item.task)}</h2></div>
 <div class="probes">${rail}</div>
 <div class="frame ${item.id}"><button data-act="enlarge" aria-label="Enlarge screenshot"><img alt="${tasks[activeStage]} screenshot of ${esc(item.task)}" src="${src}"></button></div>
 <div class="caption">${badge(stage)}<p>${esc(descriptions[activeStage])}</p></div></section>
 <div class="sidecards"><section class="box labside"><div class="eyeline">ORIGINAL WORKER</div><h2>${item.misses.length} offline request errors</h2><p>${outbound(gh+item.repo+'/tree/'+item.revision,item.repo+' · '+item.revision.slice(0,7))}</p>
 <hr><div class="eyeline">TIRION PROPOSAL</div><h2>${item.add.length} cache additions</h2>
 <ul>${moves}</ul><p>${item.remaining.length?'Still observed '+item.remaining.length+' request errors.':'No failed tracked requests during replay.'}</p>
 <hr><div class="eyeline">OMEGA WITNESS</div><h3>What breaks without this file?</h3><p class="mono">${esc(item.omit)}</p>${btn('stage:3','Replay removal','undo-2','link')}
 </section><section class="box labside"><h3>Historical regression</h3><p>Only this task was tested on this revision. No upstream changes were published.</p>${item.id==='sai'?'<p>Navigation only. Escape closed the menu. Clicking close also failed online. The external timetable was unavailable. An unrelated banner error persisted. One timestamped URL was redundant.</p>':''}${btn('traces','View agent traces','fingerprint','link')}</section></div>
 <section class="box comparison"><div class="bar"><h2>Can a simpler rule fix it?</h2>${outbound(repoURL+'/actions/runs/'+item.compareRun,'Compare')}</div><div class="tablewrap"><table><thead><tr><th>Rule</th><th>Added</th><th>Task</th><th>Misses</th></tr></thead><tbody>${item.strategies.map(row=>'<tr><td>'+esc(({observed:'Failed requests only',paths:'Ignore URL versions',stable:'Stable exact URLs'})[row.label])+'</td><td>'+row.files+'</td><td>'+badge(row)+'</td><td>'+row.misses+'</td></tr>').join('')}</tbody></table></div></section></div>`;
}
function showTraces(){
 const item=data.proofs[activeCase];
 modal('Run evidence','<p>Repairer</p><code>'+esc(item.repairTrace)+'</code><p>Witness</p><code>'+esc(item.witnessTrace)+'</code><p>TaskPack revision</p>'+outbound(repoURL+'/commit/'+item.commit,item.commit.slice(0,10))+outbound(repoURL+'/actions/runs/'+item.agentRun,'Agent run')+outbound(repoURL+'/actions/runs/'+item.run,'Download patches from run artifacts'));
}
function setupForm(){
 modal('Connect a static app',`<p>Put a trusted static build in a subfolder of TaskPack. Pick one task that should still work offline.</p>
 <form id="projectForm"><label>Project name<input required name="project" placeholder="My web app"></label>
 <label>Build folder<input required name="site" value="dist"></label>
 <label>Entry document<input required name="entry" value="/index.html"></label>
 <label>Workflow name<input required name="task" placeholder="Open a saved checklist"></label>
 <label>Button selector (optional)<input name="selector" placeholder="#open"></label>
 <label>Result selector<input required name="result" placeholder="#detail"></label>
 <label>Expected visible text<input required name="expected" placeholder="3 items ready"></label>
 <label>Precached paths, one per line<textarea required name="files" rows="3">/index.html</textarea></label>
 <p>Save both files at the project root after backing up existing configuration. Restart TaskPack. This creates a Workbox test worker. Existing custom workers need an adapter.</p>
 <output role="status"></output><div class="buttons"><button class="btn primary" name="save" value="taskpack.json">Get taskpack.json</button><button class="btn" name="save" value="precache.json">Get precache.json</button></div></form>`);
}
function exportProject(event){
 event.preventDefault();
 const fields=Object.fromEntries(new FormData(event.target));
 const filename=event.submitter.value;
 const files=[...new Set(fields.files.split('\n').map(s=>s.trim()).filter(Boolean))];
 const valid=x=>/^\/[\w./-]+$/.test(x)&&!x.includes('..')&&!x.includes('//');
 if(!valid(fields.entry)||!files.every(valid)||!valid('/'+fields.site))return event.target.querySelector("output").textContent="Use a relative build folder and paths starting with /";
 const config={name:fields.project,site:fields.site,manifest:'precache.json',entry:fields.entry,budget:5000000,workflows:[{name:fields.task,actions:fields.selector?[{click:fields.selector}]:[],assert:{selector:fields.result,text:fields.expected}}]};
 const anchor=document.createElement('a');
 anchor.href=URL.createObjectURL(new Blob([JSON.stringify(filename==='taskpack.json'?config:{files},null,2)+'\n'],{type:'application/json'}));
 anchor.download=filename;anchor.click();setTimeout(()=>URL.revokeObjectURL(anchor.href),1000);
}
document.addEventListener('submit',event=>{if(event.target.id==='projectForm')exportProject(event)});

function chooseCase(index){
 if(data.proofs[index]){activeCase=index;activeStage=2}
}
function chooseStage(index){
 if(data.proofs[activeCase].stages[index])activeStage=index;
}

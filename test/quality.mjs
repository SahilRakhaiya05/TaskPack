import {setTimeout as delay} from 'node:timers/promises';
const revision=process.env.GITHUB_SHA;
const project=process.env.SONAR_PROJECT_KEY;
if(!revision||!project)throw Error('Missing GitHub revision or Sonar project');
async function request(endpoint,params){
  const url=new URL('https://sonarcloud.io/api/'+endpoint);
  url.search=new URLSearchParams(params);
  const response=await fetch(url,{signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw Error('SonarQube Cloud HTTP '+response.status);
  return response.json();
}
let match;
for(let i=0;i<30&&!match;i++){
  if(i)await delay(10000);
  const result=await request('project_analyses/search',{project,ps:50});
  match=result.analyses.find(item=>item.revision===revision);
}
if(!match)throw Error('No analysis for '+revision);
const {projectStatus}=await request('qualitygates/project_status',{analysisId:match.key});
console.log({project,revision,analysis:match.key,status:projectStatus.status});
if(projectStatus.status!=='OK')throw Error('SonarQube gate did not pass');

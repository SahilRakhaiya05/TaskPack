// A prediction never substitutes for an independent check in a release decision.
export async function compare(files,baseline,measure,freeze){
  const plan=[];
  for(const file of files){
    let blocked=false;
    for(const row of baseline){
      const cell={file,index:row.index,name:row.name};
      if(!row.requests.includes(file)){
        plan.push({...cell,reason:'unobserved',predicted:true});
      }else if(blocked){
        plan.push({...cell,reason:'shared startup',predicted:false});
      }else{
        const result=await measure(file,row.index,'selection');
        blocked=result.startup&&!result.pass;
        plan.push({...cell,reason:'tested',predicted:result.pass});
      }
    }
  }
  freeze(plan);
  const outcomes=[];
  for(const cell of [...plan].reverse()){
    const {pass}=await measure(cell.file,cell.index,'exhaustive');
    outcomes.push({...cell,actual:pass});
  }
  return {
    probes:plan.filter(x=>x.reason==='tested').length,
    total:plan.length,
    falsePass:outcomes.filter(x=>!x.actual&&x.predicted).length,
    falseFail:outcomes.filter(x=>x.actual&&!x.predicted).length,
    outcomes:outcomes.reverse()
  };
}

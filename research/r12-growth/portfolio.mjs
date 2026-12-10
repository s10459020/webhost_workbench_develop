// Synthetic research only. Cost and demand weights are illustrative.
const actions={report:{cost:1},history:{cost:2},rawRead:{cost:5},archive:{cost:3,requires:['rawRead']},nativeHash:{cost:4},textDigest:{cost:1},adapter:{cost:6}};
const demands=[
{id:'inventory',weight:3,paths:[{need:['report']}]},
{id:'drift',weight:4,paths:[{need:['history','nativeHash']},{need:['history','textDigest'],when:'text'}]},
{id:'compare',weight:5,paths:[{need:['nativeHash']},{need:['textDigest'],when:'text'}]},
{id:'backup',weight:8,paths:[{need:['rawRead','archive'],when:'capacity'}]},
{id:'otherRuntime',weight:4,paths:[{need:['adapter','report']}]}
];
function evaluate(selected, facts, ds=demands){
 const set=new Set(selected);
 if(selected.some(a=>(actions[a].requires||[]).some(r=>!set.has(r))))return null;
 const rows=ds.map(d=>{const p=d.paths.map(x=>({condition:x.when?facts[x.when]??'U':'T',missing:x.need.filter(a=>!set.has(a))}));return {id:d.id,state:p.some(x=>x.condition==='T'&&!x.missing.length)?'T':p.every(x=>x.condition==='F')?'F':p.some(x=>x.condition==='U'&&!x.missing.length)?'U':'GAP',paths:p};});
 return {selected,cost:selected.reduce((n,a)=>n+actions[a].cost,0),value:rows.reduce((n,r,i)=>n+(r.state==='T'?ds[i].weight:0),0),rows};
}
function optimize(budget,facts,ds=demands){const keys=Object.keys(actions),all=[];for(let i=0;i<2**keys.length;i++){const r=evaluate(keys.filter((_,j)=>i&(1<<j)),facts,ds);if(r&&r.cost<=budget)all.push(r);}return all.sort((a,b)=>b.value-a.value||a.cost-b.cost||a.selected.join().localeCompare(b.selected.join()))[0];}
const assert=(name,test)=>({name,pass:!!test});
const text={text:'T',capacity:'F'},binary={text:'F',capacity:'F'};
const a=optimize(4,text),b=optimize(4,binary),c=optimize(8,{text:'T',capacity:'T'}),d=optimize(8,{text:'T',capacity:'U'});
const results=[assert('shared text route',a.selected.includes('textDigest')&&a.selected.includes('history')&&a.value===12),assert('binary cannot use text',b.value===5&&b.selected.includes('nativeHash')),assert('hard capacity excludes backup',evaluate(['rawRead','archive'],text).rows[3].state==='F'),assert('unknown capacity not credited',evaluate(['rawRead','archive'],{text:'T',capacity:'U'}).rows[3].state==='U'),assert('archive dependency enforced',evaluate(['archive'],text)===null),assert('shared report supports two demands',evaluate(['report','adapter'],text).value===7),assert('budget respected',[a,b,c,d].every((x,i)=>x.cost<=[4,4,8,8][i])),assert('new demand changes optimum',optimize(4,text,[{id:'onlyBackup',weight:100,paths:[{need:['rawRead','archive'],when:'capacity'}]}]).cost===0),assert('unknown is not zero feasibility',d.rows.find(r=>r.id==='backup').paths[0].condition==='U')];
export {actions,demands,evaluate,optimize,results};
console.log(JSON.stringify({results,scenarios:{a,b,c,d}},null,2));

'use strict';
const monthNames = ['January','February','March','April','May','June'];
const monthDays = [31,28,31,30,31,30];
const departments = ['General medicine','Surgery','Cardiology','Orthopaedics'];
const branches = ['Clifton','Gulshan','North Nazimabad','Saddar'];
const integer = value => value.toLocaleString('en-US',{maximumFractionDigits:0});
const pct = value => value.toFixed(1)+'%';
const cash = value => (value/1e6).toFixed(1)+'M';
const records = { hospital:[],banking:[] };
const admissionsBase = [215,172,135,113];
const capacity = [46,32,25,26];
const exposuresBase = [142,113,94,82];
for(let m=0;m<monthNames.length;m++){
 departments.forEach((name,i)=>{
  const available = capacity[i]*monthDays[m];
  const admissions = admissionsBase[i]+m*(5+i)+[0,7,-3,9,-2,5][(m+i)%6];
  const discharges = admissions-[2,-3,4,1,-1,3][(i+m)%6];
  const occupied = Math.round(available*([.75,.69,.81,.65][i]+.009*m+[0,.018,-.01,.013][(i+m)%4]));
  const stay = Math.round(discharges*([4.9,3.8,4.1,4.6][i]+[0,-.12,.04,.16][(i+m)%4]));
  records.hospital.push({name,m,admissions,discharges,available,occupied,stay});
 });
 branches.forEach((name,i)=>{
  const balance = Math.round((exposuresBase[i]+m*(2.1+i*.26)+[.2,.8,-.7,1.4][(i+m)%4])*1e6);
  const issued = Math.round((8.5+i*1.15+m*.42+[.2,-.6,.1,.75][(i+m)%4])*1e6);
  const overdue = Math.round(balance*([.026,.035,.022,.041][i]+[0,.0015,-.0008,.0021][(i+m)%4]));
  records.banking.push({name,m,balance,issued,overdue});
 });
}
const schemas = {
 hospital:{
  units:departments,all:'All departments',label:'department',keys:['admissions','discharges','available','occupied','stay'],
  metrics:[
   ['Admissions',r=>r.admissions,integer,'count'],['Discharges',r=>r.discharges,integer,'count'],
   ['Bed occupancy',r=>100*r.occupied/r.available,pct,'points'],['Average stay',r=>r.stay/r.discharges,x=>x.toFixed(1)+' days','days']
  ],trendMetric:0,barsMetric:2,trendName:'Monthly admissions',barsName:'Bed occupancy by department',barLimit:100,
  columns:[['Admissions',r=>integer(r.admissions)],['Discharges',r=>integer(r.discharges)],['Occupied bed-days',r=>integer(r.occupied)],['Available bed-days',r=>integer(r.available)],['Occupancy',r=>pct(100*r.occupied/r.available)],['Avg stay (days)',r=>(r.stay/r.discharges).toFixed(1)]],
  definitions:'Bed occupancy divides occupied bed-days by available bed-days. Average stay divides total stay days for discharged patients by discharges. All figures are fictional aggregate operating data.'
 },
 banking:{
  units:branches,all:'All branches',label:'branch',keys:['balance','issued','overdue'],
  metrics:[
   ['Outstanding · PKR',r=>r.balance,cash,'cash'],['New lending · PKR',r=>r.issued,cash,'cash'],
   ['30+ days overdue · PKR',r=>r.overdue,cash,'cash'],['Overdue share',r=>100*r.overdue/r.balance,pct,'points']
  ],trendMetric:0,barsMetric:3,trendName:'Month-end outstanding balance',barsName:'Overdue share by branch',barLimit:null,
  columns:[['Outstanding (PKR M)',r=>(r.balance/1e6).toFixed(2)],['New lending (PKR M)',r=>(r.issued/1e6).toFixed(2)],['Overdue balance (PKR M)',r=>(r.overdue/1e6).toFixed(2)],['Overdue share',r=>pct(100*r.overdue/r.balance)]],
  definitions:'Overdue balance is the month-end outstanding principal of loans at least 30 days past due. Overdue share divides that balance by total outstanding principal. New lending measures funds disbursed during the month. All balances are fictional.'
 }
};
function rowsFor(report,month,unit='all'){
 return records[report].filter(row=>row.m===month && (unit==='all'||row.name===unit));
}
function aggregate(rows,keys){
 const total={};
 for(const key of keys)total[key]=rows.reduce((sum,row)=>sum+row[key],0);
 return total;
}
function comparison(value,prior,kind){
 if(prior===null)return 'First month in sample';
 const diff=value-prior;
 const sign=diff>=0?'+':'−';
 const amount=Math.abs(diff);
 let delta=integer(amount);
 if(kind==='cash')delta='PKR '+(amount/1e6).toFixed(2)+'M';
 if(kind==='points')delta=amount.toFixed(2)+' pp';
 if(kind==='days')delta=amount.toFixed(2)+' days';
 return sign+delta+' vs prior month';
}
function drawTrend(points,format){
 const top=24,baseline=158,left=62,right=492;
 const max=Math.max(1,...points.map(point=>point.value))*1.15;
 const coords=points.map((p,i)=>[left+(right-left)*(points.length===1?.5:i/(points.length-1)),baseline-(baseline-top)*p.value/max]);
 const label=points.map(p=>p.label+' '+format(p.value)).join(', ');
 const grid=[0,.5,1].map(frac=>{
  const y=baseline-(baseline-top)*frac;
  return '<path d="M '+left+' '+y+' H '+right+'" stroke="#dce4ec"/><text x="'+(left-8)+'" y="'+(y+4)+'" text-anchor="end">'+format(max*frac)+'</text>';
 }).join('');
 const path=coords.map(p=>p.join(',')).join(' ');
 const marks=coords.map(([x,y],i)=>'<circle cx="'+x+'" cy="'+y+'" r="4" fill="white" stroke="var(--accent)" stroke-width="3"><title>'+points[i].label+' · '+format(points[i].value)+'</title></circle><text text-anchor="middle" x="'+x+'" y="181">'+points[i].label.slice(0,3)+'</text>').join('');
 return '<svg role="img" aria-label="'+label+'" viewBox="0 0 525 194" font-family="Segoe UI,Arial,sans-serif" font-size="15" fill="#52677a">'+grid+'<polygon points="'+coords[0][0]+','+baseline+' '+path+' '+coords.at(-1)[0]+','+baseline+'" fill="var(--soft)"/><polyline points="'+path+'" fill="none" stroke="var(--accent)" stroke-width="3.5"/>'+marks+'</svg>';
}
function init(report){
 const schema=schemas[report], el=id=>document.getElementById(id);
 const month=el('month'),unit=el('unit');
 month.innerHTML=monthNames.map((name,i)=>'<option value="'+i+'">'+name+' 2026</option>').join('');
 unit.innerHTML='<option value="all">'+schema.all+'</option>'+schema.units.map(name=>'<option>'+name+'</option>').join('');
 month.value='5';
 el('definitions').textContent=schema.definitions;
 el('trend-title').textContent=schema.trendName;
 el('bars-title').textContent=schema.barsName;
 function render(){
  const m=Number(month.value),u=unit.value,scope=u==='all'?schema.all:u;
  const rows=rowsFor(report,m,u),total=aggregate(rows,schema.keys);
  const previous=m>0?aggregate(rowsFor(report,m-1,u),schema.keys):null;
  el('kpis').innerHTML=schema.metrics.map(([title,get,fmt,kind])=>'<article class="kpi"><h2>'+title+'</h2><strong>'+fmt(get(total))+'</strong><small>'+comparison(get(total),previous?get(previous):null,kind)+'</small></article>').join('');
  const [,getTrend,fmtTrend]=schema.metrics[schema.trendMetric];
  const points=monthNames.slice(0,m+1).map((label,i)=>({label,value:getTrend(aggregate(rowsFor(report,i,u),schema.keys))}));
  el('trend-note').textContent=scope+' · '+(report==='hospital'?'Inpatient admissions':'PKR millions');
  el('chart').innerHTML=drawTrend(points,fmtTrend);
  const [,getBar,fmtBar]=schema.metrics[schema.barsMetric];
  const series=rows.map(row=>({name:row.name,value:getBar(row)})).sort((a,b)=>b.value-a.value);
  const limit=schema.barLimit||Math.ceil(Math.max(...series.map(s=>s.value)));
  el('bars-note').textContent=monthNames[m]+' 2026 · Scale 0–'+limit+'%';
  el('bars').innerHTML=series.map(r=>'<div><div class="bar-head"><span>'+r.name+'</span><strong>'+fmtBar(r.value)+'</strong></div><div class="track"><i style="width:'+(100*r.value/limit)+'%"></i></div></div>').join('');
  const cells=row=>schema.columns.map(([,fmt])=>'<td>'+fmt(row)+'</td>').join('');
  const label=schema.label[0].toUpperCase()+schema.label.slice(1);
  el('table').innerHTML='<thead><tr><th scope="col">'+label+'</th>'+schema.columns.map(([title])=>'<th scope="col">'+title+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr><th scope="row">'+r.name+'</th>'+cells(r)+'</tr>').join('')+'</tbody><tfoot><tr><th scope="row">Selected total</th>'+cells(total)+'</tr></tfoot>';
  el('scope').textContent=monthNames[m]+' 2026 · '+scope;
  el('announce').textContent='Showing '+scope+' for '+monthNames[m]+' 2026.';
  el('reset').disabled=m===5&&u==='all';
 }
 month.addEventListener('change',render);
 unit.addEventListener('change',render);
 el('reset').addEventListener('click',()=>{month.value='5';unit.value='all';render();});
 render();
}
if(typeof document!=='undefined')init(document.body.dataset.report);
if(typeof module!=='undefined')module.exports={records,schemas,rowsFor,aggregate,monthNames,init,drawTrend};

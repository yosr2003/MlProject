import raw from './research-data.json';
import {DatasetInfo,BenchmarkMetric,HistoricalMetric,RobustMetric,ResearchCurve} from './models';
export const DATASETS:DatasetInfo[]=raw.datasets as DatasetInfo[];
export const BENCHMARK=raw.benchmark as BenchmarkMetric[];
export const HISTORICAL=raw.historical as HistoricalMetric[];
export const ROBUST=raw.robust as RobustMetric[];
export const CURVES=raw.curves as Record<string,Record<string,ResearchCurve>>;
export const ARTICLE=raw.article;
export const researchDataset=(id:string)=>DATASETS.find(d=>d.id===id);

export async function loadResearch(){
 try{const r=await fetch('/api/research',{credentials:'same-origin'});if(!r.ok)return;const v=await r.json();
 const live=new Set(['D1','D2','D3','D4','D4_baseline']);
 for(const [list,source,key] of [[DATASETS,v.datasets,'id'],[BENCHMARK,v.benchmark,'Dataset'],[HISTORICAL,v.historical,'Dataset'],[ROBUST,v.robust,'Dataset'],[ARTICLE,v.article,'Dataset']] as [any[],any[],string][]){if(Array.isArray(source))list.splice(0,list.length,...source,...list.filter(x=>!live.has(x[key])));}
 if(v.curves)Object.assign(CURVES,v.curves);
 }catch{/* the bundled research snapshots remain available */}
}

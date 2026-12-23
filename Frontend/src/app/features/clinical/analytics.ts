import {Assessment,Patient,Appointment} from '../../core/models';
import {ASSESSMENTS,CATEGORIES,assessmentById} from '../../core/assessments';
import {ageOf,localDate} from '../../core/store.service';
import {ChartSeries,PALETTE} from '../../shared/ui';
export function categoryCounts(items:Assessment[]):number[]{return CATEGORIES.map(c=>items.filter(a=>assessmentById(a.schemaId)?.category===c.id).length);}
export const categoryLabels=CATEGORIES.map(c=>c.short);
export function reviewCounts(items:Assessment[]){return ['Draft','Reviewed','Published'].map(s=>items.filter(a=>a.status===s).length);}
export function monthSeries(items:{date:string}[],months=6){const labels:string[]=[],values:number[]=[];for(let i=months-1;i>=0;i--){const now=new Date();now.setMonth(now.getMonth()-i,1);labels.push(now.toLocaleString('en',{month:'short'}));const key=localDate(now).slice(0,7);values.push(items.filter(x=>x.date.startsWith(key)).length);}return{labels,values};}
export function bySex(patients:Patient[]){return ['Female','Male'].map(x=>patients.filter(p=>p.sex===x).length);}
export function ageCounts(patients:Patient[]){return [[0,29],[30,44],[45,59],[60,74],[75,120]].map(([a,b])=>patients.filter(p=>ageOf(p.dob)>=a&&ageOf(p.dob)<=b).length);}
export const ageLabels=['0–29','30–44','45–59','60–74','75+'];
export const appointmentLabels=['Pending','Confirmed','Completed','Cancelled'];
export function appointmentCounts(a:Appointment[]){return appointmentLabels.map(l=>a.filter(x=>x.status===l).length);}
export function binarySeries(a:Assessment[]):ChartSeries[]{return [{label:'Positive',color:'#dd855d',values:CATEGORIES.map(c=>a.filter(x=>assessmentById(x.schemaId)?.category===c.id&&x.predictedClass==='Positive').length)},{label:'Negative',color:'#5c97e9',values:CATEGORIES.map(c=>a.filter(x=>assessmentById(x.schemaId)?.category===c.id&&x.predictedClass==='Negative').length)}];}
export function labeledCounts(a:Assessment[]){return [...new Set(a.map(x=>x.schemaId))].map(id=>({name:(assessmentById(id)?.name||id)+' · '+(assessmentById(id)?.dataset||''),count:a.filter(y=>y.schemaId===id).length}));}

import {Component,computed,inject} from '@angular/core';
import {RouterLink} from '@angular/router';
import {UI} from '../../shared/ui';
import {StoreService} from '../../core/store.service';
import {assessmentById} from '../../core/assessments';
@Component({standalone:true,imports:[...UI,RouterLink],template:`
<div class="page-head"><div><h1>My medical history</h1><p>Your recorded health information and clinician-published assessments.</p></div><a class="outline" routerLink="/patient/profile"><lucide-icon name="edit" [size]="16"/>Edit profile</a></div>
@if(store.currentPatient();as p){<section class="card mb"><h2 class="mb">Recorded medical information</h2><div class="detail-grid">@for(f of fields();track f.label){<div class="detail-item"><small>{{f.label}}</small><strong>{{f.value||'Not recorded'}}</strong></div>}</div></section>}
<div class="grid g2 mb">@for(s of measurements();track s.label){<section class="card"><h2>{{s.label}}</h2><vs-chart type="line" [labels]="s.dates" [series]="[{label:s.label,values:s.values}]" [height]="220"/></section>}</div>
<section class="card"><h2 class="mb">Published assessment history</h2><div class="timeline">@for(a of records();track a.id){<div class="timeline-item"><div><small>{{a.date}}</small><h3>{{name(a.schemaId)}}</h3><p>{{store.doctorName(a.doctorId)}}</p></div><a class="outline sm" [routerLink]="['/patient/results',a.id]">View report</a></div>}@empty{<vs-empty title="No published assessments yet" message="Your clinician will share reviewed assessments here."/>}</div></section>`})
export class MedicalHistoryPage{
 store=inject(StoreService);records=computed(()=>this.store.visibleAssessments().slice().sort((a,b)=>b.date.localeCompare(a.date)));name(id:string){return assessmentById(id)?.name||id;}
 fields=computed(()=>{const p=this.store.currentPatient();return [{label:'Blood group',value:p?.bloodGroup},{label:'Previous history',value:p?.medicalHistory},{label:'Existing conditions',value:p?.conditions},{label:'Allergies',value:p?.allergies},{label:'Medication',value:p?.medications},{label:'Family history',value:p?.familyHistory},{label:'Smoking status',value:p?.smoking}];});
 measurements=computed(()=>{const result:{label:string;dates:string[];values:number[]}[]=[];const groups=new Map<string,{label:string;dates:string[];values:number[]}>();for(const a of this.records().slice().reverse()){const s=assessmentById(a.schemaId);for(const f of s?.fields||[]){if(!['chol','trestbps','Glucose','BMI','sc','hemo','ALT','AST'].includes(f.key)||typeof a.values[f.key]!=='number')continue;const key=s!.id+f.key;const entry=groups.get(key)||{label:f.label+(f.unit?' ('+f.unit+')':''),dates:[],values:[]};entry.dates.push(a.date);entry.values.push(Number(a.values[f.key]));groups.set(key,entry);}}return [...groups.values()];});
}

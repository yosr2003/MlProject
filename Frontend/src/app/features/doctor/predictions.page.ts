import {Component,inject,signal,computed,ViewChild,ElementRef} from '@angular/core';
import {ReactiveFormsModule,FormControl,FormRecord,Validators,FormsModule} from '@angular/forms';
import {Router,RouterLink,ActivatedRoute} from '@angular/router';
import {UI} from '../../shared/ui';
import {StoreService,ageOf} from '../../core/store.service';
import {ASSESSMENTS,HEART_SCHEMAS,CATEGORIES,assessmentById,patientSample,categoryFor} from '../../core/assessments';
import {AssessmentSchema} from '../../core/models';
import {FeedbackService} from '../../core/feedback.service';
@Component({standalone:true,imports:[...UI,RouterLink],template:`
<div class="page-head"><div><h1>New prediction</h1><p>Choose a specialty, then the clinical assessment appropriate to the submitted measurements.</p></div><span class="status">Academic demonstration</span></div>
<div class="stepper"><div class="step active"><span class="step-number">1</span> Choose disease</div><div class="step-line"></div><div class="step"><span class="step-number">2</span> Patient data</div><div class="step-line"></div><div class="step"><span class="step-number">3</span> Review result</div></div>
<div class="category-grid mb">@for(cat of categories;track cat.id){<button class="category-card" [class.selected]="selected()===cat.id" (click)="selectCategory(cat.id)"><div class="grow"><div class="caption-count">{{count(cat.id)}} pathways</div><h2>{{cat.name}}</h2><p>{{cat.description}}</p><div class="explore">Explore assessments <lucide-icon name="arrow-right" [size]="15"/></div></div><div class="medical-art" [class]="cat.image" role="img" [attr.aria-label]="cat.name+' illustration'"></div></button>}</div>
@if(selected()){<section class="card" #pathways><div class="card-title"><div><h2>{{selectedName()}}</h2><p>Choose an assessment or explore research data.</p></div><button class="icon-btn" (click)="selected.set('')" aria-label="Close assessment list"><lucide-icon name="x"/></button></div><div class="grid g2">@for(s of options();track s.id){<article class="assessment-option"><span class="list-icon"><lucide-icon [name]="s.task==='descriptive'?'database':'stethoscope'" [size]="20"/></span><div class="grow"><h3>{{s.name}}</h3><p>{{s.description}}</p><div class="row wrap mt"><vs-status [value]="s.availability"/><span class="small muted">{{s.datasets.join(' · ')}}</span></div><div class="actions"><a class="btn sm" [routerLink]="['/doctor/predictions/new',s.id]" [queryParams]="{patient:patientId}">{{s.task==='descriptive'?'View research data':'Start assessment'}} <lucide-icon name="arrow-right" [size]="13"/></a></div></div></article>}</div></section>}
`})
export class DiseaseSelectionPage{
 route=inject(ActivatedRoute);patientId=this.route.snapshot.queryParamMap.get('patient')||'';categories=CATEGORIES;selected=signal('cardio');options=computed(()=>ASSESSMENTS.filter(a=>a.category===this.selected()));selectedName=computed(()=>categoryFor(this.selected())?.name||'Available assessments');count(id:string){return ASSESSMENTS.filter(a=>a.category===id).length;}
 @ViewChild('pathways') pathways?:ElementRef<HTMLElement>;
 selectCategory(id:string){this.selected.set(id);setTimeout(()=>this.pathways?.nativeElement.scrollIntoView({behavior:'smooth',block:'nearest'}),20);}
}
@Component({standalone:true,imports:[...UI,RouterLink,ReactiveFormsModule,FormsModule],template:`
@if(schema;as s){
<div class="page-head"><div><a class="text-btn" routerLink="/doctor/predictions/new" [queryParams]="{patient:patientId()}"><lucide-icon name="arrow-left" [size]="15"/>Choose disease</a><h1>{{s.name}}</h1><p>{{s.description}}</p></div><vs-status [value]="s.availability"/></div>
<div class="stepper"><div class="step done"><span class="step-number"><lucide-icon name="check" [size]="15"/></span>Choose disease</div><div class="step-line"></div><div class="step active"><span class="step-number">2</span>Patient data</div><div class="step-line"></div><div class="step"><span class="step-number">3</span>Review result</div></div>
<div class="notice" [class.warning]="!s.dataset||s.dataset==='D4'"><lucide-icon name="info" [size]="18"/><div>{{s.note}} <a class="link" [routerLink]="['/doctor/datasets',s.representative]">View dataset details.</a></div></div>
@if(s.task!=='descriptive'){
<section class="card patient-select-card mt"><div class="card-title"><div><h2>Patient information</h2><p>Demographics are copied from the selected patient record.</p></div><button class="outline sm" (click)="loadSample()"><lucide-icon name="refresh-cw" [size]="15"/>Load sample measurements</button></div><div class="form-grid"><label class="field">Select patient *<select [ngModel]="patientId()" (ngModelChange)="choosePatient($event)"><option value="">Select an active patient</option>@for(p of store.visiblePatients();track p.id){@if(p.active){<option [value]="p.id">{{store.patientName(p.id)}} ({{p.id}})</option>}}</select></label><div class="row"><a class="outline" routerLink="/doctor/patients/new"><lucide-icon name="user-plus" [size]="17"/>Add patient</a>@if(patientId()){<a class="text-btn" [routerLink]="['/doctor/patients',patientId()]">View record</a>}</div></div></section>
}@else{<section class="card mt mb"><div class="between wrap"><div><h2>Research measurement preview</h2><p class="muted small mt">Explore sample input fields. This pathway is not an active clinical prediction service.</p></div><button class="outline" (click)="loadSample()">Load sample data</button></div></section>}
@if(s.id==='heart'){<section class="card mt mb"><label class="field">Heart disease model<select [ngModel]="s.dataset" (ngModelChange)="chooseDataset($event)"><option value="D1">D1 · 11 measurements</option><option value="D2">D2 · 13 measurements</option><option value="D3">D3 · 13 measurements (default)</option></select><small>One clinical pathway, separate trained models. Source codes differ by dataset.</small></label></section>}
<form [formGroup]="form" (ngSubmit)="run()">
 @for(g of groups;track g){<details class="accordion" open><summary>{{g}} <span class="muted small">· {{fields(g).length}} fields</span></summary><div class="form-grid">@for(f of fields(g);track f.key){<label class="field">{{f.label}} @if(s.task!=='descriptive'){*}
 @if(f.kind==='select'||f.kind==='boolean'){<select [formControlName]="f.key"><option value="">Select an option</option>@for(o of f.options;track o){<option [value]="o">{{o}}</option>}</select>}@else{<input type="number" step="any" [attr.min]="f.min??null" [attr.max]="f.max??null" [placeholder]="'Enter '+f.label.toLowerCase()" [formControlName]="f.key"/>}
 @if(f.unit){<small>Unit: {{f.unit}}</small>}@if(form.controls[f.key].invalid&&form.controls[f.key].touched){<small class="error">A valid value is required.</small>}</label>}</div></details>}
 @if(error()){<div class="notice warning" role="alert">{{error()}}</div>}<div class="form-bottom"><a class="outline" routerLink="/doctor/predictions/new" [queryParams]="{patient:patientId()}">Change disease</a>@if(s.task==='descriptive'){<a class="btn" [routerLink]="['/doctor/datasets',s.representative]">Explore dataset statistics <lucide-icon name="arrow-right" [size]="16"/></a>}@else{<button type="submit" class="btn" [disabled]="!s.dataset||busy()"><lucide-icon name="activity" [size]="17"/>{{busy()?'Running model…':s.dataset?'Run notebook model':'Static preview only'}}</button>}</div>
</form>
}@else{<section class="card"><vs-empty title="Assessment not found" message="Choose a supported pathway."><a class="btn mt" routerLink="/doctor/predictions/new">Choose assessment</a></vs-empty></section>}
`})
export class AssessmentFormPage{
 route=inject(ActivatedRoute);router=inject(Router);store=inject(StoreService);feedback=inject(FeedbackService);
 schema=assessmentById(this.route.snapshot.paramMap.get('assessmentType')||'');patientId=signal(this.route.snapshot.queryParamMap.get('patient')||'');error=signal('');busy=signal(false);
 form=new FormRecord<FormControl<string|number|null>>({});
 groups=[...new Set(this.schema?.fields.map(f=>f.group)||[])];
 constructor(){this.rebuild();}
 chooseDataset(d:string){this.schema=HEART_SCHEMAS[d];this.error.set('');this.rebuild();}
 rebuild(){this.form=new FormRecord<FormControl<string|number|null>>({});this.groups=[...new Set(this.schema?.fields.map(f=>f.group)||[])];for(const f of this.schema?.fields||[]){const validators=f.optional?[]:[Validators.required];if(f.min!==undefined)validators.push(Validators.min(f.min));if(f.max!==undefined)validators.push(Validators.max(f.max));this.form.addControl(f.key,new FormControl<string|number|null>(null,validators));}if(this.patientId()&&!this.store.canManagePatient(this.patientId()))this.patientId.set('');this.copyDemographics();}
 fields(g:string){return this.schema?.fields.filter(f=>f.group===g)||[];}
 choosePatient(id:string){this.patientId.set(id);this.copyDemographics();}
 copyDemographics(){const p=this.store.patient(this.patientId());if(!p)return;for(const k of ['age','Age'])if(this.form.controls[k])this.form.controls[k].setValue(ageOf(p.dob));if(this.form.controls['sex'])this.form.controls['sex'].setValue(this.schema?.dataset?(p.sex==='Female'?'0':'1'):p.sex);if(this.form.controls['Gender'])this.form.controls['Gender'].setValue(p.sex==='Female'?'0':'1');}
 loadSample(){const s=this.schema;if(!s)return;if(!this.patientId()&&s.task!=='descriptive'){const eligible=this.store.visiblePatients().find(p=>p.active&&(s.id!=='diabetes-lab'||p.sex==='Female'));if(eligible)this.patientId.set(eligible.id);}
 const p=this.store.patient(this.patientId());this.form.patchValue(patientSample(s,p?ageOf(p.dob):undefined,p?.sex));this.error.set('');this.feedback.show('Fictional sample measurements loaded.');}
 async run(){const schema=this.schema,p=this.store.patient(this.patientId());if(!schema?.dataset||this.busy())return;
 this.form.markAllAsTouched();if(!p||!p.active){this.error.set('Select an active patient.');return;}
 if(schema.id==='diabetes-lab'&&(p.sex!=='Female'||ageOf(p.dob)<18)){this.error.set('This specific cohort demonstration is limited to adult female patient records. Choose the symptom-based assessment instead.');return;}
 if(this.form.invalid){this.error.set('Complete all required measurements before running the demonstration.');return;}
 const values=Object.fromEntries(Object.entries(this.form.getRawValue()).filter((entry):entry is [string,string|number]=>entry[1]!==null&&entry[1]!==''));
 this.busy.set(true);const a=await this.store.predict(schema,p.id,values);this.busy.set(false);if(!a){this.error.set(this.store.error()||'This assessment is not available.');return;}this.router.navigate(['/doctor/predictions',a.id,'result']);}
}

import {Injectable, computed, signal} from '@angular/core';
import {Assessment,Appointment,Doctor,Patient,User,Role,Notice,AssessmentSchema,ReviewStatus,AppointmentStatus} from './models';
import {loadResearch} from './research';
export const SPECIALTIES=['Cardiology','Endocrinology','Hepatology','Nephrology','Dermatology','Ophthalmology'];
export const fullName=(p?:{firstName:string;lastName:string})=>p?p.firstName+' '+p.lastName:'Unknown';
export const initials=(name:string)=>name.trim().split(/\s+/).slice(0,2).map(s=>s[0]?.toUpperCase()||'').join('');
export const localDate=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
export function dayOffset(days:number){const d=new Date();d.setDate(d.getDate()+days);return localDate(d);}
export function ageOf(dob:string){if(!dob)return 0;const d=new Date(dob+'T00:00:00'),now=new Date();let age=now.getFullYear()-d.getFullYear();if(now.getMonth()<d.getMonth()||(now.getMonth()===d.getMonth()&&now.getDate()<d.getDate())) age--;return Math.max(0,age);}
const birth=(age:number)=>new Date(new Date().getFullYear()-age,4,12).toISOString().slice(0,10);
export const blankPatient=():Omit<Patient,'id'>=>({firstName:'',lastName:'',dob:'',sex:'Female',email:'',phone:'',address:'',city:'',postalCode:'',country:'',emergencyName:'',emergencyPhone:'',bloodGroup:'Unknown',medicalHistory:'',conditions:'',allergies:'',medications:'',familyHistory:'',smoking:'Unknown',observations:'',doctorId:'DOC-01',registered:localDate(),active:true});

interface State {users:User[];doctors:Doctor[];patients:Patient[];appointments:Appointment[];assessments:Assessment[];notices:Notice[];}
interface Bootstrap {

  currentUser: User;

  users: User[];

  doctors: Doctor[];

  patients: Patient[];

  assessments: Assessment[];

  appointments: Appointment[];
}
const empty=():State=>({users:[],doctors:[],patients:[],appointments:[],assessments:[],notices:[]});

@Injectable({providedIn:'root'})
export class StoreService{
 private state=signal<State>(empty());
 readonly users=computed(()=>this.state().users);
 readonly doctors=computed(()=>this.state().doctors);
 readonly patients=computed(()=>this.state().patients);
 readonly appointments=computed(()=>this.state().appointments);
 readonly assessments=computed(()=>this.state().assessments);
 readonly notices=computed(()=>this.state().notices);
 readonly userId=signal<string|null>(null);
 readonly user=computed(()=>this.users().find(u=>u.id===this.userId()&&u.active));
 readonly role=computed(()=>this.user()?.role);
 readonly currentPatient=computed(()=>this.patients().find(p=>p.id===this.user()?.refId));
 readonly visiblePatients=this.patients;
 readonly visibleAssessments=this.assessments;
readonly visibleAppointments = this.appointments;
 readonly visibleNotices=computed(()=>this.notices().filter(a=>a.userId===this.userId()));
 error=signal('');
 private update(fn:(state:State)=>State){this.state.update(fn);}
 private async request<T>(path:string,method='GET',body?:unknown):Promise<T|undefined>{
  try{const r=await fetch('/api'+path,{method,credentials:'same-origin',headers:body===undefined?{}:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
   if(!r.ok){const j=await r.json().catch(()=>({}));this.error.set(typeof j.detail==='string'?j.detail:JSON.stringify(j.detail||'Request failed'));if(r.status===401){this.state.set(empty());this.userId.set(null);}return undefined;}
   this.error.set('');return await r.json() as T;
  }catch{this.error.set('Cannot reach VitalSense API. Start the FastAPI backend and MySQL.');return undefined;}
 }
async restore() {

  const b = await this.request<Bootstrap>('/bootstrap');

  if (!b) {
    return false;
  }

  this.state.set({
    ...b,
    appointments: b.appointments || [],
    notices: []
  });

  this.userId.set(b.currentUser.id);

  if (b.currentUser.role !== 'patient') {
    await loadResearch();
  }

  return true;
}
 private async refresh(){const b=await this.request<Bootstrap>('/bootstrap');if(!b)return false;this.update(s=>({...s,...b}));this.userId.set(b.currentUser.id);return true;}
 async login(email:string,password:string){const u=await this.request<User>('/auth/login','POST',{email,password});return !!u&&await this.restore();}
 async logout(){await this.request('/auth/logout','POST');this.userId.set(null);this.state.set(empty());}

 patient(id:string){return this.patients().find(p=>p.id===id);}
 doctor(id:string){return this.doctors().find(p=>p.id===id);}
 doctorName(id:string){const d=this.doctor(id);return d?'Dr. '+fullName(d):'Unassigned';}
patientName(id: string) {

  const p = this.patient(id);

  return p
    ? fullName(p)
    : this.appointments()
        .find(a => a.patientId === id)
        ?.patientName || 'Unknown';
}
 assessment(id:string){return this.visibleAssessments().find(a=>a.id===id);}
 canManagePatient(id:string){return this.visiblePatients().some(p=>p.id===id);}
 private unique(prefix:string){return prefix+'-'+Date.now().toString(36).toUpperCase()+'-'+Math.random().toString(36).slice(2,5).toUpperCase();}
 private addNotice(userId:string,message:string){this.update(s=>({...s,notices:[{id:this.unique('N'),userId,message,date:localDate(),read:false},...s.notices]}));}
 markRead(){this.update(s=>({...s,notices:s.notices.map(n=>n.userId===this.userId()?{...n,read:true}:n)}));}
 async savePatient(input:Omit<Patient,'id'>,id?:string){const p=await this.request<Patient>('/patients'+(id?'/'+id:''),id?'PUT':'POST',input);if(p)await this.refresh();return p;}
 async archivePatient(id:string){const p=this.patient(id);return p?await this.savePatient({...p,active:!p.active},id):undefined;}
 async saveDoctor(input:Omit<Doctor,'id'>,id?:string){const d=await this.request<Doctor>('/doctors'+(id?'/'+id:''),id?'PUT':'POST',input);if(d)await this.refresh();return d;}
 async saveUser(input:Omit<User,'id'|'refId'|'registered'>,id?:string){if(!id)return false;const u=await this.request<User>('/users/'+id+'/status?active='+input.active,'PATCH');if(u)await this.refresh();return !!u;}
async saveAppointment(
  input: Omit<Appointment, 'id'>,
  id?: string
) {

  const user = this.userId();

  const {
    patientId,
    doctorId,
    specialty,
    date,
    time,
    reason
  } = input;

  const a = await this.request<Appointment>(

    '/appointments' + (id ? '/' + id : ''),

    id ? 'PUT' : 'POST',

    {
      patientId,
      doctorId,
      specialty,
      date,
      time,
      reason
    }

  );

  if (!a || this.userId() !== user) {
    return false;
  }

  this.update(s => ({
    ...s,

    appointments: id

      ? s.appointments.map(
          x => x.id === id ? a : x
        )

      : [a, ...s.appointments]
  }));

  return true;
}
async setAppointment(
  id: string,
  status: AppointmentStatus
) {

  const user = this.userId();

  const a = await this.request<Appointment>(

    '/appointments/' + id + '/status',

    'PATCH',

    { status }

  );

  if (!a || this.userId() !== user) {
    return false;
  }

  this.update(s => ({
    ...s,

    appointments: s.appointments.map(
      x => x.id === id ? a : x
    )
  }));

  return true;
}

 async predict(schema:AssessmentSchema,patientId:string,values:Record<string,string|number>){
  if(!schema.dataset)return undefined;
  const a=await this.request<Assessment>('/predictions','POST',{dataset:schema.dataset,patientId,values});
  if(a)this.update(s=>({...s,assessments:[a,...s.assessments]}));return a;
 }
 async saveReview(id:string,fields:{notes:string;conclusion:string;recommendations:string},status?:ReviewStatus){
  const a=await this.request<Assessment>('/predictions/'+id+'/review','PATCH',{...fields,status});
  if(a)this.update(s=>({...s,assessments:s.assessments.map(x=>x.id===id?a:x)}));return !!a;
 }
 async refreshAppointments() {

  const user = this.userId();

  const records = await this.request<Appointment[]>(
    '/appointments'
  );

  if (!records || this.userId() !== user) {
    return false;
  }

  this.update(s => ({
    ...s,
    appointments: records
  }));

  return true;
}
}

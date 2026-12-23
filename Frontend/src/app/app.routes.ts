import {inject} from '@angular/core';
import {Routes,Router,CanActivateFn,CanActivateChildFn} from '@angular/router';
import {StoreService} from './core/store.service';
import {Role} from './core/models';
import {ShellComponent} from './shared/shell';
const guard=(role:Role):CanActivateFn & CanActivateChildFn=>()=>{const s=inject(StoreService),r=inject(Router);return !s.user()?r.createUrlTree(['/login']):s.role()===role?true:r.createUrlTree(['/',s.role(),'dashboard']);};
const auth=(mode:string)=>({path:mode==='welcome'?'':mode,data:{mode},loadComponent:()=>import('./features/auth/auth.page').then(m=>m.AuthPage)});
const dashboard={path:'dashboard',loadComponent:()=>import('./features/clinical/dashboard.page').then(m=>m.DashboardPage)};
const patients=[{path:'patients',loadComponent:()=>import('./features/clinical/patients.page').then(m=>m.PatientsPage)},{path:'patients/new',loadComponent:()=>import('./features/clinical/patients.page').then(m=>m.PatientFormPage)},{path:'patients/:id/edit',loadComponent:()=>import('./features/clinical/patients.page').then(m=>m.PatientFormPage)}];
const appointments=[{path:'appointments',loadComponent:()=>import('./features/clinical/appointments.page').then(m=>m.AppointmentsPage)},{path:'appointments/new',loadComponent:()=>import('./features/clinical/appointments.page').then(m=>m.AppointmentFormPage)}];
const reports=[{path:'reports',loadComponent:()=>import('./features/clinical/results.page').then(m=>m.ReportsPage)},{path:'reports/:id',loadComponent:()=>import('./features/clinical/results.page').then(m=>m.ReportPage)}];
const research=[{path:'model-performance',loadComponent:()=>import('./features/research/models.page').then(m=>m.ModelsPage)},{path:'datasets',loadComponent:()=>import('./features/research/datasets.page').then(m=>m.DatasetsPage)},{path:'datasets/:id',loadComponent:()=>import('./features/research/datasets.page').then(m=>m.DatasetDetailPage)},{path:'statistics',loadComponent:()=>import('./features/clinical/statistics.page').then(m=>m.StatisticsPage)}];
const settings={path:'settings',loadComponent:()=>import('./features/settings/settings.page').then(m=>m.SettingsPage)};
const home={path:'',pathMatch:'full' as const,redirectTo:'dashboard'};
export const routes:Routes=[
 auth('welcome'),auth('login'),
 {path:'doctor',component:ShellComponent,canActivate:[guard('doctor')],canActivateChild:[guard('doctor')],children:[home,dashboard,...patients,{path:'patients/:id',loadComponent:()=>import('./features/clinical/patients.page').then(m=>m.PatientProfilePage)},...appointments,
 {path:'predictions/new',loadComponent:()=>import('./features/doctor/predictions.page').then(m=>m.DiseaseSelectionPage)},
 {path:'predictions/new/:assessmentType',loadComponent:()=>import('./features/doctor/predictions.page').then(m=>m.AssessmentFormPage)},
 {path:'predictions/:id/result',loadComponent:()=>import('./features/clinical/results.page').then(m=>m.ResultPage)},
 {path:'prediction-history',loadComponent:()=>import('./features/clinical/results.page').then(m=>m.HistoryPage)},...reports,...research,settings]},
 {path:'patient',component:ShellComponent,canActivate:[guard('patient')],canActivateChild:[guard('patient')],children:[home,dashboard,...appointments,...reports,
 {path:'results',loadComponent:()=>import('./features/clinical/results.page').then(m=>m.HistoryPage)},
 {path:'results/:id',loadComponent:()=>import('./features/clinical/results.page').then(m=>m.ReportPage)},
 {path:'medical-history',loadComponent:()=>import('./features/patient/medical-history.page').then(m=>m.MedicalHistoryPage)},
 {path:'profile',loadComponent:()=>import('./features/clinical/patients.page').then(m=>m.PatientFormPage)},settings]},
 {path:'admin',component:ShellComponent,canActivate:[guard('admin')],canActivateChild:[guard('admin')],children:[home,dashboard,...patients,...appointments,...research,settings,
 {path:'users',loadComponent:()=>import('./features/admin/management.page').then(m=>m.UsersPage)},
 {path:'doctors',loadComponent:()=>import('./features/admin/management.page').then(m=>m.DoctorsPage)},
 {path:'doctors/new',loadComponent:()=>import('./features/admin/management.page').then(m=>m.DoctorFormPage)},
 {path:'doctors/:id/edit',loadComponent:()=>import('./features/admin/management.page').then(m=>m.DoctorFormPage)},
 {path:'doctors/:id',loadComponent:()=>import('./features/admin/management.page').then(m=>m.DoctorDetailPage)},
 {path:'models',loadComponent:()=>import('./features/research/models.page').then(m=>m.ModelCatalogPage)},
 {path:'models/:id',loadComponent:()=>import('./features/research/models.page').then(m=>m.ModelDetailPage)}]},
 {path:'**',loadComponent:()=>import('./features/settings/settings.page').then(m=>m.NotFoundPage)}
];
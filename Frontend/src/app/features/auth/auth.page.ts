import {Component,inject,signal} from '@angular/core';
import {ActivatedRoute,Router,RouterLink} from '@angular/router';
import {FormBuilder,ReactiveFormsModule,Validators} from '@angular/forms';
import {UI} from '../../shared/ui';
import {StoreService,localDate} from '../../core/store.service';
@Component({standalone:true,imports:[...UI,RouterLink,ReactiveFormsModule],template:`
<div class="auth-page"><section class="auth-visual"><div><a routerLink="/"><vs-brand/></a><h1 style="margin-top:38px">Better insights.<br>Thoughtful clinical care.</h1><p>A unified workspace for academic model assessments, clinical review and research insights.</p></div><div class="medical-art doctor" role="img" aria-label="Illustration of a physician"></div><div class="auth-caption">VitalSense — Ensemble Learning research demonstration</div></section>
<section class="auth-content"><div class="auth-inner">
 @switch(mode){
 @case('welcome'){<h1>Welcome to VitalSense</h1><p class="welcome-copy">Explore an integrated clinical decision-support prototype with doctor, patient and administrator workspaces.</p><div class="stack"><a class="btn btn-lg" routerLink="/login">Sign in <lucide-icon name="arrow-right" [size]="18"/></a></div>}
 @case('login'){<h1>Welcome back</h1><p>Sign in to your clinical workspace.</p><form [formGroup]="loginForm" (ngSubmit)="submitLogin()"><label class="field">Email address<input type="email" formControlName="email" placeholder="you@vitalsense.demo" autocomplete="username"/></label><label class="field">Password<input type="password" formControlName="password" placeholder="Demo123!" autocomplete="current-password"/></label><div class="between"><label class="checkline"><input type="checkbox" formControlName="remember"/>Remember email</label></div>@if(error()){<div class="notice warning" role="alert">{{error()}}</div>}<button class="btn btn-wide btn-lg" type="submit">Sign in <lucide-icon name="arrow-right" [size]="17"/></button></form><div class="divider"></div><p class="muted small">Quick demo access · password: Demo123!</p><div class="demo-accounts"><button class="demo-account" (click)="demo('doctor')"><lucide-icon name="stethoscope" [size]="25"/>Doctor</button><button class="demo-account" (click)="demo('patient')"><lucide-icon name="user-round" [size]="25"/>Patient</button><button class="demo-account" (click)="demo('admin')"><lucide-icon name="shield-check" [size]="25"/>Administrator</button></div>}
 }
 <div class="auth-footer">Fictional data only · Not a medical diagnosis or production authentication system</div></div></section></div>`})
export class AuthPage{
 private route=inject(ActivatedRoute);router=inject(Router);store=inject(StoreService);fb=inject(FormBuilder);error=signal('');today=localDate();
 mode=this.route.snapshot.data['mode'] as string;
 loginForm=this.fb.nonNullable.group({email:[this.remembered(),[Validators.required,Validators.email]],password:['',Validators.required],remember:[false]});
 remembered(){try{return localStorage.getItem('vs-remember-email')||'';}catch{return '';}}
 async submitLogin(){const f=this.loginForm.getRawValue();if(this.loginForm.invalid||!await this.store.login(f.email,f.password)){this.error.set(this.store.error()||'Enter a valid email and password.');return;}try{if(f.remember)localStorage.setItem('vs-remember-email',f.email);else localStorage.removeItem('vs-remember-email');}catch{}this.router.navigate(['/',this.store.role(),'dashboard']);}
 demo(role:string){this.loginForm.patchValue({email:role+'@vitalsense.demo',password:'Demo123!'});this.submitLogin();}
}
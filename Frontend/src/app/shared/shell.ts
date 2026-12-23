import {Component,inject,signal} from '@angular/core';
import {Router,RouterLink,RouterLinkActive,RouterOutlet,NavigationEnd} from '@angular/router';
import {UI} from './ui';
import {StoreService} from '../core/store.service';
import {FeedbackService} from '../core/feedback.service';
const menus={
 doctor:[['dashboard','Dashboard','layout-dashboard'],['patients','Patients','users'],['appointments','Appointments','calendar-days'],['predictions/new','New prediction','plus'],['prediction-history','Prediction history','clock'],['statistics','Medical statistics','chart-no-axes-combined'],['model-performance','Model performance','activity'],['datasets','Datasets','database'],['reports','Reports','file-text'],['settings','Settings','settings']],
 patient:[['dashboard','Dashboard','layout-dashboard'],['appointments','My appointments','calendar-days'],['results','My results','clipboard-check'],['medical-history','Medical history','activity'],['reports','My reports','file-text'],['profile','My profile','user-round'],['settings','Settings','settings']],
 admin:[['dashboard','Dashboard','layout-dashboard'],['users','Users','users'],['doctors','Doctors','stethoscope'],['patients','Patients','user-round'],['appointments','Appointments','calendar-days'],['models','Prediction models','activity'],['datasets','Datasets','database'],['statistics','Statistics','chart-no-axes-combined'],['settings','Settings','settings']]
};
@Component({selector:'vs-shell',standalone:true,imports:[...UI,RouterOutlet,RouterLink,RouterLinkActive],template:`
<div class="workspace">
 @if(mobile()){<button class="mobile-overlay" aria-label="Close navigation" (click)="mobile.set(false)"></button>}
 <aside class="sidebar" [class.open]="mobile()">
  <a class="brand-link" [routerLink]="['/',role,'dashboard']"><vs-brand/></a>
  <div class="side-caption">{{role==='doctor'?'CLINICAL':role==='admin'?'ADMINISTRATION':'MY HEALTH'}}</div>
  <nav>@for(item of items;track item[0]){<a [routerLink]="['/',role,item[0]]" routerLinkActive="nav-active" [routerLinkActiveOptions]="{exact:item[0]==='dashboard'}" (click)="mobile.set(false)"><lucide-icon [name]="item[2]" [size]="19"/><span>{{item[1]}}</span></a>}</nav>
  <div class="sidebar-bottom">
   @if(role==='doctor'){<div class="side-note"><span class="mini-icon"><lucide-icon name="heart-pulse" [size]="18"/></span><strong>Clinical research demo</strong><small>D1–D4 models · D5–D16 preview</small></div>}
   <div class="side-profile"><vs-avatar [name]="store.user()?.name||''"/><div><strong>{{store.user()?.name}}</strong><small>{{role | titlecase}} workspace</small></div></div>
   <button class="nav-signout" (click)="signout()"><lucide-icon name="log-out" [size]="18"/>Sign out</button>
  </div>
 </aside>
 <div class="work-main">
  <header class="topbar">
    <div class="crumb"><button class="icon-btn mobile-toggle" (click)="mobile.set(!mobile())" aria-label="Menu"><lucide-icon name="menu"/></button><span>Workspace</span><lucide-icon name="chevron-right" [size]="14"/><span>{{role | titlecase}}</span><lucide-icon name="chevron-right" [size]="14"/><strong>{{pageTitle}}</strong></div>
    <div class="top-actions"><span class="demo-label"><span></span>Demo workspace</span><div class="pop-wrap"><button aria-label="Notifications" class="icon-btn notification-btn" (click)="showNotifications.set(!showNotifications());showProfile.set(false)"><lucide-icon name="bell" [size]="21"/>@if(unread){<i>{{unread}}</i>}</button>
      @if(showNotifications()){<div class="popover notification-pop"><div class="between"><strong>Notifications</strong><button class="text-btn" (click)="store.markRead()">Mark all read</button></div>@for(n of store.visibleNotices();track n.id){<div class="notice-row"><span class="notice-dot" [class.read]="n.read"></span><div>{{n.message}}<small>{{n.date}}</small></div></div>}@empty{<p class="muted">No notifications.</p>}</div>}
    </div><div class="pop-wrap"><button class="profile-button" aria-label="Profile menu" (click)="showProfile.set(!showProfile());showNotifications.set(false)"><vs-avatar [name]="store.user()?.name||''"/><lucide-icon name="chevron-down" [size]="15"/></button>@if(showProfile()){<div class="popover profile-pop"><strong>{{store.user()?.name}}</strong><a [routerLink]="['/',role,'settings']" (click)="showProfile.set(false)">Account settings</a><button class="text-btn" (click)="signout()">Sign out</button></div>}</div></div>
  </header>
  <main class="content"><router-outlet/></main>
  <footer class="app-footer">VitalSense · Fictional demonstration only. Not a clinically validated diagnostic service.</footer>
 </div>
 @if(feedback.message()){<div class="toast" role="status"><lucide-icon name="info" [size]="21"/><span>{{feedback.message()}}</span><button class="icon-btn" (click)="feedback.close()" aria-label="Dismiss message"><lucide-icon name="x" [size]="17"/></button></div>}
</div>`})
export class ShellComponent{
 store=inject(StoreService);feedback=inject(FeedbackService);router=inject(Router);mobile=signal(false);showNotifications=signal(false);showProfile=signal(false);
 constructor(){this.router.events.subscribe(e=>{if(e instanceof NavigationEnd){this.mobile.set(false);this.showNotifications.set(false);this.showProfile.set(false);}});}
 get role(){return this.store.role()||'doctor';}get items(){return menus[this.role];}
 get unread(){return this.store.visibleNotices().filter(n=>!n.read).length;}
 get pageTitle(){const path=this.router.url.split('?')[0].split('/').slice(2).join('/');const item=this.items.find(i=>path===i[0]||path.startsWith(i[0]+'/'));if(item)return item[1];return path.includes('predictions')?'Assessment':'Dashboard';}
 async signout(){await this.store.logout();this.router.navigateByUrl('/login');}
}

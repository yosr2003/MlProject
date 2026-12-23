import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { UI } from '../../shared/ui';
import { StoreService } from '../../core/store.service';

@Component({
  standalone: true,
  imports: [...UI, RouterLink],

  template: `

    <div class="page-head">
      <div>
        <h1>Settings</h1>
        <p>Manage your local demonstration workspace.</p>
      </div>
    </div>

    <div class="grid g2">

      <section class="card">

        <h2>Account information</h2>

        <div class="profile-summary mt">

          <vs-avatar
            [name]="store.user()?.name || ''"
            [large]="true"
          />

          <div>
            <h3>{{ store.user()?.name }}</h3>
            <p>{{ store.role() | titlecase }}</p>
          </div>

        </div>

        <div class="detail-grid mt">

          <div class="detail-item">
            <small>Email</small>
            <strong>{{ store.user()?.email }}</strong>
          </div>

          <div class="detail-item">
            <small>Account status</small>
            <vs-status value="Active"/>
          </div>

        </div>

        <div class="actions mt">

          @if (store.role() === 'patient') {

            <a
              class="outline"
              routerLink="/patient/profile"
            >
              Edit my profile
            </a>

          }

          <button class="outline" (click)="logout()">
            Sign out
          </button>

        </div>

      </section>


      <section class="card">

        <h2>About this demo</h2>

        <p class="mt">
          VitalSense connects to a FastAPI backend
          with MySQL and saved research models D1–D4.
          Use fictional patient records only.
        </p>

        <div class="notice mt">

          <lucide-icon
            name="shield-check"
            [size]="20"
          />

          Do not enter real patient records or
          use the application to make clinical decisions.

        </div>

        <p class="muted small mt">
          The model names and research benchmark pages
          document the experimental work.
          D1–D4 run the saved notebook models.
          Appointment records are stored in MySQL.
        </p>

      </section>

    </div>

  `
})

export class SettingsPage {

  store = inject(StoreService);

  router = inject(Router);

  async logout() {

    await this.store.logout();

    this.router.navigateByUrl('/login');

  }

}


// =======================================
// Page Not Found (404)
// =======================================

@Component({
  standalone: true,

  imports: [...UI, RouterLink],

  template: `

    <div class="error-page">

      <vs-brand/>

      <section class="card mt">

        <vs-empty
          title="Page not found"
          message="The requested page is not available."
        />

        <a
          class="btn mt"
          [routerLink]="store.role()
            ? ['/', store.role(), 'dashboard']
            : ['/login']"
        >

          Return to workspace

        </a>

      </section>

    </div>

  `
})

export class NotFoundPage {

  store = inject(StoreService);

}
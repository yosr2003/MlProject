import {
  Component,
  inject,
  signal,
  computed
} from '@angular/core';

import {
  FormsModule,
  ReactiveFormsModule,
  FormBuilder,
  Validators
} from '@angular/forms';

import {
  ActivatedRoute,
  Router,
  RouterLink
} from '@angular/router';

import { UI } from '../../shared/ui';

import {
  StoreService,
  SPECIALTIES,
  localDate,
  dayOffset
} from '../../core/store.service';

import {
  FeedbackService
} from '../../core/feedback.service';

import {
  Appointment,
  AppointmentStatus
} from '../../core/models';


@Component({
  standalone: true,

  imports: [
    ...UI,
    FormsModule,
    RouterLink
  ],

  template: `

    <div class="page-head">

      <div>
        <h1>
          {{role === 'patient'
              ? 'My appointments'
              : 'Appointments'}}
        </h1>

        <p>
          Manage consultations and appointment requests.
        </p>
      </div>

      <a
        class="btn"
        [routerLink]="['/', role, 'appointments', 'new']"
      >
        <lucide-icon name="plus" [size]="18"/>

        {{role === 'patient'
            ? 'Book appointment'
            : 'New appointment'}}
      </a>

    </div>


    <div class="grid g4 mb">

      @for (st of statuses; track st) {

        <vs-kpi
          [label]="st"
          [value]="count(st)"
          [icon]="st === 'Completed'
            ? 'check-circle-2'
            : st === 'Cancelled'
              ? 'x'
              : 'calendar-days'"
        />

      }

    </div>


    @if (error()) {

      <div class="notice warning mb" role="alert">
        {{error()}}
      </div>

    }


    <section class="card">

      <div class="between wrap mb">

        <div class="actions">

          <button
            [class]="view() === 'list'
              ? 'btn sm'
              : 'outline sm'"
            (click)="view.set('list')"
          >
            <lucide-icon
              name="clipboard-list"
              [size]="15"
            />
            List
          </button>

          <button
            [class]="view() === 'calendar'
              ? 'btn sm'
              : 'outline sm'"
            (click)="view.set('calendar')"
          >
            <lucide-icon name="calendar" [size]="15"/>
            Calendar
          </button>

        </div>


        <div class="actions">

          <button
            class="outline sm"
            (click)="refresh()"
            [disabled]="busy()"
          >
            <lucide-icon name="refresh-cw" [size]="15"/>
            Refresh
          </button>

          <select
            aria-label="Appointment status filter"
            [ngModel]="status()"
            (ngModelChange)="status.set($event)"
          >

            <option>All statuses</option>

            @for (st of statuses; track st) {
              <option>{{st}}</option>
            }

          </select>

        </div>

      </div>


      @if (view() === 'calendar') {

        <div class="between mb">

          <button
            class="outline sm"
            aria-label="Previous month"
            (click)="month.set(month() - 1)"
          >
            <lucide-icon
              name="chevron-left"
              [size]="16"
            />
          </button>

          <h2>{{monthTitle()}}</h2>

          <button
            class="outline sm"
            aria-label="Next month"
            (click)="month.set(month() + 1)"
          >
            <lucide-icon
              name="chevron-right"
              [size]="16"
            />
          </button>

        </div>


        <div class="calendar">

          @for (
            d of ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
            track d
          ) {
            <div class="cal-head">{{d}}</div>
          }

          @for (day of calendarDays(); track $index) {

            <div
              class="cal-day"
              [class.today]="day === today"
            >

              @if (day) {

                <strong>{{day.slice(-2)}}</strong>

                @for (a of filtered(); track a.id) {

                  @if (a.date === day) {

                    <span
                      class="cal-event"
                      [title]="a.time + ' ' +
                        store.patientName(a.patientId)"
                    >

                      {{a.time}}

                      {{role === 'patient'
                        ? store.doctorName(a.doctorId)
                        : store.patientName(a.patientId)}}

                    </span>

                  }

                }

              }

            </div>

          }

        </div>

      } @else {


        <div class="table-wrap">

          <table>

            <thead>
              <tr>

                @if (role !== 'patient') {
                  <th>Patient</th>
                }

                <th>Doctor</th>
                <th>Date / time</th>
                <th>Specialty</th>
                <th>Reason</th>
                <th>Status</th>
                <th>Actions</th>

              </tr>
            </thead>

            <tbody>

              @for (a of filtered(); track a.id) {

                <tr>

                  @if (role !== 'patient') {

                    <td>
                      <strong>
                        {{store.patientName(a.patientId)}}
                      </strong>
                    </td>

                  }

                  <td>
                    {{store.doctorName(a.doctorId)}}
                  </td>

                  <td>
                    <strong>{{a.date}}</strong>
                    <small class="block muted">
                      {{a.time}}
                    </small>
                  </td>

                  <td>{{a.specialty}}</td>

                  <td>{{a.reason}}</td>

                  <td>
                    <vs-status [value]="a.status"/>
                  </td>

                  <td>

                    <div class="actions">

                      @if (
                        role !== 'patient'
                        && a.status === 'Pending'
                      ) {

                        <button
                          class="btn sm"
                          [disabled]="busy()"
                          (click)="change(a, 'Confirmed')"
                        >
                          Accept
                        </button>

                      }


                      @if (
                        role !== 'patient'
                        && a.status === 'Confirmed'
                      ) {

                        <button
                          class="secondary sm"
                          [disabled]="busy()"
                          (click)="change(a, 'Completed')"
                        >
                          Complete
                        </button>

                      }


                      @if (
                        role === 'doctor'
                        && ['Confirmed','Completed']
                          .includes(a.status)
                        && store.canManagePatient(a.patientId)
                      ) {

                        <a
                          class="secondary sm"
                          routerLink="/doctor/predictions/new"
                          [queryParams]="{
                            patient: a.patientId
                          }"
                        >
                          Start prediction
                        </a>

                        <a
                          class="outline sm"
                          [routerLink]="[
                            '/doctor/patients',
                            a.patientId
                          ]"
                        >
                          Profile
                        </a>

                      }


                      @if (
                        ['Pending','Confirmed']
                          .includes(a.status)
                      ) {

                        <a
                          class="outline sm"
                          [routerLink]="[
                            '/',
                            role,
                            'appointments',
                            'new'
                          ]"
                          [queryParams]="{edit: a.id}"
                        >
                          Reschedule
                        </a>

                        <button
                          class="danger-btn sm"
                          [disabled]="busy()"
                          (click)="change(a, 'Cancelled')"
                        >
                          Cancel
                        </button>

                      }

                    </div>

                  </td>

                </tr>

              }

            </tbody>

          </table>

        </div>


        @if (!filtered().length) {

          <vs-empty
            title="No appointments"
            message="No appointments match the current filter."
          />

        }

      }

    </section>

  `
})

export class AppointmentsPage {

  store = inject(StoreService);

  feedback = inject(FeedbackService);

  get role() {
    return this.store.role() || 'doctor';
  }

  statuses: AppointmentStatus[] = [
    'Pending',
    'Confirmed',
    'Completed',
    'Cancelled'
  ];

  status = signal('All statuses');

  view = signal('list');

  month = signal(0);

  today = localDate();

  busy = signal(false);

  error = signal('');


  constructor() {
    void this.refresh();
  }


  async refresh() {

    if (this.busy()) {
      return;
    }

    this.busy.set(true);

    this.error.set('');

    if (!await this.store.refreshAppointments()) {

      this.error.set(
        this.store.error()
        || 'Unable to load appointments.'
      );

    }

    this.busy.set(false);
  }


  filtered = computed(() =>

    this.store.visibleAppointments()

      .filter(a =>
        this.status() === 'All statuses'
        || a.status === this.status()
      )

      .sort((a, b) =>
        b.date.localeCompare(a.date)
      )

  );


  count(st: string) {

    return this.store.visibleAppointments()

      .filter(a => a.status === st)

      .length;
  }


  monthTitle = computed(() => {

    const d = new Date();

    d.setMonth(
      d.getMonth() + this.month(),
      1
    );

    return d.toLocaleString('en', {
      month: 'long',
      year: 'numeric'
    });

  });


  calendarDays = computed(() => {

    const d = new Date();

    d.setMonth(
      d.getMonth() + this.month(),
      1
    );

    const first = d.getDay();

    const y = d.getFullYear();

    const m = d.getMonth();

    const length = new Date(
      y, m + 1, 0
    ).getDate();

    return [

      ...Array<string>(first).fill(''),

      ...Array.from(
        {length},
        (_, i) =>
          localDate(new Date(y, m, i + 1))
      )

    ];

  });


  async change(
    a: Appointment,
    st: AppointmentStatus
  ) {

    if (
      this.busy()
      || (
        st === 'Cancelled'
        && !confirm('Cancel this appointment?')
      )
    ) {
      return;
    }

    this.busy.set(true);

    this.error.set('');

    const ok = await this.store.setAppointment(
      a.id,
      st
    );

    this.busy.set(false);

    if (ok) {

      this.feedback.show(
        'Appointment ' + st.toLowerCase() + '.'
      );

    } else {

      this.error.set(
        this.store.error()
        || 'Unable to update appointment.'
      );

    }

  }

}



// ========================================
// Appointment creation and editing form
// ========================================


@Component({
  standalone: true,

  imports: [
    ...UI,
    ReactiveFormsModule,
    RouterLink
  ],

  template: `

    <div class="page-head">

      <div>

        <a
          class="text-btn"
          [routerLink]="['/', role, 'appointments']"
        >

          <lucide-icon name="arrow-left" [size]="16"/>

          Appointments

        </a>

        <h1>
          {{prior
            ? 'Reschedule appointment'
            : role === 'patient'
              ? 'Book an appointment'
              : 'Create appointment'}}
        </h1>

        <p>
          Choose a patient, specialty, provider and consultation time.
        </p>

      </div>

    </div>


    <form [formGroup]="form" (ngSubmit)="save()">

      <section class="card form-section">

        <div class="card-title">
          <h2>Consultation details</h2>
        </div>

        <div class="form-grid">

          @if (prior) {

            <label class="field">

              Patient

              <input
                [value]="store.patientName(prior.patientId)"
                readonly
              />

            </label>

          } @else if (role !== 'patient') {

            <label class="field">

              Patient *

              <select formControlName="patientId">

                <option value="">
                  Select patient
                </option>

                @for (
                  p of store.visiblePatients();
                  track p.id
                ) {

                  @if (p.active) {

                    <option [value]="p.id">

                      {{store.patientName(p.id)}}
                      ({{p.id}})

                    </option>

                  }

                }

              </select>

            </label>

          } @else {

            <label class="field">

              Patient

              <input
                [value]="store.user()?.name"
                readonly
              />

            </label>

          }


          <label class="field">

            Specialty *

            <select
              formControlName="specialty"
              (change)="syncSpecialty()"
            >

              @for (sp of specialties; track sp) {
                <option [value]="sp">{{sp}}</option>
              }

            </select>

          </label>

        </div>


        @if (prior) {

          <label class="field mt">

            Doctor

            <input
              [value]="store.doctorName(prior.doctorId)"
              readonly
            />

          </label>

        } @else if (role === 'patient') {

          <h3 class="mt mb">Choose your doctor</h3>

          <div class="grid g3">

            @for (d of eligibleDoctors(); track d.id) {

              <button
                type="button"
                class="category-card"
                style="min-height:100px;justify-content:flex-start"
                [class.selected]="
                  form.controls.doctorId.value === d.id
                "
                (click)="
                  form.controls.doctorId.setValue(d.id)
                "
              >

                <vs-avatar
                  [name]="store.doctorName(d.id)"
                  [large]="true"
                />

                <div>

                  <h3>{{store.doctorName(d.id)}}</h3>

                  <p>{{d.specialty}}</p>

                  <span class="small text-blue">

                    {{form.controls.doctorId.value === d.id
                      ? 'Selected'
                      : 'Select doctor'}}

                  </span>

                </div>

              </button>

            } @empty {

              <p class="muted">
                No active doctors for this specialty.
              </p>

            }

          </div>

        } @else {

          <label class="field mt">

            Doctor *

            <select formControlName="doctorId">

              <option value="">Select doctor</option>

              @for (d of eligibleDoctors(); track d.id) {

                <option [value]="d.id">

                  {{store.doctorName(d.id)}}

                </option>

              }

            </select>

          </label>

        }

      </section>


      <section class="card">

        <div class="card-title">
          <h2>Date and reason</h2>
        </div>

        <div class="form-grid">

          <label class="field">

            Date *

            <input
              formControlName="date"
              type="date"
              [min]="today"
            />

          </label>


          <label class="field">

            Time *

            <input
              formControlName="time"
              type="time"
            />

          </label>


          <label class="field full">

            Consultation reason *

            <textarea
              formControlName="reason"
              placeholder="Describe the fictional consultation reason"
            ></textarea>

          </label>

        </div>

      </section>


      @if (error()) {

        <div class="notice warning mt" role="alert">
          {{error()}}
        </div>

      }


      <div class="form-bottom">

        <a
          class="outline"
          [routerLink]="['/', role, 'appointments']"
        >
          Cancel
        </a>

        <button
          class="btn"
          type="submit"
          [disabled]="busy()"
        >

          <lucide-icon name="calendar-days" [size]="17"/>

          {{prior
              ? 'Save changes'
              : 'Create appointment'}}

        </button>

      </div>

    </form>

  `
})

export class AppointmentFormPage {

  store = inject(StoreService);

  fb = inject(FormBuilder);

  route = inject(ActivatedRoute);

  router = inject(Router);

  feedback = inject(FeedbackService);

  error = signal('');

  busy = signal(false);

  today = localDate();

  role = this.store.role() || 'doctor';


  get specialties() {

    return [...new Set([

      ...SPECIALTIES,

      ...this.store.doctors().map(d => d.specialty)

    ])];

  }


  prior = this.store.visibleAppointments().find(
    a => a.id === this.route.snapshot
      .queryParamMap.get('edit')
  );


  patientId =

    this.prior?.patientId

    || this.route.snapshot.queryParamMap.get('patient')

    || this.store.currentPatient()?.id

    || '';


  initialDoctor =

    this.prior?.doctorId

    || (
      this.role === 'doctor'
      && this.store.user()?.refId
    )

    || this.store.patient(this.patientId)?.doctorId

    || 'DOC-01';


  form = this.fb.nonNullable.group({

    patientId: [
      this.patientId,
      Validators.required
    ],

    doctorId: [
      this.initialDoctor,
      Validators.required
    ],

    specialty: [
      this.prior?.specialty
      || this.store.doctor(this.initialDoctor)?.specialty
      || 'Cardiology',
      Validators.required
    ],

    date: [
      this.prior?.date || dayOffset(1),
      Validators.required
    ],

    time: [
      this.prior?.time || '10:00',
      Validators.required
    ],

    reason: [
      this.prior?.reason || '',
      Validators.required
    ]

  });


  constructor() {

    if (this.prior) {

      this.form.controls.specialty.disable();

      this.form.controls.patientId.disable();

      this.form.controls.doctorId.disable();

    }

  }


  eligibleDoctors() {

    return this.store.doctors().filter(

      d =>

        d.active

        && d.specialty ===
          this.form.controls.specialty.value

        && (
          this.role !== 'doctor'
          || d.id === this.store.user()?.refId
        )

    );

  }


  syncSpecialty() {

    if (!this.eligibleDoctors().some(

      d => d.id === this.form.controls.doctorId.value

    )) {

      this.form.controls.doctorId.setValue(
        this.eligibleDoctors()[0]?.id || ''
      );

    }

  }


  async save() {

    if (this.busy()) {
      return;
    }

    if (this.form.invalid) {

      this.form.markAllAsTouched();

      this.error.set(
        'Complete the required appointment fields.'
      );

      return;

    }

    const v = this.form.getRawValue();

    this.busy.set(true);

    const ok = await this.store.saveAppointment(

      {
        ...v,

        status: this.role === 'patient'
          ? 'Pending'
          : this.prior?.status || 'Confirmed'
      },

      this.prior?.id

    );

    this.busy.set(false);

    if (!ok) {

      this.error.set(
        this.store.error()
        || 'Choose an active patient and doctor and a free future appointment time.'
      );

      return;

    }

    this.feedback.show(
      this.prior
        ? 'Appointment updated.'
        : 'Appointment created.'
    );

    this.router.navigate([
      '/',
      this.role,
      'appointments'
    ]);

  }

}
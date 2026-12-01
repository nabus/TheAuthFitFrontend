import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'tfa-admin-coupons',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
  <div class="d-flex justify-content-between align-items-center mb-4">
    <h1 class="tfa-display fs-3 mb-0">Coupons &amp; promo codes</h1>
    <button class="btn tfa-btn-accent" (click)="showForm = !showForm">{{ showForm ? 'Close' : '+ New coupon' }}</button>
  </div>

  @if (showForm) {
    <div class="tfa-card rounded-3 p-4 mb-4">
      <div class="row g-3">
        <div class="col-md-3"><input class="form-control" placeholder="Code e.g. WELCOME10" [(ngModel)]="form.code" /></div>
        <div class="col-md-5"><input class="form-control" placeholder="Description" [(ngModel)]="form.description" /></div>
        <div class="col-md-2">
          <select class="form-select" [(ngModel)]="form.discountType">
            <option value="PERCENT">Percent</option>
            <option value="FLAT">Flat ₹</option>
          </select>
        </div>
        <div class="col-md-2"><input class="form-control" type="number" placeholder="Value" [(ngModel)]="form.discountValue" /></div>
        <div class="col-md-3"><input class="form-control" type="number" placeholder="Max discount ₹ (percent only)" [(ngModel)]="form.maxDiscountAmount" /></div>
        <div class="col-md-3"><input class="form-control" type="number" placeholder="Min order ₹" [(ngModel)]="form.minOrderAmount" /></div>
        <div class="col-md-3"><input class="form-control" type="number" placeholder="Total usage limit" [(ngModel)]="form.usageLimitTotal" /></div>
        <div class="col-md-3"><input class="form-control" type="number" placeholder="Per-user limit" [(ngModel)]="form.usageLimitPerUser" /></div>
        <div class="col-md-6"><label class="form-label small">Valid from</label><input class="form-control" type="datetime-local" [(ngModel)]="form.validFrom" /></div>
        <div class="col-md-6"><label class="form-label small">Valid to</label><input class="form-control" type="datetime-local" [(ngModel)]="form.validTo" /></div>
      </div>
      @if (error()) { <p class="text-danger small mt-2">{{ error() }}</p> }
      <button class="btn tfa-btn-accent mt-3" (click)="save()">Save coupon</button>
    </div>
  }

  <div class="tfa-card rounded-3 p-3">
    <table class="table mb-0">
      <thead><tr><th>Code</th><th>Type</th><th>Value</th><th>Min order</th><th>Valid to</th><th>Status</th></tr></thead>
      <tbody>
        @for (c of coupons(); track c.id) {
          <tr>
            <td class="fw-semibold">{{ c.code }}</td>
            <td>{{ c.discountType }}</td>
            <td>{{ c.discountType === 'PERCENT' ? c.discountValue + '%' : '₹' + c.discountValue }}</td>
            <td>&#8377;{{ c.minOrderAmount }}</td>
            <td>{{ c.validTo | date:'mediumDate' }}</td>
            <td><span class="badge" [class.bg-success]="c.isActive" [class.bg-secondary]="!c.isActive">
              {{ c.isActive ? 'Active' : 'Inactive' }}
            </span></td>
          </tr>
        } @empty {
          <tr><td colspan="6" class="text-muted">No coupons yet.</td></tr>
        }
      </tbody>
    </table>
  </div>
  `
})
export class AdminCouponsComponent implements OnInit {
  private http = inject(HttpClient);
  coupons = signal<any[]>([]);
  showForm = false;
  error = signal('');

  form = {
    code: '', description: '', discountType: 'PERCENT', discountValue: 10,
    maxDiscountAmount: undefined as number | undefined, minOrderAmount: 0,
    usageLimitTotal: undefined as number | undefined, usageLimitPerUser: 1,
    validFrom: '', validTo: '', isActive: true
  };

  ngOnInit(): void { this.load(); }

  load(): void {
    this.http.get<any[]>(`${environment.apiBaseUrl}/admin/coupons`).subscribe((r) => this.coupons.set(r));
  }

  save(): void {
    if (!this.form.code || !this.form.validFrom || !this.form.validTo) {
      this.error.set('Code, valid-from, and valid-to are required.');
      return;
    }
    this.http.post(`${environment.apiBaseUrl}/admin/coupons`, this.form).subscribe({
      next: () => { this.showForm = false; this.error.set(''); this.load(); },
      error: () => this.error.set('Could not save coupon - code may already exist.')
    });
  }
}

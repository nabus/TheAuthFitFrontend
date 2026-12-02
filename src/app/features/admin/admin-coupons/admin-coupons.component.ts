import { Component, OnInit, OnDestroy, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../../../environments/environment';
import { AdminAuthService } from '../../../core/services/admin-auth.service';

@Component({
  selector: 'tfa-admin-coupons',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
  <div class="d-flex justify-content-between align-items-center mb-4">
    <h1 class="tfa-display fs-3 mb-0">Coupons &amp; promo codes</h1>
    @if (isManager()) {
      <button class="btn tfa-btn-accent" (click)="showForm = !showForm">{{ showForm ? 'Close' : '+ New coupon' }}</button>
    }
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

  <div class="tfa-card rounded-3 p-3 mb-3">
    <div class="row g-2 align-items-end">
      <div class="col-md-5">
        <label class="form-label small mb-1">Search</label>
        <input class="form-control form-control-sm" placeholder="Coupon code or description"
               [ngModel]="searchTerm()" (ngModelChange)="onSearchChange($event)" />
      </div>
      <div class="col-md-3">
        <label class="form-label small mb-1">Status</label>
        <select class="form-select form-select-sm" [ngModel]="activeFilter()" (ngModelChange)="activeFilter.set($event); goToPage(1)">
          <option [ngValue]="undefined">All statuses</option>
          <option [ngValue]="true">Active</option>
          <option [ngValue]="false">Inactive</option>
        </select>
      </div>
      <div class="col-md-2">
        <button class="btn btn-sm btn-outline-secondary w-100" (click)="clearFilters()">Clear</button>
      </div>
    </div>
  </div>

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
          <tr><td colspan="6" class="text-muted">No coupons match these filters.</td></tr>
        }
      </tbody>
    </table>

    @if (totalCount() > 0) {
      <div class="d-flex justify-content-between align-items-center pt-3 mt-2 border-top">
        <span class="small text-muted">Showing {{ rangeStart() }}&ndash;{{ rangeEnd() }} of {{ totalCount() }}</span>
        <div class="d-flex align-items-center gap-2">
          <button class="btn btn-sm btn-outline-secondary" [disabled]="page() <= 1" (click)="goToPage(page() - 1)">Previous</button>
          <span class="small">Page {{ page() }} of {{ totalPages() }}</span>
          <button class="btn btn-sm btn-outline-secondary" [disabled]="page() >= totalPages()" (click)="goToPage(page() + 1)">Next</button>
        </div>
      </div>
    }
  </div>
  `
})
export class AdminCouponsComponent implements OnInit, OnDestroy {
  private http = inject(HttpClient);
  private adminAuth = inject(AdminAuthService);
  isManager = this.adminAuth.isManager;
  coupons = signal<any[]>([]);
  showForm = false;
  error = signal('');

  activeFilter = signal<boolean | undefined>(undefined);
  searchTerm = signal('');
  private searchDebounce: ReturnType<typeof setTimeout> | undefined;

  readonly pageSize = 50;
  page = signal(1);
  totalCount = signal(0);
  totalPages = computed(() => Math.max(1, Math.ceil(this.totalCount() / this.pageSize)));
  rangeStart = computed(() => this.totalCount() === 0 ? 0 : (this.page() - 1) * this.pageSize + 1);
  rangeEnd = computed(() => Math.min(this.page() * this.pageSize, this.totalCount()));

  form = {
    code: '', description: '', discountType: 'PERCENT', discountValue: 10,
    maxDiscountAmount: undefined as number | undefined, minOrderAmount: 0,
    usageLimitTotal: undefined as number | undefined, usageLimitPerUser: 1,
    validFrom: '', validTo: '', isActive: true
  };

  ngOnInit(): void { this.load(); }

  ngOnDestroy(): void { clearTimeout(this.searchDebounce); }

  onSearchChange(value: string): void {
    this.searchTerm.set(value);
    clearTimeout(this.searchDebounce);
    this.searchDebounce = setTimeout(() => this.goToPage(1), 350);
  }

  clearFilters(): void {
    this.activeFilter.set(undefined);
    this.searchTerm.set('');
    this.goToPage(1);
  }

  goToPage(p: number): void {
    this.page.set(Math.max(1, p));
    this.load();
  }

  load(): void {
    let params = new HttpParams().set('page', this.page()).set('pageSize', this.pageSize);
    if (this.activeFilter() !== undefined) params = params.set('isActive', this.activeFilter()!);
    if (this.searchTerm().trim()) params = params.set('search', this.searchTerm().trim());

    this.http.get<{ items: any[]; totalCount: number }>(`${environment.apiBaseUrl}/admin/coupons`, { params })
      .subscribe((r) => { this.coupons.set(r.items); this.totalCount.set(r.totalCount); });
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

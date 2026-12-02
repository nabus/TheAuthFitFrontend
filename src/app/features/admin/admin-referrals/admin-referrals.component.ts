import { Component, OnInit, OnDestroy, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../../../environments/environment';
import { AdminReferralOrderRow, AdminReferralBankDetail } from '../../../core/models/models';
import { AdminAuthService } from '../../../core/services/admin-auth.service';

/**
 * Admin Refer & Earn screen: every commission ever recorded, with a plain-language status
 * (never raw PENDING/CANCELLED), a way to view the referrer's bank details only when about
 * to pay them, and the "mark as paid" action the backend re-validates before accepting.
 */
@Component({
  selector: 'tfa-admin-referrals',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
  <h1 class="fs-3 mb-4">Refer & earn</h1>

  <div class="rounded-3 p-3 mb-3" style="border:1px solid var(--tp-border-primary); background: #fff;">
    <div class="row g-2 align-items-end">
      <div class="col-md-5">
        <label class="form-label small mb-1">Search</label>
        <input class="form-control form-control-sm" placeholder="Order #, referrer or buyer name/phone"
               [ngModel]="searchTerm()" (ngModelChange)="onSearchChange($event)" />
      </div>
      <div class="col-md-3">
        <label class="form-label small mb-1">Status</label>
        <select class="form-select form-select-sm" [ngModel]="statusFilter()" (ngModelChange)="statusFilter.set($event); goToPage(1)">
          <option [ngValue]="undefined">All statuses</option>
          <option value="AWAITING_DELIVERY">Awaiting delivery</option>
          <option value="GRACE_PERIOD">Grace period</option>
          <option value="ELIGIBLE">Eligible</option>
          <option value="PAID">Paid</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
      </div>
      <div class="col-md-2">
        <button class="btn btn-sm btn-outline-secondary w-100" (click)="clearFilters()">Clear</button>
      </div>
    </div>
  </div>

  @if (message()) { <div class="alert alert-info py-2">{{ message() }}</div> }

  <div class="rounded-3 p-3" style="border:1px solid var(--tp-border-primary); background: #fff;">
    <table class="table mb-0 align-middle">
      <thead>
        <tr>
          <th>Order #</th><th>Referrer</th><th>Code</th><th>Buyer</th>
          <th>Order value</th><th>Commission</th><th>Delivery</th><th>Status</th><th></th>
        </tr>
      </thead>
      <tbody>
        @for (r of rows(); track r.id) {
          <tr [class.table-warning]="r.needsClawback">
            <td class="fw-semibold">{{ r.orderNumber }}</td>
            <td>{{ r.referrerName }}<div class="small text-muted">{{ r.referrerPhone }}</div></td>
            <td><code>{{ r.code }}</code></td>
            <td>{{ r.buyerName }}<div class="small text-muted">{{ r.buyerPhone }}</div></td>
            <td>&#8377;{{ r.orderValue | number:'1.2-2' }}</td>
            <td>&#8377;{{ r.commissionAmount | number:'1.2-2' }} ({{ r.commissionRate }}%)</td>
            <td>{{ r.orderDeliveryStatus }}</td>
            <td>
              <span [class]="statusClass(r.displayStatus)">{{ r.displayStatus }}</span>
              @if (r.needsClawback) { <div class="small text-danger mt-1">Already paid - needs clawback</div> }
            </td>
            <td class="text-end text-nowrap">
              @if (isManager()) {
                <button class="btn btn-sm me-1" style="border:1px solid var(--tp-border-primary);" (click)="viewBank(r)">Bank details</button>
                @if (r.displayStatus === 'ELIGIBLE') {
                  <button class="btn btn-sm btn-primary" (click)="openMarkPaid(r)">Mark paid</button>
                }
              } @else {
                <span class="text-muted small">View only</span>
              }
            </td>
          </tr>
        } @empty {
          <tr><td colspan="9" class="text-muted">No referral orders match these filters.</td></tr>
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

  @if (bankModalFor(); as r) {
    <div class="modal d-block" style="background: rgba(0,0,0,0.5);" (click)="bankModalFor.set(null)">
      <div class="modal-dialog modal-dialog-centered" (click)="$event.stopPropagation()">
        <div class="modal-content p-3">
          <h2 class="fs-5">Bank details - {{ r.referrerName }}</h2>
          @if (bankDetail(); as b) {
            <p class="mb-1"><strong>{{ b.accountHolderName }}</strong></p>
            <p class="mb-1">Account #: {{ b.accountNumber }}</p>
            <p class="mb-3">IFSC: {{ b.ifsc }}</p>
          } @else if (bankError()) {
            <p class="text-danger">{{ bankError() }}</p>
          } @else {
            <p class="text-muted">Loading...</p>
          }
          <button class="btn btn-sm" style="border:1px solid var(--tp-border-primary);" (click)="bankModalFor.set(null)">Close</button>
        </div>
      </div>
    </div>
  }

  @if (payModalFor(); as r) {
    <div class="modal d-block" style="background: rgba(0,0,0,0.5);" (click)="payModalFor.set(null)">
      <div class="modal-dialog modal-dialog-centered" (click)="$event.stopPropagation()">
        <div class="modal-content p-3">
          <h2 class="fs-5">Mark as paid - {{ r.orderNumber }}</h2>
          <p class="text-muted small">Commission: &#8377;{{ r.commissionAmount | number:'1.2-2' }} to {{ r.referrerName }}</p>
          <input class="form-control mb-3" placeholder="Payout reference (e.g. bank UTR number)" [(ngModel)]="payoutReference" />
          @if (payError()) { <p class="text-danger small">{{ payError() }}</p> }
          <div class="d-flex gap-2">
            <button class="tp-btn tp-btn-2 px-3" [disabled]="paying()" (click)="confirmMarkPaid(r)">{{ paying() ? 'Saving...' : 'Confirm' }}</button>
            <button class="btn btn-sm" style="border:1px solid var(--tp-border-primary);" (click)="payModalFor.set(null)">Cancel</button>
          </div>
        </div>
      </div>
    </div>
  }
  `
})
export class AdminReferralsComponent implements OnInit, OnDestroy {
  private http = inject(HttpClient);
  private adminAuth = inject(AdminAuthService);
  isManager = this.adminAuth.isManager;

  rows = signal<AdminReferralOrderRow[]>([]);
  message = signal('');

  statusFilter = signal<string | undefined>(undefined);
  searchTerm = signal('');
  private searchDebounce: ReturnType<typeof setTimeout> | undefined;

  readonly pageSize = 50;
  page = signal(1);
  totalCount = signal(0);
  totalPages = computed(() => Math.max(1, Math.ceil(this.totalCount() / this.pageSize)));
  rangeStart = computed(() => this.totalCount() === 0 ? 0 : (this.page() - 1) * this.pageSize + 1);
  rangeEnd = computed(() => Math.min(this.page() * this.pageSize, this.totalCount()));

  bankModalFor = signal<AdminReferralOrderRow | null>(null);
  bankDetail = signal<AdminReferralBankDetail | null>(null);
  bankError = signal('');

  payModalFor = signal<AdminReferralOrderRow | null>(null);
  payoutReference = '';
  paying = signal(false);
  payError = signal('');

  ngOnInit(): void {
    this.load();
  }

  ngOnDestroy(): void { clearTimeout(this.searchDebounce); }

  onSearchChange(value: string): void {
    this.searchTerm.set(value);
    clearTimeout(this.searchDebounce);
    this.searchDebounce = setTimeout(() => this.goToPage(1), 350);
  }

  clearFilters(): void {
    this.statusFilter.set(undefined);
    this.searchTerm.set('');
    this.goToPage(1);
  }

  goToPage(p: number): void {
    this.page.set(Math.max(1, p));
    this.load();
  }

  private load(): void {
    let params = new HttpParams().set('page', this.page()).set('pageSize', this.pageSize);
    if (this.statusFilter()) params = params.set('status', this.statusFilter()!);
    if (this.searchTerm().trim()) params = params.set('search', this.searchTerm().trim());

    this.http.get<{ items: AdminReferralOrderRow[]; totalCount: number }>(`${environment.apiBaseUrl}/admin/referrals`, { params }).subscribe({
      next: (r) => { this.rows.set(r.items); this.totalCount.set(r.totalCount); },
      error: () => this.message.set('Could not load referrals.')
    });
  }

  viewBank(r: AdminReferralOrderRow): void {
    this.bankModalFor.set(r);
    this.bankDetail.set(null);
    this.bankError.set('');
    this.http.get<AdminReferralBankDetail>(`${environment.apiBaseUrl}/admin/referrals/${r.id}/bank-details`).subscribe({
      next: (b) => this.bankDetail.set(b),
      error: (err) => this.bankError.set(err?.error?.message ?? 'Could not load bank details.')
    });
  }

  openMarkPaid(r: AdminReferralOrderRow): void {
    this.payModalFor.set(r);
    this.payoutReference = '';
    this.payError.set('');
  }

  confirmMarkPaid(r: AdminReferralOrderRow): void {
    this.paying.set(true);
    this.payError.set('');
    this.http.patch(`${environment.apiBaseUrl}/admin/referrals/${r.id}/paid`, { payoutReference: this.payoutReference }).subscribe({
      next: () => { this.paying.set(false); this.payModalFor.set(null); this.load(); },
      error: (err) => { this.paying.set(false); this.payError.set(err?.error?.message ?? 'Could not mark as paid.'); }
    });
  }

  statusClass(status: string): string {
    const base = 'badge rounded-pill ';
    if (status === 'PAID') return base + 'bg-success';
    if (status === 'ELIGIBLE') return base + 'bg-primary';
    if (status === 'CANCELLED') return base + 'bg-secondary';
    if (status === 'GRACE_PERIOD') return base + 'bg-warning text-dark';
    return base + 'bg-light text-dark';
  }
}

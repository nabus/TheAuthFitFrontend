import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { ReferralSummary } from '../../core/models/models';

type DatePreset = 'thisMonth' | 'lastMonth' | 'last3Months' | 'custom';

/**
 * Customer-facing Refer & Earn page: shows the shopper's own shareable code/link, lets them
 * save the bank account a payout should go to, and lists every order referred through their
 * code with a plain-language status (we never show raw PENDING/CANCELLED to a shopper -
 * see statusLabel below).
 */
@Component({
  selector: 'tfa-refer-earn',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
  <div class="container py-5" style="max-width: 760px;">
    <div class="mb-4">
      <h1 class="fs-2 mb-1" style="font-family: var(--tp-ff-heading);">Refer & earn</h1>
      <p class="text-muted mb-0">Share your code. Earn 5% commission on orders over &#8377;1,000 - once the order's delivered and the return window closes.</p>
    </div>

    @if (loading()) {
      <p class="text-muted">Loading...</p>
    } @else if (summary(); as s) {
      <div class="rounded-3 p-4 mb-4" style="border:1px solid var(--tp-border-primary);">
        <h2 class="fs-5 mb-3">Your referral code</h2>
        <div class="d-flex align-items-center gap-2 mb-3 flex-wrap">
          <span class="fs-4 fw-bold px-3 py-2 rounded-3" style="background: var(--tfa-bg); letter-spacing: 1px;">{{ s.code }}</span>
          <button class="btn btn-sm" style="border:1px solid var(--tp-border-primary);" (click)="copy(s.code, 'code')">
            {{ copied() === 'code' ? 'Copied!' : 'Copy code' }}
          </button>
        </div>
        <div class="d-flex gap-2 flex-wrap">
          <input class="form-control" [value]="s.shareUrl" readonly style="max-width: 420px;" />
          <button class="btn btn-sm" style="border:1px solid var(--tp-border-primary);" (click)="copy(s.shareUrl, 'link')">
            {{ copied() === 'link' ? 'Copied!' : 'Copy link' }}
          </button>
        </div>
      </div>

      <div class="rounded-3 p-4 mb-4" style="border:1px solid var(--tp-border-primary);">
        <div class="row text-center">
          <div class="col-6">
            <div class="fs-3 fw-bold">&#8377;{{ s.totalEarned | number:'1.2-2' }}</div>
            <div class="small text-muted">Paid out so far</div>
          </div>
          <div class="col-6">
            <div class="fs-3 fw-bold">&#8377;{{ s.pendingAmount | number:'1.2-2' }}</div>
            <div class="small text-muted">Pending / in grace period</div>
          </div>
        </div>
      </div>

      <div class="rounded-3 p-4 mb-4" style="border:1px solid var(--tp-border-primary);">
        <h2 class="fs-5 mb-3">Payout bank account</h2>
        @if (bankMessage()) {
          <div class="alert py-2 mb-3" [class.alert-danger]="bankMessageIsError()" [class.alert-success]="!bankMessageIsError()">{{ bankMessage() }}</div>
        }
        <form (ngSubmit)="saveBank()">
          <div class="row g-3">
            <div class="col-md-6"><input class="form-control" placeholder="Account holder name" name="accountHolderName" [(ngModel)]="bank.accountHolderName" /></div>
            <div class="col-md-6"><input class="form-control" placeholder="IFSC code" name="ifsc" [(ngModel)]="bank.ifsc" style="text-transform: uppercase;" /></div>
            <div class="col-12"><input class="form-control" placeholder="Account number" name="accountNumber" [(ngModel)]="bank.accountNumber" /></div>
          </div>
          @if (s.bankDetail) {
            <p class="small text-muted mt-2 mb-0">Currently saved: {{ s.bankDetail.accountHolderName }}, {{ s.bankDetail.accountNumberMasked }}, {{ s.bankDetail.ifsc }}</p>
          }
          <button type="submit" class="tp-btn tp-btn-2 mt-3 px-4" [disabled]="savingBank()">
            {{ savingBank() ? 'Saving...' : 'Save bank details' }}
          </button>
        </form>
      </div>

      <h2 class="fs-5 mb-3">Referred orders</h2>

      <div class="tfa-order-filters mb-3">
        <div class="btn-group btn-group-sm" role="group">
          <button type="button" class="btn tfa-preset-btn" [class.active]="datePreset()==='thisMonth'" (click)="setPreset('thisMonth')">This month</button>
          <button type="button" class="btn tfa-preset-btn" [class.active]="datePreset()==='lastMonth'" (click)="setPreset('lastMonth')">Last month</button>
          <button type="button" class="btn tfa-preset-btn" [class.active]="datePreset()==='last3Months'" (click)="setPreset('last3Months')">Last 3 months</button>
          <button type="button" class="btn tfa-preset-btn" [class.active]="datePreset()==='custom'" (click)="setPreset('custom')">Custom range</button>
        </div>
        @if (datePreset() === 'custom') {
          <div class="tfa-custom-range">
            <label class="tfa-date-field">
              <span>From</span>
              <input type="date" class="form-control form-control-sm" [(ngModel)]="customFrom" (change)="applyFilters()" />
            </label>
            <label class="tfa-date-field">
              <span>To</span>
              <input type="date" class="form-control form-control-sm" [(ngModel)]="customTo" (change)="applyFilters()" />
            </label>
          </div>
        }
        <input class="form-control form-control-sm" style="max-width:200px;" placeholder="Search order ID"
               [(ngModel)]="orderIdFilter" (ngModelChange)="scheduleFilterApply()" />
      </div>

      <div class="rounded-3 p-3" style="border:1px solid var(--tp-border-primary);">
        <div class="table-responsive">
          <table class="table mb-0" style="min-width: 560px;">
            <thead><tr><th>Order #</th><th>Placed</th><th>Order value</th><th>Commission</th><th>Status</th></tr></thead>
            <tbody>
              @for (o of s.orders; track o.id) {
                <tr>
                  <td class="fw-semibold">{{ o.orderNumber }}</td>
                  <td class="text-nowrap">{{ o.placedAt | date:'mediumDate' }}</td>
                  <td class="text-nowrap">&#8377;{{ o.orderValue | number:'1.2-2' }}</td>
                  <td class="text-nowrap">&#8377;{{ o.commissionAmount | number:'1.2-2' }} ({{ o.commissionRate }}%)</td>
                  <td><span [class]="statusClass(o.displayStatus)">{{ statusLabel(o.displayStatus) }}</span></td>
                </tr>
              } @empty {
                <tr><td colspan="5" class="text-muted">No referrals yet - share your link above to get started.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      @if (s.ordersTotalCount > pageSize) {
        <div class="d-flex justify-content-between align-items-center mt-3">
          <span class="small text-muted">Page {{ page() }} of {{ totalPages() }} &middot; {{ s.ordersTotalCount }} order{{ s.ordersTotalCount === 1 ? '' : 's' }}</span>
          <div class="btn-group btn-group-sm">
            <button type="button" class="btn tfa-preset-btn" [disabled]="page() <= 1" (click)="goToPage(page() - 1)">Previous</button>
            <button type="button" class="btn tfa-preset-btn" [disabled]="page() >= totalPages()" (click)="goToPage(page() + 1)">Next</button>
          </div>
        </div>
      }
    }
  </div>
  `,
  styles: [`
    .tfa-order-filters { display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; }
    .tfa-preset-btn { border: 1px solid var(--tp-border-primary); }
    .tfa-preset-btn.active { background: var(--tfa-moss, #4A5A3F); border-color: var(--tfa-moss, #4A5A3F); color: #fff; }
    .tfa-custom-range {
      display: flex;
      align-items: flex-end;
      gap: 1rem;
      padding: 0.5rem 0.75rem;
      background: var(--tfa-bg, #F7F5EF);
      border-radius: 6px;
      flex-wrap: wrap;
    }
    .tfa-date-field { display: flex; flex-direction: column; gap: 0.25rem; margin: 0; }
    .tfa-date-field span { font-size: 0.75rem; color: #8a8980; }
    .tfa-date-field input { min-width: 150px; }
    @media (max-width: 576px) {
      .tfa-preset-btn { font-size: 0.72rem; padding: 0.25rem 0.5rem; }
    }
  `]
})
export class ReferEarnComponent implements OnInit {
  private http = inject(HttpClient);

  loading = signal(true);
  summary = signal<ReferralSummary | null>(null);
  copied = signal<'code' | 'link' | null>(null);
  savingBank = signal(false);
  bankMessage = signal('');
  bankMessageIsError = signal(false);

  bank = { accountHolderName: '', accountNumber: '', ifsc: '' };

  // ---------- Referred orders: filters + pagination ----------
  // Defaults to "This month" so the table doesn't load a referrer's entire history at once -
  // see resolveDateRange() for how each preset becomes a concrete from/to date sent to the
  // server, and reloadOrders() for why pagination/filter changes don't re-run the bank-detail
  // prefill that ngOnInit does on first load.
  datePreset = signal<DatePreset>('thisMonth');
  customFrom = '';
  customTo = '';
  orderIdFilter = '';
  page = signal(1);
  readonly pageSize = 10;
  totalPages = computed(() => {
    const total = this.summary()?.ordersTotalCount ?? 0;
    return Math.max(1, Math.ceil(total / this.pageSize));
  });
  private filterDebounce?: ReturnType<typeof setTimeout>;

  ngOnInit(): void {
    this.http.get<ReferralSummary>(`${environment.apiBaseUrl}/referrals/me`, { params: this.buildParams() }).subscribe({
      next: (r) => {
        this.summary.set(r);
        if (r.bankDetail) {
          this.bank.accountHolderName = r.bankDetail.accountHolderName;
          this.bank.ifsc = r.bankDetail.ifsc;
        }
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }

  setPreset(preset: DatePreset): void {
    this.datePreset.set(preset);
    if (preset !== 'custom') this.applyFilters();
  }

  /** Debounced so the order-ID box doesn't fire a request on every keystroke. */
  scheduleFilterApply(): void {
    clearTimeout(this.filterDebounce);
    this.filterDebounce = setTimeout(() => this.applyFilters(), 350);
  }

  applyFilters(): void {
    this.page.set(1);
    this.reloadOrders();
  }

  goToPage(p: number): void {
    if (p < 1 || p > this.totalPages()) return;
    this.page.set(p);
    this.reloadOrders();
  }

  private fmtDate(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  /** Resolves the active preset (or the custom pair) into concrete from/to calendar dates.
   * Built from local date parts rather than toISOString(), which would shift by the browser's
   * UTC offset and silently drop/add a day for anyone not on UTC. */
  private resolveDateRange(): { from: string | null; to: string | null } {
    const now = new Date();
    switch (this.datePreset()) {
      case 'thisMonth': {
        const from = new Date(now.getFullYear(), now.getMonth(), 1);
        return { from: this.fmtDate(from), to: this.fmtDate(now) };
      }
      case 'lastMonth': {
        const from = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        const to = new Date(now.getFullYear(), now.getMonth(), 0);
        return { from: this.fmtDate(from), to: this.fmtDate(to) };
      }
      case 'last3Months': {
        const from = new Date(now.getFullYear(), now.getMonth() - 2, 1);
        return { from: this.fmtDate(from), to: this.fmtDate(now) };
      }
      case 'custom':
        return { from: this.customFrom || null, to: this.customTo || null };
    }
  }

  private buildParams(): Record<string, string | number> {
    const { from, to } = this.resolveDateRange();
    const params: Record<string, string | number> = { page: this.page(), pageSize: this.pageSize };
    if (from) params['dateFrom'] = from;
    if (to) params['dateTo'] = to;
    const q = this.orderIdFilter.trim();
    if (q) params['orderNumber'] = q;
    return params;
  }

  /** Used by pagination/filter changes (not ngOnInit) - /referrals/me returns the whole
   * summary every time, but this only patches the orders slice and its total count, leaving
   * the bank-details form (and its prefill) alone so an in-progress edit there isn't
   * clobbered by a background reload triggered from the table below. */
  private reloadOrders(): void {
    this.http.get<ReferralSummary>(`${environment.apiBaseUrl}/referrals/me`, { params: this.buildParams() }).subscribe((r) => {
      this.summary.update((s) => s ? { ...s, orders: r.orders, ordersTotalCount: r.ordersTotalCount } : r);
    });
  }

  copy(text: string, which: 'code' | 'link'): void {
    navigator.clipboard?.writeText(text).then(() => {
      this.copied.set(which);
      setTimeout(() => this.copied.set(null), 2000);
    });
  }

  saveBank(): void {
    this.bankMessage.set('');
    this.bankMessageIsError.set(false);
    this.savingBank.set(true);
    this.http.put<any>(`${environment.apiBaseUrl}/referrals/bank-details`, this.bank).subscribe({
      next: (r) => {
        this.savingBank.set(false);
        this.bankMessage.set('Bank details saved.');
        this.summary.update((s) => s ? { ...s, bankDetail: r } : s);
      },
      error: (err) => {
        this.savingBank.set(false);
        this.bankMessageIsError.set(true);
        this.bankMessage.set(err?.error?.message ?? 'Could not save bank details.');
      }
    });
  }

  statusLabel(status: string): string {
    switch (status) {
      case 'AWAITING_DELIVERY': return 'Waiting for delivery';
      case 'GRACE_PERIOD': return 'In return window';
      case 'ELIGIBLE': return 'Ready for payout';
      case 'PAID': return 'Paid';
      case 'CANCELLED': return 'Cancelled';
      default: return status;
    }
  }

  statusClass(status: string): string {
    const base = 'badge rounded-pill ';
    switch (status) {
      case 'PAID': return base + 'bg-success';
      case 'ELIGIBLE': return base + 'bg-primary';
      case 'CANCELLED': return base + 'bg-secondary';
      default: return base + 'bg-warning text-dark';
    }
  }
}

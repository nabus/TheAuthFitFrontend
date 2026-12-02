import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { ReferralSummary } from '../../core/models/models';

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
      <div class="rounded-3 p-3" style="border:1px solid var(--tp-border-primary);">
        <table class="table mb-0">
          <thead><tr><th>Order #</th><th>Placed</th><th>Order value</th><th>Commission</th><th>Status</th></tr></thead>
          <tbody>
            @for (o of s.orders; track o.id) {
              <tr>
                <td class="fw-semibold">{{ o.orderNumber }}</td>
                <td>{{ o.placedAt | date:'mediumDate' }}</td>
                <td>&#8377;{{ o.orderValue | number:'1.2-2' }}</td>
                <td>&#8377;{{ o.commissionAmount | number:'1.2-2' }} ({{ o.commissionRate }}%)</td>
                <td><span [class]="statusClass(o.displayStatus)">{{ statusLabel(o.displayStatus) }}</span></td>
              </tr>
            } @empty {
              <tr><td colspan="5" class="text-muted">No referrals yet - share your link above to get started.</td></tr>
            }
          </tbody>
        </table>
      </div>
    }
  </div>
  `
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

  ngOnInit(): void {
    this.http.get<ReferralSummary>(`${environment.apiBaseUrl}/referrals/me`).subscribe({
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

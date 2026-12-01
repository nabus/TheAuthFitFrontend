import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environments/environment';
import { AdminReferralOrderRow, AdminReferralBankDetail } from '../../../core/models/models';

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
              <button class="btn btn-sm me-1" style="border:1px solid var(--tp-border-primary);" (click)="viewBank(r)">Bank details</button>
              @if (r.displayStatus === 'ELIGIBLE') {
                <button class="btn btn-sm btn-primary" (click)="openMarkPaid(r)">Mark paid</button>
              }
            </td>
          </tr>
        } @empty {
          <tr><td colspan="9" class="text-muted">No referral orders yet.</td></tr>
        }
      </tbody>
    </table>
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
export class AdminReferralsComponent implements OnInit {
  private http = inject(HttpClient);

  rows = signal<AdminReferralOrderRow[]>([]);
  message = signal('');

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

  private load(): void {
    this.http.get<AdminReferralOrderRow[]>(`${environment.apiBaseUrl}/admin/referrals`).subscribe({
      next: (r) => this.rows.set(r),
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

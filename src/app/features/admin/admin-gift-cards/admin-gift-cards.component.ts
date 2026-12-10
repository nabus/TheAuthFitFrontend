import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environments/environment';
import { AdminGiftCardListItem, GiftCardTransaction } from '../../../core/models/models';

/**
 * Admin view of gift cards / store credit - search purchased cards, issue a new card directly
 * as store credit (no payment involved), adjust a card's balance, and disable/re-enable a card.
 * Mirrors admin-users.component.ts's own loyalty-ledger Manage-modal pattern, just at the
 * gift-card level instead of the per-customer level.
 */
@Component({
  selector: 'tfa-admin-gift-cards',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
  <div class="d-flex justify-content-between align-items-center mb-4">
    <h1 class="tfa-display fs-3 mb-0">Gift cards</h1>
    <button class="btn btn-sm tfa-btn-accent" (click)="openIssue()">+ Issue gift card</button>
  </div>

  <div class="tfa-card rounded-3 p-3 mb-3">
    <div class="row g-2 align-items-end">
      <div class="col-md-6">
        <label class="form-label small mb-1">Search</label>
        <input class="form-control form-control-sm" placeholder="Code, recipient email or name"
               [ngModel]="searchTerm()" (ngModelChange)="onSearchChange($event)" />
      </div>
    </div>
  </div>

  @if (message()) { <div class="alert alert-info py-2">{{ message() }}</div> }

  <div class="tfa-card rounded-3 p-3">
    <table class="table mb-0 align-middle">
      <thead><tr><th>Code</th><th>Recipient</th><th>Initial</th><th>Balance</th><th>Status</th><th>Expires</th><th></th></tr></thead>
      <tbody>
        @for (c of cards(); track c.id) {
          <tr>
            <td class="small font-monospace">{{ c.code }}</td>
            <td class="small">
              {{ c.recipientName || '-' }}
              @if (c.recipientEmail) { <div class="text-muted">{{ c.recipientEmail }}</div> }
            </td>
            <td class="small">&#8377;{{ c.initialValue | number:'1.0-0' }}</td>
            <td class="small fw-semibold">&#8377;{{ c.balance | number:'1.2-2' }}</td>
            <td><span class="badge" [ngClass]="statusBadgeClass(c.status)">{{ c.status }}</span></td>
            <td class="small text-nowrap">{{ c.expiresAt ? (c.expiresAt | date:'mediumDate') : '-' }}</td>
            <td class="text-end">
              <button class="btn btn-sm btn-outline-secondary" (click)="openManage(c)">Manage</button>
            </td>
          </tr>
        } @empty {
          <tr><td colspan="7" class="text-muted">No gift cards found.</td></tr>
        }
      </tbody>
    </table>
  </div>

  @if (issuing()) {
    <div class="tfa-modal-backdrop" (click)="closeIssue()">
      <div class="tfa-modal" (click)="$event.stopPropagation()">
        <div class="d-flex justify-content-between align-items-start mb-3">
          <div class="fw-semibold">Issue gift card</div>
          <button class="btn-close" aria-label="Close" (click)="closeIssue()"></button>
        </div>
        <div class="mb-2">
          <label class="form-label small mb-1">Amount (Rs.)</label>
          <input type="number" class="form-control form-control-sm" [(ngModel)]="issueForm.amount" />
        </div>
        <div class="mb-2">
          <label class="form-label small mb-1">Recipient email</label>
          <input type="email" class="form-control form-control-sm" [(ngModel)]="issueForm.recipientEmail" />
        </div>
        <div class="mb-2">
          <label class="form-label small mb-1">Recipient name</label>
          <input class="form-control form-control-sm" [(ngModel)]="issueForm.recipientName" />
        </div>
        <div class="mb-2">
          <label class="form-label small mb-1">Reason (required, visible in the ledger)</label>
          <input class="form-control form-control-sm" placeholder="e.g. Goodwill credit for order TAF..." [(ngModel)]="issueForm.reason" />
        </div>
        @if (issueError()) { <div class="alert alert-danger py-1 small">{{ issueError() }}</div> }
        <div class="text-end">
          <button class="btn btn-sm btn-primary" [disabled]="issuingSaving()" (click)="submitIssue()">
            {{ issuingSaving() ? 'Issuing…' : 'Issue card' }}
          </button>
        </div>
      </div>
    </div>
  }

  @if (active(); as c) {
    <div class="tfa-modal-backdrop" (click)="closeManage()">
      <div class="tfa-modal" (click)="$event.stopPropagation()">
        <div class="d-flex justify-content-between align-items-start mb-3">
          <div>
            <div class="fw-semibold font-monospace">{{ c.code }}</div>
            <div class="small text-muted">{{ c.recipientName || c.recipientEmail || 'No recipient on file' }}</div>
          </div>
          <button class="btn-close" aria-label="Close" (click)="closeManage()"></button>
        </div>

        <div class="d-flex justify-content-between align-items-center mb-2">
          <span class="badge" [ngClass]="statusBadgeClass(c.status)">{{ c.status }}</span>
          <span class="badge bg-secondary-subtle text-secondary-emphasis">Balance: &#8377;{{ balance() | number:'1.2-2' }}</span>
        </div>

        @if (loadingHistory()) { <p class="small text-muted">Loading…</p> }
        @else if (history().length > 0) {
          <div class="small mb-2" style="max-height: 160px; overflow-y: auto;">
            @for (t of history(); track t.id) {
              <div class="d-flex justify-content-between border-bottom py-1">
                <span>
                  {{ t.description || t.type }}
                  <span class="text-muted">&middot; {{ t.createdAt | date:'mediumDate' }}</span>
                </span>
                <span [class.text-success]="t.amount > 0" [class.text-danger]="t.amount < 0">
                  {{ t.amount > 0 ? '+' : '' }}&#8377;{{ t.amount | number:'1.2-2' }}
                </span>
              </div>
            }
          </div>
        } @else {
          <div class="small text-muted mb-2">No activity yet.</div>
        }

        <hr />
        <div class="row g-2 align-items-end mb-2">
          <div class="col-5">
            <label class="form-label small mb-1">Adjust by (Rs.)</label>
            <input type="number" class="form-control form-control-sm" placeholder="e.g. 200 or -200" [(ngModel)]="adjustAmount" />
          </div>
          <div class="col-7">
            <label class="form-label small mb-1">Reason</label>
            <input class="form-control form-control-sm" [(ngModel)]="adjustReason" />
          </div>
        </div>
        @if (adjustError()) { <div class="alert alert-danger py-1 small">{{ adjustError() }}</div> }
        <div class="d-flex justify-content-between align-items-center">
          <button class="btn btn-sm btn-outline-secondary" [disabled]="statusSaving()" (click)="toggleStatus(c)">
            {{ c.status === 'DISABLED' ? 'Re-activate card' : 'Disable card' }}
          </button>
          <button class="btn btn-sm btn-primary" [disabled]="adjusting()" (click)="submitAdjust(c)">
            {{ adjusting() ? 'Applying…' : 'Apply adjustment' }}
          </button>
        </div>
      </div>
    </div>
  }
  `,
  styles: [`
    .tfa-modal-backdrop { position: fixed; inset: 0; background: rgba(0,0,0,0.45); z-index: 1050; display: flex; align-items: flex-start; justify-content: center; padding: 6vh 1rem; overflow-y: auto; }
    .tfa-modal { background: #fff; border-radius: 10px; padding: 1.25rem; max-width: 480px; width: 100%; max-height: 85vh; overflow-y: auto; }
  `]
})
export class AdminGiftCardsComponent implements OnInit {
  private http = inject(HttpClient);

  cards = signal<AdminGiftCardListItem[]>([]);
  message = signal('');
  searchTerm = signal('');
  private searchDebounce: ReturnType<typeof setTimeout> | undefined;

  issuing = signal(false);
  issuingSaving = signal(false);
  issueError = signal('');
  issueForm = { amount: 500, recipientEmail: '', recipientName: '', reason: '' };

  active = signal<AdminGiftCardListItem | null>(null);
  balance = signal(0);
  history = signal<GiftCardTransaction[]>([]);
  loadingHistory = signal(false);
  adjustAmount: number | null = null;
  adjustReason = '';
  adjusting = signal(false);
  adjustError = signal('');
  statusSaving = signal(false);

  ngOnInit(): void { this.load(); }

  onSearchChange(value: string): void {
    this.searchTerm.set(value);
    clearTimeout(this.searchDebounce);
    this.searchDebounce = setTimeout(() => this.load(), 350);
  }

  load(): void {
    const params: Record<string, string> = {};
    const term = this.searchTerm().trim();
    if (term) params['search'] = term;
    this.http.get<AdminGiftCardListItem[]>(`${environment.apiBaseUrl}/admin/giftcards`, { params })
      .subscribe((r) => this.cards.set(r));
  }

  statusBadgeClass(status: string): string {
    if (status === 'ACTIVE') return 'bg-success-subtle text-success-emphasis';
    if (status === 'DISABLED') return 'bg-danger-subtle text-danger-emphasis';
    return 'bg-warning-subtle text-warning-emphasis';
  }

  openIssue(): void {
    this.issueForm = { amount: 500, recipientEmail: '', recipientName: '', reason: '' };
    this.issueError.set('');
    this.issuing.set(true);
  }

  closeIssue(): void { this.issuing.set(false); }

  submitIssue(): void {
    this.issueError.set('');
    if (!this.issueForm.amount || this.issueForm.amount <= 0) { this.issueError.set('Enter an amount greater than zero.'); return; }
    if (!this.issueForm.recipientEmail.trim()) { this.issueError.set('A recipient email is required.'); return; }
    if (!this.issueForm.reason.trim()) { this.issueError.set('A reason is required.'); return; }

    this.issuingSaving.set(true);
    this.http.post<AdminGiftCardListItem>(`${environment.apiBaseUrl}/admin/giftcards`, {
      amount: this.issueForm.amount, recipientEmail: this.issueForm.recipientEmail.trim(),
      recipientName: this.issueForm.recipientName.trim() || null, reason: this.issueForm.reason.trim()
    }).subscribe({
      next: (card) => {
        this.issuingSaving.set(false);
        this.issuing.set(false);
        this.message.set(`Gift card ${card.code} issued for Rs. ${card.initialValue}.`);
        this.load();
      },
      error: (err) => { this.issuingSaving.set(false); this.issueError.set(err?.error?.message || 'Could not issue gift card.'); }
    });
  }

  openManage(c: AdminGiftCardListItem): void {
    this.active.set(c);
    this.balance.set(c.balance);
    this.adjustAmount = null;
    this.adjustReason = '';
    this.adjustError.set('');
    this.loadingHistory.set(true);
    this.http.get<{ balance: number; history: GiftCardTransaction[] }>(`${environment.apiBaseUrl}/admin/giftcards/${c.id}/history`)
      .subscribe({
        next: (r) => { this.balance.set(r.balance); this.history.set(r.history); this.loadingHistory.set(false); },
        error: () => this.loadingHistory.set(false)
      });
  }

  closeManage(): void { this.active.set(null); }

  submitAdjust(c: AdminGiftCardListItem): void {
    this.adjustError.set('');
    if (!this.adjustAmount) { this.adjustError.set('Enter a non-zero amount.'); return; }
    if (!this.adjustReason.trim()) { this.adjustError.set('A reason is required for a manual adjustment.'); return; }

    this.adjusting.set(true);
    this.http.post<{ newBalance: number }>(`${environment.apiBaseUrl}/admin/giftcards/${c.id}/adjust`, {
      amount: this.adjustAmount, reason: this.adjustReason.trim()
    }).subscribe({
      next: (r) => {
        this.adjusting.set(false);
        this.balance.set(r.newBalance);
        this.adjustAmount = null;
        this.adjustReason = '';
        this.openManage(c);
        this.load();
      },
      error: (err) => { this.adjusting.set(false); this.adjustError.set(err?.error?.message || 'Could not apply adjustment.'); }
    });
  }

  toggleStatus(c: AdminGiftCardListItem): void {
    const nextStatus = c.status === 'DISABLED' ? 'ACTIVE' : 'DISABLED';
    this.statusSaving.set(true);
    this.http.put<{ status: string }>(`${environment.apiBaseUrl}/admin/giftcards/${c.id}/status`, { status: nextStatus })
      .subscribe({
        next: (r) => {
          this.statusSaving.set(false);
          this.active.update((cur) => cur ? { ...cur, status: r.status as any } : cur);
          this.load();
        },
        error: () => { this.statusSaving.set(false); }
      });
  }
}

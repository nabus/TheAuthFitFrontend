import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { LoyaltyService } from '../../core/services/loyalty.service';
import { LoyaltyBalance, LoyaltyTransaction } from '../../core/models/models';

const TYPE_LABELS: Record<string, string> = {
  EARNED: 'Earned', REDEEMED: 'Redeemed', ADJUSTED: 'Adjustment'
};

/**
 * "My loyalty points" - balance, how points work, and the transaction ledger. Points
 * themselves are earned/redeemed only as a side effect of checkout (OrdersController);
 * this page is purely informational, same role as Refer & Earn's own page.
 */
@Component({
  selector: 'tfa-loyalty',
  standalone: true,
  imports: [CommonModule],
  template: `
  <div class="container py-5" style="max-width: 760px;">
    <h1 class="fs-2 mb-1" style="font-family: var(--tp-ff-heading);">My loyalty points</h1>
    <p class="text-muted mb-4">Earn points on every order, and redeem them for a discount at checkout.</p>

    @if (balance(); as b) {
      <div class="rounded-3 p-4 mb-4 text-center" style="border:1px solid var(--tp-border-primary);">
        <div class="display-6 fw-bold">{{ b.balance }}</div>
        <div class="text-muted small">points &middot; worth &#8377;{{ (b.balance * b.pointValue) | number:'1.2-2' }}</div>
      </div>

      <div class="rounded-3 p-4 mb-4" style="border:1px solid var(--tp-border-primary);">
        <h2 class="fs-6 mb-2">How it works</h2>
        <ul class="small text-muted mb-0 ps-3">
          <li>Earn 1 point for every &#8377;{{ b.earnDivisor | number:'1.0-0' }} you spend, credited once your order is paid.</li>
          <li>Redeem {{ b.minRedeem }} or more points at checkout - each point is worth &#8377;{{ b.pointValue | number:'1.2-2' }}.</li>
          <li>You can redeem points for up to half of an order's value.</li>
        </ul>
      </div>
    }

    <h2 class="fs-6 mb-3">Activity</h2>
    @if (loading()) {
      <p class="text-muted small">Loading...</p>
    } @else if (history().length === 0) {
      <p class="text-muted small">No activity yet - place an order to start earning points.</p>
    } @else {
      <div class="d-flex flex-column gap-2">
        @for (t of history(); track t.id) {
          <div class="d-flex justify-content-between align-items-center rounded-3 p-3" style="border:1px solid var(--tp-border-primary);">
            <div>
              <div class="fw-semibold">{{ typeLabel(t.type) }}@if (t.orderNumber) { &middot; Order {{ t.orderNumber }} }</div>
              @if (t.description) { <div class="small text-muted">{{ t.description }}</div> }
              <div class="small text-muted">{{ t.createdAt | date:'medium' }}</div>
            </div>
            <span class="fw-semibold" [class.text-success]="t.points > 0" [class.text-danger]="t.points < 0">
              {{ t.points > 0 ? '+' : '' }}{{ t.points }}
            </span>
          </div>
        }
      </div>
    }
  </div>
  `
})
export class LoyaltyComponent implements OnInit {
  private loyaltyService = inject(LoyaltyService);

  balance = signal<LoyaltyBalance | null>(null);
  history = signal<LoyaltyTransaction[]>([]);
  loading = signal(true);

  ngOnInit(): void {
    this.loyaltyService.balance().subscribe((b) => this.balance.set(b));
    this.loyaltyService.history().subscribe({
      next: (h) => { this.history.set(h); this.loading.set(false); },
      error: () => this.loading.set(false)
    });
  }

  typeLabel(type: string): string {
    return TYPE_LABELS[type] ?? type;
  }
}

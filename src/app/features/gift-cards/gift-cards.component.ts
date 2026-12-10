import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { GiftCardService } from '../../core/services/giftcard.service';
import { environment } from '../../../environments/environment';

declare const Razorpay: any;

const PRESET_AMOUNTS = [500, 1000, 2000, 5000];

/**
 * Buy a gift card for someone (or yourself). Reached only once customerAuthGuard confirms the
 * shopper is logged in - mirrors CheckoutComponent's own Razorpay flow one-to-one (open an
 * order, launch Razorpay Checkout, verify the signature server-side) except it isn't tied to a
 * cart at all, just a one-off amount + recipient.
 */
@Component({
  selector: 'tfa-gift-cards',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
  <div class="container py-5" style="max-width: 640px;">
    <h1 class="fs-2 mb-2" style="font-family: var(--tp-ff-heading);">Gift cards</h1>
    <p class="text-muted mb-4">Send someone a The Auth Fit gift card - they can use it toward any order at checkout.</p>

    @if (sentCode()) {
      <div class="rounded-3 p-4 text-center" style="border:1px solid var(--tp-border-primary);">
        <i class="bi bi-check-circle-fill text-success fs-1"></i>
        <h2 class="fs-4 mt-2">Gift card sent!</h2>
        <p class="text-muted">We've emailed a Rs. {{ amount }} gift card to {{ recipientEmail }}.</p>
        <button type="button" class="btn tp-btn tp-btn-2 mt-2" (click)="resetForm()">Send another</button>
      </div>
    } @else {
      <form (ngSubmit)="purchase()">
        <div class="rounded-3 p-4 mb-4" style="border:1px solid var(--tp-border-primary);">
          <label class="form-label small mb-2 d-block">Amount</label>
          <div class="d-flex flex-wrap gap-2 mb-3">
            @for (preset of presetAmounts; track preset) {
              <button type="button" class="btn btn-sm" [class.tfa-amount-active]="amount === preset"
                      style="border:1px solid var(--tp-border-primary); min-width: 80px;"
                      (click)="amount = preset">&#8377;{{ preset }}</button>
            }
          </div>
          <label class="form-label small mb-1">Or enter a custom amount (Rs. {{ minAmount }}&ndash;{{ maxAmount }})</label>
          <input type="number" class="form-control" [min]="minAmount" [max]="maxAmount" [(ngModel)]="amount" name="amount" style="max-width: 200px;" />
        </div>

        <div class="rounded-3 p-4 mb-4" style="border:1px solid var(--tp-border-primary);">
          <h2 class="fs-5 mb-3">Recipient</h2>
          <div class="mb-3">
            <label class="form-label small mb-1">Recipient email *</label>
            <input type="email" class="form-control" required [(ngModel)]="recipientEmail" name="recipientEmail" />
          </div>
          <div class="mb-3">
            <label class="form-label small mb-1">Recipient name</label>
            <input class="form-control" [(ngModel)]="recipientName" name="recipientName" />
          </div>
          <div class="mb-3">
            <label class="form-label small mb-1">Your name (shown on the card)</label>
            <input class="form-control" [(ngModel)]="senderName" name="senderName" [placeholder]="auth.currentUser()?.fullName || ''" />
          </div>
          <div>
            <label class="form-label small mb-1">Personal message</label>
            <textarea class="form-control" rows="3" maxlength="500" [(ngModel)]="message" name="message"></textarea>
          </div>
        </div>

        @if (error()) { <p class="text-danger">{{ error() }}</p> }

        <button type="submit" class="tp-btn tp-btn-2 w-100 py-3" [disabled]="purchasing()">
          {{ purchasing() ? 'Processing...' : 'Pay ₹' + amount }}
        </button>
      </form>

      <hr class="my-5" />

      <div class="rounded-3 p-4" style="border:1px solid var(--tp-border-primary);">
        <h2 class="fs-5 mb-3">Check a gift card balance</h2>
        <div class="d-flex gap-2" style="max-width: 400px;">
          <input class="form-control" placeholder="Gift card code" [(ngModel)]="checkCode" name="checkCode" style="text-transform: uppercase;" />
          <button type="button" class="btn btn-sm btn-outline-secondary text-nowrap" (click)="checkBalance()">Check</button>
        </div>
        @if (checkResult(); as r) {
          @if (r.found) {
            <p class="small mt-2 mb-0">
              Balance: <strong>&#8377;{{ r.balance | number:'1.2-2' }}</strong>
              @if (r.status !== 'ACTIVE') { <span class="text-danger"> ({{ r.status }})</span> }
              @if (r.expiresAt) { <span class="text-muted"> &middot; valid till {{ r.expiresAt | date:'mediumDate' }}</span> }
            </p>
          } @else {
            <p class="small text-danger mt-2 mb-0">Gift card code not found.</p>
          }
        }
      </div>
    }
  </div>
  `,
  styles: [`
    .tfa-amount-active { background: var(--tfa-moss, #4A5A3F); color: #fff; border-color: var(--tfa-moss, #4A5A3F) !important; }
  `]
})
export class GiftCardsComponent implements OnInit {
  auth = inject(AuthService);
  private giftCards = inject(GiftCardService);
  private router = inject(Router);

  readonly presetAmounts = PRESET_AMOUNTS;
  readonly minAmount = 100;
  readonly maxAmount = 25000;

  amount = PRESET_AMOUNTS[1];
  recipientEmail = '';
  recipientName = '';
  senderName = '';
  message = '';

  purchasing = signal(false);
  error = signal('');
  sentCode = signal<string | null>(null);

  checkCode = '';
  checkResult = signal<{ found: boolean; balance: number; status?: string; expiresAt?: string } | null>(null);

  ngOnInit(): void {
    this.loadRazorpayScript();
  }

  private loadRazorpayScript(): void {
    if (document.getElementById('razorpay-checkout-js')) return;
    const script = document.createElement('script');
    script.id = 'razorpay-checkout-js';
    script.src = environment.razorpayCheckoutScriptUrl;
    document.body.appendChild(script);
  }

  resetForm(): void {
    this.sentCode.set(null);
    this.amount = PRESET_AMOUNTS[1];
    this.recipientEmail = '';
    this.recipientName = '';
    this.senderName = '';
    this.message = '';
    this.error.set('');
  }

  purchase(): void {
    this.error.set('');
    if (!this.recipientEmail.trim()) { this.error.set('A recipient email is required.'); return; }
    if (this.amount < this.minAmount || this.amount > this.maxAmount) {
      this.error.set(`Amount must be between Rs. ${this.minAmount} and Rs. ${this.maxAmount}.`);
      return;
    }

    this.purchasing.set(true);
    this.giftCards.purchase({
      amount: this.amount, recipientEmail: this.recipientEmail.trim(),
      recipientName: this.recipientName.trim() || null, senderName: this.senderName.trim() || null,
      message: this.message.trim() || null
    }).subscribe({
      next: (order) => this.launchRazorpay(order),
      error: (err) => { this.purchasing.set(false); this.error.set(err?.error?.message ?? 'Could not start gift card purchase.'); }
    });
  }

  private launchRazorpay(order: { giftCardId: string; amount: number; razorpayOrderId: string; razorpayKeyId: string }): void {
    let paymentHandled = false;
    const options = {
      key: order.razorpayKeyId,
      amount: Math.round(order.amount * 100),
      currency: 'INR',
      name: 'The Auth Fit',
      description: 'Gift card purchase',
      order_id: order.razorpayOrderId,
      prefill: { contact: this.auth.currentUser()?.phone, email: this.auth.currentUser()?.email },
      theme: { color: '#B8863F' },
      handler: (response: any) => { paymentHandled = true; this.verifyPayment(order.giftCardId, response); },
      modal: { ondismiss: () => { if (!paymentHandled) { this.purchasing.set(false); } } }
    };
    const rzp = new Razorpay(options);
    rzp.open();
  }

  private verifyPayment(giftCardId: string, response: any): void {
    this.giftCards.verifyPayment({
      giftCardId,
      razorpayOrderId: response.razorpay_order_id,
      razorpayPaymentId: response.razorpay_payment_id,
      razorpaySignature: response.razorpay_signature
    }).subscribe({
      next: () => { this.purchasing.set(false); this.sentCode.set('sent'); },
      error: () => { this.purchasing.set(false); this.error.set('Payment verification failed. Please contact support.'); }
    });
  }

  checkBalance(): void {
    if (!this.checkCode.trim()) return;
    this.giftCards.balance(this.checkCode.trim()).subscribe((r) => this.checkResult.set(r));
  }
}

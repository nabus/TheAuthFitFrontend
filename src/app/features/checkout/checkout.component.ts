import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { CartService } from '../../core/services/cart.service';
import { AuthService } from '../../core/services/auth.service';
import { ReferralService } from '../../core/services/referral.service';
import { environment } from '../../../environments/environment';

declare const Razorpay: any;

interface CreateOrderResponse {
  orderId: string; orderNumber: string; totalAmount: number;
  razorpayOrderId: string; razorpayKeyId: string;
}

interface SavedAddress {
  id: string; label?: string; line1: string; line2?: string;
  city: string; state: string; pincode: string; country: string; isDefault: boolean;
}

/**
 * Reached only once customerAuthGuard confirms the shopper is logged in (phone
 * OTP-verified). Collects/creates a shipping address, calls /orders/checkout to get a
 * Razorpay order, then launches Razorpay's checkout widget - which itself offers UPI,
 * cards, netbanking and wallets without any extra integration work here.
 */
@Component({
  selector: 'tfa-checkout',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
  <div class="container py-5" style="max-width: 640px;">
    <h1 class="fs-2 mb-4" style="font-family: var(--tp-ff-heading);">Checkout</h1>

    <div class="rounded-3 p-4 mb-4" style="border:1px solid var(--tp-border-primary);">
      <h2 class="fs-5 mb-3">Shipping address</h2>

      @if (savedAddresses().length > 0) {
        <div class="d-flex flex-column gap-2 mb-3">
          @for (a of savedAddresses(); track a.id) {
            <label class="d-flex gap-2 p-3 rounded-3"
                   style="border:1px solid var(--tp-border-primary); cursor:pointer;"
                   [style.borderColor]="selectedAddressId() === a.id ? 'var(--tp-theme-primary, #0989FF)' : 'var(--tp-border-primary)'">
              <input type="radio" name="savedAddress" class="mt-1" [checked]="selectedAddressId() === a.id" (change)="selectSavedAddress(a.id)" />
              <div>
                @if (a.label) { <div class="fw-semibold">{{ a.label }} @if (a.isDefault) { <span class="text-muted small">(default)</span> }</div> }
                <div class="small text-muted">
                  {{ a.line1 }}@if (a.line2) {, {{ a.line2 }}}, {{ a.city }}, {{ a.state }} {{ a.pincode }}
                </div>
              </div>
            </label>
          }
        </div>
      }

      @if (showNewAddressForm()) {
        <div class="row g-3">
          <div class="col-12"><input class="form-control" placeholder="Address line 1" [(ngModel)]="address.line1" /></div>
          <div class="col-12"><input class="form-control" placeholder="Address line 2 (optional)" [(ngModel)]="address.line2" /></div>
          <div class="col-md-4"><input class="form-control" placeholder="City" [(ngModel)]="address.city" /></div>
          <div class="col-md-4"><input class="form-control" placeholder="State" [(ngModel)]="address.state" /></div>
          <div class="col-md-4"><input class="form-control" placeholder="Pincode" [(ngModel)]="address.pincode" /></div>
        </div>
        @if (savedAddresses().length > 0) {
          <button type="button" class="btn btn-sm btn-link px-0 mt-2" (click)="cancelNewAddress()">Cancel - choose a saved address instead</button>
        }
      } @else {
        @if (savedAddresses().length < maxAddresses) {
          <button type="button" class="btn btn-sm" style="border:1px solid var(--tp-border-primary);" (click)="startNewAddress()">+ Add new address</button>
        } @else {
          <p class="small text-muted mb-0">You've saved the maximum of {{ maxAddresses }} addresses. Remove one from My account to add another.</p>
        }
      }
    </div>

    <div class="rounded-3 p-4 mb-4" style="border:1px solid var(--tp-border-primary);">
      <h2 class="fs-5 mb-3">Referral code <span class="small text-muted fw-normal">(optional)</span></h2>
      <input class="form-control" placeholder="Enter a referral code" [(ngModel)]="referralCode" style="text-transform: uppercase; max-width: 280px;" />
    </div>

    <div class="rounded-3 p-4 mb-4" style="border:1px solid var(--tp-border-primary);">
      <h2 class="fs-5 mb-3">Payment method</h2>
      <p class="text-muted small mb-0">You'll choose UPI, card, netbanking, or wallet on the next screen via Razorpay's secure checkout.</p>
    </div>

    @if (quote(); as q) {
      <div class="rounded-3 p-4 mb-4" style="border:1px solid var(--tp-border-primary);">
        <h2 class="fs-5 mb-3">Order summary</h2>
        <div class="d-flex justify-content-between mb-1"><span>Subtotal</span><span>&#8377;{{ q.subtotal | number:'1.2-2' }}</span></div>
        @if (q.discount > 0) {
          <div class="d-flex justify-content-between mb-1 text-success"><span>{{ q.firstOrderApplied ? 'First order offer (' + q.firstOrderPercent + '%)' : 'Discount' }}</span><span>-&#8377;{{ q.discount | number:'1.2-2' }}</span></div>
        }
        <div class="d-flex justify-content-between mb-1"><span>GST (5%)</span><span>&#8377;{{ q.tax | number:'1.2-2' }}</span></div>
        <div class="d-flex justify-content-between mb-2"><span>Shipping</span><span>{{ q.shipping === 0 ? 'Free' : '₹' + q.shipping }}</span></div>
        <hr class="my-2" />
        <div class="d-flex justify-content-between fw-bold"><span>Total</span><span>&#8377;{{ q.total | number:'1.2-2' }}</span></div>
      </div>
    }

    @if (error()) { <p class="text-danger">{{ error() }}</p> }

    <button class="tp-btn tp-btn-2 w-100 py-3" [disabled]="placing() || !addressComplete()" (click)="placeOrder()">
      {{ placing() ? 'Processing...' : 'Pay ₹' + (quote()?.total ?? cart.summary()?.subtotal ?? 0 | number:'1.2-2') }}
    </button>
  </div>
  `
})
export class CheckoutComponent implements OnInit {
  cart = inject(CartService);
  auth = inject(AuthService);
  private http = inject(HttpClient);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private referral = inject(ReferralService);

  placing = signal(false);
  error = signal('');
  couponCode: string | null = null;
  referralCode: string | null = null;
  quote = signal<{ subtotal: number; discount: number; shipping: number; tax: number; total: number; firstOrderApplied?: boolean; firstOrderPercent?: number } | null>(null);

  address = { label: 'Home', line1: '', line2: '', city: '', state: '', pincode: '', country: 'India' };
  savedAddresses = signal<SavedAddress[]>([]);
  selectedAddressId = signal<string | null>(null);
  showNewAddressForm = signal(false);
  readonly maxAddresses = 5;

  addressComplete(): boolean {
    if (!this.showNewAddressForm() && this.selectedAddressId()) return true;
    return this.showNewAddressForm() && !!(this.address.line1 && this.address.city && this.address.state && this.address.pincode);
  }

  ngOnInit(): void {
    this.cart.refresh().subscribe();
    this.loadSavedAddresses();
    // Pre-fill the referral box with whatever code was captured off a ?ref= link in the
    // last 7 days; the shopper can still clear or overwrite it before paying.
    this.referralCode = this.referral.getStoredCode();
    this.couponCode = this.route.snapshot.queryParamMap.get('coupon');
    const q = this.couponCode ? `?coupon=${encodeURIComponent(this.couponCode)}` : '';
    this.http.get<any>(`${environment.apiBaseUrl}/orders/quote/${this.cart.sessionId}${q}`).subscribe({
      next: (r) => this.quote.set(r),
      error: (err) => this.error.set(typeof err?.error === 'string' ? err.error : '')
    });
    this.loadRazorpayScript();
  }

  private loadRazorpayScript(): void {
    if (document.getElementById('razorpay-checkout-js')) return;
    const script = document.createElement('script');
    script.id = 'razorpay-checkout-js';
    script.src = environment.razorpayCheckoutScriptUrl;
    document.body.appendChild(script);
  }

  private loadSavedAddresses(): void {
    this.http.get<SavedAddress[]>(`${environment.apiBaseUrl}/orders/addresses`).subscribe({
      next: (list) => {
        this.savedAddresses.set(list);
        const preferred = list.find((a) => a.isDefault) ?? list[0];
        if (preferred) { this.selectedAddressId.set(preferred.id); this.showNewAddressForm.set(false); }
        else this.showNewAddressForm.set(true);
      },
      error: () => this.showNewAddressForm.set(true) // no saved addresses (or the call failed) - fall back to the form
    });
  }

  selectSavedAddress(id: string): void {
    this.selectedAddressId.set(id);
    this.showNewAddressForm.set(false);
  }

  startNewAddress(): void {
    this.showNewAddressForm.set(true);
    this.selectedAddressId.set(null);
  }

  cancelNewAddress(): void {
    this.showNewAddressForm.set(false);
    const preferred = this.savedAddresses().find((a) => a.isDefault) ?? this.savedAddresses()[0];
    if (preferred) this.selectedAddressId.set(preferred.id);
  }

  placeOrder(): void {
    this.placing.set(true);
    this.error.set('');

    const proceed = (addressId: string) => {
      this.http.post<CreateOrderResponse>(
        `${environment.apiBaseUrl}/orders/checkout/${this.cart.sessionId}`,
        { addressId, couponCode: this.couponCode, paymentMethod: 'RAZORPAY', referralCode: this.referralCode?.trim() || null }
      ).subscribe({
        next: (order) => this.launchRazorpay(order),
        error: (err) => { this.placing.set(false); this.error.set(err?.error?.message ?? err?.error ?? 'Could not create order.'); }
      });
    };

    if (!this.showNewAddressForm() && this.selectedAddressId()) {
      proceed(this.selectedAddressId()!);
      return;
    }

    this.http.post<SavedAddress>(`${environment.apiBaseUrl}/orders/addresses`, this.address).subscribe({
      next: (savedAddress) => {
        this.savedAddresses.update((list) => list.some((a) => a.id === savedAddress.id) ? list : [...list, savedAddress]);
        this.selectedAddressId.set(savedAddress.id);
        this.showNewAddressForm.set(false);
        proceed(savedAddress.id);
      },
      error: (err) => { this.placing.set(false); this.error.set(err?.error?.message ?? 'Could not save address.'); }
    });
  }

  private launchRazorpay(order: CreateOrderResponse): void {
    const options = {
      key: order.razorpayKeyId,
      amount: Math.round(order.totalAmount * 100),
      currency: 'INR',
      name: 'The Auth Fit',
      description: `Order ${order.orderNumber}`,
      order_id: order.razorpayOrderId,
      prefill: { contact: this.auth.currentUser()?.phone, email: this.auth.currentUser()?.email },
      theme: { color: '#B8863F' },
      handler: (response: any) => this.verifyPayment(order.orderId, response),
      modal: { ondismiss: () => this.placing.set(false) }
    };
    const rzp = new Razorpay(options);
    rzp.open();
  }

  private verifyPayment(orderId: string, response: any): void {
    this.http.post(`${environment.apiBaseUrl}/orders/verify-payment`, {
      orderId,
      razorpayOrderId: response.razorpay_order_id,
      razorpayPaymentId: response.razorpay_payment_id,
      razorpaySignature: response.razorpay_signature,
      sessionId: this.cart.sessionId
    }).subscribe({
      next: () => { this.cart.refresh().subscribe(); this.placing.set(false); this.router.navigate(['/'], { queryParams: { orderConfirmed: 1 } }); },
      error: () => { this.placing.set(false); this.error.set('Payment verification failed. Please contact support.'); }
    });
  }
}

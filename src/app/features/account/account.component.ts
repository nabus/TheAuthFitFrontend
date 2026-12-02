import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { CartService } from '../../core/services/cart.service';
import { environment } from '../../../environments/environment';

declare const Razorpay: any;

interface OrderSummary { id: string; orderNumber: string; totalAmount: number; status: string; paymentStatus: string; placedAt: string; }
interface SavedAddress { id: string; label?: string; line1: string; line2?: string; city: string; state: string; pincode: string; country: string; isDefault: boolean; }

@Component({
  selector: 'tfa-account',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
  <div class="container tfa-account py-5">
    @if (message()) { <div class="alert alert-info py-2">{{ message() }}</div> }
    <div class="tfa-account-head">
      <div>
        <h1 class="fs-2 mb-1" style="font-family: var(--tp-ff-heading);">My account</h1>
        <p class="text-muted mb-0">{{ auth.currentUser()?.fullName || 'Welcome back' }} · {{ auth.currentUser()?.phone }}</p>
      </div>
      <button class="btn btn-sm tfa-account-btn tfa-signout-mobile" (click)="logout()">
        <i class="bi bi-box-arrow-right"></i> Sign out
      </button>
      <div class="tfa-account-actions">
        <a routerLink="/account/profile" class="btn btn-sm tfa-account-btn">Edit profile</a>
        <a routerLink="/account/wishlist" class="btn btn-sm tfa-account-btn">My wishlist</a>
        <a routerLink="/account/refer" class="btn btn-sm tfa-account-btn">Refer & earn</a>
        <a routerLink="/returns" class="btn btn-sm tfa-account-btn">Request a return</a>
        <button class="btn btn-sm tfa-account-btn tfa-signout-desktop" (click)="logout()">
          <i class="bi bi-box-arrow-right"></i> Sign out
        </button>
      </div>
    </div>

    <h2 class="fs-5 mb-3">Order history</h2>
    <div class="rounded-3 p-3 d-none d-md-block" style="border:1px solid var(--tp-border-primary);">
      <table class="table mb-0">
        <thead><tr><th>Order #</th><th>Total</th><th>Status</th><th>Payment</th><th>Placed</th><th></th></tr></thead>
        <tbody>
          @for (o of orders(); track o.id) {
            <tr>
              <td class="fw-semibold"><a [routerLink]="['/account/orders', o.id]">{{ o.orderNumber }}</a></td>
              <td>&#8377;{{ o.totalAmount }}</td>
              <td>{{ o.status }}</td>
              <td>{{ o.paymentStatus }}</td>
              <td>{{ o.placedAt | date:'mediumDate' }}</td>
              <td class="text-end text-nowrap">
                <a [routerLink]="['/account/orders', o.id]" class="tp-btn tp-btn-border py-1 px-3 me-2">Track order</a>
                @if (o.status === 'PENDING_PAYMENT') {
                  <button class="tp-btn tp-btn-2 py-1 px-3" [disabled]="payingId() === o.id" (click)="payNow(o)">
                    {{ payingId() === o.id ? 'Opening...' : 'Pay now' }}
                  </button>
                }
              </td>
            </tr>
          } @empty {
            <tr><td colspan="6" class="text-muted">No orders yet.</td></tr>
          }
        </tbody>
      </table>
    </div>

    <div class="d-md-none">
      @if (orders().length === 0) {
        <p class="text-muted">No orders yet.</p>
      } @else {
        <div class="tfa-order-list">
          @for (o of orders(); track o.id) {
            <div class="tfa-order-card">
              <div class="tfa-order-card-top">
                <a [routerLink]="['/account/orders', o.id]" class="tfa-order-number">{{ o.orderNumber }}</a>
                <span class="tfa-order-date">{{ o.placedAt | date:'mediumDate' }}</span>
              </div>
              <div class="tfa-order-card-rows">
                <div class="tfa-order-row"><span>Total</span><span class="fw-semibold">&#8377;{{ o.totalAmount }}</span></div>
                <div class="tfa-order-row"><span>Status</span><span>{{ o.status }}</span></div>
                <div class="tfa-order-row"><span>Payment</span><span>{{ o.paymentStatus }}</span></div>
              </div>
              <div class="tfa-order-card-actions">
                <a [routerLink]="['/account/orders', o.id]" class="tp-btn tp-btn-border py-1 px-3">Track order</a>
                @if (o.status === 'PENDING_PAYMENT') {
                  <button class="tp-btn tp-btn-2 py-1 px-3" [disabled]="payingId() === o.id" (click)="payNow(o)">
                    {{ payingId() === o.id ? 'Opening...' : 'Pay now' }}
                  </button>
                }
              </div>
            </div>
          }
        </div>
      }
    </div>

    <h2 class="fs-5 mb-3 mt-5">Saved addresses</h2>
    <div class="rounded-3 p-3" style="border:1px solid var(--tp-border-primary);">
      @if (addresses().length === 0) {
        <p class="text-muted mb-0">No saved addresses yet - these are added automatically the first time you check out.</p>
      } @else {
        <div class="d-flex flex-column gap-2">
          @for (a of addresses(); track a.id) {
            <div class="d-flex justify-content-between align-items-start p-2 rounded-3" style="border:1px solid var(--tp-border-primary);">
              <div>
                @if (a.label) { <div class="fw-semibold">{{ a.label }} @if (a.isDefault) { <span class="text-muted small">(default)</span> }</div> }
                <div class="small text-muted">{{ a.line1 }}@if (a.line2) {, {{ a.line2 }}}, {{ a.city }}, {{ a.state }} {{ a.pincode }}</div>
              </div>
              <button class="btn btn-sm btn-link text-danger" (click)="deleteAddress(a.id)">Remove</button>
            </div>
          }
        </div>
      }
      <p class="small text-muted mt-2 mb-0">{{ addresses().length }} / {{ maxAddresses }} saved. New addresses are added at checkout.</p>
    </div>
  </div>
  `,
  styles: [`
    .tfa-account-head {
      position: relative;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 1.5rem;
      margin-bottom: 2.5rem;
    }
    .tfa-account-actions { display: flex; flex-wrap: wrap; gap: 0.5rem; }
    .tfa-account-btn { border: 1px solid var(--tp-border-primary); white-space: nowrap; }
    .tfa-account-btn i { margin-right: 0.3rem; font-size: 0.9em; }
    .tfa-signout-mobile { display: none; }

    .tfa-order-list { display: flex; flex-direction: column; gap: 0.75rem; }
    .tfa-order-card {
      border: 1px solid var(--tfa-line, #D9D3C5);
      border-radius: 6px;
      padding: 0.9rem 1rem;
    }
    .tfa-order-card-top {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      margin-bottom: 0.6rem;
      padding-bottom: 0.6rem;
      border-bottom: 1px solid var(--tfa-line, #D9D3C5);
    }
    .tfa-order-number { font-weight: 600; font-size: 0.95rem; }
    .tfa-order-date { font-size: 0.8rem; color: #8a8980; }
    .tfa-order-card-rows { display: flex; flex-direction: column; gap: 0.35rem; margin-bottom: 0.8rem; }
    .tfa-order-row { display: flex; justify-content: space-between; font-size: 0.88rem; }
    .tfa-order-row span:first-child { color: #8a8980; }
    .tfa-order-card-actions { display: flex; gap: 0.5rem; flex-wrap: wrap; }
    .tfa-order-card-actions > * { flex: 1; text-align: center; }

    @media (max-width: 575px) {
      .tfa-account { padding-top: 1.75rem !important; }
      .tfa-account-head { flex-direction: column; gap: 1rem; margin-bottom: 2rem; padding-right: 95px; }
      .tfa-account-head h1 { font-size: 1.6rem; }
      .tfa-signout-mobile {
        display: inline-flex;
        position: absolute;
        top: 0;
        right: 0;
        font-size: 0.82rem;
        padding: 0.4rem 0.75rem;
      }
      .tfa-signout-desktop { display: none; }
      .tfa-account-actions {
        flex-wrap: nowrap;
        overflow-x: auto;
        padding-bottom: 0.25rem;
        margin: 0 -1px;
      }
      .tfa-account-btn { font-size: 0.82rem; padding: 0.4rem 0.75rem; }
    }
  `]
})
export class AccountComponent implements OnInit {
  auth = inject(AuthService);
  private http = inject(HttpClient);
  private cart = inject(CartService);
  private router = inject(Router);
  orders = signal<OrderSummary[]>([]);
  addresses = signal<SavedAddress[]>([]);
  readonly maxAddresses = 5;
  payingId = signal<string | null>(null);
  message = signal('');

  ngOnInit(): void {
    this.loadOrders();
    this.loadAddresses();
    this.loadRazorpayScript();
  }

  private loadAddresses(): void {
    this.http.get<SavedAddress[]>(`${environment.apiBaseUrl}/orders/addresses`).subscribe((r) => this.addresses.set(r));
  }

  deleteAddress(id: string): void {
    this.http.delete(`${environment.apiBaseUrl}/orders/addresses/${id}`).subscribe({
      next: () => this.addresses.update((list) => list.filter((a) => a.id !== id)),
      error: () => this.message.set('Could not remove that address. Please try again.')
    });
  }

  private loadOrders(): void {
    this.http.get<OrderSummary[]>(`${environment.apiBaseUrl}/orders/my`).subscribe((r) => this.orders.set(r));
  }

  private loadRazorpayScript(): void {
    if (document.getElementById('razorpay-checkout-js')) return;
    const script = document.createElement('script');
    script.id = 'razorpay-checkout-js';
    script.src = environment.razorpayCheckoutScriptUrl;
    document.body.appendChild(script);
  }

  /** Retry payment for an unpaid order: get a fresh Razorpay order, then reopen the widget. */
  payNow(o: OrderSummary): void {
    this.payingId.set(o.id);
    this.message.set('');
    this.http.post<any>(`${environment.apiBaseUrl}/orders/${o.id}/pay`, {}).subscribe({
      next: (order) => {
        const rzp = new Razorpay({
          key: order.razorpayKeyId,
          amount: Math.round(order.totalAmount * 100),
          currency: 'INR',
          name: 'The Auth Fit',
          description: `Order ${order.orderNumber}`,
          order_id: order.razorpayOrderId,
          prefill: { contact: this.auth.currentUser()?.phone, email: this.auth.currentUser()?.email },
          theme: { color: '#B8863F' },
          handler: (response: any) => this.verify(order.orderId, response),
          modal: { ondismiss: () => this.payingId.set(null) }
        });
        rzp.open();
      },
      error: (err) => {
        this.payingId.set(null);
        this.message.set(typeof err?.error === 'string' ? err.error : 'Could not start payment. Please try again.');
      }
    });
  }

  private verify(orderId: string, response: any): void {
    this.http.post(`${environment.apiBaseUrl}/orders/verify-payment`, {
      orderId,
      razorpayOrderId: response.razorpay_order_id,
      razorpayPaymentId: response.razorpay_payment_id,
      razorpaySignature: response.razorpay_signature,
      sessionId: this.cart.sessionId
    }).subscribe({
      next: () => { this.cart.refresh().subscribe(); this.payingId.set(null); this.message.set('Payment successful - your order is confirmed.'); this.loadOrders(); },
      error: () => { this.payingId.set(null); this.message.set('Payment verification failed. Please contact support.'); }
    });
  }

  logout(): void {
    this.auth.logout();
    this.router.navigate(['/']);
  }
}

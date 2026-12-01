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
  <div class="container py-5">
    @if (message()) { <div class="alert alert-info py-2">{{ message() }}</div> }
    <div class="d-flex justify-content-between align-items-start mb-4">
      <div>
        <h1 class="fs-2 mb-1" style="font-family: var(--tp-ff-heading);">My account</h1>
        <p class="text-muted mb-0">{{ auth.currentUser()?.fullName || 'Welcome back' }} · {{ auth.currentUser()?.phone }}</p>
      </div>
      <div class="d-flex gap-2">
        <a routerLink="/account/profile" class="btn btn-sm" style="border:1px solid var(--tp-border-primary);">Edit profile</a>
        <a routerLink="/account/refer" class="btn btn-sm" style="border:1px solid var(--tp-border-primary);">Refer & earn</a>
        <a routerLink="/returns" class="btn btn-sm" style="border:1px solid var(--tp-border-primary);">Request a return</a>
        <button class="btn btn-sm" style="border:1px solid var(--tp-border-primary);" (click)="logout()">Sign out</button>
      </div>
    </div>

    <h2 class="fs-5 mb-3">Order history</h2>
    <div class="rounded-3 p-3" style="border:1px solid var(--tp-border-primary);">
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
  `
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

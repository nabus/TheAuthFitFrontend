import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { CartService } from '../../core/services/cart.service';
import { environment } from '../../../environments/environment';

declare const Razorpay: any;

interface OrderItem { name: string; size?: string; color?: string; unitPrice: number; quantity: number; lineTotal: number; slug?: string; imageUrl?: string; isPreorder?: boolean; }
interface HistoryEntry { status: string; note?: string; createdAt: string; }
interface OrderDetail {
  id: string; orderNumber: string; status: string; paymentStatus: string; placedAt: string;
  subtotal: number; discountAmount: number; shippingFee: number; taxAmount: number; totalAmount: number;
  courierName?: string; trackingNumber?: string; trackingUrl?: string; shippedAt?: string; deliveredAt?: string;
  address?: { line1: string; line2?: string; landmark?: string; city: string; state: string; pincode: string };
  items: OrderItem[]; history: HistoryEntry[];
  refundId?: string; refundedAmount?: number; refundedAt?: string;
}

/** Customer-facing order tracking: status timeline, courier/tracking details, items and totals. */
@Component({
  selector: 'tfa-order-detail',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
  <div class="container py-5" style="max-width: 900px;">
    @if (loading()) {
      <p class="mt-4 text-muted">Loading order...</p>
    } @else if (!order()) {
      <p class="mt-4 text-danger">We couldn't find this order.</p>
    } @else {
      @let o = order()!;
      <div class="d-flex flex-wrap justify-content-between align-items-start mt-3 mb-4 gap-2">
        <div>
          <h1 class="fs-2 mb-1" style="font-family: var(--tp-ff-heading);">Order {{ o.orderNumber }}</h1>
          <p class="text-muted mb-0">Placed on {{ o.placedAt | date:'mediumDate' }}</p>
        </div>
        <div class="d-flex align-items-center gap-2">
          @if (o.paymentStatus === 'SUCCESS') {
            <button class="tp-btn tp-btn-border py-2 px-4" [disabled]="downloadingInvoice()" (click)="downloadInvoice()">
              @if (!downloadingInvoice()) { <i class="bi bi-download me-1"></i> }
              {{ downloadingInvoice() ? 'Preparing...' : 'Invoice' }}
            </button>
          }
          <button class="tp-btn tp-btn-border py-2 px-4" [disabled]="reordering()" (click)="reorder()">
            {{ reordering() ? 'Adding...' : 'Reorder' }}
          </button>
          @if (o.status === 'PENDING_PAYMENT') {
            <button class="tp-btn tp-btn-2 py-2 px-4" [disabled]="paying()" (click)="payNow()">
              {{ paying() ? 'Opening...' : 'Pay now' }}
            </button>
          }
          @if (o.status === 'PENDING_PAYMENT' || o.status === 'PAID' || o.status === 'PACKED') {
            @if (!confirmingCancel()) {
              <button class="tp-btn tp-btn-border py-2 px-4" (click)="confirmingCancel.set(true)"><i class="bi bi-x-circle me-1"></i> Cancel</button>
            } @else {
              <div class="d-flex align-items-center gap-2">
                <span class="small text-muted">Cancel this order?</span>
                <button class="btn btn-sm btn-dark" [disabled]="cancelling()" (click)="cancelOrder()">
                  {{ cancelling() ? 'Cancelling...' : 'Yes, cancel' }}
                </button>
                <button class="btn btn-sm btn-outline-secondary" [disabled]="cancelling()" (click)="confirmingCancel.set(false)">No</button>
              </div>
            }
          }
        </div>
      </div>

      @if (message()) { <div class="alert alert-info py-2">{{ message() }}</div> }

      @if (reorderResult(); as rr) {
        <div class="alert alert-success py-2 d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
          <span>
            @if (rr.addedCount > 0) {
              {{ rr.addedCount }} item{{ rr.addedCount > 1 ? 's' : '' }} added to your cart.
            } @else {
              None of these items could be added to your cart right now.
            }
          </span>
          @if (rr.addedCount > 0) { <a routerLink="/cart" class="tp-btn tp-btn-border py-1 px-3">View cart</a> }
        </div>
        @if (rr.notes.length > 0) {
          <ul class="small text-muted mb-3">
            @for (n of rr.notes; track $index) { <li>{{ n.productName }}: {{ n.message }}</li> }
          </ul>
        }
      }

      <!-- Status timeline -->
      <div class="rounded-3 p-4 mb-4" style="border:1px solid var(--tp-border-primary);">
        @if (o.status === 'CANCELLED' || o.status === 'RETURNED') {
          <div class="alert alert-secondary mb-3 py-2">
            <div>This order was <strong>{{ o.status === 'CANCELLED' ? 'cancelled' : 'returned' }}</strong>.</div>
            @if (o.refundId) {
              <div class="mt-1">
                <i class="bi bi-check-circle-fill text-success"></i>
                Refunded &#8377;{{ o.refundedAmount | number:'1.2-2' }} to your original payment method on {{ o.refundedAt | date:'mediumDate' }}.
              </div>
            } @else if (o.status === 'CANCELLED' && o.paymentStatus === 'SUCCESS') {
              <div class="mt-1 text-muted">Your payment of &#8377;{{ o.totalAmount | number:'1.2-2' }} will be refunded to your original payment method within 5-7 working days.</div>
            }
          </div>
        }
        <div class="d-flex justify-content-between position-relative" style="gap: 4px;">
          @for (s of steps(); track s.status; let i = $index) {
            <div class="text-center flex-fill position-relative" style="min-width: 0;">
              @if (i > 0) {
                <div class="position-absolute" style="top:15px; right:50%; width:100%; height:3px; z-index:0;"
                     [style.background]="s.done ? accent : '#dfe3e8'"></div>
              }
              <div class="mx-auto d-flex align-items-center justify-content-center rounded-circle position-relative"
                   style="width:32px; height:32px; z-index:1; font-size:14px; font-weight:600;"
                   [style.background]="s.done ? accent : '#fff'"
                   [style.color]="s.done ? '#fff' : '#9aa3ad'"
                   [style.border]="s.done ? '2px solid ' + accent : '2px solid #dfe3e8'">
                @if (s.done) { &#10003; } @else { {{ i + 1 }} }
              </div>
              <div class="mt-2 small" [class.fw-semibold]="s.current" [style.color]="s.done ? '#111' : '#9aa3ad'">{{ s.label }}</div>
              <div class="text-muted" style="font-size:11px;">{{ s.at ? (s.at | date:'d MMM, h:mm a') : '' }}</div>
            </div>
          }
        </div>
      </div>

      <!-- Courier / tracking -->
      @if (o.courierName || o.trackingNumber) {
        <div class="rounded-3 p-4 mb-4" style="border:1px solid var(--tp-border-primary);">
          <h2 class="fs-5 mb-3">Shipment details</h2>
          <div class="row g-3">
            @if (o.courierName) { <div class="col-sm-4"><div class="text-muted small">Courier</div><div class="fw-semibold">{{ o.courierName }}</div></div> }
            @if (o.trackingNumber) { <div class="col-sm-4"><div class="text-muted small">Tracking number</div><div class="fw-semibold">{{ o.trackingNumber }}</div></div> }
            @if (o.trackingUrl) {
              <div class="col-sm-4 d-flex align-items-end">
                <a [href]="o.trackingUrl" target="_blank" rel="noopener" class="tp-btn tp-btn-border py-2 px-3">Track on courier site</a>
              </div>
            }
          </div>
        </div>
      }

      <div class="row g-4">
        <div class="col-lg-7">
          <div class="rounded-3 p-4" style="border:1px solid var(--tp-border-primary);">
            <h2 class="fs-5 mb-3">Items</h2>
            @for (it of o.items; track $index) {
              <div class="d-flex gap-3 align-items-center py-2" [class.border-top]="$index > 0">
                <div style="width:64px; height:64px; background:#f3f4f6; border-radius:8px; overflow:hidden; flex-shrink:0;">
                  @if (it.imageUrl) { <img [src]="it.imageUrl" [alt]="it.name" style="width:100%; height:100%; object-fit:cover;" /> }
                </div>
                <div class="flex-fill" style="min-width:0;">
                  @if (it.slug) { <a [routerLink]="['/product', it.slug]" class="fw-semibold">{{ it.name }}</a> }
                  @else { <span class="fw-semibold">{{ it.name }}</span> }
                  @if (it.isPreorder) {
                    <span class="badge rounded-pill ms-1" style="background:#eef3ff; color:#2954d6; font-weight:500;">Pre-order</span>
                  }
                  @if (it.slug && isPurchased(o.status)) {
                    <div><a [routerLink]="['/product', it.slug]" class="small"><i class="bi bi-star"></i> Rate this product</a></div>
                  }
                  <div class="text-muted small">
                    {{ variantText(it) }}Qty {{ it.quantity }}
                  </div>
                </div>
                <div class="fw-semibold">&#8377;{{ it.lineTotal | number:'1.2-2' }}</div>
              </div>
            }
          </div>
        </div>

        <div class="col-lg-5">
          <div class="rounded-3 p-4 mb-4" style="border:1px solid var(--tp-border-primary);">
            <h2 class="fs-5 mb-3">Payment summary</h2>
            <div class="d-flex justify-content-between mb-1"><span>Subtotal</span><span>&#8377;{{ o.subtotal | number:'1.2-2' }}</span></div>
            <div class="text-muted small mb-1">(Inclusive of GST: &#8377;{{ o.taxAmount | number:'1.2-2' }})</div>
            @if (o.discountAmount > 0) {
              <div class="d-flex justify-content-between mb-1 text-success"><span>Discount</span><span>-&#8377;{{ o.discountAmount | number:'1.2-2' }}</span></div>
            }
            <div class="d-flex justify-content-between mb-2">
              <span><i class="bi bi-truck me-1"></i>Shipping</span>
              @if (o.shippingFee > 0) {
                <span>&#8377;{{ o.shippingFee | number:'1.2-2' }}</span>
              } @else {
                <span class="text-success">Free</span>
              }
            </div>
            <hr class="my-2" />
            <div class="d-flex justify-content-between fw-bold"><span>Total</span><span>&#8377;{{ o.totalAmount | number:'1.2-2' }}</span></div>
            <div class="text-muted small mt-2">Payment: {{ o.paymentStatus }}</div>
          </div>

          @if (o.address) {
            <div class="rounded-3 p-4" style="border:1px solid var(--tp-border-primary);">
              <h2 class="fs-5 mb-3">Delivering to</h2>
              <div>{{ o.address.line1 }}</div>
              @if (o.address.line2) { <div>{{ o.address.line2 }}</div> }
              @if (o.address.landmark) { <div class="text-muted small">Landmark: {{ o.address.landmark }}</div> }
              <div>{{ o.address.city }}, {{ o.address.state }} - {{ o.address.pincode }}</div>
            </div>
          }
        </div>
      </div>

      <!-- Full activity log -->
      @if (o.history.length > 0) {
        <div class="rounded-3 p-4 mt-4" style="border:1px solid var(--tp-border-primary);">
          <h2 class="fs-5 mb-3">Order activity</h2>
          @for (h of historyDesc(); track $index) {
            <div class="d-flex justify-content-between py-1 small">
              <span><strong>{{ label(h.status) }}</strong>@if (h.note) { <span class="text-muted"> - {{ h.note }}</span> }</span>
              <span class="text-muted">{{ h.createdAt | date:'d MMM y, h:mm a' }}</span>
            </div>
          }
        </div>
      }
    }
  </div>
  `,
  styles: [`
    @media (max-width: 575px) {
      h1.fs-2 { font-size: 1.5rem; }
      .tp-btn { font-size: 0.8rem; padding: 0.35rem 0.6rem; }
      .btn.btn-sm { font-size: 0.8rem; }
    }
  `]
})
export class OrderDetailComponent implements OnInit {
  private http = inject(HttpClient);
  private route = inject(ActivatedRoute);
  private auth = inject(AuthService);
  private cart = inject(CartService);

  readonly accent = '#198754'; // same green as a PAID/SUCCESS/DELIVERED badge elsewhere in the store
  order = signal<OrderDetail | null>(null);
  loading = signal(true);
  paying = signal(false);
  confirmingCancel = signal(false);
  cancelling = signal(false);
  downloadingInvoice = signal(false);
  message = signal('');
  reordering = signal(false);
  reorderResult = signal<{ addedCount: number; notes: { productName: string; message: string }[] } | null>(null);

  private readonly flow = [
    { status: 'PENDING_PAYMENT', label: 'Placed' },
    { status: 'PAID', label: 'Paid' },
    { status: 'PACKED', label: 'Packed' },
    { status: 'SHIPPED', label: 'Shipped' },
    { status: 'DELIVERED', label: 'Delivered' }
  ];

  steps = computed(() => {
    const o = this.order();
    if (!o) return [];
    // For cancelled/returned orders, progress is whatever the history actually reached.
    const reached = new Set(o.history.map((h) => h.status));
    const idxFromStatus = this.flow.findIndex((f) => f.status === o.status);
    const currentIdx = idxFromStatus >= 0
      ? idxFromStatus
      : Math.max(-1, ...this.flow.map((f, i) => (reached.has(f.status) ? i : -1)));

    return this.flow.map((f, i) => {
      const entries = o.history.filter((h) => h.status === f.status);
      const at = entries.length ? entries[0].createdAt : (i === 0 ? o.placedAt : undefined);
      return { status: f.status, label: f.label, done: i <= currentIdx, current: i === currentIdx, at };
    });
  });

  historyDesc = computed(() => [...(this.order()?.history ?? [])].reverse());

  /** Only delivered orders can be reviewed (mirrors the backend rule). */
  isPurchased(status: string): boolean {
    return status === 'DELIVERED';
  }

  variantText(it: OrderItem): string {
    const parts = [it.color, it.size].filter((x) => !!x);
    return parts.length ? parts.join(' / ') + ' · ' : '';
  }

  label(status: string): string {
    const map: Record<string, string> = {
      PENDING_PAYMENT: 'Order placed', PAID: 'Payment received', PACKED: 'Packed', SHIPPED: 'Shipped',
      DELIVERED: 'Delivered', CANCELLED: 'Cancelled', RETURNED: 'Returned'
    };
    return map[status] ?? status;
  }

  ngOnInit(): void {
    this.load();
    this.loadRazorpayScript();
  }

  private load(): void {
    const id = this.route.snapshot.paramMap.get('id');
    this.http.get<OrderDetail>(`${environment.apiBaseUrl}/orders/${id}`).subscribe({
      next: (o) => { this.order.set(o); this.loading.set(false); },
      error: () => { this.order.set(null); this.loading.set(false); }
    });
  }

  private loadRazorpayScript(): void {
    if (document.getElementById('razorpay-checkout-js')) return;
    const script = document.createElement('script');
    script.id = 'razorpay-checkout-js';
    script.src = environment.razorpayCheckoutScriptUrl;
    document.body.appendChild(script);
  }

  payNow(): void {
    const o = this.order();
    if (!o) return;
    this.paying.set(true);
    this.message.set('');
    this.http.post<any>(`${environment.apiBaseUrl}/orders/${o.id}/pay`, {}).subscribe({
      next: (r) => {
        new Razorpay({
          key: r.razorpayKeyId,
          amount: Math.round(r.totalAmount * 100),
          currency: 'INR',
          name: 'The Auth Fit',
          description: `Order ${r.orderNumber}`,
          order_id: r.razorpayOrderId,
          prefill: { contact: this.auth.currentUser()?.phone, email: this.auth.currentUser()?.email },
          theme: { color: '#B8863F' },
          handler: (resp: any) => this.verify(r.orderId, resp),
          modal: { ondismiss: () => this.paying.set(false) }
        }).open();
      },
      error: (err) => {
        this.paying.set(false);
        this.message.set(typeof err?.error === 'string' ? err.error : 'Could not start payment. Please try again.');
      }
    });
  }

  private verify(orderId: string, resp: any): void {
    this.http.post(`${environment.apiBaseUrl}/orders/verify-payment`, {
      orderId,
      razorpayOrderId: resp.razorpay_order_id,
      razorpayPaymentId: resp.razorpay_payment_id,
      razorpaySignature: resp.razorpay_signature,
      sessionId: this.cart.sessionId
    }).subscribe({
      next: () => { this.cart.refresh().subscribe(); this.paying.set(false); this.message.set('Payment successful - your order is confirmed.'); this.load(); },
      error: () => { this.paying.set(false); this.message.set('Payment verification failed. Please contact support.'); }
    });
  }

  /** A plain <a href> wouldn't carry the Authorization header, so the PDF is fetched as a
   * blob via HttpClient (which does attach it via the auth interceptor) and then "clicked"
   * through a throwaway anchor to trigger the browser's normal save-file behaviour. */
  downloadInvoice(): void {
    const o = this.order();
    if (!o) return;
    this.downloadingInvoice.set(true);
    this.message.set('');
    this.http.get(`${environment.apiBaseUrl}/orders/${o.id}/invoice`, { responseType: 'blob' }).subscribe({
      next: (blob) => {
        this.downloadingInvoice.set(false);
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Invoice-${o.orderNumber}.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
      },
      error: () => {
        this.downloadingInvoice.set(false);
        this.message.set('Could not download the invoice. Please try again.');
      }
    });
  }

  /** Re-adds this order's items to the shopper's real cart at today's price/stock - see
   * OrdersController.Reorder for exactly what counts as "skipped" vs "added at a reduced
   * quantity". Always targets cart.sessionId (the shopper's real persisted cart), never a
   * Buy Now throwaway session, since there's no such concept on this page. */
  reorder(): void {
    const o = this.order();
    if (!o) return;
    this.reordering.set(true);
    this.reorderResult.set(null);
    this.message.set('');
    this.http.post<{ addedCount: number; notes: { productName: string; message: string }[] }>(
      `${environment.apiBaseUrl}/orders/${o.id}/reorder`, { sessionId: this.cart.sessionId }
    ).subscribe({
      next: (r) => {
        this.reordering.set(false);
        this.reorderResult.set(r);
        this.cart.refresh().subscribe();
      },
      error: (err) => {
        this.reordering.set(false);
        this.message.set(err?.error?.message ?? 'Could not reorder these items. Please try again.');
      }
    });
  }

  cancelOrder(): void {
    const o = this.order();
    if (!o) return;
    this.cancelling.set(true);
    this.message.set('');
    this.http.post<any>(`${environment.apiBaseUrl}/orders/${o.id}/cancel`, {}).subscribe({
      next: (r) => {
        this.cancelling.set(false);
        this.confirmingCancel.set(false);
        this.message.set(r?.message ?? 'Order cancelled.');
        this.load();
      },
      error: (err) => {
        this.cancelling.set(false);
        this.message.set(err?.error?.message ?? 'Could not cancel the order. Please try again.');
      }
    });
  }
}

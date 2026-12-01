import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environments/environment';

interface AdminOrderRow {
  id: string; orderNumber: string; totalAmount: number; itemCount: number; status: string; paymentStatus: string; placedAt: string;
  courierName?: string; trackingNumber?: string; trackingUrl?: string;
  // local edit state
  open?: boolean; newStatus?: string; note?: string; saving?: boolean;
}

@Component({
  selector: 'tfa-admin-orders',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
  <h1 class="tfa-display fs-3 mb-4">Orders</h1>
  @if (message()) { <div class="alert alert-info py-2">{{ message() }}</div> }
  <div class="tfa-card rounded-3 p-3">
    <table class="table mb-0 align-middle">
      <thead><tr><th>Order #</th><th>Total</th><th>Items</th><th>Status</th><th>Payment</th><th>Placed</th><th></th></tr></thead>
      <tbody>
        @for (o of orders(); track o.id) {
          <tr>
            <td class="fw-semibold">{{ o.orderNumber }}</td>
            <td>&#8377;{{ o.totalAmount }}</td>
            <td>{{ o.itemCount }}</td>
            <td>{{ o.status }}</td>
            <td>{{ o.paymentStatus }}</td>
            <td>{{ o.placedAt | date:'short' }}</td>
            <td class="text-end">
              <button class="btn btn-sm btn-outline-secondary" (click)="toggle(o)">{{ o.open ? 'Close' : 'Update' }}</button>
            </td>
          </tr>
          @if (o.open) {
            <tr>
              <td colspan="7" class="bg-light">
                <div class="row g-2 p-2">
                  <div class="col-md-3">
                    <label class="form-label small mb-1">Status</label>
                    <select class="form-select form-select-sm" [(ngModel)]="o.newStatus">
                      <option value="PENDING_PAYMENT">Pending payment</option>
                      <option value="PAID">Paid</option>
                      <option value="PACKED">Packed</option>
                      <option value="SHIPPED">Shipped</option>
                      <option value="DELIVERED">Delivered</option>
                      <option value="CANCELLED">Cancelled</option>
                      <option value="RETURNED">Returned</option>
                    </select>
                  </div>
                  <div class="col-md-3">
                    <label class="form-label small mb-1">Courier</label>
                    <input class="form-control form-control-sm" placeholder="e.g. Delhivery" [(ngModel)]="o.courierName" />
                  </div>
                  <div class="col-md-3">
                    <label class="form-label small mb-1">Tracking number</label>
                    <input class="form-control form-control-sm" [(ngModel)]="o.trackingNumber" />
                  </div>
                  <div class="col-md-3">
                    <label class="form-label small mb-1">Tracking link (optional)</label>
                    <input class="form-control form-control-sm" placeholder="https://..." [(ngModel)]="o.trackingUrl" />
                  </div>
                  <div class="col-md-9">
                    <label class="form-label small mb-1">Note shown to customer (optional)</label>
                    <input class="form-control form-control-sm" placeholder="e.g. Handed over to courier" [(ngModel)]="o.note" />
                  </div>
                  <div class="col-md-3 d-flex align-items-end">
                    <button class="btn btn-sm btn-dark w-100" [disabled]="o.saving" (click)="save(o)">
                      {{ o.saving ? 'Saving...' : 'Save changes' }}
                    </button>
                  </div>
                </div>
              </td>
            </tr>
          }
        } @empty {
          <tr><td colspan="7" class="text-muted">No orders yet.</td></tr>
        }
      </tbody>
    </table>
  </div>
  `
})
export class AdminOrdersComponent implements OnInit {
  private http = inject(HttpClient);
  orders = signal<AdminOrderRow[]>([]);
  message = signal('');

  ngOnInit(): void { this.load(); }

  load(): void {
    this.http.get<AdminOrderRow[]>(`${environment.apiBaseUrl}/admin/orders`).subscribe((r) => this.orders.set(r));
  }

  toggle(o: AdminOrderRow): void {
    o.open = !o.open;
    o.newStatus = o.status;
    this.orders.update((l) => [...l]);
  }

  save(o: AdminOrderRow): void {
    o.saving = true;
    this.message.set('');
    this.http.patch(`${environment.apiBaseUrl}/admin/orders/${o.id}/status`, {
      status: o.newStatus ?? o.status,
      note: o.note,
      courierName: o.courierName,
      trackingNumber: o.trackingNumber,
      trackingUrl: o.trackingUrl
    }).subscribe({
      next: () => { this.message.set(`Order ${o.orderNumber} updated.`); this.load(); },
      error: (err) => { o.saving = false; this.message.set(typeof err?.error === 'string' ? err.error : 'Could not update the order.'); this.orders.update((l) => [...l]); }
    });
  }
}

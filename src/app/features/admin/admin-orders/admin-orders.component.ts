import { Component, OnInit, OnDestroy, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../../../environments/environment';
import { AdminAuthService } from '../../../core/services/admin-auth.service';

interface AdminOrderRow {
  id: string; orderNumber: string; customerName?: string; customerPhone?: string;
  totalAmount: number; itemCount: number; status: string; paymentStatus: string; placedAt: string;
  courierName?: string; trackingNumber?: string; trackingUrl?: string;
  refundId?: string; refundedAmount?: number; refundedAt?: string;
  // local edit state
  open?: boolean; newStatus?: string; note?: string; saving?: boolean;
  refundAmountInput?: number; refunding?: boolean; refundError?: string;
}

@Component({
  selector: 'tfa-admin-orders',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
  <div class="d-flex justify-content-between align-items-center mb-4">
    <h1 class="tfa-display fs-3 mb-0">Orders</h1>
    <button class="btn btn-sm tfa-btn-outline" (click)="exportCsv()">
      <i class="bi bi-download"></i> Export CSV
    </button>
  </div>

  <div class="tfa-card rounded-3 p-3 mb-3">
    <div class="row g-2 align-items-end">
      <div class="col-md-3">
        <label class="form-label small mb-1">Search</label>
        <input class="form-control form-control-sm" placeholder="Order #, customer name or phone"
               [ngModel]="searchTerm()" (ngModelChange)="onSearchChange($event)" />
      </div>
      <div class="col-md-2">
        <label class="form-label small mb-1">Status</label>
        <select class="form-select form-select-sm" [ngModel]="statusFilter()" (ngModelChange)="statusFilter.set($event); goToPage(1)">
          <option [ngValue]="undefined">All statuses</option>
          <option value="PENDING_PAYMENT">Pending payment</option>
          <option value="PAID">Paid</option>
          <option value="PACKED">Packed</option>
          <option value="SHIPPED">Shipped</option>
          <option value="DELIVERED">Delivered</option>
          <option value="CANCELLED">Cancelled</option>
          <option value="RETURNED">Returned</option>
        </select>
      </div>
      <div class="col-md-2">
        <label class="form-label small mb-1">Payment</label>
        <select class="form-select form-select-sm" [ngModel]="paymentStatusFilter()" (ngModelChange)="paymentStatusFilter.set($event); goToPage(1)">
          <option [ngValue]="undefined">Any payment status</option>
          <option value="PENDING">Pending</option>
          <option value="SUCCESS">Success</option>
          <option value="FAILED">Failed</option>
          <option value="REFUNDED">Refunded</option>
        </select>
      </div>
      <div class="col-md-2">
        <label class="form-label small mb-1">Placed from</label>
        <input type="date" class="form-control form-control-sm" [ngModel]="dateFrom()" (ngModelChange)="dateFrom.set($event); goToPage(1)" />
      </div>
      <div class="col-md-2">
        <label class="form-label small mb-1">Placed to</label>
        <input type="date" class="form-control form-control-sm" [ngModel]="dateTo()" (ngModelChange)="dateTo.set($event); goToPage(1)" />
      </div>
      <div class="col-md-1">
        <button class="btn btn-sm btn-outline-secondary w-100" (click)="clearFilters()">Clear</button>
      </div>
    </div>
  </div>

  @if (message()) { <div class="alert alert-info py-2">{{ message() }}</div> }

  @if (isManager() && selectedIds().size > 0) {
    <div class="tfa-card rounded-3 p-3 mb-3 d-flex align-items-center gap-2 flex-wrap">
      <span class="small fw-semibold">{{ selectedIds().size }} selected</span>
      <select class="form-select form-select-sm" style="width:auto;" [(ngModel)]="bulkStatus">
        <option value="PACKED">Mark as Packed</option>
        <option value="SHIPPED">Mark as Shipped</option>
        <option value="DELIVERED">Mark as Delivered</option>
        <option value="CANCELLED">Mark as Cancelled</option>
      </select>
      <button class="btn btn-sm btn-dark" [disabled]="bulkApplying()" (click)="applyBulkStatus()">
        {{ bulkApplying() ? 'Applying...' : 'Apply' }}
      </button>
      <button class="btn btn-sm btn-outline-secondary" (click)="clearSelection()">Clear selection</button>
    </div>
  }

  <div class="tfa-card rounded-3 p-3">
    <table class="table mb-0 align-middle">
      <thead>
        <tr>
          @if (isManager()) {
            <th style="width:36px;">
              <input type="checkbox" [checked]="allOnPageSelected()" (change)="toggleSelectAll()" />
            </th>
          }
          <th>Order #</th><th>Customer</th><th>Total</th><th>Items</th><th>Status</th><th>Payment</th><th>Placed</th><th></th>
        </tr>
      </thead>
      <tbody>
        @for (o of orders(); track o.id) {
          <tr>
            @if (isManager()) {
              <td><input type="checkbox" [checked]="selectedIds().has(o.id)" (change)="toggleSelect(o.id)" /></td>
            }
            <td class="fw-semibold">{{ o.orderNumber }}</td>
            <td>
              @if (o.customerName || o.customerPhone) {
                <div>{{ o.customerName || 'Unknown' }}</div>
                <div class="small text-muted">{{ o.customerPhone }}</div>
              } @else {
                <span class="text-muted">&mdash;</span>
              }
            </td>
            <td>&#8377;{{ o.totalAmount }}</td>
            <td>{{ o.itemCount }}</td>
            <td [class.text-danger]="o.status === 'CANCELLED'" [class.fw-semibold]="o.status === 'CANCELLED'">{{ o.status }}</td>
            <td [class.text-success]="o.paymentStatus === 'REFUNDED'" [class.fw-semibold]="o.paymentStatus === 'REFUNDED'">{{ o.paymentStatus }}</td>
            <td>{{ o.placedAt | date:'short' }}</td>
            <td class="text-end">
              <button class="btn btn-sm btn-outline-secondary" (click)="toggle(o)">{{ o.open ? 'Close' : 'Update' }}</button>
            </td>
          </tr>
          @if (o.open) {
            <tr>
              <td [attr.colspan]="isManager() ? 9 : 8" class="bg-light">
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
                    <!-- Admins reach for "Returned" expecting it to mean the same thing as the
                         Returns page (a customer sending back a delivered item) - it doesn't.
                         This is RTO: the whole shipment bounced back from the courier before it
                         ever reached the customer (refused delivery, bad address, failed
                         attempts). Spelling that out here, right where the choice is made, is
                         cheaper than a support ticket later asking why a "return" has no items
                         to receive back into inventory. -->
                    @if (o.newStatus === 'RETURNED') {
                      <div class="form-text small">
                        Order/shipment came back to you from the courier - RTO (Return to Origin). Not the same as a customer-filed return on the Returns page.
                      </div>
                    }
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

                @if (o.status === 'CANCELLED' || o.status === 'RETURNED') {
                  <div class="px-2 pb-2">
                    @if (o.refundId) {
                      <div class="small text-success mt-1">
                        <i class="bi bi-check-circle-fill"></i>
                        Refunded &#8377;{{ o.refundedAmount | number:'1.2-2' }} on {{ o.refundedAt | date:'medium' }}
                        (Razorpay ref {{ o.refundId }})
                      </div>
                    } @else if (o.paymentStatus === 'SUCCESS') {
                      <div class="row g-2 align-items-center mt-1 pt-2 border-top">
                        <div class="col-md-3">
                          <div class="input-group input-group-sm">
                            <span class="input-group-text">&#8377;</span>
                            <input type="number" class="form-control" [max]="o.totalAmount" min="0" step="0.01"
                                   [(ngModel)]="o.refundAmountInput" [placeholder]="o.totalAmount.toString()" />
                          </div>
                        </div>
                        <div class="col-md-6">
                          <span class="small text-muted">Order total: &#8377;{{ o.totalAmount | number:'1.2-2' }} - paid, not yet refunded</span>
                        </div>
                        <div class="col-md-3">
                          <button class="btn btn-sm btn-outline-success w-100" [disabled]="o.refunding" (click)="issueRefund(o)">
                            {{ o.refunding ? 'Processing...' : 'Issue refund' }}
                          </button>
                        </div>
                        @if (o.refundError) {
                          <div class="col-12 small text-danger">{{ o.refundError }}</div>
                        }
                      </div>
                    }
                  </div>
                }
              </td>
            </tr>
          }
        } @empty {
          <tr><td [attr.colspan]="isManager() ? 9 : 8" class="text-muted">No orders match these filters.</td></tr>
        }
      </tbody>
    </table>

    @if (totalCount() > 0) {
      <div class="d-flex justify-content-between align-items-center pt-3 mt-2 border-top">
        <span class="small text-muted">
          Showing {{ rangeStart() }}&ndash;{{ rangeEnd() }} of {{ totalCount() }} orders
        </span>
        <div class="d-flex align-items-center gap-2">
          <button class="btn btn-sm btn-outline-secondary" [disabled]="page() <= 1" (click)="goToPage(page() - 1)">Previous</button>
          <span class="small">Page {{ page() }} of {{ totalPages() }}</span>
          <button class="btn btn-sm btn-outline-secondary" [disabled]="page() >= totalPages()" (click)="goToPage(page() + 1)">Next</button>
        </div>
      </div>
    }
  </div>
  `
})
export class AdminOrdersComponent implements OnInit, OnDestroy {
  private http = inject(HttpClient);
  private adminAuth = inject(AdminAuthService);
  isManager = this.adminAuth.isManager;
  orders = signal<AdminOrderRow[]>([]);
  message = signal('');

  // ---------- Bulk selection / status update ----------
  selectedIds = signal<Set<string>>(new Set());
  bulkStatus = 'PACKED';
  bulkApplying = signal(false);

  statusFilter = signal<string | undefined>(undefined);
  paymentStatusFilter = signal<string | undefined>(undefined);
  dateFrom = signal<string | undefined>(undefined);
  dateTo = signal<string | undefined>(undefined);
  searchTerm = signal('');
  private searchDebounce: ReturnType<typeof setTimeout> | undefined;

  readonly pageSize = 50;
  page = signal(1);
  totalCount = signal(0);
  totalPages = computed(() => Math.max(1, Math.ceil(this.totalCount() / this.pageSize)));
  rangeStart = computed(() => this.totalCount() === 0 ? 0 : (this.page() - 1) * this.pageSize + 1);
  rangeEnd = computed(() => Math.min(this.page() * this.pageSize, this.totalCount()));

  ngOnInit(): void { this.load(); }

  ngOnDestroy(): void { clearTimeout(this.searchDebounce); }

  /** Debounced so every keystroke doesn't fire its own request; resets to page 1 since the
   * result set has changed. */
  onSearchChange(value: string): void {
    this.searchTerm.set(value);
    clearTimeout(this.searchDebounce);
    this.searchDebounce = setTimeout(() => this.goToPage(1), 350);
  }

  clearFilters(): void {
    this.statusFilter.set(undefined);
    this.paymentStatusFilter.set(undefined);
    this.dateFrom.set(undefined);
    this.dateTo.set(undefined);
    this.searchTerm.set('');
    this.goToPage(1);
  }

  goToPage(p: number): void {
    this.page.set(Math.max(1, p));
    this.load();
  }

  load(): void {
    let params = new HttpParams().set('page', this.page()).set('pageSize', this.pageSize);
    if (this.statusFilter()) params = params.set('status', this.statusFilter()!);
    if (this.paymentStatusFilter()) params = params.set('paymentStatus', this.paymentStatusFilter()!);
    if (this.dateFrom()) params = params.set('dateFrom', this.dateFrom()!);
    if (this.dateTo()) params = params.set('dateTo', this.dateTo()!);
    if (this.searchTerm().trim()) params = params.set('search', this.searchTerm().trim());

    this.http.get<{ items: AdminOrderRow[]; totalCount: number }>(`${environment.apiBaseUrl}/admin/orders`, { params })
      .subscribe((r) => { this.orders.set(r.items); this.totalCount.set(r.totalCount); });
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
      // The API returns 200 with a {message} body when the status change itself succeeded
      // but Shiprocket shipment creation failed (or ran in test mode) - surface that instead
      // of a generic "updated" toast, since a 200 here doesn't mean everything went through.
      next: (res: any) => { this.message.set(res?.message ? res.message : `Order ${o.orderNumber} updated.`); this.load(); },
      error: (err) => { o.saving = false; this.message.set(typeof err?.error === 'string' ? err.error : 'Could not update the order.'); this.orders.update((l) => [...l]); }
    });
  }

  // ---------- Bulk selection ----------
  toggleSelect(id: string): void {
    const next = new Set(this.selectedIds());
    next.has(id) ? next.delete(id) : next.add(id);
    this.selectedIds.set(next);
  }

  allOnPageSelected(): boolean {
    const rows = this.orders();
    return rows.length > 0 && rows.every((o) => this.selectedIds().has(o.id));
  }

  toggleSelectAll(): void {
    const rows = this.orders();
    if (this.allOnPageSelected()) {
      const next = new Set(this.selectedIds());
      rows.forEach((o) => next.delete(o.id));
      this.selectedIds.set(next);
    } else {
      const next = new Set(this.selectedIds());
      rows.forEach((o) => next.add(o.id));
      this.selectedIds.set(next);
    }
  }

  clearSelection(): void {
    this.selectedIds.set(new Set());
  }

  /** See AdminOrdersController.BulkUpdateStatus - deliberately narrower than the per-order
   * update (no courier/tracking fields, no Shiprocket call), but still sends the matching
   * customer SMS per order so a bulk "mark as Shipped" doesn't leave shoppers uninformed. */
  applyBulkStatus(): void {
    const orderIds = [...this.selectedIds()];
    if (orderIds.length === 0) return;
    this.bulkApplying.set(true);
    this.message.set('');
    this.http.post<{ updated: number; skipped: number }>(`${environment.apiBaseUrl}/admin/orders/bulk-status`, {
      orderIds, status: this.bulkStatus
    }).subscribe({
      next: (r) => {
        this.bulkApplying.set(false);
        this.clearSelection();
        this.message.set(`Updated ${r.updated} order(s)${r.skipped > 0 ? `, ${r.skipped} already had that status` : ''}.`);
        this.load();
      },
      error: (err) => {
        this.bulkApplying.set(false);
        this.message.set(err?.error?.message ?? 'Bulk update failed. Please try again.');
      }
    });
  }

  /** Downloads a CSV of every order matching the current filters (not just this page) - see
   * AdminOrdersController.Export. Fetched as a blob (not a plain <a href>) so the admin's
   * Authorization header is sent, same pattern as the customer invoice download. */
  exportCsv(): void {
    let params = new HttpParams();
    if (this.statusFilter()) params = params.set('status', this.statusFilter()!);
    if (this.paymentStatusFilter()) params = params.set('paymentStatus', this.paymentStatusFilter()!);
    if (this.dateFrom()) params = params.set('dateFrom', this.dateFrom()!);
    if (this.dateTo()) params = params.set('dateTo', this.dateTo()!);
    if (this.searchTerm().trim()) params = params.set('search', this.searchTerm().trim());

    this.http.get(`${environment.apiBaseUrl}/admin/orders/export`, { params, responseType: 'blob' }).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `orders-export-${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
      },
      error: () => this.message.set('Could not export orders. Please try again.')
    });
  }

  issueRefund(o: AdminOrderRow): void {
    o.refundError = undefined;
    o.refunding = true;
    const amount = o.refundAmountInput ?? null;
    this.http.post<{ refundId: string; amount: number }>(
      `${environment.apiBaseUrl}/admin/orders/${o.id}/refund`,
      { amount }
    ).subscribe({
      next: () => {
        o.refunding = false;
        this.load();
      },
      error: (err) => {
        o.refunding = false;
        o.refundError = err?.error?.message ?? 'Refund failed. Please try again.';
      }
    });
  }
}

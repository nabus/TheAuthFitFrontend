import { Component, OnInit, OnDestroy, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpParams } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { statusBadgeClass, statusBadgeLabel } from '../../../core/utils/status-badge';

interface AdminUserDetail {
  id: string; phone: string; email?: string; fullName?: string; gender?: string;
  phoneVerified: boolean; emailVerified: boolean; createdAt: string;
  status: 'ACTIVE' | 'DEACTIVATED' | 'BLACKLISTED'; statusReason?: string;
  statusChangedAt?: string; statusChangedBy?: string; orderCount: number; totalSpent: number;
  referralCode?: string;
}

interface AdminOrderRow {
  id: string; orderNumber: string; totalAmount: number; itemCount: number;
  status: string; paymentStatus: string; placedAt: string;
  courierName?: string; trackingNumber?: string; trackingUrl?: string;
  refundId?: string; refundedAmount?: number; refundedAt?: string;
}

/** One order line, as returned by GET /admin/orders/{id}. productId is resolved server-side
 * from the item's VariantId - null only if the variant (and so the product) has since been
 * deleted, in which case there's nothing to link to and the name/size/color snapshot taken at
 * purchase time is all that's left. */
interface AdminOrderItemDetail {
  id: string; variantId: string; productId?: string | null;
  productNameSnapshot: string; sizeSnapshot?: string; colorSnapshot?: string;
  unitPrice: number; quantity: number; lineTotal: number;
}

/**
 * One customer's purchase history, reached from the "View orders" link on each row of the
 * Users grid (AdminUsersComponent). Read-only: order status/payment changes, refunds and bulk
 * actions all still happen on the main Orders page - this page exists so an admin can see what
 * one shopper has bought without hunting for them in that page's search box.
 */
@Component({
  selector: 'tfa-admin-user-orders',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
  <a routerLink="/secure-admin/users" class="small d-inline-flex align-items-center gap-1 mb-3 text-decoration-none">
    <i class="bi bi-arrow-left"></i> Back to Users
  </a>

  @if (userLoading()) {
    <p class="text-muted">Loading...</p>
  } @else if (!user()) {
    <div class="alert alert-warning py-2">Could not find this customer.</div>
  } @else {
    <div class="tfa-card rounded-3 p-3 mb-4">
      <div class="d-flex justify-content-between align-items-start flex-wrap gap-2">
        <div>
          <h1 class="tfa-display fs-3 mb-1">{{ user()!.fullName || user()!.phone }}</h1>
          <div class="small text-muted">
            {{ user()!.phone }} @if (user()!.phoneVerified) { <i class="bi bi-patch-check-fill text-success" title="Phone verified"></i> }
            @if (user()!.email) { &middot; {{ user()!.email }} }
          </div>
          <div class="small text-muted mt-1">Joined {{ user()!.createdAt | date:'mediumDate' }}</div>
        </div>
        <div class="text-end">
          <span class="badge" [ngClass]="userStatusBadgeClass(user()!.status)">{{ userStatusLabel(user()!.status) }}</span>
          <div class="small text-muted mt-1">{{ user()!.orderCount }} orders &middot; &#8377;{{ user()!.totalSpent | number:'1.0-0' }} lifetime</div>
        </div>
      </div>
      @if (user()!.statusReason) {
        <div class="small text-muted mt-2">"{{ user()!.statusReason }}" &mdash; {{ user()!.statusChangedBy || 'admin' }}, {{ user()!.statusChangedAt | date:'medium' }}</div>
      }
    </div>

    <h2 class="fs-5 mb-3">Purchase history</h2>

    <!-- Same filter set/layout as the main Orders page (admin-orders.component.ts), minus its
         name/phone search box - that's redundant here since the list is already scoped to this
         one customer. Order # search is kept since it's still useful on a long history. -->
    <div class="tfa-card rounded-3 p-3 mb-3">
      <div class="row g-2 align-items-end">
        <div class="col-md-3">
          <label class="form-label small mb-1">Order #</label>
          <input class="form-control form-control-sm" placeholder="Search order number"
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

    <div class="tfa-card rounded-3 p-3">
      <table class="table mb-0 align-middle">
        <thead><tr><th></th><th>Order #</th><th>Placed</th><th>Items</th><th>Total</th><th>Status</th><th>Payment</th><th>Tracking</th></tr></thead>
        <tbody>
          @for (o of orders(); track o.id) {
            <tr class="tfa-order-row-toggle" (click)="toggleExpand(o)" style="cursor:pointer;">
              <td class="text-muted">
                <i class="bi" [class.bi-chevron-right]="!isExpanded(o.id)" [class.bi-chevron-down]="isExpanded(o.id)"></i>
              </td>
              <td class="fw-semibold">{{ o.orderNumber }}</td>
              <td class="small text-nowrap">{{ o.placedAt | date:'medium' }}</td>
              <td class="small">{{ o.itemCount }}</td>
              <td class="small">&#8377;{{ o.totalAmount | number:'1.2-2' }}</td>
              <td><span [class]="orderStatusClass(o.status)">{{ orderStatusLabel(o.status) }}</span></td>
              <td><span [class]="paymentStatusClass(o.paymentStatus)">{{ o.paymentStatus }}</span></td>
              <td class="small">
                @if (o.trackingNumber) {
                  @if (o.trackingUrl) {
                    <a [href]="o.trackingUrl" target="_blank" rel="noopener" (click)="$event.stopPropagation()">{{ o.courierName || 'Track' }}</a>
                  } @else {
                    {{ o.courierName }} {{ o.trackingNumber }}
                  }
                } @else {
                  <span class="text-muted">&ndash;</span>
                }
              </td>
            </tr>
            @if (isExpanded(o.id)) {
              <tr>
                <td colspan="8" class="bg-light p-0">
                  <div class="p-3">
                    @if (itemsLoading().has(o.id)) {
                      <p class="small text-muted mb-0">Loading items...</p>
                    } @else {
                      <table class="table table-sm mb-0">
                        <thead><tr><th>Product</th><th>Size</th><th>Color</th><th>Qty</th><th>Unit price</th><th>Line total</th><th></th></tr></thead>
                        <tbody>
                          @for (it of itemsFor(o.id); track it.id) {
                            <tr>
                              <td>{{ it.productNameSnapshot }}</td>
                              <td>{{ it.sizeSnapshot || '–' }}</td>
                              <td>{{ it.colorSnapshot || '–' }}</td>
                              <td>{{ it.quantity }}</td>
                              <td>&#8377;{{ it.unitPrice | number:'1.2-2' }}</td>
                              <td>&#8377;{{ it.lineTotal | number:'1.2-2' }}</td>
                              <td class="text-end">
                                @if (it.productId) {
                                  <a [routerLink]="['/secure-admin/products']" [queryParams]="{ edit: it.productId }" class="small">View product</a>
                                } @else {
                                  <span class="small text-muted">Product removed</span>
                                }
                              </td>
                            </tr>
                          } @empty {
                            <tr><td colspan="7" class="small text-muted">No items on this order.</td></tr>
                          }
                        </tbody>
                      </table>
                    }
                  </div>
                </td>
              </tr>
            }
          } @empty {
            <tr><td colspan="8" class="text-muted">{{ ordersLoading() ? 'Loading...' : (hasActiveFilters() ? 'No orders match these filters.' : 'This customer has not placed any orders yet.') }}</td></tr>
          }
        </tbody>
      </table>

      @if (totalCount() > 0) {
        <div class="d-flex justify-content-between align-items-center pt-3 mt-2 border-top">
          <span class="small text-muted">Showing {{ rangeStart() }}&ndash;{{ rangeEnd() }} of {{ totalCount() }}</span>
          <div class="d-flex align-items-center gap-2">
            <button class="btn btn-sm btn-outline-secondary" [disabled]="page() <= 1" (click)="goToPage(page() - 1)">Previous</button>
            <span class="small">Page {{ page() }} of {{ totalPages() }}</span>
            <button class="btn btn-sm btn-outline-secondary" [disabled]="page() >= totalPages()" (click)="goToPage(page() + 1)">Next</button>
          </div>
        </div>
      }
    </div>
  }
  `
})
export class AdminUserOrdersComponent implements OnInit, OnDestroy {
  private http = inject(HttpClient);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  userId = '';
  user = signal<AdminUserDetail | null>(null);
  userLoading = signal(true);
  message = signal('');

  orders = signal<AdminOrderRow[]>([]);
  ordersLoading = signal(true);

  // Same filter set as the main Orders page (admin-orders.component.ts) - see that file for why
  // the search debounces instead of refetching on every keystroke.
  statusFilter = signal<string | undefined>(undefined);
  paymentStatusFilter = signal<string | undefined>(undefined);
  dateFrom = signal<string | undefined>(undefined);
  dateTo = signal<string | undefined>(undefined);
  searchTerm = signal('');
  private searchDebounce: ReturnType<typeof setTimeout> | undefined;

  hasActiveFilters(): boolean {
    return !!this.statusFilter() || !!this.paymentStatusFilter() || !!this.dateFrom() || !!this.dateTo() || this.searchTerm().trim().length > 0;
  }

  // Expandable-row item detail, loaded lazily (one GET /admin/orders/{id} per order the admin
  // actually opens) rather than up front - the orders list itself stays fast, and most orders
  // in a long history are never expanded.
  expandedIds = signal<Set<string>>(new Set());
  itemsByOrder = signal<Map<string, AdminOrderItemDetail[]>>(new Map());
  itemsLoading = signal<Set<string>>(new Set());

  readonly pageSize = 20;
  page = signal(1);
  totalCount = signal(0);
  totalPages = computed(() => Math.max(1, Math.ceil(this.totalCount() / this.pageSize)));
  rangeStart = computed(() => this.totalCount() === 0 ? 0 : (this.page() - 1) * this.pageSize + 1);
  rangeEnd = computed(() => Math.min(this.page() * this.pageSize, this.totalCount()));

  ngOnInit(): void {
    this.userId = this.route.snapshot.paramMap.get('id') || '';
    if (!this.userId) { this.router.navigate(['/secure-admin/users']); return; }
    this.loadUser();
    this.loadOrders();
  }

  ngOnDestroy(): void { clearTimeout(this.searchDebounce); }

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

  private loadUser(): void {
    this.userLoading.set(true);
    this.http.get<AdminUserDetail>(`${environment.apiBaseUrl}/admin/users/${this.userId}`).subscribe({
      next: (u) => { this.user.set(u); this.userLoading.set(false); },
      error: () => { this.userLoading.set(false); this.message.set('Could not load this customer.'); }
    });
  }

  goToPage(p: number): void {
    this.page.set(Math.max(1, p));
    this.loadOrders();
  }

  private loadOrders(): void {
    this.ordersLoading.set(true);
    let params = new HttpParams().set('userId', this.userId).set('page', this.page()).set('pageSize', this.pageSize);
    if (this.statusFilter()) params = params.set('status', this.statusFilter()!);
    if (this.paymentStatusFilter()) params = params.set('paymentStatus', this.paymentStatusFilter()!);
    if (this.dateFrom()) params = params.set('dateFrom', this.dateFrom()!);
    if (this.dateTo()) params = params.set('dateTo', this.dateTo()!);
    if (this.searchTerm().trim()) params = params.set('search', this.searchTerm().trim());
    this.http.get<{ items: AdminOrderRow[]; totalCount: number }>(`${environment.apiBaseUrl}/admin/orders`, { params }).subscribe({
      next: (r) => { this.orders.set(r.items); this.totalCount.set(r.totalCount); this.ordersLoading.set(false); },
      error: () => { this.ordersLoading.set(false); this.message.set('Could not load this customer’s orders.'); }
    });
  }

  isExpanded(orderId: string): boolean { return this.expandedIds().has(orderId); }

  itemsFor(orderId: string): AdminOrderItemDetail[] { return this.itemsByOrder().get(orderId) ?? []; }

  toggleExpand(o: AdminOrderRow): void {
    const next = new Set(this.expandedIds());
    if (next.has(o.id)) {
      next.delete(o.id);
      this.expandedIds.set(next);
      return;
    }
    next.add(o.id);
    this.expandedIds.set(next);
    if (!this.itemsByOrder().has(o.id)) {
      this.loadItems(o.id);
    }
  }

  private loadItems(orderId: string): void {
    const loading = new Set(this.itemsLoading());
    loading.add(orderId);
    this.itemsLoading.set(loading);

    this.http.get<{ items: AdminOrderItemDetail[] }>(`${environment.apiBaseUrl}/admin/orders/${orderId}`).subscribe({
      next: (r) => {
        const map = new Map(this.itemsByOrder());
        map.set(orderId, r.items ?? []);
        this.itemsByOrder.set(map);
        const loadingNext = new Set(this.itemsLoading());
        loadingNext.delete(orderId);
        this.itemsLoading.set(loadingNext);
      },
      error: () => {
        const loadingNext = new Set(this.itemsLoading());
        loadingNext.delete(orderId);
        this.itemsLoading.set(loadingNext);
      }
    });
  }

  // Delegates to the shared status-color system (core/utils/status-badge.ts) so a badge means
  // the same thing everywhere in the store, not just on this page.
  orderStatusClass(status: string): string { return statusBadgeClass(status); }
  orderStatusLabel(status: string): string { return statusBadgeLabel(status); }
  paymentStatusClass(status: string): string { return statusBadgeClass(status); }

  userStatusLabel(s: AdminUserDetail['status']): string {
    if (s === 'BLACKLISTED') return 'Blacklisted';
    if (s === 'DEACTIVATED') return 'Deactivated';
    return 'Active';
  }

  userStatusBadgeClass(s: AdminUserDetail['status']): string {
    if (s === 'BLACKLISTED') return 'bg-danger';
    if (s === 'DEACTIVATED') return 'bg-warning-subtle text-warning-emphasis';
    return 'bg-success-subtle text-success-emphasis';
  }
}

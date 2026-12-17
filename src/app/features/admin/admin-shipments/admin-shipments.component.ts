import { Component, OnInit, OnDestroy, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpParams } from '@angular/common/http';
import { ToastrService } from 'ngx-toastr';
import { environment } from '../../../../environments/environment';

interface ShipmentHistoryEntry { status: string; note?: string; createdAt: string; }
interface ShipmentActivity { date?: string; status?: string; location?: string; }

interface AdminShipment {
  id: string; orderNumber: string; customerName: string; customerPhone: string;
  status: string; shiprocketStatus?: string; shiprocketStatusUpdatedAt?: string;
  shiprocketOrderId?: string; shiprocketShipmentId?: string;
  courierName?: string; trackingNumber?: string; trackingUrl?: string;
  placedAt: string; shippedAt?: string; deliveredAt?: string;
  open?: boolean; loadingDetail?: boolean; refreshing?: boolean; refreshError?: string;
  history?: ShipmentHistoryEntry[]; activities?: ShipmentActivity[];
}

@Component({
  selector: 'tfa-admin-shipments',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
  <div class="d-flex justify-content-between align-items-center mb-4">
    <h1 class="tfa-display fs-3 mb-0">Shipments</h1>
  </div>

  <p class="small text-muted mb-3">
    Every order that's reached Shiprocket, with Shiprocket's own status alongside our order status.
    "Shiprocket status" updates automatically from Shiprocket's webhook as the courier scans a
    shipment - use "Refresh" on a row to pull it live right now instead of waiting for the next event.
  </p>

  <div class="tfa-card rounded-3 p-3 mb-3">
    <div class="row g-2 align-items-end">
      <div class="col-md-4">
        <label class="form-label small mb-1">Search</label>
        <input class="form-control form-control-sm" placeholder="Order #, customer name or phone"
               [ngModel]="searchTerm()" (ngModelChange)="onSearchChange($event)" />
      </div>
      <div class="col-md-3">
        <label class="form-label small mb-1">Status</label>
        <select class="form-select form-select-sm" [ngModel]="statusFilter()" (ngModelChange)="statusFilter.set($event); goToPage(1)">
          <option [ngValue]="undefined">All statuses</option>
          <option value="PACKED">Packed</option>
          <option value="SHIPPED">Shipped</option>
          <option value="DELIVERED">Delivered</option>
          <option value="CANCELLED">Cancelled</option>
          <option value="RETURNED">Returned (RTO)</option>
        </select>
      </div>
      <div class="col-md-3">
        <label class="form-label small mb-1">Courier</label>
        <select class="form-select form-select-sm" [ngModel]="courierFilter()" (ngModelChange)="courierFilter.set($event); goToPage(1)">
          <option [ngValue]="undefined">All couriers</option>
          @for (c of couriers(); track c) {
            <option [value]="c">{{ c }}</option>
          }
        </select>
      </div>
      <div class="col-md-2">
        <button class="btn btn-sm btn-outline-secondary w-100" (click)="clearFilters()">Clear</button>
      </div>
    </div>
  </div>

  <div class="table-responsive tfa-card rounded-3">
    <table class="table table-sm align-middle mb-0">
      <thead>
        <tr>
          <th>Order #</th><th>Customer</th><th>Status</th><th>Shiprocket status</th>
          <th>Courier</th><th>AWB</th><th>Placed</th><th></th>
        </tr>
      </thead>
      <tbody>
        @for (s of shipments(); track s.id) {
          <tr>
            <td class="fw-semibold">{{ s.orderNumber }}</td>
            <td>
              <div>{{ s.customerName }}</div>
              <div class="small text-muted">{{ s.customerPhone }}</div>
            </td>
            <td>
              <span class="badge"
                    [class.bg-secondary]="s.status === 'PACKED'"
                    [class.bg-info]="s.status === 'SHIPPED'"
                    [class.bg-success]="s.status === 'DELIVERED'"
                    [class.bg-danger]="s.status === 'CANCELLED' || s.status === 'RETURNED'">
                {{ s.status }}
              </span>
            </td>
            <td>
              @if (s.shiprocketStatus) {
                <div>{{ s.shiprocketStatus }}</div>
                @if (s.shiprocketStatusUpdatedAt) {
                  <div class="small text-muted">as of {{ s.shiprocketStatusUpdatedAt | date:'short' }}</div>
                }
              } @else {
                <span class="text-muted">&mdash;</span>
              }
            </td>
            <td>{{ s.courierName || '—' }}</td>
            <td>{{ s.trackingNumber || '—' }}</td>
            <td>{{ s.placedAt | date:'short' }}</td>
            <td class="text-end">
              <button class="btn btn-sm btn-outline-secondary" (click)="toggle(s)">{{ s.open ? 'Close' : 'Details' }}</button>
            </td>
          </tr>
          @if (s.open) {
            <tr>
              <td colspan="8" class="bg-light">
                <div class="p-2">
                  @if (s.loadingDetail) {
                    <p class="small text-muted mb-0">Loading...</p>
                  } @else {
                    <div class="row g-2 small mb-2">
                      <div class="col-md-3"><span class="text-muted">Shiprocket order ID:</span> {{ s.shiprocketOrderId || '—' }}</div>
                      <div class="col-md-3"><span class="text-muted">Shiprocket shipment ID:</span> {{ s.shiprocketShipmentId || '—' }}</div>
                      <div class="col-md-3">
                        <span class="text-muted">Tracking link:</span>
                        @if (s.trackingUrl) { <a [href]="s.trackingUrl" target="_blank" rel="noopener">Open</a> } @else { — }
                      </div>
                      <div class="col-md-3">
                        <button class="btn btn-sm tfa-btn-accent" [disabled]="s.refreshing || !s.trackingNumber" (click)="refresh(s)">
                          {{ s.refreshing ? 'Refreshing...' : 'Refresh from Shiprocket' }}
                        </button>
                      </div>
                    </div>
                    @if (!s.trackingNumber) {
                      <div class="small text-muted mb-2">No AWB on this order yet - nothing to refresh until Shiprocket assigns one.</div>
                    }
                    @if (s.refreshError) {
                      <div class="small text-danger mb-2">{{ s.refreshError }}</div>
                    }

                    @if (s.activities && s.activities.length > 0) {
                      <div class="mb-2">
                        <div class="small fw-semibold mb-1">Live tracking (Shiprocket)</div>
                        <ul class="small mb-0 ps-3">
                          @for (a of s.activities; track $index) {
                            <li>
                              @if (a.date) { {{ a.date }} &middot; }
                              {{ a.status }}
                              @if (a.location) { &middot; {{ a.location }} }
                            </li>
                          }
                        </ul>
                      </div>
                    }

                    <div>
                      <div class="small fw-semibold mb-1">Status history</div>
                      @if (s.history && s.history.length > 0) {
                        <ul class="small mb-0 ps-3">
                          @for (h of s.history; track $index) {
                            <li>{{ h.createdAt | date:'medium' }} &middot; <strong>{{ h.status }}</strong>@if (h.note) { &mdash; {{ h.note }} }</li>
                          }
                        </ul>
                      } @else {
                        <p class="small text-muted mb-0">No status-change history recorded yet.</p>
                      }
                    </div>
                  }
                </div>
              </td>
            </tr>
          }
        } @empty {
          <tr><td colspan="8" class="text-center text-muted py-4">No shipments match these filters.</td></tr>
        }
      </tbody>
    </table>
  </div>

  @if (totalCount() > 0) {
    <div class="d-flex justify-content-between align-items-center pt-3 mt-3 border-top">
      <span class="small text-muted">Showing {{ rangeStart() }}&ndash;{{ rangeEnd() }} of {{ totalCount() }}</span>
      <div class="d-flex align-items-center gap-2">
        <button class="btn btn-sm btn-outline-secondary" [disabled]="page() <= 1" (click)="goToPage(page() - 1)">Previous</button>
        <span class="small">Page {{ page() }} of {{ totalPages() }}</span>
        <button class="btn btn-sm btn-outline-secondary" [disabled]="page() >= totalPages()" (click)="goToPage(page() + 1)">Next</button>
      </div>
    </div>
  }
  `
})
export class AdminShipmentsComponent implements OnInit, OnDestroy {
  private http = inject(HttpClient);
  private toastr = inject(ToastrService);

  shipments = signal<AdminShipment[]>([]);
  couriers = signal<string[]>([]);
  statusFilter = signal<string | undefined>(undefined);
  courierFilter = signal<string | undefined>(undefined);
  searchTerm = signal('');
  private searchDebounce: ReturnType<typeof setTimeout> | undefined;

  readonly pageSize = 20;
  page = signal(1);
  totalCount = signal(0);
  totalPages = computed(() => Math.max(1, Math.ceil(this.totalCount() / this.pageSize)));
  rangeStart = computed(() => this.totalCount() === 0 ? 0 : (this.page() - 1) * this.pageSize + 1);
  rangeEnd = computed(() => Math.min(this.page() * this.pageSize, this.totalCount()));

  ngOnInit(): void {
    this.load();
    this.http.get<string[]>(`${environment.apiBaseUrl}/admin/shipments/couriers`).subscribe((c) => this.couriers.set(c));
  }

  ngOnDestroy(): void { clearTimeout(this.searchDebounce); }

  onSearchChange(value: string): void {
    this.searchTerm.set(value);
    clearTimeout(this.searchDebounce);
    this.searchDebounce = setTimeout(() => this.goToPage(1), 350);
  }

  clearFilters(): void {
    this.statusFilter.set(undefined);
    this.courierFilter.set(undefined);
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
    if (this.courierFilter()) params = params.set('courier', this.courierFilter()!);
    if (this.searchTerm().trim()) params = params.set('search', this.searchTerm().trim());

    this.http.get<{ items: AdminShipment[]; totalCount: number }>(`${environment.apiBaseUrl}/admin/shipments`, { params })
      .subscribe((r) => { this.shipments.set(r.items); this.totalCount.set(r.totalCount); });
  }

  toggle(s: AdminShipment): void {
    s.open = !s.open;
    if (s.open && !s.history) this.loadDetail(s);
  }

  private loadDetail(s: AdminShipment): void {
    s.loadingDetail = true;
    this.http.get<{ history: ShipmentHistoryEntry[] }>(`${environment.apiBaseUrl}/admin/shipments/${s.id}`).subscribe({
      next: (detail) => { s.loadingDetail = false; s.history = detail.history; },
      error: () => { s.loadingDetail = false; }
    });
  }

  refresh(s: AdminShipment): void {
    s.refreshing = true;
    s.refreshError = undefined;
    this.http.post<{ shiprocketStatus?: string; status: string; activities: ShipmentActivity[] }>(
      `${environment.apiBaseUrl}/admin/shipments/${s.id}/refresh`, {}
    ).subscribe({
      next: (res) => {
        s.refreshing = false;
        s.shiprocketStatus = res.shiprocketStatus;
        s.status = res.status;
        s.activities = res.activities;
        this.toastr.success('Shipment status refreshed');
        this.loadDetail(s); // re-pull history in case this refresh added a new entry
      },
      error: (err) => {
        s.refreshing = false;
        s.refreshError = err?.error?.message ?? 'Could not refresh this shipment. Please try again.';
      }
    });
  }
}

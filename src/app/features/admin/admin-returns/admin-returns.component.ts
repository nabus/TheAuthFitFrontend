import { Component, OnInit, OnDestroy, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpParams } from '@angular/common/http';
import { ToastrService } from 'ngx-toastr';
import { environment } from '../../../../environments/environment';

interface AdminReturnRequest {
  id: string; orderNumber: string; customerName: string; customerPhone: string;
  productName: string; size?: string; color?: string; reason: string; description?: string;
  status: string; adminNotes?: string; createdAt: string;
  itemAmount: number; refundId?: string; refundedAmount?: number; refundedAt?: string;
  refundAmountInput?: number; refunding?: boolean; refundError?: string;
  photoUrls: string[];
  pickupStatus: string; pickupAwbCode?: string; pickupCourierName?: string;
  pickupScheduledAt?: string; pickupError?: string;
  schedulingPickup?: boolean; markingPickedUp?: boolean;
  type: 'RETURN' | 'EXCHANGE'; exchangeToSize?: string; exchangeToColor?: string;
  exchangeToVariantId?: string; completingExchange?: boolean; exchangeError?: string;
}

@Component({
  selector: 'tfa-admin-returns',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
  <div class="d-flex justify-content-between align-items-center mb-4">
    <h1 class="tfa-display fs-3 mb-0">Returns &amp; queries</h1>
  </div>

  <div class="tfa-card rounded-3 p-3 mb-3">
    <div class="row g-2 align-items-end">
      <div class="col-md-5">
        <label class="form-label small mb-1">Search</label>
        <input class="form-control form-control-sm" placeholder="Order #, customer name or phone"
               [ngModel]="searchTerm()" (ngModelChange)="onSearchChange($event)" />
      </div>
      <div class="col-md-3">
        <label class="form-label small mb-1">Status</label>
        <select class="form-select form-select-sm" [ngModel]="statusFilter()" (ngModelChange)="statusFilter.set($event); goToPage(1)">
          <option [ngValue]="undefined">All statuses</option>
          <option value="PENDING">Pending</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
          <option value="COMPLETED">Completed</option>
        </select>
      </div>
      <div class="col-md-2">
        <button class="btn btn-sm btn-outline-secondary w-100" (click)="clearFilters()">Clear</button>
      </div>
    </div>
  </div>

  <div class="d-flex flex-column gap-3">
    @for (r of requests(); track r.id) {
      <div class="tfa-card rounded-3 p-3">
        <div class="d-flex justify-content-between align-items-start flex-wrap gap-2">
          <div>
            <div class="fw-semibold">
              {{ r.productName }}
              @if (r.type === 'EXCHANGE') { <span class="badge bg-info text-dark ms-1">Exchange</span> }
            </div>
            <div class="small text-muted">
              {{ r.size }} {{ r.color ? '· ' + r.color : '' }} &middot; Order {{ r.orderNumber }}
            </div>
            @if (r.type === 'EXCHANGE') {
              <div class="small text-muted">Exchanging for: <strong>{{ r.exchangeToSize }} {{ r.exchangeToColor ? '· ' + r.exchangeToColor : '' }}</strong></div>
            }
            <div class="small text-muted">{{ r.customerName }} &middot; {{ r.customerPhone }} &middot; {{ r.createdAt | date:'medium' }}</div>
          </div>
          <span class="badge"
                [class.bg-warning]="r.status === 'PENDING'"
                [class.bg-success]="r.status === 'APPROVED' || r.status === 'COMPLETED'"
                [class.bg-danger]="r.status === 'REJECTED'">
            {{ r.status }}
          </span>
        </div>

        <p class="mb-2 mt-2"><strong>{{ reasonLabel(r.reason) }}</strong>@if (r.description) { : {{ r.description }} }</p>

        @if (r.photoUrls && r.photoUrls.length > 0) {
          <div class="d-flex flex-wrap gap-2 mb-2">
            @for (url of r.photoUrls; track url) {
              <a [href]="url" target="_blank" rel="noopener">
                <img [src]="url" alt="Return evidence photo" class="rounded-2"
                     style="width:64px; height:64px; object-fit:cover; border:1px solid var(--tp-border-primary);" />
              </a>
            }
          </div>
        }

        <div class="row g-2 align-items-center">
          <div class="col-md-4">
            <select class="form-select form-select-sm" [(ngModel)]="r.status">
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
              <option value="COMPLETED" [disabled]="r.type === 'EXCHANGE'">Completed{{ r.type === 'EXCHANGE' ? ' (use exchange action below)' : '' }}</option>
            </select>
          </div>
          <div class="col-md-6">
            <input class="form-control form-control-sm" placeholder="Internal note (optional)" [(ngModel)]="r.adminNotes" />
          </div>
          <div class="col-md-2">
            <button class="btn btn-sm tfa-btn-accent w-100" (click)="updateStatus(r)">Save</button>
          </div>
        </div>

        @if (r.status === 'APPROVED' || r.status === 'COMPLETED') {
          <div class="d-flex flex-wrap align-items-center gap-2 mt-2 pt-2 border-top">
            <span class="small text-muted">Pickup:</span>
            <span class="badge"
                  [class.bg-secondary]="r.pickupStatus === 'NOT_SCHEDULED'"
                  [class.bg-info]="r.pickupStatus === 'SCHEDULED'"
                  [class.bg-success]="r.pickupStatus === 'PICKED_UP'"
                  [class.bg-danger]="r.pickupStatus === 'FAILED'">
              {{ pickupStatusLabel(r.pickupStatus) }}
            </span>
            @if (r.pickupStatus === 'SCHEDULED') {
              <span class="small text-muted">
                @if (r.pickupCourierName) { {{ r.pickupCourierName }} }
                @if (r.pickupAwbCode) { &middot; AWB {{ r.pickupAwbCode }} }
                @if (r.pickupScheduledAt) { &middot; {{ r.pickupScheduledAt | date:'medium' }} }
              </span>
              <button class="btn btn-sm btn-outline-secondary ms-auto" [disabled]="r.markingPickedUp" (click)="markPickedUp(r)">
                {{ r.markingPickedUp ? 'Saving...' : 'Mark picked up' }}
              </button>
            } @else if (r.pickupStatus === 'NOT_SCHEDULED' || r.pickupStatus === 'FAILED') {
              <button class="btn btn-sm btn-outline-secondary ms-auto" [disabled]="r.schedulingPickup" (click)="schedulePickup(r)">
                {{ r.schedulingPickup ? 'Scheduling...' : (r.pickupStatus === 'FAILED' ? 'Retry pickup' : 'Schedule pickup') }}
              </button>
            }
            @if (r.pickupStatus === 'FAILED' && r.pickupError) {
              <div class="w-100 small text-danger">{{ r.pickupError }}</div>
            }
          </div>
        }

        @if (r.type === 'EXCHANGE') {
          @if (r.status === 'COMPLETED') {
            <div class="small text-success mt-2">
              <i class="bi bi-check-circle-fill"></i>
              Exchanged for {{ r.exchangeToSize }} {{ r.exchangeToColor ? '· ' + r.exchangeToColor : '' }}
            </div>
          } @else if (r.status === 'APPROVED') {
            <div class="row g-2 align-items-center mt-2 pt-2 border-top">
              <div class="col-md-8">
                <span class="small text-muted">Swaps this line to {{ r.exchangeToSize }} {{ r.exchangeToColor ? '· ' + r.exchangeToColor : '' }} and moves stock between the two variants.</span>
              </div>
              <div class="col-md-4">
                <button class="btn btn-sm btn-outline-success w-100" [disabled]="r.completingExchange" (click)="completeExchange(r)">
                  {{ r.completingExchange ? 'Processing...' : 'Complete exchange' }}
                </button>
              </div>
              @if (r.exchangeError) {
                <div class="col-12 small text-danger">{{ r.exchangeError }}</div>
              }
            </div>
          }
        } @else if (r.refundId) {
          <div class="small text-success mt-2">
            <i class="bi bi-check-circle-fill"></i>
            Refunded Rs. {{ r.refundedAmount | number:'1.2-2' }} on {{ r.refundedAt | date:'medium' }}
            (Razorpay ref {{ r.refundId }})
          </div>
        } @else if (r.status === 'APPROVED') {
          <div class="row g-2 align-items-center mt-2 pt-2 border-top">
            <div class="col-md-4">
              <div class="input-group input-group-sm">
                <span class="input-group-text">Rs.</span>
                <input type="number" class="form-control" [max]="r.itemAmount" min="0" step="0.01"
                       [(ngModel)]="r.refundAmountInput" [placeholder]="r.itemAmount.toFixed(2)" />
              </div>
            </div>
            <div class="col-md-5">
              <span class="small text-muted">Item amount: Rs. {{ r.itemAmount | number:'1.2-2' }}</span>
            </div>
            <div class="col-md-3">
              <button class="btn btn-sm btn-outline-success w-100" [disabled]="r.refunding" (click)="issueRefund(r)">
                {{ r.refunding ? 'Processing...' : 'Issue refund' }}
              </button>
            </div>
            @if (r.refundError) {
              <div class="col-12 small text-danger">{{ r.refundError }}</div>
            }
          </div>
        }
      </div>
    } @empty {
      <p class="text-muted">No return requests match these filters.</p>
    }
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
export class AdminReturnsComponent implements OnInit, OnDestroy {
  private http = inject(HttpClient);
  private toastr = inject(ToastrService);

  requests = signal<AdminReturnRequest[]>([]);
  statusFilter = signal<string | undefined>(undefined);
  searchTerm = signal('');
  private searchDebounce: ReturnType<typeof setTimeout> | undefined;

  readonly pageSize = 20;
  page = signal(1);
  totalCount = signal(0);
  totalPages = computed(() => Math.max(1, Math.ceil(this.totalCount() / this.pageSize)));
  rangeStart = computed(() => this.totalCount() === 0 ? 0 : (this.page() - 1) * this.pageSize + 1);
  rangeEnd = computed(() => Math.min(this.page() * this.pageSize, this.totalCount()));

  private reasonLabels: Record<string, string> = {
    FAULTY: 'Faulty or damaged item',
    WRONG_ITEM: 'Wrong item received',
    WRONG_SIZE: "Doesn't fit / wrong size",
    NOT_AS_DESCRIBED: 'Not as described',
    CHANGED_MIND: 'Changed my mind',
    OTHER: 'Other / general query'
  };

  reasonLabel(reason: string): string {
    return this.reasonLabels[reason] ?? reason;
  }

  private pickupStatusLabels: Record<string, string> = {
    NOT_SCHEDULED: 'Not scheduled',
    SCHEDULED: 'Pickup scheduled',
    PICKED_UP: 'Picked up',
    FAILED: 'Scheduling failed'
  };

  pickupStatusLabel(status: string): string {
    return this.pickupStatusLabels[status] ?? status;
  }

  ngOnInit(): void {
    this.load();
  }

  ngOnDestroy(): void { clearTimeout(this.searchDebounce); }

  onSearchChange(value: string): void {
    this.searchTerm.set(value);
    clearTimeout(this.searchDebounce);
    this.searchDebounce = setTimeout(() => this.goToPage(1), 350);
  }

  clearFilters(): void {
    this.statusFilter.set(undefined);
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
    if (this.searchTerm().trim()) params = params.set('search', this.searchTerm().trim());

    this.http.get<{ items: AdminReturnRequest[]; totalCount: number }>(`${environment.apiBaseUrl}/admin/returns`, { params })
      .subscribe((r) => { this.requests.set(r.items); this.totalCount.set(r.totalCount); });
  }

  updateStatus(r: AdminReturnRequest): void {
    this.http.patch<{ pickupError?: string }>(`${environment.apiBaseUrl}/admin/returns/${r.id}/status`, {
      status: r.status, adminNotes: r.adminNotes
    }).subscribe((res) => {
      if (res?.pickupError) {
        this.toastr.warning(`Return approved, but the pickup couldn't be scheduled: ${res.pickupError}`);
      }
      this.load();
    });
  }

  schedulePickup(r: AdminReturnRequest): void {
    r.schedulingPickup = true;
    this.http.post(`${environment.apiBaseUrl}/admin/returns/${r.id}/schedule-pickup`, {}).subscribe({
      next: () => {
        r.schedulingPickup = false;
        this.toastr.success('Pickup scheduled');
        this.load();
      },
      error: (err) => {
        r.schedulingPickup = false;
        this.toastr.error(err?.error?.message ?? 'Could not schedule pickup. Please try again.');
        this.load();
      }
    });
  }

  markPickedUp(r: AdminReturnRequest): void {
    r.markingPickedUp = true;
    this.http.post(`${environment.apiBaseUrl}/admin/returns/${r.id}/mark-picked-up`, {}).subscribe({
      next: () => {
        r.markingPickedUp = false;
        this.toastr.success('Marked as picked up');
        this.load();
      },
      error: (err) => {
        r.markingPickedUp = false;
        this.toastr.error(err?.error?.message ?? 'Could not update pickup status. Please try again.');
      }
    });
  }

  completeExchange(r: AdminReturnRequest): void {
    r.exchangeError = undefined;
    r.completingExchange = true;
    this.http.post<{ size?: string; color?: string }>(`${environment.apiBaseUrl}/admin/returns/${r.id}/complete-exchange`, {})
      .subscribe({
        next: () => {
          r.completingExchange = false;
          this.toastr.success('Exchange completed');
          this.load();
        },
        error: (err) => {
          r.completingExchange = false;
          r.exchangeError = err?.error?.message ?? 'Could not complete this exchange. Please try again.';
        }
      });
  }

  issueRefund(r: AdminReturnRequest): void {
    r.refundError = undefined;
    r.refunding = true;
    const amount = r.refundAmountInput ?? null;
    this.http.post<{ refundId: string; amount: number }>(
      `${environment.apiBaseUrl}/admin/returns/${r.id}/refund`,
      { amount }
    ).subscribe({
      next: () => {
        r.refunding = false;
        this.load();
      },
      error: (err) => {
        r.refunding = false;
        r.refundError = err?.error?.message ?? 'Refund failed. Please try again.';
      }
    });
  }
}

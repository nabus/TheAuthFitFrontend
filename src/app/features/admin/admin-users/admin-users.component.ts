import { Component, OnInit, OnDestroy, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../../../environments/environment';
import { AdminAuthService } from '../../../core/services/admin-auth.service';

type UserStatus = 'ACTIVE' | 'DEACTIVATED' | 'BLACKLISTED';
type CustomerSegment = 'VIP' | 'AT_RISK' | 'REPEAT' | 'NEW' | 'NO_ORDERS';

interface AdminUserListItem {
  id: string; phone: string; email?: string; fullName?: string; phoneVerified: boolean;
  emailVerified: boolean; createdAt: string; status: UserStatus; statusReason?: string;
  statusChangedAt?: string; statusChangedBy?: string; orderCount: number; totalSpent: number;
  segment: CustomerSegment;
}

interface CustomerSegmentCount { segment: CustomerSegment; count: number; }

interface LoyaltyTransaction {
  id: number; type: 'EARNED' | 'REDEEMED' | 'ADJUSTED'; points: number;
  description?: string; createdAt: string; orderNumber?: string;
}

const SEGMENT_LABELS: Record<CustomerSegment, string> = {
  VIP: 'VIP', AT_RISK: 'At risk', REPEAT: 'Repeat', NEW: 'New', NO_ORDERS: 'No orders yet'
};

@Component({
  selector: 'tfa-admin-users',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
  <h1 class="tfa-display fs-3 mb-4">Users</h1>

  <div class="d-flex flex-wrap gap-2 mb-3">
    @for (sc of segmentCounts(); track sc.segment) {
      <button type="button" class="btn btn-sm" [class.tfa-btn-accent]="segmentFilter() === sc.segment"
              [class.btn-outline-secondary]="segmentFilter() !== sc.segment"
              (click)="toggleSegmentFilter(sc.segment)">
        {{ segmentLabel(sc.segment) }} <span class="badge bg-secondary ms-1">{{ sc.count }}</span>
      </button>
    }
  </div>

  <div class="tfa-card rounded-3 p-3 mb-3">
    <div class="row g-2 align-items-end">
      <div class="col-md-4">
        <label class="form-label small mb-1">Search</label>
        <input class="form-control form-control-sm" placeholder="Name, phone or email"
               [ngModel]="searchTerm()" (ngModelChange)="onSearchChange($event)" />
      </div>
      <div class="col-md-2">
        <label class="form-label small mb-1">Status</label>
        <select class="form-select form-select-sm" [ngModel]="statusFilter()" (ngModelChange)="statusFilter.set($event); goToPage(1)">
          <option [ngValue]="undefined">All</option>
          <option value="ACTIVE">Active</option>
          <option value="DEACTIVATED">Deactivated</option>
          <option value="BLACKLISTED">Blacklisted</option>
        </select>
      </div>
      <div class="col-md-2">
        <label class="form-label small mb-1">Joined from</label>
        <input type="date" class="form-control form-control-sm" [ngModel]="dateFrom()" (ngModelChange)="dateFrom.set($event); goToPage(1)" />
      </div>
      <div class="col-md-2">
        <label class="form-label small mb-1">Joined to</label>
        <input type="date" class="form-control form-control-sm" [ngModel]="dateTo()" (ngModelChange)="dateTo.set($event); goToPage(1)" />
      </div>
      <div class="col-md-2">
        <button class="btn btn-sm btn-outline-secondary w-100" (click)="clearFilters()">Clear</button>
      </div>
    </div>
  </div>

  @if (message()) { <div class="alert alert-info py-2">{{ message() }}</div> }

  <div class="tfa-card rounded-3 p-3">
    <table class="table mb-0 align-middle">
      <thead><tr><th>Customer</th><th>Contact</th><th>Joined</th><th>Orders</th><th>Segment</th><th>Status</th><th></th></tr></thead>
      <tbody>
        @for (u of users(); track u.id) {
          <tr>
            <td>{{ u.fullName || '-' }}</td>
            <td class="small">
              <div>{{ u.phone }} @if (u.phoneVerified) { <i class="bi bi-patch-check-fill text-success" title="Phone verified"></i> }</div>
              @if (u.email) { <div class="text-muted">{{ u.email }}</div> }
            </td>
            <td class="small text-nowrap">{{ u.createdAt | date:'mediumDate' }}</td>
            <td class="small">{{ u.orderCount }} &middot; &#8377;{{ u.totalSpent | number:'1.0-0' }}</td>
            <td><span class="badge" [ngClass]="segmentBadgeClass(u.segment)">{{ segmentLabel(u.segment) }}</span></td>
            <td><span class="badge" [ngClass]="statusBadgeClass(u.status)">{{ statusLabel(u.status) }}</span></td>
            <td class="text-end">
              <div class="d-flex gap-1 justify-content-end">
                <button class="btn btn-sm btn-outline-secondary" [routerLink]="['/secure-admin/users', u.id, 'orders']">
                  View orders
                </button>
                <button class="btn btn-sm btn-outline-secondary" (click)="openManage(u)">
                  {{ isManager() ? 'Manage' : 'View' }}
                </button>
              </div>
            </td>
          </tr>
        } @empty {
          <tr><td colspan="7" class="text-muted">No users match these filters.</td></tr>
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

  @if (active(); as u) {
    <div class="tfa-modal-backdrop" (click)="closeManage()">
      <div class="tfa-modal" (click)="$event.stopPropagation()">
        <div class="d-flex justify-content-between align-items-start mb-3">
          <div>
            <div class="fw-semibold">{{ u.fullName || u.phone }}</div>
            <div class="small text-muted">{{ u.phone }} @if (u.email) { &middot; {{ u.email }} }</div>
          </div>
          <button class="btn-close" aria-label="Close" (click)="closeManage()"></button>
        </div>

        <div class="small text-muted mb-1">Joined {{ u.createdAt | date:'mediumDate' }} &middot; {{ u.orderCount }} orders &middot; &#8377;{{ u.totalSpent | number:'1.0-0' }} lifetime</div>
        <div class="mb-3">
          <span class="badge me-1" [ngClass]="segmentBadgeClass(u.segment)">{{ segmentLabel(u.segment) }}</span>
          <span class="badge" [ngClass]="statusBadgeClass(u.status)">{{ statusLabel(u.status) }}</span>
          @if (u.statusReason) {
            <div class="small text-muted mt-1">"{{ u.statusReason }}" &mdash; {{ u.statusChangedBy || 'admin' }}, {{ u.statusChangedAt | date:'medium' }}</div>
          }
        </div>

        <hr />
        <div class="d-flex justify-content-between align-items-center mb-2">
          <span class="fw-semibold small">Loyalty points</span>
          @if (loadingLoyalty()) { <span class="small text-muted">Loading…</span> }
          @else { <span class="badge bg-secondary-subtle text-secondary-emphasis">{{ loyaltyBalance() ?? 0 }} pts</span> }
        </div>
        @if (loyaltyHistory().length > 0) {
          <div class="small mb-2" style="max-height: 160px; overflow-y: auto;">
            @for (t of loyaltyHistory(); track t.id) {
              <div class="d-flex justify-content-between border-bottom py-1">
                <span>
                  {{ t.description || t.type }}
                  <span class="text-muted">&middot; {{ t.createdAt | date:'mediumDate' }}</span>
                </span>
                <span [class.text-success]="t.points > 0" [class.text-danger]="t.points < 0">
                  {{ t.points > 0 ? '+' : '' }}{{ t.points }}
                </span>
              </div>
            }
          </div>
        } @else if (!loadingLoyalty()) {
          <div class="small text-muted mb-2">No loyalty activity yet.</div>
        }

        @if (isManager()) {
          <div class="row g-2 align-items-end mb-2">
            <div class="col-4">
              <label class="form-label small mb-1">Adjust by</label>
              <input type="number" class="form-control form-control-sm" placeholder="e.g. 50 or -50"
                     [(ngModel)]="adjustPoints" />
            </div>
            <div class="col-8">
              <label class="form-label small mb-1">Reason (required)</label>
              <input class="form-control form-control-sm" placeholder="Why are you adjusting this?"
                     [(ngModel)]="adjustReason" />
            </div>
          </div>
          @if (adjustError()) { <div class="alert alert-danger py-1 small">{{ adjustError() }}</div> }
          <div class="text-end mb-1">
            <button class="btn btn-sm btn-outline-secondary" [disabled]="adjusting()" (click)="adjustLoyalty(u)">
              {{ adjusting() ? 'Applying…' : 'Apply adjustment' }}
            </button>
          </div>
        }

        @if (isManager()) {
          <hr />
          <label class="form-label small mb-1">Set status</label>
          <select class="form-select form-select-sm mb-2" [(ngModel)]="newStatus">
            <option value="ACTIVE">Active</option>
            <option value="DEACTIVATED">Deactivated (blocks sign-in, reversible)</option>
            <option value="BLACKLISTED">Blacklisted (blocks sign-in and checkout)</option>
          </select>
          @if (newStatus !== 'ACTIVE') {
            <textarea class="form-control form-control-sm mb-2" rows="2" placeholder="Reason (required, visible to other admins)"
                      [(ngModel)]="newReason"></textarea>
          }
          @if (saveError()) { <div class="alert alert-danger py-1 small">{{ saveError() }}</div> }
          <div class="text-end">
            <button class="btn btn-sm btn-primary" [disabled]="saving()" (click)="saveStatus(u)">
              {{ saving() ? 'Saving…' : 'Save' }}
            </button>
          </div>
        }
      </div>
    </div>
  }
  `,
  styles: [`
    .tfa-modal-backdrop { position: fixed; inset: 0; background: rgba(0,0,0,0.45); z-index: 1050; display: flex; align-items: flex-start; justify-content: center; padding: 6vh 1rem; overflow-y: auto; }
    .tfa-modal { background: #fff; border-radius: 10px; padding: 1.25rem; max-width: 480px; width: 100%; max-height: 85vh; overflow-y: auto; }
  `]
})
export class AdminUsersComponent implements OnInit, OnDestroy {
  private http = inject(HttpClient);
  private adminAuth = inject(AdminAuthService);
  isManager = this.adminAuth.isManager;

  users = signal<AdminUserListItem[]>([]);
  active = signal<AdminUserListItem | null>(null);
  message = signal('');

  statusFilter = signal<UserStatus | undefined>(undefined);
  segmentFilter = signal<CustomerSegment | undefined>(undefined);
  segmentCounts = signal<CustomerSegmentCount[]>([]);
  searchTerm = signal('');
  dateFrom = signal<string | undefined>(undefined);
  dateTo = signal<string | undefined>(undefined);
  private searchDebounce: ReturnType<typeof setTimeout> | undefined;

  newStatus: UserStatus = 'ACTIVE';
  newReason = '';
  saving = signal(false);
  saveError = signal('');

  loyaltyBalance = signal<number | null>(null);
  loyaltyHistory = signal<LoyaltyTransaction[]>([]);
  loadingLoyalty = signal(false);
  adjustPoints: number | null = null;
  adjustReason = '';
  adjusting = signal(false);
  adjustError = signal('');

  readonly pageSize = 50;
  page = signal(1);
  totalCount = signal(0);
  totalPages = computed(() => Math.max(1, Math.ceil(this.totalCount() / this.pageSize)));
  rangeStart = computed(() => this.totalCount() === 0 ? 0 : (this.page() - 1) * this.pageSize + 1);
  rangeEnd = computed(() => Math.min(this.page() * this.pageSize, this.totalCount()));

  ngOnInit(): void { this.load(); this.loadSegmentCounts(); }

  loadSegmentCounts(): void {
    this.http.get<CustomerSegmentCount[]>(`${environment.apiBaseUrl}/admin/users/segments`)
      .subscribe((r) => this.segmentCounts.set(r));
  }

  toggleSegmentFilter(segment: CustomerSegment): void {
    this.segmentFilter.set(this.segmentFilter() === segment ? undefined : segment);
    this.goToPage(1);
  }

  segmentLabel(s: CustomerSegment): string { return SEGMENT_LABELS[s]; }

  segmentBadgeClass(s: CustomerSegment): string {
    if (s === 'VIP') return 'bg-warning text-dark';
    if (s === 'AT_RISK') return 'bg-danger-subtle text-danger-emphasis';
    if (s === 'REPEAT') return 'bg-success-subtle text-success-emphasis';
    if (s === 'NEW') return 'bg-info-subtle text-info-emphasis';
    return 'bg-secondary-subtle text-secondary-emphasis';
  }

  ngOnDestroy(): void { clearTimeout(this.searchDebounce); }

  onSearchChange(value: string): void {
    this.searchTerm.set(value);
    clearTimeout(this.searchDebounce);
    this.searchDebounce = setTimeout(() => this.goToPage(1), 350);
  }

  clearFilters(): void {
    this.statusFilter.set(undefined);
    this.segmentFilter.set(undefined);
    this.searchTerm.set('');
    this.dateFrom.set(undefined);
    this.dateTo.set(undefined);
    this.goToPage(1);
  }

  goToPage(p: number): void {
    this.page.set(Math.max(1, p));
    this.load();
  }

  load(): void {
    let params = new HttpParams().set('page', this.page()).set('pageSize', this.pageSize);
    if (this.statusFilter()) params = params.set('status', this.statusFilter()!);
    if (this.segmentFilter()) params = params.set('segment', this.segmentFilter()!);
    if (this.searchTerm().trim()) params = params.set('search', this.searchTerm().trim());
    if (this.dateFrom()) params = params.set('dateFrom', this.dateFrom()!);
    if (this.dateTo()) params = params.set('dateTo', this.dateTo()!);

    this.http.get<{ items: AdminUserListItem[]; totalCount: number }>(`${environment.apiBaseUrl}/admin/users`, { params })
      .subscribe((r) => { this.users.set(r.items); this.totalCount.set(r.totalCount); });
  }

  statusLabel(s: UserStatus): string {
    if (s === 'BLACKLISTED') return 'Blacklisted';
    if (s === 'DEACTIVATED') return 'Deactivated';
    return 'Active';
  }

  statusBadgeClass(s: UserStatus): string {
    if (s === 'BLACKLISTED') return 'bg-danger';
    if (s === 'DEACTIVATED') return 'bg-warning-subtle text-warning-emphasis';
    return 'bg-success-subtle text-success-emphasis';
  }

  openManage(u: AdminUserListItem): void {
    this.newStatus = u.status;
    this.newReason = '';
    this.saveError.set('');
    this.active.set(u);
    this.loadLoyalty(u.id);
  }

  closeManage(): void { this.active.set(null); }

  loadLoyalty(userId: string): void {
    this.loyaltyBalance.set(null);
    this.loyaltyHistory.set([]);
    this.adjustPoints = null;
    this.adjustReason = '';
    this.adjustError.set('');
    this.loadingLoyalty.set(true);
    this.http.get<{ balance: number; history: LoyaltyTransaction[] }>(`${environment.apiBaseUrl}/admin/users/${userId}/loyalty`)
      .subscribe({
        next: (r) => {
          this.loyaltyBalance.set(r.balance);
          this.loyaltyHistory.set(r.history);
          this.loadingLoyalty.set(false);
        },
        error: () => { this.loadingLoyalty.set(false); }
      });
  }

  adjustLoyalty(u: AdminUserListItem): void {
    this.adjustError.set('');
    if (!this.adjustPoints) {
      this.adjustError.set('Enter a non-zero number of points.');
      return;
    }
    if (!this.adjustReason.trim()) {
      this.adjustError.set('A reason is required for a manual adjustment.');
      return;
    }

    this.adjusting.set(true);
    this.http.post<{ newBalance: number }>(`${environment.apiBaseUrl}/admin/users/${u.id}/loyalty/adjust`, {
      points: this.adjustPoints, reason: this.adjustReason.trim()
    }).subscribe({
      next: (r) => {
        this.adjusting.set(false);
        this.loyaltyBalance.set(r.newBalance);
        this.adjustPoints = null;
        this.adjustReason = '';
        this.loadLoyalty(u.id);
      },
      error: (err) => {
        this.adjusting.set(false);
        this.adjustError.set(err?.error?.message || err?.error || 'Could not apply adjustment. Please try again.');
      }
    });
  }

  saveStatus(u: AdminUserListItem): void {
    this.saveError.set('');
    if (this.newStatus !== 'ACTIVE' && !this.newReason.trim()) {
      this.saveError.set('A reason is required to deactivate or blacklist an account.');
      return;
    }

    this.saving.set(true);
    this.http.post(`${environment.apiBaseUrl}/admin/users/${u.id}/status`, {
      status: this.newStatus, reason: this.newReason.trim() || null
    }).subscribe({
      next: () => {
        this.saving.set(false);
        this.message.set(`${u.fullName || u.phone} is now ${this.statusLabel(this.newStatus).toLowerCase()}.`);
        this.closeManage();
        this.load();
      },
      error: (err) => {
        this.saving.set(false);
        this.saveError.set(err?.error?.message || 'Could not update status. Please try again.');
      }
    });
  }
}

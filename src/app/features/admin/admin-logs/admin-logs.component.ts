import { Component, OnInit, OnDestroy, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../../../environments/environment';
import { AdminAuthService } from '../../../core/services/admin-auth.service';

interface AppLogListItem {
  id: number; occurredAt: string; level: string; category: string; message: string;
  exceptionType?: string; requestMethod?: string; requestPath?: string;
}

interface AppLogDetail extends AppLogListItem {
  stackTrace?: string;
}

@Component({
  selector: 'tfa-admin-logs',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
  <h1 class="tfa-display fs-3 mb-4">System logs</h1>

  <div class="tfa-card rounded-3 p-3 mb-3">
    <div class="row g-2 align-items-end">
      <div class="col-md-5">
        <label class="form-label small mb-1">Search</label>
        <input class="form-control form-control-sm" placeholder="Message, category or exception type"
               [ngModel]="searchTerm()" (ngModelChange)="onSearchChange($event)" />
      </div>
      <div class="col-md-2">
        <label class="form-label small mb-1">Level</label>
        <select class="form-select form-select-sm" [ngModel]="levelFilter()" (ngModelChange)="levelFilter.set($event); goToPage(1)">
          <option [ngValue]="undefined">All</option>
          <option value="Warning">Warning</option>
          <option value="Error">Error</option>
          <option value="Critical">Critical</option>
        </select>
      </div>
      <div class="col-md-2">
        <button class="btn btn-sm btn-outline-secondary w-100" (click)="clearFilters()">Clear</button>
      </div>
      <div class="col-md-3 text-end">
        @if (isManager()) {
          <button class="btn btn-sm btn-outline-danger" (click)="clearOldLogs()">
            {{ pendingClear() ? 'Confirm: delete logs older than 30 days' : 'Clear logs older than 30 days' }}
          </button>
        }
      </div>
    </div>
  </div>

  @if (message()) { <div class="alert alert-info py-2">{{ message() }}</div> }

  <div class="tfa-card rounded-3 p-3">
    <table class="table mb-0 align-middle">
      <thead><tr><th>When</th><th>Level</th><th>Category</th><th>Exception</th><th>Request</th><th></th></tr></thead>
      <tbody>
        @for (l of logs(); track l.id) {
          <tr>
            <td class="text-nowrap small">{{ l.occurredAt | date:'medium' }}</td>
            <td><span class="badge" [ngClass]="levelBadgeClass(l.level)">{{ l.level }}</span></td>
            <td class="small">{{ l.category }}</td>
            <td class="small">{{ l.exceptionType || '-' }}</td>
            <td class="small text-nowrap">
              @if (l.requestMethod) { <span class="text-muted">{{ l.requestMethod }}</span> {{ l.requestPath }} }
            </td>
            <td class="text-end">
              <button class="btn btn-sm btn-outline-secondary" (click)="viewDetail(l)">View details</button>
            </td>
          </tr>
        } @empty {
          <tr><td colspan="6" class="text-muted">No log entries match these filters.</td></tr>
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

  @if (detail(); as d) {
    <div class="tfa-modal-backdrop" (click)="detail.set(null)">
      <div class="tfa-modal" (click)="$event.stopPropagation()">
        <div class="d-flex justify-content-between align-items-start mb-2">
          <div>
            <span class="badge" [ngClass]="levelBadgeClass(d.level)">{{ d.level }}</span>
            <span class="small text-muted ms-2">{{ d.occurredAt | date:'medium' }}</span>
          </div>
          <button class="btn-close" aria-label="Close" (click)="detail.set(null)"></button>
        </div>
        <p class="small text-muted mb-1">{{ d.category }}</p>
        @if (d.requestMethod) { <p class="small text-muted mb-1">{{ d.requestMethod }} {{ d.requestPath }}</p> }
        <p class="mb-2" style="white-space:pre-line;">{{ d.message }}</p>
        @if (d.exceptionType) { <p class="small fw-bold mb-1">{{ d.exceptionType }}</p> }
        @if (d.stackTrace) {
          <pre class="tfa-log-trace small">{{ d.stackTrace }}</pre>
        }
      </div>
    </div>
  }
  `,
  styles: [`
    .tfa-modal-backdrop { position: fixed; inset: 0; background: rgba(0,0,0,0.45); z-index: 1050; display: flex; align-items: flex-start; justify-content: center; padding: 6vh 1rem; overflow-y: auto; }
    .tfa-modal { background: #fff; border-radius: 10px; padding: 1.25rem; max-width: 720px; width: 100%; max-height: 85vh; overflow-y: auto; }
    .tfa-log-trace { background: #f6f6f6; border-radius: 6px; padding: 0.75rem; max-height: 320px; overflow: auto; white-space: pre-wrap; word-break: break-word; }
  `]
})
export class AdminLogsComponent implements OnInit, OnDestroy {
  private http = inject(HttpClient);
  private adminAuth = inject(AdminAuthService);
  isManager = this.adminAuth.isManager;

  logs = signal<AppLogListItem[]>([]);
  detail = signal<AppLogDetail | null>(null);
  message = signal('');
  pendingClear = signal(false);

  levelFilter = signal<string | undefined>(undefined);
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

  onSearchChange(value: string): void {
    this.searchTerm.set(value);
    clearTimeout(this.searchDebounce);
    this.searchDebounce = setTimeout(() => this.goToPage(1), 350);
  }

  clearFilters(): void {
    this.levelFilter.set(undefined);
    this.searchTerm.set('');
    this.goToPage(1);
  }

  goToPage(p: number): void {
    this.page.set(Math.max(1, p));
    this.load();
  }

  load(): void {
    let params = new HttpParams().set('page', this.page()).set('pageSize', this.pageSize);
    if (this.levelFilter()) params = params.set('level', this.levelFilter()!);
    if (this.searchTerm().trim()) params = params.set('search', this.searchTerm().trim());

    this.http.get<{ items: AppLogListItem[]; totalCount: number }>(`${environment.apiBaseUrl}/admin/logs`, { params })
      .subscribe((r) => { this.logs.set(r.items); this.totalCount.set(r.totalCount); });
  }

  levelBadgeClass(level: string): string {
    if (level === 'Critical') return 'bg-danger';
    if (level === 'Error') return 'bg-danger-subtle text-danger';
    return 'bg-warning-subtle text-warning-emphasis';
  }

  viewDetail(l: AppLogListItem): void {
    this.http.get<AppLogDetail>(`${environment.apiBaseUrl}/admin/logs/${l.id}`).subscribe((d) => this.detail.set(d));
  }

  clearOldLogs(): void {
    if (!this.pendingClear()) { this.pendingClear.set(true); return; }   // second click confirms
    this.http.delete<{ deleted: number }>(`${environment.apiBaseUrl}/admin/logs?olderThanDays=30`).subscribe((r) => {
      this.pendingClear.set(false);
      this.message.set(`Deleted ${r.deleted} log entr${r.deleted === 1 ? 'y' : 'ies'} older than 30 days.`);
      this.load();
    });
  }
}

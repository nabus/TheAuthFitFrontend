import { Injectable, inject, signal, computed } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../../environments/environment';

export interface AdminNotificationSummary {
  newErrorCount: number;
  lowStockCount: number;
  pendingReturnsCount: number;
  pendingRefundsCount: number;
  payoutsReadyCount: number;
}

/**
 * Polled by AdminNotificationBarComponent (the thin bell bar above every /secure-admin/* page).
 * Only the error count is "new since last seen" - low stock / pending returns / pending refunds
 * are ongoing states, not one-off events, so they're just shown as live counts and there's
 * nothing to "mark read" for them.
 *
 * The last-seen timestamp for errors is kept in localStorage (same pattern as the product page's
 * remembered delivery pincode) rather than on the server - it's a per-browser "have I looked at
 * this yet" marker, not data any other admin or screen needs to see.
 */
@Injectable({ providedIn: 'root' })
export class AdminNotificationsService {
  private http = inject(HttpClient);
  private readonly lastSeenErrorsKey = 'tfa-admin-errors-last-seen';

  readonly summary = signal<AdminNotificationSummary | null>(null);
  readonly totalCount = computed(() => {
    const s = this.summary();
    if (!s) return 0;
    return s.newErrorCount + s.lowStockCount + s.pendingReturnsCount + s.pendingRefundsCount + s.payoutsReadyCount;
  });

  refresh(): void {
    let params = new HttpParams();
    const since = this.getLastSeenErrors();
    if (since) params = params.set('sinceErrors', since);

    this.http.get<AdminNotificationSummary>(`${environment.apiBaseUrl}/admin/notifications/summary`, { params })
      .subscribe({
        next: (s) => this.summary.set(s),
        error: () => { /* a failed poll just leaves the last-known counts showing */ }
      });
  }

  /** Called when the admin opens the bell/clicks through to System logs - resets the "new
   * errors" count without affecting the other, non-dismissable counts. */
  markErrorsSeen(): void {
    const now = new Date().toISOString();
    localStorage.setItem(this.lastSeenErrorsKey, now);
    const s = this.summary();
    if (s) this.summary.set({ ...s, newErrorCount: 0 });
  }

  private getLastSeenErrors(): string | null {
    try { return localStorage.getItem(this.lastSeenErrorsKey); } catch { return null; }
  }
}

import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { AdminNotificationsService } from '../../../core/services/admin-notifications.service';
import { AdminAuthService } from '../../../core/services/admin-auth.service';

/**
 * Thin bar pinned above the admin sidebar+content (see AdminShellComponent). One icon per kind
 * of thing that needs admin attention, each with its own badge count and its own color, rather
 * than a single bell lumping everything together - a glance tells you which queues are backed
 * up without opening a menu. Clicking an icon goes straight to the page that handles it.
 * Polls AdminNotificationsService on an interval so badges show up without a manual refresh.
 */
@Component({
  selector: 'tfa-admin-notification-bar',
  standalone: true,
  imports: [CommonModule],
  template: `
  <div class="tfa-admin-topbar d-flex justify-content-end align-items-center gap-1 px-3">
    <button type="button" class="tfa-notif-btn tfa-tip" data-tip="New errors &amp; warnings"
            [class.tfa-notif-active]="count(summary()?.newErrorCount)"
            (click)="go('/secure-admin/logs', true)">
      <i class="bi bi-exclamation-triangle-fill" style="color:#dc3545;"></i>
      @if (count(summary()?.newErrorCount)) { <span class="tfa-notif-badge" style="background:#dc3545;">{{ badgeText(summary()!.newErrorCount) }}</span> }
    </button>

    <button type="button" class="tfa-notif-btn tfa-tip" data-tip="Low stock variants"
            [class.tfa-notif-active]="count(summary()?.lowStockCount)"
            (click)="go('/secure-admin/inventory')">
      <i class="bi bi-clipboard-data" style="color:#e6a700;"></i>
      @if (count(summary()?.lowStockCount)) { <span class="tfa-notif-badge" style="background:#e6a700;">{{ badgeText(summary()!.lowStockCount) }}</span> }
    </button>

    <button type="button" class="tfa-notif-btn tfa-tip" data-tip="Returns awaiting review"
            [class.tfa-notif-active]="count(summary()?.pendingReturnsCount)"
            (click)="go('/secure-admin/returns')">
      <i class="bi bi-arrow-return-left" style="color:#0d6efd;"></i>
      @if (count(summary()?.pendingReturnsCount)) { <span class="tfa-notif-badge" style="background:#0d6efd;">{{ badgeText(summary()!.pendingReturnsCount) }}</span> }
    </button>

    <button type="button" class="tfa-notif-btn tfa-tip" data-tip="Refunds to issue"
            [class.tfa-notif-active]="count(summary()?.pendingRefundsCount)"
            (click)="go('/secure-admin/orders')">
      <i class="bi bi-cash-coin" style="color:#198754;"></i>
      @if (count(summary()?.pendingRefundsCount)) { <span class="tfa-notif-badge" style="background:#198754;">{{ badgeText(summary()!.pendingRefundsCount) }}</span> }
    </button>

    <button type="button" class="tfa-notif-btn tfa-tip" data-tip="Referral payouts ready"
            [class.tfa-notif-active]="count(summary()?.payoutsReadyCount)"
            (click)="go('/secure-admin/referrals')">
      <i class="bi bi-people-fill" style="color:#6f42c1;"></i>
      @if (count(summary()?.payoutsReadyCount)) { <span class="tfa-notif-badge" style="background:#6f42c1;">{{ badgeText(summary()!.payoutsReadyCount) }}</span> }
    </button>

    <!-- Last in this flex row (justify-content-end), so it sits at the far right with the
         notification icons pushed to its left - lives in the always-visible top bar rather
         than the sidebar, since the sidebar's own Log out button can end up below the fold
         on a short window. -->
    <div class="tfa-notif-divider"></div>
    <button type="button" class="tfa-notif-btn tfa-tip" data-tip="Log out" (click)="logout()">
      <i class="bi bi-box-arrow-right" style="color:#495057;"></i>
    </button>
  </div>
  `,
  styles: [`
    .tfa-admin-topbar { height: 44px; background: #fff; border-bottom: 1px solid rgba(0,0,0,0.08); }
    .tfa-notif-btn {
      position: relative; border: none; background: transparent; font-size: 1.05rem;
      padding: 6px 9px; border-radius: 6px; opacity: 0.35; transition: opacity .15s ease;
    }
    .tfa-notif-btn:hover { opacity: 0.7; background: #f5f5f5; }
    .tfa-notif-btn.tfa-notif-active { opacity: 1; }
    .tfa-notif-badge {
      position: absolute; top: 2px; right: 2px; transform: translate(35%, -35%);
      color: #fff; font-size: 10px; font-weight: 700; line-height: 1;
      border-radius: 999px; padding: 3px 5px; min-width: 16px; text-align: center;
    }
    .tfa-notif-divider { width: 1px; height: 22px; background: rgba(0,0,0,0.1); margin: 0 4px; }
  `]
})
export class AdminNotificationBarComponent implements OnInit, OnDestroy {
  notifications = inject(AdminNotificationsService);
  private router = inject(Router);
  private adminAuth = inject(AdminAuthService);

  summary = this.notifications.summary;

  private pollHandle: ReturnType<typeof setInterval> | undefined;

  ngOnInit(): void {
    this.notifications.refresh();
    // A simple poll is enough here - admins keep this tab open for long stretches, so a 60s
    // interval is frequent enough to feel live without hammering the API.
    this.pollHandle = setInterval(() => this.notifications.refresh(), 60000);
  }

  ngOnDestroy(): void {
    clearInterval(this.pollHandle);
  }

  count(n: number | undefined): boolean {
    return !!n && n > 0;
  }

  badgeText(n: number): string {
    return n > 99 ? '99+' : String(n);
  }

  go(path: string, markErrorsSeen = false): void {
    if (markErrorsSeen) this.notifications.markErrorsSeen();
    this.router.navigateByUrl(path);
  }

  logout(): void {
    this.adminAuth.logout();
    this.router.navigate(['/secure-admin/login']);
  }
}

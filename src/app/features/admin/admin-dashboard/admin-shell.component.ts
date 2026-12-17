import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet, Router } from '@angular/router';
import { AdminAuthService } from '../../../core/services/admin-auth.service';
import { AdminNotificationBarComponent } from './admin-notification-bar.component';

@Component({
  selector: 'tfa-admin-shell',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, RouterOutlet, AdminNotificationBarComponent],
  template: `
  <!-- Fixed to exactly the viewport height with overflow hidden on the row itself, so the
       sidebar (a flex item, stretches to fill it by default) and the main content area each
       get their own independent scrollbar instead of the whole page scrolling. That's what
       guarantees the sidebar - and the Log out button pinned at its bottom - always fits
       inside the visible window: it was previously sized off position:sticky + 100vh, which
       depends on exact viewport math and could leave the button just past the fold. -->
  <div class="d-flex" style="height:100vh; overflow:hidden;">
    <!-- Collapses to 0 width (not just narrower) when hidden, so it's a real hide/show rather
         than an icon-only rail - the toggle lives in the top bar below (not in here), since a
         width:0 sidebar can't host a visible button of its own. Padding is dropped with it so
         no sliver of the dark background or its content peeks out while collapsed. -->
    <aside class="tfa-navbar d-flex flex-column" [class.p-3]="!sidebarCollapsed()"
            [style.width.px]="sidebarCollapsed() ? 0 : 240"
            style="overflow:hidden; flex-shrink:0; transition: width 0.18s ease;">
      <div class="tfa-display fs-5 text-white mb-1 text-nowrap">TFA Admin</div>
      @if (!adminAuth.isManager()) {
        <div class="small text-white-50 mb-3 text-nowrap"><i class="bi bi-eye"></i> Support (view only)</div>
      } @else {
        <div class="mb-3"></div>
      }
      <!-- Scrolls on its own when the menu list is taller than the sidebar, so the Log out
           button below always stays visible instead of being pushed off-screen. -->
      <nav class="nav flex-column gap-1 flex-grow-1 overflow-auto text-nowrap">
        <a class="tfa-admin-nav-link" routerLink="/secure-admin" routerLinkActive="is-active" [routerLinkActiveOptions]="{exact:true}">
          <i class="bi bi-speedometer2 me-2"></i>Dashboard
        </a>
        <a class="tfa-admin-nav-link" routerLink="/secure-admin/products" routerLinkActive="is-active">
          <i class="bi bi-box-seam me-2"></i>Products
        </a>
        <a class="tfa-admin-nav-link" routerLink="/secure-admin/inventory" routerLinkActive="is-active">
          <i class="bi bi-clipboard-data me-2"></i>Inventory
        </a>
        <a class="tfa-admin-nav-link" routerLink="/secure-admin/coupons" routerLinkActive="is-active">
          <i class="bi bi-ticket-perforated me-2"></i>Coupons
        </a>
        <a class="tfa-admin-nav-link" routerLink="/secure-admin/quantity-discounts" routerLinkActive="is-active">
          <i class="bi bi-boxes me-2"></i>Bundle discounts
        </a>
        <a class="tfa-admin-nav-link" routerLink="/secure-admin/gift-cards" routerLinkActive="is-active">
          <i class="bi bi-gift me-2"></i>Gift cards
        </a>
        <a class="tfa-admin-nav-link" routerLink="/secure-admin/marketing" routerLinkActive="is-active">
          <i class="bi bi-envelope-paper me-2"></i>Marketing
        </a>
        <a class="tfa-admin-nav-link" routerLink="/secure-admin/blog" routerLinkActive="is-active">
          <i class="bi bi-journal-richtext me-2"></i>Blog & lookbook
        </a>
        <a class="tfa-admin-nav-link" routerLink="/secure-admin/orders" routerLinkActive="is-active">
          <i class="bi bi-receipt me-2"></i>Orders
        </a>
        <a class="tfa-admin-nav-link" routerLink="/secure-admin/shipments" routerLinkActive="is-active">
          <i class="bi bi-truck me-2"></i>Shipments
        </a>
        <a class="tfa-admin-nav-link" routerLink="/secure-admin/users" routerLinkActive="is-active">
          <i class="bi bi-person-lines-fill me-2"></i>Users
        </a>
        <a class="tfa-admin-nav-link" routerLink="/secure-admin/returns" routerLinkActive="is-active">
          <i class="bi bi-arrow-return-left me-2"></i>Returns
        </a>
        <a class="tfa-admin-nav-link" routerLink="/secure-admin/reviews" routerLinkActive="is-active">
          <i class="bi bi-star me-2"></i>Reviews
        </a>
        <a class="tfa-admin-nav-link" routerLink="/secure-admin/questions" routerLinkActive="is-active">
          <i class="bi bi-question-circle me-2"></i>Q&amp;A
        </a>
        <a class="tfa-admin-nav-link" routerLink="/secure-admin/referrals" routerLinkActive="is-active">
          <i class="bi bi-people me-2"></i>Referrals
        </a>
        <a class="tfa-admin-nav-link" routerLink="/secure-admin/lookup" routerLinkActive="is-active">
          <i class="bi bi-list-check me-2"></i>Master data
        </a>
        <a class="tfa-admin-nav-link" routerLink="/secure-admin/logs" routerLinkActive="is-active">
          <i class="bi bi-journal-text me-2"></i>System logs
        </a>
        <a class="tfa-admin-nav-link" routerLink="/secure-admin/feature-flags" routerLinkActive="is-active">
          <i class="bi bi-toggles me-2"></i>Feature flags
        </a>
      </nav>
      <button class="btn btn-sm tfa-btn-outline mt-3 w-100 flex-shrink-0 text-nowrap" (click)="logout()">
        <i class="bi bi-box-arrow-right me-1"></i>Log out
      </button>
    </aside>
    <main class="flex-grow-1 d-flex flex-column" style="background: var(--tfa-bg); overflow:hidden;">
      <!-- Toggle sits here (not inside the sidebar) specifically so it's still reachable once
           the sidebar is hidden - stretches to the notification bar's own 44px row height via
           align-items-stretch, so the two read as one continuous top bar, not two stacked ones. -->
      <div class="d-flex align-items-stretch flex-shrink-0 tfa-sidebar-toggle-row">
        <button type="button" class="tfa-sidebar-toggle-btn" (click)="toggleSidebar()"
                [title]="sidebarCollapsed() ? 'Show menu' : 'Hide menu'">
          <i class="bi" [class.bi-list]="sidebarCollapsed()" [class.bi-layout-sidebar-inset]="!sidebarCollapsed()"></i>
        </button>
        <div class="flex-grow-1">
          <tfa-admin-notification-bar></tfa-admin-notification-bar>
        </div>
      </div>
      <div class="flex-grow-1 overflow-auto">
        <div class="p-4">
          <router-outlet></router-outlet>
        </div>
      </div>
    </main>
  </div>
  `,
  styles: [`
    /* Plain color/weight changes (the old routerLinkActive classes) read as "barely
       different" against the dark sidebar - a filled pill plus a left accent bar is the
       standard, unambiguous way to show "you are here" in a side nav. */
    .tfa-admin-nav-link {
      display: flex;
      align-items: center;
      color: rgba(255,255,255,0.6);
      padding: 0.5rem 0.75rem;
      border-radius: 6px;
      border-left: 3px solid transparent;
      text-decoration: none;
      transition: background 0.15s ease, color 0.15s ease;
    }
    .tfa-admin-nav-link:hover {
      color: #fff;
      background: rgba(255,255,255,0.06);
    }
    .tfa-admin-nav-link.is-active {
      color: #fff;
      font-weight: 600;
      background: rgba(255,255,255,0.14);
      border-left-color: var(--tfa-moss, #4A5A3F);
    }

    /* Matches the notification bar's own .tfa-admin-topbar look (white, 44px, same hairline
       border) so the toggle button reads as part of the same bar rather than a bolted-on
       strip above it. */
    .tfa-sidebar-toggle-row { background: #fff; border-bottom: 1px solid rgba(0,0,0,0.08); }
    .tfa-sidebar-toggle-btn {
      border: none; background: transparent; font-size: 1.05rem; color: #495057;
      padding: 0 14px; opacity: 0.6; transition: opacity .15s ease, background .15s ease;
    }
    .tfa-sidebar-toggle-btn:hover { opacity: 1; background: #f5f5f5; }
  `]
})
export class AdminShellComponent {
  adminAuth = inject(AdminAuthService);
  private router = inject(Router);

  // Persisted (this browser only) so the choice survives a page reload/navigation instead of
  // resetting to "shown" every time - same pattern as the storefront's cached pincode check.
  private static readonly SIDEBAR_COLLAPSED_KEY = 'tfa-admin-sidebar-collapsed';
  sidebarCollapsed = signal(this.loadSidebarCollapsed());

  private loadSidebarCollapsed(): boolean {
    try { return localStorage.getItem(AdminShellComponent.SIDEBAR_COLLAPSED_KEY) === '1'; } catch { return false; }
  }

  toggleSidebar(): void {
    const next = !this.sidebarCollapsed();
    this.sidebarCollapsed.set(next);
    try { localStorage.setItem(AdminShellComponent.SIDEBAR_COLLAPSED_KEY, next ? '1' : '0'); } catch {}
  }

  logout(): void {
    this.adminAuth.logout();
    this.router.navigate(['/secure-admin/login']);
  }
}

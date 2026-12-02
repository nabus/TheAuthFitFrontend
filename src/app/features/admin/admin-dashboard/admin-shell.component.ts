import { Component, inject } from '@angular/core';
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
    <aside class="tfa-navbar p-3 d-flex flex-column" style="width:240px;">
      <div class="tfa-display fs-5 text-white mb-1">TFA Admin</div>
      @if (!adminAuth.isManager()) {
        <div class="small text-white-50 mb-3"><i class="bi bi-eye"></i> Support (view only)</div>
      } @else {
        <div class="mb-3"></div>
      }
      <!-- Scrolls on its own when the menu list is taller than the sidebar, so the Log out
           button below always stays visible instead of being pushed off-screen. -->
      <nav class="nav flex-column gap-1 flex-grow-1 overflow-auto">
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
        <a class="tfa-admin-nav-link" routerLink="/secure-admin/orders" routerLinkActive="is-active">
          <i class="bi bi-receipt me-2"></i>Orders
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
        <a class="tfa-admin-nav-link" routerLink="/secure-admin/referrals" routerLinkActive="is-active">
          <i class="bi bi-people me-2"></i>Referrals
        </a>
        <a class="tfa-admin-nav-link" routerLink="/secure-admin/lookup" routerLinkActive="is-active">
          <i class="bi bi-list-check me-2"></i>Master data
        </a>
        <a class="tfa-admin-nav-link" routerLink="/secure-admin/logs" routerLinkActive="is-active">
          <i class="bi bi-journal-text me-2"></i>System logs
        </a>
      </nav>
      <button class="btn btn-sm tfa-btn-outline mt-3 w-100 flex-shrink-0" (click)="logout()">
        <i class="bi bi-box-arrow-right me-1"></i>Log out
      </button>
    </aside>
    <main class="flex-grow-1" style="background: var(--tfa-bg); overflow-y:auto;">
      <tfa-admin-notification-bar></tfa-admin-notification-bar>
      <div class="p-4">
        <router-outlet></router-outlet>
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
  `]
})
export class AdminShellComponent {
  adminAuth = inject(AdminAuthService);
  private router = inject(Router);

  logout(): void {
    this.adminAuth.logout();
    this.router.navigate(['/secure-admin/login']);
  }
}

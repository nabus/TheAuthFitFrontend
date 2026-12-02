import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet, Router } from '@angular/router';
import { AdminAuthService } from '../../../core/services/admin-auth.service';
import { AdminNotificationBarComponent } from './admin-notification-bar.component';

@Component({
  selector: 'tfa-admin-shell',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, RouterOutlet, AdminNotificationBarComponent],
  template: `
  <div class="d-flex" style="min-height:100vh;">
    <aside class="tfa-navbar p-3" style="width:240px;">
      <div class="tfa-display fs-5 text-white mb-1">TFA Admin</div>
      @if (!adminAuth.isManager()) {
        <div class="small text-white-50 mb-3"><i class="bi bi-eye"></i> Support (view only)</div>
      } @else {
        <div class="mb-3"></div>
      }
      <nav class="nav flex-column gap-1">
        <a class="nav-link text-white-50" routerLink="/secure-admin" routerLinkActive="text-white fw-semibold" [routerLinkActiveOptions]="{exact:true}">
          <i class="bi bi-speedometer2 me-2"></i>Dashboard
        </a>
        <a class="nav-link text-white-50" routerLink="/secure-admin/products" routerLinkActive="text-white fw-semibold">
          <i class="bi bi-box-seam me-2"></i>Products
        </a>
        <a class="nav-link text-white-50" routerLink="/secure-admin/inventory" routerLinkActive="text-white fw-semibold">
          <i class="bi bi-clipboard-data me-2"></i>Inventory
        </a>
        <a class="nav-link text-white-50" routerLink="/secure-admin/coupons" routerLinkActive="text-white fw-semibold">
          <i class="bi bi-ticket-perforated me-2"></i>Coupons
        </a>
        <a class="nav-link text-white-50" routerLink="/secure-admin/orders" routerLinkActive="text-white fw-semibold">
          <i class="bi bi-receipt me-2"></i>Orders
        </a>
        <a class="nav-link text-white-50" routerLink="/secure-admin/returns" routerLinkActive="text-white fw-semibold">
          <i class="bi bi-arrow-return-left me-2"></i>Returns
        </a>
        <a class="nav-link text-white-50" routerLink="/secure-admin/reviews" routerLinkActive="text-white fw-semibold">
          <i class="bi bi-star me-2"></i>Reviews
        </a>
        <a class="nav-link text-white-50" routerLink="/secure-admin/referrals" routerLinkActive="text-white fw-semibold">
          <i class="bi bi-people me-2"></i>Referrals
        </a>
        <a class="nav-link text-white-50" routerLink="/secure-admin/lookup" routerLinkActive="text-white fw-semibold">
          <i class="bi bi-list-check me-2"></i>Master data
        </a>
        <a class="nav-link text-white-50" routerLink="/secure-admin/logs" routerLinkActive="text-white fw-semibold">
          <i class="bi bi-journal-text me-2"></i>System logs
        </a>
      </nav>
      <button class="btn btn-sm tfa-btn-outline mt-4 w-100" (click)="logout()">Log out</button>
    </aside>
    <main class="flex-grow-1" style="background: var(--tfa-bg);">
      <tfa-admin-notification-bar></tfa-admin-notification-bar>
      <div class="p-4">
        <router-outlet></router-outlet>
      </div>
    </main>
  </div>
  `
})
export class AdminShellComponent {
  adminAuth = inject(AdminAuthService);
  private router = inject(Router);

  logout(): void {
    this.adminAuth.logout();
    this.router.navigate(['/secure-admin/login']);
  }
}

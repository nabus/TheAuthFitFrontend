import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AdminAuthService } from '../../../core/services/admin-auth.service';

/**
 * Reachable only at /secure-admin/login - never linked from the public storefront
 * (requirement #2). Bookmark this URL directly for staff access.
 */
@Component({
  selector: 'tfa-admin-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
  <div class="d-flex align-items-center justify-content-center" style="min-height:100vh; background: var(--tfa-bg);">
    <div class="tfa-card rounded-3 p-4" style="width: 360px;">
      <h1 class="tfa-display fs-4 mb-1">TFA Admin</h1>
      <p class="text-muted small mb-4">Staff access only.</p>
      <div class="mb-3">
        <label class="form-label">Username</label>
        <input class="form-control" [(ngModel)]="username" (keydown.enter)="login()" />
      </div>
      <div class="mb-3">
        <label class="form-label">Password</label>
        <input class="form-control" type="password" [(ngModel)]="password" (keydown.enter)="login()" />
      </div>
      @if (error()) { <p class="text-danger small">{{ error() }}</p> }
      <button class="btn tfa-btn-accent w-100" [disabled]="loading()" (click)="login()">
        {{ loading() ? 'Signing in...' : 'Sign in' }}
      </button>
    </div>
  </div>
  `
})
export class AdminLoginComponent {
  private adminAuth = inject(AdminAuthService);
  private router = inject(Router);

  username = '';
  password = '';
  loading = signal(false);
  error = signal('');

  login(): void {
    this.loading.set(true);
    this.adminAuth.login(this.username, this.password).subscribe({
      next: () => { this.loading.set(false); this.router.navigate(['/secure-admin']); },
      error: () => { this.loading.set(false); this.error.set('Invalid username or password.'); }
    });
  }
}

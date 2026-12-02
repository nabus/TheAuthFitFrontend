import { Injectable, computed, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';

interface AdminUser { id: string; username: string; role: string; }

/**
 * Deliberately separate from AuthService (customer login): different storage key,
 * different API route (/api/admin/auth/login), different JWT signing secret on the
 * backend. Nothing in the public storefront ever imports this service.
 */
@Injectable({ providedIn: 'root' })
export class AdminAuthService {
  private readonly tokenKey = 'tfa-admin-token';
  private readonly userKey = 'tfa-admin-user';

  readonly currentAdmin = signal<AdminUser | null>(this.readStoredAdmin());
  readonly isLoggedIn = computed(() => !!this.currentAdmin());

  /** Mirrors the backend's "AdminManage" policy (SUPERADMIN/ADMIN) - a SUPPORT-role admin can
   * view every screen but shouldn't see buttons for actions the API would 403 on anyway
   * (create/edit/delete products, coupons, stock adjustments, referral payouts). */
  readonly isManager = computed(() => {
    const role = this.currentAdmin()?.role;
    return role === 'SUPERADMIN' || role === 'ADMIN';
  });

  constructor(private http: HttpClient) {}

  login(username: string, password: string): Observable<{ token: string; expiresAt: string; user: AdminUser }> {
    return this.http.post<{ token: string; expiresAt: string; user: AdminUser }>(
      `${environment.apiBaseUrl}/admin/auth/login`, { username, password }
    ).pipe(tap((res) => {
      localStorage.setItem(this.tokenKey, res.token);
      localStorage.setItem(this.userKey, JSON.stringify(res.user));
      this.currentAdmin.set(res.user);
    }));
  }

  logout(): void {
    localStorage.removeItem(this.tokenKey);
    localStorage.removeItem(this.userKey);
    this.currentAdmin.set(null);
  }

  getToken(): string | null { return localStorage.getItem(this.tokenKey); }

  private readStoredAdmin(): AdminUser | null {
    const raw = localStorage.getItem(this.userKey);
    return raw ? JSON.parse(raw) : null;
  }
}

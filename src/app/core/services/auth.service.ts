import { Injectable, computed, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap, catchError, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthenticatedUser } from '../models/models';
import { CartService } from './cart.service';
import { WishlistService } from './wishlist.service';

export interface AuthResult { token: string; expiresAt: string; user: AuthenticatedUser; }

/**
 * Phone-first OTP auth: send-otp (SMS via MSG91/DLT) -> verify-otp -> login. Used by both the
 * Login page (phone only, existing accounts) and Signup page (phone + name + optional
 * email, new accounts) - both call the same three endpoints below.
 *
 * A shopper who has set a password from My profile (ProfileService.setPassword) can instead
 * sign in with loginWithPassword() - no OTP round trip, just phone + password.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly tokenKey = 'tfa-customer-token';
  private readonly userKey = 'tfa-customer-user';

  readonly currentUser = signal<AuthenticatedUser | null>(this.readStoredUser());
  readonly isLoggedIn = computed(() => !!this.currentUser());

  constructor(private http: HttpClient, private cart: CartService, private wishlist: WishlistService) {}

  sendOtp(phone: string, purpose: 'LOGIN' = 'LOGIN'): Observable<unknown> {
    return this.http.post(`${environment.apiBaseUrl}/auth/send-otp`, { target: phone, channel: 'SMS', purpose });
  }

  /** On success the API returns verificationToken - proof this phone passed OTP, required by login(). */
  verifyOtp(phone: string, purpose: string, code: string): Observable<{ verified: boolean; verificationToken: string }> {
    return this.http.post<{ verified: boolean; verificationToken: string }>(`${environment.apiBaseUrl}/auth/verify-otp`, { target: phone, purpose, code });
  }

  login(phone: string, verificationToken: string, email?: string, fullName?: string): Observable<AuthResult> {
    return this.http.post<AuthResult>(
      `${environment.apiBaseUrl}/auth/login`, { phone, verificationToken, email, fullName }
    ).pipe(tap((res) => this.storeSession(res)));
  }

  /** Password sign-in for an account that has one set. 401 if the phone+password don't match
   * (including an account that has never set a password at all - its PasswordHash is null, so
   * every password "fails" on the backend by design, not just a wrong guess). */
  loginWithPassword(phone: string, password: string): Observable<AuthResult> {
    return this.http.post<AuthResult>(
      `${environment.apiBaseUrl}/auth/login-password`, { phone, password }
    ).pipe(tap((res) => this.storeSession(res)));
  }

  private storeSession(res: AuthResult): void {
    localStorage.setItem(this.tokenKey, res.token);
    localStorage.setItem(this.userKey, JSON.stringify(res.user));
    this.currentUser.set(res.user);

    // Attach this session's anonymous cart to the now-known user (see CartService.link) so an
    // abandoned cart can later be emailed. Swallow any failure - it must never block login.
    this.cart.link().pipe(catchError(() => of(null))).subscribe();
  }

  /** Keeps the signed-in user (navbar, My account) in step after they edit their profile. */
  updateUser(patch: Partial<AuthenticatedUser>): void {
    const current = this.currentUser();
    if (!current) return;
    const next = { ...current, ...patch };
    localStorage.setItem(this.userKey, JSON.stringify(next));
    this.currentUser.set(next);
  }

  logout(): void {
    localStorage.removeItem(this.tokenKey);
    localStorage.removeItem(this.userKey);
    this.currentUser.set(null);
    this.wishlist.clear();
  }

  getToken(): string | null {
    return localStorage.getItem(this.tokenKey);
  }

  private readStoredUser(): AuthenticatedUser | null {
    const raw = localStorage.getItem(this.userKey);
    return raw ? JSON.parse(raw) : null;
  }
}

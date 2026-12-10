import { Injectable, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap, catchError, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { WishlistItem, WishlistShareLink } from '../models/models';

/**
 * Wishlist requires login (see WishlistController), unlike CartService which stays anonymous.
 * ids() is kept client-side after one fetch so every product card can show a filled vs outline
 * heart with no per-card network call - see ProductCardComponent. Not injected into
 * AuthService (that would be a circular dependency); callers - app.component on startup and
 * the login/signup pages right after a successful login - call loadIds() themselves once
 * they know the shopper is authenticated.
 */
@Injectable({ providedIn: 'root' })
export class WishlistService {
  readonly ids = signal<Set<string>>(new Set());
  readonly count = computed(() => this.ids().size);
  private loaded = false;

  constructor(private http: HttpClient) {}

  /** Call once after login (or app init if already logged in) to warm the id set. Safe to
   * call when logged out too - the request 401s and is swallowed, just a wasted round trip. */
  loadIds(): void {
    if (this.loaded) return;
    this.loaded = true;
    this.http.get<string[]>(`${environment.apiBaseUrl}/wishlist/ids`)
      .pipe(catchError(() => of([] as string[])))
      .subscribe((ids) => this.ids.set(new Set(ids)));
  }

  isSaved(productId: string): boolean {
    return this.ids().has(productId);
  }

  list(): Observable<WishlistItem[]> {
    return this.http.get<WishlistItem[]>(`${environment.apiBaseUrl}/wishlist`);
  }

  /** Mints (or re-mints - it's deterministic server-side) a public, read-only link to the
   * logged-in shopper's own wishlist, for the "Share wishlist" button. */
  getShareLink(): Observable<WishlistShareLink> {
    return this.http.get<WishlistShareLink>(`${environment.apiBaseUrl}/wishlist/share-link`);
  }

  /** Public, no-login view of someone else's shared wishlist - see SharedWishlistComponent. */
  getShared(token: string): Observable<WishlistItem[]> {
    return this.http.get<WishlistItem[]>(`${environment.apiBaseUrl}/wishlist/shared/${encodeURIComponent(token)}`);
  }

  add(productId: string): Observable<unknown> {
    const next = new Set(this.ids());
    next.add(productId);
    this.ids.set(next);
    return this.http.post(`${environment.apiBaseUrl}/wishlist`, { productId })
      .pipe(catchError((err) => { this.rollback(productId, true); throw err; }));
  }

  remove(productId: string): Observable<unknown> {
    const next = new Set(this.ids());
    next.delete(productId);
    this.ids.set(next);
    return this.http.delete(`${environment.apiBaseUrl}/wishlist/${productId}`)
      .pipe(catchError((err) => { this.rollback(productId, false); throw err; }));
  }

  toggle(productId: string): void {
    (this.isSaved(productId) ? this.remove(productId) : this.add(productId)).subscribe();
  }

  /** Reset on logout so a different account that signs in on the same device doesn't briefly
   * show the previous user's saved hearts. */
  clear(): void {
    this.ids.set(new Set());
    this.loaded = false;
  }

  private rollback(productId: string, wasAdd: boolean): void {
    const next = new Set(this.ids());
    if (wasAdd) next.delete(productId); else next.add(productId);
    this.ids.set(next);
  }
}

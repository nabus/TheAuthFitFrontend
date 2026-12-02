import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CartSummary } from '../models/models';

/** Cart is anonymous until checkout - identified by a random sessionId in localStorage. */
@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly sessionKey = 'tfa-cart-session';
  readonly summary = signal<CartSummary | null>(null);
  readonly itemCount = signal(0);

  constructor(private http: HttpClient) {}

  get sessionId(): string {
    let id = localStorage.getItem(this.sessionKey);
    if (!id) { id = crypto.randomUUID(); localStorage.setItem(this.sessionKey, id); }
    return id;
  }

  refresh(): Observable<CartSummary> {
    return this.http.get<CartSummary>(`${environment.apiBaseUrl}/cart/${this.sessionId}`).pipe(tap((s) => this.applySummary(s)));
  }

  addItem(variantId: string, quantity = 1): Observable<CartSummary> {
    return this.http.post<CartSummary>(`${environment.apiBaseUrl}/cart/${this.sessionId}/items`, { variantId, quantity })
      .pipe(tap((s) => this.applySummary(s)));
  }

  updateQuantity(cartItemId: string, quantity: number): Observable<CartSummary> {
    return this.http.put<CartSummary>(`${environment.apiBaseUrl}/cart/${this.sessionId}/items/${cartItemId}?quantity=${quantity}`, {})
      .pipe(tap((s) => this.applySummary(s)));
  }

  removeItem(cartItemId: string): Observable<CartSummary> {
    return this.http.delete<CartSummary>(`${environment.apiBaseUrl}/cart/${this.sessionId}/items/${cartItemId}`)
      .pipe(tap((s) => this.applySummary(s)));
  }

  /** Buy Now: adds an item to a brand-new, throwaway cart session rather than the shopper's
   * real one (this.sessionId) - so checkout can proceed with just this item/quantity,
   * completely independent of whatever is already sitting in their actual cart. The new
   * session id is never written to localStorage and this call deliberately skips
   * applySummary(), so it never touches the shared summary/itemCount signals the navbar's
   * cart badge reads from - the real cart is untouched in every sense, not just server-side. */
  buyNow(variantId: string, quantity = 1): Observable<string> {
    const sessionId = crypto.randomUUID();
    return this.http.post<CartSummary>(`${environment.apiBaseUrl}/cart/${sessionId}/items`, { variantId, quantity })
      .pipe(map(() => sessionId));
  }

  /** Called by AuthService right after login - attaches this anonymous session's cart to the
   * now-known user, so CartController and AbandonedCartReminderService have someone to email
   * if it's later abandoned. Fire-and-forget from the caller's point of view; a failure here
   * (e.g. an empty/new cart with nothing to link yet) isn't worth surfacing to the shopper. */
  link(): Observable<unknown> {
    return this.http.post(`${environment.apiBaseUrl}/cart/${this.sessionId}/link`, {});
  }

  private applySummary(s: CartSummary): void {
    this.summary.set(s);
    this.itemCount.set(s.items.reduce((sum, i) => sum + i.quantity, 0));
  }
}

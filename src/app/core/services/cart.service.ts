import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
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

  private applySummary(s: CartSummary): void {
    this.summary.set(s);
    this.itemCount.set(s.items.reduce((sum, i) => sum + i.quantity, 0));
  }
}

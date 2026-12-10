import { Injectable, signal } from '@angular/core';

const STORAGE_KEY = 'tfa-recently-viewed';
const MAX_ITEMS = 12;

export interface RecentlyViewedItem {
  id: string;
  slug: string;
  name: string;
  primaryImageUrl?: string;
  price: number;
  discountPrice?: number;
}

/**
 * Tracks the last dozen products a shopper has looked at, purely client-side (localStorage) -
 * no backend endpoint, no new table, works the same for guests and signed-in shoppers alike.
 * Stores a light snapshot of each product (name/image/price) rather than just an id, so the
 * strip can render instantly without a round trip, and still shows something sensible even if
 * a product later goes inactive or changes price (slightly stale beats an extra fetch + a gap).
 * Wrapped in try/catch throughout since localStorage can throw in some private-browsing modes -
 * same defensive pattern as chat-widget.component.ts's own localStorage usage.
 */
@Injectable({ providedIn: 'root' })
export class RecentlyViewedService {
  // Signal so a component embedded on the very page that just called add() (e.g. navigating
  // product A -> product B, both rendering the strip) picks up the change without a manual
  // refresh - read() is still available for a one-off snapshot.
  private items = signal<RecentlyViewedItem[]>(this.readStored());

  /** Records (or bumps to most-recent) the product just viewed. Call this once the real
   * product detail has loaded, so the cached snapshot has accurate name/price/image. */
  add(item: RecentlyViewedItem): void {
    const next = [item, ...this.items().filter((i) => i.id !== item.id)].slice(0, MAX_ITEMS);
    this.items.set(next);
    this.persist(next);
  }

  /** Every tracked product, most-recently-viewed first, optionally excluding one (the product
   * page currently being viewed, so it doesn't show up in its own "recently viewed" strip). */
  list(excludeId?: string): RecentlyViewedItem[] {
    const all = this.items();
    return excludeId ? all.filter((i) => i.id !== excludeId) : all;
  }

  private persist(items: RecentlyViewedItem[]): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Private browsing / storage disabled - recently-viewed just won't persist this session.
    }
  }

  private readStored(): RecentlyViewedItem[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as RecentlyViewedItem[]) : [];
    } catch {
      return [];
    }
  }
}

import { Injectable, inject, signal } from '@angular/core';
import { Router, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';

/**
 * Tracks the sequence of pages actually visited inside the app (not raw browser history,
 * which also includes reloads, hash changes, and anything from before the app loaded).
 * Powers a single global "Back" control in the navbar so every page - cart, checkout,
 * product detail, account, everywhere - gets consistent back navigation without each
 * page wiring up its own logic.
 *
 * Seeded with the URL the app happened to load on, so a shopper who lands directly on
 * e.g. a shared product link (no prior in-app page) correctly sees no back button rather
 * than one that would just bounce them back to the same page or somewhere arbitrary.
 */
@Injectable({ providedIn: 'root' })
export class NavigationHistoryService {
  private router = inject(Router);
  private stack: string[] = [this.router.url];

  /** True once there's a real previous page in this session to go back to. */
  canGoBack = signal(false);
  /** The current route, so a consumer can hide back navigation on specific pages (home). */
  currentUrl = signal(this.router.url);

  constructor() {
    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe((e) => {
        const url = e.urlAfterRedirects;
        // Only push when it's actually a different page - prevents re-entrant pushes when
        // goBack() itself triggers this same navigation-end event for the URL it just
        // navigated to (which is already on top of the stack).
        if (this.stack[this.stack.length - 1] !== url) {
          this.stack.push(url);
          // Cap the stack so a long browsing session doesn't grow this unbounded.
          if (this.stack.length > 50) this.stack.shift();
        }
        this.canGoBack.set(this.stack.length > 1);
        this.currentUrl.set(url);
      });
  }

  /** Navigates to the previous page in the tracked stack, or `fallback` if there isn't one. */
  goBack(fallback = '/'): void {
    if (this.stack.length > 1) {
      this.stack.pop();
      const previous = this.stack[this.stack.length - 1];
      this.canGoBack.set(this.stack.length > 1);
      this.router.navigateByUrl(previous);
    } else {
      this.router.navigateByUrl(fallback);
    }
  }
}

import { Component, inject } from '@angular/core';
import { NavigationHistoryService } from '../../../core/services/navigation-history.service';

/**
 * Single global back control, mounted once in AppComponent (outside the header/footer) so
 * it floats over every page's content rather than competing for space in the navbar.
 * Fixed just under the sticky header on the left - out of the way of the logo and the
 * cart/account icons, but still the first thing seen on the page - and only rendered once
 * NavigationHistoryService has a real previous page to return to, so it never appears on
 * the first page of a session. Also hidden on the home page specifically, even when
 * there's tracked history to go back to (e.g. arriving at "/" from elsewhere) - home is
 * the site's own root/landing point, so a back control there has no clear destination and
 * reads as clutter rather than navigation. Likewise hidden everywhere under /secure-admin
 * (the login screen and the whole admin panel) - that's a separate staff tool with its own
 * sidebar navigation, not a shopper journey, so a floating "back" control there is confusing
 * rather than helpful (and could bounce staff back into storefront history from a deep link).
 */
@Component({
  selector: 'tfa-back-button',
  standalone: true,
  template: `
    @if (navHistory.canGoBack() && !isHomeRoute() && !isAdminRoute()) {
      <button type="button" class="tfa-fab-back" (click)="navHistory.goBack()" aria-label="Go back">
        <i class="bi bi-arrow-left"></i>
      </button>
    }
  `,
  styles: [`
    /* The header is sticky and ~90px tall at desktop widths (shrinks on mobile), so this
       offset clears it rather than overlapping the logo/menu row. */
    .tfa-fab-back {
      position: fixed;
      left: 20px;
      top: 106px;
      z-index: 900;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 44px;
      height: 44px;
      border-radius: 50%;
      border: none;
      background: #fff;
      color: #1c1b17;
      font-size: 1.1rem;
      cursor: pointer;
      box-shadow: 0 6px 18px rgba(28, 27, 23, 0.18);
      transition: transform 0.15s ease, box-shadow 0.15s ease;
    }
    .tfa-fab-back:hover {
      transform: translateY(2px);
      box-shadow: 0 10px 22px rgba(28, 27, 23, 0.22);
    }
    @media (max-width: 575px) {
      .tfa-fab-back { left: 14px; top: 86px; width: 40px; height: 40px; font-size: 1rem; }
    }
  `]
})
export class BackButtonComponent {
  navHistory = inject(NavigationHistoryService);

  isAdminRoute(): boolean {
    return this.navHistory.currentUrl().startsWith('/secure-admin');
  }

  /** Compares path only, ignoring any query string (e.g. "/?orderConfirmed=1" after a
   *  checkout redirect still counts as home, so the back button stays hidden there too). */
  isHomeRoute(): boolean {
    return this.navHistory.currentUrl().split('?')[0] === '/';
  }
}

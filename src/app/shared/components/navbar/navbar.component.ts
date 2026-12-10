import { Component, OnInit, OnDestroy, HostListener, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CartService } from '../../../core/services/cart.service';
import { AuthService } from '../../../core/services/auth.service';
import { WishlistService } from '../../../core/services/wishlist.service';
import { ProductService } from '../../../core/services/product.service';
import { SearchSuggestions } from '../../../core/models/models';

/**
 * Rebuilt from the theme's real header-two component markup/classes (tp-header-area,
 * tp-header-bottom-2, tp-header-action-*, etc.) so fonts/sizes/spacing match the Shofy
 * demo exactly - no custom classes invented here. The compare icon is dropped (that feature
 * was cut); the wishlist icon was added later (see WishlistService) using the same badge
 * markup as the cart icon. The mobile hamburger opens a plain Bootstrap collapse instead of
 * the theme's own offcanvas service, to avoid pulling in the theme's separate mobile-menu JS
 * module for one interaction. Deliberately has no link to /secure-admin.
 *
 * Search lives here (not on the shop page) so it's reachable from anywhere: a small icon next
 * to cart/account that opens a centered modal over a dimmed backdrop (closing on a backdrop
 * click or Escape), and submitting it routes to /shop?search=... .
 */
@Component({
  selector: 'tfa-navbar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, FormsModule],
  template: `
  <header>
    <div class="tp-header-area tp-header-height tp-header-style-primary">
      <div id="header-sticky" class="tp-header-bottom-2 tp-header-sticky">
        <div class="container">
          <div class="tp-mega-menu-wrapper p-relative">
            <div class="row align-items-center">
              <div class="col-xl-2 col-lg-4 col-md-4 col-sm-4 col-6">
                <div class="logo">
                  <a routerLink="/">
                    <img src="assets/brand/logo.svg" alt="The Auth Fit" style="height: 34px; width: auto;" />
                  </a>
                </div>
              </div>
              <div class="col-xl-6 d-none d-xl-block">
                <div class="main-menu menu-style-2">
                  <nav class="tp-main-menu-content">
                    <ul>
                      <li><a routerLink="/shop" routerLinkActive="active">Shop</a></li>
                      <li><a routerLink="/shop" [queryParams]="{type:'gym-wear'}">Gym Wear</a></li>
                      <li><a routerLink="/shop" [queryParams]="{type:'sportswear'}">Sportswear</a></li>
                      <li><a routerLink="/shop" [queryParams]="{type:'yoga'}">Yoga</a></li>
                      <li><a routerLink="/shop" [queryParams]="{type:'gear-accessories'}">Gear & Accessories</a></li>
                      <li><a routerLink="/shop" [queryParams]="{category:'men'}">Men</a></li>
                      <li><a routerLink="/shop" [queryParams]="{category:'women'}">Women</a></li>
                      <li><a routerLink="/shop" [queryParams]="{category:'unisex'}">Unisex</a></li>
                      <li><a routerLink="/shop" [queryParams]="{category:'accessories'}">Accessories</a></li>
                      <li><a routerLink="/blog" routerLinkActive="active">Journal</a></li>
                    </ul>
                  </nav>
                </div>
              </div>
              <div class="col-xl-4 col-lg-8 col-md-8 col-sm-8 col-6">
                <div class="tp-header-bottom-right d-flex align-items-center justify-content-end pl-30">
                  <div class="tp-header-action d-flex align-items-center ml-30">
                    <div class="tp-header-action-item">
                      <button type="button" class="tp-header-action-btn tfa-search-toggle" (click)="toggleSearch()" aria-label="Search">
                        <i class="bi bi-search"></i>
                      </button>
                    </div>
                    <div class="tp-header-action-item">
                      <a routerLink="/gift-cards" class="tp-header-action-btn tfa-tip" aria-label="Gift cards" data-tip="Gift cards">
                        <i class="bi bi-gift fs-5"></i>
                      </a>
                    </div>
                    <div class="tp-header-action-item">
                      <a [routerLink]="auth.isLoggedIn() ? '/account/wishlist' : '/login'" class="tp-header-action-btn" aria-label="Wishlist">
                        <i class="bi bi-heart fs-5"></i>
                        @if (wishlist.count() > 0) {
                          <span class="tp-header-action-badge">{{ wishlist.count() }}</span>
                        }
                      </a>
                    </div>
                    <div class="tp-header-action-item">
                      <a routerLink="/cart" class="tp-header-action-btn" aria-label="Cart">
                        <i class="bi bi-cart3 fs-5"></i>
                        @if (cart.itemCount() > 0) {
                          <span class="tp-header-action-badge">{{ cart.itemCount() }}</span>
                        }
                      </a>
                    </div>
                    <div class="tp-header-action-item">
                      @if (auth.isLoggedIn()) {
                        <a routerLink="/account" class="tp-header-action-btn tfa-tip" aria-label="My account" data-tip="My account"><i class="bi bi-person-circle fs-5"></i></a>
                      } @else {
                        <a routerLink="/login" class="tp-btn tp-btn-2">Sign in</a>
                      }
                    </div>
                    <div class="tp-header-action-item tp-header-hamburger mr-20 d-xl-none">
                      <button type="button" class="tp-offcanvas-open-btn" data-bs-toggle="collapse" data-bs-target="#tfaMobileMenu">
                        <svg xmlns="http://www.w3.org/2000/svg" width="30" height="16" viewBox="0 0 30 16">
                          <rect x="10" width="20" height="2" fill="currentColor"/>
                          <rect x="5" y="7" width="25" height="2" fill="currentColor"/>
                          <rect x="10" y="14" width="20" height="2" fill="currentColor"/>
                        </svg>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            @if (searchOpen()) {
              <div class="tfa-search-backdrop" (click)="toggleSearch()">
                <div class="tfa-search-modal" (click)="$event.stopPropagation()">
                  <form (submit)="submitSearch($event)">
                    <i class="bi bi-search tfa-header-search-icon"></i>
                    <input type="search" placeholder="Search products..." autofocus
                           autocomplete="off" autocorrect="off" spellcheck="false"
                           [(ngModel)]="searchQuery" (ngModelChange)="onSearchInput()" name="headerSearch" />
                    <button type="button" class="tfa-header-search-close" (click)="toggleSearch()" aria-label="Close search">
                      <i class="bi bi-x-lg"></i>
                    </button>
                  </form>

                  @if (suggestions(); as s) {
                    @if (s.matches.length > 0 || s.products.length > 0) {
                      <div class="tfa-suggest">
                        @if (s.matches.length > 0) {
                          <ul class="tfa-suggest-matches">
                            @for (m of s.matches; track m.label) {
                              <li>
                                <a (click)="goToMatch(m)">
                                  <span class="tfa-suggest-match-left">
                                    @if (m.type === 'color') {
                                      <span class="tfa-suggest-swatch" [style.background]="m.swatchHex || '#ccc'"></span>
                                    }
                                    <span>{{ m.label }}</span>
                                  </span>
                                  <span class="tfa-suggest-match-right">
                                    <span class="tfa-suggest-count">{{ m.count }} {{ m.count === 1 ? 'style' : 'styles' }}</span>
                                    <i class="bi bi-chevron-right"></i>
                                  </span>
                                </a>
                              </li>
                            }
                          </ul>
                        }

                        @if (s.products.length > 0) {
                          <ul class="tfa-suggest-products">
                            @for (p of s.products; track p.slug) {
                              <li>
                                <a (click)="goToProduct(p.slug)">
                                  <img [src]="p.primaryImageUrl || placeholderImg" [alt]="p.name" />
                                  <span class="tfa-suggest-product-info">
                                    <span class="tfa-suggest-product-name">{{ p.name }}</span>
                                    <span class="tfa-suggest-product-price">&#8377;{{ p.discountPrice || p.price }}</span>
                                  </span>
                                </a>
                              </li>
                            }
                          </ul>
                        }

                        <a class="tfa-suggest-all" (click)="submitSearch($event)">
                          See all results @if (s.totalCount) { ({{ s.totalCount }}) }
                        </a>
                      </div>
                    } @else if (searchQuery.trim().length >= 2) {
                      <div class="tfa-suggest tfa-suggest-empty">
                        <p>No matches for "{{ s.query }}"</p>
                      </div>
                    }
                  }
                </div>
              </div>
            }

            <div class="collapse d-xl-none mt-3" id="tfaMobileMenu">
              <ul class="list-unstyled">
                <!-- Same data-bs-toggle/data-bs-target as the hamburger button above - clicking
                     any of these links now also collapses this same menu, instead of leaving it
                     open (and covering the page) after routerLink has already navigated away. -->
                <li class="mb-2"><a routerLink="/shop" data-bs-toggle="collapse" data-bs-target="#tfaMobileMenu">Shop</a></li>
                <li class="mb-2"><a routerLink="/shop" [queryParams]="{type:'gym-wear'}" data-bs-toggle="collapse" data-bs-target="#tfaMobileMenu">Gym Wear</a></li>
                <li class="mb-2"><a routerLink="/shop" [queryParams]="{type:'sportswear'}" data-bs-toggle="collapse" data-bs-target="#tfaMobileMenu">Sportswear</a></li>
                <li class="mb-2"><a routerLink="/shop" [queryParams]="{type:'yoga'}" data-bs-toggle="collapse" data-bs-target="#tfaMobileMenu">Yoga</a></li>
                <li class="mb-2"><a routerLink="/shop" [queryParams]="{type:'gear-accessories'}" data-bs-toggle="collapse" data-bs-target="#tfaMobileMenu">Gear & Accessories</a></li>
                <li class="mb-2"><a routerLink="/shop" [queryParams]="{category:'men'}" data-bs-toggle="collapse" data-bs-target="#tfaMobileMenu">Men</a></li>
                <li class="mb-2"><a routerLink="/shop" [queryParams]="{category:'women'}" data-bs-toggle="collapse" data-bs-target="#tfaMobileMenu">Women</a></li>
                <li class="mb-2"><a routerLink="/shop" [queryParams]="{category:'unisex'}" data-bs-toggle="collapse" data-bs-target="#tfaMobileMenu">Unisex</a></li>
                <li class="mb-2"><a routerLink="/shop" [queryParams]="{category:'accessories'}" data-bs-toggle="collapse" data-bs-target="#tfaMobileMenu">Accessories</a></li>
                <li class="mb-2"><a routerLink="/blog" data-bs-toggle="collapse" data-bs-target="#tfaMobileMenu">Journal</a></li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  </header>
  `,
  styles: [`
    /* <tfa-navbar> is a custom element with no display rule of its own, so it defaults to
       display: inline - which can keep a sticky block child like <header> below from
       establishing sticky positioning correctly. Forcing it to block fixes that. */
    :host { display: block; }
    /* The theme ships a scroll-triggered "sticky" header (JS toggles a .header-sticky
       modifier class past a scroll threshold), but that JS module isn't wired into this
       rebuild. Using position: sticky here instead keeps the header pinned at the top
       from the start, with no scroll listener needed - and unlike position: fixed, it
       stays in normal document flow until it hits the top, so the page content below
       never needs a manual offset to avoid sliding under it. */
    /* !important defensively, in case some other stylesheet loaded after this component's
       own styles happens to carry equal-or-higher specificity for #header-sticky. */
    #header-sticky {
      position: -webkit-sticky !important;
      position: sticky !important;
      top: 0 !important;
      z-index: 999 !important;
      background: var(--tp-common-white, #fff);
      box-shadow: 0 2px 10px rgba(1, 15, 28, 0.08);
    }
    /* Belt-and-suspenders: the wrapper div around #header-sticky has no CSS of its own in
       the theme, but making it sticky too costs nothing and guards against any layout
       quirk where the inner element alone doesn't establish stickiness. */
    .tp-header-area {
      position: -webkit-sticky !important;
      position: sticky !important;
      top: 0 !important;
      z-index: 999 !important;
    }
    .tfa-search-toggle {
      border: none;
      background: transparent;
      padding: 0;
      font-size: 1.05rem;
      cursor: pointer;
      color: inherit;
    }
    /* A proper modal instead of a bar that pushes the page down: a dimmed backdrop (click it,
       or Escape, to close) with a white card floating near the top of the viewport. The card
       scrolls internally once suggestions grow past the viewport, rather than growing the
       backdrop itself. */
    .tfa-search-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(28, 27, 23, 0.45);
      z-index: 1000;
      display: flex;
      justify-content: center;
      align-items: flex-start;
      padding: 10vh 1.25rem 2rem;
      overflow-y: auto;
      animation: tfa-backdrop-fade 0.18s ease;
    }
    @keyframes tfa-backdrop-fade {
      from { opacity: 0; }
      to { opacity: 1; }
    }
    .tfa-search-modal {
      background: #fff;
      width: 100%;
      max-width: 560px;
      border-radius: 14px;
      padding: 1.5rem;
      box-shadow: 0 24px 60px rgba(28, 27, 23, 0.28);
      animation: tfa-modal-drop 0.2s ease;
    }
    @keyframes tfa-modal-drop {
      from { opacity: 0; transform: translateY(-10px) scale(0.98); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }
    .tfa-search-modal form {
      display: flex;
      align-items: center;
      gap: 0.65rem;
      border: 1px solid var(--tfa-line, #D9D3C5);
      border-radius: 999px;
      padding: 0.7rem 1.3rem;
      transition: border-color 0.15s ease, box-shadow 0.15s ease;
    }
    .tfa-search-modal form:focus-within {
      border-color: var(--tfa-moss, #4A5A3F);
      box-shadow: 0 0 0 3px rgba(74, 90, 63, 0.09);
    }
    .tfa-header-search-icon { color: #8a8980; font-size: 0.95rem; flex-shrink: 0; }
    .tfa-search-modal input {
      flex: 1;
      min-width: 0;
      border: none;
      background: transparent;
      padding: 0;
      font-size: 0.95rem;
    }
    .tfa-search-modal input:focus { outline: none; }
    /* type="search" ships its own built-in clear icon in Chrome/Safari/Edge, which otherwise
       sits right next to our own circular close button - two crosses for one action. */
    .tfa-search-modal input[type="search"]::-webkit-search-decoration,
    .tfa-search-modal input[type="search"]::-webkit-search-cancel-button,
    .tfa-search-modal input[type="search"]::-webkit-search-results-button,
    .tfa-search-modal input[type="search"]::-webkit-search-results-decoration {
      -webkit-appearance: none;
      appearance: none;
    }
    .tfa-search-modal input[type="search"]::-ms-clear { display: none; width: 0; height: 0; }
    .tfa-header-search-close {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 24px;
      height: 24px;
      flex-shrink: 0;
      border: none;
      border-radius: 50%;
      background: transparent;
      color: #8a8980;
      cursor: pointer;
      font-size: 0.8rem;
      transition: background 0.15s ease, color 0.15s ease;
    }
    .tfa-header-search-close:hover {
      background: var(--tfa-paper, #F7F5F0);
      color: var(--tfa-ink, #1C1B17);
    }
    /* The theme's .tp-btn-2 (padding: 9px 26px, font-size: 14px) is sized for a roomy desktop
       header. Next to the search/wishlist/cart icons and the hamburger, a phone-width header
       doesn't have room for that - "Sign in" wraps onto two lines and balloons into an odd
       two-line block (see screenshot). nowrap plus a tighter size keeps it a normal one-line
       pill at every width. */
    .tp-header-action-item .tp-btn.tp-btn-2 { white-space: nowrap; }
    /* A little extra breathing room from the cart icon on desktop/tablet widths, so "Sign in"
       doesn't sit immediately flush against it. */
    @media (min-width: 992px) {
      .tp-header-action-item .tp-btn.tp-btn-2 { margin-left: 14px; }
    }
    @media (max-width: 575px) {
      .tfa-search-backdrop { padding: 6vh 0.9rem 1.5rem; }
      .tfa-search-modal { padding: 1.1rem; }
      .tfa-search-modal form { padding: 0.6rem 1.1rem; }
      .tp-header-action-item .tp-btn.tp-btn-2 {
        padding: 6px 14px 5px;
        font-size: 12px;
      }
    }

    /* Typeahead panel: category/brand matches (each with a real product count) above a row of
       quick product previews, closing with one "see all" link - the same shape as the reference
       screenshot, built from real catalogue data instead of curated search-term collections. */
    .tfa-suggest { margin-top: 0.9rem; }
    .tfa-suggest-matches { list-style: none; margin: 0 0 0.4rem; padding: 0; }
    .tfa-suggest-matches a {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0.6rem 0.2rem;
      border-bottom: 1px solid var(--tfa-line, #D9D3C5);
      cursor: pointer;
      color: var(--tfa-ink, #1C1B17);
      font-size: 0.92rem;
      transition: color 0.15s ease;
    }
    .tfa-suggest-matches li:last-child a { border-bottom: none; }
    .tfa-suggest-matches a:hover { color: var(--tfa-moss, #4A5A3F); }
    .tfa-suggest-match-left { display: flex; align-items: center; gap: 0.55rem; }
    .tfa-suggest-swatch {
      width: 13px; height: 13px; border-radius: 50%; flex-shrink: 0;
      border: 1px solid var(--tfa-line, #D9D3C5);
    }
    .tfa-suggest-match-right { display: flex; align-items: center; gap: 0.5rem; color: #8a8980; font-size: 0.8rem; }
    .tfa-suggest-match-right i { font-size: 0.7rem; }

    /* Compact rows, not image cards: a small thumbnail plus name/price, same shape as the
       category/brand rows above - a typeahead is skimmed, not browsed, so the thumbnail is
       only there to help recognize the item, not to showcase it. */
    .tfa-suggest-products {
      list-style: none;
      margin: 0.5rem 0 0;
      padding: 0.6rem 0 0;
      border-top: 1px solid var(--tfa-line, #D9D3C5);
      display: flex;
      flex-direction: column;
    }
    .tfa-suggest-products a {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.4rem 0.2rem;
      cursor: pointer;
      border-radius: 6px;
      transition: background 0.15s ease;
    }
    .tfa-suggest-products a:hover { background: var(--tfa-paper, #F7F5F0); }
    .tfa-suggest-products img {
      width: 40px;
      height: 52px;
      object-fit: cover;
      background: var(--tfa-paper, #F7F5F0);
      flex-shrink: 0;
    }
    .tfa-suggest-product-info { display: flex; flex-direction: column; gap: 0.15rem; min-width: 0; }
    .tfa-suggest-product-name {
      font-size: 0.85rem;
      color: var(--tfa-ink, #1C1B17);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .tfa-suggest-product-price { font-size: 0.78rem; color: #8a8980; }

    .tfa-suggest-all {
      display: block;
      text-align: center;
      margin-top: 1rem;
      padding-top: 0.9rem;
      border-top: 1px solid var(--tfa-line, #D9D3C5);
      font-size: 0.88rem;
      font-weight: 500;
      text-decoration: underline;
      cursor: pointer;
      color: var(--tfa-ink, #1C1B17);
    }
    .tfa-suggest-empty { text-align: center; color: #8a8980; font-size: 0.88rem; padding-top: 0.4rem; }
  `]
})
export class NavbarComponent implements OnInit, OnDestroy {
  cart = inject(CartService);
  wishlist = inject(WishlistService);
  auth = inject(AuthService);
  private products = inject(ProductService);
  private router = inject(Router);

  searchOpen = signal(false);
  searchQuery = '';
  placeholderImg = 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=600&q=80';

  suggestions = signal<SearchSuggestions | null>(null);
  private suggestDebounceTimer: ReturnType<typeof setTimeout> | undefined;
  private suggestRequestId = 0;

  toggleSearch(): void {
    this.searchOpen.update((v) => !v);
    if (!this.searchOpen()) this.suggestions.set(null);
    // Locks page scroll behind the modal while it's open - otherwise scrolling the backdrop
    // (e.g. a long suggestions list on a small screen) also scrolls the page underneath it.
    document.body.style.overflow = this.searchOpen() ? 'hidden' : '';
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.searchOpen()) this.toggleSearch();
  }

  /// Debounced so a fast typist doesn't fire an API call per keystroke - only once they pause.
  /// Clears any stale suggestions immediately so a short query never briefly shows the previous,
  /// longer query's results.
  onSearchInput(): void {
    const value = this.searchQuery.trim();
    clearTimeout(this.suggestDebounceTimer);
    if (value.length < 2) {
      this.suggestions.set(null);
      return;
    }
    this.suggestDebounceTimer = setTimeout(() => this.fetchSuggestions(value), 250);
  }

  private fetchSuggestions(value: string): void {
    const requestId = ++this.suggestRequestId;
    this.products.searchSuggestions(value).subscribe({
      next: (result) => {
        // A slower earlier request can resolve after a later one - ignore it so the panel
        // never flashes back to stale results for a query the user has already changed.
        if (requestId === this.suggestRequestId) this.suggestions.set(result);
      },
      error: () => {
        if (requestId === this.suggestRequestId) this.suggestions.set(null);
      }
    });
  }

  goToMatch(m: { type: 'category' | 'brand' | 'color'; label: string; categorySlug?: string; colorId?: number }): void {
    const queryParams = m.type === 'category' && m.categorySlug
      ? { category: m.categorySlug }
      : m.type === 'color' && m.colorId != null
        ? { colors: m.colorId }
        : { search: m.label };
    this.router.navigate(['/shop'], { queryParams });
    this.closeSearch();
  }

  goToProduct(slug: string): void {
    this.router.navigate(['/product', slug]);
    this.closeSearch();
  }

  submitSearch(event: Event): void {
    event.preventDefault();
    const value = this.searchQuery.trim();
    this.router.navigate(['/shop'], { queryParams: value ? { search: value } : {} });
    this.closeSearch();
  }

  private closeSearch(): void {
    this.searchOpen.set(false);
    this.suggestions.set(null);
    document.body.style.overflow = '';
  }

  ngOnInit(): void {
    this.cart.refresh().subscribe();
  }

  ngOnDestroy(): void {
    clearTimeout(this.suggestDebounceTimer);
    // In case the component is destroyed (e.g. route change) while the modal is still open.
    document.body.style.overflow = '';
  }
}

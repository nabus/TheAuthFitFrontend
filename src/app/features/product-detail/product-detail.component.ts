import { Component, OnInit, OnDestroy, inject, signal, computed, effect, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HttpClient, HttpParams } from '@angular/common/http';
import { ToastrService } from 'ngx-toastr';
import { ProductService } from '../../core/services/product.service';
import { CartService } from '../../core/services/cart.service';
import { AuthService } from '../../core/services/auth.service';
import { WishlistService } from '../../core/services/wishlist.service';
import { SeoService } from '../../core/services/seo.service';
import { environment } from '../../../environments/environment';
import { ProductDetail, ProductVariant, ReferralSummary } from '../../core/models/models';
import { RelatedProductsComponent } from '../../shared/components/related-products/related-products.component';
import { FrequentlyBoughtTogetherComponent } from '../../shared/components/frequently-bought-together/frequently-bought-together.component';
import { RecentlyViewedComponent } from '../../shared/components/recently-viewed/recently-viewed.component';
import { RecentlyViewedService } from '../../core/services/recently-viewed.service';
import { ProductReviewsComponent } from '../../shared/components/product-reviews/product-reviews.component';
import { ProductQaComponent } from '../../shared/components/product-qa/product-qa.component';

/**
 * Rebuilt from the theme's real product-details-wrapper component (tp-product-details-*
 * classes) so fonts/spacing/colors match the Shofy demo exactly. The color-swatch UI
 * reuses the theme's real markup exactly, including the `span[data-bg-color]` inner
 * element the CSS specifically targets for the circular color fill (a plain
 * background-color on the button itself does nothing - the theme positions the actual
 * visible color via that inner span). The size buttons use the theme's own
 * `.tp-size-variation-btn` class - present in the compiled CSS but not wired into the
 * demo's default product page, since the demo's own data model doesn't carry sizes.
 *
 * Color selection: clicking a swatch sets `selectedColorId`, which (a) filters the size
 * buttons down to what's actually in stock in that color, (b) recomputes the matching
 * variant - updating price/stock, and (c) swaps the gallery to that color's tagged
 * photos (falling back to the untagged/primary photos if none were tagged).
 *
 * Gallery swipe + zoom: implemented with plain Pointer Events (no Swiper/library
 * dependency, matching the rest of this build). Swipe is manual only - dragging past a
 * threshold advances to the next/previous photo, nothing auto-plays. Clicking the main
 * image opens a zoom overlay where the mouse wheel (or pinch, via wheel's ctrlKey on
 * trackpads) zooms in/out, and dragging pans around while zoomed in.
 */
@Component({
  selector: 'tfa-product-detail',
  standalone: true,
  imports: [CommonModule, RouterLink, ProductReviewsComponent, ProductQaComponent, RelatedProductsComponent, FrequentlyBoughtTogetherComponent, RecentlyViewedComponent],
  template: `
  @if (product(); as p) {
    <section class="pt-95 pb-95 tfa-pd-section">
      <div class="container">
        <p class="tfa-pd-crumb">Shop @if (p.categoryNames.length) { / {{ p.categoryNames[0] }} }</p>
        <div class="row">
          <div class="col-lg-6">
            <div class="tp-product-details-thumb-wrapper">
              <div class="tp-product-details-thumb p-relative mb-20"
                   style="background:#f2f3f5; border-radius:8px; overflow:hidden; cursor:zoom-in; touch-action: pan-y;"
                   (pointerdown)="onGalleryPointerDown($event)"
                   (pointermove)="onGalleryPointerMove($event)"
                   (pointerup)="onGalleryPointerUp($event)"
                   (pointercancel)="onGalleryPointerUp($event)"
                   (click)="onGalleryClick()">
                <img [src]="activeImage() || placeholderImg" [alt]="p.name" class="w-100"
                     style="aspect-ratio:1/1; object-fit:cover; user-select:none; -webkit-user-drag:none;" draggable="false" />

                <div class="tfa-pd-share-wrap">
                  <button type="button" class="tfa-pd-share tfa-tip" aria-label="Share" data-tip="Share"
                          (click)="toggleShareMenu($event)">
                    <i class="bi bi-share"></i>
                  </button>
                  @if (shareMenuOpen()) {
                    <div class="tfa-share-menu" (click)="$event.stopPropagation()">
                      <button type="button" class="tfa-share-menu-close" aria-label="Close" (click)="shareMenuOpen.set(false)">
                        <i class="bi bi-x-lg"></i>
                      </button>
                      <button type="button" class="tfa-share-menu-item" (click)="shareVia('email')">
                        <i class="bi bi-envelope-fill"></i> Email
                      </button>
                      <button type="button" class="tfa-share-menu-item" (click)="shareVia('pinterest')">
                        <i class="bi bi-pinterest"></i> Pinterest
                      </button>
                      <button type="button" class="tfa-share-menu-item" (click)="shareVia('facebook')">
                        <i class="bi bi-facebook"></i> Facebook
                      </button>
                      <button type="button" class="tfa-share-menu-item" (click)="shareVia('x')">
                        <i class="bi bi-twitter-x"></i> X
                      </button>
                      <button type="button" class="tfa-share-menu-item" (click)="copyShareLink()">
                        <i class="bi bi-link-45deg"></i> Copy Link
                      </button>
                    </div>
                  }
                </div>

                <button type="button" class="tfa-pd-wish tfa-tip" [class.tfa-pd-wish-active]="wishlisted()"
                        [attr.aria-label]="wishlisted() ? 'Remove from wishlist' : 'Add to wishlist'"
                        [attr.data-tip]="wishlisted() ? 'Remove from wishlist' : 'Add to wishlist'"
                        (click)="toggleWishlist($event)">
                  <i [class]="wishlisted() ? 'bi bi-heart-fill' : 'bi bi-heart'"></i>
                </button>

                @if (galleryImages().length > 1) {
                  <button type="button" class="btn btn-sm rounded-circle p-relative"
                          style="position:absolute; top:50%; left:8px; transform:translateY(-50%); background:rgba(255,255,255,.85); width:36px; height:36px;"
                          (click)="prevImage($event)" aria-label="Previous photo">
                    <i class="bi bi-chevron-left"></i>
                  </button>
                  <button type="button" class="btn btn-sm rounded-circle"
                          style="position:absolute; top:50%; right:8px; transform:translateY(-50%); background:rgba(255,255,255,.85); width:36px; height:36px;"
                          (click)="nextImage($event)" aria-label="Next photo">
                    <i class="bi bi-chevron-right"></i>
                  </button>
                  <span class="badge" style="position:absolute; bottom:8px; right:8px; background:rgba(0,0,0,.55);">
                    {{ activeIndex() + 1 }} / {{ galleryImages().length }}
                  </span>
                }
                <span class="badge" style="position:absolute; bottom:8px; left:8px; background:rgba(0,0,0,.55);">
                  <i class="bi bi-zoom-in"></i> Click to zoom
                </span>
              </div>
              @if (galleryImages().length > 1) {
                <div class="d-flex gap-2 flex-wrap justify-content-center">
                  @for (img of galleryImages(); track img.detailUrl; let i = $index) {
                    <button class="btn p-0" [style.border]="i === activeIndex() ? '2px solid var(--tp-theme-primary)' : '2px solid transparent'"
                            (click)="goToIndex(i)">
                      <img [src]="img.thumbUrl" style="width:64px;height:64px;object-fit:cover;border-radius:4px;" />
                    </button>
                  }
                </div>
              }
            </div>
          </div>

          <div class="col-lg-6">
            <div class="tp-product-details-wrapper">
              <div class="tp-product-details-category d-flex align-items-center gap-2">
                <span>{{ p.brandName || 'The Auth Fit' }}</span>
                @if (p.isUnisex) {
                  <span class="badge" style="background-color: var(--tp-theme-primary);">Unisex</span>
                }
              </div>
              <h3 class="tp-product-details-title">{{ p.name }}</h3>

              <div class="d-flex align-items-baseline flex-wrap gap-2 tp-product-details-price-wrapper mb-20">
                @if (activePrice(); as price) {
                  <span class="tp-product-details-price new-price">&#8377;{{ price }}</span>
                }
                @if (p.reviewCount) {
                  <a (click)="scrollToReviews($event)" href="#tfa-reviews" class="tfa-pd-rating">
                    <span class="tfa-pd-stars">
                      @for (i of [1,2,3,4,5]; track i) {
                        <i [class]="i <= roundedRating(p.averageRating) ? 'bi bi-star-fill' : 'bi bi-star'"></i>
                      }
                    </span>
                    <span class="tfa-pd-rating-count">{{ p.reviewCount }} review{{ p.reviewCount === 1 ? '' : 's' }}</span>
                  </a>
                }
              </div>

              <p>{{ p.description }}</p>

              <div class="tfa-pd-accordion mb-20">
                @if (p.fabricDetails) {
                  <div class="tfa-pd-accordion-item">
                    <button type="button" class="tfa-pd-accordion-trigger" (click)="toggleSection('fabric')">
                      <span><i class="bi bi-stars me-2"></i>Fabric &amp; care</span>
                      <i class="bi" [class.bi-chevron-down]="openSection() !== 'fabric'" [class.bi-chevron-up]="openSection() === 'fabric'"></i>
                    </button>
                    @if (openSection() === 'fabric') {
                      <p class="tfa-pd-accordion-body">{{ p.fabricDetails }}</p>
                    }
                  </div>
                }
                <div class="tfa-pd-accordion-item">
                  <button type="button" class="tfa-pd-accordion-trigger" (click)="toggleSection('shipping')">
                    <span><i class="bi bi-box-seam me-2"></i>Shipping &amp; returns</span>
                    <i class="bi" [class.bi-chevron-down]="openSection() !== 'shipping'" [class.bi-chevron-up]="openSection() === 'shipping'"></i>
                  </button>
                  @if (openSection() === 'shipping') {
                    <p class="tfa-pd-accordion-body">
                      Free shipping on qualifying orders - see the <a routerLink="/shipping-policy">shipping policy</a> for details.
                      Not the right fit? Request a return within 7 days of delivery - see our
                      <a routerLink="/returns-policy">returns &amp; refunds policy</a>.
                    </p>
                  }
                </div>
              </div>

              <!-- color swatches: theme's real variation UI -->
              @if (colorOptions().length) {
                <div class="tp-product-details-variation">
                  <div class="tp-product-details-variation-item">
                    <h4 class="tp-product-details-variation-title">Color:</h4>
                    <div class="tp-product-details-variation-list">
                      @for (c of colorOptions(); track c.id) {
                        <button type="button"
                                [class.active]="selectedColorId() === c.id"
                                [disabled]="!hasAnyStockForColor(c.id)"
                                [title]="c.label"
                                (click)="selectColor(c.id)">
                          <span [attr.data-bg-color]="c.hex || '#ccc'" [style.backgroundColor]="c.hex || '#ccc'"></span>
                          <span class="tp-color-variation-tootltip">{{ c.label }}</span>
                        </button>
                      }
                    </div>
                  </div>
                </div>
              }

              <!-- size: same variation-list visual pattern, plain text (theme has no built-in size UI) -->
              @if (sizeOptions().length) {
                <div class="tp-product-details-variation">
                  <div class="tp-product-details-variation-item">
                    <h4 class="tp-product-details-variation-title">
                      Size:
                      <a routerLink="/size-guide" class="small ms-2" style="font-weight:400;">Size guide</a>
                    </h4>
                    <div class="tp-product-details-variation-list">
                      @for (s of sizeOptions(); track s) {
                        <!-- Not disabled: an out-of-stock size stays clickable (just greyed out
                             via .tfa-size-unavailable) so the shopper can select it and reach
                             the "Out of stock in this size" message + Notify me button below,
                             same as picking a zero-stock color already lets them do. -->
                        <button type="button"
                                class="tp-size-variation-btn"
                                [class.active]="selectedSize() === s"
                                [class.tfa-size-unavailable]="!isSizeAvailable(s)"
                                (click)="selectedSize.set(s)">{{ s }}</button>
                      }
                    </div>
                  </div>
                  @if (sizeFitHint(); as hint) {
                    <p class="tfa-pd-fit-hint mt-2 mb-0">
                      <i class="bi bi-info-circle-fill me-1"></i>
                      @if (hint === 'RUNS_SMALL') { Customers say this runs small - consider sizing up. }
                      @else { Customers say this runs large - consider sizing down. }
                    </p>
                  }
                </div>
              }

              @if (selectedVariant(); as v) {
                <p class="tp-product-details-stock mb-10"
                   [class.text-danger]="v.stockQty === 0 && !v.allowPreorder"
                   [class.tfa-low-stock-text]="v.stockQty > 0 && v.stockQty <= lowStockThreshold">
                  @if (v.stockQty === 0 && v.allowPreorder) {
                    <i class="bi bi-calendar-check"></i> Available for pre-order@if (v.preorderEta) { - {{ v.preorderEta }} }
                  } @else if (v.stockQty === 0) {
                    Out of stock in this size/color
                  } @else if (v.stockQty <= lowStockThreshold) {
                    <i class="bi bi-exclamation-circle-fill"></i> Only {{ v.stockQty }} left - order soon!
                  } @else {
                    {{ v.stockQty }} in stock
                  }
                </p>
                @if (v.stockQty === 0 && !v.allowPreorder) {
                  @if (notifySubscribed()) {
                    <p class="small text-muted mb-10"><i class="bi bi-bell-fill"></i> We'll email you when this is back in stock.</p>
                  } @else {
                    <button type="button" class="btn btn-sm btn-outline-dark mb-10" [disabled]="notifying()" (click)="notifyMe(v.id)">
                      <i class="bi bi-bell"></i> {{ notifying() ? 'Please wait...' : 'Notify me when back in stock' }}
                    </button>
                  }
                }
              } @else if (selectedSize()) {
                <!-- selectedVariant() found no row at all for this size+color combo - this size
                     was never offered in this color (a catalog gap, not a stock-out). There's no
                     variant id to run the regular stock alert against, so this uses the separate
                     "variant availability" subscription instead (see notifyVariantAvailability). -->
                <p class="tp-product-details-stock mb-10 text-danger">
                  {{ colorOptions().length > 0 ? 'Not available in this color.' : 'Not available in this size.' }}
                </p>
                @if (variantAvailabilitySubscribed()) {
                  <p class="small text-muted mb-10"><i class="bi bi-bell-fill"></i> We'll email you if it becomes available.</p>
                } @else {
                  <button type="button" class="btn btn-sm btn-outline-dark mb-10" [disabled]="notifyingVariantAvailability()" (click)="notifyVariantAvailability()">
                    <i class="bi bi-bell"></i> {{ notifyingVariantAvailability() ? 'Please wait...' : 'Notify me if this becomes available' }}
                  </button>
                }
              }

              <!-- Delivery pincode check: persists in this browser (localStorage, not tied to
                   the product) so it stays filled in and shows its last result across visits,
                   until the shopper enters a different pincode - the check itself fires
                   automatically as soon as the 6th digit is typed, no button to press. -->
              <div class="tfa-pincode-check mb-15">
                <label class="d-block small fw-bold mb-6">Check delivery availability</label>
                <div class="d-flex align-items-center gap-2">
                  <input type="text" inputmode="numeric" maxlength="6" placeholder="Pincode"
                         class="form-control form-control-sm"
                         style="max-width: 110px; height: 26px; padding: 2px 8px; font-size: 0.8rem;"
                         [value]="pincodeInput()"
                         (input)="onPincodeInput($event)" />
                  @if (pincodeChecking()) {
                    <span class="small text-muted">Checking...</span>
                  }
                </div>
                @if (pincodeError(); as err) {
                  <p class="small text-danger mt-6 mb-0">{{ err }}</p>
                }
                @if (pincodeResult(); as r) {
                  @if (r.serviceable) {
                    <p class="small text-success mt-6 mb-0">
                      <i class="bi bi-check-circle-fill"></i> Delivers to {{ r.pincode }}
                      @if (locationLabel(r); as loc) { ({{ loc }}) }
                      @if (r.estimatedDelivery) { &middot; {{ r.estimatedDelivery }} }
                    </p>
                  } @else {
                    <p class="small text-danger mt-6 mb-0">
                      <i class="bi bi-x-circle-fill"></i> Sorry, we don't deliver to {{ r.pincode }}
                      @if (locationLabel(r); as loc) { ({{ loc }}) }
                      yet.
                    </p>
                  }
                }
              </div>

              <div class="tp-product-details-action-wrapper mt-20">
                <div class="tp-product-details-add-to-cart mb-15 w-100 d-flex gap-2">
                  <button (click)="addToCart()"
                          [disabled]="!selectedVariant() || (selectedVariant()!.stockQty === 0 && !selectedVariant()!.allowPreorder) || adding() || buyingNow()"
                          class="tp-product-details-add-to-cart-btn w-100">
                    {{ adding() ? 'Adding...' : (selectedVariant()?.stockQty === 0 && selectedVariant()?.allowPreorder) ? 'Pre-order' : 'Add To Cart' }}
                  </button>
                  <button (click)="buyNow()"
                          [disabled]="!selectedVariant() || (selectedVariant()!.stockQty === 0 && !selectedVariant()!.allowPreorder) || adding() || buyingNow()"
                          class="tp-product-details-add-to-cart-btn tfa-buy-now-btn w-100">
                    {{ buyingNow() ? 'Please wait...' : (selectedVariant()?.stockQty === 0 && selectedVariant()?.allowPreorder) ? 'Pre-order now' : 'Buy Now' }}
                  </button>
                </div>
                <p class="tfa-pd-trust-line">
                  <i class="bi bi-truck"></i> Free shipping on qualifying orders
                  <span class="tfa-pd-trust-dot">&middot;</span>
                  <i class="bi bi-arrow-return-left"></i> Easy 7-day returns
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- recommended products, between the product and its reviews -->
    <tfa-frequently-bought-together [slug]="p.slug"></tfa-frequently-bought-together>
    <tfa-related-products [slug]="p.slug"></tfa-related-products>
    <tfa-recently-viewed [excludeId]="p.id"></tfa-recently-viewed>

    <!-- verified-buyer ratings & reviews -->
    <div id="tfa-reviews">
      <tfa-product-reviews [slug]="p.slug"></tfa-product-reviews>
    </div>

    <!-- pre-purchase Q&A: no purchase required to ask, unlike reviews above -->
    <tfa-product-qa [slug]="p.slug"></tfa-product-qa>

    <!-- Zoom overlay: opened by clicking the main image. Wheel to zoom, drag to pan when
         zoomed in, arrow buttons / swipe to move between photos, Esc or backdrop to close. -->
    @if (zoomOpen()) {
      <div class="p-fixed" style="position:fixed; inset:0; z-index:1050; background:rgba(0,0,0,.9); display:flex; align-items:center; justify-content:center;"
           (click)="closeZoom()">
        <button type="button" class="btn btn-light rounded-circle" style="position:absolute; top:16px; right:16px; width:44px; height:44px; z-index:1052;"
                (click)="closeZoom()" aria-label="Close zoom">
          <i class="bi bi-x-lg"></i>
        </button>

        @if (galleryImages().length > 1) {
          <button type="button" class="btn btn-light rounded-circle" style="position:absolute; top:50%; left:16px; transform:translateY(-50%); width:48px; height:48px; z-index:1052;"
                  (click)="prevImage($event)" aria-label="Previous photo">
            <i class="bi bi-chevron-left"></i>
          </button>
          <button type="button" class="btn btn-light rounded-circle" style="position:absolute; top:50%; right:16px; transform:translateY(-50%); width:48px; height:48px; z-index:1052;"
                  (click)="nextImage($event)" aria-label="Next photo">
            <i class="bi bi-chevron-right"></i>
          </button>
        }

        <div style="overflow:hidden; width:90vw; height:85vh; display:flex; align-items:center; justify-content:center;"
             (click)="$event.stopPropagation()"
             (wheel)="onZoomWheel($event)"
             (pointerdown)="onZoomPointerDown($event)"
             (pointermove)="onZoomPointerMove($event)"
             (pointerup)="onZoomPointerUp($event)"
             (pointercancel)="onZoomPointerUp($event)">
          <img [src]="activeImage()" [alt]="p.name"
               style="max-width:100%; max-height:100%; user-select:none; -webkit-user-drag:none;"
               draggable="false"
               [style.transform]="'translate(' + zoomPanX() + 'px,' + zoomPanY() + 'px) scale(' + zoomScale() + ')'"
               [style.cursor]="zoomScale() > 1 ? 'grab' : 'default'" />
        </div>

        <span class="badge" style="position:absolute; bottom:16px; left:50%; transform:translateX(-50%); background:rgba(255,255,255,.15);">
          Scroll/pinch to zoom &middot; drag to pan
        </span>
      </div>
    }
  } @else {
    <!-- Mirrors the real layout above (image col + details col) so there's no shape shift
         once the product loads - a plain "Loading..." line left the whole page blank and
         jumping. Shimmer comes from the shared .tfa-skeleton class in styles.scss. -->
    <section class="pt-95 pb-95 tfa-pd-section">
      <div class="container">
        <div class="tfa-pd-skel-crumb tfa-skeleton"></div>
        <div class="row">
          <div class="col-lg-6">
            <div class="tfa-pd-skel-image tfa-skeleton"></div>
          </div>
          <div class="col-lg-6">
            <div class="tfa-pd-skel-line tfa-skeleton" style="width:30%; height:14px; margin-bottom:1rem;"></div>
            <div class="tfa-pd-skel-line tfa-skeleton" style="width:70%; height:28px; margin-bottom:1rem;"></div>
            <div class="tfa-pd-skel-line tfa-skeleton" style="width:25%; height:22px; margin-bottom:1.5rem;"></div>
            <div class="tfa-pd-skel-line tfa-skeleton" style="width:100%; height:12px; margin-bottom:0.6rem;"></div>
            <div class="tfa-pd-skel-line tfa-skeleton" style="width:95%; height:12px; margin-bottom:0.6rem;"></div>
            <div class="tfa-pd-skel-line tfa-skeleton" style="width:60%; height:12px; margin-bottom:1.75rem;"></div>
            <div class="tfa-pd-skel-line tfa-skeleton" style="width:20%; height:12px; margin-bottom:0.75rem;"></div>
            <div class="d-flex gap-2 mb-4">
              @for (i of [0, 1, 2, 3]; track i) {
                <div class="tfa-pd-skel-swatch tfa-skeleton"></div>
              }
            </div>
            <div class="tfa-pd-skel-line tfa-skeleton" style="width:160px; height:48px;"></div>
          </div>
        </div>
      </div>
    </section>
  }
  `,
  styles: [`
    /* A little more weight/tightness on the title than the theme default, so it reads as a
       real headline rather than matching the body copy below it at a bigger size. */
    .tp-product-details-title {
      font-weight: 600;
      letter-spacing: -0.01em;
      line-height: 1.15;
    }

    /* Star rating + review count, sitting next to the price. A plain link (not a button) since
       its one job is to jump down to the reviews section already on this page. */
    .tfa-pd-rating {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      color: var(--tfa-ink, #1C1B17);
      text-decoration: none;
      cursor: pointer;
    }
    .tfa-pd-rating:hover { text-decoration: underline; }
    .tfa-pd-stars { color: var(--tfa-moss, #4A5A3F); font-size: 0.85rem; letter-spacing: 1px; }
    .tfa-pd-rating-count { font-size: 0.85rem; color: #6b6a62; }

    /* Collapsible Fabric & care / Shipping & returns rows - plain hairline dividers (no card,
       no shadow), so this reads as a quiet information block rather than another UI widget. */
    .tfa-pd-accordion { border-top: 1px solid var(--tfa-line, #D9D3C5); }
    .tfa-pd-accordion-item { border-bottom: 1px solid var(--tfa-line, #D9D3C5); }
    .tfa-pd-accordion-trigger {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      background: none;
      border: none;
      padding: 0.85rem 0;
      font-size: 0.95rem;
      font-weight: 500;
      color: var(--tfa-ink, #1C1B17);
      cursor: pointer;
    }
    .tfa-pd-accordion-body {
      font-size: 0.88rem;
      color: #6b6a62;
      margin: 0 0 0.9rem;
      max-width: 60ch;
    }
    /* The body text above is deliberately muted, but a link inside it still needs to read as
       clickable against that same muted tone - underline plus the brand accent color, not
       just a slightly different gray. */
    .tfa-pd-accordion-body a {
      color: var(--tfa-moss, #4A5A3F);
      text-decoration: underline;
    }

    /* The size-fit note promoted from a plain muted line to a tinted chip, so it reads as a
       surfaced insight (from real exchange data) rather than fine print easy to miss. */
    .tfa-pd-fit-hint {
      display: inline-flex;
      align-items: center;
      font-size: 0.85rem;
      color: var(--tfa-moss, #4A5A3F);
      background: var(--tfa-canvas, #F3F1EB);
      border-radius: 20px;
      padding: 5px 12px;
    }

    .tfa-pd-trust-line {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
      font-size: 0.82rem;
      color: #6b6a62;
      margin: 10px 0 0;
    }
    .tfa-pd-trust-dot { color: var(--tfa-line, #D9D3C5); padding: 0 2px; }
    /* Buy Now sits to the right of Add To Cart, filled dark (same base theme button, which is
       outlined/light by default) so the pair reads as "secondary action / primary action" -
       Buy Now is the one most shoppers want, so it gets the stronger, already-dark styling and
       the rightmost spot. */
    .tfa-buy-now-btn {
      background-color: var(--tfa-ink, #1C1B17) !important;
      color: #fff !important;
      border: 1px solid var(--tfa-ink, #1C1B17) !important;
    }
    .tfa-buy-now-btn:hover:not(:disabled) {
      /* A lighter shade of the same dark fill, not a flip to white/transparent - still reads
         as the same solid button, just a touch softer on hover. */
      background-color: #3a392f !important;
      border-color: #3a392f !important;
      color: #fff !important;
    }
    .tfa-low-stock-text { color: #C0392B; font-weight: 600; }

    /* Greyed-out + strikethrough reads as "pick me to see why not", not "broken button" -
       the point is to invite the tap toward the Notify me flow rather than look disabled. */
    .tfa-size-unavailable {
      opacity: 0.4;
      text-decoration: line-through;
    }

    .tfa-pd-skel-crumb { width: 160px; height: 14px; margin-bottom: 1.25rem; border-radius: 2px; }
    .tfa-pd-skel-image { aspect-ratio: 1 / 1; width: 100%; border-radius: 8px; }
    .tfa-pd-skel-line { border-radius: 2px; }
    .tfa-pd-skel-swatch { width: 36px; height: 36px; border-radius: 50%; }

    /* Same plain-text breadcrumb style as the shop page's own .tfa-shop-crumb, so the two
       pages read as one consistent pattern rather than two different breadcrumb designs. */
    .tfa-pd-crumb { font-size: 0.85rem; color: #8a8980; margin-bottom: 1.25rem; }
    /* .pt-95/.pb-95 are the theme's fixed-pixel spacing utilities (95px top/bottom) - more than
       this page needs at any size, including desktop, where it still reads as a big empty run
       between the header and the gallery. Angular's component-scoped attribute selector
       outranks the theme's plain global class without needing !important. */
    .tfa-pd-section { padding-top: 28px; padding-bottom: 28px; }
    /* The theme makes the gallery column position:sticky (top:120px), meant for a page with
       a long independently-scrolling text column. Here the two columns are about the same
       height, so once the page scrolls even a little, the "stuck" image stays pinned to the
       viewport while the text keeps scrolling normally - the brand/title row drifts above the
       image's top edge, which is exactly the misalignment in the screenshot. Turning off the
       sticky behavior keeps both columns moving together, so their tops stay level. */
    .tp-product-details-thumb-wrapper { position: static; top: auto; }
    /* The theme also puts a flat margin-right:20px on this wrapper, as breathing room before
       the text column that sits beside it on desktop. On mobile the two columns stack instead
       of sitting side by side, so that same margin just eats into the right side only - the
       photo's frame ends up narrower and visibly left-shifted, with an uneven gap on the right
       vs. the left. Zeroing it out only below the breakpoint where the columns actually stack
       keeps the desktop side-by-side spacing exactly as the theme intended. */
    @media (max-width: 991.98px) {
      .tp-product-details-thumb-wrapper { margin-right: 0; }
    }
    .tfa-pd-wish {
      position: absolute; right: 0.75rem; top: 0.75rem; z-index: 2;
      width: 38px; height: 38px; border-radius: 50%; border: none;
      background: rgba(255,255,255,0.9);
      display: flex; align-items: center; justify-content: center;
      color: var(--tfa-ink, #1C1B17);
      font-size: 1.1rem;
      box-shadow: 0 1px 4px rgba(0,0,0,0.15);
    }
    .tfa-pd-wish-active { color: #C0392B; }
    .tfa-pd-share-wrap {
      position: absolute; right: calc(0.75rem + 46px); top: 0.75rem; z-index: 2;
    }
    .tfa-pd-share {
      width: 38px; height: 38px; border-radius: 50%; border: none;
      background: rgba(255,255,255,0.9);
      display: flex; align-items: center; justify-content: center;
      color: var(--tfa-ink, #1C1B17);
      font-size: 1.05rem;
      box-shadow: 0 1px 4px rgba(0,0,0,0.15);
    }
    /* Desktop-only fallback menu - only ever shown when the browser has no native Web Share
       sheet to hand off to (see shareProduct/toggleShareMenu), so this never appears alongside
       the mobile share sheet. */
    .tfa-share-menu {
      position: absolute; top: calc(100% + 8px); right: 0;
      background: var(--tfa-paper, #fff);
      border-radius: 10px;
      box-shadow: 0 6px 20px rgba(0,0,0,0.18);
      padding: 6px 0;
      min-width: 170px;
      z-index: 5;
    }
    .tfa-share-menu-close {
      position: absolute; top: 6px; right: 8px;
      width: 22px; height: 22px; border: none; background: transparent;
      color: var(--tfa-ink, #1C1B17); font-size: 0.85rem;
      display: flex; align-items: center; justify-content: center;
    }
    .tfa-share-menu-item {
      width: 100%; border: none; background: transparent; text-align: left;
      padding: 8px 14px; font-size: 0.88rem; color: var(--tfa-ink, #1C1B17);
      display: flex; align-items: center; gap: 10px;
    }
    .tfa-share-menu-item:hover { background: var(--tfa-canvas, #F3F1EB); }
    .tfa-share-menu-item i { font-size: 1rem; width: 18px; text-align: center; }
    @media (max-width: 767px) {
      .tfa-pd-section { padding-top: 28px; padding-bottom: 28px; }
      /* The theme's title/price are sized for a desktop two-column layout (32px/24px) - too
         large once the column is full phone width, where they wrap and dominate the screen. */
      .tp-product-details-title { font-size: 22px; margin-bottom: 8px; }
      .tp-product-details-price { font-size: 18px; }
      .tp-product-details-category { font-size: 13px; }
      /* The theme hardcodes a 50px margin-top on this wrapper once the two columns stack
         (it's meant to clear the gallery's own sticky offset on tablet, not needed once the
         image is simply full-width above the text) - that's the big image-to-text gap. */
      .tp-product-details-wrapper { margin-top: 24px; }
      .tp-product-details-thumb { margin-bottom: 14px !important; }
      .tp-product-details-price-wrapper { margin-bottom: 12px !important; }
      .tp-product-details-variation { margin-bottom: 18px; }
    }
  `]
})
export class ProductDetailComponent implements OnInit, OnDestroy {
  // Same threshold as the product card's "Only N left" badge (product-card.component.ts),
  // kept in sync by eye since the two live in separate components with no shared constant yet.
  readonly lowStockThreshold = 10;

  private recentlyViewed = inject(RecentlyViewedService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private productService = inject(ProductService);
  private cartService = inject(CartService);
  private auth = inject(AuthService);
  private wishlistSvc = inject(WishlistService);
  private http = inject(HttpClient);
  private toastr = inject(ToastrService);
  private seo = inject(SeoService);

  product = signal<ProductDetail | null>(null);
  /** "RUNS_SMALL" | "RUNS_LARGE" | null - see ProductsController.SizeFitHint for how/when this
   * is populated; null (including while the request is in flight) just shows nothing. */
  sizeFitHint = signal<string | null>(null);
  /** Which of the "Fabric & care" / "Shipping & returns" accordion rows is expanded - only
   * one open at a time, null means both collapsed (the default, so the page opens short). */
  openSection = signal<'fabric' | 'shipping' | null>(null);
  activeIndex = signal(0);
  selectedColorId = signal<number | null>(null);
  selectedSize = signal<string | null>(null);
  adding = signal(false);
  buyingNow = signal(false);
  placeholderImg = 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=800&q=80';

  // ---------- Back-in-stock notify ----------
  notifySubscribed = signal(false);
  notifying = signal(false);

  // ---------- Variant-availability notify (size/color combo that has no variant row yet) ----------
  variantAvailabilitySubscribed = signal(false);
  notifyingVariantAvailability = signal(false);

  // ---------- Delivery pincode check ----------
  // Deliberately NOT per-product: a shopper's pincode is the same wherever they're browsing,
  // so one check follows them from product to product (localStorage, this browser only) until
  // they type a different pincode and check again - same idea as Amazon/Flipkart's delivery box.
  private static readonly PINCODE_STORAGE_KEY = 'tfa-delivery-pincode';
  pincodeInput = signal('');
  pincodeChecking = signal(false);
  pincodeError = signal<string | null>(null);
  pincodeResult = signal<{ pincode: string; serviceable: boolean; estimatedDelivery: string | null; codAvailable: boolean; city: string | null; district: string | null; state: string | null } | null>(null);

  // ---------- Referral code (for sharing) ----------
  // Only fetched when logged in - a signed-out visitor has no code of their own to earn
  // commission on, so share links just go out plain for them (see buildShareUrl).
  referralCode = signal<string | null>(null);

  constructor() {
    try {
      const saved = localStorage.getItem(ProductDetailComponent.PINCODE_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        this.pincodeInput.set(parsed.pincode ?? '');
        this.pincodeResult.set(parsed);
      }
    } catch {
      // Private browsing / blocked storage - just start with the box empty, not fatal.
    }

    if (this.auth.isLoggedIn()) {
      this.http.get<ReferralSummary>(`${environment.apiBaseUrl}/referrals/me`).subscribe({
        next: (r) => this.referralCode.set(r.code),
        error: () => {} // Not critical - sharing still works fine without a referral code attached.
      });
    }

    // Whenever the selected variant changes to an out-of-stock one, check (if logged in)
    // whether the shopper already asked to be notified for it, so the button can read
    // "We'll notify you" instead of inviting a duplicate subscribe call.
    effect(() => {
      const v = this.selectedVariant();
      this.notifySubscribed.set(false);
      if (!v || v.stockQty > 0 || !this.auth.isLoggedIn()) return;
      this.http.get<{ subscribed: boolean }>(`${environment.apiBaseUrl}/stock-alerts/${v.id}`)
        .subscribe({ next: (r) => this.notifySubscribed.set(r.subscribed), error: () => {} });
    });

    // Same idea as above, but for a size that has no variant row at all for the selected color
    // (selectedVariant() is undefined even though a size is picked) - checks the separate
    // variant-availability subscription instead.
    effect(() => {
      const p = this.product();
      const size = this.selectedSize();
      this.variantAvailabilitySubscribed.set(false);
      if (!p || !size || this.selectedVariant() || !this.auth.isLoggedIn()) return;
      const colorId = this.selectedColorId();
      let params = new HttpParams().set('productId', p.id).set('size', size);
      if (colorId != null) params = params.set('colorLookupId', colorId);
      this.http.get<{ subscribed: boolean }>(`${environment.apiBaseUrl}/stock-alerts/variant-availability`, { params })
        .subscribe({ next: (r) => this.variantAvailabilitySubscribed.set(r.subscribed), error: () => {} });
    });
  }

  // ---------- Swipe (gallery + zoom overlay) ----------
  private swipeStartX: number | null = null;
  private swipeStartY: number | null = null;
  private readonly swipeThresholdPx = 40;
  private dragMoved = false;

  // ---------- Zoom overlay state ----------
  zoomOpen = signal(false);
  zoomScale = signal(1);
  zoomPanX = signal(0);
  zoomPanY = signal(0);
  private panPointerId: number | null = null;
  private panStartX = 0;
  private panStartY = 0;
  private panOriginX = 0;
  private panOriginY = 0;

  colorOptions = computed(() => {
    const p = this.product();
    if (!p) return [];
    const seen = new Map<number, { id: number; label: string; hex?: string }>();
    for (const v of p.variants) {
      if (v.colorLookupId != null && !seen.has(v.colorLookupId)) {
        seen.set(v.colorLookupId, { id: v.colorLookupId, label: v.color ?? '', hex: v.colorHex });
      }
    }
    return [...seen.values()];
  });

  // Standard apparel sizes sorted small to large; anything not in this list (a numeric
  // waist/inseam size, or a label we don't recognize) falls through to sizeSortKey below.
  private static readonly SIZE_ORDER: Record<string, number> = {
    XXS: 0, XS: 1, S: 2, M: 3, L: 4, XL: 5, XXL: 6, '2XL': 6, XXXL: 7, '3XL': 7, '4XL': 8, '5XL': 9
  };

  private sizeSortKey(size: string): number {
    const key = size.trim().toUpperCase();
    if (key in ProductDetailComponent.SIZE_ORDER) return ProductDetailComponent.SIZE_ORDER[key];
    const n = Number(key);
    if (!isNaN(n)) return 1000 + n; // numeric sizes (e.g. waist size) sort after letter sizes, smallest first
    return 2000; // anything unrecognized goes last, keeping its original relative order
  }

  sizeOptions = computed(() => {
    const p = this.product();
    if (!p) return [];
    const unique = [...new Set(p.variants.map((v) => v.size).filter((s): s is string => !!s))];
    return unique.sort((a, b) => this.sizeSortKey(a) - this.sizeSortKey(b));
  });

  selectedVariant = computed<ProductVariant | undefined>(() => {
    const p = this.product();
    if (!p) return undefined;
    return p.variants.find((v) =>
      (this.colorOptions().length === 0 || v.colorLookupId === this.selectedColorId()) &&
      (this.sizeOptions().length === 0 || v.size === this.selectedSize()));
  });

  activePrice = computed(() => this.selectedVariant()?.price ?? this.product()?.discountPrice ?? this.product()?.basePrice);

  galleryImages = computed(() => {
    const p = this.product();
    if (!p) return [];
    const colorId = this.selectedColorId();
    if (colorId != null) {
      const tagged = p.images.filter((img) => img.colorLookupId === colorId);
      if (tagged.length) return tagged;
    }
    const untagged = p.images.filter((img) => img.colorLookupId == null);
    return untagged.length ? untagged : p.images;
  });

  activeImage = computed(() => this.galleryImages()[this.activeIndex()]?.detailUrl ?? null);

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const slug = params.get('slug');
      if (!slug) return;
      this.sizeFitHint.set(null);
      this.http.get<{ hint: string | null }>(`${environment.apiBaseUrl}/products/${encodeURIComponent(slug)}/size-fit-hint`).subscribe({
        next: (r) => this.sizeFitHint.set(r.hint),
        error: () => this.sizeFitHint.set(null)
      });

      this.productService.getBySlug(slug).subscribe((p) => {
        this.product.set(p);
        this.applySeo(p);

        // Record this view for the "Recently viewed" strip - after the real product has
        // loaded, so the cached snapshot has accurate name/price/image rather than placeholders.
        const firstImage = p.images[0];
        this.recentlyViewed.add({
          id: p.id, slug: p.slug, name: p.name,
          primaryImageUrl: firstImage?.cardUrl ?? firstImage?.detailUrl,
          price: p.basePrice, discountPrice: p.discountPrice
        });

        // If arriving from the cart/elsewhere with a specific color in mind (e.g. "Edit"
        // on a cart line), pre-select that color instead of just defaulting to the first.
        const requestedColorId = Number(this.route.snapshot.queryParamMap.get('color'));
        const requestedColorValid = this.colorOptions().some((c) => c.id === requestedColorId);

        if (requestedColorValid) this.selectedColorId.set(requestedColorId);
        else if (this.colorOptions().length) this.selectedColorId.set(this.colorOptions()[0].id);

        if (this.sizeOptions().length) this.selectedSize.set(this.sizeOptions()[0]);
        this.activeIndex.set(0);
      });
    });
  }

  ngOnDestroy(): void {
    this.seo.clear();
  }

  /** Mirrors the bot-rendered version of this page (ShareController.cs's Product()) so a real
   * browser's tab title/meta and Google's JS-rendered DOM stay in sync with what crawlers see. */
  private applySeo(p: ProductDetail): void {
    const price = p.discountPrice ?? p.basePrice;
    const description = p.description
      ? (p.description.length > 200 ? p.description.slice(0, 200).trimEnd() + '...' : p.description)
      : `${p.name} - ₹${Math.round(price)} at The Auth Fit.`;
    const firstImage = p.images[0];
    const image = firstImage?.detailUrl ?? firstImage?.cardUrl;
    const inStock = p.variants.some((v) => v.isActive && (v.stockQty > 0 || v.allowPreorder));

    this.seo.set({
      title: `${p.name} | The Auth Fit`,
      description,
      path: `/product/${p.slug}`,
      image,
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: p.name,
          sku: p.sku,
          description,
          image,
          url: `https://theauthfit.com/product/${p.slug}`,
          brand: { '@type': 'Brand', name: p.brandName ?? 'The Auth Fit' },
          offers: {
            '@type': 'Offer',
            url: `https://theauthfit.com/product/${p.slug}`,
            priceCurrency: 'INR',
            price,
            availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
            seller: { '@type': 'Organization', name: 'The Auth Fit' }
          }
        },
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://theauthfit.com/' },
            { '@type': 'ListItem', position: 2, name: 'Shop', item: 'https://theauthfit.com/shop' },
            { '@type': 'ListItem', position: 3, name: p.name, item: `https://theauthfit.com/product/${p.slug}` }
          ]
        }
      ]
    });
  }

  selectColor(colorId: number): void {
    this.selectedColorId.set(colorId);
    if (this.selectedSize() && !this.isSizeAvailable(this.selectedSize()!)) {
      const firstAvailable = this.sizeOptions().find((s) => this.isSizeAvailable(s));
      this.selectedSize.set(firstAvailable ?? null);
    }
    this.activeIndex.set(0);
  }

  isSizeAvailable(size: string): boolean {
    const p = this.product();
    if (!p) return false;
    return p.variants.some((v) =>
      v.size === size &&
      (this.colorOptions().length === 0 || v.colorLookupId === this.selectedColorId()) &&
      (v.stockQty > 0 || v.allowPreorder));
  }

  hasAnyStockForColor(colorId: number): boolean {
    const p = this.product();
    return !!p && p.variants.some((v) => v.colorLookupId === colorId && (v.stockQty > 0 || v.allowPreorder));
  }

  addToCart(): void {
    const variant = this.selectedVariant();
    if (!variant) return;
    this.adding.set(true);
    this.cartService.addItem(variant.id, 1).subscribe({
      next: () => { this.adding.set(false); this.toastr.success('Added to your bag'); },
      error: () => { this.adding.set(false); this.toastr.error('Could not add to bag'); }
    });
  }

  /** Checks out this one variant on its own, the way Amazon's "Buy Now" works - independent
   * of whatever's already in the shopper's actual cart, not merged with it. Uses a throwaway
   * cart session (CartService.buyNow) rather than addItem()'s shared session, then passes
   * that session id to checkout via a query param; CheckoutComponent uses it in place of the
   * real cart session for the whole flow when present. Checkout itself is behind
   * customerAuthGuard, so a signed-out shopper lands on login (with checkout + this param as
   * the return URL) and comes back straight to paying for just this item. */
  buyNow(): void {
    const variant = this.selectedVariant();
    if (!variant) return;
    this.buyingNow.set(true);
    this.cartService.buyNow(variant.id, 1).subscribe({
      next: (sessionId) => { this.buyingNow.set(false); this.router.navigate(['/checkout'], { queryParams: { buyNowSession: sessionId } }); },
      error: () => { this.buyingNow.set(false); this.toastr.error('Could not start checkout'); }
    });
  }

  /** Collapses the open accordion row if it's already open, otherwise opens the clicked one -
   * only one of Fabric & care / Shipping & returns is ever expanded at a time. */
  toggleSection(section: 'fabric' | 'shipping'): void {
    this.openSection.set(this.openSection() === section ? null : section);
  }

  /** Nearest whole number of filled stars for the average-rating display - undefined/0 reads
   * as no stars filled rather than throwing on Math.round(undefined). */
  roundedRating(average?: number): number {
    return average ? Math.round(average) : 0;
  }

  /** The review count next to the price is a same-page jump to the reviews section further
   * down, not a real navigation - preventDefault keeps the '#tfa-reviews' href from also
   * changing the router's state. */
  scrollToReviews(event: Event): void {
    event.preventDefault();
    document.getElementById('tfa-reviews')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /** Subscribes the shopper to a back-in-stock alert for this out-of-stock variant - see
   * StockAlertsController.Subscribe. The actual email is sent later by
   * NotificationService.NotifyBackInStockAsync, triggered from admin the moment stock is
   * replenished; nothing here sends anything itself. */
  notifyMe(variantId: string): void {
    if (!this.auth.isLoggedIn()) {
      this.router.navigate(['/login'], { queryParams: { returnUrl: this.router.url } });
      return;
    }
    this.notifying.set(true);
    this.http.post(`${environment.apiBaseUrl}/stock-alerts`, { variantId }).subscribe({
      next: () => { this.notifying.set(false); this.notifySubscribed.set(true); this.toastr.success("We'll email you when it's back in stock."); },
      error: () => { this.notifying.set(false); this.toastr.error('Could not set up the alert. Please try again.'); }
    });
  }

  /// Same flow as notifyMe, but for a size/color combination with no variant row yet (there's
  /// no variantId to call the regular stock-alerts endpoint with).
  notifyVariantAvailability(): void {
    if (!this.auth.isLoggedIn()) {
      this.router.navigate(['/login'], { queryParams: { returnUrl: this.router.url } });
      return;
    }
    const p = this.product();
    const size = this.selectedSize();
    if (!p || !size) return;

    this.notifyingVariantAvailability.set(true);
    this.http.post(`${environment.apiBaseUrl}/stock-alerts/variant-availability`,
      { productId: p.id, size, colorLookupId: this.selectedColorId() }).subscribe({
      next: () => {
        this.notifyingVariantAvailability.set(false);
        this.variantAvailabilitySubscribed.set(true);
        this.toastr.success("We'll email you if it becomes available.");
      },
      error: () => { this.notifyingVariantAvailability.set(false); this.toastr.error('Could not set up the alert. Please try again.'); }
    });
  }

  // ---------- Gallery navigation ----------
  goToIndex(i: number): void {
    const count = this.galleryImages().length;
    if (count === 0) return;
    this.activeIndex.set(((i % count) + count) % count);
  }

  nextImage(event?: Event): void {
    event?.stopPropagation();
    this.goToIndex(this.activeIndex() + 1);
    this.resetZoomTransform();
  }

  prevImage(event?: Event): void {
    event?.stopPropagation();
    this.goToIndex(this.activeIndex() - 1);
    this.resetZoomTransform();
  }

  wishlisted(): boolean {
    const p = this.product();
    return !!p && this.wishlistSvc.isSaved(p.id);
  }

  /** Stops the gallery's own click handler (which opens the zoom overlay) from also firing
   * when the heart is tapped - same pattern as ProductCardComponent.toggleWishlist. */
  toggleWishlist(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    const p = this.product();
    if (!p) return;
    if (!this.auth.isLoggedIn()) {
      this.router.navigate(['/login'], { queryParams: { returnUrl: this.router.url } });
      return;
    }
    this.wishlistSvc.toggle(p.id);
  }

  // ---------- Share ----------
  shareMenuOpen = signal(false);

  /** Mobile browsers (and some desktop ones, e.g. Edge/Safari) support the Web Share API,
   * which hands off to the OS's own native share sheet - the thing that lists WhatsApp,
   * Instagram, Messages, etc. as installed apps. Where that's not available (most desktop
   * browsers), this instead opens a small desktop-friendly menu (Email/Pinterest/Facebook/X/
   * Copy Link) built below - see shareVia/copyShareLink.
   *
   * Attaching the actual photo (not just a link) needs the Web Share API's file-sharing
   * support (navigator.canShare({files})) - fetches the currently shown product photo as a
   * blob and hands it to the share sheet alongside the title/text/url, so WhatsApp/Instagram/
   * etc. get the real image to post, not just a link they'd have to tap through. Falls back
   * to a plain link share if the device doesn't support file-sharing or the fetch fails. */
  async toggleShareMenu(event: Event): Promise<void> {
    event.preventDefault();
    event.stopPropagation();
    const p = this.product();
    if (!p) return;

    if (navigator.share) {
      const shareData: ShareData = {
        title: p.name,
        text: `Check out ${p.name} on TheAuthFit`,
        url: this.buildShareUrl()
      };

      const imageUrl = this.activeImage();
      if (imageUrl && navigator.canShare) {
        try {
          const response = await fetch(imageUrl);
          const blob = await response.blob();
          const file = new File([blob], 'product.jpg', { type: blob.type || 'image/jpeg' });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({ ...shareData, files: [file] }).catch(() => {});
            return;
          }
        } catch {
          // Couldn't fetch or attach the image - fall through to a plain link share below.
        }
      }

      navigator.share(shareData).catch(() => {
        // User backed out of the native share sheet, or the browser blocked it - nothing to do.
      });
      return;
    }
    this.shareMenuOpen.update((open) => !open);
  }

  /** The current product page's URL, with the shopper's own referral code attached as
   * ?ref=CODE when they're logged in (referralCode is only ever populated in that case - see
   * the constructor). ReferralService (app.component.ts) picks that param up for whoever
   * opens the link, the same way it already does for the /shop?ref= links on the Refer &
   * Earn page - so sharing a product this way can earn commission too, not just the generic
   * shop link. Logged-out shoppers just get the plain product URL. */
  private buildShareUrl(): string {
    const url = new URL(window.location.href);
    const code = this.referralCode();
    if (code) url.searchParams.set('ref', code);
    return url.toString();
  }

  /** Closes the desktop share menu on any click outside it - toggleShareMenu's own click is
   * stopped from bubbling here by the (click)="$event.stopPropagation()" on the menu itself
   * and the button's own event.stopPropagation(), so this only fires for clicks elsewhere. */
  @HostListener('document:click')
  onDocumentClick(): void {
    if (this.shareMenuOpen()) this.shareMenuOpen.set(false);
  }

  shareVia(network: 'email' | 'pinterest' | 'facebook' | 'x'): void {
    const p = this.product();
    if (!p) return;
    const pageUrl = encodeURIComponent(this.buildShareUrl());
    const text = encodeURIComponent(`Check out ${p.name} on TheAuthFit`);

    if (network === 'email') {
      window.location.href = `mailto:?subject=${encodeURIComponent(p.name)}&body=${text}%20${pageUrl}`;
    } else {
      const image = encodeURIComponent(this.activeImage() || '');
      const shareUrl = network === 'pinterest'
        ? `https://pinterest.com/pin/create/button/?url=${pageUrl}&media=${image}&description=${text}`
        : network === 'facebook'
          ? `https://www.facebook.com/sharer/sharer.php?u=${pageUrl}`
          : `https://twitter.com/intent/tweet?url=${pageUrl}&text=${text}`;
      window.open(shareUrl, '_blank', 'noopener,noreferrer,width=600,height=500');
    }
    this.shareMenuOpen.set(false);
  }

  copyShareLink(): void {
    navigator.clipboard?.writeText(this.buildShareUrl())
      .then(() => this.toastr.success('Link copied to clipboard'))
      .catch(() => this.toastr.error('Could not copy the link'));
    this.shareMenuOpen.set(false);
  }

  onPincodeInput(event: Event): void {
    const digitsOnly = (event.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 6);
    this.pincodeInput.set(digitsOnly);
    this.pincodeError.set(null);
    // No "Check" button - the call fires itself the moment a valid 6-digit pincode is typed.
    // Clearing/editing back below 6 digits just clears the stale result rather than erroring.
    if (digitsOnly.length === 6) {
      this.checkPincode();
    } else {
      this.pincodeResult.set(null);
    }
  }

  /** Calls the serviceability endpoint and, on success, persists the pincode + result to
   * localStorage so it's still shown (unchanged) next time this shopper opens any product
   * page - only a fresh 6-digit entry overwrites it. See LookupController.PincodeServiceability /
   * ShiprocketService.CheckServiceabilityAsync for how this is actually determined; City/State
   * come from a separate free postal lookup the backend does alongside it (India Post, not
   * Shiprocket) and can be null without affecting serviceable. */
  private checkPincode(): void {
    const pincode = this.pincodeInput();
    this.pincodeChecking.set(true);
    this.pincodeError.set(null);
    this.http.get<{ serviceable: boolean; estimatedDelivery: string | null; codAvailable: boolean; city: string | null; district: string | null; state: string | null }>(
      `${environment.apiBaseUrl}/lookup/pincode-serviceability`, { params: { pincode } }
    ).subscribe({
      next: (r) => {
        this.pincodeChecking.set(false);
        const result = {
          pincode, serviceable: r.serviceable, estimatedDelivery: r.estimatedDelivery,
          codAvailable: r.codAvailable, city: r.city, district: r.district, state: r.state
        };
        this.pincodeResult.set(result);
        try { localStorage.setItem(ProductDetailComponent.PINCODE_STORAGE_KEY, JSON.stringify(result)); } catch {}
      },
      error: (err) => {
        this.pincodeChecking.set(false);
        this.pincodeError.set(err?.error?.message ?? 'Could not check delivery for this pincode right now.');
      }
    });
  }

  /** "Mumbai, Maharashtra" / "Mumbai" / "Maharashtra" / '' depending on what the location
   * lookup actually found - @if in the template treats the empty string as falsy, so this
   * doubles as the "don't show a location line at all" case. Uses `district` (the real
   * city/district name) rather than `city` (the India Post office's own local-area name, e.g.
   * "Badonwala" for a Doiwala pincode) - the PO name reads as inaccurate to a shopper who knows
   * their own city, so this matches the same label checkout's pincode check now shows. */
  locationLabel(r: { district: string | null; state: string | null }): string {
    if (r.district && r.state) return `${r.district}, ${r.state}`;
    return r.district || r.state || '';
  }

  onGalleryClick(): void {
    // Only open zoom if the click wasn't actually the tail end of a swipe drag.
    if (this.dragMoved) { this.dragMoved = false; return; }
    if (this.activeImage()) this.zoomOpen.set(true);
  }

  // ---------- Manual swipe on the inline gallery image ----------
  onGalleryPointerDown(event: PointerEvent): void {
    this.swipeStartX = event.clientX;
    this.swipeStartY = event.clientY;
    this.dragMoved = false;
  }

  onGalleryPointerMove(event: PointerEvent): void {
    if (this.swipeStartX === null) return;
    if (Math.abs(event.clientX - this.swipeStartX) > 10) this.dragMoved = true;
  }

  onGalleryPointerUp(event: PointerEvent): void {
    if (this.swipeStartX === null || this.swipeStartY === null) return;
    const deltaX = event.clientX - this.swipeStartX;
    const deltaY = event.clientY - this.swipeStartY;
    this.swipeStartX = null;
    this.swipeStartY = null;

    // Only treat it as a swipe if the motion was clearly horizontal - otherwise a
    // vertical page-scroll gesture would incorrectly flip the image.
    if (Math.abs(deltaX) > this.swipeThresholdPx && Math.abs(deltaX) > Math.abs(deltaY)) {
      if (deltaX < 0) this.nextImage(); else this.prevImage();
    }
  }

  // ---------- Zoom overlay ----------
  closeZoom(): void {
    this.zoomOpen.set(false);
    this.resetZoomTransform();
  }

  private resetZoomTransform(): void {
    this.zoomScale.set(1);
    this.zoomPanX.set(0);
    this.zoomPanY.set(0);
  }

  onZoomWheel(event: WheelEvent): void {
    event.preventDefault();
    const next = this.zoomScale() - event.deltaY * 0.0015;
    this.zoomScale.set(Math.min(4, Math.max(1, next)));
    if (this.zoomScale() === 1) { this.zoomPanX.set(0); this.zoomPanY.set(0); }
  }

  onZoomPointerDown(event: PointerEvent): void {
    if (this.zoomScale() <= 1) {
      // Not zoomed in - treat this as a swipe-to-change-photo gesture instead of a pan.
      this.swipeStartX = event.clientX;
      this.swipeStartY = event.clientY;
      return;
    }
    this.panPointerId = event.pointerId;
    this.panStartX = event.clientX;
    this.panStartY = event.clientY;
    this.panOriginX = this.zoomPanX();
    this.panOriginY = this.zoomPanY();
  }

  onZoomPointerMove(event: PointerEvent): void {
    if (this.panPointerId !== null && event.pointerId === this.panPointerId) {
      this.zoomPanX.set(this.panOriginX + (event.clientX - this.panStartX));
      this.zoomPanY.set(this.panOriginY + (event.clientY - this.panStartY));
    }
  }

  onZoomPointerUp(event: PointerEvent): void {
    if (this.panPointerId !== null) { this.panPointerId = null; return; }

    // Not zoomed in at the time this gesture started - treat it as swipe-to-change-photo,
    // same threshold/logic as the inline gallery.
    if (this.swipeStartX !== null && this.swipeStartY !== null) {
      const deltaX = event.clientX - this.swipeStartX;
      const deltaY = event.clientY - this.swipeStartY;
      this.swipeStartX = null;
      this.swipeStartY = null;

      if (Math.abs(deltaX) > this.swipeThresholdPx && Math.abs(deltaX) > Math.abs(deltaY)) {
        if (deltaX < 0) this.nextImage(); else this.prevImage();
      }
    }
  }
}

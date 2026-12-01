import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { ProductService } from '../../core/services/product.service';
import { CartService } from '../../core/services/cart.service';
import { ProductDetail, ProductVariant } from '../../core/models/models';
import { RelatedProductsComponent } from '../../shared/components/related-products/related-products.component';
import { ProductReviewsComponent } from '../../shared/components/product-reviews/product-reviews.component';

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
  imports: [CommonModule, ProductReviewsComponent, RelatedProductsComponent],
  template: `
  @if (product(); as p) {
    <section class="pt-95 pb-95">
      <div class="container">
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
                <div class="d-flex gap-2 flex-wrap">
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

              <div class="tp-product-details-price-wrapper mb-20">
                @if (activePrice(); as price) {
                  <span class="tp-product-details-price new-price">&#8377;{{ price }}</span>
                }
              </div>

              <p>{{ p.description }}</p>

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
                    <h4 class="tp-product-details-variation-title">Size:</h4>
                    <div class="tp-product-details-variation-list">
                      @for (s of sizeOptions(); track s) {
                        <button type="button"
                                class="tp-size-variation-btn"
                                [class.active]="selectedSize() === s"
                                [disabled]="!isSizeAvailable(s)"
                                (click)="selectedSize.set(s)">{{ s }}</button>
                      }
                    </div>
                  </div>
                </div>
              }

              @if (selectedVariant(); as v) {
                <p class="tp-product-details-stock mb-10" [class.text-danger]="v.stockQty === 0">
                  {{ v.stockQty > 0 ? v.stockQty + ' in stock' : 'Out of stock in this size/color' }}
                </p>
              }

              <div class="tp-product-details-action-wrapper mt-20">
                <div class="tp-product-details-add-to-cart mb-15 w-100">
                  <button (click)="addToCart()"
                          [disabled]="!selectedVariant() || selectedVariant()!.stockQty === 0 || adding()"
                          class="tp-product-details-add-to-cart-btn w-100">
                    {{ adding() ? 'Adding...' : 'Add To Cart' }}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- recommended products, between the product and its reviews -->
    <tfa-related-products [slug]="p.slug"></tfa-related-products>

    <!-- verified-buyer ratings & reviews -->
    <tfa-product-reviews [slug]="p.slug"></tfa-product-reviews>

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
    <div class="container py-5"><p class="text-muted">Loading product...</p></div>
  }
  `
})
export class ProductDetailComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private productService = inject(ProductService);
  private cartService = inject(CartService);
  private toastr = inject(ToastrService);

  product = signal<ProductDetail | null>(null);
  activeIndex = signal(0);
  selectedColorId = signal<number | null>(null);
  selectedSize = signal<string | null>(null);
  adding = signal(false);
  placeholderImg = 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=800&q=80';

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

  sizeOptions = computed(() => {
    const p = this.product();
    return p ? [...new Set(p.variants.map((v) => v.size).filter((s): s is string => !!s))] : [];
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
      this.productService.getBySlug(slug).subscribe((p) => {
        this.product.set(p);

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
      v.stockQty > 0);
  }

  hasAnyStockForColor(colorId: number): boolean {
    const p = this.product();
    return !!p && p.variants.some((v) => v.colorLookupId === colorId && v.stockQty > 0);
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

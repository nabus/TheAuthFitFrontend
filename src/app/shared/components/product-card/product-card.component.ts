import { Component, Input, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { ProductListItem } from '../../../core/models/models';
import { AuthService } from '../../../core/services/auth.service';
import { WishlistService } from '../../../core/services/wishlist.service';

/**
 * A bordered card: the outline wraps the image, name and price together as one box (not just
 * the image), with a star-rating pill overlaid on the image when the product has at least one
 * visible review. "Out of stock" is a plain small label rather than a loud badge pill, in
 * keeping with the rest of the retheme.
 */
@Component({
  selector: 'tfa-product-card',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
  <a [routerLink]="['/product', product.slug]"
     [queryParams]="product.primaryColorLookupId != null ? { color: product.primaryColorLookupId } : {}"
     class="tfa-pc">
    <div class="tfa-pc-media">
      <img [src]="product.primaryImageUrl || placeholderImg" [alt]="product.name" />
      <button type="button" class="tfa-pc-wish tfa-tip" [class.tfa-pc-wish-active]="saved()"
              [attr.aria-label]="saved() ? 'Remove from wishlist' : 'Add to wishlist'"
              [attr.data-tip]="saved() ? 'Remove from wishlist' : 'Add to wishlist'"
              (click)="toggleWishlist($event)">
        <i [class]="saved() ? 'bi bi-heart-fill' : 'bi bi-heart'"></i>
      </button>
      @if (product.isBestseller) { <span class="tfa-pc-bestseller">Bestseller</span> }
      @if (!product.inStock) {
        <span class="tfa-pc-oos">Out of stock</span>
      } @else if (lowStockLabel()) {
        <span class="tfa-pc-low-stock">{{ lowStockLabel() }}</span>
      }
      @if (product.reviewCount) {
        <span class="tfa-pc-rating">
          <i class="bi bi-star-fill"></i> {{ product.averageRating }} <span class="tfa-pc-rating-sep">|</span> {{ product.reviewCount }}
        </span>
      }
    </div>
    <div class="tfa-pc-body">
      <p class="tfa-pc-brand">{{ product.brandName || 'The Auth Fit' }}</p>
      <h3 class="tfa-pc-name">{{ product.name }}</h3>
      <p class="tfa-pc-price">
        @if (product.discountPrice) {
          <span class="tfa-pc-price-old">&#8377;{{ product.price }}</span>
          <span>&#8377;{{ product.discountPrice }}</span>
        } @else {
          <span>&#8377;{{ product.price }}</span>
        }
      </p>
    </div>
  </a>
  `,
  styles: [`
    .tfa-pc {
      display: block;
      text-decoration: none;
      color: var(--tfa-ink, #1C1B17);
      margin-bottom: 2rem;
      border: 1px solid var(--tfa-line, #D9D3C5);
      background-color: #fff;
    }
    .tfa-pc-media {
      position: relative;
      aspect-ratio: 3 / 4;
      overflow: hidden;
      background-color: var(--tfa-canvas, #EFEBE2);
      border-bottom: 1px solid var(--tfa-line, #D9D3C5);
    }
    .tfa-pc-media img {
      width: 100%; height: 100%; object-fit: cover;
      transition: transform .4s ease;
    }
    .tfa-pc:hover .tfa-pc-media img { transform: scale(1.04); }
    .tfa-pc-wish {
      position: absolute; right: 0.6rem; top: 0.6rem; z-index: 2;
      width: 30px; height: 30px; border-radius: 50%; border: none;
      background: rgba(255,255,255,0.9);
      display: flex; align-items: center; justify-content: center;
      color: var(--tfa-ink, #1C1B17);
      font-size: 0.95rem;
      box-shadow: 0 1px 4px rgba(0,0,0,0.15);
    }
    .tfa-pc-wish-active { color: #C0392B; }
    .tfa-pc-oos {
      position: absolute; left: 0.75rem; bottom: 0.75rem;
      font-size: 0.75rem;
      color: #fff;
      background: rgba(28,27,23,0.75);
      padding: 0.2rem 0.5rem;
    }
    .tfa-pc-low-stock {
      position: absolute; left: 0.75rem; bottom: 0.75rem;
      font-size: 0.75rem;
      font-weight: 600;
      color: #fff;
      background: #C0392B;
      padding: 0.2rem 0.5rem;
    }
    .tfa-pc-bestseller {
      position: absolute; left: 0.75rem; top: 0.75rem;
      font-size: 0.7rem;
      font-weight: 600;
      letter-spacing: 0.02em;
      color: var(--tfa-canvas, #F3F1EB);
      background: var(--tfa-ink, #1C1B17);
      padding: 0.25rem 0.55rem;
    }
    .tfa-pc-rating {
      position: absolute; right: 0.75rem; bottom: 0.75rem;
      display: inline-flex; align-items: center; gap: 0.3rem;
      font-size: 0.78rem; font-weight: 600;
      background: #fff;
      color: var(--tfa-ink, #1C1B17);
      padding: 0.2rem 0.55rem;
      border-radius: 3px;
      box-shadow: 0 1px 4px rgba(0,0,0,0.15);
    }
    .tfa-pc-rating .bi-star-fill { color: #E0A731; font-size: 0.75rem; }
    .tfa-pc-rating-sep { color: #c2bfb4; font-weight: 400; }
    .tfa-pc-body { padding: 0.75rem 0.9rem 0.9rem; }
    .tfa-pc-brand { font-size: 0.75rem; color: #8a8980; margin-bottom: 0.2rem; }
    .tfa-pc-name {
      font-size: 0.95rem;
      font-weight: 500;
      margin-bottom: 0.35rem;
      line-height: 1.3;
    }
    .tfa-pc-price { font-size: 0.95rem; font-weight: 600; margin-bottom: 0; }
    .tfa-pc-price-old {
      font-weight: 400;
      color: #9b9a92;
      text-decoration: line-through;
      margin-right: 0.5rem;
    }

    @media (max-width: 575px) {
      .tfa-pc { margin-bottom: 0.75rem; }
      .tfa-pc-body { padding: 0.5rem 0.6rem 0.65rem; }
      .tfa-pc-brand { font-size: 0.68rem; margin-bottom: 0.1rem; }
      .tfa-pc-name { font-size: 0.8rem; margin-bottom: 0.2rem; }
      .tfa-pc-price { font-size: 0.82rem; }
      .tfa-pc-oos, .tfa-pc-low-stock { font-size: 0.65rem; left: 0.5rem; bottom: 0.5rem; padding: 0.15rem 0.4rem; }
      .tfa-pc-rating { font-size: 0.68rem; right: 0.5rem; bottom: 0.5rem; padding: 0.15rem 0.4rem; }
      .tfa-pc-bestseller { font-size: 0.6rem; left: 0.5rem; top: 0.5rem; padding: 0.2rem 0.4rem; }
      .tfa-pc-wish { width: 24px; height: 24px; font-size: 0.78rem; right: 0.4rem; top: 0.4rem; }
    }
  `]
})
export class ProductCardComponent {
  @Input({ required: true }) product!: ProductListItem;
  placeholderImg = 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=600&q=80';

  // Below this many units left (summed across every active variant), the card nudges toward
  // urgency instead of just saying "In stock" - chosen to be rare enough to feel meaningful
  // rather than showing up on half the catalogue.
  private static readonly LOW_STOCK_THRESHOLD = 10;

  private auth = inject(AuthService);
  private wishlistSvc = inject(WishlistService);
  private router = inject(Router);

  saved(): boolean {
    return this.wishlistSvc.isSaved(this.product.id);
  }

  /** null when stock is healthy (or the product is already shown as Out of stock) - only
   * returns a label once remaining stock is low enough to be worth flagging. */
  lowStockLabel(): string | null {
    const qty = this.product.totalStockQty;
    return qty > 0 && qty <= ProductCardComponent.LOW_STOCK_THRESHOLD ? `Only ${qty} left` : null;
  }

  /** Stops the card's own routerLink navigation so tapping the heart doesn't also open the PDP. */
  toggleWishlist(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    if (!this.auth.isLoggedIn()) {
      this.router.navigate(['/login'], { queryParams: { returnUrl: this.router.url } });
      return;
    }
    this.wishlistSvc.toggle(this.product.id);
  }
}

/**
 * Placeholder matching ProductCardComponent's own box model (media aspect-ratio, border,
 * body padding) so a grid of these holds exactly the shape the real cards will take once
 * data arrives - no layout shift when the shimmer swaps for real content. Shimmer animation
 * itself comes from the shared .tfa-skeleton class in styles.scss; this only lays out blocks
 * the same size as the brand/name/price text they stand in for.
 */
@Component({
  selector: 'tfa-product-card-skeleton',
  standalone: true,
  template: `
  <div class="tfa-pc-skel">
    <div class="tfa-pc-skel-media tfa-skeleton"></div>
    <div class="tfa-pc-skel-body">
      <div class="tfa-pc-skel-line tfa-skeleton tfa-pc-skel-brand"></div>
      <div class="tfa-pc-skel-line tfa-skeleton tfa-pc-skel-name"></div>
      <div class="tfa-pc-skel-line tfa-skeleton tfa-pc-skel-price"></div>
    </div>
  </div>
  `,
  styles: [`
    .tfa-pc-skel {
      border: 1px solid var(--tfa-line, #D9D3C5);
      background-color: #fff;
      margin-bottom: 2rem;
    }
    .tfa-pc-skel-media {
      aspect-ratio: 3 / 4;
      border-bottom: 1px solid var(--tfa-line, #D9D3C5);
    }
    .tfa-pc-skel-body { padding: 0.75rem 0.9rem 0.9rem; }
    .tfa-pc-skel-line { border-radius: 2px; }
    .tfa-pc-skel-brand { width: 35%; height: 10px; margin-bottom: 0.5rem; }
    .tfa-pc-skel-name { width: 80%; height: 14px; margin-bottom: 0.55rem; }
    .tfa-pc-skel-price { width: 45%; height: 14px; }

    @media (max-width: 575px) {
      .tfa-pc-skel { margin-bottom: 0.75rem; }
      .tfa-pc-skel-body { padding: 0.5rem 0.6rem 0.65rem; }
    }
  `]
})
export class ProductCardSkeletonComponent {}
